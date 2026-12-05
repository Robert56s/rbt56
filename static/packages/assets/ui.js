/* Packages de composants - outils d'interface : calibration de l'ecran, dessins a l'echelle, objets de comparaison. */
(function () {
  'use strict';
  var P = window.PKG = window.PKG || {};
  var S = P.shapes;
  var U = P.ui = {};

  /* ---------- petits outils ---------- */
  U.h = function (tag, a, kids) {
    var e = document.createElement(tag), k;
    if (a) for (k in a) {
      if (k === 'class') e.className = a[k];
      else if (k === 'html') e.innerHTML = a[k];
      else if (k === 'text') e.textContent = a[k];
      else if (k.slice(0, 2) === 'on') e.addEventListener(k.slice(2), a[k]);
      else if (a[k] !== false && a[k] != null) e.setAttribute(k, a[k] === true ? '' : a[k]);
    }
    (kids || []).forEach(function (c) {
      if (c == null || c === false) return;
      e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
    });
    return e;
  };
  var h = U.h;
  U.fmt = function (v, d) {
    var s = (+v).toFixed(d === undefined ? 2 : d);
    if (s.indexOf('.') >= 0) s = s.replace(/0+$/, '').replace(/\.$/, '');
    return s.replace('.', ',');
  };
  var fmt = U.fmt;
  U.store = {
    get: function (k, def) { try { var v = JSON.parse(localStorage.getItem('pkg:' + k)); return v == null ? def : v; } catch (e) { return def; } },
    set: function (k, v) { try { localStorage.setItem('pkg:' + k, JSON.stringify(v)); } catch (e) { /* stockage bloque */ } },
    del: function (k) { try { localStorage.removeItem('pkg:' + k); } catch (e) { /* rien */ } }
  };
  U.seg = function (items, cur, pick, cls) {
    var box = h('div', { class: 'seg' + (cls ? ' ' + cls : '') });
    items.forEach(function (it) {
      box.appendChild(h('button', { type: 'button', class: it.id === cur ? 'on' : '', text: it.label, onclick: function () { pick(it.id); } }));
    });
    return box;
  };
  U.byId = function (id) {
    for (var i = 0; i < P.list.length; i++) if (P.list[i].id === id) return P.list[i];
    return null;
  };
  U.copyBtn = function (text) {
    var b = h('button', { type: 'button', class: 'copy', text: 'Copier' });
    b.addEventListener('click', function () {
      function ok() { b.textContent = 'Copié'; setTimeout(function () { b.textContent = 'Copier'; }, 1400); }
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(ok, function () { b.textContent = 'Échec'; });
      else {
        var t = h('textarea', {}); t.value = text; document.body.appendChild(t); t.select();
        try { document.execCommand('copy'); ok(); } catch (e) { b.textContent = 'Échec'; }
        document.body.removeChild(t);
      }
    });
    return b;
  };
  U.level = function (lvl, long) {
    var L = P.levels[lvl];
    return h('span', { class: 'lvl lvl' + lvl, title: L.tool, text: long ? L.name + ' : ' + L.tool.toLowerCase() : L.name });
  };

  /* ---------- calibration ---------- */
  var calFns = [];
  function dpr() { return window.devicePixelRatio || 1; }
  function guess() {
    var coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches, m = Math.min(screen.width, screen.height);
    if (coarse) return m < 600 ? 6.3 : 5.2;
    return 96 / 25.4;
  }
  U.cal = {
    done: function () { var c = U.store.get('cal'); return !!(c && c.phys > 0); },
    /* pixels CSS par millimetre. Le reglage suit le zoom du navigateur grace au devicePixelRatio. */
    pxmm: function () { var c = U.store.get('cal'); return c && c.phys > 0 ? c.phys / dpr() : guess(); },
    save: function (v) { U.store.set('cal', { phys: v * dpr() }); calFns.forEach(function (f) { f(); }); },
    reset: function () { U.store.del('cal'); calFns.forEach(function (f) { f(); }); },
    on: function (f) { calFns.push(f); }
  };
  var lastDpr = dpr();
  window.addEventListener('resize', function () {
    if (dpr() !== lastDpr) { lastDpr = dpr(); calFns.forEach(function (f) { f(); }); }
  });

  U.calDialog = function () {
    var trial = U.cal.pxmm(), mode = 'card', back = h('div', { class: 'modal-back' }), box = h('div', { class: 'modal', role: 'dialog', 'aria-label': 'Calibrer l\'écran' });
    var stage = h('div', { class: 'cal-stage' }), ctl = h('div', { class: 'cal-ctl' }), check = h('div', { class: 'cal-check' });
    function close() { if (back.parentNode) back.parentNode.removeChild(back); document.removeEventListener('keydown', esc); }
    function esc(e) { if (e.key === 'Escape') close(); }
    function draw() {
      stage.innerHTML = ''; ctl.innerHTML = ''; check.innerHTML = '';
      var narrow = window.innerWidth < 86 * trial + 60, w, hh, card, sl, inp;
      if (mode === 'card') {
        w = (narrow ? 53.98 : 85.6) * trial; hh = (narrow ? 85.6 : 53.98) * trial;
        card = h('div', { class: 'cal-card', style: 'width:' + w.toFixed(1) + 'px;height:' + hh.toFixed(1) + 'px;border-radius:' + (3.18 * trial).toFixed(1) + 'px' },
          [h('span', { text: narrow ? 'Poser la carte debout ici' : 'Poser la carte ici' })]);
        stage.appendChild(card);
        sl = h('input', { type: 'range', min: '2.2', max: '9.5', step: '0.005', value: String(trial), 'aria-label': 'Taille du rectangle' });
        sl.addEventListener('input', function () { trial = +sl.value; card.style.width = ((narrow ? 53.98 : 85.6) * trial).toFixed(1) + 'px'; card.style.height = ((narrow ? 85.6 : 53.98) * trial).toFixed(1) + 'px'; card.style.borderRadius = (3.18 * trial).toFixed(1) + 'px'; coin(); });
        ctl.appendChild(h('p', { class: 'small', text: 'Tenir une carte bancaire, étudiante ou un permis contre l\'écran, coin en haut à gauche sur celui du rectangle. Régler jusqu\'à ce que le rectangle ait exactement la taille de la carte.' }));
        ctl.appendChild(h('div', { class: 'row' }, [
          h('button', { type: 'button', text: 'Plus petit', onclick: function () { trial = Math.max(2.2, trial - 0.01); draw(); } }),
          sl,
          h('button', { type: 'button', text: 'Plus grand', onclick: function () { trial = Math.min(9.5, trial + 0.01); draw(); } })
        ]));
      } else {
        stage.appendChild(h('div', { class: 'cal-line', style: 'width:' + (50 * trial).toFixed(1) + 'px' }));
        inp = h('input', { type: 'number', min: '10', max: '200', step: '0.5', value: '50', 'aria-label': 'Longueur mesurée en mm' });
        ctl.appendChild(h('p', { class: 'small', text: 'Mesurer le trait noir avec une règle, d\'un bout à l\'autre, et entrer la longueur lue. Le trait doit ensuite mesurer 50 mm.' }));
        ctl.appendChild(h('div', { class: 'row' }, [
          h('label', { text: 'Longueur mesurée' }), inp, h('span', { text: 'mm' }),
          h('button', { type: 'button', text: 'Appliquer', onclick: function () { var m = parseFloat(String(inp.value).replace(',', '.')); if (m > 5 && m < 400) { trial = Math.max(2.2, Math.min(9.5, trial * 50 / m)); draw(); } } })
        ]));
      }
      coin();
    }
    function coin() {
      check.innerHTML = '';
      check.appendChild(U.objEl(U.objById('c25'), trial));
      check.appendChild(h('p', { class: 'small muted', text: 'Vérification : cette pièce de 25 cents doit avoir la taille d\'une vraie.' }));
    }
    box.appendChild(h('h2', { text: 'Calibrer l\'écran' }));
    box.appendChild(h('p', { class: 'small', text: 'Un navigateur ne connaît pas la taille réelle de l\'écran. Ce réglage, à faire une fois, permet d\'afficher les composants en vraie grandeur.' }));
    box.appendChild(U.seg([{ id: 'card', label: 'Avec une carte' }, { id: 'ruler', label: 'Avec une règle' }], mode, function (m) {
      mode = m; var b = box.querySelectorAll('.seg button'); b[0].className = m === 'card' ? 'on' : ''; b[1].className = m === 'ruler' ? 'on' : ''; draw();
    }));
    box.appendChild(stage); box.appendChild(ctl); box.appendChild(check);
    box.appendChild(h('div', { class: 'row end' }, [
      U.cal.done() ? h('button', { type: 'button', text: 'Oublier le réglage', onclick: function () { U.cal.reset(); close(); } }) : null,
      h('button', { type: 'button', text: 'Annuler', onclick: close }),
      h('button', { type: 'button', class: 'primary', text: 'Enregistrer', onclick: function () { U.cal.save(trial); close(); } })
    ]));
    box.appendChild(h('p', { class: 'small muted', text: 'Le réglage est gardé dans ce navigateur et suit le zoom de la page. Il est à refaire sur un autre écran.' }));
    back.appendChild(box);
    back.addEventListener('click', function (e) { if (e.target === back) close(); });
    document.addEventListener('keydown', esc);
    document.body.appendChild(back);
    draw();
  };

  /* ---------- dessins d'un package ---------- */
  /* o : view (top, front, side), scale (px par mm), look, pads (true : pads sous le composant),
         ghost (composant translucide), board (carte dans les vues de cote), pad (marge en px) */
  U.partSvg = function (p, o) {
    var b = S.build(p, { look: o.look }), v = S.view2d(b.solids, o.view), pv = null, m = (o.pad === undefined ? 3 : o.pad) / o.scale;
    var x0 = v.x0, y0 = v.y0, x1 = v.x1, y1 = v.y1, body = '', bw;
    if (o.view === 'top' && o.pads) {
      pv = S.view2d(S.board(p, b).filter(function (s) { return s.k === 'pad' || s.k === 'hole'; }), 'top');
      if (pv.items.length) { x0 = Math.min(x0, pv.x0); y0 = Math.min(y0, pv.y0); x1 = Math.max(x1, pv.x1); y1 = Math.max(y1, pv.y1); }
    }
    if (o.view !== 'top' && o.board) {
      bw = Math.max(0.6, (x1 - x0) * 0.08);
      body += '<rect x="' + (x0 - bw).toFixed(3) + '" y="0" width="' + (x1 - x0 + 2 * bw).toFixed(3) + '" height="1.6" fill="#1f6a47" opacity="0.55"/>';
      x0 -= bw; x1 += bw; y1 = Math.max(y1, 1.6);
    }
    if (pv) body += '<g>' + S.svgItems(pv, o.scale) + '</g>';
    body += '<g' + (o.ghost ? ' opacity="0.35"' : '') + '>' + S.svgItems(v, o.scale) + '</g>';
    var w = x1 - x0 + 2 * m, hh = y1 - y0 + 2 * m;
    return { html: '<svg xmlns="http://www.w3.org/2000/svg" class="part" width="' + (w * o.scale).toFixed(1) + '" height="' + (hh * o.scale).toFixed(1) +
      '" viewBox="' + (x0 - m).toFixed(3) + ' ' + (y0 - m).toFixed(3) + ' ' + w.toFixed(3) + ' ' + hh.toFixed(3) + '">' + body + '</svg>',
      w: x1 - x0, h: y1 - y0 };
  };
  U.partEl = function (p, o) {
    var r = U.partSvg(p, o);
    return h('span', { class: 'part-wrap', html: r.html });
  };

  /* regle graduee */
  U.ruler = function (len, scale) {
    var w = len * scale, s = '<svg xmlns="http://www.w3.org/2000/svg" class="ruler" width="' + (w + 14).toFixed(0) + '" height="26" viewBox="-7 0 ' + (w + 14).toFixed(1) + ' 26">', i, x, t;
    s += '<line x1="0" y1="1" x2="' + w.toFixed(1) + '" y2="1"/>';
    for (i = 0; i <= len; i++) {
      if (scale < 2.6 && i % 5) continue;
      x = (i * scale).toFixed(1); t = i % 10 === 0 ? 10 : i % 5 === 0 ? 7 : 4;
      s += '<line x1="' + x + '" y1="1" x2="' + x + '" y2="' + (1 + t) + '"/>';
      if (i % 10 === 0) s += '<text x="' + x + '" y="23" text-anchor="middle">' + i + '</text>';
    }
    return h('span', { class: 'ruler-wrap', html: s + '</svg>' });
  };

  /* ---------- objets de comparaison (vue de dessus, en mm) ---------- */
  function coinSvg(d, label) {
    var r = d / 2;
    return '<circle cx="' + r + '" cy="' + r + '" r="' + r + '" fill="#c5c8cd"/><circle cx="' + r + '" cy="' + r + '" r="' + (r * 0.9).toFixed(2) + '" fill="none" stroke="#9a9ea6" stroke-width="0.25"/>' +
      '<text x="' + r + '" y="' + (r + d * 0.07).toFixed(2) + '" text-anchor="middle" font-size="' + (d * 0.3).toFixed(1) + '" font-weight="700" fill="#5d6169">' + label + '</text>' +
      '<text x="' + r + '" y="' + (r + d * 0.26).toFixed(2) + '" text-anchor="middle" font-size="' + (d * 0.12).toFixed(1) + '" fill="#5d6169">cents</text>';
  }
  U.objects = [
    { id: 'c25', name: 'Pièce de 25 cents', dim: '23,88 mm', w: 23.88, h: 23.88, svg: function () { return coinSvg(23.88, '25'); } },
    { id: 'c10', name: 'Pièce de 10 cents', dim: '18,03 mm', w: 18.03, h: 18.03, svg: function () { return coinSvg(18.03, '10'); } },
    { id: 'riz', name: 'Grain de riz', dim: 'environ 6,5 mm', w: 6.5, h: 2.2, svg: function () { return '<ellipse cx="3.25" cy="1.1" rx="3.25" ry="1.1" fill="#f4f0e3" stroke="#cbc4ab" stroke-width="0.08"/>'; } },
    { id: 'mine', name: 'Mine de crayon', dim: '0,5 mm', w: 0.5, h: 14, svg: function () { return '<rect x="0" y="0" width="0.5" height="14" fill="#4b4d52"/>'; } },
    { id: 'fer', name: 'Panne de fer en biseau', dim: '2,4 mm', w: 5, h: 14, svg: function () { return '<polygon points="0,0 5,0 5,6 3.7,11 1.3,11 0,6" fill="#9d978c"/><polygon points="1.3,11 3.7,11 3.7,14 1.3,14" fill="#d9dbe0" stroke="#9a9ea6" stroke-width="0.06"/>'; } },
    { id: 'hdr', name: 'Barrette au pas de 2,54 mm', dim: '3 broches', w: 7.62, h: 2.54, svg: function () {
      var s = '<rect x="0" y="0" width="7.62" height="2.54" fill="#26272b"/>', i;
      for (i = 0; i < 3; i++) s += '<rect x="' + (0.95 + i * 2.54).toFixed(2) + '" y="0.95" width="0.64" height="0.64" fill="#c9aa52"/>';
      return s;
    } },
    { id: 'doigt', name: 'Bout d\'index', dim: 'environ 16 mm de large', w: 16, h: 22, svg: function () {
      return '<path d="M0,22 L0,8 A8,8 0 0 1 16,8 L16,22 Z" fill="#e9ecf1" stroke="#9aa3b5" stroke-width="0.25"/>' +
        '<path d="M3.2,13 L3.2,7.6 A4.8,4.8 0 0 1 12.8,7.6 L12.8,13 Z" fill="none" stroke="#9aa3b5" stroke-width="0.25"/>';
    } }
  ];
  U.objById = function (id) { for (var i = 0; i < U.objects.length; i++) if (U.objects[i].id === id) return U.objects[i]; return null; };
  U.objEl = function (o, scale) {
    return h('span', { class: 'part-wrap', html: '<svg xmlns="http://www.w3.org/2000/svg" class="part" width="' + (o.w * scale).toFixed(1) + '" height="' + (o.h * scale).toFixed(1) +
      '" viewBox="0 0 ' + o.w + ' ' + o.h + '">' + o.svg() + '</svg>' });
  };

  /* ---------- dessin cote ---------- */
  /* Vue agrandie avec deux cotes : largeur en bas, hauteur a droite. */
  U.dimView = function (p, view, look, bw, bh) {
    var b = S.build(p, { look: look }), v = S.view2d(b.solids, view), t = b.top, ext, zTop = t.hi[2];
    var x0 = v.x0, x1 = v.x1, y0 = v.y0, y1 = v.y1, mx0, mx1, my0, my1, wTxt, hTxt;
    if (view === 'top') { mx0 = t.lo[0]; mx1 = t.hi[0]; my0 = -t.hi[1]; my1 = -t.lo[1]; }
    else if (view === 'front') { mx0 = t.lo[0]; mx1 = t.hi[0]; my0 = -zTop; my1 = 0; }
    else { mx0 = t.lo[1]; mx1 = t.hi[1]; my0 = -zTop; my1 = 0; }
    /* carte : 1,6 mm si des pattes la traversent, sinon une bande mince pour ne pas ecraser le dessin */
    var bt = v.y1 > 0.5 ? 1.6 : Math.min(1.6, Math.max(0.15, zTop * 0.3));
    if (view !== 'top') y1 = Math.max(y1, bt);
    var s = Math.min((bw - 100) / (x1 - x0), (bh - 52) / (y1 - y0)), ox = 16 - x0 * s + ((bw - 100) - (x1 - x0) * s) / 2, oy = 10 - y0 * s + ((bh - 52) - (y1 - y0) * s) / 2;
    function X(x) { return (ox + x * s).toFixed(1); }
    function Y(y) { return (oy + y * s).toFixed(1); }
    var yd = oy + y1 * s + 14, xd = ox + x1 * s + 14, out = '<svg xmlns="http://www.w3.org/2000/svg" class="dimv" width="' + bw + '" height="' + bh + '" viewBox="0 0 ' + bw + ' ' + bh + '">';
    if (view !== 'top') out += '<rect x="' + (+X(x0) - 8).toFixed(1) + '" y="' + Y(0) + '" width="' + ((x1 - x0) * s + 16).toFixed(1) + '" height="' + (bt * s).toFixed(1) + '" fill="#1f6a47" opacity="0.35"/>';
    out += '<g transform="translate(' + ox.toFixed(2) + ',' + oy.toFixed(2) + ') scale(' + s.toFixed(4) + ')">' + S.svgItems(v, s) + '</g>';
    wTxt = fmt(mx1 - mx0) + ' mm'; hTxt = fmt(my1 - my0) + ' mm';
    out += '<g class="dim"><line x1="' + X(mx0) + '" y1="' + yd.toFixed(1) + '" x2="' + X(mx1) + '" y2="' + yd.toFixed(1) + '"/>' +
      '<line x1="' + X(mx0) + '" y1="' + (yd - 5).toFixed(1) + '" x2="' + X(mx0) + '" y2="' + (yd + 5).toFixed(1) + '"/>' +
      '<line x1="' + X(mx1) + '" y1="' + (yd - 5).toFixed(1) + '" x2="' + X(mx1) + '" y2="' + (yd + 5).toFixed(1) + '"/>' +
      '<text x="' + ((+X(mx0) + +X(mx1)) / 2).toFixed(1) + '" y="' + (yd + 18).toFixed(1) + '" text-anchor="middle">' + wTxt + '</text>' +
      '<line x1="' + xd.toFixed(1) + '" y1="' + Y(my0) + '" x2="' + xd.toFixed(1) + '" y2="' + Y(my1) + '"/>' +
      '<line x1="' + (xd - 5).toFixed(1) + '" y1="' + Y(my0) + '" x2="' + (xd + 5).toFixed(1) + '" y2="' + Y(my0) + '"/>' +
      '<line x1="' + (xd - 5).toFixed(1) + '" y1="' + Y(my1) + '" x2="' + (xd + 5).toFixed(1) + '" y2="' + Y(my1) + '"/>' +
      '<text x="' + (xd + 8).toFixed(1) + '" y="' + ((+Y(my0) + +Y(my1)) / 2 + 4).toFixed(1) + '">' + hTxt + '</text></g>';
    return h('span', { class: 'part-wrap', html: out + '</svg>' });
  };

  /* ---------- textes derives des donnees ---------- */
  U.bodyText = function (p) {
    var g = p.g || {}, b = p.b;
    switch (p.fam) {
      case 'axial': case 'melf': case 'cylxtal': return 'diamètre ' + fmt(g.d) + ' mm, longueur ' + fmt(g.l) + ' mm';
      case 'radial': case 'smdcan': case 'ledtht': return 'diamètre ' + fmt(g.d) + ' mm, hauteur ' + fmt(g.h) + ' mm';
      case 'disc': return 'diamètre ' + fmt(g.d) + ' mm, épaisseur ' + fmt(g.t) + ' mm';
      case 'to92': return 'diamètre ' + fmt(g.d) + ' mm, hauteur ' + fmt(g.h) + ' mm, profondeur ' + fmt(g.depth) + ' mm';
      case 'totab': return fmt(g.w) + ' x ' + fmt(g.t) + ' mm, hauteur ' + fmt(g.h + (g.tab || 0)) + ' mm' + (g.tab ? ' avec la languette' : '');
      case 'hc49': case 'hc49smd': return fmt(g.l) + ' x ' + fmt(g.w) + ' x ' + fmt(g.h) + ' mm';
      case 'chip': return fmt(b[0]) + ' x ' + fmt(b[1]) + ' mm';
      default: return fmt(Math.max(b[0], b[1])) + ' x ' + fmt(Math.min(b[0], b[1])) + ' x ' + fmt(b[2]) + ' mm';
    }
  };
  U.sizeText = function (p, look) {
    var t = S.build(p, { look: look }).top;
    function r(v) { return fmt(v, v < 10 ? 2 : 1); }
    return r(t.hi[0] - t.lo[0]) + ' x ' + r(t.hi[1] - t.lo[1]) + ' x ' + r(t.hi[2]) + ' mm';
  };
  /* place prise sur la carte : rectangle de courtoisie du footprint KiCad */
  U.area = function (p) {
    var b = S.build(p, {}), c = b.K.crt, t = b.top, w, hh;
    if (c) { w = c[2] - c[0]; hh = c[3] - c[1]; } else { w = t.hi[0] - t.lo[0]; hh = t.hi[1] - t.lo[1]; }
    return { w: w, h: hh, a: w * hh };
  };
  U.kicadRefs = function (p) {
    var out = [{ label: 'Footprint', ref: p.kicad }];
    if (p.hand) out.push({ label: 'Variante pour souder à la main', ref: p.kicad.split(':')[0] + ':' + p.hand });
    (p.also || []).forEach(function (r) {
      var lib = r.split(':')[0];
      out.push({ label: lib === 'Capacitor_SMD' ? 'Condensateur' : lib === 'Inductor_SMD' ? 'Inductance' : lib === 'LED_SMD' ? 'DEL' : 'Autre', ref: r });
    });
    return out;
  };
})();
