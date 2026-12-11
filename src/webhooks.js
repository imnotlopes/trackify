// Recebe webhooks dos checkouts e transforma em pedido normalizado.
// Adaptadores: hotmart, stripe, wiapy, lojou e generico (com mapa de campos opcional).
// Tudo que chega fica no webhook_log, então dá para ajustar um adaptador olhando o payload real.

import { UTMS, VID_RE, json, hmacHex, safeEqual, parseNum, cut, lerConfig } from './util.js';
import { enviarParaMeta, dadosDaVisita } from './capi.js';
import { notificarVenda } from './push.js';

export const PLATAFORMAS = ['hotmart', 'stripe', 'wiapy', 'lojou', 'kashpay', 'shopify', 'generico'];

// Quanto maior, mais "final" é o status. Não deixamos um evento atrasado rebaixar o pedido.
const RANK = { abandonado: 0, outro: 0, pendente: 1, recusado: 2, aprovado: 3, reembolsado: 4, chargeback: 5 };

export function normStatus(s) {
  s = String(s || '').toLowerCase();
  if (/charge_?d?_?back|disput|protest/.test(s)) return 'chargeback'; // Wiapy manda "chargedback"
  if (/refund|reembols|estorn/.test(s)) return 'reembolsado';
  if (/abandon|out_of_shopping/.test(s)) return 'abandonado';
  if (/declin|refus|recus|fail|cancel|expir|denied|negad/.test(s)) return 'recusado';
  if (/unpaid|pend|wait|aguard|print|gerad|created|delayed|process|open/.test(s)) return 'pendente';
  if (/paid|approv|aprov|complet|succe|pago|confirm/.test(s)) return 'aprovado';
  return 'outro';
}

export function normPagamento(s) {
  s = String(s || '').toLowerCase();
  if (!s) return null;
  if (/pix/.test(s)) return 'Pix';
  if (/billet|boleto|bank_slip|ticket/.test(s)) return 'Boleto';
  if (/card|cart|credit|debit/.test(s)) return 'Cartão';
  return cut(s, 30);
}

// Achata um JSON: {a:{b:1}} -> {"a.b": 1}
function flat(o, p = '', out = {}) {
  if (o && typeof o === 'object') {
    for (const k of Object.keys(o)) flat(o[k], p ? `${p}.${k}` : k, out);
  } else out[p] = o;
  return out;
}

// Procura pelo nome do campo (última parte do caminho), preferindo caminhos que casam com `pref`
// e, depois, os mais rasos.
function pick(f, nomes, pref, estrito = false) {
  const achados = [];
  for (const [k, v] of Object.entries(f)) {
    if (v === null || v === undefined || v === '') continue;
    const ult = k.toLowerCase().split('.').pop();
    const i = nomes.indexOf(ult);
    if (i < 0) continue;
    if (estrito && !(pref && pref.test(k.toLowerCase()))) continue;
    achados.push({ v, i, prof: k.split('.').length, pref: pref && pref.test(k.toLowerCase()) ? 0 : 1 });
  }
  achados.sort((a, b) => a.pref - b.pref || a.i - b.i || a.prof - b.prof);
  return achados.length ? achados[0].v : undefined;
}

const PESSOA = /(customer|buyer|client|comprador|cliente|payer|user|contact)/;
const PRODUTO = /(product|produto|offer|oferta|plan|plano|item)/;

