// Aviso de venda no app Android próprio, pelo Firebase Cloud Messaging (API HTTP v1).
// A chave da conta de serviço do Firebase fica no segredo FCM_SERVICE_ACCOUNT (o JSON inteiro).
// Mensagem só de dados: o app monta o aviso e toca o som de venda (vários seguidos se empilham).
import { json } from './util.js';
import { enviarWebPush, rotasWebPush } from './webpush.js';

let tokenCache = null; // { valor, expira }

function b64url(bytes) {
  let s = '';
  const u = bytes instanceof Uint8Array ? bytes : new TextEncoder().encode(bytes);
  for (let i = 0; i < u.length; i++) s += String.fromCharCode(u[i]);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function contaServico(env) {
  if (!env.FCM_SERVICE_ACCOUNT) return null;
  try { return JSON.parse(env.FCM_SERVICE_ACCOUNT); } catch { return null; }
}

async function tokenGoogle(env, conta) {
  if (tokenCache && tokenCache.expira > Date.now() + 60000) return tokenCache.valor;
  const agora = Math.floor(Date.now() / 1000);
  const cab = b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const corpo = b64url(JSON.stringify({
    iss: conta.client_email,
    scope: 'https://www.googleapis.com/auth/firebase.messaging',
    aud: 'https://oauth2.googleapis.com/token',
    iat: agora,
    exp: agora + 3600,
  }));
  const pem = conta.private_key.replace(/-----[^-]+-----/g, '').replace(/\s+/g, '');
  const der = Uint8Array.from(atob(pem), (c) => c.charCodeAt(0));
  const chave = await crypto.subtle.importKey('pkcs8', der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const assinatura = new Uint8Array(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', chave, new TextEncoder().encode(`${cab}.${corpo}`)));
  const r = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${cab}.${corpo}.${b64url(assinatura)}` }),
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok || !d.access_token) throw new Error(`Google recusou a chave: ${r.status} ${d.error_description || d.error || ''}`);
  tokenCache = { valor: d.access_token, expira: Date.now() + (d.expires_in || 3600) * 1000 };
  return tokenCache.valor;
}

// Manda para todos os aparelhos: app Android (Firebase) e Web Push (iPhone e navegadores). Devolve { enviados, falhas, erro? }.
export async function enviarPush(env, msg) {
  const [a, w] = await Promise.all([
    enviarFcm(env, msg).catch((e) => ({ enviados: 0, falhas: 1, erro: e.message })),
    enviarWebPush(env, msg).catch((e) => ({ enviados: 0, falhas: 1, erro: e.message })),
  ]);
  const enviados = a.enviados + w.enviados, falhas = a.falhas + w.falhas;
  const erro = enviados || falhas ? (w.erro || (a.falhas ? a.erro : null)) : (a.erro || 'nenhum aparelho cadastrado');
  return { enviados, falhas, erro };
}

async function enviarFcm(env, { titulo, texto, dados = {} }) {
  const conta = contaServico(env);
  if (!conta) return { enviados: 0, falhas: 0, erro: 'FCM_SERVICE_ACCOUNT não configurado' };
  const aparelhos = (await env.DB.prepare('SELECT token FROM dispositivos').all()).results;
  if (!aparelhos.length) return { enviados: 0, falhas: 0, erro: 'nenhum aparelho cadastrado' };
  const acesso = await tokenGoogle(env, conta);
  let enviados = 0, falhas = 0, ultimoErro = null;
  const strDados = {};
  for (const [k, v] of Object.entries(dados)) if (v !== null && v !== undefined) strDados[k] = String(v);
  await Promise.all(aparelhos.map(async ({ token }) => {
    const r = await fetch(`https://fcm.googleapis.com/v1/projects/${conta.project_id}/messages:send`, {
      method: 'POST',
      headers: { authorization: `Bearer ${acesso}`, 'content-type': 'application/json' },
      body: JSON.stringify({
        // Só dados: o app mostra o aviso e toca o som ele mesmo (fila de sons, sem cortar um no outro)
        message: {
          token,
          data: { ...strDados, titulo, texto },
          android: { priority: 'HIGH', ttl: '86400s' },
        },
      }),
    });
    if (r.ok) { enviados++; return; }
    falhas++;
    const t = await r.text();
    ultimoErro = `${r.status} ${t.slice(0, 200)}`;
    // Aparelho desinstalou o app ou o token venceu: tira da lista
    if (r.status === 404 || /UNREGISTERED|registration-token-not-registered/.test(t)) {
      await env.DB.prepare('DELETE FROM dispositivos WHERE token = ?').bind(token).run();
    }
  }));
  return { enviados, falhas, erro: ultimoErro };
}

