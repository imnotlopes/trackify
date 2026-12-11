/*! Trackify: script de página.
 * Uso na página (antes do </head>):
 *   <script src="https://SEU-DOMINIO/u.js" async></script>
 * Opções (atributos na própria tag):
 *   data-back="https://..."   back redirect: quem apertar "voltar" vai para essa URL (com as UTMs)
 *   data-ignorar=".classe"    links que casam com esse seletor não recebem UTMs
 *   data-pixel                também dispara InitiateCheckout e Lead no Pixel da Meta já instalado na página
 *                             (com event_id, para a API de Conversões deduplicar). Sem ele, os eventos só
 *                             ficam na Trackify (funil e jornada).
 *   data-mapa="nao"           não registra rolagem e cliques (mapa de calor)
 * Em botões que abrem o checkout por JavaScript, use: location.href = rp.link("https://checkout...")
 */
(function () {
  'use strict';
  var tag = document.currentScript || document.querySelector('script[src*="/u.js"]');
  if (!tag) return;
  var ORIGEM = new URL(tag.src, location.href).origin;
  var CHAVES = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'src', 'fbclid'];
  var DIAS_UTM = 7;

  function ls(k, v) {
    try {
      if (v === undefined) return localStorage.getItem(k);
      localStorage.setItem(k, v);
    } catch (e) { return null; }
  }
  function cookie(nome) {
    var m = document.cookie.match(new RegExp('(?:^|; )' + nome + '=([^;]*)'));
    return m ? decodeURIComponent(m[1]) : null;
  }
  function dominioRaiz() {
    var h = location.hostname.split('.');
    if (h.length <= 2) return location.hostname;
    var dois = /\.(com|net|org|gov|edu|co)\.[a-z]{2}$/.test(location.hostname);
    return h.slice(dois ? -3 : -2).join('.');
  }
  function setCookie(nome, valor, dias) {
    document.cookie = nome + '=' + encodeURIComponent(valor) + '; path=/; max-age=' + dias * 86400 + '; domain=.' + dominioRaiz() + '; SameSite=Lax';
  }
  function aleatorio(prefixo, n) {
    var abc = '0123456789abcdefghijklmnopqrstuvwxyz', s = prefixo, a = new Uint8Array(n);
    (window.crypto || window.msCrypto).getRandomValues(a);
    for (var i = 0; i < n; i++) s += abc[a[i] % 36];
    return s;
  }
  function enviar(caminho, obj) {
    try {
      var dados = JSON.stringify(obj);
      var ok = navigator.sendBeacon && navigator.sendBeacon(ORIGEM + caminho, new Blob([dados], { type: 'text/plain' }));
      if (!ok) fetch(ORIGEM + caminho, { method: 'POST', body: dados, keepalive: true, mode: 'cors' });
    } catch (e) {}
  }

  // 1. Id do visitante (fica no navegador e num cookie do domínio raiz)
  var vid = ls('rp_vid') || cookie('rp_vid');
  if (!/^rp[0-9a-z]{14}$/.test(vid || '')) vid = aleatorio('rp', 14);
  ls('rp_vid', vid);
  setCookie('rp_vid', vid, 365);

  // 2. Parâmetros: os da URL atual; se não tiver, os guardados (até 7 dias)
  var url = new URL(location.href);
  var p = {}, veio = false;
  CHAVES.forEach(function (k) {
    var v = url.searchParams.get(k);
    if (v) { p[k] = v; veio = true; }
  });
  if (veio) {
    ls('rp_utm', JSON.stringify({ t: Date.now(), p: p }));
  } else {
    try {
      var g = JSON.parse(ls('rp_utm') || 'null');
      if (g && Date.now() - g.t < DIAS_UTM * 86400000) p = g.p;
    } catch (e) {}
  }

  // Teste A/B: a variante vem na URL (quando o teste redirecionou) ou do script do teste nesta página
  var ab = url.searchParams.get('rp_ab') || window.rpAB || null;
  if (ab && !/^ab[0-9a-z]+:[A-Z]$/.test(ab)) ab = null;

  // 3. Cookie _fbc da Meta (se o pixel ainda não criou)
  if (p.fbclid && !cookie('_fbc')) setCookie('_fbc', 'fb.1.' + Date.now() + '.' + p.fbclid, 90);

  // 4. Checkouts. Cada plataforma devolve no webhook um campo diferente; o id do visitante vai em sck/xcod
  //    e, nas que só devolvem UTMs (Wiapy e outras), como "crachá" no fim do utm_term: "posicionamento|rp...".
  var CHECKOUT = /(^|\.)(pay\.wiapy\.com|wiapy\.com|pay\.hotmart\.com|payment\.hotmart\.com|go\.hotmart\.com|pay\.kiwify\.com(\.br)?|kiwify\.app|chk\.eduzz\.com|sun\.eduzz\.com|pay\.cakto\.com\.br|pay\.kirvano\.com|checkout\.ticto\.app|payment\.ticto\.app|checkout\.perfectpay\.com\.br|go\.perfectpay\.com\.br|pay\.greenn\.com\.br|payfast\.greenn\.com\.br|ev\.braip\.com|pay\.monetizze\.com\.br|pay\.hub\.la|pay\.hubla\.la|lastlink\.com|checkout\.payt\.com\.br|seguro\.payt\.com\.br|pay\.yampi\.com\.br|mycartpanda\.com|appmax\.com\.br|buy\.stripe\.com|checkout\.stripe\.com|pay\.zouti\.com\.br)$/i;
  var CRACHA_UTM_TERM = /(wiapy|zouti|appmax|kashpay|lojou)/i;
  var SEM_CRACHA = /(hotmart|stripe|kiwify|eduzz|cakto|ticto|perfectpay|greenn|braip|hub\.?la|lastlink|cartpanda)/i;
  function ehCheckout(u, el) {
    if (el && el.hasAttribute && el.hasAttribute('data-checkout')) return true;
    if (u.hostname === location.hostname) return false;
    return CHECKOUT.test(u.hostname) || CRACHA_UTM_TERM.test(u.hostname) || /^(checkout|seguro|pagamento|pay)\./i.test(u.hostname);
  }

  // 5. Monta o link do checkout com UTMs + id do visitante (sem apagar o que já existe no link)
  function link(href) {
    try {
      var u = new URL(href, location.href);
      if (!/^https?:$/.test(u.protocol)) return href;
      // se o link já tem UTM própria (ex.: link manual), não misturamos com as do anúncio
      var temUtm = CHAVES.some(function (k) { return k.indexOf('utm_') === 0 && u.searchParams.has(k); });
      CHAVES.forEach(function (k) {
        if (temUtm && k.indexOf('utm_') === 0) return;
        if (p[k] && !u.searchParams.has(k)) u.searchParams.set(k, p[k]);
      });
      // sck e xcod voltam no webhook da Hotmart e de vários checkouts: levam o id do visitante
      if (!u.searchParams.has('sck')) u.searchParams.set('sck', vid);
      if (!u.searchParams.has('xcod')) u.searchParams.set('xcod', vid);
      if (/(^|\.)buy\.stripe\.com$/.test(u.hostname) && !u.searchParams.has('client_reference_id')) {
        u.searchParams.set('client_reference_id', vid);
      }
      if (ehCheckout(u) && !SEM_CRACHA.test(u.hostname)) {
        var termo = u.searchParams.get('utm_term') || '';
        if (termo.indexOf(vid) < 0) u.searchParams.set('utm_term', (termo ? termo + '|' : '') + vid);
      }
      if (ab && !u.searchParams.has('rp_ab') && u.hostname === location.hostname) u.searchParams.set('rp_ab', ab);
      return u.toString();
    } catch (e) { return href; }
  }

  var ignorar = tag.getAttribute('data-ignorar');
  function decorar(a) {
    if (!a || !a.getAttribute) return;
    var h = a.getAttribute('href');
    if (!h || h.charAt(0) === '#' || /^(mailto|tel|javascript|whatsapp):/i.test(h)) return;
    if (a.hasAttribute('data-rp-ignorar')) return;
    if (ignorar) { try { if (a.matches(ignorar)) return; } catch (e) {} }
    // links internos (mesma página/âncoras) ficam como estão
    try {
      var u = new URL(h, location.href);
      if (u.origin === location.origin && u.pathname === location.pathname) return;
    } catch (e) { return; }
    var novo = link(h);
    if (novo !== h) a.setAttribute('href', novo);
  }
  function decorarTudo() {
    var as = document.querySelectorAll('a[href]');
    for (var i = 0; i < as.length; i++) decorar(as[i]);
  }

  // 6. Eventos: InitiateCheckout (clique para o checkout) e Lead (formulário enviado)
  var dados = {}; // e-mail e telefone digitados (correspondência avançada)
  try { dados = JSON.parse(ls('rp_dados') || '{}') || {}; } catch (e) {}
  var usaPixel = tag.hasAttribute('data-pixel');
  var ultimoEvento = {};
  function evento(nome, extra) {
    var agora = Date.now();
    if (ultimoEvento[nome] && agora - ultimoEvento[nome] < 3000) return; // clique duplo
    ultimoEvento[nome] = agora;
    var id = aleatorio('ev', 16);
    if (usaPixel && typeof window.fbq === 'function') {
      try { window.fbq('track', nome, {}, { eventID: id }); } catch (e) {}
    }
    enviar('/c/e', { id: id, vid: vid, nome: nome, url: location.href, destino: extra && extra.destino, email: dados.email, telefone: dados.telefone,
      fbp: cookie('_fbp'), fbc: cookie('_fbc') });
  }
  function lerCampo(el) {
    if (!el || !el.value) return;
    var nome = ((el.name || '') + ' ' + (el.id || '') + ' ' + (el.type || '') + ' ' + (el.getAttribute('autocomplete') || '')).toLowerCase();
    var v = String(el.value).trim();
    if (/@/.test(v) && /mail/.test(nome + ' email') && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) dados.email = v.toLowerCase().slice(0, 200);
    else if (/(tel|fone|phone|whats|cel)/.test(nome)) {
      var d = v.replace(/\D/g, '');
      if (d.length >= 10 && d.length <= 13) dados.telefone = d;
    }
    ls('rp_dados', JSON.stringify(dados));
  }
  document.addEventListener('change', function (e) { lerCampo(e.target); }, true);
  document.addEventListener('submit', function (e) {
    var f = e.target;
    if (f && f.elements) for (var i = 0; i < f.elements.length; i++) lerCampo(f.elements[i]);
    evento('Lead');
  }, true);

  // no clique: decora links criados depois e registra a ida ao checkout
  document.addEventListener('click', function (e) {
    var a = e.target && e.target.closest ? e.target.closest('a[href],[data-checkout]') : null;
    if (!a) return;
    if (a.tagName === 'A') decorar(a);
    try {
      var destino = a.getAttribute('href') ? new URL(a.getAttribute('href'), location.href) : null;
      if (a.hasAttribute('data-checkout') || (destino && ehCheckout(destino, a))) evento('InitiateCheckout', { destino: destino ? destino.origin + destino.pathname : null });
    } catch (er) {}
  }, true);
  // Regras do Pixel (Integrações > Pixel): botão com esse texto, seletor CSS ou página com essa URL = InitiateCheckout
  var regras = null;
  try { regras = JSON.parse(ls('rp_cfg') || 'null'); } catch (e) {}
  function icPelaUrl() {
    if (!regras || !regras.urls) return;
    for (var i = 0; i < regras.urls.length; i++) if (regras.urls[i] && location.href.indexOf(regras.urls[i]) >= 0) { evento('InitiateCheckout'); return; }
  }
  icPelaUrl();
  if (window.fetch) fetch(ORIGEM + '/c/cfg').then(function (r) { return r.json(); }).then(function (c) {
    var tinha = regras; regras = c; ls('rp_cfg', JSON.stringify(c)); if (!tinha) icPelaUrl();
  }).catch(function () {});
  document.addEventListener('click', function (e) {
    if (!regras || !e.target || !e.target.closest) return;
    var alvo = e.target.closest('a,button,[role=button],input[type=submit],input[type=button]') || e.target;
    var txt = String(alvo.innerText || alvo.value || '').toLowerCase();
    var bate = false, i;
    for (i = 0; i < (regras.textos || []).length; i++) if (regras.textos[i] && txt.indexOf(String(regras.textos[i]).toLowerCase()) >= 0) bate = true;
    for (i = 0; i < (regras.css || []).length; i++) { try { if (regras.css[i] && e.target.closest(regras.css[i])) bate = true; } catch (er) {} }
    if (bate) evento('InitiateCheckout');
  }, true);

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', decorarTudo);
  else decorarTudo();
  if (window.MutationObserver) {
    var t;
    new MutationObserver(function () { clearTimeout(t); t = setTimeout(decorarTudo, 150); })
      .observe(document.documentElement, { childList: true, subtree: true });
  }

  // 7. Registra a visita (e o clique de anúncio, se veio um agora)
  enviar('/c', { vid: vid, p: p, novo: veio, url: location.href, ref: document.referrer || null, fbp: cookie('_fbp'), fbc: cookie('_fbc') });

  // 8. Mapa de calor: até onde rolou, quanto tempo ficou e onde clicou
  if (tag.getAttribute('data-mapa') !== 'nao') {
    var vista = { id: aleatorio('pv', 16), vid: vid, url: location.origin + location.pathname, ab: ab, movel: window.innerWidth < 768 ? 1 : 0,
      largura: window.innerWidth, altura_doc: 0, rolagem: 0, tempo: 0, cliques: [] };
    var visivelDesde = document.visibilityState === 'visible' ? Date.now() : null;
    var alturaDoc = function () { var d = document.documentElement, b = document.body || d; return Math.max(d.scrollHeight, b.scrollHeight, d.offsetHeight); };
    var medir = function () {
      var h = alturaDoc();
      vista.altura_doc = h;
      var r = Math.min(100, Math.round((window.scrollY + window.innerHeight) / h * 100));
      if (r > vista.rolagem) vista.rolagem = r;
    };
    var tRol;
    window.addEventListener('scroll', function () { if (!tRol) tRol = setTimeout(function () { tRol = null; medir(); }, 200); }, { passive: true });
    window.addEventListener('load', medir);
    // primeiro registro logo no começo: conta a visita mesmo se a pessoa fechar o app sem "sair" da página
    setTimeout(function () {
      medir();
      var parcial = {};
      for (var k in vista) parcial[k] = vista[k];
      if (visivelDesde) parcial.tempo = vista.tempo + Math.round((Date.now() - visivelDesde) / 1000);
      enviar('/c/v', parcial);
    }, 1500);
    document.addEventListener('click', function (e) {
      if (vista.cliques.length >= 80) return;
      var alvo = e.target && e.target.closest ? e.target.closest('a,button,[role=button],input,img,video,h1,h2,h3,p,li,div') : null;
      var rotulo = alvo ? (alvo.tagName.toLowerCase() + ': ' + String(alvo.innerText || alvo.getAttribute('alt') || alvo.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' ').slice(0, 40)) : '';
      var largura = document.documentElement.clientWidth || window.innerWidth;
      vista.cliques.push([Math.round(e.pageX / largura * 1000) / 10, Math.round(e.pageY), rotulo]);
    }, true);
    var mandarVista = function () {
      if (visivelDesde) { vista.tempo += Math.round((Date.now() - visivelDesde) / 1000); visivelDesde = null; }
      medir();
      enviar('/c/v', vista);
    };
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'hidden') mandarVista();
      else visivelDesde = Date.now();
    });
    window.addEventListener('pagehide', mandarVista);
  }

  // 9. Back redirect
  var back = tag.getAttribute('data-back');
  if (back) {
    var armado = false;
    var armar = function () {
      if (armado) return;
      armado = true;
      try { history.pushState({ rp: 1 }, '', location.href); } catch (e) {}
    };
    // o Chrome só respeita a entrada de histórico criada depois de uma interação do usuário
    armar();
    ['click', 'touchstart', 'scroll', 'keydown'].forEach(function (ev) {
      window.addEventListener(ev, function () { armado = false; armar(); }, { once: true, passive: true });
    });
    window.addEventListener('popstate', function () { location.href = link(back); });
  }

  window.rp = { vid: vid, params: p, link: link, ab: ab, evento: evento, checkout: function () { evento('InitiateCheckout'); } };
})();