// Leitura genérica: funciona para a maioria dos checkouts brasileiros sem configuração.
function generico(body, mapa = {}) {
  const f = flat(body);
  const via = (campo) => (mapa[campo] ? f[mapa[campo]] : undefined);
  let valor = via('valor') ?? pick(f, ['amount', 'total', 'total_price', 'amount_total', 'value', 'price', 'valor', 'charge_amount', 'full_price'], /(order|payment|pedido|sale|venda|transaction|charge)/);
  valor = parseNum(valor);
  if (valor !== null && mapa.valor_centavos) valor = valor / 100;
  let liquido = parseNum(via('valor_liquido') ?? pick(f, ['net_amount', 'commission', 'comissao', 'valor_liquido', 'producer_amount', 'net_value']));
  if (liquido !== null && mapa.valor_centavos) liquido = liquido / 100;
  return {
    id_externo: via('id') ?? pick(f, ['transaction', 'transaction_id', 'order_id', 'sale_id', 'payment_id', 'order_code', 'code', 'id', 'uuid'], /^(order|data|payment|sale|transaction|pedido)?\.?[a-z_]*$/),
    status: via('status') ?? pick(f, ['event', 'status', 'payment_status', 'order_status', 'situacao', 'type', 'event_type']),
    produto: via('produto') ?? pick(f, ['name', 'title', 'nome', 'product_name', 'offer_name'], PRODUTO, true),
    valor,
    valor_liquido: liquido,
    moeda: via('moeda') ?? pick(f, ['currency', 'currency_value', 'moeda', 'currency_code']) ?? mapa.moeda_padrao,
    pagamento: via('pagamento') ?? pick(f, ['payment_method', 'payment_type', 'method', 'forma_pagamento', 'billing_type', 'payment_method_types']),
    email: via('email') ?? pick(f, ['email', 'customer_email', 'buyer_email'], PESSOA),
    nome: via('nome') ?? pick(f, ['name', 'full_name', 'nome', 'customer_name', 'first_name'], PESSOA, true),
    telefone: via('telefone') ?? pick(f, ['phone', 'telefone', 'cellphone', 'mobile', 'checkout_phone', 'phone_number'], PESSOA),
    pais: via('pais') ?? pick(f, ['country_iso', 'country', 'country_code', 'pais']),
    utm: Object.fromEntries(UTMS.map((u) => [u, via(u) ?? pick(f, [u])])),
    src: via('src') ?? pick(f, ['src']),
    sck: via('sck') ?? pick(f, ['sck', 'xcod']),
  };
}

function hotmart(body) {
  const d = body.data || {};
  const p = d.purchase || {};
  const b = d.buyer || {};
  const o = p.origin || {};
  const base = generico(body);
  return {
    ...base,
    id_externo: p.transaction ?? base.id_externo,
    status: body.event || p.status,
    produto: d.product?.name ?? base.produto,
    valor: parseNum(p.price?.value ?? p.full_price?.value) ?? base.valor,
    valor_liquido: parseNum(d.commissions?.find?.((c) => c.source === 'PRODUCER')?.value) ?? base.valor_liquido,
    moeda: p.price?.currency_value ?? base.moeda,
    pagamento: p.payment?.type ?? base.pagamento,
    email: b.email ?? base.email,
    nome: b.name ?? base.nome,
    telefone: b.checkout_phone ?? base.telefone,
    pais: b.address?.country_iso ?? base.pais,
    src: o.src ?? base.src,
    sck: o.sck ?? o.xcod ?? base.sck,
  };
}

function stripe(body) {
  const o = body.data?.object || {};
  const tipo = body.type || '';
  let status = tipo;
  if (tipo.startsWith('checkout.session.')) {
    if (tipo === 'checkout.session.completed') status = o.payment_status === 'paid' ? 'paid' : 'pending';
    if (tipo === 'checkout.session.async_payment_succeeded') status = 'paid';
    if (tipo === 'checkout.session.async_payment_failed') status = 'failed';
    if (tipo === 'checkout.session.expired') status = 'abandoned';
  }
  const md = o.metadata || {};
  const cd = o.customer_details || o.billing_details || {};
  const cents = o.amount_total ?? o.amount_refunded ?? o.amount;
  return {
    // Usamos o payment_intent como id: assim o reembolso (charge.refunded) acha o mesmo pedido.
    id_externo: o.payment_intent || o.id,
    status,
    produto: md.produto || md.product || null,
    valor: cents != null ? cents / 100 : null,
    valor_liquido: null,
    moeda: o.currency ? String(o.currency).toUpperCase() : null,
    pagamento: (o.payment_method_types && o.payment_method_types[0]) || o.payment_method_details?.type || null,
    email: cd.email || o.customer_email || null,
    nome: cd.name || null,
    telefone: cd.phone || null,
    pais: cd.address?.country || null,
    utm: Object.fromEntries(UTMS.map((u) => [u, md[u] || null])),
    src: md.src || null,
    sck: o.client_reference_id || md.sck || null,
  };
}

// Wiapy: { payment, customer, checkout, products, tracking }. Valores em centavos.
// Sem `payment` = carrinho abandonado: não tem id de pedido (só o do checkout, que é o mesmo para todo mundo),
// então não vira pedido; fica só no log.
function wiapy(body, mapa) {
  const base = generico(body, mapa);
  const p = body.payment;
  if (!p || !p.id) return { ...base, id_externo: null };
  const c = body.customer || {};
  const t = body.tracking || {};
  const centavos = parseNum(p.amount);
  const taxa = parseNum(p.fee);
  return {
    ...base,
    id_externo: p.id,
    status: p.status,
    produto: body.checkout?.title ?? base.produto,
    valor: centavos != null ? centavos / 100 : base.valor,
    // Conferido com o relatório da Wiapy: recebido = amount - fee.
    valor_liquido: centavos != null && taxa != null ? (centavos - taxa) / 100 : base.valor_liquido,
    moeda: 'BRL',
    pagamento: p.payment_method ?? base.pagamento,
    email: c.email ?? base.email,
    nome: c.name ?? base.nome,
    telefone: c.mobile_phone ?? base.telefone,
    utm: Object.fromEntries(UTMS.map((u) => [u, t[u] || base.utm[u] || null])),
  };
}

