// API de Conversões da Meta: manda Purchase, InitiateCheckout e Lead pelo servidor, com e-mail, telefone,
// nome, país, cidade e id do visitante (em SHA-256), IP, navegador, fbp e fbc. Cada envio fica na tabela envios.

import { cut } from './util.js';

const VER = 'v21.0';

async function sha(s) {
  if (s === null || s === undefined || s === '') return undefined;
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(s)));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
}
function soDigitos(t) {
  let d = String(t || '').replace(/\D/g, '');
  if (!d) return null;
  if (d.length === 10 || d.length === 11) d = '55' + d; // número brasileiro sem DDI
  return d;
}
const lista = async (v) => { const h = await sha(v); return h ? [h] : undefined; };

export async function pixelsAtivos(env) {
  return (await env.DB.prepare('SELECT * FROM pixels WHERE ativo = 1').all()).results.map((p) => {
    let ids = [], regras = {};
    try { ids = JSON.parse(p.ids || '[]'); } catch {}
    try { regras = JSON.parse(p.regras || '{}'); } catch {}
    return { ...p, ids, regras };
  });
}

// e: { evento, event_id, quando, pagina, email, telefone, nome, ip, ua, fbc, fbp, valor, moeda, pais, cidade, vid, pedido_id, produto }
// aceita(regras) decide, por pixel, se esse evento vai e com qual valor (devolve false ou { valor }).
export async function enviarParaMeta(env, e, aceita) {
  const pixels = await pixelsAtivos(env);
  if (!pixels.length) return;
  const nomes = String(e.nome || '').trim().toLowerCase().split(/\s+/).filter(Boolean);
  const base = {
    em: await lista(e.email ? String(e.email).trim().toLowerCase() : null),
    ph: await lista(soDigitos(e.telefone)),
    fn: await lista(nomes[0]),
    ln: await lista(nomes.length > 1 ? nomes[nomes.length - 1] : null),
    country: await lista(e.pais && /^[a-z]{2}$/i.test(e.pais) ? e.pais.toLowerCase() : null),
    ct: await lista(e.cidade ? String(e.cidade).toLowerCase().replace(/[^a-zà-ÿ]/g, '') : null),
    external_id: await lista(e.vid),
  };
  for (const px of pixels) {
    const ok = aceita(px.regras || {});
    if (!ok) continue;
    let ip = e.ip || undefined;
    const pref = px.regras.ip || 'v6_ou_v4';
    if (pref === 'nao') ip = undefined;
    else if (pref === 'so_v6' && ip && !ip.includes(':')) ip = undefined;
    const user_data = { ...base, client_ip_address: ip, client_user_agent: e.ua || undefined, fbc: e.fbc || undefined, fbp: e.fbp || undefined };
    for (const k of Object.keys(user_data)) if (user_data[k] === undefined) delete user_data[k];
    const dado = {
      event_name: e.evento, event_time: Math.floor((e.quando || Date.now()) / 1000), event_id: e.event_id,
      action_source: 'website', event_source_url: e.pagina || undefined, user_data,
    };
    const valor = ok.valor !== undefined ? ok.valor : e.valor;
    if (valor != null) dado.custom_data = { value: Math.round(Number(valor) * 100) / 100, currency: e.moeda || 'BRL', content_name: e.produto || undefined };
    for (const p of px.ids) {
      if (!p.id || !p.token) continue;
      let status = 'erro', resposta = '';
      try {
        const r = await fetch(`https://graph.facebook.com/${VER}/${encodeURIComponent(p.id)}/events?access_token=${encodeURIComponent(p.token)}`, {
          method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ data: [dado] }),
        });
        const t = await r.text();
        let d = {};
        try { d = JSON.parse(t); } catch {}
        if (r.ok && d.events_received) { status = 'ok'; resposta = `recebido (${d.events_received})`; }
        else resposta = (d.error && (d.error.error_user_msg || d.error.message)) || t;
      } catch (err) { resposta = err.message; }
      await env.DB.prepare('INSERT INTO envios (quando, status, plataforma, evento, pixel, event_id, pedido_id, pagina, resposta) VALUES (?,?,?,?,?,?,?,?,?)')
        .bind(Date.now(), status, 'meta', e.evento, p.id, cut(e.event_id, 100), e.pedido_id || null, cut(e.pagina, 500), cut(resposta, 400)).run();
    }
  }
}

// Dados da visita (IP, navegador, fbp, fbc, página) para completar um evento
export async function dadosDaVisita(env, vid) {
  if (!vid) return {};
  const v = await env.DB.prepare('SELECT ip, user_agent, fbp, fbc, fbclid, pagina, pais, cidade, email, telefone, criado FROM visitas WHERE id = ?').bind(vid).first();
  if (!v) return {};
  return {
    ip: v.ip, ua: v.user_agent, fbp: v.fbp, fbc: v.fbc || (v.fbclid ? `fb.1.${v.criado}.${v.fbclid}` : null),
    pagina: v.pagina, pais: v.pais, cidade: v.cidade, email: v.email, telefone: v.telefone,
  };
}
