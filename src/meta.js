// Conta de anúncios da Meta (API de Marketing): contas, tabelas por nível, gasto por dia e hora,
// e mudanças de status e orçamento. O token geral vem da tela Integrações > Anúncios (ou do secret META_ACCESS_TOKEN);
// cada dashboard pode ter o próprio token e as próprias contas (dashboards.js).

import { lerConfig, idDoUtm, nomeDoUtm, calcularLucro, taxaParaBRL } from './util.js';
import { listarDashboards } from './dashboards.js';

const VER = 'v21.0';
const CACHE_MS = 3 * 60000;
const CAMPOS_CONTA = 'id,name,account_status,currency,amount_spent,balance,spend_cap,disable_reason,funding_source_details,timezone_name';
const CAMPOS_INS = 'spend,impressions,clicks,inline_link_clicks,actions';
const IC_TIPOS = ['initiate_checkout', 'offsite_conversion.fb_pixel_initiate_checkout', 'omni_initiated_checkout'];
const NIVEIS = {
  campanhas: { level: 'campaign', edge: 'campaigns', campo: 'utm_campaign', fields: 'id,name,status,effective_status,daily_budget,lifetime_budget,updated_time' },
  conjuntos: { level: 'adset', edge: 'adsets', campo: 'utm_medium', fields: 'id,name,status,effective_status,daily_budget,lifetime_budget,updated_time,campaign_id,bid_amount' },
  anuncios: { level: 'ad', edge: 'ads', campo: 'utm_content', fields: 'id,name,status,effective_status,updated_time,adset_id,campaign_id' },
};
export const STATUS_CONTA = { 1: 'Ativo', 2: 'Desativada', 3: 'Pagamento pendente', 7: 'Em análise', 8: 'Pagamento pendente', 9: 'Em período de carência', 100: 'Fechamento pendente', 101: 'Fechada', 201: 'Ativo', 202: 'Fechada' };

export async function tokenMeta(env) { return env.META_ACCESS_TOKEN || (await lerConfig(env, 'meta_token')) || null; }
export async function contasMeta(env) { return (await lerConfig(env, 'meta_contas')) || []; }

// Contas em uso, cada uma com o token dela: as de um dashboard ou, sem dashboard, as de todos mais as gerais.
// Cada conta aparece uma vez só, para o gasto não somar em dobro.
export async function conexoesMeta(env, painel = null) {
  const geral = await tokenMeta(env);
  const mapa = new Map();
  const por = (contas, token, dash) => { if (token) for (const c of contas) if (!mapa.has(c.id)) mapa.set(c.id, { ...c, moeda: c.moeda || 'BRL', token, dash }); };
  if (painel) por(painel.contas, painel.token || geral, painel.id);
  else {
    for (const d of await listarDashboards(env)) por(d.contas, d.token || geral, d.id);
    por(await contasMeta(env), geral, null);
  }
  return [...mapa.values()];
}
export const semToken = (conexoes) => conexoes.map((c) => ({ id: c.id, nome: c.nome, dash: c.dash }));

async function chamar(token, caminho, params = {}, metodo = 'GET') {
  const u = new URL(`https://graph.facebook.com/${VER}/${String(caminho).replace(/^\//, '')}`);
  const val = (v) => (typeof v === 'string' ? v : JSON.stringify(v));
  let r;
  if (metodo === 'GET') {
    for (const [k, v] of Object.entries(params)) u.searchParams.set(k, val(v));
    u.searchParams.set('access_token', token);
    r = await fetch(u);
  } else {
    const corpo = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) corpo.set(k, val(v));
    corpo.set('access_token', token);
    r = await fetch(u, { method: metodo, body: corpo });
  }
  const d = await r.json().catch(() => ({}));
  if (d.error) {
    const e = new Error(d.error.error_user_msg || d.error.message || 'a Meta recusou o pedido');
    e.codigo = d.error.code;
    throw e;
  }
  return d;
}

