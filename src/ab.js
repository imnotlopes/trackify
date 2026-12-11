// Teste A/B de página.
// A página original recebe um script síncrono (/ab/<id>.js) no topo do <head>. Ele sorteia a variante do
// visitante (fica fixa para ele), redireciona se for outra página e marca a visita com "teste:variante".
// No modo automático, o peso de cada variante segue a chance de ela ser a que mais fatura por visitante.

const MIN_PESO = 0.1;      // nenhuma variante recebe menos de 10% enquanto o teste roda
const MIN_VISITAS = 30;    // antes disso, divide igual

// Gamma(k, 1) por Marsaglia-Tsang; Beta(a, b) = Ga / (Ga + Gb)
function normal() {
  let u = 0, v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}
function gamma(k) {
  if (k < 1) return gamma(k + 1) * Math.pow(Math.random(), 1 / k);
  const d = k - 1 / 3, c = 1 / Math.sqrt(9 * d);
  for (;;) {
    let x, v;
    do { x = normal(); v = 1 + c * x; } while (v <= 0);
    v = v * v * v;
    const u = Math.random();
    if (u < 1 - 0.0331 * x ** 4 || Math.log(u) < 0.5 * x * x + d * (1 - v + Math.log(v))) return d * v;
  }
}
function beta(a, b) { const x = gamma(a), y = gamma(b); return x / (x + y); }

export async function estatisticasAB(env, teste) {
  const variantes = JSON.parse(teste.variantes);
  const pref = `${teste.id}:%`;
  const vis = (await env.DB.prepare('SELECT ab, COUNT(DISTINCT vid) visitantes, COUNT(*) vistas FROM vistas WHERE ab LIKE ? GROUP BY ab').bind(pref).all()).results;
  const ven = (await env.DB.prepare(`SELECT v.ab, COUNT(DISTINCT p.id) vendas, SUM(COALESCE(p.valor_brl, p.valor)) faturamento
      FROM pedidos p JOIN (SELECT DISTINCT vid, ab FROM vistas WHERE ab LIKE ?) v ON v.vid = p.vid
      WHERE p.status = 'aprovado' AND p.criado >= ? GROUP BY v.ab`).bind(pref, teste.criado).all()).results;
  const ics = (await env.DB.prepare(`SELECT v.ab, COUNT(DISTINCT e.vid) ics
      FROM eventos e JOIN (SELECT DISTINCT vid, ab FROM vistas WHERE ab LIKE ?) v ON v.vid = e.vid
      WHERE e.nome = 'InitiateCheckout' AND e.quando >= ? GROUP BY v.ab`).bind(pref, teste.criado).all()).results;
  const por = (lista, chave) => Object.fromEntries(lista.map((l) => [l.ab, l[chave]]));
  const mVis = por(vis, 'visitantes'), mVen = por(ven, 'vendas'), mFat = por(ven, 'faturamento'), mIc = por(ics, 'ics');
  const linhas = variantes.map((x) => {
    const k = `${teste.id}:${x.v}`;
    const visitantes = mVis[k] || 0, vendas = mVen[k] || 0, faturamento = mFat[k] || 0;
    return { v: x.v, url: x.url, visitantes, vendas, faturamento, ics: mIc[k] || 0,
      conversao: visitantes ? vendas / visitantes : 0, rpv: visitantes ? faturamento / visitantes : 0 };
  });

  // Chance de cada variante ser a que mais fatura por visitante (Thompson, 3000 sorteios)
  const totVendas = linhas.reduce((t, l) => t + l.vendas, 0);
  const ticketGeral = totVendas ? linhas.reduce((t, l) => t + l.faturamento, 0) / totVendas : 1;
  const vitorias = linhas.map(() => 0);
  const N = 3000;
  for (let s = 0; s < N; s++) {
    let melhor = 0, valor = -1;
    linhas.forEach((l, i) => {
      const ticket = l.vendas ? (l.faturamento + ticketGeral * 2) / (l.vendas + 2) : ticketGeral; // ticket puxado para a média com poucas vendas
      const amostra = beta(1 + l.vendas, 1 + Math.max(0, l.visitantes - l.vendas)) * ticket;
      if (amostra > valor) { valor = amostra; melhor = i; }
    });
    vitorias[melhor]++;
  }
  linhas.forEach((l, i) => { l.chance = vitorias[i] / N; });

  const totVis = linhas.reduce((t, l) => t + l.visitantes, 0);
  const k = linhas.length;
  let pesos;
  if (!teste.automatico || totVis < MIN_VISITAS) pesos = linhas.map(() => 1 / k);
  else {
    const livre = 1 - MIN_PESO * k;
    pesos = linhas.map((l) => MIN_PESO + Math.max(0, livre) * l.chance);
  }
  const soma = pesos.reduce((t, p) => t + p, 0);
  linhas.forEach((l, i) => { l.peso = pesos[i] / soma; });
  return { variantes: linhas, visitantes: totVis, vendas: totVendas };
}

// Script que vai no <head> da página original. Responde em cache por 60 s para não atrasar a página.
export async function scriptAB(env, req, id, ctx) {
  const cache = caches.default;
  const chave = new Request(new URL(req.url).origin + `/ab/${id}.js`);
  const salvo = await cache.match(chave);
  if (salvo) return salvo;

  const teste = await env.DB.prepare('SELECT * FROM testes_ab WHERE id = ?').bind(id).first();
  let js = '/* teste A/B pausado ou inexistente */';
  if (teste && teste.ativo) {
    const est = await estatisticasAB(env, teste);
    const V = est.variantes.map((l) => [l.v, l.url, Math.round(l.peso * 1000) / 1000]);
    js = `(function(){var T=${JSON.stringify(id)},V=${JSON.stringify(V)};
try{var q=new URL(location.href),f=q.searchParams.get('rp_ab'),k='rp_ab_'+T;
if(f&&f.indexOf(T+':')===0){localStorage.setItem(k,f.slice(T.length+1));window.rpAB=f;return;}
var v=localStorage.getItem(k),achou=null,i;
for(i=0;i<V.length;i++)if(V[i][0]===v)achou=V[i];
if(!achou){var r=Math.random(),s=0;achou=V[V.length-1];for(i=0;i<V.length;i++){s+=V[i][2];if(r<s){achou=V[i];break;}}localStorage.setItem(k,achou[0]);}
window.rpAB=T+':'+achou[0];
var u=new URL(achou[1],location.href);
if(u.origin+u.pathname!==location.origin+location.pathname){q.searchParams.forEach(function(val,c){if(!u.searchParams.has(c))u.searchParams.set(c,val);});
u.searchParams.set('rp_ab',window.rpAB);document.documentElement.style.visibility='hidden';location.replace(u.toString());}
}catch(e){}})();`;
  }
  const resp = new Response(js, {
    headers: { 'content-type': 'application/javascript; charset=utf-8', 'cache-control': 'public, max-age=60', 'access-control-allow-origin': '*' },
  });
  if (ctx && ctx.waitUntil) ctx.waitUntil(cache.put(chave, resp.clone()));
  return resp;
}