const brl = (v) => (v == null ? null : 'R$ ' + Number(v).toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.'));
const PAG = { pix: 'no Pix', cartao: 'no cartão', boleto: 'no boleto' };

// Texto do aviso de venda (estilo app de checkout). Sem travessão.
export function textoVenda(v) {
  const valor = brl(v.valor_brl ?? v.valor) || 'Valor não informado';
  const pend = v.status === 'pendente';
  const titulo = pend ? (v.pagamento === 'pix' ? 'Pix gerado' : 'Venda pendente') : 'Venda aprovada!';
  let texto = valor;
  if (!pend && PAG[v.pagamento]) texto += ' ' + PAG[v.pagamento];
  if (v.produto) texto += ` · ${v.produto}`;
  if (v.utm_campaign) texto += `\nCampanha: ${v.utm_campaign}`;
  return { titulo, texto };
}

export function notificarApp(env, ctx, venda) {
  if (!env.FCM_SERVICE_ACCOUNT && !env.VAPID_PRIVADA) return;
  const { titulo, texto } = textoVenda(venda);
  const p = enviarPush(env, { titulo, texto, dados: { tipo: 'venda', status: venda.status } })
    .then((r) => { if (r.falhas) console.error('Push com falha:', r.erro); })
    .catch((e) => console.error('Push offline:', e.message));
  if (ctx && ctx.waitUntil) ctx.waitUntil(p);
}

// Resumo do dia nos horários marcados em Notificações
export async function enviarRelatorio(env, { hora, vendas, faturamento, gasto, padrao }) {
  const lucro = faturamento - gasto;
  const partes = [`${vendas} ${vendas === 1 ? 'venda' : 'vendas'}`, `faturamento ${brl(faturamento)}`];
  if (gasto) partes.push(`gasto ${brl(gasto)}`);
  if (padrao !== 'faturamento' && gasto) partes.push(`${lucro >= 0 ? 'lucro' : 'prejuízo'} ${brl(Math.abs(lucro))}`);
  if (gasto && faturamento) partes.push(`ROAS ${(faturamento / gasto).toFixed(2).replace('.', ',')}`);
  return enviarPush(env, { titulo: `Resumo de hoje até ${hora}h`, texto: partes.join(' · '), dados: { tipo: 'relatorio' } });
}

// Rotas do painel: /dispositivos (lista, cadastra, remove) e /dispositivos/teste
export async function rotasDispositivos(env, req, rota, metodo) {
  if (rota === '/dispositivos' && metodo === 'GET') {
    const rows = (await env.DB.prepare('SELECT id, nome, criado, visto FROM dispositivos ORDER BY visto DESC').all()).results;
    const web = (await env.DB.prepare('SELECT id, nome, criado, visto FROM push_web ORDER BY visto DESC').all()).results
      .map((r) => ({ ...r, id: 'w' + r.id }));
    return json({ dispositivos: [...rows, ...web], configurado: !!contaServico(env) || !!env.VAPID_PRIVADA });
  }
  if (rota === '/dispositivos' && metodo === 'POST') {
    const b = await req.json().catch(() => ({}));
    const token = String(b.token || '').trim();
    if (token.length < 20 || token.length > 4096) return json({ erro: 'token inválido' }, 400);
    const nome = String(b.nome || 'Android').slice(0, 80);
    const agora = Date.now();
    await env.DB.prepare(`INSERT INTO dispositivos (token, nome, criado, visto) VALUES (?,?,?,?)
      ON CONFLICT(token) DO UPDATE SET nome=excluded.nome, visto=excluded.visto`).bind(token, nome, agora, agora).run();
    return json({ ok: true });
  }
  const m = rota.match(/^\/dispositivos\/(w?)(\d+)$/);
  if (m && metodo === 'DELETE') {
    await env.DB.prepare(`DELETE FROM ${m[1] ? 'push_web' : 'dispositivos'} WHERE id = ?`).bind(Number(m[2])).run();
    return json({ ok: true });
  }
  const web = await rotasWebPush(env, req, rota, metodo, json);
  if (web) return web;
  if (rota === '/dispositivos/teste' && metodo === 'POST') {
    const b = await req.json().catch(() => ({}));
    const quantas = Math.min(Math.max(Number(b.quantas) || 1, 1), 5);
    const valores = [47.9, 97, 27.9, 147, 37];
    try {
      let r = { enviados: 0, falhas: 0, erro: null };
      for (let i = 0; i < quantas; i++) {
        const ex = textoVenda({ status: 'aprovado', valor_brl: valores[i], pagamento: i % 2 ? 'cartao' : 'pix' });
        r = await enviarPush(env, { titulo: ex.titulo, texto: ex.texto + '\n(teste)', dados: { tipo: 'teste' } });
        if (i < quantas - 1) await new Promise((ok) => setTimeout(ok, 250));
      }
      return json({ ok: r.enviados > 0, ...r });
    } catch (e) {
      return json({ ok: false, enviados: 0, erro: e.message });
    }
  }
  return null;
}