// Shopify (pedido = order): webhooks orders/paid e orders/cancelled criados no admin
// (Configurações → Notificações → Webhooks). total_price vem em texto, na moeda da loja.
// As UTMs saem do landing_site (primeira página que o cliente abriu).
function shopify(body, mapa) {
  const base = generico(body, mapa);
  if (!body || !body.id || body.total_price === undefined) return base;
  let qs = new URLSearchParams();
  try { qs = new URL(body.landing_site || '/', 'https://x').searchParams; } catch {}
  const c = body.customer || {};
  const end = body.billing_address || body.shipping_address || {};
  const itens = (body.line_items || []).map((l) => (l.quantity > 1 ? `${l.quantity}x ` : '') + l.title);
  let status = body.financial_status || base.status;
  if (body.cancelled_at && !/refund/.test(String(status))) status = 'cancelled';
  return {
    ...base,
    // id em número grande perde precisão no JSON.parse; o gid traz os dígitos exatos.
    id_externo: (String(body.admin_graphql_api_id || '').match(/(\d+)$/) || [])[1] || String(body.id),
    status,
    produto: itens.join(' + ') || base.produto,
    valor: parseNum(body.total_price),
    valor_liquido: null,
    moeda: body.currency || mapa.moeda_padrao || base.moeda,
    pagamento: (body.payment_gateway_names || [])[0] || base.pagamento,
    email: body.email || body.contact_email || c.email || base.email,
    nome: [c.first_name, c.last_name].filter(Boolean).join(' ') || end.name || base.nome,
    telefone: body.phone || c.phone || end.phone || base.telefone,
    pais: end.country_code || base.pais,
    utm: Object.fromEntries(UTMS.map((u) => [u, qs.get(u) || null])),
    src: qs.get('src'),
    sck: qs.get('sck'),
  };
}

const ADAPTADORES = { hotmart, stripe, wiapy, shopify, lojou: generico, kashpay: generico, generico };

// Confere o segredo do webhook. Retorna true/false.
async function autorizado(wh, req, raw, body) {
  if (!wh.segredo) return true;
  if (wh.plataforma === 'stripe') {
    const sig = req.headers.get('stripe-signature') || '';
    const t = (sig.match(/t=(\d+)/) || [])[1];
    const v1s = [...sig.matchAll(/v1=([0-9a-f]+)/g)].map((m) => m[1]);
    if (!t || !v1s.length) return false;
    if (Math.abs(Date.now() / 1000 - Number(t)) > 600) return false;
    const esperado = await hmacHex(wh.segredo, `${t}.${raw}`);
    return v1s.some((v) => safeEqual(v, esperado));
  }
  const url = new URL(req.url);
  const cands = [
    req.headers.get('x-hotmart-hottok'),
    req.headers.get('x-webhook-token'),
    req.headers.get('x-token'),
    req.headers.get('token'),
    (req.headers.get('authorization') || '').replace(/^(Bearer|Token|Basic)\s+/i, ''),
    url.searchParams.get('token'),
    body && (body.token ?? body.hottok ?? body.data?.token),
  ];
  return cands.some((c) => c && safeEqual(c, wh.segredo));
}

