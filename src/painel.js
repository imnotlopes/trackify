// Rotas do painel: Meta (contas, campanhas, conjuntos, anúncios),
// taxas e custos, despesas, pixels, eventos enviados, regras, relatórios por dia/hora, notificações e testar página.
// Todas já passaram pelo login (ver api() em index.js).

import { json, cut, randomId, lerConfig, gravarConfig, diaBR, somaDiasBR, calcularLucro, idDoUtm, nomeDoUtm } from './util.js';
import { tokenMeta, contasMeta, conexoesMeta, semToken, contasDisponiveis, diagnosticoToken, tabelaCompleta, gastoMeta, alterarMeta, limparCacheMeta } from './meta.js';
import { listarDashboards } from './dashboards.js';
import { executarRegra, METRICAS } from './regras.js';

const FAT = 'COALESCE(valor_brl, valor)';
const LIQ = 'COALESCE(liquido_brl, valor_brl, valor_liquido, valor)';
const CONFIGS = ['taxas', 'custos', 'notificacoes'];

// Período em dias (AAAA-MM-DD, horário de Brasília) e em ms
export function datas(url, padraoDias = 7) {
  const ok = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || '');
  const hoje = diaBR();
  let de = url.searchParams.get('de'), ate = url.searchParams.get('ate');
  if (!ok(ate)) ate = hoje;
  if (!ok(de)) de = somaDiasBR(ate, -(padraoDias - 1));
  if (de > ate) [de, ate] = [ate, de];
  return { de, ate, deMs: Date.parse(`${de}T00:00:00-03:00`), ateMs: Date.parse(`${ate}T00:00:00-03:00`) + 86400000 };
}

function mascarar(t) { return t ? `${String(t).slice(0, 6)}…${String(t).slice(-4)}` : null; }

async function despesasNoPeriodo(env, de, ate, painel = null) {
  // únicas no período + mensais (todo mês no mesmo dia, a partir da data de início)
  const rows = (await env.DB.prepare(`SELECT data, tipo, valor, dash FROM despesas WHERE data <= ? ${painel ? 'AND dash = ?' : ''}`).bind(...[ate, ...(painel ? [painel.id] : [])]).all()).results;
  const porDia = {}, itens = [];
  let total = 0;
  const soma = (dia, r) => { porDia[dia] = (porDia[dia] || 0) + r.valor; total += r.valor; itens.push({ dia, valor: r.valor, dash: r.dash }); };
  for (const r of rows) {
    if (r.tipo === 'mensal') {
      for (let d = r.data; d <= ate; ) {
        if (d >= de) soma(d, r);
        const [y, m, dd] = d.split('-').map(Number);
        const prox = new Date(Date.UTC(y, m, Math.min(dd, 28)));
        d = prox.toISOString().slice(0, 10);
      }
    } else if (r.data >= de) soma(r.data, r);
  }
  return { total, porDia, itens };
}
export { despesasNoPeriodo };

