// Conta de anúncios da Meta (API de Marketing): contas, tabelas por nível, gasto por dia e hora,
// e mudanças de status e orçamento. O token vem da tela Integrações > Anúncios (ou do secret META_ACCESS_TOKEN).

import { lerConfig, idDoUtm, nomeDoUtm, calcularLucro } from './util.js';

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

async function comCache(env, chave, fn, ms = CACHE_MS) {
  const c = await env.DB.prepare('SELECT quando, dados FROM meta_cache WHERE chave = ?').bind(chave).first();
  if (c && Date.now() - c.quando < ms) return JSON.parse(c.dados);
  const dados = await fn();
  await env.DB.prepare('INSERT INTO meta_cache (chave, quando, dados) VALUES (?,?,?) ON CONFLICT(chave) DO UPDATE SET quando = excluded.quando, dados = excluded.dados')
    .bind(chave, Date.now(), JSON.stringify(dados)).run();
  return dados;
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
export async function tabelaMeta(env, nivel, de, ate) {
  const token = await tokenMeta(env);
  const contas = await contasMeta(env);
  if (!token || !contas.length) return null;
  const time_range = { since: de, until: ate };
  return comCache(env, `tab:${nivel}:${de}:${ate}:${contas.map((c) => c.id).join(',')}`, async () => {
    const linhas = [];
    await Promise.all(contas.map(async (c) => {
      if (nivel === 'contas') {
        const [info, ins, camps] = await Promise.all([
          infoConta(token, c.id),
          todos(token, `${c.id}/insights`, { level: 'account', fields: CAMPOS_INS, time_range }),
          todos(token, `${c.id}/campaigns`, { fields: 'id' }),
        ]);
        const fs = info.funding_source_details || {};
        linhas.push({
          id: c.id, nome: info.name, conta: c.id, status_conta: STATUS_CONTA[info.account_status] || String(info.account_status),
          ciclo: info.balance != null ? Number(info.balance) / 100 : null, cartao: fs.display_string || null,
          total_gasto: info.amount_spent != null ? Number(info.amount_spent) / 100 : null,
          campanhas: camps.map((x) => x.id), ...metricas(ins[0]),
        });
        return;
      }
      const n = NIVEIS[nivel];
      const [objs, ins] = await Promise.all([
        todos(token, `${c.id}/${n.edge}`, { fields: n.fields }),
        todos(token, `${c.id}/insights`, { level: n.level, fields: `${n.level}_id,${CAMPOS_INS}`, time_range }),
      ]);
      const m = Object.fromEntries(ins.map((i) => [i[`${n.level}_id`], i]));
      for (const o of objs) {
        const i = m[o.id];
        const diario = o.daily_budget ? Number(o.daily_budget) / 100 : null;
        const total = o.lifetime_budget ? Number(o.lifetime_budget) / 100 : null;
        linhas.push({
          id: o.id, nome: o.name, conta: c.id, status: o.status, efetivo: o.effective_status,
          orcamento: diario ?? total, orcamento_tipo: diario != null ? 'diario' : total != null ? 'total' : null,
          atualizado: o.updated_time ? Date.parse(o.updated_time) : null, campanha_id: o.campaign_id || null, conjunto_id: o.adset_id || null,
          lance: o.bid_amount ? Number(o.bid_amount) / 100 : null, ...metricas(i),
        });
      }
    }));
    return linhas;
  });
}

// Gasto no período, por dia e por hora (horário da conta de anúncios)
export async function gastoMeta(env, de, ate) {
  const token = await tokenMeta(env);
  const contas = await contasMeta(env);
  if (!token || !contas.length) return null;
  const time_range = { since: de, until: ate };
  return comCache(env, `gasto:${de}:${ate}:${contas.map((c) => c.id).join(',')}`, async () => {
    const r = { gasto: 0, ic: 0, cliques: 0, impressoes: 0, dias: {}, horas: Array(24).fill(0) };
    await Promise.all(contas.map(async (c) => {
      const [porDia, porHora] = await Promise.all([
        todos(token, `${c.id}/insights`, { level: 'account', fields: CAMPOS_INS, time_range, time_increment: '1' }),
        todos(token, `${c.id}/insights`, { level: 'account', fields: 'spend', time_range, breakdowns: 'hourly_stats_aggregated_by_advertiser_time_zone' }),
      ]);
      for (const i of porDia) {
        const m = metricas(i);
        r.gasto += m.gasto; r.ic += m.ic; r.cliques += m.cliques; r.impressoes += m.impressoes;
        const d = (r.dias[i.date_start] ||= { gasto: 0, ic: 0, cliques: 0, impressoes: 0 });
        d.gasto += m.gasto; d.ic += m.ic; d.cliques += m.cliques; d.impressoes += m.impressoes;
      }
      for (const i of porHora) {
        const h = parseInt(String(i.hourly_stats_aggregated_by_advertiser_time_zone || '').slice(0, 2), 10);
        if (h >= 0 && h < 24) r.horas[h] += Number(i.spend) || 0;
      }
    }));
    return r;
  }, 5 * 60000);
}

// Liga, pausa ou muda o orçamento diário (em reais) de uma campanha ou conjunto
export async function alterarMeta(env, id, { status, orcamento }) {
  const token = await tokenMeta(env);
  if (!token) throw new Error('conecte a conta da Meta primeiro');
  const p = {};
  if (status) p.status = status === 'ACTIVE' ? 'ACTIVE' : 'PAUSED';
  if (orcamento != null) p.daily_budget = String(Math.round(Number(orcamento) * 100));
  if (!Object.keys(p).length) throw new Error('nada para mudar');
  await chamar(token, id, p, 'POST');
  await limparCacheMeta(env);
}

// Vendas do nosso banco somadas por objeto da Meta (pelo id dentro da UTM; sem id, pelo nome)
export async function vendasPorObjeto(env, nivel, deMs, ateMs, produto, custos = {}) {
  const campo = (NIVEIS[nivel] || NIVEIS.campanhas).campo;
  const rows = (await env.DB.prepare(`SELECT ${campo} chave, produto, COUNT(*) vendas, SUM(COALESCE(valor_brl, valor)) bruto,
      SUM(COALESCE(liquido_brl, valor_brl, valor_liquido, valor)) liquido
      FROM pedidos WHERE status = 'aprovado' AND criado >= ? AND criado < ? AND ${campo} IS NOT NULL ${produto ? 'AND produto = ?' : ''}
      GROUP BY 1, 2`).bind(...[deMs, ateMs, ...(produto ? [produto] : [])]).all()).results;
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

export async function tabelaCompleta(env, nivel, de, ate, deMs, ateMs, produto) {
  const linhas = await tabelaMeta(env, nivel, de, ate);
  if (!linhas) return null;
  const [taxas, custos] = await Promise.all([lerConfig(env, 'taxas', {}), lerConfig(env, 'custos', {})]);
  const vend = await vendasPorObjeto(env, nivel === 'contas' ? 'campanhas' : nivel, deMs, ateMs, produto, custos || {});
  const pega = (id, nome) => vend.porId[id] || vend.porNome[nome] || null;
  return linhas.map((l) => {
    let v = null;
    if (nivel === 'contas') {
      v = { vendas: 0, bruto: 0, liquido: 0, custo: 0 };
      for (const cid of l.campanhas || []) { const x = vend.porId[cid]; if (x) { v.vendas += x.vendas; v.bruto += x.bruto; v.liquido += x.liquido; v.custo += x.custo; } }
    } else v = pega(l.id, l.nome);
    const r = completarLinha(l, v, taxas || {});
    delete r.campanhas;
    return r;
  });
}
