// Aviso de venda pelo Web Push (padrão dos navegadores): iPhone com o painel adicionado à tela de início
// (iOS 16.4+) e navegadores do computador. Sem serviço de terceiros: o Worker cifra a mensagem (RFC 8291,
// aes128gcm) e assina com VAPID (RFC 8292). A chave privada fica no segredo VAPID_PRIVADA (JWK P-256).
// O iPhone toca o som padrão de notificação; o som de venda só existe no app Android.

// Contato que vai na assinatura VAPID (exigido pela Apple e pelo Google): VAPID_CONTATO em wrangler.toml
const contato = (env) => env.VAPID_CONTATO || 'https://github.com/imnotlopes/trackify';
const te = new TextEncoder();

function b64url(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function deB64url(s) {
  s = s.replace(/-/g, '+').replace(/_/g, '/');
  while (s.length % 4) s += '=';
  return Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
}
function juntar(...partes) {
  const total = partes.reduce((n, p) => n + p.length, 0);
  const out = new Uint8Array(total);
  let i = 0;
  for (const p of partes) { out.set(p, i); i += p.length; }
  return out;
}

function chaveVapid(env) {
  if (!env.VAPID_PRIVADA) return null;
  try { return JSON.parse(env.VAPID_PRIVADA); } catch { return null; }
}

// Chave pública no formato que o navegador pede em pushManager.subscribe (ponto não comprimido, 65 bytes)
export function chavePublica(env) {
  const jwk = chaveVapid(env);
  if (!jwk) return null;
  return b64url(juntar(new Uint8Array([4]), deB64url(jwk.x), deB64url(jwk.y)));
}

async function jwtVapid(env, endpoint) {
  const jwk = chaveVapid(env);
  const chave = await crypto.subtle.importKey('jwk', jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const cab = b64url(te.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const corpo = b64url(te.encode(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: contato(env) })));
  const ass = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, chave, te.encode(`${cab}.${corpo}`)));
  return `${cab}.${corpo}.${b64url(ass)}`;
}

async function hkdf(salt, ikm, info, bytes) {
  const k = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, k, bytes * 8));
}

// Cifra a mensagem para um aparelho (RFC 8291, um registro só)
async function cifrar(p256dh, auth, texto) {
  const par = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  return cifrarCom(p256dh, auth, texto, par, crypto.getRandomValues(new Uint8Array(16)));
}

// Separado para dar para conferir com o exemplo da RFC 8291 (Apêndice A)
export async function cifrarCom(p256dh, auth, texto, par, salt) {
  const uaPub = deB64url(p256dh);
  const segredo = deB64url(auth);
  const uaChave = await crypto.subtle.importKey('raw', uaPub, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const asPub = new Uint8Array(await crypto.subtle.exportKey('raw', par.publicKey));
  const ecdh = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: uaChave }, par.privateKey, 256));
  const ikm = await hkdf(segredo, ecdh, juntar(te.encode('WebPush: info\0'), uaPub, asPub), 32);
  const cek = await hkdf(salt, ikm, te.encode('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await hkdf(salt, ikm, te.encode('Content-Encoding: nonce\0'), 12);
  const aes = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const claro = juntar(te.encode(texto), new Uint8Array([2]));
  const cifrado = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, aes, claro));
  const rs = new Uint8Array([0, 0, 0x10, 0]); // 4096
  return juntar(salt, rs, new Uint8Array([asPub.length]), asPub, cifrado);
}

// Manda para todos os aparelhos Web Push. Devolve { enviados, falhas, erro }.
export async function enviarWebPush(env, { titulo, texto, dados = {} }) {
  if (!chaveVapid(env)) return { enviados: 0, falhas: 0, erro: null };
  const subs = (await env.DB.prepare('SELECT id, endpoint, p256dh, auth FROM push_web').all()).results;
  if (!subs.length) return { enviados: 0, falhas: 0, erro: null };
  const k = chavePublica(env);
  const msg = JSON.stringify({ titulo, texto, ...dados });
  let enviados = 0, falhas = 0, erro = null;
  await Promise.all(subs.map(async (s) => {
    try {
      const corpo = await cifrar(s.p256dh, s.auth, msg);
      const r = await fetch(s.endpoint, {
        method: 'POST',
        headers: {
          authorization: `vapid t=${await jwtVapid(env, s.endpoint)}, k=${k}`,
          'content-encoding': 'aes128gcm',
          'content-type': 'application/octet-stream',
          ttl: '86400',
          urgency: 'high',
        },
        body: corpo,
      });
      if (r.ok) { enviados++; return; }
      falhas++;
      erro = `${r.status} ${(await r.text()).slice(0, 200)}`;
      // Inscrição cancelada ou vencida: tira da lista
      if (r.status === 404 || r.status === 410) await env.DB.prepare('DELETE FROM push_web WHERE id = ?').bind(s.id).run();
    } catch (e) {
      falhas++; erro = e.message;
    }
  }));
  return { enviados, falhas, erro };
}

function nomeAparelho(ua) {
  ua = ua || '';
  const so = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? 'Android' : /Mac OS X/.test(ua) ? 'Mac' : /Windows/.test(ua) ? 'Windows' : 'Navegador';
  const nav = /Edg\//.test(ua) ? 'Edge' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : '';
  return so === 'iPhone' || so === 'iPad' ? `${so} (tela de início)` : `${so}${nav ? ' · ' + nav : ''}`;
}

// Rotas do painel: /push-web/chave, /push-web (cadastra), /push-web/sair (descadastra este aparelho)
export async function rotasWebPush(env, req, rota, metodo, json) {
  if (rota === '/push-web/chave' && metodo === 'GET') return json({ chave: chavePublica(env) });
  if (rota === '/push-web' && metodo === 'POST') {
    const b = await req.json().catch(() => ({}));
    const endpoint = String(b.endpoint || '');
    const p256dh = String(b.keys?.p256dh || ''), auth = String(b.keys?.auth || '');
    if (!/^https:\/\//.test(endpoint) || endpoint.length > 1000 || p256dh.length < 40 || auth.length < 10) return json({ erro: 'inscrição inválida' }, 400);
    const agora = Date.now();
    await env.DB.prepare(`INSERT INTO push_web (endpoint, p256dh, auth, nome, criado, visto) VALUES (?,?,?,?,?,?)
      ON CONFLICT(endpoint) DO UPDATE SET p256dh=excluded.p256dh, auth=excluded.auth, visto=excluded.visto`)
      .bind(endpoint, p256dh, auth, nomeAparelho(req.headers.get('user-agent')), agora, agora).run();
    return json({ ok: true });
  }
  if (rota === '/push-web/sair' && metodo === 'POST') {
    const b = await req.json().catch(() => ({}));
    await env.DB.prepare('DELETE FROM push_web WHERE endpoint = ?').bind(String(b.endpoint || '')).run();
    return json({ ok: true });
  }
  return null;
}