async function todos(token, caminho, params = {}) {
  let d = await chamar(token, caminho, { limit: '500', ...params });
  let lista = d.data || [];
  for (let i = 0; i < 20 && d.paging && d.paging.next; i++) {
    const r = await fetch(d.paging.next);
    d = await r.json().catch(() => ({}));
    if (d.error) throw new Error(d.error.message);
    lista = lista.concat(d.data || []);
  }
  return lista;
}

// Cache em lote: uma leitura e uma gravação no banco para todas as contas (o plano grátis limita consultas por pedido).
// itens: [{ chave, buscar }]. Devolve { dados } ou { erro } de cada um: uma conta com problema não derruba as outras.
async function emLote(env, itens, ms = CACHE_MS) {
  if (!itens.length) return [];
  const rows = (await env.DB.prepare('SELECT chave, quando, dados FROM meta_cache WHERE chave IN (SELECT value FROM json_each(?))')
    .bind(JSON.stringify(itens.map((i) => i.chave))).all()).results;
  const guardado = new Map(rows.filter((r) => Date.now() - r.quando < ms).map((r) => [r.chave, r.dados]));
  const novos = [];
  const saida = await Promise.all(itens.map(async (i) => {
    if (guardado.has(i.chave)) return { dados: JSON.parse(guardado.get(i.chave)) };
    try { const dados = await i.buscar(); novos.push({ c: i.chave, d: JSON.stringify(dados) }); return { dados }; } catch (e) { return { erro: e.message || 'a Meta não respondeu' }; }
  }));
  if (novos.length) {
    await env.DB.prepare(`INSERT INTO meta_cache (chave, quando, dados)
        SELECT json_extract(value, '$.c'), ?, json_extract(value, '$.d') FROM json_each(?) WHERE true
        ON CONFLICT(chave) DO UPDATE SET quando = excluded.quando, dados = excluded.dados`)
      .bind(Date.now(), JSON.stringify(novos)).run().catch((e) => console.error('meta_cache', e.message));
  }
  return saida;
}
export async function limparCacheVelho(env) { await env.DB.prepare('DELETE FROM meta_cache WHERE quando < ?').bind(Date.now() - 2 * 86400000).run(); }
// Gasto em reais: conta em dólar ou outra moeda é convertida pela cotação do dia
async function cotacoes(env, conexoes) {
  const r = { BRL: 1 };
  for (const moeda of new Set(conexoes.map((c) => c.moeda))) r[moeda] ??= await taxaParaBRL(env, moeda);
  return r;
}
export async function limparCacheMeta(env) { await env.DB.prepare('DELETE FROM meta_cache').run(); }

function acao(actions, tipos) {
  if (!Array.isArray(actions)) return 0;
  for (const t of tipos) { const a = actions.find((x) => x.action_type === t); if (a) return Number(a.value) || 0; }
  return 0;
}
function metricas(i) {
  if (!i) return { gasto: 0, impressoes: 0, cliques: 0, ic: 0 };
  return { gasto: Number(i.spend) || 0, impressoes: Number(i.impressions) || 0, cliques: Number(i.inline_link_clicks ?? i.clicks) || 0, ic: acao(i.actions, IC_TIPOS) };
}

// Dados da conta; sem permissão financeira (#200), busca de novo sem a forma de pagamento
async function infoConta(token, id) {
  try { return await chamar(token, id, { fields: CAMPOS_CONTA }); } catch (e) {
    if (e.codigo !== 200 && e.codigo !== 10) throw e;
    return chamar(token, id, { fields: CAMPOS_CONTA.replace(',funding_source_details', '') });
  }
}

// Diagnóstico de token recusado: quais permissões ele tem e quem ele é (nunca devolve o token)
export async function diagnosticoToken(token) {
  const partes = [];
  try {
    const p = await chamar(token, 'me/permissions');
    const ok = (p.data || []).filter((x) => x.status === 'granted').map((x) => x.permission);
    partes.push('permissões do token: ' + (ok.length ? ok.join(', ') : 'nenhuma'));
    const faltam = ['ads_read', 'ads_management'].filter((x) => !ok.includes(x));
    if (faltam.length) partes.push('faltam: ' + faltam.join(', '));
  } catch (e) { partes.push('não deu para ler as permissões: ' + e.message); }
  try { const eu = await chamar(token, 'me', { fields: 'id,name' }); partes.push('usuário: ' + (eu.name || eu.id)); } catch (e) {}
  return partes.join(' · ');
}

