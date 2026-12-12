// Painel da Trackify (sem framework). Ícones: Lucide, embutidos como SVG.
(function () {
  'use strict';
  var $ = function (s) { return document.querySelector(s); };
  var $$ = function (s) { return Array.prototype.slice.call(document.querySelectorAll(s)); };
  var BASE = location.origin;
  var abaAtual = 'dashboard';
  var dash = null; // último /api/dashboard
  var metrica = 'faturamento';
  var porUtm = 'utm_campaign';
  var statusPedidos = 'todos';

  // ---------- ícones (Lucide) ----------
  var ICONES = {
    dashboard: '<rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/>',
    megafone: '<path d="m3 11 18-5v12L3 14v-3z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/>',
    alvo: '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>',
    link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
    arquivo: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M16 13H8"/><path d="M16 17H8"/><path d="M10 9H8"/>',
    plug: '<path d="M12 22v-5"/><path d="M9 8V2"/><path d="M15 8V2"/><path d="M18 8v5a4 4 0 0 1-4 4h-4a4 4 0 0 1-4-4V8Z"/>',
    ajustes: '<path d="M20 7h-9"/><path d="M14 17H5"/><circle cx="17" cy="17" r="3"/><circle cx="7" cy="7" r="3"/>',
    brilho: '<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/><path d="M19 17v4"/><path d="M17 19h4"/>',
    seta: '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
    sair: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/>',
    menu: '<path d="M4 6h16"/><path d="M4 12h16"/><path d="M4 18h16"/>',
    busca: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
    calendario: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4"/><path d="M8 2v4"/><path d="M3 10h18"/>',
    baixo: '<path d="m6 9 6 6 6-6"/>',
    sino: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
    baixar: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/><path d="M12 15V3"/>',
    copiar: '<rect x="8" y="8" width="14" height="14" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
    dolar: '<path d="M12 2v20"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>',
    carrinho: '<circle cx="8" cy="21" r="1"/><circle cx="19" cy="21" r="1"/><path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12"/>',
    barras: '<path d="M3 3v18h18"/><path d="M18 17V9"/><path d="M13 17V5"/><path d="M8 17v-3"/>',
    carteira: '<path d="M21 12V7H5a2 2 0 0 1 0-4h14v4"/><path d="M3 5v14a2 2 0 0 0 2 2h16v-5"/><path d="M18 12a2 2 0 0 0 0 4h4v-4Z"/>',
    atividade: '<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>',
    sobe: '<path d="m5 12 7-7 7 7"/><path d="M12 19V5"/>',
    desce: '<path d="M12 5v14"/><path d="m19 12-7 7-7-7"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    cursor: '<path d="M14 4.1 12 6"/><path d="m5.1 8-2.9-.8"/><path d="m6 12-1.9 2"/><path d="M7.2 2.2 8 5.1"/><path d="M9.04 9.69a.5.5 0 0 1 .65-.65l11 4.5a.5.5 0 0 1-.07.95l-4.35 1.04a1 1 0 0 0-.74.74l-1.04 4.35a.5.5 0 0 1-.95.07z"/>',
    x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
    info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
    infinito: '<path d="M12 12c-2-2.67-4-4-6-4a4 4 0 1 0 0 8c2 0 4-1.33 6-4Zm0 0c2 2.67 4 4 6 4a4 4 0 0 0 0-8c-2 0-4 1.33-6 4Z"/>',
    raio: '<path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z"/>',
    porcento: '<path d="M19 5 5 19"/><circle cx="6.5" cy="6.5" r="2.5"/><circle cx="17.5" cy="17.5" r="2.5"/>',
    recibo: '<path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z"/><path d="M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8"/><path d="M12 17.5v-11"/>',
    enviar: '<path d="M14.54 21.69a.5.5 0 0 0 .94-.03l6.5-19a.5.5 0 0 0-.64-.64l-19 6.5a.5.5 0 0 0-.03.94l7.93 3.18a2 2 0 0 1 1.11 1.11z"/><path d="m21.85 2.15-10.94 10.94"/>',
    mais: '<path d="M5 12h14"/><path d="M12 5v14"/>',
    editar: '<path d="M21.17 6.81a1 1 0 0 0-3.99-3.99L3.84 16.17a2 2 0 0 0-.5.83l-1.32 4.35a.5.5 0 0 0 .62.62l4.35-1.32a2 2 0 0 0 .83-.5z"/>',
    olho: '<path d="M2.06 12.35a1 1 0 0 1 0-.7 10.75 10.75 0 0 1 19.88 0 1 1 0 0 1 0 .7 10.75 10.75 0 0 1-19.88 0"/><circle cx="12" cy="12" r="3"/>',
  };
  function ic(nome, cls) {
    var w = document.createElement('span');
    w.innerHTML = '<svg class="ic' + (cls ? ' ' + cls : '') + '" viewBox="0 0 24 24" aria-hidden="true">' + (ICONES[nome] || '') + '</svg>';
    return w.firstChild;
  }
  function iconizar(raiz) {
    (raiz || document).querySelectorAll('i[data-i]').forEach(function (i) {
      var s = ic(i.getAttribute('data-i'), i.className);
      i.replaceWith(s);
    });
  }

  // ---------- utilidades ----------
  function el(tag, attrs, filhos) {
    var e = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      if (k === 'text') e.textContent = attrs[k];
      else if (k === 'class') e.className = attrs[k];
      else if (k === 'style') e.setAttribute('style', attrs[k]);
      else if (k.slice(0, 2) === 'on') e.addEventListener(k.slice(2), attrs[k]);
      else e.setAttribute(k, attrs[k]);
    });
    (filhos || []).forEach(function (f) { if (f != null) e.appendChild(typeof f === 'string' || typeof f === 'number' ? document.createTextNode(String(f)) : f); });
    return e;
  }
  function brl(v, moeda) {
    if (v == null || isNaN(v)) return '-';
    try { return Number(v).toLocaleString('pt-BR', { style: 'currency', currency: moeda || 'BRL' }); }
    catch (e) { return Number(v).toFixed(2); }
  }
  function brlCurto(v) {
    if (Math.abs(v) >= 1000) return 'R$ ' + (v / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' mil';
    return 'R$ ' + Math.round(v).toLocaleString('pt-BR');
  }
  function inteiro(v) { return Number(v || 0).toLocaleString('pt-BR'); }
  function pct(v, casas) { return (v * 100).toLocaleString('pt-BR', { maximumFractionDigits: casas == null ? 1 : casas }) + '%'; }
  function dataHora(ms) {
    return new Date(ms).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  }
  function haQuanto(ms) {
    var m = Math.round((Date.now() - ms) / 60000);
    if (m < 1) return 'agora';
    if (m < 60) return 'há ' + m + ' min';
    var h = Math.round(m / 60);
    if (h < 24) return 'há ' + h + ' h';
    return dataHora(ms);
  }
  function hojeSP(desloc) {
    return new Date(Date.now() - 3 * 3600000 + (desloc || 0) * 86400000).toISOString().slice(0, 10);
  }
  function somaDias(iso, n) {
    var d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10);
  }
  function listaDias(a, b) {
    var r = []; for (var d = a; d <= b && r.length < 800; d = somaDias(d, 1)) r.push(d); return r;
  }
  function ddmm(iso) { return iso.slice(8, 10) + '/' + iso.slice(5, 7); }
  var SEMANA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
  function diaSemana(iso) { return SEMANA[new Date(iso + 'T12:00:00Z').getUTCDay()]; }
  // "Nome da campanha|1234567890" -> nome e id
  function nomeUtm(v) {
    if (v == null) return { nome: '(sem UTM)', id: '' };
    var i = String(v).lastIndexOf('|');
    return i > 0 ? { nome: v.slice(0, i), id: v.slice(i + 1) } : { nome: String(v), id: '' };
  }
  function variacao(atual, antes) {
    atual = Number(atual || 0); antes = Number(antes || 0);
    if (!antes && !atual) return null;
    if (!antes) return { txt: 'novo', cls: 'sobe' };
    var v = (atual - antes) / antes;
    var cls = Math.abs(v) < 0.0005 ? 'igual' : v > 0 ? 'sobe' : 'desce';
    return { txt: (v > 0 ? '+' : '') + pct(v), cls: cls, v: v };
  }
  function spanVar(atual, antes) {
    var r = variacao(atual, antes);
    if (!r) return el('span', { class: 'var igual', text: 'sem dados antes' });
    var s = el('span', { class: 'var ' + r.cls });
    if (r.cls !== 'igual') s.appendChild(ic(r.cls === 'sobe' ? 'sobe' : 'desce'));
    s.appendChild(document.createTextNode(r.txt));
    return s;
  }
  async function api(caminho, opts) {
    opts = opts || {};
    var r = await fetch('/api' + caminho, {
      method: opts.method || 'GET',
      headers: opts.body ? { 'content-type': 'application/json' } : {},
      body: opts.body ? JSON.stringify(opts.body) : undefined,
      credentials: 'same-origin',
    });
    if (r.status === 401 && caminho !== '/login') { mostrarLogin(); throw new Error('login'); }
    var d = await r.json().catch(function () { return {}; });
    // Dashboard excluído em outro aparelho: volta para o consolidado
    if (d.sem_dash && dashAtual) { carregarDashs().then(function () { irPara(abaAtual); }); throw new Error('login'); }
    if (!r.ok) throw new Error(d.erro || 'erro ' + r.status);
    return d;
  }
  // ---------- dashboards (um por produto; vazio = consolidado) ----------
  var dashs = [], dashAtual = '';
  var ABAS_DASH = ['dashboard', 'meta', 'utms', 'relatorios', 'pedidos', 'despesas'];
  function dashDe(id) { return dashs.filter(function (d) { return d.id === id; })[0] || null; }
  function comDash() { return dashAtual ? '&dash=' + encodeURIComponent(dashAtual) : ''; }
  function tabela(t, cols, linhas, rodape, aoClicar) {
    t.replaceChildren();
    var tr = el('tr');
    cols.forEach(function (c) { tr.appendChild(el('th', { text: c.t, class: c.num ? 'num' : '' })); });
    t.appendChild(el('thead', null, [tr]));
    var tb = el('tbody');
    function linha(l, negrito) {
      var r = el('tr', negrito ? { style: 'font-weight:700' } : (aoClicar ? { class: 'clicavel', tabindex: '0' } : null));
      if (aoClicar && !negrito) {
        r.addEventListener('click', function () { aoClicar(l); });
        r.addEventListener('keydown', function (e) { if (e.key === 'Enter') aoClicar(l); });
      }
      cols.forEach(function (c) {
        var v = c.f ? c.f(l) : l[c.k];
        var td = el('td', { class: c.num ? 'num' : '' });
        if (v instanceof Node) td.appendChild(v); else td.textContent = v == null || v === '' ? '-' : v;
        if (typeof v === 'string' && v.length > 30) td.title = v;
        r.appendChild(td);
      });
      tb.appendChild(r);
    }
    linhas.forEach(function (l) { linha(l); });
    if (rodape) linha(rodape, true);
    if (!linhas.length) tb.appendChild(el('tr', null, [el('td', { class: 'vazio', colspan: String(cols.length), text: 'Nada nesse período.' })]));
    t.appendChild(tb);
  }

  // ---------- período ----------
  function periodo() {
    var v = $('#f-periodo').value;
    if (v === 'hoje') return [hojeSP(0), hojeSP(0)];
    if (v === 'ontem') return [hojeSP(-1), hojeSP(-1)];
    if (v === '7') return [hojeSP(-6), hojeSP(0)];
    if (v === '30') return [hojeSP(-29), hojeSP(0)];
    if (v === '90') return [hojeSP(-89), hojeSP(0)];
    var h = hojeSP(0);
    if (v === 'mes') return [h.slice(0, 8) + '01', h];
    if (v === 'mespassado') {
      var fim = somaDias(h.slice(0, 8) + '01', -1);
      return [fim.slice(0, 8) + '01', fim];
    }
    var de = $('#f-de').value || h, ate = $('#f-ate').value || h;
    return de <= ate ? [de, ate] : [ate, de];
  }
  function qsPeriodo() { var p = periodo(); return 'de=' + p[0] + '&ate=' + p[1] + (ABAS_DASH.indexOf(abaAtual) >= 0 ? comDash() : ''); }
  $('#f-periodo').addEventListener('change', function () {
    var c = this.value === 'custom';
    $('#datas').hidden = !c;
    if (c && !$('#f-de').value) { $('#f-de').value = hojeSP(-29); $('#f-ate').value = hojeSP(0); }
    try { localStorage.setItem('tk_periodo', this.value); } catch (e) {}
    recarregar();
  });
  $('#f-de').addEventListener('change', recarregar);
  $('#f-ate').addEventListener('change', recarregar);

  // ---------- gráficos (SVG) ----------
  var NS = 'http://www.w3.org/2000/svg';
  function svgEl(tag, attrs) {
    var e = document.createElementNS(NS, tag);
    Object.keys(attrs || {}).forEach(function (k) { e.setAttribute(k, attrs[k]); });
    return e;
  }
  // Curva suave sem "passar do ponto" (cúbica monotônica).
  function curva(xs, ys) {
    var n = xs.length;
    if (n === 0) return '';
    if (n === 1) return 'M' + xs[0] + ',' + ys[0];
    var d = [], t = [], i;
    for (i = 0; i < n - 1; i++) d[i] = (ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i] || 1);
    t[0] = d[0]; t[n - 1] = d[n - 2];
    for (i = 1; i < n - 1; i++) t[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
    for (i = 0; i < n - 1; i++) {
      if (d[i] === 0) { t[i] = 0; t[i + 1] = 0; continue; }
      var a = t[i] / d[i], b = t[i + 1] / d[i], s = a * a + b * b;
      if (s > 9) { var k = 3 / Math.sqrt(s); t[i] = k * a * d[i]; t[i + 1] = k * b * d[i]; }
    }
    var p = 'M' + xs[0].toFixed(1) + ',' + ys[0].toFixed(1);
    for (i = 0; i < n - 1; i++) {
      var h = (xs[i + 1] - xs[i]) / 3;
      p += 'C' + (xs[i] + h).toFixed(1) + ',' + (ys[i] + t[i] * h).toFixed(1) + ' ' + (xs[i + 1] - h).toFixed(1) + ',' + (ys[i + 1] - t[i + 1] * h).toFixed(1) +
        ' ' + xs[i + 1].toFixed(1) + ',' + ys[i + 1].toFixed(1);
    }
    return p;
  }
  var idGrad = 0;
  function sparkline(valores, cor) {
    var W = 96, H = 32, pad = 3;
    var s = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'kpi-spark', preserveAspectRatio: 'none', 'aria-hidden': 'true' });
    if (!valores || !valores.length) {
      s.appendChild(svgEl('path', { d: 'M2,' + (H - 8) + 'L' + (W - 2) + ',' + (H - 8), stroke: '#34435D', 'stroke-width': '1.5', 'stroke-dasharray': '3 4', fill: 'none' }));
      return s;
    }
    if (valores.length === 1) valores = [valores[0], valores[0]];
    var max = Math.max.apply(null, valores), min = Math.min.apply(null, valores);
    var xs = valores.map(function (_, i) { return pad + i * (W - 2 * pad) / (valores.length - 1); });
    var ys = valores.map(function (v) { return max === min ? H / 2 : H - pad - (v - min) / (max - min) * (H - 2 * pad); });
    var g = 'sp' + (++idGrad);
    var defs = svgEl('defs');
    var lg = svgEl('linearGradient', { id: g, x1: '0', y1: '0', x2: '0', y2: '1' });
    lg.appendChild(svgEl('stop', { offset: '0', 'stop-color': cor, 'stop-opacity': '.35' }));
    lg.appendChild(svgEl('stop', { offset: '1', 'stop-color': cor, 'stop-opacity': '0' }));
    defs.appendChild(lg); s.appendChild(defs);
    var linha = curva(xs, ys);
    s.appendChild(svgEl('path', { d: linha + 'L' + xs[xs.length - 1] + ',' + H + 'L' + xs[0] + ',' + H + 'Z', fill: 'url(#' + g + ')' }));
    s.appendChild(svgEl('path', { d: linha, fill: 'none', stroke: cor, 'stroke-width': '1.8', 'stroke-linecap': 'round', 'vector-effect': 'non-scaling-stroke' }));
    return s;
  }

  // ---------- dashboard ----------
  function seriesDash(d) {
    var p = periodo();
    var dias = listaDias(p[0], p[1]);
    var antes = listaDias(somaDias(p[0], -dias.length), somaDias(p[0], -1));
    var m = {}; (d.serie || []).forEach(function (s) { m[s.dia] = s; });
    function col(lista, k) { return lista.map(function (dia) { return Number((m[dia] || {})[k] || 0); }); }
    return {
      dias: dias, antes: antes,
      faturamento: col(dias, 'faturamento'), vendas: col(dias, 'vendas'), liquido: col(dias, 'liquido'),
      faturamentoAntes: col(antes, 'faturamento'), vendasAntes: col(antes, 'vendas'), liquidoAntes: col(antes, 'liquido'),
    };
  }

  // ---------- dashboard: Resumo (+ jornada e páginas) ----------
  var resumo = null, resumoEm = 0, modoHora = 'liquido', modoAcum = 'liquido', modoPais = 'mapa';
  var NA = 'N/A';
  var DICA_META = 'Aparece quando a conta de anúncios da Meta for conectada.';
  var SEM_DIAS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sab'];

  function info(dica) { return el('span', { class: 'info', title: dica || '' }, [ic('info')]); }
  function dcard(o) {
    var c = el('div', { class: 'dc' + (o.neg ? ' neg' : '') + (o.pos ? ' pos' : '') + (o.alerta ? ' alerta' : '') + (o.cls ? ' ' + o.cls : '') }, [
      el('div', { class: 'dc-topo' }, [el('span', { class: 'dc-nome', text: o.nome }), o.sub ? el('span', { class: 'dc-sub', text: o.sub }) : null, info(o.dica)]),
      el('div', { class: 'dc-valor', text: o.valor, title: o.valor }),
    ]);
    if (o.ir) { c.classList.add('clicavel'); c.addEventListener('click', o.ir); }
    return c;
  }
  function bloco(titulo, dica, corpo, cls, extra) {
    return el('div', { class: 'dc dc-bloco ' + (cls || '') }, [
      el('div', { class: 'dc-topo' }, [el('h2', { text: titulo }), el('div', { class: 'dc-extra' }, [extra || null, info(dica)])]),
      corpo,
    ]);
  }
  function num2(v) { return v == null || !isFinite(v) ? NA : v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function brlNA(v) { return v == null || !isFinite(v) ? NA : brl(v); }
  function pctNA(v) { return v == null || !isFinite(v) ? NA : pct(v); }
  function nomeChave(k) { return k === '(sem)' || k == null ? 'N/A' : k; }
  function duracaoLonga(ms) {
    if (ms == null) return NA;
    var m = Math.round(ms / 60000);
    if (m < 60) return m + ' min';
    var h = Math.floor(m / 60);
    if (h < 48) return h + ' h ' + (m % 60) + ' min';
    return Math.round(h / 24) + ' dias';
  }
  function seletorModo(valor, aoMudar) {
    var s = el('select', { class: 'mini-sel' }, [el('option', { value: 'liquido', text: 'Líquido' }), el('option', { value: 'bruto', text: 'Bruto' })]);
    s.value = valor;
    s.addEventListener('change', function () { aoMudar(this.value); });
    return s;
  }
  function anel(frac) {
    var s = svgEl('svg', { viewBox: '0 0 20 20', class: 'anel', 'aria-hidden': 'true' });
    s.appendChild(svgEl('circle', { cx: '10', cy: '10', r: '7.5', fill: 'none', stroke: '#2A3A55', 'stroke-width': '3' }));
    if (frac > 0) s.appendChild(svgEl('circle', { cx: '10', cy: '10', r: '7.5', fill: 'none', stroke: '#3478F6', 'stroke-width': '3',
      'stroke-dasharray': (Math.min(frac, 1) * 47.12).toFixed(2) + ' 47.12', transform: 'rotate(-90 10 10)', 'stroke-linecap': 'round' }));
    return s;
  }
  function listaPct(linhas, valorDe, fmtValor, base) {
    var tot = base != null ? base : linhas.reduce(function (t, l) { return t + valorDe(l); }, 0);
    var box = el('div', { class: 'dlista' });
    if (!linhas.length) box.appendChild(el('p', { class: 'vazio', text: 'Sem vendas no período.' }));
    linhas.forEach(function (l) {
      var x = valorDe(l), f = tot ? x / tot : 0;
      box.appendChild(el('div', { class: 'dl' }, [
        el('span', { class: 'dl-nome', text: nomeChave(l.chave), title: nomeChave(l.chave) }),
        el('span', { class: 'dl-v', text: fmtValor(x) }), anel(f), el('span', { class: 'dl-p', text: tot ? pct(f) : NA }),
      ]));
    });
    return box;
  }

  // Rosca de pagamento (com % nas fatias)
  var CORES_PAG = { Pix: '#3478F6', 'Cartão': '#36C5E8', Boleto: '#F0B84B', Outros: '#F2667A' };
  function roscaPagamento(linhas) {
    var grupos = { Pix: 0, 'Cartão': 0, Boleto: 0, Outros: 0 };
    linhas.forEach(function (l) { var k = grupos.hasOwnProperty(l.pagamento) ? l.pagamento : 'Outros'; grupos[k] += Number(l.aprovados || 0); });
    var total = Object.keys(grupos).reduce(function (t, k) { return t + grupos[k]; }, 0);
    var r = 62, C = 2 * Math.PI * r;
    var s = svgEl('svg', { viewBox: '0 0 180 180' });
    s.appendChild(svgEl('circle', { cx: '90', cy: '90', r: String(r), fill: 'none', stroke: '#2A3A55', 'stroke-width': '30' }));
    var acum = 0;
    Object.keys(grupos).forEach(function (k) {
      if (!grupos[k] || !total) return;
      var frac = grupos[k] / total;
      var c = svgEl('circle', { cx: '90', cy: '90', r: String(r), fill: 'none', stroke: CORES_PAG[k], 'stroke-width': '30',
        'stroke-dasharray': (frac * C) + ' ' + C, 'stroke-dashoffset': String(-acum * C), transform: 'rotate(-90 90 90)' });
      var tt = svgEl('title'); tt.textContent = k + ': ' + inteiro(grupos[k]) + ' vendas (' + pct(frac) + ')'; c.appendChild(tt);
      s.appendChild(c);
      if (frac >= 0.05) {
        var ang = (acum + frac / 2) * 2 * Math.PI - Math.PI / 2;
        var tx = svgEl('text', { x: String(90 + r * Math.cos(ang)), y: String(90 + r * Math.sin(ang) + 3.5), class: 'rosca-pct', 'text-anchor': 'middle' });
        tx.textContent = pct(frac, 0);
        s.appendChild(tx);
      }
      acum += frac;
    });
    var centro = el('div', { class: 'rosca-centro' }, [el('span', { text: 'Total' }), el('b', { text: inteiro(total) })]);
    var leg = el('div', { class: 'legenda-linha' });
    Object.keys(grupos).forEach(function (k) { leg.appendChild(el('span', { title: inteiro(grupos[k]) + ' vendas' }, [el('i', { style: 'background:' + CORES_PAG[k] }), k])); });
    return el('div', { class: 'rosca-u' }, [el('div', { class: 'rosca' }, [s, centro]), leg]);
  }

  // Funil em forma de fluxo (Cliques > Vis. Página > ICs > Vendas Inic. > Vendas Apr.)
  function funilFluxo(f) {
    var etapas = [['Cliques', f.cliques], ['Vis. Página', f.visitantes], ['ICs', f.ics], ['Vendas Inic.', f.iniciadas], ['Vendas Apr.', f.aprovadas]];
    var base = null, ant = null, incompleto = false;
    etapas.forEach(function (e) {
      if (e[1] == null) return;
      if (base == null && e[1] > 0) base = e[1];
      if (ant != null && e[1] > ant) incompleto = true;
      ant = e[1];
    });
    if (incompleto) base = Math.max.apply(null, etapas.map(function (e) { return e[1] || 0; })) || null;
    var box = el('div', { class: 'fluxo' });
    var svgBox = el('div', { class: 'fluxo-svg' });
    var cols = el('div', { class: 'fluxo-cols' });
    etapas.forEach(function (e) {
      var p = e[1] == null || !base ? null : e[1] / base;
      cols.appendChild(el('div', { class: 'fluxo-col' + (e[1] == null ? ' indisp' : ''), title: e[1] != null ? '' : e[0] === 'Cliques' ? DICA_META : 'Cadastre os sites deste dashboard em Configurar para contar as visitas.' }, [
        el('b', { text: e[0] }), el('span', { class: 'fluxo-pct', text: p == null ? NA : pct(p) }), el('small', { text: e[1] == null ? NA : inteiro(e[1]) }),
      ]));
    });
    box.append(svgBox, cols);
    box.incompleto = incompleto;
    box.desenhar = function () {
      svgBox.replaceChildren();
      var W = Math.max(svgBox.clientWidth, 300), H = svgBox.clientHeight || 220, meio = H / 2, n = etapas.length, cw = W / n;
      var xs = [], top = [];
      etapas.forEach(function (e, i) {
        if (e[1] == null || !base) return;
        var h = Math.max(3, (e[1] / base) * (H * 0.82) / 2);
        if (!xs.length) { xs.push(i * cw + 14); top.push(h); }
        xs.push((i + 0.5) * cw); top.push(h);
        if (i === n - 1) { xs.push(W - 14); top.push(h); }
      });
      if (xs.length < 2) return;
      var s = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H, preserveAspectRatio: 'none' });
      var defs = svgEl('defs');
      var lg = svgEl('linearGradient', { id: 'grad-fluxo', x1: '0', y1: '0', x2: '1', y2: '0' });
      [['0', '#2F6BF0'], ['.45', '#6A4FE0'], ['1', '#E0457B']].forEach(function (c) { lg.appendChild(svgEl('stop', { offset: c[0], 'stop-color': c[1] })); });
      defs.appendChild(lg); s.appendChild(defs);
      var cima = curva(xs, top.map(function (h) { return meio - h; }));
      var rx = xs.slice().reverse(), rb = top.slice().reverse().map(function (h) { return meio + h; });
      var baixo = curva(rx, rb).replace(/^M/, 'L');
      s.appendChild(svgEl('path', { d: cima + baixo + 'Z', fill: 'url(#grad-fluxo)', opacity: '.92' }));
      svgBox.appendChild(s);
    };
    return box;
  }

  // Mapa-múndi (world-atlas, Natural Earth 110m) com bolinhas por país
  var mundo = null;
  async function carregarMundo() {
    if (mundo) return mundo;
    var r = await fetch('https://cdn.jsdelivr.net/npm/world-atlas@2/countries-110m.json');
    var tj = await r.json();
    var sc = tj.transform.scale, tr = tj.transform.translate;
    var arcos = tj.arcs.map(function (a) {
      var x = 0, y = 0;
      return a.map(function (p) { x += p[0]; y += p[1]; return [x * sc[0] + tr[0], y * sc[1] + tr[1]]; });
    });
    function anelDe(ids) {
      var pts = [];
      ids.forEach(function (i) { var a = i < 0 ? arcos[~i].slice().reverse() : arcos[i]; pts = pts.concat(pts.length ? a.slice(1) : a); });
      return pts;
    }
    mundo = tj.objects.countries.geometries.map(function (g) {
      var polis = g.type === 'Polygon' ? [g.arcs] : g.type === 'MultiPolygon' ? g.arcs : [];
      var aneis = [];
      polis.forEach(function (p) { p.forEach(function (a) { aneis.push(anelDe(a)); }); });
      return { nome: (g.properties || {}).name, aneis: aneis };
    }).filter(function (p) { return p.nome !== 'Antarctica'; });
    return mundo;
  }
  var NOMES_MAPA = { US: 'United States of America', CD: 'Dem. Rep. Congo', CF: 'Central African Rep.', DO: 'Dominican Rep.', BA: 'Bosnia and Herz.',
    SS: 'S. Sudan', GQ: 'Eq. Guinea', SZ: 'eSwatini', MK: 'Macedonia', CI: "Côte d'Ivoire", KR: 'South Korea', KP: 'North Korea', LA: 'Laos',
    MM: 'Myanmar', TZ: 'Tanzania', BO: 'Bolivia', VE: 'Venezuela', IR: 'Iran', SY: 'Syria', MD: 'Moldova', BN: 'Brunei', FK: 'Falkland Is.',
    SB: 'Solomon Is.', TL: 'Timor-Leste', PS: 'Palestine', CZ: 'Czechia', RU: 'Russia', VN: 'Vietnam', GB: 'United Kingdom', EH: 'W. Sahara' };
  var nomesRegiao = null;
  try { nomesRegiao = new Intl.DisplayNames(['en'], { type: 'region' }); } catch (e) {}
  var nomesPT = null;
  try { nomesPT = new Intl.DisplayNames(['pt-BR'], { type: 'region' }); } catch (e) {}
  function nomePais(cod) { if (!cod || cod === '(sem)') return 'Sem país'; try { return (nomesPT && nomesPT.of(cod)) || cod; } catch (e) { return cod; } }

  function paisesBloco(linhas) {
    var semPais = linhas.filter(function (l) { return l.chave === '(sem)'; }).reduce(function (t, l) { return t + l.n; }, 0);
    var com = linhas.filter(function (l) { return l.chave !== '(sem)'; });
    var tot = linhas.reduce(function (t, l) { return t + l.n; }, 0);
    var box = el('div', { class: 'paises' });
    box.desenhar = async function () {
      box.replaceChildren();
      if (modoPais === 'ranking') {
        box.appendChild(listaPct(com.map(function (l) { return { chave: nomePais(l.chave) + ' (' + l.chave + ')', n: l.n }; }),
          function (l) { return l.n; }, inteiro, tot));
        return;
      }
      var W = Math.max(box.clientWidth, 280), H = Math.round(W * 0.5);
      var s = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'mapa' });
      box.appendChild(s);
      box.appendChild(el('div', { class: 'sem-pais' }, [el('small', { text: 'Vendas sem país' }),
        el('div', null, [el('b', { text: 'N/A = ' + inteiro(semPais) }), el('span', { text: tot ? pct(semPais / tot) : '0%' })])]));
      var paises;
      try { paises = await carregarMundo(); } catch (e) { s.replaceWith(el('p', { class: 'vazio', text: 'Mapa indisponível sem internet. Use Ranking.' })); return; }
      var LAT_MAX = 84, LAT_MIN = -57;
      var px = function (lon) { return (lon + 180) / 360 * W; };
      var py = function (lat) { return (LAT_MAX - lat) / (LAT_MAX - LAT_MIN) * H; };
      var centros = {};
      paises.forEach(function (p) {
        var d = '', maior = null, area = -1;
        p.aneis.forEach(function (a) {
          d += 'M' + a.map(function (q) { return px(q[0]).toFixed(1) + ',' + py(q[1]).toFixed(1); }).join('L') + 'Z';
          var xs = a.map(function (q) { return q[0]; }), ys = a.map(function (q) { return q[1]; });
          var ar = (Math.max.apply(null, xs) - Math.min.apply(null, xs)) * (Math.max.apply(null, ys) - Math.min.apply(null, ys));
          if (ar > area) { area = ar; maior = [(Math.max.apply(null, xs) + Math.min.apply(null, xs)) / 2, (Math.max.apply(null, ys) + Math.min.apply(null, ys)) / 2]; }
        });
        centros[p.nome] = maior;
        s.appendChild(svgEl('path', { d: d, class: 'mapa-pais' }));
      });
      var maxN = Math.max.apply(null, com.map(function (l) { return l.n; }).concat([1]));
      com.forEach(function (l) {
        var nome = NOMES_MAPA[l.chave] || (nomesRegiao ? nomesRegiao.of(l.chave) : l.chave);
        var c = centros[nome];
        if (!c) return;
        var x = px(c[0]), y = py(c[1]), raio = 4 + 8 * Math.sqrt(l.n / maxN);
        var g = svgEl('g', { class: 'marcador' });
        g.appendChild(svgEl('circle', { cx: String(x), cy: String(y), r: String(raio + 4), class: 'marcador-halo' }));
        g.appendChild(svgEl('circle', { cx: String(x), cy: String(y), r: String(raio), class: 'marcador-ponto' }));
        var t = svgEl('text', { x: String(x), y: String(y - raio - 6), 'text-anchor': 'middle', class: 'marcador-n' });
        t.textContent = inteiro(l.n);
        var tt = svgEl('title'); tt.textContent = nomePais(l.chave) + ': ' + inteiro(l.n) + ' vendas (' + pct(l.n / (tot || 1)) + ')';
        g.append(t, tt);
        s.appendChild(g);
      });
    };
    return box;
  }

  // Barras (aceita negativos) com rótulo em cima
  function barras(box, valores, rotulos, rotTopo, opts) {
    opts = opts || {};
    box.replaceChildren();
    var W = Math.max(box.clientWidth, 280), H = opts.altura || 180, base = 24, topo = 20;
    var pos = Math.max.apply(null, valores.concat([0])), neg = -Math.min.apply(null, valores.concat([0]));
    var faixa = pos + neg || 1, util = H - topo - base;
    var zero = topo + util * pos / faixa;
    var n = valores.length, slot = (W - 16) / n, bw = Math.min(slot * 0.55, 46);
    // Rótulo de baixo: pula alguns quando não cabem (ex.: 24 horas em tela estreita)
    var largRot = Math.max.apply(null, rotulos.map(function (r) { return String(r).length; })) * 6.2 + 6;
    var passo = Math.max(1, Math.ceil(largRot / slot));
    var s = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    for (var g = 0; g <= 4; g++) {
      var yy = topo + util * g / 4;
      s.appendChild(svgEl('line', { class: 'grade-l', x1: '8', x2: String(W - 8), y1: String(yy), y2: String(yy) }));
    }
    valores.forEach(function (v, i) {
      var cx = 8 + slot * (i + 0.5);
      var h = Math.abs(v) / faixa * util;
      var rt = rotTopo(v, i);
      if (v) {
        var rect = svgEl('rect', { x: String(cx - bw / 2), y: String(v >= 0 ? zero - h : zero), width: String(bw), height: String(Math.max(h, 1.5)),
          rx: '2', fill: v >= 0 ? (opts.cor || '#2F6BF0') : '#E0505E' });
        var dica = svgEl('title'); dica.textContent = rotulos[i] + (rt ? ': ' + rt : ''); rect.appendChild(dica);
        s.appendChild(rect);
      }
      // Valor em cima da barra só quando cabe na largura dela; senão fica no passar do mouse
      if (rt && String(rt).length * 5.6 <= slot - 2) {
        var t = svgEl('text', { x: String(cx), y: String(v >= 0 ? zero - h - 6 : zero + h + 13), 'text-anchor': 'middle', class: 'barra-topo' });
        t.textContent = rt; s.appendChild(t);
      }
      if (i % passo === 0) {
        var tl = svgEl('text', { x: String(cx), y: String(H - 6), 'text-anchor': 'middle', class: 'eixo' });
        tl.textContent = rotulos[i]; s.appendChild(tl);
      }
    });
    box.appendChild(s);
  }

  // Linhas acumuladas por hora (Investimento x Faturamento x Lucro)
  function linhasAcum(box, series, rotulos) {
    box.replaceChildren();
    var W = Math.max(box.clientWidth, 280), H = 240, esq = 96, dir = 18, topo = 12, base = 24;
    var todos = [];
    series.forEach(function (sr) { sr.v.forEach(function (v) { if (v != null) todos.push(v); }); });
    var max = Math.max.apply(null, todos.concat([0])), min = Math.min.apply(null, todos.concat([0]));
    if (max === min) max = min + 1;
    var n = rotulos.length;
    var x = function (i) { return esq + i * (W - esq - dir) / (n - 1); };
    var y = function (v) { return topo + (max - v) / (max - min) * (H - topo - base); };
    var s = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var marcas = [max, max - (max - min) / 3, max - 2 * (max - min) / 3, min];
    if (min < 0 && max > 0) marcas.push(0);
    marcas.forEach(function (v) {
      s.appendChild(svgEl('line', { class: 'grade-l', x1: String(esq), x2: String(W - dir), y1: String(y(v)), y2: String(y(v)) }));
      var t = svgEl('text', { class: 'eixo', x: String(esq - 8), y: String(y(v) + 4), 'text-anchor': 'end' }); t.textContent = brl(v); s.appendChild(t);
    });
    rotulos.forEach(function (r, i) {
      if ((W < 640 && i % 3) || (W < 1250 && i % 2)) return;
      var t = svgEl('text', { class: 'eixo', x: String(x(i)), y: String(H - 6), 'text-anchor': 'middle' }); t.textContent = r; s.appendChild(t);
    });
    series.forEach(function (sr) {
      var pts = []; sr.v.forEach(function (v, i) { if (v != null) pts.push([x(i), y(v)]); });
      if (!pts.length) return;
      var d = 'M' + pts.map(function (p) { return p[0].toFixed(1) + ',' + p[1].toFixed(1); }).join('L');
      var cor = sr.cor;
      if (sr.sinal) {
        // acima de zero verde, abaixo vermelho (corte exato na linha do zero)
        var gid = 'g-sinal-' + Math.random().toString(36).slice(2, 8), z = y(0);
        var grad = svgEl('linearGradient', { id: gid, gradientUnits: 'userSpaceOnUse', x1: '0', x2: '0', y1: String(topo), y2: String(H - base) });
        var corte = Math.min(1, Math.max(0, (z - topo) / (H - base - topo)));
        [[0, '#28C997'], [corte, '#28C997'], [corte, '#E0505E'], [1, '#E0505E']].forEach(function (st) { grad.appendChild(svgEl('stop', { offset: String(st[0]), 'stop-color': st[1] })); });
        var defs = svgEl('defs'); defs.appendChild(grad); s.appendChild(defs);
        cor = 'url(#' + gid + ')';
      }
      s.appendChild(svgEl('path', { d: d + 'L' + pts[pts.length - 1][0] + ',' + y(0) + 'L' + pts[0][0] + ',' + y(0) + 'Z', fill: cor, opacity: '.14' }));
      s.appendChild(svgEl('path', { d: d, fill: 'none', stroke: cor, 'stroke-width': '2' }));
      pts.forEach(function (p, i) {
        var c = svgEl('circle', { cx: String(p[0]), cy: String(p[1]), r: '2.6', fill: sr.sinal ? (sr.v[i] < 0 ? '#E0505E' : '#28C997') : sr.cor });
        var tt = svgEl('title'); tt.textContent = sr.nome + ' até ' + rotulos[i] + ': ' + brl(sr.v[i]); c.appendChild(tt);
        s.appendChild(c);
      });
    });
    box.appendChild(s);
  }
  function legenda(itens) {
    return el('div', { class: 'legenda-linha' }, itens.map(function (it) {
      return el('span', { class: it[2] ? 'apagado' : '', title: it[2] || '' }, [el('i', { style: 'background:' + it[1] }), it[0]]);
    }));
  }

  // ---------- montagem ----------
  var desenhos = [];
  function desenharResumo(d) {
    var G = $('#dgrid'); G.replaceChildren();
    desenhos = [];
    var t = d.totais || {}, gasto = d.gasto, temG = gasto != null;
    var bruto = Number(t.bruto || 0), liq = Number(t.liquido || 0), apr = Number(t.aprovados || 0);
    var taxas = Math.max(0, bruto - liq);
    var cu = d.custos || {};
    var lucro = temG ? Number(cu.lucro || 0) : null;
    // verde no lucro, vermelho no prejuízo (só com o gasto da Meta)
    var res = lucro == null || !gasto ? 0 : (Math.abs(lucro) < 0.005 ? 0 : lucro);
    var dm = temG ? '' : ' ' + DICA_META;
    var pagos = apr + Number(t.reembolsadas || 0) + Number(t.chargebacks || 0) + Number(t.devolvidas || 0);
    var leads = Number(d.leads || 0);

    // Vendas por pagamento
    var rosca = bloco('Vendas por Pagamento', 'Vendas aprovadas por forma de pagamento.', roscaPagamento(d.pagamento || []), 'r3');
    // Funil
    var fl = funilFluxo(d.funil || {});
    desenhos.push(fl.desenhar);
    var funil = bloco('Funil de Conversão (Meta Ads)', 'Cliques vêm da Meta. Vis. Página e ICs vêm do script nas páginas (visitantes únicos). Vendas Inic. = pedidos gerados no checkout; Vendas Apr. = pagos.', fl, 'c2');
    if (fl.incompleto) funil.appendChild(el('p', { class: 'nota', text: 'Há mais vendas que visitas: as visitas só contam desde que o script foi colocado nas páginas. Até lá, as porcentagens usam a maior etapa como 100%.' }));
    // Países
    var pb = paisesBloco(d.paises || []);
    desenhos.push(pb.desenhar);
    var togPais = el('div', { class: 'tog' }, ['ranking', 'mapa'].map(function (m) {
      var b = el('button', { class: modoPais === m ? 'ativo' : '', text: m === 'ranking' ? 'Ranking' : 'Mapa' });
      b.addEventListener('click', function () { modoPais = m; togPais.querySelectorAll('button').forEach(function (x) { x.classList.toggle('ativo', x === b); }); pb.desenhar(); });
      return b;
    }));
    var paises = bloco('Vendas por País', 'País do comprador informado pelo checkout (ou da visita).', pb, 'c2', togPais);

    // Taxa de aprovação por pagamento
    var ap = el('div', { class: 'dlista' });
    ['Cartão', 'Pix', 'Boleto'].forEach(function (k) {
      var l = (d.pagamento || []).filter(function (x) { return x.pagamento === k; })[0];
      var f = l && l.tentativas ? l.pagos / l.tentativas : null;
      ap.appendChild(el('div', { class: 'dl' }, [el('span', { class: 'dl-nome', text: k }), el('span', { class: 'dl-v' }), anel(f || 0), el('span', { class: 'dl-p', text: f == null ? NA : pct(f) })]));
    });

    // Semana
    var semBox = el('div', { class: 'grafico-barras' });
    var porDia = [1, 2, 3, 4, 5, 6, 0].map(function (dd) { var l = (d.semana || []).filter(function (x) { return x.chave === dd; })[0]; return l ? l.n : 0; });
    var totSem = porDia.reduce(function (a, b) { return a + b; }, 0);
    desenhos.push(function () { barras(semBox, porDia, ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sab', 'Dom'], function (v) { return v && totSem ? pct(v / totSem) : ''; }, { altura: 200 }); });

    // Horas
    var HORAS = []; for (var h = 0; h < 24; h++) HORAS.push((h < 10 ? '0' : '') + h + ':00');
    var porHora = HORAS.map(function (_, i) { return (d.horas || []).filter(function (x) { return x.chave === i; })[0] || { n: 0, bruto: 0, liquido: 0 }; });
    var totHora = porHora.reduce(function (a, l) { return a + l.n; }, 0);
    var horaBox = el('div', { class: 'grafico-barras' });
    desenhos.push(function () { barras(horaBox, porHora.map(function (l) { return l.n; }), HORAS, function (v) { return v && totHora ? pct(v / totHora) : ''; }); });

    var lucroBox = el('div', { class: 'grafico-barras' });
    var desenharLucroHora = function () {
      var gh = temG && d.gasto_horas ? d.gasto_horas : null;
      barras(lucroBox, porHora.map(function (l, i) { return Number(l[modoHora] || 0) - (gh ? Number(gh[i] || 0) : 0); }), HORAS, function (v) { return v ? brl(v) : ''; });
    };
    desenhos.push(desenharLucroHora);
    var lucroHora = bloco('Lucro por Horário', 'Resultado de cada hora do dia.' + (temG ? '' : ' Sem o gasto da Meta, mostra só o faturamento de cada hora.'),
      el('div', null, [legenda([['Lucro +', '#2F6BF0'], ['Prejuízo -', '#E0505E']]), lucroBox]), 'c4',
      seletorModo(modoHora, function (v) { modoHora = v; desenharLucroHora(); }));

    var acumBox = el('div', { class: 'grafico-linhas' });
    var desenharAcum = function () {
      var hojeP = periodo(), ehHoje = hojeP[0] === hojeP[1] && hojeP[0] === hojeSP(0);
      var agoraH = Number(new Date().toLocaleString('en-US', { timeZone: 'America/Sao_Paulo', hour: '2-digit', hour12: false })) % 24;
      var acF = 0, fat = porHora.map(function (l, i) { acF += Number(l[modoAcum] || 0); return ehHoje && i > agoraH ? null : acF; });
      var series = [{ nome: 'Faturamento', cor: '#3478F6', v: fat }];
      if (temG && d.gasto_horas) {
        var acG = 0, inv = d.gasto_horas.map(function (g, i) { acG += Number(g || 0); return ehHoje && i > agoraH ? null : acG; });
        series.unshift({ nome: 'Investimento', cor: '#F0A23B', v: inv });
        series.push({ nome: 'Lucro', cor: '#E0505E', sinal: true, v: fat.map(function (v, i) { return v == null ? null : v - inv[i]; }) });
      }
      linhasAcum(acumBox, series, HORAS);
    };
    desenhos.push(desenharAcum);
    var acum = bloco('Faturamento x Investimento x Lucro por Hora (acumulado).', 'Soma ao longo do dia.' + (temG ? '' : ' Investimento e lucro aparecem quando a Meta for conectada.'),
      el('div', null, [legenda([['Investimento', '#F0A23B', temG ? '' : DICA_META], ['Faturamento', '#3478F6'], ['Lucro', '#E0505E', temG ? '' : DICA_META]]), acumBox]), 'c4',
      seletorModo(modoAcum, function (v) { modoAcum = v; desenharAcum(); }));

    var semanaBloco = bloco('Vendas por Dia da Semana', 'Vendas aprovadas em cada dia da semana (horário de Brasília).', semBox, 'c2 r2');

    G.append(
      dcard({ nome: 'Faturamento Bruto', valor: brl(bruto), dica: 'Soma das vendas aprovadas, pelo preço pago.' }),
      dcard({ nome: 'Gastos com anúncios', valor: brlNA(gasto), dica: 'Gasto na Meta no período.' + dm }),
      dcard({ nome: 'ROAS', valor: temG && gasto ? num2(bruto / gasto) : NA, neg: res < 0, pos: res > 0, dica: 'Faturamento bruto ÷ gasto com anúncios.' + dm }),
      dcard({ nome: 'Lucro', valor: brlNA(lucro), neg: res < 0, pos: res > 0, dica: 'Faturamento líquido − gasto com anúncios − impostos − custos − despesas.' + dm }),
      dcard({ nome: 'Faturamento Líquido', valor: brl(liq), dica: 'O que entra depois das taxas do checkout.' }),
      dcard({ nome: 'Vendas Pendentes', valor: brl(Number(t.pendentes_valor || 0)), dica: inteiro(t.pendentes) + ' pedidos gerados e ainda não pagos (Pix ou boleto).', ir: function () { irPara('pedidos'); } }),
      dcard({ nome: 'ROI', valor: temG && gasto ? num2(liq / gasto) : NA, neg: res < 0, pos: res > 0, dica: 'Faturamento líquido ÷ gasto com anúncios.' + dm }),
      dcard({ nome: 'Taxa de Churn', sub: '∞', valor: NA, dica: 'Só para produtos de assinatura.' }),
      rosca,
      dcard({ nome: 'Vendas Reembolsadas', valor: brl(Number(t.reembolsadas_valor || 0)), dica: inteiro(t.reembolsadas) + ' pedidos reembolsados.' }),
      dcard({ nome: 'Margem', valor: lucro != null && liq ? pct(lucro / liq) : NA, neg: res < 0, pos: res > 0, dica: 'Lucro ÷ faturamento líquido.' + dm }),
      dcard({ nome: 'ARPU', valor: apr ? brl(bruto / apr) : NA, dica: 'Faturamento médio por venda aprovada.' }),
      dcard({ nome: 'Vendas devolvidas', valor: brl(Number(t.devolvidas_valor || 0)), dica: 'Pedidos devolvidos (produto físico).' }),
      dcard({ nome: 'Reembolso', valor: pagos ? pct(Number(t.reembolsadas || 0) / pagos) : '0,0%', dica: 'Reembolsos ÷ vendas pagas.' }),
      dcard({ nome: 'Custos de Produto', valor: brl(cu.custoProduto || 0), dica: 'Custo de cada produto vendido (configurar em Taxas).' }),
      dcard({ nome: 'Imposto sobre vendas', valor: brl(cu.impostoVendas || 0), dica: 'Imposto sobre o faturamento (configurar em Taxas).' }),
      dcard({ nome: 'Chargeback', valor: pagos ? pct(Number(t.chargebacks || 0) / pagos) : '0,0%', dica: 'Chargebacks ÷ vendas pagas.' }),
      dcard({ nome: 'Vendas chargeback', valor: brl(Number(t.chargeback_valor || 0)), dica: inteiro(t.chargebacks) + ' pedidos com chargeback.' }),
      funil, paises,
      bloco('Vendas por Produto', 'Quantidade de vendas aprovadas de cada produto.', listaPct(d.produtos || [], function (l) { return l.n; }, inteiro), 'r2'),
      dcard({ nome: 'CPA', valor: temG && apr ? brl(gasto / apr) : NA, dica: 'Gasto com anúncios ÷ vendas aprovadas.' + dm }),
      dcard({ nome: 'Conversas', valor: '0', dica: 'Conversas iniciadas no WhatsApp pelos anúncios.' }),
      dcard({ nome: 'Taxas', valor: brl(taxas + (cu.taxas || 0)), dica: 'Taxas dos checkouts (bruto − líquido) + taxas adicionais lançadas em Taxas.' }),
      bloco('Vendas por Fonte', 'utm_source das vendas aprovadas.', listaPct(d.fontes || [], function (l) { return l.n; }, inteiro), 'c2'),
      bloco('Taxa de Aprovação', 'Pedidos pagos ÷ pedidos gerados, por forma de pagamento.', ap),
      bloco('Vendas por Produto', 'Faturamento bruto de cada produto.', listaPct((d.produtos || []).slice().sort(function (a, b) { return b.valor - a.valor; }), function (l) { return Number(l.valor || 0); }, brl), 'r2'),
      semanaBloco,
      dcard({ nome: 'Custo por Conversa', valor: NA, dica: 'Gasto ÷ conversas no WhatsApp.' + dm }),
      dcard({ nome: 'Leads', valor: d.leads == null ? NA : inteiro(leads), dica: 'Visitantes que enviaram um formulário nas páginas (evento Lead do script).' }),
      bloco('Vendas por Posicionamento', 'utm_term das vendas aprovadas (posicionamento do anúncio).', listaPct(d.posicionamentos || [], function (l) { return l.n; }, inteiro), 'r2'),
      dcard({ nome: 'Imposto total', valor: brl((cu.impostoVendas || 0) + (cu.impostoMeta || 0)), dica: 'Imposto sobre vendas + imposto da Meta.' }),
      dcard({ nome: 'Custo por Lead', valor: temG && leads ? brl(gasto / leads) : NA, dica: 'Gasto ÷ leads.' + dm }),
      dcard({ nome: 'Despesas adicionais', valor: brl(cu.despesas || 0), dica: 'Despesas lançadas em Despesas.' }),
      dcard({ nome: 'MRR', sub: '∞', valor: brl(0), dica: 'Receita mensal recorrente (assinaturas).' }),
      dcard({ nome: 'ARPU (Recorrência)', sub: '∞', valor: brl(0), dica: 'Receita média por assinante.' }),
      dcard({ nome: 'Imposto Meta Ads', valor: temG ? brl(cu.impostoMeta || 0) : NA, dica: 'Imposto sobre o gasto na Meta (percentual em Taxas).' + dm }),
      bloco('Vendas por Horário', 'Vendas aprovadas em cada hora do dia (horário de Brasília).', horaBox, 'c4'),
      lucroHora,
      acum,
      dcard({ nome: 'Take Rate de Plano', sub: '∞', valor: '0,0%', dica: 'Parcela de compradores que viram assinantes.' }),
      dcard({ nome: 'ARR', sub: '∞', valor: brl(0), dica: 'Receita anual recorrente (MRR × 12).' }),
      dcard({ nome: 'Assinantes Ativos', sub: '∞', valor: '0', dica: 'Assinaturas ativas.' })
    );

    // ---- Jornada e páginas ----
    var j = d.jornada || {}, f = d.funil || {};
    G.appendChild(el('h3', { class: 'dsec c4', text: 'Jornada e páginas' }));
    var pgs = el('div', { class: 'dlista' });
    if (!(d.paginas || []).length) pgs.appendChild(el('p', { class: 'vazio', text: 'Sem visitas registradas pelo script nesse período.' }));
    (d.paginas || []).forEach(function (p) {
      pgs.appendChild(el('div', { class: 'dl dl-pg' }, [
        el('span', { class: 'dl-nome', text: caminhoCurto(p.pagina), title: p.pagina }),
        el('span', { class: 'dl-v', text: inteiro(p.visitantes) + ' vis.' }),
        el('span', { class: 'dl-v', text: inteiro(p.vendas) + ' vendas' }),
        el('span', { class: 'dl-p', text: p.visitantes ? pct(p.vendas / p.visitantes, 2) : NA }),
      ]));
    });
    var abs = el('div', { class: 'dlista' });
    if (!(d.testes || []).length) abs.appendChild(el('p', { class: 'vazio', text: 'Nenhum teste rodando. Crie em Páginas > Testes A/B.' }));
    (d.testes || []).forEach(function (tt) {
      var lider = tt.variantes.slice().sort(function (a, b) { return b.chance - a.chance; })[0];
      abs.appendChild(el('div', { class: 'dl' }, [
        el('span', { class: 'dl-nome', text: tt.nome, title: tt.nome }),
        el('span', { class: 'dl-v', text: inteiro(tt.visitantes) + ' vis.' }),
        el('span', { class: 'dl-p', style: 'white-space:nowrap', text: lider ? 'Versão ' + lider.v + ' · ' + pct(lider.chance, 0) : NA, title: 'Versão na frente e a chance de ela ser a que mais fatura por visitante' }),
      ]));
    });
    var irPg = function () { irPara('paginas'); };
    G.append(
      dcard({ nome: 'Conversão da página', valor: f.visitantes ? pct(Math.min(j.com_jornada || 0, f.visitantes) / f.visitantes, 2) : NA, dica: inteiro(f.visitantes) + ' visitantes nas páginas com o script; vendas aprovadas desses visitantes ÷ visitantes.', ir: irPg }),
      dcard({ nome: 'Viram 2+ anúncios antes', valor: j.com_jornada ? pct(j.multitoque / j.com_jornada) : NA, dica: 'Das vendas com visitante identificado, quantas clicaram em mais de um anúncio antes de comprar. Veja a jornada clicando no pedido em Pedidos.', ir: function () { irPara('pedidos'); } }),
      dcard({ nome: 'Clique até a compra', valor: duracaoLonga(j.tempo_mediano), dica: 'Tempo mediano entre o primeiro clique no anúncio e a compra.' }),
      dcard({ nome: 'Vendas sem rastreio', valor: inteiro(t.sem_rastreio), alerta: Number(t.sem_rastreio) > 0, dica: 'Vendas aprovadas sem UTM e sem visitante: vieram de link sem o script, da bio ou recuperadas fora do funil.', ir: function () { irPara('pedidos'); } }),
      bloco('Páginas que mais vendem', 'Visitantes de cada página e vendas de quem passou por ela. Clique para ver o mapa de calor.', pgs, 'c2 clicavel'),
      bloco('Testes A/B rodando', 'Versão na frente e a chance de ser a que mais fatura por visitante.', abs, 'c2 clicavel')
    );
    G.lastChild.addEventListener('click', irPg);
    G.lastChild.previousSibling.addEventListener('click', irPg);
    requestAnimationFrame(function () { desenhos.forEach(function (fn) { try { fn(); } catch (e) { console.error(e); } }); });
  }

  function preencherOpcoes(sel, lista, rotulo) {
    var s = $(sel), atual = s.value;
    var ops = [el('option', { value: '', text: 'Qualquer' })];
    var vistos = {};
    (lista || []).forEach(function (v) { vistos[v] = 1; ops.push(el('option', { value: v, text: rotulo ? rotulo(v) : (v === '(sem)' ? 'Sem UTM' : v) })); });
    if (atual && !vistos[atual]) ops.push(el('option', { value: atual, text: atual }));
    s.replaceChildren.apply(s, ops);
    s.value = atual;
  }
  var NOMES_PLAT = { wiapy: 'Wiapy', hotmart: 'Hotmart', stripe: 'Stripe', kashpay: 'KashPay', lojou: 'lojou', shopify: 'Shopify', generico: 'Genérico' };
  function marcarAtualizado() {
    if (!resumoEm) return;
    var m = Math.floor((Date.now() - resumoEm) / 60000);
    $('#atualizado').textContent = m < 1 ? 'Atualizado agora' : 'Atualizado há ' + m + (m === 1 ? ' minuto' : ' minutos');
  }
  setInterval(marcarAtualizado, 30000);

  async function carregarDashboard() {
    var alvo = dashAtual, dono = dashDe(alvo);
    $('#dash-titulo').textContent = dono ? dono.nome : 'Consolidado';
    $('#dash-titulo-cor').hidden = !dono; if (dono) $('#dash-titulo-cor').style.background = dono.cor;
    $('#dash-config').hidden = !dono;
    $('#consolidado').hidden = !!dono;
    var cons = dono ? null : carregarConsolidado().catch(function (e) { if (e.message !== 'login') $('#consolidado').replaceChildren(el('p', { class: 'erro', text: 'Não deu para somar os dashboards: ' + e.message })); });
    var qs = qsPeriodo();
    ['fonte', 'plataforma', 'produto'].forEach(function (k) { var v = $('#d-' + k).value; if (v) qs += '&' + k + '=' + encodeURIComponent(v); });
    var d = await api('/resumo?' + qs);
    if (alvo !== dashAtual) return; // trocou de dashboard enquanto carregava
    avisosDash(d, dono);
    resumo = d; resumoEm = Date.now(); marcarAtualizado();
    preencherOpcoes('#d-fonte', d.opcoes.fontes);
    preencherOpcoes('#d-plataforma', d.opcoes.plataformas, function (v) { return NOMES_PLAT[v] || v; });
    preencherOpcoes('#d-produto', d.opcoes.produtos);
    desenharResumo(d);
    await cons;
  }
  ['#d-fonte', '#d-plataforma', '#d-produto'].forEach(function (id) { $(id).addEventListener('change', recarregar); });
  $('#atualizar').addEventListener('click', function () { recarregar(); });
  var tResize;
  window.addEventListener('resize', function () {
    clearTimeout(tResize);
    tResize = setTimeout(function () { if (abaAtual !== 'dashboard') return; if (desenharCons && !dashAtual) desenharCons(); desenhos.forEach(function (fn) { try { fn(); } catch (e) {} }); }, 150);
  });
  function exportarPeriodo() { location.href = '/api/pedidos.csv?' + qsPeriodo() + '&status=todos&q='; }
  $('#exportar-rel').addEventListener('click', exportarPeriodo);

  // ---------- conversões (pedidos) ----------
  var STATUS = { aprovado: 'Aprovado', pendente: 'Pendente', recusado: 'Recusado', reembolsado: 'Reembolsado', chargeback: 'Chargeback', abandonado: 'Abandonado', outro: 'Outro' };
  function qsPedidos() {
    return qsPeriodo() + '&status=' + statusPedidos + '&q=' + encodeURIComponent($('#f-q').value.trim());
  }
  async function carregarPedidos() {
    var d = await api('/pedidos?' + qsPedidos() + '&limit=500');
    var t = d.totais || {};
    var ticket = t.aprovados ? t.faturamento / t.aprovados : null;
    var kp = $('#kpis-pedidos'); kp.replaceChildren();
    [['Faturamento aprovado', brl(t.faturamento || 0)], ['Lucro', brl(t.liquido || 0)], ['Vendas aprovadas', inteiro(t.aprovados)],
      ['Ticket médio', brl(ticket)], ['Pendentes', inteiro(t.pendentes)], ['Reembolsos e chargeback', inteiro(t.reembolsos)],
      ['Aprovadas sem rastreio', inteiro(t.sem_rastreio)],
      ['Viram 2+ anúncios antes', t.com_jornada ? pct(t.multitoque / t.com_jornada) : '-']].forEach(function (k, i) {
      kp.appendChild(el('div', { class: 'kpi' + (i === 6 && t.sem_rastreio > 0 ? ' alerta' : '') }, [el('div', { class: 'kpi-nome', text: k[0] }), el('div', { class: 'kpi-valor', text: k[1] })]));
    });
    $('#pedidos-vazio').hidden = d.pedidos.length > 0;
    $('#t-pedidos').hidden = !d.pedidos.length;
    if (!d.pedidos.length) return;
    tabela($('#t-pedidos'), [
      { t: 'Data', f: function (p) { return dataHora(p.criado); } },
      { t: 'Status', f: function (p) { return el('span', { class: 'pilula ' + p.status, text: STATUS[p.status] || p.status }); } },
      { t: 'Produto', k: 'produto' },
      { t: 'Valor', num: true, f: function (p) { return brl(p.valor, p.moeda); } },
      { t: 'Lucro', num: true, f: function (p) { return p.valor_liquido == null ? '-' : brl(p.valor_liquido, p.moeda); } },
      { t: 'Pagamento', k: 'pagamento' },
      { t: 'E-mail', k: 'email' },
      { t: 'Campanha', f: function (p) { return p.utm_campaign ? nomeUtm(p.utm_campaign).nome : null; } },
      { t: 'Conjunto', f: function (p) { return p.utm_medium ? nomeUtm(p.utm_medium).nome : null; } },
      { t: 'Anúncio', f: function (p) { return p.utm_content ? nomeUtm(p.utm_content).nome : null; } },
      { t: 'utm_source', k: 'utm_source' }, { t: 'utm_term', k: 'utm_term' }, { t: 'src', k: 'src' },
      { t: 'Checkout', k: 'plataforma' },
    ], d.pedidos, null, abrirJornada);
  }
  $('#f-status').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    statusPedidos = b.dataset.st;
    $$('#f-status button').forEach(function (x) { x.classList.toggle('ativo', x === b); });
    carregarPedidos();
  });
  var tBusca;
  $('#f-q').addEventListener('input', function () { clearTimeout(tBusca); tBusca = setTimeout(carregarPedidos, 350); });
  $('#exportar').addEventListener('click', function () { location.href = '/api/pedidos.csv?' + qsPedidos(); });
  $('#form-busca').addEventListener('submit', function (e) {
    e.preventDefault();
    $('#f-q').value = $('#busca').value;
    irPara('pedidos');
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) { e.preventDefault(); $('#busca').focus(); }
  });

  // ---------- relatórios: dia da semana x hora ----------
  async function desenharHorarios() {
    var d = await api('/horarios?' + qsPeriodo());
    var m = {}, max = 0, porHora = [], porDia = [];
    d.linhas.forEach(function (l) {
      m[l.dia + ':' + l.hora] = l; max = Math.max(max, l.vendas);
      porHora[l.hora] = (porHora[l.hora] || 0) + l.vendas; porDia[l.dia] = (porDia[l.dia] || 0) + l.vendas;
    });
    var box = $('#horarios'); box.replaceChildren();
    box.appendChild(el('span'));
    for (var h = 0; h < 24; h++) box.appendChild(el('span', { class: 'h-rot', text: h % 3 === 0 ? h + 'h' : '' }));
    var NOMES = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
    [1, 2, 3, 4, 5, 6, 0].forEach(function (dia) {
      box.appendChild(el('span', { class: 'h-dia', text: NOMES[dia] }));
      for (var h = 0; h < 24; h++) {
        var c = m[dia + ':' + h];
        var n = c ? c.vendas : 0;
        var a = max ? n / max : 0;
        box.appendChild(el('span', { class: 'h-cel', style: 'background:rgba(52,120,246,' + (n ? 0.12 + a * 0.88 : 0.04).toFixed(2) + ')',
          title: NOMES[dia] + ' ' + h + 'h: ' + n + ' vendas' + (c ? ' · ' + brl(c.faturamento) : '') }));
      }
    });
    var melhorH = porHora.reduce(function (b, v, i) { return v > (porHora[b] || 0) ? i : b; }, 0);
    var melhorD = porDia.reduce(function (b, v, i) { return v > (porDia[b] || 0) ? i : b; }, 0);
    $('#horarios-resumo').textContent = max ? 'Melhor horário: ' + melhorH + 'h · Melhor dia: ' + NOMES[melhorD].toLowerCase() : 'Sem vendas no período.';
  }

  // ---------- jornada do cliente ----------
  function abrirModal(conteudo) {
    $('#modal-corpo').replaceChildren(conteudo);
    $('#modal').hidden = false;
    $('#modal-fechar').focus();
  }
  function fecharModal() { $('#modal').hidden = true; }
  $('#modal-fechar').addEventListener('click', fecharModal);
  $('#modal').addEventListener('click', function (e) { if (e.target === this) fecharModal(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') fecharModal(); });
  function caminhoCurto(u) { try { var x = new URL(u); return x.hostname.replace(/^www\./, '') + (x.pathname === '/' ? '' : x.pathname); } catch (e) { return u || ''; } }
  function duracao(s) { s = Number(s || 0); return s < 60 ? s + ' s' : Math.floor(s / 60) + ' min ' + (s % 60) + ' s'; }

  async function abrirJornada(p) {
    var caixa = el('div', null, [el('p', { class: 'nota', text: 'Carregando a jornada...' })]);
    abrirModal(caixa);
    var d;
    try { d = await api('/jornada?pedido=' + encodeURIComponent(p.id)); } catch (e) { caixa.replaceChildren(el('p', { class: 'erro', text: e.message })); return; }
    var ped = d.pedido;
    var topo = el('div', { class: 'jornada-topo' }, [
      el('h2', { text: 'Jornada até a compra' }),
      el('p', { class: 'sub', text: (ped.produto || 'Pedido') + ' · ' + brl(ped.valor, ped.moeda) + (ped.pagamento ? ' · ' + ped.pagamento : '') }),
    ]);
    if (d.semVisitante) {
      caixa.replaceChildren(topo, el('p', { class: 'vazio', text: 'Esta venda chegou sem o id do visitante: a página ainda não tinha o script novo ou o checkout não devolveu o id. As próximas vendas da Wiapy já vêm com ele.' }));
      return;
    }
    var itens = [];
    d.toques.forEach(function (t) {
      var camp = nomeUtm(t.utm_campaign).nome, anuncio = t.utm_content ? nomeUtm(t.utm_content).nome : null;
      itens.push({ q: t.quando, ic: 'megafone', cor: '#3478F6', titulo: t.utm_source ? 'Clicou num anúncio (' + t.utm_source + ')' : 'Chegou por um link com UTM',
        texto: 'Campanha ' + camp + (anuncio ? ' · anúncio ' + anuncio : '') + (t.utm_term ? ' · ' + t.utm_term : '') });
    });
    d.vistas.forEach(function (v) {
      itens.push({ q: v.quando, ic: 'olho', cor: '#36C5E8', titulo: 'Viu ' + caminhoCurto(v.pagina),
        texto: 'Rolou ' + (v.rolagem || 0) + '% · ' + duracao(v.tempo) + (v.movel ? ' · celular' : ' · computador') + (v.ab ? ' · teste A/B versão ' + v.ab.split(':')[1] : '') });
    });
    d.eventos.forEach(function (e) {
      itens.push({ q: e.quando, ic: e.nome === 'Lead' ? 'alvo' : 'carrinho', cor: '#F0B84B', titulo: e.nome === 'Lead' ? 'Enviou um formulário' : 'Foi para o checkout',
        texto: e.destino ? caminhoCurto(e.destino) : caminhoCurto(e.pagina) });
    });
    itens.sort(function (a, b) { return a.q - b.q; });
    itens.push({ q: ped.criado, ic: 'check', cor: '#28C997', titulo: (STATUS[ped.status] || ped.status) + ' · ' + brl(ped.valor, ped.moeda), texto: ped.produto || '' });
    var lista = el('ol', { class: 'linha-tempo' });
    itens.forEach(function (it) {
      lista.appendChild(el('li', null, [
        el('span', { class: 'lt-ic', style: 'color:' + it.cor + ';background:' + it.cor + '22' }, [ic(it.ic)]),
        el('div', null, [el('b', { text: it.titulo }), el('small', { text: it.texto }), el('time', { text: dataHora(it.q) })]),
      ]));
    });
    var resumo = d.toques.length > 1 ? 'Viu ' + d.toques.length + ' anúncios antes de comprar.' : d.toques.length === 1 ? 'Comprou depois de um anúncio.' : 'Nenhum clique de anúncio registrado.';
    if (d.toques.length) resumo += ' Do primeiro clique à compra: ' + haQuantoEntre(d.toques[0].quando, ped.criado) + '.';
    caixa.replaceChildren(topo, el('p', { class: 'jornada-resumo', text: resumo }), lista);
  }
  function haQuantoEntre(a, b) {
    var m = Math.round((b - a) / 60000);
    if (m < 60) return m + ' min';
    var h = Math.round(m / 60);
    return h < 48 ? h + ' h' : Math.round(h / 24) + ' dias';
  }

  // ---------- páginas: mapa de calor e testes A/B ----------
  var subPagina = 'mapa', mapaAtual = null, aparelho = '1';
  $('#seg-paginas').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    subPagina = b.dataset.p;
    $$('#seg-paginas button').forEach(function (x) { x.classList.toggle('ativo', x === b); });
    carregarPaginas();
  });
  $('#seg-aparelho').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    aparelho = b.dataset.m;
    $$('#seg-aparelho button').forEach(function (x) { x.classList.toggle('ativo', x === b); });
    if (mapaAtual) abrirMapa(mapaAtual);
  });
  function escolherAparelho(m) {
    aparelho = m;
    $$('#seg-aparelho button').forEach(function (x) { x.classList.toggle('ativo', x.dataset.m === m); });
  }
  async function carregarPaginas() {
    $('#pg-mapa').hidden = subPagina !== 'mapa';
    $('#pg-ab').hidden = subPagina !== 'ab';
    if (subPagina === 'ab') return carregarAB();
    var d = await api('/paginas?' + qsPeriodo());
    tabela($('#t-paginas'), [
      { t: 'Página', f: function (l) { return caminhoCurto(l.pagina); } },
      { t: 'Visitantes', num: true, f: function (l) { return inteiro(l.visitantes); } },
      { t: 'No celular', num: true, f: function (l) { return l.vistas ? pct(l.movel / l.vistas, 0) : '-'; } },
      { t: 'Rolagem média', num: true, f: function (l) { return (l.rolagem || 0) + '%'; } },
      { t: 'Tempo médio', num: true, f: function (l) { return duracao(l.tempo); } },
      { t: 'Foram ao checkout', num: true, f: function (l) { return inteiro(l.ics) + (l.visitantes ? ' (' + pct(l.ics / l.visitantes) + ')' : ''); } },
      { t: 'Vendas', num: true, f: function (l) { return inteiro(l.vendas); } },
      { t: 'Conversão', num: true, f: function (l) { return l.visitantes ? pct(l.vendas / l.visitantes, 2) : '-'; } },
    ], d.paginas, null, function (l) {
      // abre no aparelho de onde veio a maioria
      escolherAparelho(l.vistas && l.movel / l.vistas >= 0.5 ? '1' : '0');
      abrirMapa(l.pagina);
    });
    if (mapaAtual && d.paginas.some(function (l) { return l.pagina === mapaAtual; })) abrirMapa(mapaAtual);
  }
  async function abrirMapa(pagina) {
    mapaAtual = pagina;
    var box = $('#mapa-detalhe'); box.hidden = false;
    $('#mapa-titulo').textContent = caminhoCurto(pagina);
    var d = await api('/paginas/mapa?' + qsPeriodo() + '&movel=' + aparelho + '&url=' + encodeURIComponent(pagina));
    $('#mapa-resumo').textContent = inteiro(d.visitantes) + ' visitantes · ' + inteiro(d.compradores) + ' compraram · tempo médio ' + duracao(d.tempo);
    // dobras
    var db = $('#dobras'); db.replaceChildren();
    var total = d.visitantes || 0;
    if (!total) db.appendChild(el('p', { class: 'vazio', text: 'Sem visitas ' + (aparelho === '1' ? 'de celular' : 'de computador') + ' nesta página no período.' }));
    var anterior = total;
    (total ? d.dobras : []).forEach(function (x) {
      var alcance = total ? x.visitantes / total : 0;
      var queda = anterior ? (anterior - x.visitantes) / anterior : 0;
      anterior = x.visitantes;
      db.appendChild(el('div', { class: 'dobra' + (queda >= 0.25 && total >= 20 ? ' queda' : ''), title: queda >= 0.25 ? 'Aqui sai muita gente: ' + pct(queda, 0) + ' de quem chegou na dobra anterior.' : '' }, [
        el('span', { class: 'dobra-rot', text: 'até ' + x.ate + '%' }),
        el('div', { class: 'dobra-trilho' }, [el('div', { class: 'dobra-barra', style: 'width:' + (alcance * 100).toFixed(1) + '%' })]),
        el('span', { class: 'dobra-num', text: pct(alcance, 0) }),
        el('span', { class: 'dobra-venda', text: x.compraram ? x.compraram + ' compr. (' + pct(x.compraram / Math.max(1, x.visitantes), 1) + ')' : '-' }),
      ]));
    });
    var mc = $('#mais-clicados'); mc.replaceChildren();
    if (!d.mais_clicados.length) mc.appendChild(el('p', { class: 'nota', text: 'Nenhum clique registrado.' }));
    d.mais_clicados.forEach(function (c) { mc.appendChild(el('div', null, [el('span', { text: c[0] }), el('b', { text: inteiro(c[1]) })])); });
    // prévia com os cliques por cima
    var pv = $('#previa-box'); pv.replaceChildren();
    var larguraDisp = aparelho === '1' ? 390 : Math.max(1200, Math.min(d.largura || 1366, 1600));
    var altura = Math.min(d.altura_doc || 3000, 20000);
    $('#previa-link').href = pagina;
    var W = Math.max(200, (pv.clientWidth || 360) - 14);
    var esc = Math.min(1, W / larguraDisp);
    var palco = el('div', { class: 'previa', style: 'width:' + (larguraDisp * esc) + 'px;height:' + (altura * esc) + 'px' });
    var quadro = el('iframe', { src: pagina, sandbox: '', loading: 'lazy', title: 'Prévia da página (sem scripts)', tabindex: '-1',
      style: 'width:' + larguraDisp + 'px;height:' + altura + 'px;transform:scale(' + esc + ')' });
    var camada = el('div', { class: 'previa-camada' });
    d.cliques.forEach(function (c) { camada.appendChild(el('span', { class: 'ponto-clique', style: 'left:' + c[0] + '%;top:' + (c[1] * 100).toFixed(2) + '%', title: c[2] || '' })); });
    d.dobras.forEach(function (x) {
      if (x.ate === 100 || !total) return;
      camada.appendChild(el('div', { class: 'marca-dobra', style: 'top:' + x.ate + '%' }, [el('span', { text: pct(x.visitantes / total, 0) + ' chegam aqui' })]));
    });
    palco.append(quadro, camada);
    pv.append(palco);
  }

  async function carregarAB() {
    var d = await api('/ab');
    var box = $('#lista-ab'); box.replaceChildren();
    if (!d.testes.length) box.appendChild(el('p', { class: 'vazio', text: 'Nenhum teste ainda. Crie o primeiro abaixo.' }));
    d.testes.forEach(function (t) {
      var codigo = '<script src="' + d.base + '/ab/' + t.id + '.js"></script>';
      var melhor = t.variantes.reduce(function (b, v) { return v.chance > b.chance ? v : b; }, t.variantes[0]);
      var tab = el('table');
      tabela(tab, [
        { t: 'Versão', f: function (v) { return el('span', { class: 'pilula ' + (v === melhor && t.vendas ? 'aprovado' : 'outro'), text: v.v }); } },
        { t: 'Página', f: function (v) { return caminhoCurto(v.url); } },
        { t: 'Visitantes', num: true, f: function (v) { return inteiro(v.visitantes); } },
        { t: 'Checkout', num: true, f: function (v) { return inteiro(v.ics); } },
        { t: 'Vendas', num: true, f: function (v) { return inteiro(v.vendas); } },
        { t: 'Conversão', num: true, f: function (v) { return v.visitantes ? pct(v.conversao, 2) : '-'; } },
        { t: 'Faturamento', num: true, f: function (v) { return brl(v.faturamento); } },
        { t: 'R$ por visitante', num: true, f: function (v) { return v.visitantes ? brl(v.rpv) : '-'; } },
        { t: 'Chance de ser a melhor', num: true, f: function (v) { return t.visitantes ? pct(v.chance, 0) : '-'; } },
        { t: 'Recebe agora', num: true, f: function (v) { return pct(v.peso, 0); } },
      ], t.variantes);
      box.appendChild(el('div', { class: 'cartao ab' }, [
        el('div', { class: 'wh-topo' }, [
          el('strong', { text: t.nome }),
          el('span', { class: 'etiqueta' + (t.ativo ? ' ok' : ''), text: t.ativo ? 'rodando' : 'pausado' }),
          el('span', { class: 'etiqueta', text: t.automatico ? 'divisão automática' : 'divisão igual' }),
        ]),
        el('div', { class: 'tabela tabela-plana' }, [tab]),
        el('p', { class: 'nota', text: 'Cole no topo do <head> da versão A, antes de tudo. Todas as versões precisam do script de rastreamento normal.' }),
        el('pre', { text: codigo }),
        el('div', { class: 'wh-acoes' }, [
          botao('Copiar código', 'copiar', 'btn-sec', function (e) { copiar(codigo, e.currentTarget); }),
          botao(t.ativo ? 'Pausar' : 'Retomar', null, 'btn-sec', async function () { await api('/ab/' + t.id, { method: 'PATCH', body: { ativo: !t.ativo } }); carregarAB(); }),
          botao(t.automatico ? 'Dividir igual' : 'Dividir automático', null, 'btn-sec', async function () { await api('/ab/' + t.id, { method: 'PATCH', body: { automatico: !t.automatico } }); carregarAB(); }),
          botao('Excluir', null, 'btn-perigo', async function () {
            if (!window.confirm('Excluir o teste "' + t.nome + '"? As páginas voltam a abrir sem divisão.')) return;
            await api('/ab/' + t.id, { method: 'DELETE' }); carregarAB();
          }),
        ]),
      ]));
    });
  }
  $('#form-ab').addEventListener('submit', async function (e) {
    e.preventDefault();
    var f = e.target; $('#ab-erro').textContent = '';
    try {
      await api('/ab', { method: 'POST', body: { nome: f.nome.value, urls: [f.u0.value, f.u1.value, f.u2.value], automatico: f.automatico.checked } });
      f.reset(); f.automatico.checked = true; carregarAB();
    } catch (err) { $('#ab-erro').textContent = err.message; }
  });

  // ---------- integrações (webhooks) ----------
  var DICAS = {
    wiapy: 'opcional: o mesmo token que você puser na integração de Webhook da Wiapy',
    hotmart: 'o Hottok (Hotmart > Ferramentas > Webhook)',
    stripe: 'o "Signing secret" do endpoint (começa com whsec_)',
    kashpay: 'opcional: o token que a KashPay mandar junto',
    lojou: 'opcional: o token que a lojou mandar junto',
    generico: 'opcional: o token que o checkout mandar junto',
  };
  $('#form-wh').plataforma.addEventListener('change', function () { $('#dica-segredo').textContent = DICAS[this.value]; });
  $('#dica-segredo').textContent = DICAS.wiapy;
  $('#form-wh').addEventListener('submit', async function (e) {
    e.preventDefault();
    var f = e.target; $('#wh-erro').textContent = '';
    try {
      await api('/webhooks', { method: 'POST', body: { nome: f.nome.value, plataforma: f.plataforma.value, segredo: f.segredo.value, mapa: f.mapa.value.trim() } });
      f.reset(); $('#dica-segredo').textContent = DICAS.wiapy;
      carregarWebhooks();
    } catch (err) { $('#wh-erro').textContent = err.message; }
  });
  function copiar(texto, botao) {
    navigator.clipboard.writeText(texto).then(function () {
      var o = botao.lastChild.textContent; botao.lastChild.textContent = 'Copiado';
      setTimeout(function () { botao.lastChild.textContent = o; }, 1200);
    });
  }
  function botao(texto, icone, cls, onclick) {
    var b = el('button', { class: 'btn ' + (cls || 'btn-sec'), type: 'button', onclick: onclick });
    if (icone) b.appendChild(ic(icone));
    b.appendChild(document.createTextNode(texto));
    return b;
  }
  async function carregarWebhooks() {
    var d = await api('/webhooks');
    var box = $('#lista-wh'); box.replaceChildren();
    if (!d.webhooks.length) box.appendChild(el('p', { class: 'vazio', text: 'Nenhuma integração ainda. Crie uma abaixo para cada checkout.' }));
    d.webhooks.forEach(function (w) {
      var url = d.base + '/wh/' + w.id;
      var logBox = el('div', { class: 'log', hidden: '' });
      box.appendChild(el('div', { class: 'cartao wh' }, [
        el('div', { class: 'wh-topo' }, [
          el('strong', { text: w.nome }),
          el('span', { class: 'etiqueta', text: w.plataforma }),
          el('span', { class: 'etiqueta' + (w.ativo ? ' ok' : ''), text: w.ativo ? 'ativa' : 'pausada' }),
        ]),
        el('p', { class: 'nota', text: inteiro(w.recebidos) + ' eventos recebidos' + (w.ultimo ? ' · último ' + haQuanto(w.ultimo) : '') }),
        el('pre', { text: url }),
        el('div', { class: 'wh-acoes' }, [
          botao('Copiar URL', 'copiar', 'btn-sec', function (e) { copiar(url, e.currentTarget); }),
          botao('Ver o que chegou', null, 'btn-sec', function () { logBox.hidden = !logBox.hidden; if (!logBox.hidden) verLog(w.id, logBox); }),
          botao(w.ativo ? 'Pausar' : 'Ativar', null, 'btn-sec', async function () { await api('/webhooks/' + w.id, { method: 'PATCH', body: { ativo: !w.ativo } }); carregarWebhooks(); }),
          botao('Excluir', null, 'btn-perigo', async function () {
            if (!window.confirm('Excluir a integração "' + w.nome + '"? Os pedidos já recebidos continuam.')) return;
            await api('/webhooks/' + w.id, { method: 'DELETE' }); carregarWebhooks();
          }),
        ]),
        logBox,
      ]));
    });
  }
  async function verLog(id, box) {
    box.replaceChildren(el('p', { class: 'nota', text: 'Carregando...' }));
    var d = await api('/webhooks/' + id + '/log');
    box.replaceChildren();
    if (!d.log.length) { box.appendChild(el('p', { class: 'nota', text: 'Nada chegou ainda. Use o botão de teste do checkout.' })); return; }
    d.log.forEach(function (l) {
      var corpo = l.corpo;
      try { corpo = JSON.stringify(JSON.parse(l.corpo), null, 2); } catch (e) {}
      box.appendChild(el('details', null, [
        el('summary', { text: dataHora(l.recebido) + ' · ' + l.resultado + (l.pedido_id ? ' · ' + l.pedido_id : '') + (l.erro ? ' · ' + l.erro : '') }),
        el('pre', { text: corpo || '' }),
      ]));
    });
  }

  // ---------- configurações e UTMs ----------
  function montarInstalacao() {
    $('#cod-script').textContent = '<script src="' + BASE + '/u.js" async></script>';
    $('#cod-back').textContent = '<script src="' + BASE + '/u.js" data-back="https://sua-pagina-de-desconto.com" async></script>';
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('.copiar');
    if (b) copiar($('#' + b.getAttribute('data-de')).textContent, b);
    if (dashAtual && abaAtual === 'meta' && e.target.closest('#meta-desconectado .btn')) { abrirMetaDash(dashDe(dashAtual)); return; }
    var ir = e.target.closest('[data-ir]');
    if (ir) { if (ir.dataset.tab) abaInt = ir.dataset.tab; irPara(ir.getAttribute('data-ir')); }
  });
  function gerar() {
    var f = $('#form-gerador');
    var out = $('#link-gerado');
    if (!f.url.value || !f.utm_source.value) { out.textContent = 'Preencha a URL e a origem.'; return; }
    try {
      var u = new URL(f.url.value);
      ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'].forEach(function (k) {
        var v = f[k].value.trim().toLowerCase().replace(/\s+/g, '-');
        if (v) u.searchParams.set(k, v); else u.searchParams.delete(k);
      });
      out.textContent = u.toString();
    } catch (e) { out.textContent = 'URL inválida.'; }
  }
  $('#form-gerador').addEventListener('input', gerar);
  $('#form-gerador').addEventListener('submit', function (e) { e.preventDefault(); });

  // ---------- notificações (últimas vendas) ----------
  // Som de venda: toca quando o sino encontra uma venda aprovada nova com o painel aberto.
  var ultimaVendaVista = 0, somVenda = null;
  function somLigado() { try { return localStorage.getItem('tk_som') !== '0'; } catch (e) { return true; } }
  function tocarVenda(forcar) {
    if (window.TrackifyApp && forcar !== true) return; // no app Android o som vem da própria notificação
    try {
      if (!somVenda) somVenda = new Audio('venda.mp3?v=pix');
      somVenda.currentTime = 0;
      var p = somVenda.play(); if (p && p.catch) p.catch(function () {});
    } catch (e) {}
  }
  $('#som-painel').checked = somLigado();
  $('#som-painel').addEventListener('change', function () { try { localStorage.setItem('tk_som', this.checked ? '1' : '0'); } catch (e) {} });
  $('#som-ouvir').addEventListener('click', function () { tocarVenda(true); });
  async function carregarSino() {
    try {
      var d = await api('/pedidos?de=' + hojeSP(-29) + '&ate=' + hojeSP(0) + '&status=aprovado&q=&limit=6');
      var lista = $('#sino-lista'); lista.replaceChildren(el('h4', { text: 'Últimas vendas' }));
      if (!d.pedidos.length) lista.appendChild(el('p', { class: 'vazio', text: 'Nenhuma venda nos últimos 30 dias.' }));
      d.pedidos.forEach(function (p) {
        lista.appendChild(el('div', { class: 'notif' }, [
          el('span', { class: 'notif-ic' }, [ic('check')]),
          el('div', null, [el('b', { text: brl(p.valor, p.moeda) + (p.pagamento ? ' · ' + p.pagamento : '') }), el('small', { text: p.produto || p.plataforma })]),
          el('time', { text: haQuanto(p.criado) }),
        ]));
      });
      var maisNova = d.pedidos[0] ? d.pedidos[0].criado : 0;
      if (ultimaVendaVista && maisNova > ultimaVendaVista && somLigado()) tocarVenda();
      ultimaVendaVista = Math.max(ultimaVendaVista, maisNova) || Date.now();
      var visto = 0; try { visto = Number(localStorage.getItem('tk_sino') || 0); } catch (e) {}
      var novo = d.pedidos[0] && d.pedidos[0].criado > visto && Date.now() - d.pedidos[0].criado < 86400000;
      $('#sino-badge').hidden = !novo;
      $('#sino').dataset.ultimo = d.pedidos[0] ? d.pedidos[0].criado : 0;
    } catch (e) {}
  }
  $('#sino').addEventListener('click', function (e) {
    e.stopPropagation();
    var l = $('#sino-lista'); l.hidden = !l.hidden;
    if (!l.hidden) { $('#sino-badge').hidden = true; try { localStorage.setItem('tk_sino', this.dataset.ultimo || Date.now()); } catch (er) {} }
  });
  document.addEventListener('click', function (e) { if (!e.target.closest('.sino-box')) $('#sino-lista').hidden = true; });

  // =====================================================================
  // Telas: Meta, UTMs, Regras, Taxas, Despesas, Relatórios,
  // Eventos, Notificações e Integrações (Anúncios, Webhooks, UTMs, Pixel, Testes).
  // =====================================================================
  function vazio() { return document.createTextNode(''); }
  function enc(v) { return encodeURIComponent(v); }
  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function numBR(v) {
    v = String(v == null ? '' : v).trim().replace(/^R\$\s*/, '');
    if (!v) return 0;
    if (v.indexOf(',') >= 0) v = v.replace(/\./g, '').replace(',', '.');
    var n = Number(v); return isFinite(n) ? n : 0;
  }
  function fmtNum(n) { return n ? String(n).replace('.', ',') : ''; }
  function fBrl(v) { return v == null || !isFinite(v) ? '-' : brl(v); }
  function fX(v) { return v == null || !isFinite(v) ? '-' : num2(v); }
  function fPct(v) { return v == null || !isFinite(v) ? '-' : pct(v, 2); }
  function fInt(v) { return v == null ? '-' : inteiro(v); }
  function corValor(v, txt) { return el('span', { class: v < 0 ? 'neg' : v > 0 ? 'pos' : '', text: txt }); }
  // Cor pelo resultado da linha: lucro (se houver) ou, sem lucro calculado, ROAS acima ou abaixo de 1
  function corLucro(l, txt) {
    var v = l.lucro != null ? Number(l.lucro) : (l.roas != null ? l.roas - 1 : 0);
    return corValor(Math.abs(v) < 0.005 ? 0 : v, txt);
  }
  function nomeComId(nome, id) {
    var s = el('span', { class: 'nome-id', title: (nome || '') + (id ? ' · ' + id : '') }, [el('span', { text: nome || '(sem nome)' })]);
    if (id) s.appendChild(el('small', { text: id }));
    return s;
  }
  // preenche um select mantendo a escolha; itens: 'valor' ou ['valor', 'rótulo']
  function preencher(sel, itens, primeiro) {
    var s = $(sel), atual = s.value, ops = [el('option', { value: '', text: primeiro })], vistos = {};
    (itens || []).forEach(function (it) {
      var v = Array.isArray(it) ? it[0] : it, t = Array.isArray(it) ? it[1] : it;
      vistos[v] = 1; ops.push(el('option', { value: v, text: t }));
    });
    if (atual && !vistos[atual]) ops.push(el('option', { value: atual, text: atual }));
    s.replaceChildren.apply(s, ops); s.value = atual;
  }
  var produtosCache = {};
  async function produtos(forcar) {
    var k = ABAS_DASH.indexOf(abaAtual) >= 0 ? dashAtual : '';
    if (!produtosCache[k] || forcar) produtosCache[k] = (await api('/produtos' + (k ? '?dash=' + enc(k) : ''))).produtos || [];
    return produtosCache[k];
  }
  function baixarCsv(nome, cols, linhas) {
    var e = function (v) { v = v == null ? '' : String(v); return /[";\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
    var txt = [cols.map(function (c) { return e(c[0]); }).join(';')]
      .concat(linhas.map(function (l) { return cols.map(function (c) { return e(c[1](l)); }).join(';'); })).join('\n');
    var a = el('a', { href: URL.createObjectURL(new Blob(['﻿' + txt], { type: 'text/csv;charset=utf-8' })), download: nome });
    document.body.appendChild(a); a.click(); a.remove();
  }
  function nCsv(v) { return v == null || !isFinite(v) ? '' : String(Math.round(v * 100) / 100).replace('.', ','); }
  function salvo(id, txt) { var s = $(id); s.textContent = txt || 'Salvo'; setTimeout(function () { s.textContent = ''; }, 2500); }
  // métricas derivadas, iguais às da Meta (ROI = líquido ÷ gasto)
  function derivar(l) {
    var g = l.gasto;
    l.cpa = g != null && l.vendas ? g / l.vendas : null;
    l.roas = g ? (l.faturamento || 0) / g : null;
    l.roi = g ? (l.liquido || 0) / g : null;
    l.margem = l.lucro != null && l.liquido ? l.lucro / l.liquido : null;
    l.cpi = g != null && l.ic ? g / l.ic : null;
    l.cpc = g != null && l.cliques ? g / l.cliques : null;
    l.ctr = l.impressoes ? (l.cliques || 0) / l.impressoes : null;
    l.cpm = g != null && l.impressoes ? g / l.impressoes * 1000 : null;
    return l;
  }
  function somar(L, chaves) {
    var t = {};
    chaves.forEach(function (k) {
      var algum = false, s = 0;
      L.forEach(function (l) { if (l[k] != null) { algum = true; s += Number(l[k]) || 0; } });
      t[k] = algum ? s : null;
    });
    return t;
  }
  var COLS = {
    vendas: { t: 'Vendas', num: true, f: function (l) { return fInt(l.vendas); } },
    cpa: { t: 'CPA', num: true, f: function (l) { return fBrl(l.cpa); } },
    gasto: { t: 'Gastos', num: true, f: function (l) { return fBrl(l.gasto); } },
    faturamento: { t: 'Faturamento', num: true, f: function (l) { return fBrl(l.faturamento); } },
    // Lucro, ROAS, Margem e ROI ficam verdes no lucro e vermelhos no prejuízo
    lucro: { t: 'Lucro', num: true, f: function (l) { return l.lucro == null ? '-' : corLucro(l, brl(l.lucro)); } },
    roas: { t: 'ROAS', num: true, f: function (l) { return l.roas == null ? '-' : corLucro(l, fX(l.roas)); } },
    margem: { t: 'Margem', num: true, f: function (l) { return l.margem == null ? '-' : corLucro(l, pct(l.margem, 1)); } },
    roi: { t: 'ROI', num: true, f: function (l) { return l.roi == null ? '-' : corLucro(l, fX(l.roi)); } },
    ic: { t: 'IC', num: true, f: function (l) { return fInt(l.ic); } },
    cpi: { t: 'CPI', num: true, f: function (l) { return fBrl(l.cpi); } },
    cpc: { t: 'CPC', num: true, f: function (l) { return fBrl(l.cpc); } },
    ctr: { t: 'CTR', num: true, f: function (l) { return fPct(l.ctr); } },
    cpm: { t: 'CPM', num: true, f: function (l) { return fBrl(l.cpm); } },
    impressoes: { t: 'Impressões', num: true, f: function (l) { return fInt(l.impressoes); } },
    cliques: { t: 'Cliques', num: true, f: function (l) { return fInt(l.cliques); } },
  };
  function cols(lista) { return lista.map(function (k) { return COLS[k]; }); }
  function interruptor(ativo, titulo, aoMudar) {
    var b = el('button', { class: 'switch' + (ativo ? ' on' : ''), type: 'button', title: titulo, 'aria-pressed': String(!!ativo) }, [el('span')]);
    b.addEventListener('click', async function (e) {
      e.stopPropagation(); b.disabled = true;
      try { if ((await aoMudar(!ativo)) !== false) { ativo = !ativo; b.classList.toggle('on', ativo); b.setAttribute('aria-pressed', String(ativo)); } }
      catch (er) { if (er.message !== 'login') alert(er.message); }
      b.disabled = false;
    });
    return b;
  }

  // ---------- Meta ----------
  var nivelMeta = 'campanhas', metaLinhas = [];
  var EFETIVO = { CAMPAIGN_PAUSED: 'campanha pausada', ADSET_PAUSED: 'conjunto pausado', IN_PROCESS: 'em análise', PENDING_REVIEW: 'em análise',
    WITH_ISSUES: 'com problema', DISAPPROVED: 'reprovado', ARCHIVED: 'arquivado', DELETED: 'excluído', PENDING_BILLING_INFO: 'pagamento pendente' };
  async function carregarMeta() {
    $('#meta-erro').textContent = '';
    $('#meta-status').parentNode.hidden = nivelMeta === 'contas';
    produtos().then(function (l) { preencher('#meta-produto', l, 'Qualquer'); }).catch(function () {});
    var qs = qsPeriodo() + '&nivel=' + nivelMeta;
    ['conta', 'produto', 'status'].forEach(function (k) { var v = $('#meta-' + k).value; if (v) qs += '&' + k + '=' + enc(v); });
    var q = $('#meta-q').value.trim(); if (q) qs += '&q=' + enc(q);
    var d;
    try { d = await api('/meta/tabela?' + qs); }
    catch (e) { if (e.message === 'login') throw e; $('#meta-erro').textContent = 'A Meta respondeu com erro: ' + e.message; $('#t-meta').replaceChildren(); return; }
    $('#meta-desconectado').hidden = !!d.conectado;
    avisoParcial('#meta-parcial', d.erros);
    $('#meta-box').hidden = !d.conectado;
    var sr = $('#meta-semrastreio');
    sr.hidden = !d.sem_rastreio;
    sr.textContent = inteiro(d.sem_rastreio) + (d.sem_rastreio === 1 ? ' venda aprovada' : ' vendas aprovadas') + ' no período sem UTM: não entram em nenhuma campanha. Confira os parâmetros de URL dos anúncios em Integrações > UTMs.';
    if (!d.conectado) return;
    preencher('#meta-conta', (d.contas || []).map(function (c) { return [c.id, c.nome || c.id]; }), 'Todas');
    metaLinhas = d.linhas.map(derivar);
    $('#meta-atualizado').textContent = 'Atualizado às ' + new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    desenharMeta();
  }
  function orcamentoCel(l) {
    if (l.total || l.orcamento == null) return '-';
    var txt = brl(l.orcamento, l.moeda) + (l.orcamento_tipo === 'total' ? ' total' : '/dia');
    if (l.orcamento_tipo !== 'diario') return txt;
    var b = el('button', { class: 'link-editar', type: 'button', title: 'Mudar o orçamento diário na Meta' }, [txt, ic('editar')]);
    b.addEventListener('click', async function (e) {
      e.stopPropagation();
      var v = window.prompt('Novo orçamento diário de "' + l.nome + '" (' + (!l.moeda || l.moeda === 'BRL' ? 'R$' : l.moeda) + '):', fmtNum(l.orcamento));
      if (v == null) return;
      var n = numBR(v);
      if (!(n >= 1)) { alert('Valor inválido.'); return; }
      try { await api('/meta/alterar', { method: 'POST', body: { id: l.id, conta: l.conta, orcamento: n } }); l.orcamento = n; desenharMeta(); }
      catch (er) { if (er.message !== 'login') alert('A Meta não aceitou: ' + er.message); }
    });
    return b;
  }
  function desenharMeta() {
    var n = nivelMeta, L = metaLinhas;
    var tot = derivar(somar(L, ['gasto', 'vendas', 'faturamento', 'liquido', 'lucro', 'ic', 'cliques', 'impressoes', 'total_gasto']));
    tot.total = true; tot.nome = 'Total (' + L.length + ')';
    var c = [];
    if (n === 'contas') {
      c = [
        { t: 'Conta', f: function (l) { return l.total ? l.nome : nomeComId(l.nome, l.id); } },
        { t: 'Status', f: function (l) { return l.total ? vazio() : el('span', { class: 'pilula ' + (/^Ativ/.test(l.status_conta) ? 'aprovado' : 'pendente'), text: l.status_conta || '-' }); } },
        { t: 'Saldo do ciclo', num: true, f: function (l) { return l.total ? vazio() : fBrl(l.ciclo); } },
        { t: 'Cartão', f: function (l) { return l.total ? vazio() : l.cartao; } },
        { t: 'Gasto total da conta', num: true, f: function (l) { return fBrl(l.total_gasto); } },
      ];
    } else {
      var rot = { campanhas: 'Campanha', conjuntos: 'Conjunto', anuncios: 'Anúncio' }[n];
      c.push({ t: 'Status', f: function (l) {
        if (l.total) return vazio();
        return interruptor(l.status === 'ACTIVE', l.status === 'ACTIVE' ? 'Ativo: clique para pausar' : 'Pausado: clique para ativar', async function (ligar) {
          if (!window.confirm((ligar ? 'Ativar' : 'Pausar') + ' "' + l.nome + '" na Meta?')) return false;
          await api('/meta/alterar', { method: 'POST', body: { id: l.id, conta: l.conta, status: ligar ? 'ACTIVE' : 'PAUSED' } });
          l.status = ligar ? 'ACTIVE' : 'PAUSED';
        });
      } });
      c.push({ t: rot, f: function (l) {
        if (l.total) return l.nome;
        var s = nomeComId(l.nome, l.id);
        if (l.efetivo && l.efetivo !== l.status && EFETIVO[l.efetivo]) s.appendChild(el('span', { class: 'etiqueta', text: EFETIVO[l.efetivo] }));
        return s;
      } });
      if (n !== 'anuncios') c.push({ t: 'Orçamento', num: true, f: orcamentoCel });
    }
    c = c.concat(cols(['vendas', 'cpa', 'gasto', 'faturamento', 'lucro', 'roas', 'margem', 'roi', 'ic', 'cpi', 'cpc', 'ctr', 'cpm', 'impressoes', 'cliques']));
    if (n !== 'contas') c.push({ t: 'Última edição', f: function (l) { return l.total || !l.atualizado ? vazio() : dataHora(l.atualizado); } });
    tabela($('#t-meta'), c, L, L.length ? tot : null);
  }
  $('#meta-nivel').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    nivelMeta = b.dataset.n;
    $$('#meta-nivel button').forEach(function (x) { x.classList.toggle('ativo', x === b); });
    carregarMeta();
  });
  ['#meta-conta', '#meta-produto', '#meta-status'].forEach(function (s) { $(s).addEventListener('change', carregarMeta); });
  var tMeta; $('#meta-q').addEventListener('input', function () { clearTimeout(tMeta); tMeta = setTimeout(carregarMeta, 350); });
  $('#meta-atualizar').addEventListener('click', carregarMeta);

  // ---------- UTMs ----------
  var utmsLinhas = [];
  async function carregarUtms() {
    produtos().then(function (l) { preencher('#utms-produto', l, 'Qualquer'); }).catch(function () {});
    var pr = $('#utms-produto').value, q = $('#utms-q').value.trim();
    var qs = qsPeriodo() + '&por=' + porUtm + (pr ? '&produto=' + enc(pr) : '');
    var r = await Promise.all([
      api('/utms2?' + qs + (q ? '&q=' + enc(q) : '')),
      api('/utms?' + qsPeriodo() + '&por=' + porUtm).catch(function () { return { linhas: [] }; }),
    ]);
    var vis = {}; r[1].linhas.forEach(function (l) { vis[l.chave] = l; });
    var vistos = {};
    utmsLinhas = r[0].linhas.map(function (l) {
      vistos[l.chave] = 1;
      var v = vis[l.chave] || {};
      return derivar(Object.assign({}, l, { visitantes: v.visitantes == null ? null : v.visitantes, pendentes: v.pendentes || 0 }));
    });
    // quem teve visita ou pedido mas nenhuma venda aprovada
    if (!pr) r[1].linhas.forEach(function (v) {
      if (vistos[v.chave] || (q && String(v.chave).toLowerCase().indexOf(q.toLowerCase()) < 0)) return;
      if (!v.visitantes && !v.pedidos) return;
      utmsLinhas.push(derivar({ chave: v.chave, vendas: 0, faturamento: 0, liquido: 0, gasto: null, lucro: null, visitantes: v.visitantes, pendentes: v.pendentes || 0 }));
    });
    var tot = derivar(somar(utmsLinhas, ['visitantes', 'vendas', 'pendentes', 'faturamento', 'liquido', 'gasto', 'lucro', 'ic', 'cliques', 'impressoes']));
    tot.total = true;
    // conversão do total: só as linhas que têm visitante contado pelo script
    tot.vendas_cv = utmsLinhas.reduce(function (a, l) { return a + (l.visitantes ? Number(l.vendas || 0) : 0); }, 0);
    tabela($('#t-utms'), [
      { t: $('#f-por .ativo').textContent, f: function (l) {
        if (l.total) return 'Total';
        if (l.sem_venda) return el('em', { class: 'leve', text: l.chave });
        var nn = nomeUtm(l.chave === '(sem)' ? null : l.chave);
        return nomeComId(nn.nome, nn.id);
      } },
      { t: 'Visitantes', num: true, f: function (l) { return fInt(l.visitantes); } },
      COLS.vendas,
      { t: 'Conversão', num: true, f: function (l) { var vd = l.total ? l.vendas_cv : l.vendas; return l.visitantes && vd <= l.visitantes ? pct(vd / l.visitantes, 2) : '-'; } },
      COLS.faturamento, COLS.gasto, COLS.lucro, COLS.roas, COLS.roi, COLS.cpa, COLS.ic, COLS.cpi, COLS.cliques,
      { t: 'Pendentes', num: true, f: function (l) { return fInt(l.pendentes); } },
    ], utmsLinhas, utmsLinhas.length ? tot : null);
  }
  $('#f-por').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    porUtm = b.dataset.por;
    $$('#f-por button').forEach(function (x) { x.classList.toggle('ativo', x === b); });
    carregarUtms();
  });
  $('#utms-produto').addEventListener('change', carregarUtms);
  var tUtm; $('#utms-q').addEventListener('input', function () { clearTimeout(tUtm); tUtm = setTimeout(carregarUtms, 350); });
  $('#utms-csv').addEventListener('click', function () {
    baixarCsv('utms-' + periodo().join('_') + '.csv', [
      ['UTM', function (l) { return l.chave; }], ['Visitantes', function (l) { return l.visitantes; }], ['Vendas', function (l) { return l.vendas; }],
      ['Faturamento', function (l) { return nCsv(l.faturamento); }], ['Líquido', function (l) { return nCsv(l.liquido); }], ['Gasto', function (l) { return nCsv(l.gasto); }],
      ['Lucro', function (l) { return nCsv(l.lucro); }], ['ROAS', function (l) { return nCsv(l.roas); }], ['ROI', function (l) { return nCsv(l.roi); }],
      ['CPA', function (l) { return nCsv(l.cpa); }], ['IC', function (l) { return l.ic; }], ['Cliques', function (l) { return l.cliques; }], ['Pendentes', function (l) { return l.pendentes; }],
    ], utmsLinhas);
  });

  // ---------- Regras ----------
  var regrasInfo = null;
  var ROT_MET = { gasto: 'Gastos', cpa: 'CPA', roi: 'ROI', roas: 'ROAS', lucro: 'Lucro', margem: 'Margem (%)', cpc: 'CPC', orcamento: 'Orçamento',
    cpi: 'CPI', vendas: 'Vendas', ic: 'IC', ctr: 'CTR (%)', cpm: 'CPM', cliques: 'Cliques', impressoes: 'Impressões', faturamento: 'Faturamento' };
  var ROT_ACAO = { ativar: 'Ativar', pausar: 'Pausar', aumentar: 'Aumentar orçamento', diminuir: 'Diminuir orçamento', definir: 'Definir orçamento', erro: 'Erro' };
  var ROT_PER = { hoje: 'Hoje', ontem: 'Ontem', '3': 'Últimos 3 dias (com hoje)', '7': 'Últimos 7 dias (com hoje)', '14': 'Últimos 14 dias (com hoje)',
    '30': 'Últimos 30 dias (com hoje)', '3-': 'Últimos 3 dias (sem hoje)', '7-': 'Últimos 7 dias (sem hoje)', max: 'Máximo' };
  var ROT_NIVEL = { campanhas: 'Campanhas', conjuntos: 'Conjuntos', anuncios: 'Anúncios' };
  var FREQS = [[10, '10 minutos'], [20, '20 minutos'], [30, '30 minutos'], [60, '1 hora'], [120, '2 horas'], [360, '6 horas'], [720, '12 horas'], [1440, '1 dia']];
  function descFreq(m) { var f = FREQS.filter(function (x) { return x[0] === Number(m); })[0]; return f ? f[1] : (m || 60) + ' minutos'; }
  function descAcao(d) {
    if (d.acao === 'aumentar' || d.acao === 'diminuir') return ROT_ACAO[d.acao] + ' em ' + fmtNum(d.valor) + '%' + (d.teto ? ' (até ' + brl(d.teto) + ')' : '');
    if (d.acao === 'definir') return 'Orçamento para ' + brl(d.valor);
    return ROT_ACAO[d.acao] || d.acao;
  }
  function descCond(d) {
    return (d.nivel_cond === 'dashboard' ? 'Total da conta: ' : '') + (d.condicoes || []).map(function (c) {
      return (ROT_MET[c.metrica] || c.metrica) + ' ' + c.op + ' ' + fmtNum(c.valor);
    }).join(' e ') + ' · ' + (ROT_PER[d.periodo] || 'Hoje');
  }
  async function carregarRegras() {
    var d = await api('/regras'); regrasInfo = d;
    $('#regras-semmeta').hidden = d.meta;
    var nomes = {}; d.regras.forEach(function (r) { nomes[r.id] = r.nome; });
    tabela($('#t-regras'), [
      { t: 'Ativa', f: function (r) {
        return interruptor(!!r.ativo, r.ativo ? 'Ligada: clique para desligar' : 'Desligada: clique para ligar', async function (ligar) {
          await api('/regras/' + r.id, { method: 'PATCH', body: { ativo: ligar } }); r.ativo = ligar ? 1 : 0;
        });
      } },
      { t: 'Nome', k: 'nome' },
      { t: 'Aplica em', f: function (r) { return (ROT_NIVEL[r.dados.nivel] || 'Campanhas') + (r.dados.estado === 'pausados' ? ' pausados' : ' ativos'); } },
      { t: 'Ação', f: function (r) { return descAcao(r.dados); } },
      { t: 'Quando', f: function (r) { return descCond(r.dados); } },
      { t: 'Frequência', f: function (r) { return 'a cada ' + descFreq(r.dados.frequencia); } },
      { t: 'Última execução', f: function (r) { return r.ultima ? haQuanto(r.ultima) : 'nunca'; } },
      { t: '', f: function (r) {
        return el('div', { class: 'acoes-linha' }, [
          botao('Simular', null, 'btn-sec btn-p', function () { simularRegra(r); }),
          botao('Editar', null, 'btn-sec btn-p', function () { abrirRegra(r); }),
          botao('Excluir', null, 'btn-perigo btn-p', async function () {
            if (!window.confirm('Excluir a regra "' + r.nome + '"?')) return;
            await api('/regras/' + r.id, { method: 'DELETE' }); carregarRegras();
          }),
        ]);
      } },
    ], d.regras);
    tabela($('#t-regras-log'), [
      { t: 'Quando', f: function (l) { return dataHora(l.quando); } },
      { t: 'Regra', f: function (l) { return nomes[l.regra_id] || l.regra_id; } },
      { t: 'Objeto', f: function (l) { return l.objeto_nome; } },
      { t: 'Ação', f: function (l) { return ROT_ACAO[l.acao] || l.acao; } },
      { t: 'Detalhe', k: 'detalhe' },
      { t: 'Resultado', f: function (l) { return el('span', { class: 'pilula ' + (l.ok ? 'aprovado' : 'recusado'), text: l.ok ? 'feito' : 'erro' }); } },
    ], d.log);
  }
  async function simularRegra(r) {
    var corpo = el('div', null, [el('h2', { text: 'Simulação: ' + r.nome }), el('p', { class: 'nota', text: 'Calculando com os números de agora, sem mudar nada na Meta...' })]);
    abrirModal(corpo);
    try {
      var d = await api('/regras/' + r.id + '/simular', { method: 'POST' });
      corpo.replaceChildren(el('h2', { text: 'Simulação: ' + r.nome }),
        el('p', { class: 'sub', text: inteiro(d.avaliados) + ' ' + (ROT_NIVEL[r.dados.nivel] || 'campanhas').toLowerCase() + ' avaliados. ' + (d.feitos.length ? 'Se rodasse agora, a regra faria:' : 'Se rodasse agora, nada mudaria.') }));
      if (d.feitos.length) corpo.appendChild(el('ul', { class: 'lista-sim' }, d.feitos.map(function (f) { return el('li', null, [el('b', { text: f.nome }), ' · ' + f.detalhe]); })));
    } catch (e) { corpo.lastChild.remove(); corpo.appendChild(el('p', { class: 'erro', text: 'Não deu para simular: ' + e.message })); }
  }
  function opcoes(lista, atual) {
    return lista.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (String(o[0]) === String(atual) ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('');
  }
  async function abrirRegra(r) {
    var info = regrasInfo || await api('/regras');
    var prods = await produtos().catch(function () { return []; });
    var d = (r && r.dados) || { nivel: 'campanhas', estado: 'ativos', acao: 'pausar', nivel_cond: 'objeto', periodo: 'hoje', frequencia: 60, condicoes: [{ metrica: 'cpa', op: '>', valor: '' }] };
    var met = (info.metricas || Object.keys(ROT_MET)).map(function (m) { return [m, ROT_MET[m] || m]; });
    var OPS = [['>', 'maior que'], ['>=', 'maior ou igual a'], ['<', 'menor que'], ['<=', 'menor ou igual a'], ['=', 'igual a']];
    var f = el('form', { class: 'form-modal' });
    f.innerHTML =
      '<h2>' + (r ? 'Editar regra' : 'Criar regra') + '</h2>' +
      '<div class="grade">' +
      '<label class="largo">Nome da regra <input name="nome" required placeholder="Ex.: Pausar campanha com CPA acima de R$ 30" value="' + esc(r ? r.nome : '') + '"></label>' +
      '<label>Aplicar em <select name="nivel">' + opcoes([['campanhas', 'Campanhas'], ['conjuntos', 'Conjuntos'], ['anuncios', 'Anúncios']], d.nivel) + '</select></label>' +
      '<label>Que estejam <select name="estado">' + opcoes([['ativos', 'Ativos'], ['pausados', 'Pausados']], d.estado) + '</select></label>' +
      '<label>Produto das vendas <select name="produto">' + opcoes([['', 'Todos']].concat(prods.map(function (p) { return [p, p]; })), d.produto || '') + '</select></label>' +
      '<label>Nome <select name="filtro_modo">' + opcoes([['contem', 'contém'], ['nao_contem', 'não contém'], ['igual', 'é igual a']], (d.filtro || {}).modo) + '</select></label>' +
      '<label>Texto do nome <input name="filtro_texto" placeholder="deixe vazio para todos" value="' + esc((d.filtro || {}).texto) + '"></label>' +
      '</div>' +
      ((info.contas || []).length > 1 ? '<h3>Contas</h3><div class="checks">' + info.contas.map(function (c) {
        return '<label class="check"><input type="checkbox" name="conta" value="' + esc(c.id) + '"' + (!d.contas || !d.contas.length || d.contas.indexOf(c.id) >= 0 ? ' checked' : '') + '> ' + esc(c.nome || c.id) + '</label>';
      }).join('') + '</div>' : '') +
      '<h3>Ação</h3><div class="grade">' +
      '<label>O que fazer <select name="acao">' + opcoes([['pausar', 'Pausar'], ['ativar', 'Ativar'], ['aumentar', 'Aumentar orçamento (%)'], ['diminuir', 'Diminuir orçamento (%)'], ['definir', 'Definir orçamento (R$)']], d.acao) + '</select></label>' +
      '<label data-orc>Valor <input name="valor" inputmode="decimal" value="' + esc(fmtNum(d.valor)) + '"></label>' +
      '<label data-orc>Orçamento máximo (R$) <input name="teto" inputmode="decimal" placeholder="opcional" value="' + esc(fmtNum(d.teto)) + '"></label>' +
      '</div><p class="nota" data-orc>Orçamento só muda em campanhas ou conjuntos com orçamento diário.</p>' +
      '<h3>Condições</h3><div class="grade">' +
      '<label>Conferir <select name="nivel_cond">' + opcoes([['objeto', 'Cada item separado'], ['dashboard', 'Total da conta (dashboard)']], d.nivel_cond) + '</select></label>' +
      '<label>Período dos números <select name="periodo">' + opcoes(Object.keys(ROT_PER).map(function (k) { return [k, ROT_PER[k]]; }), d.periodo) + '</select></label>' +
      '</div><div id="cond-lista" class="lista-linhas"></div>' +
      '<button type="button" class="btn btn-sec" id="cond-mais">Adicionar condição</button>' +
      '<h3>Quando rodar</h3><div class="grade">' +
      '<label>Conferir a cada <select name="frequencia">' + opcoes(FREQS, d.frequencia || 60) + '</select></label>' +
      '<label>Das <input type="time" name="de" value="' + esc(d.de || '') + '"></label>' +
      '<label>Até <input type="time" name="ate" value="' + esc(d.ate || '') + '"></label>' +
      '<label>Máximo de execuções por dia <input name="limite" inputmode="numeric" placeholder="sem limite" value="' + esc(d.limite || '') + '"></label>' +
      '</div>' +
      '<div class="rodape-form"><button class="btn" type="submit">' + (r ? 'Salvar' : 'Criar regra') + '</button></div><p class="erro"></p>';
    var lista = f.querySelector('#cond-lista');
    function linhaCond(c) {
      var row = el('div', { class: 'linha-cond' });
      row.innerHTML = '<select data-k="metrica">' + opcoes(met, c.metrica) + '</select><select data-k="op">' + opcoes(OPS, c.op) + '</select>' +
        '<input data-k="valor" inputmode="decimal" placeholder="valor" value="' + esc(fmtNum(c.valor)) + '">';
      row.appendChild(botao('', 'x', 'btn-perigo btn-p', function () { row.remove(); }));
      lista.appendChild(row);
    }
    (d.condicoes && d.condicoes.length ? d.condicoes : [{ metrica: 'cpa', op: '>' }]).forEach(linhaCond);
    f.querySelector('#cond-mais').addEventListener('click', function () { linhaCond({ metrica: 'gasto', op: '>' }); });
    function verAcao() { var orc = f.acao.value !== 'pausar' && f.acao.value !== 'ativar'; f.querySelectorAll('[data-orc]').forEach(function (x) { x.hidden = !orc; }); }
    f.acao.addEventListener('change', verAcao); verAcao();
    f.addEventListener('submit', async function (e) {
      e.preventDefault();
      var conds = Array.prototype.map.call(lista.children, function (row) {
        return { metrica: row.querySelector('[data-k=metrica]').value, op: row.querySelector('[data-k=op]').value, valor: numBR(row.querySelector('[data-k=valor]').value) };
      }).filter(function (c) { return c.metrica; });
      var contas = Array.prototype.filter.call(f.querySelectorAll('[name=conta]'), function (x) { return x.checked; }).map(function (x) { return x.value; });
      if (!contas.length && (info.contas || []).length === 1) contas = [info.contas[0].id];
      var dados = {
        nivel: f.nivel.value, estado: f.estado.value, produto: f.produto.value || null, contas: contas,
        filtro: { modo: f.filtro_modo.value, texto: f.filtro_texto.value.trim() },
        acao: f.acao.value, valor: numBR(f.valor.value), teto: numBR(f.teto.value) || null,
        nivel_cond: f.nivel_cond.value, periodo: f.periodo.value, condicoes: conds,
        frequencia: Number(f.frequencia.value), de: f.de.value || null, ate: f.ate.value || null, limite: Number(f.limite.value) || null,
      };
      try {
        await api(r ? '/regras/' + r.id : '/regras', { method: r ? 'PUT' : 'POST', body: { nome: f.nome.value.trim(), dados: dados } });
        fecharModal(); carregarRegras();
      } catch (er) { f.querySelector('.erro').textContent = er.message; }
    });
    abrirModal(f);
  }
  $('#regra-nova').addEventListener('click', function () { abrirRegra(null); });

  // ---------- Taxas ----------
  var taxasAtual = {};
  async function carregarTaxas() {
    var r = await Promise.all([api('/config/taxas'), api('/config/custos'), produtos(true)]);
    var t = taxasAtual = r[0].valor || {}, cu = r[1].valor || {};
    var f = $('#form-imposto');
    f.imposto_vendas.value = fmtNum(t.imposto_vendas); f.imposto_meta.value = fmtNum(t.imposto_meta);
    var box = $('#lista-adicionais'); box.replaceChildren();
    (t.adicionais || []).forEach(linhaAdicional);
    if (!(t.adicionais || []).length) linhaAdicional({});
    var nomes = r[2].slice(); Object.keys(cu).forEach(function (p) { if (nomes.indexOf(p) < 0) nomes.push(p); });
    tabela($('#t-custos'), [
      { t: 'Produto', f: function (p) { return p; } },
      { t: 'Custo por venda', num: true, f: function (p) {
        return el('span', { class: 'campo-sufixo campo-prefixo' }, [el('b', { text: 'R$' }), el('input', { 'data-produto': p, inputmode: 'decimal', placeholder: '0,00', value: fmtNum(cu[p]) })]);
      } },
    ], nomes);
  }
  function linhaAdicional(a) {
    var row = el('div', { class: 'linha-adicional' }, [
      el('input', { 'data-k': 'nome', placeholder: 'Nome (ex.: Antecipação)', value: a.nome || '' }),
      el('span', { class: 'campo-sufixo' }, [el('input', { 'data-k': 'pct', inputmode: 'decimal', placeholder: '0', value: fmtNum(a.pct) }), el('b', { text: '%' })]),
      el('span', { class: 'campo-sufixo campo-prefixo' }, [el('b', { text: 'R$' }), el('input', { 'data-k': 'fixo', inputmode: 'decimal', placeholder: '0,00', value: fmtNum(a.fixo) })]),
    ]);
    row.appendChild(botao('', 'x', 'btn-perigo btn-p', function () { row.remove(); }));
    $('#lista-adicionais').appendChild(row);
  }
  $('#adicional-mais').addEventListener('click', function () { linhaAdicional({}); });
  async function salvarTaxas(t, ok) { await api('/config/taxas', { method: 'PUT', body: { valor: t } }); taxasAtual = t; salvo(ok); }
  $('#form-imposto').addEventListener('submit', function (e) {
    e.preventDefault(); var f = e.target;
    salvarTaxas(Object.assign({}, taxasAtual, { imposto_vendas: numBR(f.imposto_vendas.value), imposto_meta: numBR(f.imposto_meta.value) }), '#imposto-ok');
  });
  $('#form-adicionais').addEventListener('submit', function (e) {
    e.preventDefault();
    var ad = $$('#lista-adicionais .linha-adicional').map(function (row) {
      var g = function (k) { return row.querySelector('[data-k=' + k + ']').value; };
      return { nome: g('nome').trim(), pct: numBR(g('pct')), fixo: numBR(g('fixo')) };
    }).filter(function (a) { return a.pct || a.fixo; });
    salvarTaxas(Object.assign({}, taxasAtual, { adicionais: ad }), '#adicionais-ok');
  });
  $('#form-custos').addEventListener('submit', async function (e) {
    e.preventDefault();
    var c = {}; $$('#t-custos input[data-produto]').forEach(function (i) { var v = numBR(i.value); if (v > 0) c[i.dataset.produto] = v; });
    await api('/config/custos', { method: 'PUT', body: { valor: c } }); salvo('#custos-ok');
  });

  // ---------- Despesas ----------
  var despCats = [];
  async function carregarDespesas() {
    var qs = qsPeriodo(), cat = $('#desp-cat').value, q = $('#desp-q').value.trim();
    if (cat) qs += '&categoria=' + enc(cat); if (q) qs += '&q=' + enc(q);
    var d = await api('/despesas?' + qs);
    despCats = d.categorias || [];
    preencher('#desp-cat', despCats, 'Todas');
    var mensais = d.despesas.filter(function (x) { return x.tipo === 'mensal'; }).length;
    var kp = $('#kpis-despesas'); kp.replaceChildren();
    [['Total no período', brl(d.total || 0)], ['Lançamentos', inteiro(d.despesas.length)], ['Recorrentes (mensais)', inteiro(mensais)]].forEach(function (k) {
      kp.appendChild(el('div', { class: 'kpi' }, [el('div', { class: 'kpi-nome', text: k[0] }), el('div', { class: 'kpi-valor', text: k[1] })]));
    });
    tabela($('#t-despesas'), [
      { t: 'Data', f: function (x) { return ddmm(x.data) + '/' + x.data.slice(0, 4); } },
      { t: 'Descrição', k: 'descricao' },
      { t: 'Categoria', k: 'categoria' },
      { t: 'Dashboard', f: function (x) { var d = dashDe(x.dash); return d ? etiquetaDash(d) : 'Geral'; } },
      { t: 'Tipo', f: function (x) { return el('span', { class: 'etiqueta' + (x.tipo === 'mensal' ? ' ok' : ''), text: x.tipo === 'mensal' ? 'Mensal' : 'Única' }); } },
      { t: 'Valor', num: true, f: function (x) { return brl(x.valor); } },
      { t: '', f: function (x) {
        return botao('Excluir', null, 'btn-perigo btn-p', async function () {
          if (!window.confirm('Excluir a despesa "' + (x.descricao || brl(x.valor)) + '"' + (x.tipo === 'mensal' ? ' (todos os meses)' : '') + '?')) return;
          await api('/despesas/' + x.id, { method: 'DELETE' }); carregarDespesas();
        });
      } },
    ], d.despesas);
  }
  $('#desp-cat').addEventListener('change', carregarDespesas);
  var tDesp; $('#desp-q').addEventListener('input', function () { clearTimeout(tDesp); tDesp = setTimeout(carregarDespesas, 350); });
  $('#despesa-nova').addEventListener('click', function () {
    var cats = ['Ferramentas', 'Equipe', 'Assinaturas', 'Contabilidade', 'Domínio e hospedagem', 'Outros'];
    despCats.forEach(function (c) { if (cats.indexOf(c) < 0) cats.push(c); });
    var f = el('form', { class: 'form-modal' });
    f.innerHTML = '<h2>Adicionar despesa</h2><div class="grade">' +
      '<label>Data <input type="date" name="data" required value="' + hojeSP(0) + '"></label>' +
      '<label>Tipo <select name="tipo"><option value="unica">Única</option><option value="mensal">Mensal (repete todo mês)</option></select></label>' +
      '<label>Categoria <input name="categoria" list="l-cat-desp" placeholder="Ferramentas"><datalist id="l-cat-desp">' + cats.map(function (c) { return '<option>' + esc(c) + '</option>'; }).join('') + '</datalist></label>' +
      '<label>Valor <span class="campo-sufixo campo-prefixo"><b>R$</b><input name="valor" inputmode="decimal" required placeholder="0,00"></span></label>' +
      '<label>Dashboard <select name="dash">' + opcoes([['', 'Geral (só no consolidado)']].concat(dashs.map(function (d) { return [d.id, d.nome]; })), dashAtual) + '</select></label>' +
      '<label>Descrição <input name="descricao" placeholder="Ex.: Canva Pro"></label>' +
      '</div><div class="rodape-form"><button class="btn" type="submit">Adicionar</button></div><p class="erro"></p>';
    f.addEventListener('submit', async function (e) {
      e.preventDefault();
      try {
        await api('/despesas', { method: 'POST', body: { data: f.data.value, tipo: f.tipo.value, categoria: f.categoria.value.trim(), descricao: f.descricao.value.trim(), valor: numBR(f.valor.value), dash: f.dash.value || null } });
        fecharModal(); carregarDespesas();
      } catch (er) { f.querySelector('.erro').textContent = er.message; }
    });
    abrirModal(f);
  });

  // ---------- Relatórios ----------
  var porRel = 'dia', relLinhas = [];
  async function carregarRelatorios() {
    produtos().then(function (l) { preencher('#rel-produto', l, 'Qualquer'); }).catch(function () {});
    var pr = $('#rel-produto').value;
    var d = await api('/relatorio?' + qsPeriodo() + '&por=' + porRel + (pr ? '&produto=' + enc(pr) : ''));
    relLinhas = d.linhas.map(function (l) { l.ticket = l.vendas ? l.faturamento / l.vendas : null; return derivar(l); });
    if (porRel === 'dia') relLinhas.reverse();
    var tot = derivar(somar(relLinhas, ['vendas', 'faturamento', 'liquido', 'gasto', 'lucro', 'impostos', 'taxas', 'custo_produto', 'despesas', 'ic', 'cliques', 'impressoes']));
    tot.total = true; tot.ticket = tot.vendas ? tot.faturamento / tot.vendas : null;
    tabela($('#t-dias'), [
      { t: porRel === 'dia' ? 'Dia' : 'Hora', f: function (l) {
        if (l.total) return 'Total do período';
        return porRel === 'dia' ? diaSemana(l.chave) + ', ' + ddmm(l.chave) + '/' + l.chave.slice(0, 4) : (l.chave < 10 ? '0' : '') + l.chave + ':00';
      } },
      COLS.faturamento, COLS.gasto, COLS.lucro, COLS.roas, COLS.roi, COLS.margem, COLS.vendas, COLS.cpa,
      { t: 'Ticket médio', num: true, f: function (l) { return fBrl(l.ticket); } },
      { t: 'Impostos', num: true, f: function (l) { return fBrl(l.impostos); } },
      { t: 'Taxas', num: true, f: function (l) { return fBrl(l.taxas); } },
      { t: 'Custo produtos', num: true, f: function (l) { return fBrl(l.custo_produto); } },
      { t: 'Despesas', num: true, f: function (l) { return fBrl(l.despesas); } },
      COLS.ic, COLS.cpi, COLS.cliques,
    ], relLinhas, tot);
    desenharHorarios();
  }
  $('#rel-por').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    porRel = b.dataset.por;
    $$('#rel-por button').forEach(function (x) { x.classList.toggle('ativo', x === b); });
    carregarRelatorios();
  });
  $('#rel-produto').addEventListener('change', carregarRelatorios);
  $('#rel-csv').addEventListener('click', function () {
    baixarCsv('relatorio-' + porRel + '-' + periodo().join('_') + '.csv', [
      [porRel === 'dia' ? 'Dia' : 'Hora', function (l) { return l.chave; }], ['Faturamento', function (l) { return nCsv(l.faturamento); }],
      ['Líquido', function (l) { return nCsv(l.liquido); }], ['Gasto', function (l) { return nCsv(l.gasto); }], ['Lucro', function (l) { return nCsv(l.lucro); }],
      ['ROAS', function (l) { return nCsv(l.roas); }], ['ROI', function (l) { return nCsv(l.roi); }], ['Vendas', function (l) { return l.vendas; }],
      ['CPA', function (l) { return nCsv(l.cpa); }], ['Impostos', function (l) { return nCsv(l.impostos); }], ['Taxas', function (l) { return nCsv(l.taxas); }],
      ['Custo produtos', function (l) { return nCsv(l.custo_produto); }], ['Despesas', function (l) { return nCsv(l.despesas); }],
      ['IC', function (l) { return l.ic; }], ['Cliques', function (l) { return l.cliques; }],
    ], relLinhas);
  });

  // ---------- Eventos (API de Conversões) ----------
  async function carregarEventos() {
    var px = await api('/pixels');
    var ids = []; px.pixels.forEach(function (p) { p.ids.forEach(function (i) { ids.push([i.id, p.nome + ' · ' + i.id]); }); });
    preencher('#ev-pixel', ids, 'Todos');
    $('#ev-sempixel').hidden = px.pixels.length > 0;
    var qs = qsPeriodo(), pi = $('#ev-pixel').value, ev = $('#ev-evento').value;
    if (pi) qs += '&pixel=' + enc(pi); if (ev) qs += '&evento=' + enc(ev);
    var d = await api('/envios?' + qs);
    var t = d.totais || {};
    var kp = $('#kpis-eventos'); kp.replaceChildren();
    [['Enviados', inteiro(t.n)], ['Aceitos pela Meta', inteiro(t.ok)], ['Com erro', inteiro(t.erro), Number(t.erro) > 0], ['Taxa de aceite', t.n ? pct(t.ok / t.n) : '-']].forEach(function (k) {
      kp.appendChild(el('div', { class: 'kpi' + (k[2] ? ' alerta' : '') }, [el('div', { class: 'kpi-nome', text: k[0] }), el('div', { class: 'kpi-valor', text: k[1] })]));
    });
    $('#ev-desde').textContent = d.desde ? 'Enviando desde ' + dataHora(d.desde) : 'Nenhum envio ainda';
    var fm = {}; (d.funil || []).forEach(function (f) { fm[f.evento] = f; });
    var pg = d.pagina || {};
    var etapas = [['Visitas', pg.visitas, null], ['InitiateCheckout', pg.ics, fm.InitiateCheckout], ['Lead', pg.leads, fm.Lead], ['Purchase', null, fm.Purchase]];
    var box = $('#ev-funil'); box.replaceChildren();
    etapas.forEach(function (e) {
      box.appendChild(el('div', { class: 'ev-etapa' }, [
        el('span', { class: 'ev-nome', text: e[0] }),
        el('b', { text: e[2] ? inteiro(e[2].n) : e[1] != null ? inteiro(e[1]) : '-' }),
        el('small', { text: e[0] === 'Visitas' ? 'nas páginas com o script' : e[2] ? inteiro(e[2].ok) + ' aceitos' + (e[1] != null ? ' · ' + inteiro(e[1]) + ' no site' : '') : e[1] != null ? inteiro(e[1]) + ' no site, nenhum enviado' : 'nenhum enviado' }),
      ]));
    });
    tabela($('#t-envios'), [
      { t: 'Quando', f: function (x) { return dataHora(x.quando); } },
      { t: 'Evento', k: 'evento' },
      { t: 'Pixel', k: 'pixel' },
      { t: 'Pedido', k: 'pedido_id' },
      { t: 'Página', f: function (x) { return x.pagina ? caminhoCurto(x.pagina) : null; } },
      { t: 'Status', f: function (x) { return el('span', { class: 'pilula ' + (x.status === 'ok' ? 'aprovado' : 'recusado'), text: x.status === 'ok' ? 'aceito' : 'erro' }); } },
      { t: 'Resposta da Meta', f: function (x) { return x.resposta; } },
    ], d.envios);
  }
  ['#ev-pixel', '#ev-evento'].forEach(function (s) { $(s).addEventListener('change', carregarEventos); });

  // ---------- Notificações ----------
  var notifValor = 'total', notifCfg = {};
  async function carregarAparelhos() {
    var d = await api('/dispositivos');
    var t = $('#t-aparelhos');
    if (!d.dispositivos.length) { t.replaceChildren(el('tbody', null, [el('tr', null, [el('td', { class: 'vazio', text: 'Nenhum aparelho com o app ainda.' })])])); }
    else tabela(t, [
      { t: 'Aparelho', f: function (a) { return a.nome || 'Android'; } },
      { t: 'Cadastrado', f: function (a) { return dataHora(a.criado); } },
      { t: 'Visto por último', f: function (a) { return dataHora(a.visto); } },
      { t: '', f: function (a) {
        return botao('Remover', null, 'btn-perigo btn-p', async function () {
          if (!window.confirm('Remover "' + (a.nome || 'Android') + '"? Ele para de receber os avisos até abrir o app de novo.')) return;
          await api('/dispositivos/' + a.id, { method: 'DELETE' }); carregarAparelhos();
        });
      } },
    ], d.dispositivos);
    if (!d.configurado) $('#app-status').textContent = 'O envio pelo Firebase ainda não está ligado no servidor (falta a chave FCM_SERVICE_ACCOUNT).';
  }
  async function testarApp(quantas) {
    var ok = $('#app-teste-ok'); ok.style.color = ''; ok.textContent = 'Enviando...';
    try {
      var r = await api('/dispositivos/teste', { method: 'POST', body: { quantas: quantas } });
      ok.style.color = r.ok ? '' : '#f87171'; ok.textContent = r.ok ? 'Enviada para ' + r.enviados + (r.enviados === 1 ? ' aparelho.' : ' aparelhos.') : 'Não foi: ' + (r.erro || 'erro');
    } catch (e) { ok.style.color = '#f87171'; ok.textContent = 'Não foi: ' + e.message; }
  }
  // ---------- Atualizar o app Android ----------
  // Dentro do app, window.TrackifyApp.atualizar() baixa o APK novo do servidor e abre o instalador.
  // O andamento volta por window.trackifyAtualizacao(estado, valor).
  function versaoNoApp() {
    try {
      if (window.TrackifyApp.versaoCodigo) return window.TrackifyApp.versaoCodigo();
      var m = String(window.TrackifyApp.versao() || '').match(/(\d+)$/); return m ? +m[1] : 0;
    } catch (e) { return 0; }
  }
  function podeAtualizarPeloApp() { return !!(window.TrackifyApp && window.TrackifyApp.atualizar); }
  function atualizarApp() {
    if (!podeAtualizarPeloApp()) { window.location.href = '/app/baixar'; return; }
    window.TrackifyApp.atualizar();
  }
  window.trackifyAtualizacao = function (estado, valor) {
    var ok = $('#app-atualizar-ok'), faixa = $('#faixa-app-txt');
    var txt = {
      verificando: 'Conferindo a versão...',
      atual: 'O app já está na versão mais nova' + (valor ? ' (' + valor + ')' : '') + '.',
      baixando: 'Baixando a atualização... ' + valor + '%',
      permissao: 'Libere "Permitir desta fonte" para o Trackify e volte ao app.',
      instalando: 'Toque em Atualizar na tela do Android.',
      erro: 'Não deu para atualizar: ' + valor,
    }[estado] || estado;
    ok.style.color = estado === 'erro' ? '#f87171' : ''; ok.textContent = txt;
    if (!$('#faixa-app').hidden) faixa.textContent = txt;
  };
  async function conferirVersaoApp() {
    var dentro = !!window.TrackifyApp;
    $('#app-atualizar').hidden = !dentro;
    $('#app-baixar').hidden = dentro;
    var srv = { versao: 0 };
    try { srv = await (await fetch('/app/versao', { cache: 'no-store' })).json(); } catch (e) {}
    var t = $('#app-versao-txt');
    if (!dentro) { t.textContent = srv.versao ? 'Versão mais nova do app: ' + srv.nome + '.' : 'O APK ainda não foi publicado no servidor.'; $('#app-baixar').hidden = !srv.versao; return; }
    var minha = versaoNoApp();
    var nova = srv.versao && srv.versao > minha;
    t.textContent = 'Versão deste app: 1.0.' + minha + (nova ? ' · nova disponível: ' + srv.nome : ' · é a mais nova');
    if (!podeAtualizarPeloApp()) {
      // App antigo, ainda sem o botão: a primeira atualização é pelo navegador do celular
      $('#app-atualizar').hidden = true;
      t.textContent += '. Esta versão ainda não atualiza sozinha: abra ' + location.origin + '/app/baixar no navegador do celular e instale por cima.';
      return;
    }
    if (nova) {
      $('#faixa-app-txt').textContent = 'Tem versão nova do app (' + srv.nome + ').';
      $('#faixa-app').hidden = false;
    }
  }
  // ---------- Avisos pelo Web Push (iPhone na tela de início e navegadores do PC) ----------
  var ehIOS = /iPhone|iPad|iPod/.test(navigator.userAgent);
  var naTelaInicio = window.navigator.standalone === true || (window.matchMedia && matchMedia('(display-mode: standalone)').matches);
  var temPush = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  function chaveBytes(b64) {
    var s = b64.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '=';
    var bin = atob(s), out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  async function estadoPushWeb() {
    var box = $('#push-web'), txt = $('#push-web-txt'), btn = $('#push-web-btn');
    if (window.TrackifyApp) { box.hidden = true; return; } // no app Android o aviso já vem pelo Firebase
    box.hidden = false;
    if (ehIOS && !naTelaInicio) {
      btn.hidden = true;
      txt.textContent = 'No iPhone: toque em Compartilhar e em "Adicionar à Tela de Início", abra o Trackify pelo ícone e volte aqui para ativar os avisos de venda.';
      return;
    }
    if (!temPush) { btn.hidden = true; txt.textContent = 'Este navegador não recebe avisos (no iPhone precisa do iOS 16.4 ou mais novo).'; return; }
    btn.hidden = false;
    var reg = await navigator.serviceWorker.getRegistration('./');
    var sub = reg && await reg.pushManager.getSubscription();
    if (sub && Notification.permission === 'granted') {
      txt.textContent = 'Avisos de venda ativos neste aparelho.';
      btn.replaceChildren(ic('x'), document.createTextNode('Desativar neste aparelho'));
      btn.dataset.ativo = '1';
    } else {
      txt.textContent = Notification.permission === 'denied'
        ? 'Os avisos estão bloqueados para o Trackify nos ajustes deste aparelho. Libere lá e volte aqui.'
        : 'Receba o aviso de venda também neste aparelho, mesmo com o painel fechado.';
      btn.replaceChildren(ic('sino'), document.createTextNode('Ativar avisos neste aparelho'));
      btn.dataset.ativo = '';
    }
  }
  async function alternarPushWeb() {
    var ok = $('#push-web-ok'); ok.style.color = ''; ok.textContent = '';
    try {
      var reg = await navigator.serviceWorker.register('sw.js', { scope: './' });
      await navigator.serviceWorker.ready;
      var sub = await reg.pushManager.getSubscription();
      if ($('#push-web-btn').dataset.ativo) {
        if (sub) { await api('/push-web/sair', { method: 'POST', body: { endpoint: sub.endpoint } }); await sub.unsubscribe(); }
        ok.textContent = 'Desativado.';
      } else {
        var perm = await Notification.requestPermission();
        if (perm !== 'granted') throw new Error('permissão negada');
        var chave = (await api('/push-web/chave')).chave;
        if (!chave) throw new Error('servidor sem chave de avisos');
        if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: chaveBytes(chave) });
        await api('/push-web', { method: 'POST', body: sub.toJSON() });
        ok.textContent = 'Ativado. Use "Mandar notificação de teste" para conferir.';
      }
      await estadoPushWeb(); carregarAparelhos().catch(function () {});
    } catch (e) { ok.style.color = '#f87171'; ok.textContent = 'Não deu: ' + e.message; }
  }
  $('#push-web-btn').addEventListener('click', alternarPushWeb);
  if (temPush && !window.TrackifyApp) navigator.serviceWorker.register('sw.js', { scope: './' }).catch(function () {});

  $('#app-atualizar').addEventListener('click', atualizarApp);
  $('#faixa-app-btn').addEventListener('click', atualizarApp);
  $('#faixa-app-x').addEventListener('click', function () { $('#faixa-app').hidden = true; });

  $('#app-teste').addEventListener('click', function () { testarApp(1); });
  $('#app-teste5').addEventListener('click', function () { testarApp(5); });

  async function carregarNotif() {
    carregarAparelhos().catch(function () {});
    estadoPushWeb().catch(function () {});
    var c = notifCfg = (await api('/config/notificacoes')).valor || {};
    var f = $('#form-notif');
    f.aprovadas.checked = c.aprovadas !== false; f.pendentes.checked = !!c.pendentes;
    f.produto.checked = !!c.produto; f.campanha.checked = !!c.campanha;
    notifValor = c.valor === 'liquido' ? 'liquido' : 'total';
    $$('#notif-valor button').forEach(function (b) { b.classList.toggle('ativo', b.dataset.v === notifValor); });
    var hs = (c.horarios || []).map(Number), box = $('#notif-horas'); box.replaceChildren();
    for (var h = 0; h < 24; h++) {
      box.appendChild(el('label', { class: 'hora-chip' }, [el('input', { type: 'checkbox', value: String(h) }), (h < 10 ? '0' : '') + h + 'h']));
      if (hs.indexOf(h) >= 0) box.lastChild.firstChild.checked = true;
    }
    previaNotif();
  }
  function previaNotif() {
    var f = $('#form-notif');
    var val = notifValor === 'liquido' ? 'R$ 32,40' : 'R$ 37,00';
    // Igual ao aviso que o app recebe (textoVenda no servidor)
    var avisos = [];
    var resto = (f.produto.checked ? ' · Curso de Exemplo' : '') + (f.campanha.checked ? '\nCampanha: [CBO] Vendas Abertas' : '');
    if (f.aprovadas.checked) avisos.push(['Venda aprovada!', val + ' no Pix' + resto]);
    if (f.pendentes.checked) avisos.push(['Pix gerado', val + resto]);
    var pv = $('#notif-previa'); pv.replaceChildren();
    if (!avisos.length) pv.appendChild(el('p', { class: 'vazio', text: 'Nenhum aviso de venda ligado.' }));
    avisos.forEach(function (a) {
      pv.appendChild(el('div', { class: 'aviso-app' }, [
        el('img', { src: 'logo.svg', alt: '', width: '28', height: '28' }),
        el('div', null, [el('div', { class: 'aviso-app-topo' }, [el('span', { text: 'Trackify' }), el('time', { text: 'agora' })]),
          el('b', { text: a[0] }), el('span', { class: 'aviso-app-texto', text: a[1] })]),
      ]));
    });
    var hs = $$('#notif-horas input:checked').map(function (i) { return Number(i.value); });
    var pr = $('#notif-previa-rel'); pr.replaceChildren();
    pr.appendChild(el('p', { text: hs.length ? 'Às ' + hs.map(function (h) { return h + 'h'; }).join(', ') + ': "Senhor, sua operação lucrou R$ 412,30 hoje até ' + hs[hs.length - 1] + 'h." seguido de gasto, faturamento e vendas.' : 'Nenhum horário marcado: o relatório não é enviado.' }));
  }
  $('#notif-valor').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    notifValor = b.dataset.v;
    $$('#notif-valor button').forEach(function (x) { x.classList.toggle('ativo', x === b); });
    previaNotif();
  });
  $('#form-notif').addEventListener('change', previaNotif);
  $('#form-notif').addEventListener('submit', async function (e) {
    e.preventDefault(); var f = e.target;
    var v = Object.assign({}, notifCfg, {
      aprovadas: f.aprovadas.checked, pendentes: f.pendentes.checked, valor: notifValor, produto: f.produto.checked, campanha: f.campanha.checked,
      horarios: $$('#notif-horas input:checked').map(function (i) { return Number(i.value); }),
    });
    await api('/config/notificacoes', { method: 'PUT', body: { valor: v } }); notifCfg = v; salvo('#notif-ok');
  });

  // ---------- Integrações ----------
  var abaInt = 'anuncios';
  function mostrarInt(t) {
    if (!document.querySelector('[data-int="' + t + '"]')) t = 'anuncios';
    abaInt = t;
    $$('#int-abas button').forEach(function (b) { b.classList.toggle('ativo', b.dataset.t === t); });
    $$('[data-int]').forEach(function (x) { x.hidden = x.dataset.int !== t; });
    var f = { anuncios: carregarConexaoMeta, webhooks: carregarWebhooks, utms: function () { montarInstalacao(); gerar(); }, pixel: carregarPixels, testes: function () {} }[t];
    return f();
  }
  $('#int-abas').addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) mostrarInt(b.dataset.t); });

  // Anúncios: conexão com a Meta. d = dashboard dono da conexão; sem d, é a conexão geral.
  async function carregarConexaoMeta() {
    await carregarDashs();
    var lista = $('#meta-dashs');
    lista.replaceChildren(el('h2', { text: 'Meta de cada dashboard' }), el('p', { class: 'sub', text: 'Cada produto pode ter as próprias contas de anúncio, com o próprio token ou com o token geral. O consolidado soma todas.' }));
    if (!dashs.length) lista.appendChild(el('div', { class: 'wh-acoes' }, [botao('Criar dashboard', 'mais', 'btn', function () { abrirDash(null); })]));
    dashs.forEach(function (d) {
      var n = d.contas.length;
      lista.appendChild(el('div', { class: 'linha-dash' }, [
        etiquetaDash(d), el('span', { class: 'leve', text: n ? n + (n === 1 ? ' conta' : ' contas') + (d.token_proprio ? ', token próprio' : ', token geral') : 'sem conta de anúncio' }),
        botao(n ? 'Gerenciar' : 'Conectar Meta', null, n ? 'btn-sec btn-p' : 'btn-p', function () { abrirMetaDash(d); }),
      ]));
    });
    await painelConexao($('#meta-conexao'), null);
  }
  function rotaMeta(r, d) { return '/meta' + r + (d ? '?dash=' + enc(d.id) : ''); }
  function abrirMetaDash(d) {
    var box = el('div', { class: 'form-modal' }, [el('p', { class: 'nota', text: 'Carregando...' })]);
    abrirModal(box);
    painelConexao(box, d).catch(function (e) { box.replaceChildren(el('p', { class: 'erro', text: e.message })); });
  }
  // Depois de mudar a Meta: atualiza o menu e a tela de trás
  async function metaMudou(box, d) { if (!d) return carregarConexaoMeta(); await carregarDashs(); await painelConexao(box, d); recarregar(); }
  async function painelConexao(box, d) {
    var s = await api(rotaMeta('/status', d));
    box.replaceChildren(el('div', { class: 'wh-topo' }, [
      el('span', { class: 'conectar-ic' }, [ic('infinito')]), el('strong', { text: d ? 'Meta Ads de ' + d.nome : 'Meta Ads (conexão geral)' }),
      el('span', { class: 'etiqueta' + (s.conectado ? ' ok' : ''), text: s.conectado ? 'conectada' : 'não conectada' }),
    ]));
    if (!s.conectado) {
      if (d && s.geral) box.appendChild(el('div', { class: 'escolha-token' }, [
        el('p', { class: 'nota', text: 'A conexão geral já tem um token. Se ele enxerga as contas deste produto, é só escolher quais são.' }),
        botao('Usar o token geral', null, 'btn', function () { escolherContas(box, null, [], d, true); }),
      ]));
      return formToken(box, false, d);
    }
    var onde = { secret: ' (guardado como secret do Worker)', painel: d ? ' (token geral)' : ' (guardado no banco do painel)', dashboard: ' (só deste dashboard)' }[s.origem] || '';
    box.appendChild(el('p', { class: 'nota', text: 'Token ' + s.token + onde }));
    box.appendChild(el('h3', { text: 'Contas de anúncio usadas' }));
    if (!s.contas.length) box.appendChild(el('p', { class: d ? 'aviso' : 'nota', text: d ? 'Nenhuma conta escolhida ainda. Clique em "Escolher contas".' : 'Nenhuma conta na conexão geral. Escolha as contas em cada dashboard.' }));
    else box.appendChild(el('ul', { class: 'lista-contas' }, s.contas.map(function (c) { return el('li', null, [el('b', { text: c.nome || c.id }), el('small', { text: c.id })]); })));
    var acoes = el('div', { class: 'wh-acoes' }, [
      botao('Escolher contas', null, 'btn', function () { escolherContas(box, null, s.contas, d); }),
      botao(d && s.origem !== 'dashboard' ? 'Usar outro token' : 'Trocar token', null, 'btn-sec', function () { formToken(box, true, d); }),
    ]);
    if (d && s.origem === 'dashboard' && s.geral) acoes.appendChild(botao('Usar o token geral', null, 'btn-sec', function () { escolherContas(box, null, s.contas, d, true); }));
    if (d || s.origem !== 'secret') acoes.appendChild(botao('Desconectar', null, 'btn-perigo', async function () {
      if (!window.confirm(d ? 'Desconectar a Meta de ' + d.nome + '? O gasto desse produto sai do lucro até conectar de novo.' : 'Desconectar a Meta geral? O gasto some do painel e as regras param até conectar de novo.')) return;
      await api(rotaMeta('', d), { method: 'DELETE' }); metaMudou(box, d);
    }));
    box.appendChild(acoes);
  }
  function tirarFormMeta(box) { box.querySelectorAll('.form-token, .escolher-contas, .escolha-token').forEach(function (x) { x.remove(); }); }
  function formToken(box, trocando, d) {
    var f = el('form', { class: 'form-token' });
    f.innerHTML = '<h3>' + (trocando ? 'Novo token' : d ? 'Conectar com um token só deste produto' : 'Como conectar') + '</h3>' +
      '<ol class="passos">' +
      '<li>Abra <b>business.facebook.com</b> &gt; Configurações do negócio &gt; Usuários &gt; <b>Usuários do sistema</b> e crie um usuário do sistema (função Administrador).</li>' +
      '<li>Em <b>Atribuir ativos</b>, dê a ele acesso às contas de anúncio com controle total (para as regras poderem pausar e mudar orçamento).</li>' +
      '<li>Clique em <b>Gerar novo token</b>, escolha o seu app, marque <code>ads_read</code> e <code>ads_management</code> e escolha validade "Nunca".</li>' +
      '<li>Cole o token abaixo.</li></ol>' +
      '<textarea name="token" rows="3" placeholder="EAA..." required autocomplete="off"></textarea>' +
      '<div class="rodape-form"><button class="btn" type="submit">Conectar</button></div><p class="erro"></p>';
    f.addEventListener('submit', async function (e) {
      e.preventDefault();
      var b = f.querySelector('button'); b.disabled = true; b.textContent = 'Conferindo...';
      try {
        var r = await api(rotaMeta('/token', d), { method: 'POST', body: { token: f.token.value.trim() } });
        escolherContas(box, r.contas, [], d);
      } catch (er) { f.querySelector('.erro').textContent = er.message; b.disabled = false; b.textContent = 'Conectar'; }
    });
    if (trocando) tirarFormMeta(box);
    box.appendChild(f);
  }
  async function escolherContas(box, contas, atuais, d, geral) {
    var w = el('div', { class: 'escolher-contas' }, [el('p', { class: 'nota', text: 'Buscando as contas que o token enxerga...' })]);
    tirarFormMeta(box);
    box.appendChild(w);
    try { if (!contas) contas = (await api(rotaMeta('/token', d), { method: 'POST', body: geral ? { geral: true } : {} })).contas; }
    catch (e) { w.replaceChildren(el('p', { class: 'erro', text: e.message })); return; }
    var marcadas = (atuais || []).map(function (c) { return c.id; });
    w.replaceChildren(el('h3', { text: d ? 'Quais contas anunciam ' + d.nome + '?' : 'Quais contas de anúncio usar na conexão geral?' }));
    if (!d && dashs.length) w.appendChild(el('p', { class: 'nota', text: 'Marque só as contas que não são de nenhum dashboard. As dos dashboards já entram no consolidado.' }));
    if (!contas.length) { w.appendChild(el('p', { class: 'aviso', text: 'O token não enxerga nenhuma conta. Confira o passo 2 (atribuir ativos).' })); return; }
    contas.forEach(function (c) {
      var cb = el('input', { type: 'checkbox', value: c.id });
      cb.checked = !c.em_uso && (marcadas.indexOf(c.id) >= 0 || (!d && !dashs.length && !marcadas.length));
      cb.disabled = !!c.em_uso;
      cb.dataset.nome = c.nome || ''; cb.dataset.moeda = c.moeda || '';
      w.appendChild(el('label', { class: 'check' }, [cb, el('span', null, [el('b', { text: c.nome || c.id }),
        el('small', { class: 'leve', text: '  ' + c.id + ' · ' + (c.status || '') + (c.moeda ? ' · ' + c.moeda : '') + (c.em_uso ? ' · já está em ' + c.em_uso : '') })])]));
    });
    var erro = el('p', { class: 'erro' });
    w.append(botao('Salvar contas', null, 'btn', async function () {
      var sel = Array.prototype.map.call(w.querySelectorAll('input:checked'), function (i) { return { id: i.value, nome: i.dataset.nome, moeda: i.dataset.moeda }; });
      try { await api(rotaMeta('/contas', d), { method: 'POST', body: { contas: sel } }); await metaMudou(box, d); }
      catch (e) { if (e.message !== 'login') erro.textContent = e.message; }
    }), erro);
  }

  // ---------- dashboards: menu, consolidado e configuração ----------
  function etiquetaDash(d) { return el('span', { class: 'dash-nome' }, [el('span', { class: 'dash-cor', style: 'background:' + d.cor }), el('span', { text: d.nome })]); }
  async function carregarDashs() {
    dashs = (await api('/dashboards')).dashboards || [];
    if (dashAtual && !dashDe(dashAtual)) guardarDash('');
    desenharMenuDash();
  }
  function guardarDash(id) {
    dashAtual = id || '';
    ['#d-fonte', '#d-plataforma', '#d-produto', '#meta-conta', '#meta-produto', '#utms-produto', '#rel-produto'].forEach(function (s) { if ($(s)) $(s).value = ''; });
    try { localStorage.setItem('tk_dash', dashAtual); } catch (e) {}
  }
  function desenharMenuDash() {
    $('#menu-dashs').replaceChildren.apply($('#menu-dashs'), dashs.map(function (d) {
      return el('button', { 'data-aba': 'dashboard', 'data-dash': d.id, title: d.nome }, [el('span', { class: 'dash-cor', style: 'background:' + d.cor }), el('span', { text: d.nome })]);
    }));
    $('#f-dash').replaceChildren.apply($('#f-dash'), [el('option', { value: '', text: 'Todos os produtos' })].concat(dashs.map(function (d) { return el('option', { value: d.id, text: d.nome }); })));
    marcarMenu();
  }
  function marcarMenu() {
    $$('#abas button[data-aba]').forEach(function (b) { b.classList.toggle('ativa', b.dataset.aba === abaAtual && (abaAtual !== 'dashboard' || (b.dataset.dash || '') === dashAtual)); });
    $('#f-dash').value = dashAtual;
    $('#dash-sel').hidden = !dashs.length || ABAS_DASH.indexOf(abaAtual) < 0;
    var d = dashDe(dashAtual); $('#dash-sel-cor').style.background = d ? d.cor : 'var(--texto2)';
  }
  $('#f-dash').addEventListener('change', function () { guardarDash(this.value); irPara(abaAtual); });
  $('#dash-novo').addEventListener('click', function () { fecharMenu(); abrirDash(null); });
  $('#dash-config').addEventListener('click', function () { var d = dashDe(dashAtual); if (d) abrirDash(d); });

  function avisoParcial(sel, erros) {
    var p = $(sel); p.hidden = !(erros && erros.length);
    if (!p.hidden) p.textContent = 'Gasto incompleto: a Meta não respondeu para ' + erros.map(function (e) { return e.nome + ' (' + e.erro + ')'; }).join(', ') + '.';
  }
  function avisosDash(d, dono) {
    var A = $('#dash-avisos'); A.replaceChildren();
    if (dono && d.meta_erro) A.appendChild(el('p', { class: 'aviso', text: 'Gasto incompleto, o lucro pode estar maior do que o real. A Meta respondeu: ' + d.meta_erro }));
    if (dono && !dono.contas.length) A.appendChild(el('div', { class: 'aviso aviso-acao' }, [
      el('span', { text: 'Falta conectar a Meta deste produto para calcular o lucro.' }), botao('Conectar Meta', null, 'btn-p', function () { abrirMetaDash(dono); })]));
  }

  var diaCurto = function (iso) { return ddmm(iso); };
  async function carregarConsolidado() {
    var d = await api('/consolidado?' + qsPeriodo());
    if (dashAtual) return;
    var C = $('#consolidado'); C.replaceChildren();
    var h = d.hoje, o = d.ontem, temL = h.lucro != null;
    function comparar(a, b) { return el('small', { class: 'leve', text: 'ontem: ' + (a == null ? NA : b(a)) }); }
    var lucroHoje = el('div', { class: 'hoje-lucro' + (temL ? (h.lucro < -0.004 ? ' neg' : h.lucro > 0.004 ? ' pos' : '') : '') }, [
      el('span', { class: 'hoje-rot', text: 'Lucro de hoje' }), el('b', { text: temL ? brl(h.lucro) : NA }),
      temL ? comparar(o.lucro, brl) : el('small', { class: 'leve', text: d.erros.length ? 'A Meta não respondeu, então falta descontar os anúncios.' : 'Conecte a Meta para descontar os anúncios.' }),
    ]);
    function item(n, v, ant) { return el('div', { class: 'hoje-item' }, [el('span', { class: 'hoje-rot', text: n }), el('b', { text: v }), ant]); }
    C.appendChild(el('div', { class: 'cartao hoje' }, [lucroHoje,
      item('Faturamento', brl(h.faturamento), comparar(o.faturamento, brl)),
      item('Gasto com anúncios', h.gasto == null ? NA : brl(h.gasto), comparar(o.gasto, brl)),
      item('Vendas', inteiro(h.vendas), comparar(o.vendas, inteiro))]));
    if (d.erros.length) C.appendChild(el('p', { class: 'aviso', text: (d.meta ? 'Gasto incompleto, o lucro pode estar maior do que o real. ' : '') + 'A Meta não respondeu para: ' + d.erros.map(function (e) { return e.conta + ' (' + e.erro + ')'; }).join(', ') + '.' }));
    if (d.meta && d.sem_meta.length) C.appendChild(el('p', { class: 'aviso', text: 'O lucro total ainda não desconta os anúncios de ' + d.sem_meta.join(', ') + ': falta conectar a Meta ' + (d.sem_meta.length === 1 ? 'desse produto.' : 'desses produtos.') }));

    if (!dashs.length) {
      C.appendChild(el('div', { class: 'cartao conectar' }, [el('span', { class: 'conectar-ic' }, [ic('dashboard')]),
        el('div', null, [el('h2', { text: 'Crie um dashboard para cada produto' }), el('p', { class: 'sub', text: 'Cada um mostra as próprias vendas, a própria Meta e o próprio lucro. Aqui fica a soma de todos.' })]),
        botao('Novo dashboard', 'mais', 'btn', function () { abrirDash(null); })]));
    } else {
      var linhas = d.linhas.map(function (l) { return derivar(Object.assign({}, l)); });
      if (d.geral) linhas.push(derivar(Object.assign({ geral: true, nome: 'Sem dashboard' }, d.geral)));
      var tot = derivar(Object.assign({ total: true, nome: 'Todos' }, d.total, { hoje: d.hoje }));
      var t = el('table');
      tabela(t, [
        { t: 'Produto', f: function (l) {
          if (l.total) return l.nome;
          if (!l.geral) return etiquetaDash(l);
          var ps = l.produtos || [];
          return el('span', { class: 'nome-id', title: ps.map(function (p) { return p.nome + ': ' + p.vendas; }).join('\n') }, [el('span', { text: l.nome }),
            el('small', { text: ps.length ? ps.length + (ps.length === 1 ? ' produto' : ' produtos') + ' fora dos dashboards' : 'contas e despesas gerais' })]);
        } },
        { t: 'Lucro hoje', num: true, f: function (l) { return l.hoje.lucro == null ? '-' : corValor(Math.abs(l.hoje.lucro) < 0.005 ? 0 : l.hoje.lucro, brl(l.hoje.lucro)); } },
        { t: 'Lucro', num: true, f: function (l) {
          if (l.lucro != null) return COLS.lucro.f(l);
          if (l.total || l.geral) return '-';
          if (l.meta === 'erro') return el('span', { class: 'neg', text: 'Meta com erro' });
          var b = botao('Conectar Meta', null, 'btn-sec btn-p', function (e) { e.stopPropagation(); abrirMetaDash(dashDe(l.id)); });
          b.addEventListener('keydown', function (e) { e.stopPropagation(); });
          return b;
        } },
        COLS.faturamento, COLS.gasto, COLS.roas, COLS.margem, COLS.vendas, COLS.cpa,
        { t: 'Parte do faturamento', num: true, f: function (l) { return d.total.faturamento ? pct(l.faturamento / d.total.faturamento) : '-'; } },
      ], linhas, tot, function (l) {
        if (l.geral) { abrirSemDash(d.geral); return; }
        guardarDash(l.id); irPara('dashboard');
      });
      C.appendChild(el('div', { class: 'cartao cons-tab' }, [el('div', { class: 'cartao-topo' }, [el('h2', { text: 'Por produto no período' })]), el('div', { class: 'tabela' }, [t])]));
    }
    if (d.serie.length > 1 && d.serie.length <= 120) {
      var caixa = el('div', { class: 'grafico-barras' }), k = d.meta ? 'lucro' : 'faturamento';
      C.appendChild(el('div', { class: 'cartao' }, [el('div', { class: 'cartao-topo' }, [el('h2', { text: d.meta ? 'Lucro por dia' : 'Faturamento por dia' })]), caixa]));
      desenharCons = function () { barras(caixa, d.serie.map(function (s) { return Number(s[k] || 0); }), d.serie.map(function (s) { return diaCurto(s.dia); }), function (v) { return v ? brl(v) : ''; }, { altura: 200, cor: d.meta ? '#28C997' : undefined }); };
      requestAnimationFrame(desenharCons);
    } else desenharCons = null;
  }
  var desenharCons = null;
  function abrirSemDash(g) {
    var ps = g.produtos || [];
    var box = el('div', { class: 'form-modal' }, [el('h2', { text: 'Vendas sem dashboard' }),
      el('p', { class: 'sub', text: ps.length ? 'Estes produtos venderam no período e ainda não estão em nenhum dashboard. Eles já contam no total.' : 'Aqui ficam só as contas de anúncio e despesas gerais.' })]);
    if (ps.length) box.appendChild(el('ul', { class: 'lista-contas' }, ps.map(function (p) { return el('li', null, [el('b', { text: p.nome }), el('small', { text: inteiro(p.vendas) + (p.vendas === 1 ? ' venda' : ' vendas') })]); })));
    if (ps.length) box.appendChild(el('div', { class: 'rodape-form' }, [botao('Criar dashboard com eles', 'mais', 'btn', function () { abrirDash(null, ps.map(function (p) { return p.nome; })); })]));
    abrirModal(box);
  }

  async function abrirDash(d, sugeridos) {
    var info = await api('/dashboards?produtos=1');
    var cores = info.cores || [], usadas = dashs.map(function (x) { return x.cor; });
    var cor = d ? d.cor : (cores.filter(function (c) { return usadas.indexOf(c) < 0; })[0] || cores[0]);
    var f = el('form', { class: 'form-modal form-dash' });
    f.innerHTML = '<h2>' + (d ? 'Configurar ' + esc(d.nome) : 'Novo dashboard') + '</h2><div class="grade">' +
      '<label>Nome do produto <input name="nome" required maxlength="60" placeholder="Ex.: Curso de Inglês" value="' + esc(d ? d.nome : '') + '"></label>' +
      '<div class="campo-cor"><span>Cor</span><div class="cores">' + cores.map(function (c) { return '<label title="' + c + '"><input type="radio" name="cor" value="' + c + '"' + (c === cor ? ' checked' : '') + '><span style="background:' + c + '"></span></label>'; }).join('') + '</div></div>' +
      '<label class="largo">Palavras no nome do produto <small>separadas por vírgula. Toda venda de produto com uma delas no nome entra aqui, inclusive produtos novos</small>' +
      '<input name="palavras" placeholder="Ex.: inglês, conversação" value="' + esc(d ? d.palavras.join(', ') : '') + '"></label>' +
      '<label class="largo">Sites do produto <small>opcional, separados por vírgula. Servem para contar visitas e idas ao checkout</small>' +
      '<input name="sites" placeholder="Ex.: seusite.com, outro.com/oferta" value="' + esc(d ? d.sites.join(', ') : '') + '"></label></div>' +
      '<h3>Produtos deste dashboard</h3><p class="nota" id="dash-conta"></p><div class="busca busca-local"><input type="search" id="dash-busca" placeholder="Buscar produto" autocomplete="off"></div><div class="dash-produtos"></div>' +
      '<div class="rodape-form"><button class="btn" type="submit">' + (d ? 'Salvar' : 'Criar dashboard') + '</button></div><p class="erro"></p>';
    var lista = f.querySelector('.dash-produtos');
    var escolhidos = {}; (d ? d.produtos : sugeridos || []).forEach(function (p) { escolhidos[p] = 1; });
    function sep(v) { return v.split(',').map(function (x) { return x.trim(); }).filter(Boolean); }
    function semAcento(s) { return String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); }
    function ver() {
      var ps = sep(f.palavras.value).map(semAcento).filter(function (p) { return p.length >= 2; }), q = semAcento(f.querySelector('#dash-busca').value.trim()), n = 0;
      lista.replaceChildren();
      info.produtos.forEach(function (p) {
        var outro = p.dash && (!d || p.dash !== d.id) ? dashDe(p.dash) : null, nome = semAcento(p.nome);
        var porNome = ps.some(function (x) { return nome.indexOf(x) >= 0; });
        // O outro dashboard fica com o produto se foi escolhido lá ou se é mais antigo; marcar aqui traz para cá
        var auto = porNome && !escolhidos[p.nome] && !outro;
        if (escolhidos[p.nome] || auto) n++;
        if (q && nome.indexOf(q) < 0) return;
        var cb = el('input', { type: 'checkbox' }); cb.checked = !!escolhidos[p.nome] || auto; cb.disabled = auto;
        cb.addEventListener('change', function () { if (cb.checked) escolhidos[p.nome] = 1; else delete escolhidos[p.nome]; ver(); });
        lista.appendChild(el('label', { class: 'check' }, [cb, el('span', null, [el('b', { text: p.nome }),
          el('small', { class: 'leve', text: '  ' + inteiro(p.vendas) + (p.vendas === 1 ? ' venda' : ' vendas') + (auto ? ' · entra pela palavra' : outro ? (escolhidos[p.nome] ? ' · sai de ' : ' · está em ') + outro.nome : '') })])]));
      });
      f.querySelector('#dash-conta').textContent = n + (n === 1 ? ' produto entra' : ' produtos entram') + ' neste dashboard. Cada produto fica em um só, para nenhuma venda contar duas vezes.';
    }
    f.palavras.addEventListener('input', ver); f.querySelector('#dash-busca').addEventListener('input', ver); ver();
    if (d) {
      var rod = f.querySelector('.rodape-form');
      rod.appendChild(botao(d.contas.length ? 'Meta deste produto' : 'Conectar Meta', 'infinito', 'btn-sec', function () { abrirMetaDash(d); }));
      rod.appendChild(botao('Excluir', null, 'btn-perigo', async function () {
        if (!window.confirm('Excluir o dashboard ' + d.nome + '? As vendas continuam no Trackify e no consolidado. A conexão da Meta dele é apagada.')) return;
        await api('/dashboards/' + d.id, { method: 'DELETE' }); produtosCache = {}; guardarDash(''); await carregarDashs(); fecharModal(); irPara('dashboard');
      }));
    }
    f.addEventListener('submit', async function (e) {
      e.preventDefault();
      var b = f.querySelector('button[type=submit]'); b.disabled = true;
      var corSel = f.querySelector('[name=cor]:checked');
      try {
        var r = await api(d ? '/dashboards/' + d.id : '/dashboards', { method: d ? 'PUT' : 'POST', body: { nome: f.nome.value.trim(), cor: corSel ? corSel.value : cor,
          palavras: sep(f.palavras.value), sites: sep(f.sites.value), produtos: Object.keys(escolhidos) } });
        produtosCache = {}; await carregarDashs(); guardarDash(r.id); irPara('dashboard');
        if (d) fecharModal(); else abrirMetaDash(dashDe(r.id));
      } catch (er) { if (er.message !== 'login') f.querySelector('.erro').textContent = er.message; b.disabled = false; }
    });
    abrirModal(f);
  }

  // Pixel (API de Conversões)
  var ROT_PURCHASE = { aprovadas: 'vendas aprovadas', pendentes_e_aprovadas: 'pendentes e aprovadas', desabilitado: 'desligado' };
  var ROT_IP = { v6_ou_v4: 'IPv6, se não tiver IPv4', so_v6: 'só IPv6', nao: 'não enviar IP' };
  async function carregarPixels() {
    var d = await api('/pixels');
    var box = $('#lista-pixels'); box.replaceChildren();
    if (!d.pixels.length) box.appendChild(el('p', { class: 'vazio', text: 'Nenhum pixel ainda. Adicione o pixel e o token da API de Conversões para a Meta receber as vendas pelo servidor.' }));
    d.pixels.forEach(function (p) {
      var r = p.regras || {};
      var icTxt = r.ic === false ? 'desligado' : ({ css: 'clique em ', url: 'URL com ', texto: 'botão com o texto ' }[r.ic_regra || 'texto'] + ((r.ic_valores || []).length ? (r.ic_valores || []).join(', ') : '(qualquer link de checkout)'));
      box.appendChild(el('div', { class: 'cartao wh' }, [
        el('div', { class: 'wh-topo' }, [
          el('strong', { text: p.nome }),
          el('span', { class: 'etiqueta' + (p.ativo ? ' ok' : ''), text: p.ativo ? 'ativo' : 'pausado' }),
        ].concat(p.ids.map(function (i) { return el('span', { class: 'etiqueta', text: i.id + (i.tem_token ? '' : ' (sem token)') }); }))),
        el('p', { class: 'nota', text: 'Purchase: ' + (ROT_PURCHASE[r.purchase || 'aprovadas']) + (r.purchase_valor === 'comissao' ? ' com o valor da comissão' : ' com o valor da venda') + (r.produto ? ' · só ' + r.produto : '') +
          ' · InitiateCheckout: ' + icTxt + ' · Lead: ' + (r.lead ? 'ligado' : 'desligado') + ' · IP: ' + (ROT_IP[r.ip || 'v6_ou_v4']) }),
        el('div', { class: 'wh-acoes' }, [
          botao('Editar', null, 'btn-sec', function () { abrirPixel(p); }),
          botao(p.ativo ? 'Pausar' : 'Ativar', null, 'btn-sec', async function () {
            await api('/pixels/' + p.id, { method: 'PUT', body: { nome: p.nome, ids: p.ids, regras: p.regras, ativo: !p.ativo } }); carregarPixels();
          }),
          botao('Excluir', null, 'btn-perigo', async function () {
            if (!window.confirm('Excluir o pixel "' + p.nome + '"? A Meta deixa de receber os eventos pelo servidor.')) return;
            await api('/pixels/' + p.id, { method: 'DELETE' }); carregarPixels();
          }),
        ]),
      ]));
    });
  }
  async function abrirPixel(p) {
    var r = (p && p.regras) || {};
    var prods = await produtos().catch(function () { return []; });
    var f = el('form', { class: 'form-modal' });
    f.innerHTML = '<h2>' + (p ? 'Editar pixel' : 'Adicionar Pixel') + '</h2>' +
      '<div class="grade"><label class="largo">Nome <input name="nome" required placeholder="Ex.: Pixel da loja" value="' + esc(p ? p.nome : '') + '"></label></div>' +
      '<h3>Pixels</h3><p class="nota" style="margin-top:0">Id do pixel e o token da API de Conversões (Gerenciador de Eventos &gt; o pixel &gt; Configurações &gt; Gerar token de acesso).</p>' +
      '<div id="px-lista" class="lista-linhas"></div><button type="button" class="btn btn-sec" id="px-mais">Adicionar outro pixel</button>' +
      '<h3>Purchase (venda)</h3><div class="grade">' +
      '<label>Enviar <select name="purchase">' + opcoes([['aprovadas', 'Vendas aprovadas'], ['pendentes_e_aprovadas', 'Pendentes e aprovadas'], ['desabilitado', 'Não enviar']], r.purchase || 'aprovadas') + '</select></label>' +
      '<label>Valor <select name="purchase_valor">' + opcoes([['venda', 'Valor da venda'], ['comissao', 'Valor da comissão (líquido)']], r.purchase_valor || 'venda') + '</select></label>' +
      '<label>Só do produto <select name="produto">' + opcoes([['', 'Todos os produtos']].concat(prods.map(function (x) { return [x, x]; })), r.produto || '') + '</select></label>' +
      '</div>' +
      '<h3>InitiateCheckout</h3>' +
      '<label class="check"><input type="checkbox" name="ic"' + (r.ic !== false ? ' checked' : '') + '> Enviar InitiateCheckout</label>' +
      '<div class="grade" data-ic>' +
      '<label>Disparar quando <select name="ic_regra">' + opcoes([['texto', 'Clicar num botão com o texto'], ['css', 'Clicar num elemento (seletor CSS)'], ['url', 'Abrir uma URL que contém']], r.ic_regra || 'texto') + '</select></label>' +
      '<label>Valores <small>separe por vírgula</small><input name="ic_valores" placeholder="Comprar agora, Quero o meu" value="' + esc((r.ic_valores || []).join(', ')) + '"></label>' +
      '</div>' +
      '<label class="check" data-ic><input type="checkbox" name="ic_auto"' + (r.ic_auto !== false ? ' checked' : '') + '> Também disparar ao clicar em qualquer link de checkout</label>' +
      '<h3>Lead</h3><label class="check"><input type="checkbox" name="lead"' + (r.lead ? ' checked' : '') + '> Enviar Lead quando a pessoa enviar um formulário</label>' +
      '<h3>IP do comprador</h3><div class="grade"><label>Enviar <select name="ip">' + opcoes([['v6_ou_v4', 'IPv6 ou IPv4 (recomendado)'], ['so_v6', 'Só IPv6'], ['nao', 'Não enviar']], r.ip || 'v6_ou_v4') + '</select></label></div>' +
      '<div class="rodape-form"><button class="btn" type="submit">Salvar</button></div><p class="erro"></p>';
    var lista = f.querySelector('#px-lista');
    function linhaPx(x) {
      var row = el('div', { class: 'linha-px' }, [
        el('input', { 'data-k': 'id', placeholder: 'Id do pixel', inputmode: 'numeric', value: x.id || '' }),
        el('input', { 'data-k': 'token', placeholder: 'Token da API de Conversões', autocomplete: 'off', value: x.token || '' }),
      ]);
      row.appendChild(botao('', 'x', 'btn-perigo btn-p', function () { row.remove(); }));
      lista.appendChild(row);
    }
    ((p && p.ids.length) ? p.ids : [{}]).forEach(linhaPx);
    f.querySelector('#px-mais').addEventListener('click', function () { linhaPx({}); });
    function verIc() { f.querySelectorAll('[data-ic]').forEach(function (x) { x.hidden = !f.ic.checked; }); }
    f.ic.addEventListener('change', verIc); verIc();
    f.addEventListener('submit', async function (e) {
      e.preventDefault();
      var ids = Array.prototype.map.call(lista.children, function (row) {
        return { id: row.querySelector('[data-k=id]').value.trim(), token: row.querySelector('[data-k=token]').value.trim() };
      }).filter(function (x) { return x.id; });
      var regras = {
        purchase: f.purchase.value, purchase_valor: f.purchase_valor.value, produto: f.produto.value || null,
        ic: f.ic.checked, ic_regra: f.ic_regra.value, ic_valores: f.ic_valores.value.split(',').map(function (v) { return v.trim(); }).filter(Boolean),
        ic_auto: f.ic_auto.checked, lead: f.lead.checked, ip: f.ip.value,
      };
      try {
        await api(p ? '/pixels/' + p.id : '/pixels', { method: p ? 'PUT' : 'POST', body: { nome: f.nome.value.trim(), ids: ids, regras: regras, ativo: p ? !!p.ativo : true } });
        fecharModal(); carregarPixels();
      } catch (er) { f.querySelector('.erro').textContent = er.message; }
    });
    abrirModal(f);
  }
  $('#pixel-novo').addEventListener('click', function () { abrirPixel(null); });

  // Testes: testar página
  $('#form-teste').addEventListener('submit', async function (e) {
    e.preventDefault();
    var f = e.target, out = $('#teste-resultado'), b = f.querySelector('button');
    $('#teste-erro').textContent = ''; out.replaceChildren(el('p', { class: 'nota', text: 'Abrindo a página...' }));
    b.disabled = true;
    try {
      var d = await api('/testar-pagina', { method: 'POST', body: { url: f.url.value.trim() } });
      out.replaceChildren(el('p', { class: 'nota', text: 'Página testada: ' + d.url }));
      d.itens.forEach(function (it) {
        out.appendChild(el('div', { class: 'teste-item ' + (it.ok ? 'ok' : it.opcional ? 'opc' : 'falha') }, [ic(it.ok ? 'check' : 'x'), el('span', { text: it.texto })]));
      });
      out.appendChild(el('p', { class: 'nota', text: 'Restam ' + d.restantes + ' testes nesta hora.' }));
    } catch (er) { out.replaceChildren(); $('#teste-erro').textContent = er.message; }
    b.disabled = false;
  });


  // ---------- navegação ----------
  function fecharMenu() { $('#app').classList.remove('menu-aberto'); }
  $('#abrir-menu').addEventListener('click', function () { $('#app').classList.add('menu-aberto'); });
  $('#veu').addEventListener('click', fecharMenu);
  function irPara(aba) {
    aba = { campanhas: 'utms', conversoes: 'pedidos', configuracoes: 'integracoes' }[aba] || aba;
    if (!document.querySelector('section[data-sec="' + aba + '"]')) aba = 'dashboard';
    abaAtual = aba;
    $('#app').classList.toggle('na-dash', aba === 'dashboard');
    marcarMenu();
    $$('section[data-sec]').forEach(function (s) { s.hidden = s.dataset.sec !== aba; });
    try { localStorage.setItem('tk_aba', aba); } catch (e) {}
    fecharMenu();
    $('#tooltip').hidden = true;
    window.scrollTo(0, 0);
    recarregar();
  }
  function recarregar() {
    var f = { dashboard: carregarDashboard, meta: carregarMeta, utms: carregarUtms, regras: carregarRegras, taxas: carregarTaxas,
      despesas: carregarDespesas, relatorios: carregarRelatorios, pedidos: carregarPedidos, eventos: carregarEventos, paginas: carregarPaginas,
      integracoes: function () { return mostrarInt(abaInt); }, notificacoes: carregarNotif }[abaAtual];
    if (!f) return;
    var sec = document.querySelector('section[data-sec="' + abaAtual + '"]');
    esqueleto(sec);
    Promise.resolve(f()).catch(function (e) { if (e.message !== 'login') { console.error(e); marcarOnline(false); } })
      .then(function () { if (sec) { sec.classList.remove('atualizando'); limparEsqueleto(sec); } listasComFade(sec); });
  }
  // Enquanto carrega: tabela vazia ganha linhas cinza; com dados antigos, a tela fica esmaecida
  function esqueleto(sec) {
    if (!sec) return;
    var vazias = 0;
    sec.querySelectorAll('table').forEach(function (t) {
      if (t.closest('[hidden]') || t.querySelector('tbody tr:not(.esq)')) return;
      vazias++;
      var n = t.querySelectorAll('thead th').length || 6, tb = el('tbody');
      for (var i = 0; i < 5; i++) {
        var tr = el('tr', { class: 'esq' });
        for (var c = 0; c < n; c++) tr.appendChild(el('td', null, [el('span', { class: 'esq-barra', style: 'width:' + (45 + ((i * 7 + c * 13) % 45)) + '%' })]));
        tb.appendChild(tr);
      }
      t.replaceChildren(t.tHead || vazio(), tb);
    });
    if (sec.dataset.sec === 'dashboard' && !$('#dgrid').children.length) {
      for (var k = 0; k < 8; k++) $('#dgrid').appendChild(el('div', { class: 'dc esq-card' }, [el('span', { class: 'esq-barra', style: 'width:55%' }), el('span', { class: 'esq-barra grossa', style: 'width:70%' })]));
      vazias++;
    }
    if (!vazias) sec.classList.add('atualizando');
  }
  function limparEsqueleto(sec) {
    sec.querySelectorAll('tbody:has(> tr.esq)').forEach(function (tb) {
      var t = tb.closest('table');
      tb.remove();
      if (!t) return;
      if (!t.querySelector('tbody')) t.appendChild(el('tbody', null, [el('tr', null, [el('td', { class: 'vazio', colspan: String(t.querySelectorAll('thead th').length || 1), text: 'Nada para mostrar.' })])]));
    });
    sec.querySelectorAll('.esq-card').forEach(function (x) { x.remove(); });
  }
  // Lista que rola: esmaece o pé enquanto há mais itens abaixo
  function listasComFade(raiz) {
    (raiz || document).querySelectorAll('.dlista').forEach(function (l) {
      var ver = function () { l.classList.toggle('tem-mais', l.scrollHeight - l.scrollTop - l.clientHeight > 4); };
      if (!l.dataset.fade) { l.dataset.fade = '1'; l.addEventListener('scroll', ver, { passive: true }); }
      ver();
    });
  }
  $('#abas').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-aba]'); if (!b) return;
    if (b.dataset.dash != null && b.dataset.dash !== dashAtual) { guardarDash(b.dataset.dash); $('#dgrid').replaceChildren(); $('#dash-avisos').replaceChildren(); }
    irPara(b.dataset.aba);
  });
  function marcarOnline(ok) {
    var o = $('#online'); o.classList.toggle('off', !ok);
    o.lastChild.textContent = ok ? 'Online' : 'Sem conexão';
  }
  window.addEventListener('offline', function () { marcarOnline(false); });
  window.addEventListener('online', function () { marcarOnline(true); recarregar(); });

  // ---------- login ----------
  function mostrarLogin() { $('#app').hidden = true; $('#login').hidden = false; }
  $('#form-login').addEventListener('submit', async function (e) {
    e.preventDefault(); $('#login-erro').textContent = '';
    try {
      await api('/login', { method: 'POST', body: { senha: e.target.senha.value } });
      e.target.reset(); iniciar();
    } catch (err) { $('#login-erro').textContent = err.message; }
  });
  $('#sair').addEventListener('click', async function () { await api('/logout', { method: 'POST' }).catch(function () {}); mostrarLogin(); });

  async function iniciar() {
    try { await api('/eu'); } catch (e) { if (e.message !== 'login') { $('#login').hidden = false; $('#login-erro').textContent = 'Sem conexão com o servidor.'; } return; }
    $('#login').hidden = true; $('#app').hidden = false;
    // Dentro do app Android: cadastra este aparelho para receber o aviso de venda
    try { if (window.TrackifyApp) window.TrackifyApp.registrar(); } catch (e) {}
    conferirVersaoApp().catch(function () {});
    marcarOnline(navigator.onLine !== false);
    try {
      var per = localStorage.getItem('tk_periodo');
      if (per && per !== 'custom' && $('#f-periodo').querySelector('option[value="' + per + '"]')) $('#f-periodo').value = per;
    } catch (e) {}
    var salva = null; try { salva = localStorage.getItem('tk_aba'); } catch (e) {}
    try { dashAtual = localStorage.getItem('tk_dash') || ''; } catch (e) {}
    try { await carregarDashs(); } catch (e) { dashAtual = ''; }
    irPara(salva || 'dashboard');
    carregarSino();
    setInterval(carregarSino, 30000);
  }
  iconizar();
  iniciar();
})();
