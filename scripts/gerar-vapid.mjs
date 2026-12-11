// Gera a chave das notificações (VAPID, P-256) e imprime em JSON.
// Uso: node scripts/gerar-vapid.mjs | npx wrangler secret put VAPID_PRIVADA
const par = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
const jwk = await crypto.subtle.exportKey('jwk', par.privateKey);
delete jwk.key_ops;
delete jwk.ext;
process.stdout.write(JSON.stringify(jwk));
