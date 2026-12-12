// Rastreamento próprio: Worker principal.
//   POST /c            -> visita vinda do script de página (u.js)
//   POST /c/v, /c/e    -> página vista (mapa de calor) e evento (checkout, lead)
//   GET  /ab/<id>.js   -> script do teste A/B
//   POST /wh/<id>      -> webhook de checkout
//   /api/*             -> painel (precisa de login)
//   resto              -> arquivos estáticos (public/: painel e u.js)

import { UTMS, VID_RE, json, cors, randomId, hmacHex, safeEqual, diaParaMs, cut, lerConfig, gravarConfig, diaBR, calcularLucro } from './util.js';
import { rotasPainel, datas, despesasNoPeriodo } from './painel.js';
import { gastoMeta, limparCacheVelho } from './meta.js';
import { abrirPainel, rotasDashboards } from './dashboards.js';
import { enviarParaMeta, dadosDaVisita, pixelsAtivos } from './capi.js';
import { rodarRegras } from './regras.js';
import { receberWebhook, PLATAFORMAS } from './webhooks.js';
import { estatisticasAB, scriptAB } from './ab.js';
import { rotasDispositivos, enviarRelatorio } from './push.js';
import { rotasApp } from './app.js';

const COOKIE = 'rp_sessao';
const SESSAO_DIAS = 30;

// ---------- login ----------
async function criarSessao(env) {
  const exp = Date.now() + SESSAO_DIAS * 86400000;
  const assinatura = await hmacHex(env.ADMIN_PASSWORD, `sessao:${exp}`);
  return `${exp}.${assinatura}`;
}

async function logado(env, req) {
  const c = req.headers.get('cookie') || '';
  const m = c.match(new RegExp(`${COOKIE}=([0-9]+)\\.([0-9a-f]+)`));
  if (!m || !env.ADMIN_PASSWORD) return false;
  if (Number(m[1]) < Date.now()) return false;
  return safeEqual(m[2], await hmacHex(env.ADMIN_PASSWORD, `sessao:${m[1]}`));
}

function cookieSessao(valor, req, maxAge) {
  const seguro = new URL(req.url).protocol === 'https:' ? '; Secure' : '';
  return `${COOKIE}=${valor}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${seguro}`;
}

// ---------- visita (script de UTM) ----------
async function coletar(env, req) {
  let d;
  try { d = JSON.parse(await req.text()); } catch { return cors(json({ ok: false }, 400)); }
  const vid = (String(d.vid || '').match(VID_RE) || [])[1];
  if (!vid) return cors(json({ ok: false }, 400));

  const agora = Date.now();
  const p = d.p || {};
  const temClique = UTMS.some((u) => p[u]) || p.fbclid;
  const cf = req.cf || {};
  const ip = req.headers.get('cf-connecting-ip');
  const ua = req.headers.get('user-agent');
  const vals = Object.fromEntries(UTMS.map((u) => [u, cut(p[u], 300)]));

  // Primeira visita cria; as seguintes só trocam as UTMs quando veio um clique novo (último clique).
  await env.DB.prepare(`INSERT INTO visitas (id, criado, visto, utm_source, utm_medium, utm_campaign, utm_content, utm_term,
      src, fbclid, fbc, fbp, pagina, referrer, ip, user_agent, pais, cidade)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
      ON CONFLICT(id) DO UPDATE SET visto=excluded.visto, pageviews=visitas.pageviews+1,
        ip=excluded.ip, user_agent=excluded.user_agent, pais=excluded.pais, cidade=excluded.cidade,
        fbp=COALESCE(excluded.fbp, visitas.fbp), fbc=COALESCE(excluded.fbc, visitas.fbc),
        utm_source=CASE WHEN ?19 THEN excluded.utm_source ELSE visitas.utm_source END,
        utm_medium=CASE WHEN ?19 THEN excluded.utm_medium ELSE visitas.utm_medium END,
        utm_campaign=CASE WHEN ?19 THEN excluded.utm_campaign ELSE visitas.utm_campaign END,
        utm_content=CASE WHEN ?19 THEN excluded.utm_content ELSE visitas.utm_content END,
        utm_term=CASE WHEN ?19 THEN excluded.utm_term ELSE visitas.utm_term END,
        src=CASE WHEN ?19 THEN excluded.src ELSE visitas.src END,
        fbclid=CASE WHEN ?19 THEN excluded.fbclid ELSE visitas.fbclid END`)
    .bind(vid, agora, agora, vals.utm_source, vals.utm_medium, vals.utm_campaign, vals.utm_content, vals.utm_term,
      cut(p.src, 300), cut(p.fbclid, 500), cut(d.fbc, 600), cut(d.fbp, 100), cut(d.url, 1000), cut(d.ref, 1000),
      cut(ip, 64), cut(ua, 400), cut(cf.country, 8), cut(cf.city, 80), temClique ? 1 : 0)
    .run();

  // Jornada: guarda cada clique de anúncio (o mesmo clique recarregado não conta de novo).
  if (d.novo && temClique) {
    const ult = await env.DB.prepare('SELECT quando, fbclid, utm_campaign, utm_content FROM toques WHERE vid = ? ORDER BY quando DESC LIMIT 1').bind(vid).first();
    const repetido = ult && (p.fbclid ? ult.fbclid === p.fbclid
      : agora - ult.quando < 30 * 60000 && ult.utm_campaign == vals.utm_campaign && ult.utm_content == vals.utm_content);
    if (!repetido) {
      await env.DB.prepare(`INSERT INTO toques (vid, quando, utm_source, utm_medium, utm_campaign, utm_content, utm_term, src, fbclid, pagina, referrer)
          VALUES (?,?,?,?,?,?,?,?,?,?,?)`)
        .bind(vid, agora, vals.utm_source, vals.utm_medium, vals.utm_campaign, vals.utm_content, vals.utm_term,
          cut(p.src, 300), cut(p.fbclid, 500), cut(semParametros(d.url), 500), cut(d.ref, 500)).run();
    }
  }
  return cors(json({ ok: true }));
}

function semParametros(u) {
  try { const x = new URL(u); return x.origin + x.pathname; } catch { return null; }
}

