// Dashboards por produto. Cada um diz quais vendas são dele (nomes de produto e palavras-chave) e qual
// Meta usa (token e contas). O consolidado soma todos, mais o que ainda não tem dashboard.

import { json, cut, randomId, lerConfig, diaBR, somaDiasBR, calcularLucro } from './util.js';
import { gastoPorConta, limparCacheMeta } from './meta.js';
import { datas, despesasNoPeriodo } from './painel.js';

const FAT = 'COALESCE(valor_brl, valor)';
const LIQ = 'COALESCE(liquido_brl, valor_brl, valor_liquido, valor)';
export const CORES = ['#3478F6', '#28C997', '#F0B84B', '#36C5E8', '#B07CF5', '#F2667A', '#FF8A4C', '#9AA7BD'];

function lista(v) { try { const x = JSON.parse(v || '[]'); return Array.isArray(x) ? x : []; } catch { return []; } }
const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

export async function listarDashboards(env) {
  const rows = (await env.DB.prepare('SELECT * FROM dashboards ORDER BY criado, id').all()).results;
  return rows.map((r) => ({
    id: r.id, nome: r.nome, cor: r.cor || CORES[0], produtos: lista(r.produtos), palavras: lista(r.palavras), sites: lista(r.sites),
    token: r.meta_token || null, contas: lista(r.meta_contas),
  }));
}

// Cada produto tem um dono só, para nenhuma venda contar duas vezes: nome escolhido ganha de palavra-chave;
// entre palavras-chave, ganha o dashboard mais antigo.
export function donoDoProduto(produto, dashs) {
  if (!produto) return null;
  for (const d of dashs) if (d.produtos.includes(produto)) return d;
  const n = norm(produto);
  for (const d of dashs) if (d.palavras.some((p) => n.includes(norm(p)))) return d;
  return null;
}

async function nomesDeProduto(env) {
  return (await env.DB.prepare('SELECT DISTINCT produto FROM pedidos WHERE produto IS NOT NULL').all()).results.map((r) => r.produto);
}

// Dashboard com os filtros prontos: vendas pelo produto, visitas pelo endereço da página.
export async function abrirPainel(env, id) {
  const [dashs, nomes] = await Promise.all([listarDashboards(env), nomesDeProduto(env)]);
  const d = dashs.find((x) => x.id === id);
  if (!d) return null;
  return {
    ...d,
    sqlProduto: 'produto IN (SELECT value FROM json_each(?))',
    bindProduto: JSON.stringify(nomes.filter((n) => donoDoProduto(n, dashs) === d)),
    temSites: d.sites.length > 0,
    sqlSite: (col, marca = '?') => `EXISTS (SELECT 1 FROM json_each(${marca}) js WHERE instr(lower(${col}), js.value) > 0)`,
    bindSite: JSON.stringify(d.sites),
  };
}