// Contas que o token enxerga (para escolher quais acompanhar)
export async function contasDisponiveis(token) {
  // Só o básico: a forma de pagamento exige permissão financeira e derrubava a conexão (#200)
  return (await todos(token, 'me/adaccounts', { fields: 'id,name,account_status,currency' })).map((c) => ({
    id: c.id, nome: c.name, status: STATUS_CONTA[c.account_status] || String(c.account_status), moeda: c.currency,
  }));
}

// Linhas da tabela (contas, campanhas, conjuntos ou anúncios) com as métricas da Meta no período (datas AAAA-MM-DD).
// Devolve { linhas, erros }: erros traz as contas que a Meta recusou.
export async function tabelaMeta(env, nivel, de, ate, painel = null) {
  const conexoes = await conexoesMeta(env, painel);
  if (!conexoes.length) return null;
  const time_range = { since: de, until: ate };
  const partes = await emLote(env, conexoes.map((c) => ({ chave: `tab:${nivel}:${de}:${ate}:${c.id}`, buscar: () => tabelaDaConta(c, nivel, time_range) })));
  const taxas = await cotacoes(env, conexoes);
  const linhas = [], erros = [];
  partes.forEach((p, i) => {
    const c = conexoes[i], taxa = taxas[c.moeda];
    if (p.erro || !taxa) { erros.push({ id: c.id, nome: c.nome || c.id, erro: p.erro || `sem cotação de ${c.moeda}` }); return; }
    for (const l of p.dados) {
      const x = { ...l, moeda: c.moeda, taxa, gasto: l.gasto * taxa };
      if (nivel === 'contas') { x.ciclo = l.ciclo == null ? null : l.ciclo * taxa; x.total_gasto = l.total_gasto == null ? null : l.total_gasto * taxa; }
      linhas.push(x);
    }
  });
  if (erros.length === conexoes.length) throw new Error(erros[0].erro);
  return { linhas, erros };
}

async function tabelaDaConta(c, nivel, time_range) {
  const token = c.token;
  if (nivel === 'contas') {
    const [info, ins, camps] = await Promise.all([
      infoConta(token, c.id),
      todos(token, `${c.id}/insights`, { level: 'account', fields: CAMPOS_INS, time_range }),
      todos(token, `${c.id}/campaigns`, { fields: 'id' }),
    ]);
    const fs = info.funding_source_details || {};
    return [{
      id: c.id, nome: info.name, conta: c.id, status_conta: STATUS_CONTA[info.account_status] || String(info.account_status),
      ciclo: info.balance != null ? Number(info.balance) / 100 : null, cartao: fs.display_string || null,
      total_gasto: info.amount_spent != null ? Number(info.amount_spent) / 100 : null,
      campanhas: camps.map((x) => x.id), ...metricas(ins[0]),
    }];
  }
  const n = NIVEIS[nivel];
  const [objs, ins] = await Promise.all([
    todos(token, `${c.id}/${n.edge}`, { fields: n.fields }),
    todos(token, `${c.id}/insights`, { level: n.level, fields: `${n.level}_id,${CAMPOS_INS}`, time_range }),
  ]);
  const m = Object.fromEntries(ins.map((i) => [i[`${n.level}_id`], i]));
  return objs.map((o) => {
    const diario = o.daily_budget ? Number(o.daily_budget) / 100 : null;
    const total = o.lifetime_budget ? Number(o.lifetime_budget) / 100 : null;
    return {
      id: o.id, nome: o.name, conta: c.id, status: o.status, efetivo: o.effective_status,
      orcamento: diario ?? total, orcamento_tipo: diario != null ? 'diario' : total != null ? 'total' : null,
      atualizado: o.updated_time ? Date.parse(o.updated_time) : null, campanha_id: o.campaign_id || null, conjunto_id: o.adset_id || null,
      lance: o.bid_amount ? Number(o.bid_amount) / 100 : null, ...metricas(m[o.id]),
    };
  });
}

