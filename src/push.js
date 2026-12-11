// Avisos de venda e relatórios por notificação (Web Push): celular com o painel adicionado à tela de início
// (Android ou iPhone com iOS 16.4+) e navegadores do computador. O envio e a criptografia ficam em webpush.js.
import { json } from './util.js';
import { enviarWebPush, rotasWebPush } from './webpush.js';

// Manda para todos os aparelhos cadastrados. Devolve { enviados, falhas, erro? }.
export async function enviarPush(env, msg) {
  if (!env.VAPID_PRIVADA) return { enviados: 0, falhas: 0, erro: 'VAPID_PRIVADA não configurada' };
  const r = await enviarWebPush(env, msg);
  if (!r.enviados && !r.falhas) return { ...r, erro: 'nenhum aparelho cadastrado' };
  return r;
}

const brl = (v) => (v == null ? null : 'R$ ' + Number(v).toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.'));
const PAG = { pix: 'no Pix', cartao: 'no cartão', boleto: 'no boleto' };

// Texto do aviso de venda (estilo app de checkout)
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

export function notificarVenda(env, ctx, venda) {
  if (!env.VAPID_PRIVADA) return;
  const { titulo, texto } = textoVenda(venda);
  const p = enviarPush(env, { titulo, texto, dados: { tipo: 'venda', status: venda.status } })
    .then((r) => { if (r.falhas) console.error('Aviso com falha:', r.erro); })
    .catch((e) => console.error('Aviso offline:', e.message));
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

// Rotas do painel: /dispositivos (lista e remove), /dispositivos/teste e as de cadastro em webpush.js
export async function rotasDispositivos(env, req, rota, metodo) {
  if (rota === '/dispositivos' && metodo === 'GET') {
    const rows = (await env.DB.prepare('SELECT id, nome, criado, visto FROM push_web ORDER BY visto DESC').all()).results;
    return json({ dispositivos: rows, configurado: !!env.VAPID_PRIVADA });
  }
  const m = rota.match(/^\/dispositivos\/(\d+)$/);
  if (m && metodo === 'DELETE') {
    await env.DB.prepare('DELETE FROM push_web WHERE id = ?').bind(Number(m[1])).run();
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