// Câmbio do dia (Banco Central Europeu, via frankfurter.dev), guardado no D1 para não buscar a cada venda.
async function taxaParaBRL(env, moeda) {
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

export async function receberWebhook(env, req, whId, ctx) {
  const wh = await env.DB.prepare('SELECT * FROM webhooks WHERE id = ? AND ativo = 1').bind(whId).first();
  if (!wh) return json({ erro: 'webhook não encontrado' }, 404);

  const raw = await req.text();
  const agora = Date.now();
  const log = (resultado, pedido_id = null, erro = null) =>
    env.DB.prepare('INSERT INTO webhook_log (webhook_id, recebido, resultado, pedido_id, erro, corpo) VALUES (?,?,?,?,?,?)')
      .bind(whId, agora, resultado, pedido_id, erro, cut(raw, 20000)).run();

  let body;
  try {
    body = JSON.parse(raw);
  } catch {
    // Alguns checkouts mandam form-urlencoded
    body = Object.fromEntries(new URLSearchParams(raw));
  }

  if (!(await autorizado(wh, req, raw, body))) {
    await log('nao_autorizado', null, 'segredo/token não confere');
    return json({ erro: 'não autorizado' }, 401);
  }

  let mapa = {};
  try { mapa = wh.mapa ? JSON.parse(wh.mapa) : {}; } catch { mapa = {}; }

  let n;
  try {
    n = (ADAPTADORES[wh.plataforma] || generico)(body, mapa);
  } catch (e) {
    await log('erro', null, `adaptador: ${e.message}`);
    return json({ ok: false }, 200);
  }

  if (!n.id_externo) {
    await log('ignorado', null, 'sem id do pedido no payload');
    return json({ ok: true, ignorado: true });
  }

  const status = normStatus(n.status);
  const id = `${wh.plataforma}:${n.id_externo}`;

  // Id do visitante (rp...) em qualquer lugar do payload: sck/src ou o "crachá" no fim do utm_term.
  let vid = ((n.sck || '').match(VID_RE) || (n.src || '').match(VID_RE) || raw.match(VID_RE) || [])[1] || null;

  // Sem crachá (página sem o script novo, ou checkout que não devolve nada): procura a visita
  // pelo clique do anúncio (fbclid dentro do _fbc) ou pelo mesmo IP e navegador nas últimas 72 h.
  if (!vid) {
    const f = flat(body);
    const fbc = String(pick(f, ['fbc', '_fbc']) || '');
    const fbclid = fbc.split('.').slice(3).join('.');
    const ip = pick(f, ['ip', 'client_ip', 'ip_address', 'customer_ip']);
    const ua = pick(f, ['useragent', 'user_agent', 'client_user_agent']);
    let v = null;
    if (fbclid.length > 10) v = await env.DB.prepare('SELECT id FROM visitas WHERE fbclid = ? ORDER BY visto DESC LIMIT 1').bind(fbclid).first();
    if (!v && ip && ua) {
      v = await env.DB.prepare('SELECT id FROM visitas WHERE ip = ? AND user_agent = ? AND visto > ? ORDER BY visto DESC LIMIT 1')
        .bind(String(ip), String(ua), agora - 72 * 3600000).first();
    }
    if (v) vid = v.id;
  }

  // UTMs: as do próprio checkout; se faltar, completamos com a visita do script.
  // Se o checkout mandou alguma UTM, valem só as dele (são do mesmo clique).
  const utm = { ...n.utm };
  for (const k of Object.keys(utm)) {
    if (typeof utm[k] === 'string') utm[k] = utm[k].replace(/\|?rp[0-9a-z]{14}$/, '') || null; // tira o crachá
  }
  const checkoutTemUtm = Object.values(utm).some(Boolean);
  if (vid && !checkoutTemUtm) {
    const v = await env.DB.prepare('SELECT * FROM visitas WHERE id = ?').bind(vid).first();
    if (v) {
      for (const u of Object.keys(utm)) utm[u] = v[u];
      if (!n.src && v.src) n.src = v.src;
    }
  }

  const moeda = String(n.moeda || 'BRL').toUpperCase().slice(0, 8);
  const taxa = await taxaParaBRL(env, moeda);
  const valor_brl = n.valor != null && taxa ? Math.round(n.valor * taxa * 100) / 100 : null;
  const liquido_brl = n.valor_liquido != null && taxa ? Math.round(n.valor_liquido * taxa * 100) / 100 : null;

  const antigo = await env.DB.prepare('SELECT status, aprovado_em, criado FROM pedidos WHERE id = ?').bind(id).first();
  if (antigo && RANK[status] < RANK[antigo.status]) {
    await log('ignorado', id, `status ${status} mais antigo que ${antigo.status}`);
    return json({ ok: true, ignorado: true });
  }
  const aprovado_em = antigo?.aprovado_em || (status === 'aprovado' ? agora : null);

  await env.DB.prepare(`INSERT INTO pedidos (id, webhook_id, plataforma, id_externo, status, produto, valor, valor_liquido, moeda, pagamento,
      email, nome, telefone, pais, utm_source, utm_medium, utm_campaign, utm_content, utm_term, src, sck, vid, criado, atualizado, aprovado_em,
      valor_brl, liquido_brl)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
      ON CONFLICT(id) DO UPDATE SET status=excluded.status,
        produto=COALESCE(excluded.produto, pedidos.produto), valor=COALESCE(excluded.valor, pedidos.valor),
        valor_liquido=COALESCE(excluded.valor_liquido, pedidos.valor_liquido), moeda=COALESCE(excluded.moeda, pedidos.moeda),
        pagamento=COALESCE(excluded.pagamento, pedidos.pagamento), email=COALESCE(excluded.email, pedidos.email),
        nome=COALESCE(excluded.nome, pedidos.nome), telefone=COALESCE(excluded.telefone, pedidos.telefone), pais=COALESCE(excluded.pais, pedidos.pais),
        utm_source=COALESCE(pedidos.utm_source, excluded.utm_source), utm_medium=COALESCE(pedidos.utm_medium, excluded.utm_medium),
        utm_campaign=COALESCE(pedidos.utm_campaign, excluded.utm_campaign), utm_content=COALESCE(pedidos.utm_content, excluded.utm_content),
        utm_term=COALESCE(pedidos.utm_term, excluded.utm_term), src=COALESCE(pedidos.src, excluded.src), sck=COALESCE(pedidos.sck, excluded.sck),
        vid=COALESCE(pedidos.vid, excluded.vid), atualizado=excluded.atualizado, aprovado_em=excluded.aprovado_em,
        valor_brl=COALESCE(excluded.valor_brl, pedidos.valor_brl), liquido_brl=COALESCE(excluded.liquido_brl, pedidos.liquido_brl)`)
    .bind(id, whId, wh.plataforma, cut(n.id_externo, 120), status, cut(n.produto, 200), n.valor, n.valor_liquido,
      moeda, normPagamento(Array.isArray(n.pagamento) ? n.pagamento[0] : n.pagamento),
      cut(n.email, 200), cut(n.nome, 200), cut(n.telefone, 40), cut(n.pais, 40),
      cut(utm.utm_source, 300), cut(utm.utm_medium, 300), cut(utm.utm_campaign, 300), cut(utm.utm_content, 300), cut(utm.utm_term, 300),
      cut(n.src, 300), cut(n.sck, 300), vid, antigo?.criado || agora, agora, aprovado_em, valor_brl, liquido_brl)
    .run();

  const pagamento = normPagamento(Array.isArray(n.pagamento) ? n.pagamento[0] : n.pagamento);
  const virouAprovado = status === 'aprovado' && (!antigo || antigo.status !== 'aprovado');
  const pendenteNovo = status === 'pendente' && !antigo;

  // Aviso de venda, conforme a tela Notificações (padrão: só aprovadas, sem produto e sem campanha)
  const notif = (await lerConfig(env, 'notificacoes', {})) || {};
  if ((virouAprovado && notif.aprovadas !== false) || (pendenteNovo && notif.pendentes)) {
    const venda = {
      status,
      produto: notif.produto ? n.produto : null,
      valor: notif.valor === 'liquido' ? (n.valor_liquido ?? n.valor) : n.valor,
      valor_brl: notif.valor === 'liquido' ? (liquido_brl ?? valor_brl) : valor_brl,
      moeda,
      pagamento,
      plataforma: wh.plataforma,
      utm_campaign: notif.campanha ? utm.utm_campaign : null,
      utm_content: notif.campanha ? utm.utm_content : null,
      quando: agora,
    };
    notificarVenda(env, ctx, venda);
  }

  // Purchase na API de Conversões (regras de cada pixel)
  if (virouAprovado || pendenteNovo) {
    const tarefa = (async () => {
      const vis = await dadosDaVisita(env, vid);
      await enviarParaMeta(env, {
        evento: 'Purchase', event_id: `compra-${id}`, quando: agora, pagina: vis.pagina, vid, pedido_id: id,
        email: n.email || vis.email, telefone: n.telefone || vis.telefone, nome: n.nome, pais: n.pais || vis.pais, cidade: vis.cidade,
        ip: vis.ip, ua: vis.ua, fbp: vis.fbp, fbc: vis.fbc, moeda: 'BRL', produto: n.produto,
        valor: valor_brl ?? n.valor,
      }, (r) => {
        const modo = r.purchase || 'aprovadas';
        if (modo === 'desabilitado') return false;
        if (pendenteNovo && modo !== 'pendentes_e_aprovadas') return false;
        if (r.produto && r.produto !== n.produto) return false;
        return r.purchase_valor === 'comissao' ? { valor: liquido_brl ?? n.valor_liquido ?? valor_brl } : {};
      });
    })().catch((e) => console.error('CAPI', e));
    if (ctx && ctx.waitUntil) ctx.waitUntil(tarefa);
  }

  await log('ok', id);
  return json({ ok: true });
}
