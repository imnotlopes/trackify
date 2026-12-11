// Distribuição do app Android sem depender de login no GitHub.
//   POST /app/enviar  -> o GitHub Actions manda o APK recém-gerado (com o token do próprio build)
//   GET  /app/versao  -> { versao, nome, data } da versão guardada
//   GET  /app/baixar  -> o APK (Trackify.apk)
// O token do build é conferido na API do GitHub: só quem tem acesso ao repositório do app (APP_REPO) consegue enviar.
// Não há segredo guardado: o token do Actions vale só enquanto o build roda.

// Repositório do app Android que pode mandar APK, no formato "dono/nome" (APP_REPO em wrangler.toml)
async function tokenValido(env, token) {
  const REPO = env.APP_REPO;
  if (!token || !REPO) return false;
  const r = await fetch(`https://api.github.com/repos/${REPO}`, {
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'User-Agent': 'trackify-worker' },
  });
  if (!r.ok) return false;
  const j = await r.json();
  return j.full_name === REPO;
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
    if (!env.APP || !(await tokenValido(env, token))) return json({ erro: 'sem permissão' }, 403);
    const versao = parseInt(req.headers.get('x-versao') || '', 10);
    if (!versao) return json({ erro: 'falta X-Versao' }, 400);
    const apk = await req.arrayBuffer();
    if (apk.byteLength < 100000) return json({ erro: 'APK pequeno demais' }, 400);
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