// painel: dashboard aberto (dashboards.js) ou null no consolidado
export async function rotasPainel(env, req, url, rota, metodo, painel = null) {
  const DASH = painel ? `AND ${painel.sqlProduto}` : '', bDash = painel ? [painel.bindProduto] : [];
  // ---------- configurações (taxas, custos, notificações) ----------
  let m = rota.match(/^\/config\/([a-z]+)$/);
  if (m && CONFIGS.includes(m[1])) {
    if (metodo === 'GET') return json({ valor: await lerConfig(env, m[1], {}) });
    if (metodo === 'PUT') {
      const d = await req.json().catch(() => null);
      if (!d || typeof d.valor !== 'object') return json({ erro: 'valor inválido' }, 400);
      await gravarConfig(env, m[1], d.valor);
      return json({ ok: true });
    }
  }
  if (rota === '/produtos') {
    const rows = (await env.DB.prepare(`SELECT produto, COUNT(*) n FROM pedidos WHERE produto IS NOT NULL AND status != 'abandonado' ${DASH} GROUP BY produto ORDER BY n DESC LIMIT 200`).bind(...bDash).all()).results;
    return json({ produtos: rows.map((r) => r.produto) });
  }

  // ---------- despesas ----------
  if (rota === '/despesas' && metodo === 'GET') {
    const { de, ate } = datas(url, 30);
    const w = ['data >= ?', 'data <= ?'], b = [de, ate];
    const cat = url.searchParams.get('categoria'); if (cat) { w.push('categoria = ?'); b.push(cat); }
    const q = (url.searchParams.get('q') || '').trim(); if (q) { w.push('descricao LIKE ?'); b.push(`%${q}%`); }
    const [rows, cats] = await Promise.all([
      env.DB.prepare(`SELECT * FROM despesas WHERE ((${w.join(' AND ')}) OR (tipo = 'mensal' AND data <= ?)) ${painel ? 'AND dash = ?' : ''} ORDER BY data DESC`).bind(...b, ate, ...(painel ? [painel.id] : [])).all(),
      env.DB.prepare('SELECT DISTINCT categoria FROM despesas WHERE categoria IS NOT NULL ORDER BY 1').all(),
    ]);
    const tot = await despesasNoPeriodo(env, de, ate, painel);
    return json({ despesas: rows.results, categorias: cats.results.map((c) => c.categoria), total: tot.total });
  }
  if (rota === '/despesas' && metodo === 'POST') {
    const d = await req.json().catch(() => ({}));
    const valor = Number(String(d.valor ?? '').replace(',', '.'));
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d.data || '') || !(valor > 0)) return json({ erro: 'informe data e valor' }, 400);
    const dash = d.dash ? (await listarDashboards(env)).find((x) => x.id === d.dash)?.id : null;
    if (d.dash && !dash) return json({ erro: 'esse dashboard não existe mais' }, 400);
    await env.DB.prepare('INSERT INTO despesas (data, tipo, categoria, descricao, valor, criado, dash) VALUES (?,?,?,?,?,?,?)')
      .bind(d.data, d.tipo === 'mensal' ? 'mensal' : 'unica', cut(d.categoria, 60) || null, cut(d.descricao, 200) || null, valor, Date.now(), dash).run();
    return json({ ok: true });
  }
  m = rota.match(/^\/despesas\/(\d+)$/);
  if (m && metodo === 'DELETE') { await env.DB.prepare('DELETE FROM despesas WHERE id = ?').bind(Number(m[1])).run(); return json({ ok: true }); }

  // ---------- pixels (API de Conversões) ----------
  if (rota === '/pixels' && metodo === 'GET') {
    const rows = (await env.DB.prepare('SELECT * FROM pixels ORDER BY criado DESC').all()).results;
    return json({ pixels: rows.map((p) => {
      let ids = []; try { ids = JSON.parse(p.ids || '[]'); } catch {}
      let regras = {}; try { regras = JSON.parse(p.regras || '{}'); } catch {}
      return { ...p, ids: ids.map((x) => ({ id: x.id, token: mascarar(x.token), tem_token: !!x.token })), regras };
    }) });
  }
  if ((rota === '/pixels' && metodo === 'POST') || ((m = rota.match(/^\/pixels\/(px[0-9a-z]+)$/)) && metodo === 'PUT')) {
    const d = await req.json().catch(() => ({}));
    const id = m ? m[1] : randomId('px', 10);
    const antigo = m ? await env.DB.prepare('SELECT ids FROM pixels WHERE id = ?').bind(id).first() : null;
    let antigos = []; try { antigos = JSON.parse(antigo?.ids || '[]'); } catch {}
    const ids = (Array.isArray(d.ids) ? d.ids : []).map((x) => {
      const pid = String(x.id || '').replace(/\D/g, '');
      const velho = antigos.find((a) => a.id === pid);
      const token = x.token && !String(x.token).includes('…') ? String(x.token).trim() : velho?.token || null;
      return pid ? { id: pid, token } : null;
    }).filter(Boolean);
    if (!d.nome || !ids.length) return json({ erro: 'dê um nome e ao menos um id de pixel' }, 400);
    const regras = JSON.stringify(d.regras || {});
    if (m) await env.DB.prepare('UPDATE pixels SET nome = ?, ids = ?, regras = ?, ativo = ? WHERE id = ?').bind(cut(d.nome, 80), JSON.stringify(ids), regras, d.ativo === false ? 0 : 1, id).run();
    else await env.DB.prepare('INSERT INTO pixels (id, nome, ids, regras, ativo, criado) VALUES (?,?,?,?,1,?)').bind(id, cut(d.nome, 80), JSON.stringify(ids), regras, Date.now()).run();
    return json({ ok: true, id });
  }
  m = rota.match(/^\/pixels\/(px[0-9a-z]+)$/);
  if (m && metodo === 'DELETE') { await env.DB.prepare('DELETE FROM pixels WHERE id = ?').bind(m[1]).run(); return json({ ok: true }); }

  // ---------- eventos enviados ----------
  if (rota === '/envios') {
    const { deMs, ateMs } = datas(url, 1);
    const w = ['quando >= ?', 'quando < ?'], b = [deMs, ateMs];
    const px = url.searchParams.get('pixel'); if (px) { w.push('pixel = ?'); b.push(px); }
    const ev = url.searchParams.get('evento'); if (ev) { w.push('evento = ?'); b.push(ev); }
    const [rows, tot, funil, pg] = await Promise.all([
      env.DB.prepare(`SELECT * FROM envios WHERE ${w.join(' AND ')} ORDER BY quando DESC LIMIT 300`).bind(...b).all(),
      env.DB.prepare(`SELECT COUNT(*) n, SUM(status = 'ok') ok, SUM(status != 'ok') erro FROM envios WHERE ${w.join(' AND ')}`).bind(...b).first(),
      env.DB.prepare(`SELECT evento, COUNT(*) n, SUM(status = 'ok') ok FROM envios WHERE ${w.join(' AND ')} GROUP BY evento`).bind(...b).all(),
      env.DB.prepare(`SELECT COUNT(*) visitas,
          (SELECT COUNT(*) FROM eventos WHERE nome = 'InitiateCheckout' AND quando >= ?1 AND quando < ?2) ics,
          (SELECT COUNT(*) FROM eventos WHERE nome = 'Lead' AND quando >= ?1 AND quando < ?2) leads
          FROM vistas WHERE quando >= ?1 AND quando < ?2`).bind(deMs, ateMs).first(),
    ]);
    const primeiro = await env.DB.prepare('SELECT MIN(quando) q FROM envios').first();
    return json({ envios: rows.results, totais: tot, funil: funil.results, pagina: pg, desde: primeiro?.q || null });
  }

  // ---------- Meta: conexão (geral ou, com ?dash=, de um dashboard) ----------
  if (rota === '/meta/status') {
    const geral = await tokenMeta(env);
    const token = painel ? painel.token || geral : geral;
    return json({
      conectado: !!token && (!painel || !!painel.token || painel.contas.length > 0), geral: !!geral,
      origem: painel?.token ? 'dashboard' : env.META_ACCESS_TOKEN ? 'secret' : token ? 'painel' : null,
      token: mascarar(token), contas: painel ? painel.contas : await contasMeta(env),
    });
  }
  if (rota === '/meta/token' && metodo === 'POST') {
    const d = await req.json().catch(() => ({}));
    const novo = String(d.token || '').trim();
    const token = novo || (painel?.token && !d.geral ? painel.token : await tokenMeta(env));
    if (!token) return json({ erro: 'cole o token' }, 400);
    let contas;
    try { contas = await contasDisponiveis(token); } catch (e) { return json({ erro: `a Meta recusou o token: ${e.message} (${await diagnosticoToken(token)})` }, 400); }
    if (painel) {
      if (novo) await env.DB.prepare('UPDATE dashboards SET meta_token = ? WHERE id = ?').bind(novo, painel.id).run();
      else if (d.geral) await env.DB.prepare('UPDATE dashboards SET meta_token = NULL WHERE id = ?').bind(painel.id).run();
    } else if (novo) await gravarConfig(env, 'meta_token', novo);
    const dono = {};
    for (const x of await listarDashboards(env)) if (!painel || x.id !== painel.id) for (const c of x.contas) dono[c.id] = x.nome;
    return json({ ok: true, contas: contas.map((c) => ({ ...c, em_uso: dono[c.id] || null })) });
  }
  if (rota === '/meta/contas' && metodo === 'POST') {
    const d = await req.json().catch(() => ({}));
    const contas = (Array.isArray(d.contas) ? d.contas : []).filter((c) => /^act_\d+$/.test(c.id))
      .map((c) => ({ id: c.id, nome: cut(c.nome, 120), moeda: /^[A-Z]{3}$/.test(c.moeda || '') ? c.moeda : 'BRL' }));
    if (painel) {
      // Uma conta em dois dashboards contaria o mesmo gasto duas vezes
      for (const x of await listarDashboards(env)) {
        const rep = x.id !== painel.id && contas.find((c) => x.contas.some((y) => y.id === c.id));
        if (rep) return json({ erro: `a conta ${rep.nome || rep.id} já está no dashboard ${x.nome}` }, 400);
      }
      await env.DB.prepare('UPDATE dashboards SET meta_contas = ? WHERE id = ?').bind(JSON.stringify(contas), painel.id).run();
    } else await gravarConfig(env, 'meta_contas', contas);
    await limparCacheMeta(env);
    return json({ ok: true });
  }
  if (rota === '/meta' && metodo === 'DELETE') {
    if (painel) await env.DB.prepare('UPDATE dashboards SET meta_token = NULL, meta_contas = NULL WHERE id = ?').bind(painel.id).run();
    else { await gravarConfig(env, 'meta_token', null); await gravarConfig(env, 'meta_contas', null); }
    await limparCacheMeta(env);
    return json({ ok: true });
  }

  // ---------- Meta: tabelas e ações ----------
  if (rota === '/meta/tabela') {
    const nivel = ['contas', 'campanhas', 'conjuntos', 'anuncios'].includes(url.searchParams.get('nivel')) ? url.searchParams.get('nivel') : 'campanhas';
    const { de, ate, deMs, ateMs } = datas(url, 1);
    const produto = url.searchParams.get('produto') || null;
    let linhas;
    try { linhas = await tabelaCompleta(env, nivel, de, ate, deMs, ateMs, produto, painel); } catch (e) { return json({ erro: e.message }, 502); }
    const erros = linhas?.erros || [];
    const semRastreio = await env.DB.prepare(`SELECT COUNT(*) n FROM pedidos WHERE status = 'aprovado' AND criado >= ? AND criado < ? AND utm_campaign IS NULL AND utm_content IS NULL ${DASH}`).bind(deMs, ateMs, ...bDash).first();
    if (!linhas) return json({ conectado: false, sem_rastreio: semRastreio?.n || 0 });
    const st = url.searchParams.get('status');
    const q = (url.searchParams.get('q') || '').toLowerCase();
    const conta = url.searchParams.get('conta');
    linhas = linhas.filter((l) => {
      if (conta && l.conta !== conta) return false;
      if (q && !String(l.nome || '').toLowerCase().includes(q)) return false;
      if (nivel === 'contas' || st === 'todos') return true;
      if (st === 'ativos') return l.status === 'ACTIVE';
      if (st === 'pausados') return l.status === 'PAUSED';
      return l.gasto > 0 || l.efetivo === 'ACTIVE' || l.vendas > 0;
    });
    linhas.sort((a, b) => b.gasto - a.gasto || b.vendas - a.vendas);
    return json({ conectado: true, linhas, sem_rastreio: semRastreio?.n || 0, erros, contas: semToken(await conexoesMeta(env, painel)) });
  }
  if (rota === '/meta/alterar' && metodo === 'POST') {
    const d = await req.json().catch(() => ({}));
    if (!/^\d+$/.test(String(d.id || ''))) return json({ erro: 'id inválido' }, 400);
    try { await alterarMeta(env, String(d.id), { status: d.status, orcamento: d.orcamento, conta: d.conta ? String(d.conta) : null }); } catch (e) { return json({ erro: e.message }, 400); }
    return json({ ok: true });
  }

  // ---------- regras ----------
  if (rota === '/regras' && metodo === 'GET') {
    const rows = (await env.DB.prepare('SELECT * FROM regras ORDER BY criado DESC').all()).results;
    const log = (await env.DB.prepare('SELECT * FROM regras_log ORDER BY quando DESC LIMIT 100').all()).results;
    const conexoes = semToken(await conexoesMeta(env));
    return json({ regras: rows.map((r) => { let d = {}; try { d = JSON.parse(r.dados || '{}'); } catch {} return { ...r, dados: d }; }), log, metricas: METRICAS, meta: conexoes.length > 0, contas: conexoes });
  }
  if ((rota === '/regras' && metodo === 'POST') || ((m = rota.match(/^\/regras\/(rg[0-9a-z]+)$/)) && metodo === 'PUT')) {
    const d = await req.json().catch(() => ({}));
    if (!d.nome || !d.dados || !Array.isArray(d.dados.condicoes) || !d.dados.condicoes.length) return json({ erro: 'dê um nome e ao menos uma condição' }, 400);
    const id = m ? m[1] : randomId('rg', 10);
    if (m) await env.DB.prepare('UPDATE regras SET nome = ?, dados = ? WHERE id = ?').bind(cut(d.nome, 100), JSON.stringify(d.dados), id).run();
    else await env.DB.prepare('INSERT INTO regras (id, nome, ativo, dados, criado) VALUES (?,?,1,?,?)').bind(id, cut(d.nome, 100), JSON.stringify(d.dados), Date.now()).run();
    return json({ ok: true, id });
  }
  m = rota.match(/^\/regras\/(rg[0-9a-z]+)$/);
  if (m && metodo === 'PATCH') {
    const d = await req.json().catch(() => ({}));
    await env.DB.prepare('UPDATE regras SET ativo = ? WHERE id = ?').bind(d.ativo ? 1 : 0, m[1]).run();
    return json({ ok: true });
  }
  if (m && metodo === 'DELETE') { await env.DB.prepare('DELETE FROM regras WHERE id = ?').bind(m[1]).run(); return json({ ok: true }); }
  m = rota.match(/^\/regras\/(rg[0-9a-z]+)\/simular$/);
  if (m && metodo === 'POST') {
    const r = await env.DB.prepare('SELECT * FROM regras WHERE id = ?').bind(m[1]).first();
    if (!r) return json({ erro: 'regra não existe' }, 404);
    try { return json(await executarRegra(env, r, JSON.parse(r.dados || '{}'), Date.now(), true)); } catch (e) { return json({ erro: e.message }, 400); }
  }

  // ---------- relatórios por dia ou hora ----------
  if (rota === '/relatorio') {
    const { de, ate, deMs, ateMs } = datas(url, 7);
    const porHora = url.searchParams.get('por') === 'hora';
    const produto = url.searchParams.get('produto') || null;
    const chave = porHora ? "CAST(strftime('%H', (criado - 10800000) / 1000, 'unixepoch') AS INTEGER)" : "strftime('%Y-%m-%d', (criado - 10800000) / 1000, 'unixepoch')";
    const [vend, taxas, custos] = await Promise.all([
      env.DB.prepare(`SELECT ${chave} k, produto, COUNT(*) vendas, SUM(${FAT}) bruto, SUM(${LIQ}) liquido FROM pedidos
          WHERE status = 'aprovado' AND criado >= ? AND criado < ? ${produto ? 'AND produto = ?' : ''} ${DASH} GROUP BY 1, 2`).bind(...[deMs, ateMs, ...(produto ? [produto] : []), ...bDash]).all(),
      lerConfig(env, 'taxas', {}), lerConfig(env, 'custos', {}),
    ]);
    let meta = null;
    try { meta = await gastoMeta(env, de, ate, painel); } catch (e) { meta = { erro: e.message }; }
    const desp = await despesasNoPeriodo(env, de, ate, painel);
    const chaves = [];
    if (porHora) for (let h = 0; h < 24; h++) chaves.push(h);
    else for (let d = de; d <= ate; d = somaDiasBR(d, 1)) chaves.push(d);
    const linhas = chaves.map((k) => {
      const v = { vendas: 0, bruto: 0, liquido: 0, custo: 0 };
      for (const r of vend.results) if (r.k === k) { v.vendas += r.vendas; v.bruto += r.bruto || 0; v.liquido += r.liquido || 0; v.custo += (Number((custos || {})[r.produto]) || 0) * r.vendas; }
      const g = meta && !meta.erro ? (porHora ? { gasto: meta.horas[k] || 0 } : meta.dias[k] || { gasto: 0, ic: 0, cliques: 0, impressoes: 0 }) : null;
      const despesas = porHora ? 0 : desp.porDia[k] || 0;
      const c = calcularLucro(taxas || {}, { bruto: v.bruto, liquido: v.liquido, gasto: g ? g.gasto : 0, vendas: v.vendas, custoProduto: v.custo, despesas });
      return {
        chave: k, vendas: v.vendas, faturamento: v.bruto, liquido: v.liquido, despesas,
        gasto: g ? g.gasto : null, lucro: g ? c.lucro : null, ic: g ? g.ic ?? null : null, cliques: g ? g.cliques ?? null : null, impressoes: g ? g.impressoes ?? null : null,
        impostos: c.impostoVendas + c.impostoMeta, taxas: c.taxas, custo_produto: v.custo,
      };
    });
    return json({ por: porHora ? 'hora' : 'dia', de, ate, linhas, meta: meta ? (meta.erro ? { erro: meta.erro } : { conectado: true, erros: meta.erros }) : { conectado: false } });
  }

  // ---------- UTMs com gasto (o gasto vem da Meta pelo id dentro da UTM) ----------
  if (rota === '/utms2') {
    const por = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'src'].includes(url.searchParams.get('por')) ? url.searchParams.get('por') : 'utm_campaign';
    const { de, ate, deMs, ateMs } = datas(url, 1);
    const produto = url.searchParams.get('produto') || null;
    const q = (url.searchParams.get('q') || '').toLowerCase();
    const [rows, taxas, custos] = await Promise.all([
      env.DB.prepare(`SELECT COALESCE(${por}, '(sem)') chave, produto, COUNT(*) vendas, SUM(${FAT}) bruto, SUM(${LIQ}) liquido
          FROM pedidos WHERE status = 'aprovado' AND criado >= ? AND criado < ? ${produto ? 'AND produto = ?' : ''} ${DASH} GROUP BY 1, 2`)
        .bind(...[deMs, ateMs, ...(produto ? [produto] : []), ...bDash]).all(),
      lerConfig(env, 'taxas', {}), lerConfig(env, 'custos', {}),
    ]);
    const nivel = { utm_campaign: 'campanhas', utm_medium: 'conjuntos', utm_content: 'anuncios' }[por];
    let meta = null;
    if (nivel) { try { meta = await tabelaCompleta(env, nivel, de, ate, deMs, ateMs, produto, painel); } catch (e) { meta = null; } }
    const grupos = {};
    for (const r of rows.results) {
      const g = (grupos[r.chave] ||= { chave: r.chave, vendas: 0, bruto: 0, liquido: 0, custo: 0 });
      g.vendas += r.vendas; g.bruto += r.bruto || 0; g.liquido += r.liquido || 0; g.custo += (Number((custos || {})[r.produto]) || 0) * r.vendas;
    }
    const usados = new Set();
    const linhas = Object.values(grupos).map((g) => {
      let ml = null;
      if (meta) {
        const id = idDoUtm(g.chave);
        ml = meta.find((x) => (id && x.id === id) || (!id && x.nome === nomeDoUtm(g.chave)));
        if (ml) usados.add(ml.id);
      }
      const gasto = ml ? ml.gasto : null;
      const c = calcularLucro(taxas || {}, { bruto: g.bruto, liquido: g.liquido, gasto: gasto || 0, vendas: g.vendas, custoProduto: g.custo });
      return { chave: g.chave, vendas: g.vendas, faturamento: g.bruto, liquido: g.liquido, gasto, lucro: meta ? c.lucro : null,
        ic: ml ? ml.ic : null, cliques: ml ? ml.cliques : null, impressoes: ml ? ml.impressoes : null };
    });
    if (meta) {
      // gasto de campanhas que não trouxeram venda ("Não atribuído (sem venda)")
      const resto = meta.filter((x) => !usados.has(x.id) && x.gasto > 0);
      if (resto.length) {
        const t = resto.reduce((s, x) => ({ gasto: s.gasto + x.gasto, ic: s.ic + x.ic, cliques: s.cliques + x.cliques, impressoes: s.impressoes + x.impressoes }), { gasto: 0, ic: 0, cliques: 0, impressoes: 0 });
        const c = calcularLucro(taxas || {}, { gasto: t.gasto });
        linhas.push({ chave: 'Não atribuído (sem venda)', sem_venda: true, vendas: 0, faturamento: 0, liquido: 0, lucro: c.lucro, ...t });
      }
    }
    const filtradas = q ? linhas.filter((l) => String(l.chave).toLowerCase().includes(q)) : linhas;
    filtradas.sort((a, b) => (b.vendas - a.vendas) || ((b.gasto || 0) - (a.gasto || 0)));
    return json({ por, linhas: filtradas, meta: !!meta, erros: meta?.erros || [] });
  }

  // ---------- testar página (até 20 por hora) ----------
  if (rota === '/testar-pagina' && metodo === 'POST') {
    const d = await req.json().catch(() => ({}));
    let alvo;
    try { alvo = new URL(String(d.url || '').trim()); if (!/^https?:$/.test(alvo.protocol)) throw 0; } catch { return json({ erro: 'endereço inválido' }, 400); }
    const hora = Math.floor(Date.now() / 3600000);
    const cont = (await lerConfig(env, 'testes_hora', {})) || {};
    const usados = cont.h === hora ? cont.n : 0;
    if (usados >= 20) return json({ erro: 'limite de 20 testes por hora' }, 429);
    await gravarConfig(env, 'testes_hora', { h: hora, n: usados + 1 });
    let html = '', status = 0, final = alvo.href;
    try {
      const r = await fetch(alvo.href, { redirect: 'follow', headers: { 'user-agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Instagram' } });
      status = r.status; final = r.url; html = (await r.text()).slice(0, 2000000);
    } catch (e) { return json({ erro: `não abriu: ${e.message}` }, 400); }
    const origem = url.origin.replace(/^https?:\/\//, '');
    const temScript = new RegExp(`${origem.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}/u\\.js|rastreamento-proprio[^"']*/u\\.js`).test(html);
    const pixels = [...new Set([...html.matchAll(/fbq\(\s*['"]init['"]\s*,\s*['"](\d{6,})['"]/g)].map((x) => x[1]))];
    const links = [...html.matchAll(/href\s*=\s*["']([^"']+)["']/g)].map((x) => x[1]);
    const checkout = links.filter((h) => /wiapy|hotmart|kiwify|cakto|kirvano|ticto|perfectpay|greenn|braip|monetizze|hub\.la|lastlink|payt|yampi|cartpanda|appmax|stripe|checkout|pay\./i.test(h));
    const itens = [
      { ok: status >= 200 && status < 400, texto: `Página respondeu (${status})` },
      { ok: temScript, texto: temScript ? 'Script da Trackify instalado' : 'Script da Trackify não encontrado no HTML' },
      { ok: /data-pixel/.test(html) || pixels.length > 0, texto: pixels.length ? `Pixel da Meta na página: ${pixels.join(', ')}` : 'Nenhum Pixel da Meta no HTML' },
      { ok: checkout.length > 0, texto: checkout.length ? `${checkout.length} link(s) de checkout encontrados` : 'Nenhum link de checkout no HTML (pode abrir por JavaScript)' },
      { ok: /data-back/.test(html), texto: /data-back/.test(html) ? 'Back redirect ligado' : 'Back redirect não configurado (opcional)', opcional: true },
    ];
    return json({ url: final, itens, restantes: 19 - usados });
  }

  return null;
}