// Página vista: rolagem, tempo e cliques (mapa de calor) e variante do teste A/B.
async function coletarVista(env, req) {
  let d;
  try { d = JSON.parse(await req.text()); } catch { return cors(json({ ok: false }, 400)); }
  const vid = (String(d.vid || '').match(VID_RE) || [])[1];
  if (!vid || !/^pv[0-9a-z]{16}$/.test(d.id || '')) return cors(json({ ok: false }, 400));
  const n = (v, max) => { const x = Math.round(Number(v)); return Number.isFinite(x) ? Math.max(0, Math.min(x, max)) : null; };
  const cliques = Array.isArray(d.cliques)
    ? d.cliques.slice(0, 80).filter((c) => Array.isArray(c)).map((c) => [n(c[0] * 10, 1000) / 10, n(c[1], 200000), cut(c[2], 50) || ''])
    : [];
  const ab = /^ab[0-9a-z]+:[A-Z]$/.test(d.ab || '') ? d.ab : null;
  await env.DB.prepare(`INSERT INTO vistas (id, vid, quando, pagina, movel, largura, altura_doc, rolagem, tempo, cliques, ab)
      VALUES (?,?,?,?,?,?,?,?,?,?,?)
      ON CONFLICT(id) DO UPDATE SET rolagem=MAX(vistas.rolagem, excluded.rolagem), tempo=MAX(vistas.tempo, excluded.tempo),
        altura_doc=excluded.altura_doc, cliques=excluded.cliques`)
    .bind(d.id, vid, Date.now(), cut(semParametros(d.url), 500), d.movel ? 1 : 0, n(d.largura, 10000), n(d.altura_doc, 200000),
      n(d.rolagem, 100), n(d.tempo, 86400), JSON.stringify(cliques), ab).run();
  return cors(json({ ok: true }));
}

// Evento de página: InitiateCheckout e Lead. Guarda e-mail/telefone digitados na visita (correspondência avançada).
async function coletarEvento(env, req, ctx) {
  let d;
  try { d = JSON.parse(await req.text()); } catch { return cors(json({ ok: false }, 400)); }
  const vid = (String(d.vid || '').match(VID_RE) || [])[1] || null;
  if (!/^ev[0-9a-z]{16}$/.test(d.id || '') || !['InitiateCheckout', 'Lead'].includes(d.nome)) return cors(json({ ok: false }, 400));
  await env.DB.prepare(`INSERT OR IGNORE INTO eventos (id, vid, quando, nome, pagina, destino, fbp, fbc, ip, user_agent) VALUES (?,?,?,?,?,?,?,?,?,?)`)
    .bind(d.id, vid, Date.now(), d.nome, cut(semParametros(d.url), 500), cut(d.destino, 500), cut(d.fbp, 100), cut(d.fbc, 600),
      cut(req.headers.get('cf-connecting-ip'), 64), cut(req.headers.get('user-agent'), 400)).run();
  const email = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email || '') ? cut(String(d.email).toLowerCase(), 200) : null;
  const tel = /^\d{10,13}$/.test(d.telefone || '') ? d.telefone : null;
  if (vid && (email || tel)) {
    await env.DB.prepare('UPDATE visitas SET email = COALESCE(?, email), telefone = COALESCE(?, telefone) WHERE id = ?').bind(email, tel, vid).run();
  }
  // Mesmo event_id do Pixel do navegador: a Meta junta os dois e conta uma vez só.
  const tarefa = (async () => {
    const vis = await dadosDaVisita(env, vid);
    await enviarParaMeta(env, {
      evento: d.nome, event_id: d.id, quando: Date.now(), pagina: semParametros(d.url) || vis.pagina, vid,
      email: email || vis.email, telefone: tel || vis.telefone, pais: vis.pais, cidade: vis.cidade,
      ip: req.headers.get('cf-connecting-ip') || vis.ip, ua: req.headers.get('user-agent') || vis.ua,
      fbp: d.fbp || vis.fbp, fbc: d.fbc || vis.fbc,
    }, (r) => (d.nome === 'Lead' ? r.lead === true : r.ic !== false) && {});
  })().catch((e) => console.error('CAPI', e));
  if (ctx && ctx.waitUntil) ctx.waitUntil(tarefa);
  return cors(json({ ok: true }));
}

// ---------- API do painel ----------
function periodo(url) {
  const de = diaParaMs(url.searchParams.get('de')) ?? Date.now() - 7 * 86400000;
  const ate = diaParaMs(url.searchParams.get('ate'), true) ?? Date.now() + 60000;
  return [de, ate];
}

function filtroPedidos(url, painel) {
  const [de, ate] = periodo(url);
  const w = ['criado >= ?', 'criado < ?'];
  const b = [de, ate];
  const st = url.searchParams.get('status');
  if (st && st !== 'todos') { w.push('status = ?'); b.push(st); } else { w.push("status != 'abandonado'"); }
  const prod = url.searchParams.get('produto');
  if (prod) { w.push('produto = ?'); b.push(prod); }
  if (painel) { w.push(painel.sqlProduto); b.push(painel.bindProduto); }
  const q = (url.searchParams.get('q') || '').trim();
  if (q) {
    w.push('(email LIKE ? OR produto LIKE ? OR utm_campaign LIKE ? OR utm_content LIKE ? OR id_externo LIKE ?)');
    for (let i = 0; i < 5; i++) b.push(`%${q}%`);
  }
  return { where: w.join(' AND '), binds: b };
}

