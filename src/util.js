// Funções pequenas usadas em todo o Worker.

export const UTMS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'];

// Id do visitante: "rp" + 14 caracteres [0-9a-z]. Achamos ele em qualquer payload por regex.
export const VID_RE = /(?:^|[^0-9a-zA-Z])(rp[0-9a-z]{14})(?![0-9a-zA-Z])/;

export function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', ...headers },
  });
}

export function cors(resp) {
  const h = new Headers(resp.headers);
  h.set('access-control-allow-origin', '*');
  h.set('access-control-allow-methods', 'POST, GET, OPTIONS');
  h.set('access-control-allow-headers', 'content-type');
  return new Response(resp.body, { status: resp.status, headers: h });
}

export function randomId(prefix = '', len = 14) {
  const abc = '0123456789abcdefghijklmnopqrstuvwxyz';
  const bytes = crypto.getRandomValues(new Uint8Array(len));
  let s = prefix;
  for (const b of bytes) s += abc[b % 36];
  return s;
}

export function hex(buf) {
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function hmacHex(secret, msg) {
  const key = await crypto.subtle.importKey(
    'raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'],
  );
  return hex(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(msg)));
}

export function safeEqual(a, b) {
  a = String(a ?? ''); b = String(b ?? '');
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

// "1.234,56" / "97,00" / "R$ 97" / 97 -> número
export function parseNum(v) {
  if (v === null || v === undefined || v === '') return null;
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  let s = String(v).replace(/[^\d.,-]/g, '');
  if (s.includes(',') && s.includes('.')) {
    s = s.lastIndexOf(',') > s.lastIndexOf('.') ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
  } else if (s.includes(',')) s = s.replace(',', '.');
  const n = parseFloat(s);
  return Number.isFinite(n) ? n : null;
}

// Datas: o painel manda AAAA-MM-DD no horário de Brasília (UTC-3, sem horário de verão).
export function diaParaMs(dia, fim = false) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dia || '')) return null;
  const t = Date.parse(`${dia}T00:00:00-03:00`);
  return fim ? t + 86400000 : t;
}

export function cut(s, n) {
  if (s === null || s === undefined) return null;
  s = String(s);
  return s.length > n ? s.slice(0, n) : s;
}

// Configurações guardadas no banco (tabela config, valor em JSON)
export async function lerConfig(env, chave, padrao = null) {
  const r = await env.DB.prepare('SELECT valor FROM config WHERE chave = ?').bind(chave).first();
  if (!r || r.valor == null) return padrao;
  try { return JSON.parse(r.valor); } catch { return r.valor; }
}
export async function gravarConfig(env, chave, valor) {
  if (valor === null || valor === undefined) { await env.DB.prepare('DELETE FROM config WHERE chave = ?').bind(chave).run(); return; }
  await env.DB.prepare('INSERT INTO config (chave, valor) VALUES (?, ?) ON CONFLICT(chave) DO UPDATE SET valor = excluded.valor')
    .bind(chave, JSON.stringify(valor)).run();
}

// Id da Meta dentro da UTM ("Nome|1202..." ou só "1202...") e o nome sem o id.
export function idDoUtm(v) { const m = String(v || '').match(/(?:^|\|)(\d{6,})$/); return m ? m[1] : null; }
export function nomeDoUtm(v) { return String(v || '').replace(/\|\d{6,}$/, '').trim(); }

// Dia AAAA-MM-DD no horário de Brasília
export function diaBR(ms = Date.now()) { return new Date(ms - 3 * 3600000).toISOString().slice(0, 10); }
export function somaDiasBR(dia, n) { return new Date(Date.parse(dia + 'T12:00:00Z') + n * 86400000).toISOString().slice(0, 10); }

// Impostos, taxas e custos configurados na tela Taxas. Devolve o lucro e cada parcela.
export function calcularLucro(cfg, { bruto = 0, liquido = 0, gasto = 0, vendas = 0, custoProduto = 0, despesas = 0 }) {
  const t = cfg || {};
  const impostoVendas = bruto * (Number(t.imposto_vendas) || 0) / 100;
  const impostoMeta = (gasto || 0) * (Number(t.imposto_meta) || 0) / 100;
  let taxas = 0;
  for (const x of t.adicionais || []) taxas += bruto * (Number(x.pct) || 0) / 100 + vendas * (Number(x.fixo) || 0);
  const lucro = liquido - (gasto || 0) - impostoVendas - impostoMeta - taxas - custoProduto - despesas;
  return { impostoVendas, impostoMeta, taxas, custoProduto, despesas, lucro };
}

// Câmbio do dia (Banco Central Europeu, via frankfurter.dev), guardado no D1 para não buscar a cada venda.
export async function taxaParaBRL(env, moeda) {
  if (moeda === 'BRL') return 1;
  if (!/^[A-Z]{3}$/.test(moeda)) return null;
  const dia = new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10);
  const c = await env.DB.prepare('SELECT taxa FROM cambio WHERE moeda = ? ORDER BY dia DESC LIMIT 1').bind(moeda).first();
  const hoje = await env.DB.prepare('SELECT taxa FROM cambio WHERE moeda = ? AND dia = ?').bind(moeda, dia).first();
  if (hoje) return hoje.taxa;
  try {
    const r = await fetch(`https://api.frankfurter.dev/v1/latest?base=${moeda}&symbols=BRL`, { cf: { cacheTtl: 3600 } });
    const taxa = (await r.json())?.rates?.BRL;
    if (taxa) {
      await env.DB.prepare('INSERT OR REPLACE INTO cambio (moeda, dia, taxa) VALUES (?,?,?)').bind(moeda, dia, taxa).run();
      return taxa;
    }
  } catch (e) { console.error('câmbio', e); }
  // O BCE não cota moedas como o metical (MZN) ou a naira (NGN): reserva na open.er-api.com.
  try {
    const r = await fetch(`https://open.er-api.com/v6/latest/${moeda}`, { cf: { cacheTtl: 3600 } });
    const taxa = (await r.json())?.rates?.BRL;
    if (taxa) {
      await env.DB.prepare('INSERT OR REPLACE INTO cambio (moeda, dia, taxa) VALUES (?,?,?)').bind(moeda, dia, taxa).run();
      return taxa;
    }
  } catch (e) { console.error('câmbio reserva', e); }
  return c ? c.taxa : null; // sem internet: usa a última taxa conhecida
}
