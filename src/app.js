// Distribuição do app Android sem depender de login no GitHub.
//   POST /app/enviar  -> o GitHub Actions manda o APK recém-gerado, com a chave de envio
//   GET  /app/versao  -> { versao, nome, data } da versão guardada
//   GET  /app/baixar  -> o APK (Trackify.apk)
// A chave de envio fica no segredo APP_ENVIO do Worker e no segredo de mesmo nome do repositório do app.
// Sem ela configurada, ninguém consegue mandar APK.
import { safeEqual } from './util.js';

function tokenValido(env, token) {
  return !!(token && env.APP_ENVIO && env.APP_ENVIO.length >= 32 && safeEqual(token, env.APP_ENVIO));
}

function json(obj, status = 200) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'access-control-allow-origin': '*' },
  });
}

export async function rotasApp(env, req, p) {
  if (!env.APP) return json({ versao: 0, erro: 'app Android não configurado (KV APP)' }, p === '/app/versao' ? 200 : 404);
  if (p === '/app/enviar' && req.method === 'POST') {
    const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
    if (!env.APP || !tokenValido(env, token)) return json({ erro: 'sem permissão' }, 403);
    const versao = parseInt(req.headers.get('x-versao') || '', 10);
    if (!(versao > 0 && versao < 1e6)) return json({ erro: 'X-Versao inválida' }, 400);
    const tamanho = Number(req.headers.get('content-length') || 0);
    if (tamanho > 25 * 1024 * 1024) return json({ erro: 'APK grande demais (máximo 25 MB)' }, 413); // limite de valor do KV
    const apk = await req.arrayBuffer();
    if (apk.byteLength < 100000) return json({ erro: 'APK pequeno demais' }, 400);
    if (apk.byteLength > 25 * 1024 * 1024) return json({ erro: 'APK grande demais (máximo 25 MB)' }, 413);
    const zip = new Uint8Array(apk, 0, 4);
    if (!(zip[0] === 0x50 && zip[1] === 0x4b && zip[2] === 0x03 && zip[3] === 0x04)) return json({ erro: 'não é um APK' }, 400);
    const meta = { versao, nome: '1.0.' + versao, data: new Date().toISOString(), bytes: apk.byteLength };
    await env.APP.put('apk', apk, { metadata: meta });
    return json({ ok: true, ...meta });
  }

  if (p === '/app/versao') {
    const { metadata } = await env.APP.getWithMetadata('apk', { type: 'stream' });
    return json(metadata || { versao: 0 });
  }

  if (p === '/app/baixar' || p === '/app/Trackify.apk') {
    const { value, metadata } = await env.APP.getWithMetadata('apk', { type: 'stream' });
    if (!value) return new Response('Ainda não há APK publicado.', { status: 404 });
    const headers = {
      'content-type': 'application/vnd.android.package-archive',
      'content-disposition': 'attachment; filename="Trackify.apk"',
      'cache-control': 'no-store',
    };
    if (metadata?.bytes) headers['content-length'] = String(metadata.bytes);
    return new Response(value, { headers });
  }

  return null;
}