const CACHE_GASTO = 5 * 60000;
// Gasto por dia de cada conta, em reais: [{ id, nome, dash, dias }] ou [{ id, nome, dash, erro }]
export async function gastoPorConta(env, de, ate, conexoes = null) {
  conexoes = conexoes || await conexoesMeta(env);
  const time_range = { since: de, until: ate };
  const partes = await emLote(env, conexoes.map((c) => ({ chave: `dia:${de}:${ate}:${c.id}`, buscar: async () => {
    const dias = {};
    for (const i of await todos(c.token, `${c.id}/insights`, { level: 'account', fields: CAMPOS_INS, time_range, time_increment: '1' })) dias[i.date_start] = metricas(i);
    return dias;
  } })), CACHE_GASTO);
  const taxas = await cotacoes(env, conexoes);
  return conexoes.map((c, i) => {
    const base = { id: c.id, nome: c.nome, dash: c.dash }, taxa = taxas[c.moeda];
    if (partes[i].erro || !taxa) return { ...base, erro: partes[i].erro || `sem cotação de ${c.moeda}` };
    return { ...base, dias: Object.fromEntries(Object.entries(partes[i].dados).map(([d, v]) => [d, { ...v, gasto: v.gasto * taxa }])) };
  });
}

// Gasto no período, por dia e por hora (horário da conta de anúncios). erros: contas que ficaram de fora da soma.
export async function gastoMeta(env, de, ate, painel = null) {
  const conexoes = await conexoesMeta(env, painel);
  if (!conexoes.length) return null;
  const time_range = { since: de, until: ate };
  const [porDia, porHora, taxas] = await Promise.all([
    gastoPorConta(env, de, ate, conexoes),
    emLote(env, conexoes.map((c) => ({ chave: `hora:${de}:${ate}:${c.id}`, buscar: async () => {
      const horas = Array(24).fill(0);
      for (const i of await todos(c.token, `${c.id}/insights`, { level: 'account', fields: 'spend', time_range, breakdowns: 'hourly_stats_aggregated_by_advertiser_time_zone' })) {
        const h = parseInt(String(i.hourly_stats_aggregated_by_advertiser_time_zone || '').slice(0, 2), 10);
        if (h >= 0 && h < 24) horas[h] += Number(i.spend) || 0;
      }
      return horas;
    } })), CACHE_GASTO),
    cotacoes(env, conexoes),
  ]);
  const r = { gasto: 0, ic: 0, cliques: 0, impressoes: 0, dias: {}, horas: Array(24).fill(0), erros: [] };
  porDia.forEach((p, i) => {
    if (p.erro) { r.erros.push({ id: p.id, nome: p.nome || p.id, erro: p.erro }); return; }
    for (const [dia, m] of Object.entries(p.dias)) {
      const d = (r.dias[dia] ||= { gasto: 0, ic: 0, cliques: 0, impressoes: 0 });
      for (const k of ['gasto', 'ic', 'cliques', 'impressoes']) { r[k] += m[k]; d[k] += m[k]; }
    }
    const taxa = taxas[conexoes[i].moeda];
    if (porHora[i].dados && taxa) porHora[i].dados.forEach((v, h) => { r.horas[h] += v * taxa; });
  });
  if (r.erros.length === conexoes.length) throw new Error(r.erros[0].erro);
  return r;
}

// Liga, pausa ou muda o orçamento diário (na moeda da conta) de uma campanha ou conjunto
export async function alterarMeta(env, id, { status, orcamento, conta }) {
  const conexoes = await conexoesMeta(env);
  const dona = conexoes.find((c) => c.id === conta);
  const token = dona ? dona.token : conta ? null : await tokenMeta(env);
  if (!token) throw new Error(conta ? 'essa conta de anúncio não está mais conectada' : 'conecte a conta da Meta primeiro');
  const p = {};
  if (status) p.status = status === 'ACTIVE' ? 'ACTIVE' : 'PAUSED';
  if (orcamento != null) p.daily_budget = String(Math.round(Number(orcamento) * 100));
  if (!Object.keys(p).length) throw new Error('nada para mudar');
  await chamar(token, id, p, 'POST');
  await limparCacheMeta(env);
}