function limparSite(s) { return String(s || '').trim().toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/[?#].*$/, '').replace(/\/+$/, ''); }
function textos(v, max, fn = (x) => String(x || '').trim()) {
  return [...new Set((Array.isArray(v) ? v : []).map(fn).filter(Boolean).map((x) => cut(x, 300)))].slice(0, max);
}
const publico = (d) => ({ id: d.id, nome: d.nome, cor: d.cor, produtos: d.produtos, palavras: d.palavras, sites: d.sites,
  contas: d.contas, token_proprio: !!d.token });

export async function rotasDashboards(env, req, url, rota, metodo) {
  if (rota === '/dashboards' && metodo === 'GET') {
    const dashs = await listarDashboards(env);
    if (!url.searchParams.get('produtos')) return json({ dashboards: dashs.map(publico), cores: CORES });
    const rows = (await env.DB.prepare(`SELECT produto, SUM(status = 'aprovado') vendas FROM pedidos
        WHERE produto IS NOT NULL GROUP BY produto ORDER BY vendas DESC, produto LIMIT 500`).all()).results;
    return json({ dashboards: dashs.map(publico), cores: CORES, produtos: rows.map((r) => {
      const d = donoDoProduto(r.produto, dashs);
      return { nome: r.produto, vendas: r.vendas || 0, dash: d ? d.id : null };
    }) });
  }

  let m = rota.match(/^\/dashboards\/(db[0-9a-z]+)$/);
  if ((rota === '/dashboards' && metodo === 'POST') || (m && metodo === 'PUT')) {
    const d = await req.json().catch(() => ({}));
    const nome = cut(String(d.nome || '').trim(), 60);
    if (!nome) return json({ erro: 'dê um nome ao dashboard' }, 400);
    const cor = CORES.includes(d.cor) ? d.cor : CORES[0];
    const produtos = textos(d.produtos, 500);
    const palavras = textos(d.palavras, 30).filter((p) => norm(p).length >= 2);
    const sites = textos(d.sites, 30, limparSite).filter((s) => s.length >= 4);
    if (!produtos.length && !palavras.length) return json({ erro: 'escolha ao menos um produto ou uma palavra do nome' }, 400);
    const dashs = await listarDashboards(env);
    const id = m ? m[1] : randomId('db', 10);
    if (m && !dashs.some((x) => x.id === id)) return json({ erro: 'esse dashboard não existe mais' }, 404);
    const vals = [nome, cor, JSON.stringify(produtos), JSON.stringify(palavras), JSON.stringify(sites)];
    const lote = [m
      ? env.DB.prepare('UPDATE dashboards SET nome = ?, cor = ?, produtos = ?, palavras = ?, sites = ? WHERE id = ?').bind(...vals, id)
      : env.DB.prepare('INSERT INTO dashboards (nome, cor, produtos, palavras, sites, id, criado) VALUES (?,?,?,?,?,?,?)').bind(...vals, id, Date.now())];
    // Produto escolhido aqui sai da lista do dashboard em que estava
    for (const o of dashs) {
      if (o.id === id) continue;
      const fica = o.produtos.filter((p) => !produtos.includes(p));
      if (fica.length !== o.produtos.length) lote.push(env.DB.prepare('UPDATE dashboards SET produtos = ? WHERE id = ?').bind(JSON.stringify(fica), o.id));
    }
    await env.DB.batch(lote);
    return json({ ok: true, id });
  }
  if (m && metodo === 'DELETE') {
    await env.DB.batch([
      env.DB.prepare('UPDATE despesas SET dash = NULL WHERE dash = ?').bind(m[1]),
      env.DB.prepare('DELETE FROM dashboards WHERE id = ?').bind(m[1]),
    ]);
    await limparCacheMeta(env);
    return json({ ok: true });
  }

  if (rota === '/consolidado') return consolidado(env, url);
  return null;
}

// Todos os dashboards no período, mais hoje e ontem. Uma busca só cobre tudo.
async function consolidado(env, url) {
  const { de, ate } = datas(url, 30);
  const hoje = diaBR(), ontem = somaDiasBR(hoje, -1);
  const ini = de < ontem ? de : ontem, fim = ate > hoje ? ate : hoje;
  const iniMs = Date.parse(`${ini}T00:00:00-03:00`), fimMs = Date.parse(`${fim}T00:00:00-03:00`) + 86400000;
  const [dashs, vend, taxas, custos, meta, desp] = await Promise.all([
    listarDashboards(env),
    env.DB.prepare(`SELECT strftime('%Y-%m-%d', (criado - 10800000) / 1000, 'unixepoch') dia, produto, COUNT(*) vendas, SUM(${FAT}) bruto, SUM(${LIQ}) liquido
        FROM pedidos WHERE status = 'aprovado' AND criado >= ? AND criado < ? GROUP BY 1, 2`).bind(iniMs, fimMs).all(),
    lerConfig(env, 'taxas', {}), lerConfig(env, 'custos', {}),
    gastoPorConta(env, ini, fim),
    despesasNoPeriodo(env, ini, fim),
  ]);

  const GERAL = '';
  const zero = () => ({ vendas: 0, bruto: 0, liquido: 0, custo: 0, gasto: 0, despesas: 0 });
  const celulas = {}; // dashboard -> dia -> valores
  const cel = (id, dia) => ((celulas[id] ||= {})[dia] ||= zero());
  const donos = new Map(), semDono = {};
  for (const r of vend.results) {
    if (!donos.has(r.produto)) donos.set(r.produto, donoDoProduto(r.produto, dashs)?.id || GERAL);
    const id = donos.get(r.produto), c = cel(id, r.dia);
    c.vendas += r.vendas; c.bruto += r.bruto || 0; c.liquido += r.liquido || 0;
    c.custo += (Number((custos || {})[r.produto]) || 0) * r.vendas;
    if (id === GERAL && r.dia >= de && r.dia <= ate) semDono[r.produto || '(sem nome)'] = (semDono[r.produto || '(sem nome)'] || 0) + r.vendas;
  }
  const ligada = new Set(), comErro = new Set();
  for (const g of meta) {
    const id = g.dash || GERAL;
    ligada.add(id);
    if (g.erro) { comErro.add(id); continue; }
    for (const [dia, v] of Object.entries(g.dias)) cel(id, dia).gasto += v.gasto;
  }
  const ids = new Set(dashs.map((d) => d.id));
  for (const x of desp.itens) cel(ids.has(x.dash) ? x.dash : GERAL, x.dia).despesas += x.valor;

  const somar = (idsDash, a, b) => {
    const t = zero();
    for (const id of idsDash) for (const [dia, c] of Object.entries(celulas[id] || {})) if (dia >= a && dia <= b) for (const k in t) t[k] += c[k];
    return t;
  };
  const algumaMeta = ligada.size > 0;
  // Se nenhuma conta respondeu, o total não tem gasto nenhum: melhor sem lucro do que com lucro errado
  const respondeu = meta.some((g) => !g.erro);
  const fechar = (t, temGasto) => {
    const c = calcularLucro(taxas || {}, { bruto: t.bruto, liquido: t.liquido, gasto: t.gasto, vendas: t.vendas, custoProduto: t.custo, despesas: t.despesas });
    return { vendas: t.vendas, faturamento: t.bruto, liquido: t.liquido, despesas: t.despesas, gasto: temGasto ? t.gasto : null, lucro: temGasto ? c.lucro : null };
  };
  const linha = (id) => {
    const tem = ligada.has(id) && !comErro.has(id);
    return { meta: comErro.has(id) ? 'erro' : ligada.has(id) ? 'ok' : 'sem', ...fechar(somar([id], de, ate), tem),
      hoje: fechar(somar([id], hoje, hoje), tem), ontem: fechar(somar([id], ontem, ontem), tem) };
  };
  const linhas = dashs.map((d) => ({ id: d.id, nome: d.nome, cor: d.cor, ...linha(d.id) }));
  const todos = [...dashs.map((d) => d.id), GERAL];
  const tg = somar([GERAL], de, ate);
  const gh = somar([GERAL], hoje, hoje);
  let geral = null;
  if (tg.vendas || tg.gasto || tg.despesas || gh.vendas || gh.gasto || gh.despesas || comErro.has(GERAL)) {
    // Sem conta da Meta aqui não falta gasto nenhum: o resultado é venda menos despesa
    geral = { ...linha(GERAL), produtos: Object.entries(semDono).sort((a, b) => b[1] - a[1]).map(([nome, vendas]) => ({ nome, vendas })) };
    if (!ligada.has(GERAL) && algumaMeta) {
      Object.assign(geral, fechar(tg, true), { hoje: fechar(gh, true), ontem: fechar(somar([GERAL], ontem, ontem), true) });
    }
  }
  const serie = [];
  for (let d = de; d <= ate && serie.length < 800; d = somaDiasBR(d, 1)) serie.push({ dia: d, ...fechar(somar(todos, d, d), respondeu) });

  return json({
    de, ate, dia: hoje, linhas, geral, serie, meta: respondeu,
    total: fechar(somar(todos, de, ate), respondeu),
    hoje: fechar(somar(todos, hoje, hoje), respondeu),
    ontem: fechar(somar(todos, ontem, ontem), respondeu),
    // Dashboards com venda no período e sem Meta: o lucro total ainda não desconta os anúncios deles
    sem_meta: linhas.filter((l) => l.meta === 'sem' && (l.vendas || l.hoje.vendas)).map((l) => l.nome),
    erros: meta.filter((g) => g.erro).map((g) => ({ conta: g.nome || g.id, erro: g.erro })),
  });
}