const COLS_PEDIDO = ['criado', 'status', 'produto', 'valor', 'valor_liquido', 'moeda', 'valor_brl', 'liquido_brl', 'pagamento', 'email', 'nome', 'pais',
  'utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'src', 'sck', 'plataforma', 'id_externo', 'vid'];

// Trava de senha: cada tentativa conta antes de conferir a senha (de forma atômica, sem corrida).
// Mais de 10 tentativas por IP em 15 minutos bloqueiam aquele IP; acertar a senha zera o contador.
// O contador geral só deixa a resposta mais lenta, para um ataque não conseguir trancar o dono do lado de fora.
const JANELA_LOGIN = 15 * 60000;
const SQL_TENTATIVA = `INSERT INTO login_falhas (chave, n, desde) VALUES (?, 1, ?)
  ON CONFLICT(chave) DO UPDATE SET n = CASE WHEN desde > ? THEN n + 1 ELSE 1 END,
    desde = CASE WHEN desde > ? THEN desde ELSE excluded.desde END
  RETURNING n`;
function expandirIPv6(ip) {
  const [a, b = ''] = ip.split('::');
  const ini = a ? a.split(':') : [], fim = b ? b.split(':') : [];
  const meio = ip.includes('::') ? Array(8 - ini.length - fim.length).fill('0') : [];
  return [...ini, ...meio, ...fim].map((x) => x.toLowerCase().padStart(4, '0'));
}
async function contarTentativa(env, chave) {
  const agora = Date.now(), corte = agora - JANELA_LOGIN;
  const r = await env.DB.prepare(SQL_TENTATIVA).bind(chave, agora, corte, corte).first()
    .catch((e) => { console.error('login_falhas', e.message); return null; });
  return r ? r.n : null; // null = não deu para contar
}

async function api(env, req, url) {
  const rota = url.pathname.replace(/^\/api/, '');
  const metodo = req.method;

  if (rota === '/login' && metodo === 'POST') {
    let ip = req.headers.get('cf-connecting-ip') || 'local';
    // IPv6: conta pelo bloco /64, que costuma ser de um mesmo aparelho ou rede, para não driblar a trava trocando o fim do endereço
    if (ip.includes(':')) ip = expandirIPv6(ip).slice(0, 4).join(':') + '::/64';
    const [porIp, geral] = await Promise.all([contarTentativa(env, 'ip:' + ip), contarTentativa(env, 'total')]);
    if (porIp === null) return json({ erro: 'trava de senha indisponível: rode as migrações do banco (npm run banco)' }, 503);
    if (porIp > 10) return json({ erro: 'muitas tentativas, espere 15 minutos' }, 429);
    const { senha } = await req.json().catch(() => ({}));
    if (!env.ADMIN_PASSWORD || !safeEqual(senha, env.ADMIN_PASSWORD)) {
      await new Promise((r) => setTimeout(r, geral > 50 ? 3000 : 600));
      return json({ erro: 'senha incorreta' }, 401);
    }
    await env.DB.prepare('DELETE FROM login_falhas WHERE chave = ?').bind('ip:' + ip).run().catch(() => {});
    return json({ ok: true }, 200, { 'set-cookie': cookieSessao(await criarSessao(env), req, SESSAO_DIAS * 86400) });
  }
  if (rota === '/logout') return json({ ok: true }, 200, { 'set-cookie': cookieSessao('', req, 0) });

  if (!(await logado(env, req))) return json({ erro: 'faça login' }, 401);

  if (rota === '/eu') return json({ ok: true, base: url.origin });

  const disp = await rotasDispositivos(env, req, rota, metodo);
  if (disp) return disp;

  const dsh = await rotasDashboards(env, req, url, rota, metodo);
  if (dsh) return dsh;

  // ?dash=<id>: as telas mostram só as vendas, o gasto e as despesas daquele dashboard
  const dashId = url.searchParams.get('dash');
  const painel = dashId ? await abrirPainel(env, dashId) : null;
  if (dashId && !painel) return json({ erro: 'esse dashboard não existe mais', sem_dash: true }, 404);

  const resp = await rotasPainel(env, req, url, rota, metodo, painel);
  if (resp) return resp;

  // Pedidos
  if (rota === '/pedidos' || rota === '/pedidos.csv') {
    const { where, binds } = filtroPedidos(url, painel);
    const csv = rota.endsWith('.csv');
    const limit = csv ? 50000 : Math.min(Number(url.searchParams.get('limit')) || 100, 500);
    const offset = csv ? 0 : Number(url.searchParams.get('offset')) || 0;
    const rows = (await env.DB.prepare(`SELECT id, ${COLS_PEDIDO.join(',')} FROM pedidos WHERE ${where} ORDER BY criado DESC LIMIT ? OFFSET ?`)
      .bind(...binds, limit, offset).all()).results;
    if (csv) {
      const esc = (v) => (v === null || v === undefined ? '' : `"${(typeof v === 'string' ? v.replace(/^[=+\-@\t\r]/, "'$&") : String(v)).replace(/"/g, '""')}"`);
      const linhas = [COLS_PEDIDO.join(';'), ...rows.map((r) => COLS_PEDIDO.map((c) =>
        esc(c === 'criado' ? new Date(r[c] - 3 * 3600000).toISOString().replace('T', ' ').slice(0, 19) : r[c])).join(';'))];
      return new Response('﻿' + linhas.join('\n'), {
        headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': 'attachment; filename="pedidos.csv"' },
      });
    }
    const tot = await env.DB.prepare(`SELECT COUNT(*) n,
        SUM(CASE WHEN status='aprovado' THEN 1 ELSE 0 END) aprovados,
        SUM(CASE WHEN status='aprovado' THEN COALESCE(valor_brl, valor) ELSE 0 END) faturamento,
        SUM(CASE WHEN status='aprovado' THEN COALESCE(liquido_brl, valor_brl, valor_liquido, valor) ELSE 0 END) liquido,
        SUM(CASE WHEN status='pendente' THEN 1 ELSE 0 END) pendentes,
        SUM(CASE WHEN status IN ('reembolsado','chargeback') THEN 1 ELSE 0 END) reembolsos,
        SUM(CASE WHEN status='aprovado' AND utm_source IS NULL AND vid IS NULL THEN 1 ELSE 0 END) sem_rastreio,
        SUM(CASE WHEN status='aprovado' AND vid IS NOT NULL THEN 1 ELSE 0 END) com_jornada,
        SUM(CASE WHEN status='aprovado' AND vid IS NOT NULL AND (SELECT COUNT(*) FROM toques t WHERE t.vid = pedidos.vid AND t.quando <= pedidos.criado) > 1 THEN 1 ELSE 0 END) multitoque
        FROM pedidos WHERE ${where}`).bind(...binds).first();
    return json({ pedidos: rows, totais: tot });
  }

  // Dashboard: período atual + período anterior do mesmo tamanho, para as variações.
  if (rota === '/dashboard') {
    const [de, ate] = periodo(url);
    const pde = de - (ate - de);
    const FAT = 'COALESCE(valor_brl, valor)';
    const LIQ = 'COALESCE(liquido_brl, valor_brl, valor_liquido, valor)';
    const resumo = (a, b) => env.DB.prepare(`SELECT
        SUM(status='aprovado') aprovados,
        SUM(CASE WHEN status='aprovado' THEN ${FAT} ELSE 0 END) faturamento,
        SUM(CASE WHEN status='aprovado' THEN ${LIQ} ELSE 0 END) liquido,
        SUM(status NOT IN ('abandonado','outro')) iniciadas,
        SUM(status='pendente') pendentes,
        SUM(status IN ('reembolsado','chargeback')) reembolsos
        FROM pedidos WHERE criado >= ? AND criado < ?`).bind(a, b).first();
    const DIA = "strftime('%Y-%m-%d', (criado - 10800000) / 1000, 'unixepoch')";
    const [atual, anterior, serie, pagamento, vis, campanhas] = await Promise.all([
      resumo(de, ate),
      resumo(pde, de),
      env.DB.prepare(`SELECT ${DIA} dia, COUNT(*) vendas, SUM(${FAT}) faturamento, SUM(${LIQ}) liquido
          FROM pedidos WHERE status='aprovado' AND criado >= ? AND criado < ? GROUP BY dia ORDER BY dia`).bind(pde, ate).all(),
      env.DB.prepare(`SELECT COALESCE(pagamento, 'Outros') pagamento, COUNT(*) n FROM pedidos
          WHERE status='aprovado' AND criado >= ? AND criado < ? GROUP BY 1 ORDER BY n DESC`).bind(de, ate).all(),
      env.DB.prepare(`SELECT COUNT(*) visitantes, SUM(pageviews) pageviews,
          (SELECT COUNT(DISTINCT COALESCE(vid, id)) FROM eventos WHERE nome = 'InitiateCheckout' AND quando >= ?1 AND quando < ?2) ics
          FROM visitas WHERE visto >= ?1 AND visto < ?2`).bind(de, ate).first(),
      env.DB.prepare(`SELECT utm_campaign campanha,
          SUM(CASE WHEN criado >= ?1 THEN ${FAT} ELSE 0 END) faturamento,
          SUM(criado >= ?1) vendas,
          SUM(CASE WHEN criado < ?1 THEN ${FAT} ELSE 0 END) anterior
          FROM pedidos WHERE status='aprovado' AND utm_campaign IS NOT NULL AND criado >= ?2 AND criado < ?3
          GROUP BY utm_campaign HAVING vendas > 0 ORDER BY faturamento DESC LIMIT 6`).bind(de, pde, ate).all(),
    ]);
    return json({
      de, ate, atual, anterior,
      serie: serie.results, pagamento: pagamento.results, campanhas: campanhas.results,
      funil: { visitantes: vis?.visitantes || 0, pageviews: vis?.pageviews || 0, ics: vis?.ics || 0, iniciadas: atual?.iniciadas || 0, aprovadas: atual?.aprovados || 0 },
    });
  }

  // Resumo (dashboard). Filtros: fonte, plataforma, produto.
  if (rota === '/resumo') {
    const [de, ate] = periodo(url);
    const FAT = 'COALESCE(valor_brl, valor)';
    const LIQ = 'COALESCE(liquido_brl, valor_brl, valor_liquido, valor)';
    const BR = '(criado - 10800000) / 1000';
    const w = [], fb = [];
    for (const [p, col] of [['fonte', 'utm_source'], ['plataforma', 'plataforma'], ['produto', 'produto']]) {
      const v = url.searchParams.get(p);
      if (!v) continue;
      if (v === '(sem)') w.push(`${col} IS NULL`); else { w.push(`${col} = ?`); fb.push(v); }
    }
    if (painel) { w.push(painel.sqlProduto); fb.push(painel.bindProduto); }
    const P = `FROM pedidos WHERE criado >= ? AND criado < ?${w.length ? ' AND ' + w.join(' AND ') : ''}`;
    const B = [de, ate, ...fb];
    const q = (sql, binds = B) => env.DB.prepare(sql).bind(...binds);
    const grupo = (col, extra = '') => q(`SELECT COALESCE(${col}, '(sem)') chave, COUNT(*) n, SUM(${FAT}) valor ${P} AND status = 'aprovado' ${extra}
        GROUP BY 1 ORDER BY n DESC LIMIT 30`).all();
    const fonte = url.searchParams.get('fonte');
    // Visitas não têm produto: num dashboard, valem as das páginas dele (sem páginas cadastradas, ficam de fora)
    const site = (col) => (painel ? ` AND ${painel.sqlSite(col)}` : ''), bSite = painel ? [painel.bindSite] : [];
    const semVisitas = painel && !painel.temSites;
    const fonteVis = (fonte ? (fonte === '(sem)' ? ' AND utm_source IS NULL' : ' AND utm_source = ?') : '') + site('pagina');
    const bVis = [de, ate, ...(fonte && fonte !== '(sem)' ? [fonte] : []), ...bSite];
    const DP = painel ? `AND ${painel.sqlProduto}` : '', bDP = painel ? [painel.bindProduto] : [];
    const VIDS = `SELECT id FROM visitas WHERE visto >= ? AND visto < ?${fonteVis}`;

    const [tot, pag, produtos, fontes, posic, paises, semana, horas, vis, ics, leads, jornada, tempos, paginas, testes, opF, opP, opR] = await Promise.all([
      q(`SELECT SUM(status='aprovado') aprovados,
          SUM(CASE WHEN status='aprovado' THEN ${FAT} ELSE 0 END) bruto,
          SUM(CASE WHEN status='aprovado' THEN ${LIQ} ELSE 0 END) liquido,
          SUM(status='pendente') pendentes, SUM(CASE WHEN status='pendente' THEN ${FAT} ELSE 0 END) pendentes_valor,
          SUM(status='reembolsado') reembolsadas, SUM(CASE WHEN status='reembolsado' THEN ${FAT} ELSE 0 END) reembolsadas_valor,
          SUM(status='devolvido') devolvidas, SUM(CASE WHEN status='devolvido' THEN ${FAT} ELSE 0 END) devolvidas_valor,
          SUM(status='chargeback') chargebacks, SUM(CASE WHEN status='chargeback' THEN ${FAT} ELSE 0 END) chargeback_valor,
          SUM(status NOT IN ('abandonado','outro')) iniciadas,
          SUM(status='aprovado' AND utm_source IS NULL AND vid IS NULL) sem_rastreio ${P}`).first(),
      q(`SELECT COALESCE(pagamento, 'Outros') pagamento, SUM(status='aprovado') aprovados,
          SUM(status IN ('aprovado','reembolsado','chargeback','devolvido')) pagos,
          SUM(status IN ('aprovado','reembolsado','chargeback','devolvido','pendente','recusado')) tentativas
          ${P} GROUP BY 1`).all(),
      grupo('produto'),
      grupo('utm_source'),
      grupo('utm_term'),
      grupo('pais'),
      q(`SELECT CAST(strftime('%w', ${BR}, 'unixepoch') AS INTEGER) chave, COUNT(*) n ${P} AND status='aprovado' GROUP BY 1`).all(),
      q(`SELECT CAST(strftime('%H', ${BR}, 'unixepoch') AS INTEGER) chave, COUNT(*) n, SUM(${FAT}) bruto, SUM(${LIQ}) liquido
          ${P} AND status='aprovado' GROUP BY 1`).all(),
      env.DB.prepare(`SELECT COUNT(*) n FROM visitas WHERE visto >= ? AND visto < ?${fonteVis}`).bind(...bVis).first(),
      env.DB.prepare(`SELECT COUNT(DISTINCT COALESCE(vid, id)) n FROM eventos WHERE nome = 'InitiateCheckout' AND quando >= ? AND quando < ?${site('pagina')}
          ${fonte ? `AND vid IN (${VIDS})` : ''}`).bind(de, ate, ...bSite, ...(fonte ? bVis : [])).first(),
      env.DB.prepare(`SELECT COUNT(DISTINCT COALESCE(vid, id)) n FROM eventos WHERE nome = 'Lead' AND quando >= ? AND quando < ?${site('pagina')}
          ${fonte ? `AND vid IN (${VIDS})` : ''}`).bind(de, ate, ...bSite, ...(fonte ? bVis : [])).first(),
      q(`SELECT SUM(vid IS NOT NULL) com_jornada,
          SUM(vid IS NOT NULL AND (SELECT COUNT(*) FROM toques t WHERE t.vid = pedidos.vid AND t.quando <= pedidos.criado) > 1) multitoque
          ${P} AND status='aprovado'`).first(),
      q(`SELECT criado - (SELECT MIN(quando) FROM toques t WHERE t.vid = pedidos.vid) d ${P} AND status='aprovado' AND vid IS NOT NULL LIMIT 2000`).all(),
      env.DB.prepare(`SELECT v.pagina, COUNT(DISTINCT v.vid) visitantes,
          (SELECT COUNT(DISTINCT p.id) FROM pedidos p WHERE p.status = 'aprovado' AND p.criado >= ?1
             AND p.vid IN (SELECT vid FROM vistas x WHERE x.pagina = v.pagina AND x.quando >= ?1 AND x.quando < ?2)) vendas
          FROM vistas v WHERE v.quando >= ?1 AND v.quando < ?2 ${painel ? 'AND ' + painel.sqlSite('v.pagina', '?3') : ''} GROUP BY v.pagina ORDER BY visitantes DESC LIMIT 8`).bind(de, ate, ...bSite).all(),
      env.DB.prepare(`SELECT * FROM testes_ab WHERE ativo = 1 ${painel ? 'AND ' + painel.sqlSite('variantes') : ''} ORDER BY criado DESC LIMIT 3`).bind(...bSite).all(),
      env.DB.prepare(`SELECT DISTINCT COALESCE(utm_source, '(sem)') v FROM pedidos WHERE criado >= ? AND criado < ? AND status != 'abandonado' ${DP} LIMIT 60`).bind(de, ate, ...bDP).all(),
      env.DB.prepare(`SELECT DISTINCT plataforma v FROM pedidos WHERE criado >= ? AND criado < ? AND plataforma IS NOT NULL ${DP} LIMIT 60`).bind(de, ate, ...bDP).all(),
      env.DB.prepare(`SELECT DISTINCT produto v FROM pedidos WHERE criado >= ? AND criado < ? AND produto IS NOT NULL AND status != 'abandonado' ${DP} LIMIT 80`).bind(de, ate, ...bDP).all(),
    ]);
    const ds = tempos.results.map((r) => r.d).filter((d) => d != null && d >= 0).sort((a, b) => a - b);
    const ab = [];
    for (const t of testes.results) {
      const e = await estatisticasAB(env, t);
      ab.push({ id: t.id, nome: t.nome, visitantes: e.visitantes, vendas: e.vendas,
        variantes: e.variantes.map((v) => ({ v: v.v, visitantes: v.visitantes, vendas: v.vendas, rpv: v.rpv, chance: v.chance, peso: v.peso })) });
    }
    const lista = (r) => r.results.map((x) => x.v).sort((a, b) => String(a).localeCompare(String(b), 'pt-BR'));
    // Gasto da Meta, impostos, taxas, custos e despesas (tela Taxas e Despesas)
    const dd = datas(url, 7);
    let meta = null, metaErro = null;
    try { meta = await gastoMeta(env, dd.de, dd.ate, painel); } catch (e) { metaErro = e.message; }
    if (meta && meta.erros.length) metaErro = meta.erros.map((e) => `${e.nome}: ${e.erro}`).join(' · ');
    const [taxasCfg, custos, desp, porProduto] = await Promise.all([
      lerConfig(env, 'taxas', {}), lerConfig(env, 'custos', {}), despesasNoPeriodo(env, dd.de, dd.ate, painel),
      q(`SELECT produto, COUNT(*) n ${P} AND status = 'aprovado' GROUP BY produto`).all(),
    ]);
    const custoProduto = porProduto.results.reduce((t, r) => t + (Number((custos || {})[r.produto]) || 0) * r.n, 0);
    const custosCalc = calcularLucro(taxasCfg || {}, { bruto: tot?.bruto || 0, liquido: tot?.liquido || 0, gasto: meta ? meta.gasto : 0,
      vendas: tot?.aprovados || 0, custoProduto, despesas: desp.total });
    return json({
      de, ate, gasto: meta ? meta.gasto : null, meta_erro: metaErro, gasto_horas: meta ? meta.horas : null,
      cliques: meta ? meta.cliques : null, custos: custosCalc, taxas_cfg: taxasCfg || {}, totais: tot,
      pagamento: pag.results, produtos: produtos.results, fontes: fontes.results, posicionamentos: posic.results, paises: paises.results,
      semana: semana.results, horas: horas.results,
      funil: { cliques: meta ? meta.cliques : null, visitantes: semVisitas ? null : vis?.n || 0, ics: semVisitas ? null : ics?.n || 0, iniciadas: tot?.iniciadas || 0, aprovadas: tot?.aprovados || 0 },
      leads: semVisitas ? null : leads?.n || 0,
      jornada: { com_jornada: jornada?.com_jornada || 0, multitoque: jornada?.multitoque || 0, tempo_mediano: ds.length ? ds[Math.floor(ds.length / 2)] : null },
      paginas: paginas.results.filter((p) => p.pagina).sort((a, b) => b.vendas - a.vendas || b.visitantes - a.visitantes).slice(0, 5),
      testes: ab,
      opcoes: { fontes: lista(opF), plataformas: lista(opP), produtos: lista(opR) },
    });
  }

  // Relatório de UTMs
  if (rota === '/utms') {
    const por = url.searchParams.get('por');
    const campo = UTMS.includes(por) || por === 'src' ? por : 'utm_campaign';
    const [de, ate] = periodo(url);
    const rows = (await env.DB.prepare(`SELECT COALESCE(${campo}, '(sem)') chave,
        COUNT(*) pedidos,
        SUM(CASE WHEN status='aprovado' THEN 1 ELSE 0 END) aprovados,
        SUM(CASE WHEN status='pendente' THEN 1 ELSE 0 END) pendentes,
        SUM(CASE WHEN status='aprovado' THEN COALESCE(valor_brl, valor) ELSE 0 END) faturamento,
        SUM(CASE WHEN status='aprovado' THEN COALESCE(liquido_brl, valor_brl, valor_liquido, valor) ELSE 0 END) liquido
        FROM pedidos WHERE criado >= ? AND criado < ? AND status != 'abandonado' ${painel ? 'AND ' + painel.sqlProduto : ''}
        GROUP BY chave ORDER BY faturamento DESC, pedidos DESC LIMIT 500`).bind(de, ate, ...(painel ? [painel.bindProduto] : [])).all()).results;
    const vis = (await env.DB.prepare(`SELECT COALESCE(${campo}, '(sem)') chave, COUNT(*) visitantes
        FROM visitas WHERE visto >= ? AND visto < ? ${painel ? 'AND ' + painel.sqlSite('pagina') : ''} GROUP BY chave`).bind(de, ate, ...(painel ? [painel.bindSite] : [])).all()).results;
    const mv = Object.fromEntries(vis.map((v) => [v.chave, v.visitantes]));
    for (const r of rows) r.visitantes = mv[r.chave] || 0;
    for (const v of vis) if (!rows.find((r) => r.chave === v.chave)) rows.push({ chave: v.chave, pedidos: 0, aprovados: 0, pendentes: 0, faturamento: 0, liquido: 0, visitantes: v.visitantes });
    return json({ por: campo, linhas: rows });
  }

  // Vendas por dia da semana x hora (horário de Brasília)
  if (rota === '/horarios') {
    const [de, ate] = periodo(url);
    const rows = (await env.DB.prepare(`SELECT CAST(strftime('%w', (criado - 10800000) / 1000, 'unixepoch') AS INTEGER) dia,
        CAST(strftime('%H', (criado - 10800000) / 1000, 'unixepoch') AS INTEGER) hora,
        COUNT(*) vendas, SUM(COALESCE(valor_brl, valor)) faturamento
        FROM pedidos WHERE status = 'aprovado' AND criado >= ? AND criado < ? ${painel ? 'AND ' + painel.sqlProduto : ''} GROUP BY dia, hora`).bind(de, ate, ...(painel ? [painel.bindProduto] : [])).all()).results;
    return json({ linhas: rows });
  }

  // Páginas: visitas, rolagem, tempo, idas ao checkout e vendas de quem viu
  if (rota === '/paginas') {
    const [de, ate] = periodo(url);
    const rows = (await env.DB.prepare(`SELECT v.pagina, COUNT(*) vistas, COUNT(DISTINCT v.vid) visitantes,
        ROUND(AVG(v.rolagem)) rolagem, ROUND(AVG(v.tempo)) tempo, SUM(v.movel) movel,
        (SELECT COUNT(DISTINCT e.vid) FROM eventos e WHERE e.pagina = v.pagina AND e.nome = 'InitiateCheckout' AND e.quando >= ?1 AND e.quando < ?2) ics,
        (SELECT COUNT(DISTINCT p.id) FROM pedidos p WHERE p.status = 'aprovado' AND p.criado >= ?1
           AND p.vid IN (SELECT vid FROM vistas x WHERE x.pagina = v.pagina AND x.quando >= ?1 AND x.quando < ?2)) vendas
        FROM vistas v WHERE v.quando >= ?1 AND v.quando < ?2 GROUP BY v.pagina ORDER BY visitantes DESC LIMIT 100`).bind(de, ate).all()).results;
    return json({ paginas: rows });
  }

  // Mapa de calor de uma página: alcance e vendas por dobra + pontos de clique
  if (rota === '/paginas/mapa') {
    const [de, ate] = periodo(url);
    const pagina = url.searchParams.get('url') || '';
    const movel = url.searchParams.get('movel') === '1' ? 1 : 0;
    const base = 'FROM vistas WHERE pagina = ?1 AND movel = ?2 AND quando >= ?3 AND quando < ?4';
    const tot = await env.DB.prepare(`SELECT COUNT(DISTINCT vid) visitantes, COUNT(*) vistas, ROUND(AVG(tempo)) tempo FROM vistas WHERE pagina = ?1 AND movel = ?2 AND quando >= ?3 AND quando < ?4`)
      .bind(pagina, movel, de, ate).first();
    // por visitante, a maior rolagem; e se comprou (pedido aprovado depois de ver a página)
    const porVid = (await env.DB.prepare(`SELECT r.vid, r.rolagem,
        EXISTS(SELECT 1 FROM pedidos p WHERE p.vid = r.vid AND p.status = 'aprovado' AND p.criado >= r.primeira) comprou
        FROM (SELECT vid, MAX(rolagem) rolagem, MIN(quando) primeira ${base} GROUP BY vid) r`).bind(pagina, movel, de, ate).all()).results;
    const dobras = [];
    for (let d = 10; d <= 100; d += 10) {
      const chegaram = porVid.filter((r) => (r.rolagem || 0) >= (d === 100 ? 97 : d)); // fim da página: rodapé alto pode impedir 100%
      dobras.push({ ate: d, visitantes: chegaram.length, compraram: chegaram.filter((r) => r.comprou).length });
    }
    const amostra = (await env.DB.prepare(`SELECT largura, altura_doc, cliques ${base} AND altura_doc > 0 ORDER BY quando DESC LIMIT 400`)
      .bind(pagina, movel, de, ate).all()).results;
    const alturas = amostra.map((a) => a.altura_doc).sort((a, b) => a - b);
    const larguras = amostra.map((a) => a.largura).sort((a, b) => a - b);
    const mediana = (l) => (l.length ? l[Math.floor(l.length / 2)] : null);
    const cliques = [];
    for (const a of amostra) {
      try { for (const c of JSON.parse(a.cliques || '[]')) if (cliques.length < 3000) cliques.push([c[0], a.altura_doc ? c[1] / a.altura_doc : null, c[2]]); } catch {}
    }
    const rotulos = {};
    for (const c of cliques) if (c[2]) rotulos[c[2]] = (rotulos[c[2]] || 0) + 1;
    return json({ pagina, movel, ...tot, compradores: porVid.filter((r) => r.comprou).length, dobras,
      altura_doc: mediana(alturas), largura: mediana(larguras), cliques: cliques.filter((c) => c[1] != null),
      mais_clicados: Object.entries(rotulos).sort((a, b) => b[1] - a[1]).slice(0, 12) });
  }

  // Jornada de um pedido: cliques de anúncio, páginas vistas e eventos até a compra
  if (rota === '/jornada') {
    const ped = await env.DB.prepare(`SELECT id, vid, criado, status, produto, valor, moeda, pagamento, utm_campaign, utm_content FROM pedidos WHERE id = ?`)
      .bind(url.searchParams.get('pedido') || '').first();
    if (!ped) return json({ erro: 'pedido não encontrado' }, 404);
    if (!ped.vid) return json({ pedido: ped, toques: [], vistas: [], eventos: [], semVisitante: true });
    const ate = ped.criado + 3600000;
    const [toques, vistas, eventos, visita] = await Promise.all([
      env.DB.prepare('SELECT quando, utm_source, utm_medium, utm_campaign, utm_content, utm_term, src, pagina FROM toques WHERE vid = ? AND quando <= ? ORDER BY quando').bind(ped.vid, ate).all(),
      env.DB.prepare('SELECT quando, pagina, movel, rolagem, tempo, ab FROM vistas WHERE vid = ? AND quando <= ? ORDER BY quando LIMIT 200').bind(ped.vid, ate).all(),
      env.DB.prepare('SELECT quando, nome, pagina, destino FROM eventos WHERE vid = ? AND quando <= ? ORDER BY quando LIMIT 200').bind(ped.vid, ate).all(),
      env.DB.prepare('SELECT criado, pais, cidade, referrer FROM visitas WHERE id = ?').bind(ped.vid).first(),
    ]);
    return json({ pedido: ped, visita, toques: toques.results, vistas: vistas.results, eventos: eventos.results });
  }

  // Testes A/B
  if (rota === '/ab' && metodo === 'GET') {
    const testes = (await env.DB.prepare('SELECT * FROM testes_ab ORDER BY criado DESC').all()).results;
    for (const t of testes) Object.assign(t, await estatisticasAB(env, t));
    return json({ testes, base: url.origin });
  }
  if (rota === '/ab' && metodo === 'POST') {
    const d = await req.json().catch(() => ({}));
    const urls = (Array.isArray(d.urls) ? d.urls : []).map((u) => String(u || '').trim()).filter(Boolean);
    if (!d.nome || urls.length < 2 || urls.length > 5) return json({ erro: 'dê um nome e de 2 a 5 endereços' }, 400);
    for (const u of urls) { try { if (!/^https?:$/.test(new URL(u).protocol)) throw 0; } catch { return json({ erro: `endereço inválido: ${u}` }, 400); } }
    const id = randomId('ab', 10);
    const variantes = urls.map((u, i) => ({ v: 'ABCDE'[i], url: u }));
    await env.DB.prepare('INSERT INTO testes_ab (id, nome, variantes, automatico, ativo, criado) VALUES (?,?,?,?,1,?)')
      .bind(id, cut(d.nome, 80), JSON.stringify(variantes), d.automatico === false ? 0 : 1, Date.now()).run();
    return json({ ok: true, id });
  }
  let mab = rota.match(/^\/ab\/(ab[0-9a-z]+)$/);
  if (mab && metodo === 'PATCH') {
    const d = await req.json().catch(() => ({}));
    await env.DB.prepare('UPDATE testes_ab SET ativo = COALESCE(?, ativo), automatico = COALESCE(?, automatico) WHERE id = ?')
      .bind(d.ativo === undefined ? null : (d.ativo ? 1 : 0), d.automatico === undefined ? null : (d.automatico ? 1 : 0), mab[1]).run();
    return json({ ok: true });
  }
  if (mab && metodo === 'DELETE') {
    await env.DB.prepare('DELETE FROM testes_ab WHERE id = ?').bind(mab[1]).run();
    return json({ ok: true });
  }

  // Webhooks
  if (rota === '/webhooks' && metodo === 'GET') {
    const rows = (await env.DB.prepare(`SELECT w.id, w.nome, w.plataforma, w.mapa, w.ativo, w.criado,
        CASE WHEN w.segredo IS NULL OR w.segredo = '' THEN 0 ELSE 1 END tem_segredo,
        (SELECT MAX(recebido) FROM webhook_log l WHERE l.webhook_id = w.id) ultimo,
        (SELECT COUNT(*) FROM webhook_log l WHERE l.webhook_id = w.id) recebidos
        FROM webhooks w ORDER BY w.criado DESC`).all()).results;
    return json({ webhooks: rows, plataformas: PLATAFORMAS, base: url.origin });
  }
  if (rota === '/webhooks' && metodo === 'POST') {
    const d = await req.json().catch(() => ({}));
    if (!d.nome || !PLATAFORMAS.includes(d.plataforma)) return json({ erro: 'nome e plataforma são obrigatórios' }, 400);
    if (d.mapa) { try { JSON.parse(d.mapa); } catch { return json({ erro: 'mapa precisa ser JSON válido' }, 400); } }
    const id = randomId('wh', 20);
    await env.DB.prepare('INSERT INTO webhooks (id, nome, plataforma, segredo, mapa, criado) VALUES (?,?,?,?,?,?)')
      .bind(id, cut(d.nome, 80), d.plataforma, cut(d.segredo, 300) || null, d.mapa || null, Date.now()).run();
    return json({ ok: true, id, url: `${url.origin}/wh/${id}` });
  }
  let m = rota.match(/^\/webhooks\/(wh[0-9a-z]+)$/);
  if (m && metodo === 'PATCH') {
    const d = await req.json().catch(() => ({}));
    if (d.mapa) { try { JSON.parse(d.mapa); } catch { return json({ erro: 'mapa precisa ser JSON válido' }, 400); } }
    await env.DB.prepare(`UPDATE webhooks SET nome=COALESCE(?, nome), segredo=CASE WHEN ? THEN ? ELSE segredo END,
        mapa=CASE WHEN ? THEN ? ELSE mapa END, ativo=COALESCE(?, ativo) WHERE id=?`)
      .bind(d.nome ?? null, 'segredo' in d ? 1 : 0, d.segredo || null, 'mapa' in d ? 1 : 0, d.mapa || null,
        d.ativo === undefined ? null : (d.ativo ? 1 : 0), m[1]).run();
    return json({ ok: true });
  }
  if (m && metodo === 'DELETE') {
    await env.DB.prepare('DELETE FROM webhooks WHERE id = ?').bind(m[1]).run();
    return json({ ok: true });
  }
  m = rota.match(/^\/webhooks\/(wh[0-9a-z]+)\/log$/);
  if (m) {
    const rows = (await env.DB.prepare('SELECT id, recebido, resultado, pedido_id, erro, corpo FROM webhook_log WHERE webhook_id = ? ORDER BY id DESC LIMIT 50')
      .bind(m[1]).all()).results;
    return json({ log: rows });
  }

  return json({ erro: 'rota não existe' }, 404);
}

// Regras de detecção do InitiateCheckout e do Lead que o u.js lê (tela Pixel). Cache de 5 minutos.
async function configScript(env) {
  const px = await pixelsAtivos(env);
  const c = { textos: [], css: [], urls: [], auto: true, lead: false };
  for (const p of px) {
    const r = p.regras || {};
    if (r.lead === true) c.lead = true;
    if (r.ic === false) continue;
    const vals = (r.ic_valores || []).map((v) => String(v).trim()).filter(Boolean);
    if (r.ic_regra === 'css') c.css.push(...vals);
    else if (r.ic_regra === 'url') c.urls.push(...vals);
    else c.textos.push(...vals);
    if (r.ic_auto === false) c.auto = false;
  }
  return new Response(JSON.stringify(c), { headers: { 'content-type': 'application/json', 'cache-control': 'public, max-age=300' } });
}

// Resumo do dia nos horários escolhidos em Notificações (chega como notificação nos aparelhos cadastrados)
async function relatorioAgendado(env) {
  const cfg = (await lerConfig(env, 'notificacoes', {})) || {};
  const horas = Array.isArray(cfg.horarios) ? cfg.horarios.map(Number) : [];
  if (!horas.length || (!env.VAPID_PRIVADA && !env.FCM_SERVICE_ACCOUNT)) return;
  const agora = Date.now();
  const hBR = new Date(agora - 3 * 3600000).getUTCHours();
  const hoje = diaBR(agora);
  if (!horas.includes(hBR)) return;
  const marca = `${hoje}T${hBR}`;
  if ((await lerConfig(env, 'notif_ultimo')) === marca) return;
  await gravarConfig(env, 'notif_ultimo', marca);
  const de = Date.parse(`${hoje}T00:00:00-03:00`);
  const t = await env.DB.prepare(`SELECT COUNT(*) vendas, SUM(COALESCE(valor_brl, valor)) bruto, SUM(COALESCE(liquido_brl, valor_brl, valor_liquido, valor)) liquido
      FROM pedidos WHERE status = 'aprovado' AND criado >= ?`).bind(de).first();
  let gasto = 0;
  try { const g = await gastoMeta(env, hoje, hoje); gasto = g ? g.gasto : 0; } catch {}
  await enviarRelatorio(env, { hora: hBR, padrao: cfg.padrao || 'lucro', vendas: t?.vendas || 0,
    faturamento: (cfg.valor === 'liquido' ? t?.liquido : t?.bruto) || 0, gasto });
}

export default {
  async scheduled(evento, env, ctx) {
    ctx.waitUntil(Promise.allSettled([rodarRegras(env), relatorioAgendado(env), limparCacheVelho(env)]).then((r) => r.forEach((x) => x.status === 'rejected' && console.error(x.reason))));
  },
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    const p = url.pathname;
    try {
      if (req.method === 'OPTIONS') return cors(new Response(null, { status: 204 }));
      if (p === '/c' && req.method === 'POST') return await coletar(env, req);
      if (p === '/c/v' && req.method === 'POST') return await coletarVista(env, req);
      if (p === '/c/e' && req.method === 'POST') return await coletarEvento(env, req, ctx);
      if (p === '/c/cfg') return cors(await configScript(env));
      const ab = p.match(/^\/ab\/(ab[0-9a-z]+)\.js$/);
      if (ab) return await scriptAB(env, req, ab[1], ctx);
      const wh = p.match(/^\/wh\/(wh[0-9a-z]+)$/);
      if (wh && req.method === 'POST') return await receberWebhook(env, req, wh[1], ctx);
      if (p.startsWith('/api/')) return await api(env, req, url);
      if (p.startsWith('/app/')) { const r = await rotasApp(env, req, p); if (r) return r; }
      if (p === '/') return Response.redirect(`${url.origin}/painel/`, 302);
      return env.ASSETS.fetch(req);
    } catch (e) {
      console.error(e);
      return json({ erro: 'erro interno', detalhe: e.message }, 500);
    }
  },
};