// Vendas do nosso banco somadas por objeto da Meta (pelo id dentro da UTM; sem id, pelo nome)
export async function vendasPorObjeto(env, nivel, deMs, ateMs, produto, custos = {}, painel = null) {
  const campo = (NIVEIS[nivel] || NIVEIS.campanhas).campo;
  const rows = (await env.DB.prepare(`SELECT ${campo} chave, produto, COUNT(*) vendas, SUM(COALESCE(valor_brl, valor)) bruto,
      SUM(COALESCE(liquido_brl, valor_brl, valor_liquido, valor)) liquido
      FROM pedidos WHERE status = 'aprovado' AND criado >= ? AND criado < ? AND ${campo} IS NOT NULL ${produto ? 'AND produto = ?' : ''} ${painel ? 'AND ' + painel.sqlProduto : ''}
      GROUP BY 1, 2`).bind(...[deMs, ateMs, ...(produto ? [produto] : []), ...(painel ? [painel.bindProduto] : [])]).all()).results;
  const porId = {}, porNome = {};
  const z = () => ({ vendas: 0, bruto: 0, liquido: 0, custo: 0 });
  for (const r of rows) {
    const id = idDoUtm(r.chave);
    const alvo = id ? (porId[id] ||= z()) : (porNome[nomeDoUtm(r.chave)] ||= z());
    alvo.vendas += r.vendas; alvo.bruto += r.bruto || 0; alvo.liquido += r.liquido || 0;
    alvo.custo += (Number(custos[r.produto]) || 0) * r.vendas;
  }
  return { porId, porNome };
}

// Junta métricas da Meta com as vendas e calcula CPA, ROAS, lucro, margem, ROI, CPI, CPC, CTR e CPM.
export function completarLinha(l, v, taxas) {
  v = v || { vendas: 0, bruto: 0, liquido: 0, custo: 0 };
  const c = calcularLucro(taxas, { bruto: v.bruto, liquido: v.liquido, gasto: l.gasto, vendas: v.vendas, custoProduto: v.custo });
  return {
    ...l, vendas: v.vendas, faturamento: v.bruto, liquido: v.liquido, lucro: c.lucro,
    cpa: v.vendas ? l.gasto / v.vendas : null, roas: l.gasto ? v.bruto / l.gasto : null, roi: l.gasto ? v.liquido / l.gasto : null,
    margem: v.liquido ? c.lucro / v.liquido : null, cpi: l.ic ? l.gasto / l.ic : null, cpc: l.cliques ? l.gasto / l.cliques : null,
    ctr: l.impressoes ? l.cliques / l.impressoes : null, cpm: l.impressoes ? l.gasto / l.impressoes * 1000 : null,
  };
}

// Lista de linhas com uma propriedade a mais, erros (contas que a Meta recusou)
export async function tabelaCompleta(env, nivel, de, ate, deMs, ateMs, produto, painel = null) {
  const tab = await tabelaMeta(env, nivel, de, ate, painel);
  if (!tab) return null;
  const [taxas, custos] = await Promise.all([lerConfig(env, 'taxas', {}), lerConfig(env, 'custos', {})]);
  const vend = await vendasPorObjeto(env, nivel === 'contas' ? 'campanhas' : nivel, deMs, ateMs, produto, custos || {}, painel);
  const pega = (id, nome) => vend.porId[id] || vend.porNome[nome] || null;
  const linhas = tab.linhas.map((l) => {
    let v = null;
    if (nivel === 'contas') {
      v = { vendas: 0, bruto: 0, liquido: 0, custo: 0 };
      for (const cid of l.campanhas || []) { const x = vend.porId[cid]; if (x) { v.vendas += x.vendas; v.bruto += x.bruto; v.liquido += x.liquido; v.custo += x.custo; } }
    } else v = pega(l.id, l.nome);
    const r = completarLinha(l, v, taxas || {});
    delete r.campanhas;
    return r;
  });
  linhas.erros = tab.erros;
  return linhas;
}
