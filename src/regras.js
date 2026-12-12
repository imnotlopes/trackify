// Regras automáticas: a cada 10 minutos o cron confere as regras ligadas e,
// quando as condições batem, liga, pausa ou muda o orçamento na Meta. Tudo fica no regras_log.
//
// dados: { nivel: campanhas|conjuntos|anuncios, estado: ativos|pausados, contas: [act_..], produto,
//   filtro: { modo: contem|nao_contem|igual, texto }, acao: ativar|pausar|aumentar|diminuir|definir, valor, teto,
//   nivel_cond: objeto|dashboard, condicoes: [{ metrica, op, valor }], periodo: hoje|ontem|max|N|N- ,
//   frequencia: minutos, de: 'HH:MM', ate: 'HH:MM', limite: execuções por dia }

import { diaBR, somaDiasBR, cut } from './util.js';
import { tabelaCompleta, alterarMeta, completarLinha } from './meta.js';

export const METRICAS = ['gasto', 'cpa', 'roi', 'roas', 'lucro', 'margem', 'cpc', 'orcamento', 'cpi', 'vendas', 'ic', 'ctr', 'cpm', 'cliques', 'impressoes', 'faturamento'];

export function periodoRegra(p, hoje) {
  if (p === 'ontem') { const o = somaDiasBR(hoje, -1); return [o, o]; }
  if (p === 'max') return [somaDiasBR(hoje, -36 * 30), hoje];
  const m = String(p || '').match(/^(\d+)(-?)$/);
  if (m) {
    const n = Number(m[1]);
    return m[2] ? [somaDiasBR(hoje, -n), somaDiasBR(hoje, -1)] : [somaDiasBR(hoje, -(n - 1)), hoje];
  }
  return [hoje, hoje];
}

function passaNome(nome, f) {
  if (!f || !f.texto) return true;
  const a = String(nome || '').toLowerCase(), b = String(f.texto).toLowerCase();
  if (f.modo === 'nao_contem') return !a.includes(b);
  if (f.modo === 'igual') return a === b;
  return a.includes(b);
}
function passaCondicoes(m, cond) {
  if (!Array.isArray(cond) || !cond.length) return false;
  return cond.every((c) => {
    let v = m[c.metrica];
    if (v === null || v === undefined || !isFinite(v)) return false;
    if (c.metrica === 'margem' || c.metrica === 'ctr') v *= 100; // condições em %
    const x = Number(c.valor);
    if (c.op === '>') return v > x;
    if (c.op === '>=') return v >= x;
    if (c.op === '<') return v < x;
    if (c.op === '<=') return v <= x;
    return Math.abs(v - x) < 1e-6;
  });
}
const brl = (v, moeda) => (!moeda || moeda === 'BRL' ? 'R$ ' : moeda + ' ') + Number(v).toFixed(2).replace('.', ',');

export async function executarRegra(env, regra, d, agora = Date.now(), simular = false) {
  const nivel = ['campanhas', 'conjuntos', 'anuncios'].includes(d.nivel) ? d.nivel : 'campanhas';
  const [de, ate] = periodoRegra(d.periodo || 'hoje', diaBR(agora));
  const deMs = Date.parse(`${de}T00:00:00-03:00`), ateMs = Date.parse(`${ate}T00:00:00-03:00`) + 86400000;
  const linhas = await tabelaCompleta(env, nivel, de, ate, deMs, ateMs, d.produto || null);
  if (!linhas) throw new Error('conta da Meta não conectada');
  const semDados = (linhas.erros || []).filter((e) => !d.contas || !d.contas.length || d.contas.includes(e.id));
  // Com uma conta sem resposta, o total sairia errado: melhor não mexer em nada
  if (semDados.length && d.nivel_cond === 'dashboard') throw new Error(`a Meta não respondeu para ${semDados[0].nome}: ${semDados[0].erro}`);
  const daConta = linhas.filter((l) => !d.contas || !d.contas.length || d.contas.includes(l.conta));
  const alvo = daConta.filter((l) => (d.estado === 'pausados' ? l.status === 'PAUSED' : l.status === 'ACTIVE') && passaNome(l.nome, d.filtro));

  let escolhidos;
  if (d.nivel_cond === 'dashboard') {
    const t = { gasto: 0, impressoes: 0, cliques: 0, ic: 0 };
    const v = { vendas: 0, bruto: 0, liquido: 0, custo: 0 };
    for (const l of daConta) {
      t.gasto += l.gasto; t.impressoes += l.impressoes; t.cliques += l.cliques; t.ic += l.ic;
      v.vendas += l.vendas; v.bruto += l.faturamento; v.liquido += l.liquido;
    }
    const tot = completarLinha(t, v, {});
    tot.lucro = daConta.reduce((s, l) => s + l.lucro, 0);
    tot.margem = tot.liquido ? tot.lucro / tot.liquido : null;
    escolhidos = passaCondicoes(tot, d.condicoes) ? alvo : [];
  } else escolhidos = alvo.filter((l) => passaCondicoes({ ...l, orcamento: l.orcamento == null ? null : l.orcamento * l.taxa }, d.condicoes));

  const feitos = [];
  for (const o of escolhidos) {
    let detalhe, mudanca = null;
    if (d.acao === 'ativar' || d.acao === 'pausar') {
      const st = d.acao === 'ativar' ? 'ACTIVE' : 'PAUSED';
      if (o.status === st) continue;
      mudanca = { status: st };
      detalhe = d.acao === 'ativar' ? 'ativou' : 'pausou';
    } else {
      if (nivel === 'anuncios' || o.orcamento_tipo !== 'diario' || !o.orcamento) continue;
      const v = Number(d.valor) || 0;
      let novo = d.acao === 'aumentar' ? o.orcamento * (1 + v / 100) : d.acao === 'diminuir' ? o.orcamento * (1 - v / 100) : v / o.taxa;
      // Valores da regra são em reais; o orçamento fica na moeda da conta
      if (d.teto && novo > Number(d.teto) / o.taxa) novo = Number(d.teto) / o.taxa;
      novo = Math.max(1, Math.round(novo * 100) / 100);
      if (Math.abs(novo - o.orcamento) < 0.01) continue;
      mudanca = { orcamento: novo };
      detalhe = `orçamento ${brl(o.orcamento, o.moeda)} → ${brl(novo, o.moeda)}`;
    }
    let ok = 1;
    if (!simular) {
      try { await alterarMeta(env, o.id, { ...mudanca, conta: o.conta }); } catch (e) { ok = 0; detalhe += ` (erro: ${e.message})`; }
      await env.DB.prepare('INSERT INTO regras_log (regra_id, quando, objeto_id, objeto_nome, acao, detalhe, ok) VALUES (?,?,?,?,?,?,?)')
        .bind(regra.id, agora, o.id, cut(o.nome, 200), d.acao, cut(detalhe, 300), ok).run();
    }
    feitos.push({ id: o.id, nome: o.nome, detalhe, ok });
  }
  return { avaliados: alvo.length, feitos };
}

// Chamado pelo cron. Respeita frequência, faixa de horário e limite de execuções por dia.
export async function rodarRegras(env) {
  const regras = (await env.DB.prepare('SELECT * FROM regras WHERE ativo = 1').all()).results;
  if (!regras.length) return;
  const agora = Date.now();
  const hhmm = new Date(agora - 3 * 3600000).toISOString().slice(11, 16);
  const inicioDia = Date.parse(`${diaBR(agora)}T00:00:00-03:00`);
  for (const r of regras) {
    let d;
    try { d = JSON.parse(r.dados || '{}'); } catch { continue; }
    const freq = (Number(d.frequencia) || 60) * 60000;
    if (r.ultima && agora - r.ultima < freq - 90000) continue;
    if (d.de && d.ate && !(hhmm >= d.de && hhmm <= d.ate)) continue;
    if (d.limite) {
      const n = await env.DB.prepare('SELECT COUNT(DISTINCT quando) n FROM regras_log WHERE regra_id = ? AND quando >= ? AND ok = 1').bind(r.id, inicioDia).first();
      if ((n?.n || 0) >= Number(d.limite)) continue;
    }
    await env.DB.prepare('UPDATE regras SET ultima = ? WHERE id = ?').bind(agora, r.id).run();
    try { await executarRegra(env, r, d, agora); } catch (e) {
      await env.DB.prepare('INSERT INTO regras_log (regra_id, quando, objeto_id, objeto_nome, acao, detalhe, ok) VALUES (?,?,?,?,?,?,0)')
        .bind(r.id, agora, null, null, 'erro', cut(e.message, 300)).run();
    }
  }
}
