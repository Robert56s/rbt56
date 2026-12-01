/* SPI - demos interactives. */
(function () {
  'use strict';
  var P = window.PROTO, h = P.h, s = P.s;

  function title(el, text) { el.appendChild(h('div', { class: 'd-title', text: text })); }
  function checkOf(el) { return el.parentNode.querySelector('.check[data-custom]'); }
  function hex(v) { return '0x' + (v < 16 ? '0' : '') + v.toString(16).toUpperCase(); }
  function bin(v) { var t = v.toString(2); while (t.length < 8) t = '0' + t; return t; }
  function item(k, v) { return h('div', null, [h('div', { class: 'k', text: k }), h('div', { class: 'v', text: v })]); }

  var WIRES = [
    { k: 'SCLK', cls: 'sclk', f: 'fclk', dir: 1, txt: 'Serial Clock. Le controller la fabrique. Un bit passe à chaque période.' },
    { k: 'MOSI', cls: 's0', f: 'f0', dir: 1, txt: 'Master Out, Slave In : les bits du controller vers le peripheral. Autres noms : COPI, SDO côté controller, SDI ou DIN côté peripheral.' },
    { k: 'MISO', cls: 's1', f: 'f1', dir: -1, txt: 'Master In, Slave Out : les bits du peripheral vers le controller. Autres noms : CIPO, SDI côté controller, SDO ou DOUT côté peripheral.' },
    { k: 'CS', cls: 's2', f: 'f2', dir: 1, txt: 'Chip Select, actif à 0. Autres noms : SS, nCS. À 0, le peripheral écoute. À 1, il ignore tout.' }
  ];
  /* dessin du lien : sel = indice du fil mis en avant, off = MISO debranche (haute impedance) */
  function linkSvg(sel, off) {
    var W = 560, svg = s('svg', { viewBox: '0 0 ' + W + ' 190', width: W, role: 'img' });
    svg.appendChild(s('rect', { class: 'fillbox', x: 8, y: 14, width: 130, height: 162, rx: 10 }));
    svg.appendChild(s('text', { x: 73, y: 100, 'text-anchor': 'middle', class: 'b', text: 'Controller' }));
    svg.appendChild(s('rect', { class: 'fillbox', x: 422, y: 14, width: 130, height: 162, rx: 10 }));
    svg.appendChild(s('text', { x: 487, y: 100, 'text-anchor': 'middle', class: 'b', text: 'Peripheral' }));
    WIRES.forEach(function (w, i) {
      var y = 42 + i * 36, dead = off && w.k === 'MISO';
      var x1 = w.dir > 0 ? 138 : 150, x2 = w.dir > 0 ? 410 : 422;
      svg.appendChild(s('line', { class: 'wave ' + (dead ? 'dash' : w.cls), x1: x1, y1: y, x2: x2, y2: y, style: 'stroke-width:' + (sel === i ? 5 : 2) }));
      if (!dead) svg.appendChild(s('path', { class: w.f, d: w.dir > 0 ? 'M422,' + y + ' l-12,-6 v12 z' : 'M138,' + y + ' l12,-6 v12 z' }));
      svg.appendChild(s('text', { x: 280, y: y - 8, 'text-anchor': 'middle', class: sel === i ? 'b' : '', text: w.k + (dead ? ' : déconnectée' : '') }));
    });
    return svg;
  }

  P.demos['spi-wires'] = function (el) {
    title(el, 'Les quatre fils');
    var holder = h('div', { class: 'scroll' }), out = h('p', { class: 'out' });
    el.appendChild(P.buttons(WIRES.map(function (w) { return { label: w.k }; }), function (it, i) {
      P.clear(holder); holder.appendChild(linkSvg(i, false));
      out.textContent = WIRES[i].txt;
    }, 0));
    el.appendChild(holder); el.appendChild(out);
  };

  P.demos['spi-cs'] = function (el) {
    title(el, 'Le rôle de CS');
    var holder = h('div', { class: 'scroll' }), out = h('p', { class: 'out' });
    el.appendChild(P.buttons([{ label: 'CS = 1 (repos)', v: 1 }, { label: 'CS = 0 (sélectionné)', v: 0 }], function (it) {
      P.clear(holder); holder.appendChild(linkSvg(3, it.v === 1));
      out.textContent = it.v ? 'CS = 1 : le peripheral ignore SCLK et MOSI. Sa sortie MISO est en haute impédance, comme si elle était débranchée.'
        : 'CS = 0 : le peripheral écoute SCLK et MOSI, et il pilote MISO.';
    }, 0));
    el.appendChild(holder); el.appendChild(out);
  };

  /* chronogramme d'un octet, par demi-bits. mode = { cpol, cpha } */
  function byteLanes(v, cpol, cpha) {
    var cs = [1, 1], clk = [cpol, cpol], d = [0, 0], i, b = 0;
    for (i = 7; i >= 0; i--) {
      b = (v >> i) & 1;
      cs.push(0, 0); d.push(b, b);
      if (cpha) clk.push(1 - cpol, cpol); else clk.push(cpol, 1 - cpol);
    }
    cs.push(1, 1); clk.push(cpol, cpol); d.push(b, b);
    return { cs: cs, clk: clk, d: d };
  }
  var SW = 17, LW = 56;
  function byteSvg(v, cpol, cpha) {
    var L = byteLanes(v, cpol, cpha);
    var svg = P.waveSvg({ lanes: [{ label: 'CS', cls: 's2', bits: L.cs }, { label: 'SCLK', cls: 'sclk', bits: L.clk }, { label: 'MOSI', cls: 's0', bits: L.d }], slotW: SW, laneH: 36, labelW: LW });
    for (var i = 0; i < 8; i++) {
      svg.appendChild(s('text', { class: 'mut', x: LW + (2 + 2 * i + 1) * SW, y: 11, 'text-anchor': 'middle', text: 'bit ' + (7 - i) }));
    }
    return svg;
  }
  P.demos['spi-byte'] = function (el) {
    title(el, 'Un octet sur le fil');
    var holder = h('div', { class: 'scroll' }), out = h('p', { class: 'out' });
    function draw(v) {
      P.clear(holder); holder.appendChild(byteSvg(v, 0, 0));
      out.textContent = 'Octet ' + hex(v) + ' : 8 périodes de SCLK, le bit 7 en premier.';
    }
    el.appendChild(h('p', { class: 'note', text: 'Cliquer sur un bit pour le changer.' }));
    el.appendChild(P.byteEditor(0xB2, draw));
    el.appendChild(holder); el.appendChild(out);
    draw(0xB2);
  };

  /* ---------- 2. l'anneau de registres a decalage ---------- */
  P.demos['spi-ring'] = function (el) {
    title(el, 'Deux registres qui échangent leurs bits');
    var c0 = 0xA5, p0 = 0x3C, C = [], Pp = [], n = 0, rowC = h('div', { class: 'bits' }), rowP = h('div', { class: 'bits' }), out = h('p', { class: 'out' });
    function load() {
      C = []; Pp = []; n = 0;
      for (var i = 7; i >= 0; i--) { C.push({ v: (c0 >> i) & 1, src: 0 }); Pp.push({ v: (p0 >> i) & 1, src: 1 }); }
    }
    function val(a) { return a.reduce(function (t, b) { return t * 2 + b.v; }, 0); }
    function row(holder, arr) {
      P.clear(holder);
      arr.forEach(function (b, i) { holder.appendChild(h('div', { class: 'bit static g' + b.src + (b.v ? ' one' : '') }, [String(b.v), h('small', { text: 'bit ' + (7 - i) })])); });
    }
    function draw(msg) {
      row(rowC, C); row(rowP, Pp);
      out.textContent = (msg ? msg + ' ' : '') + 'Coups d\'horloge : ' + n + ' sur 8. Controller : ' + hex(val(C)) + '. Peripheral : ' + hex(val(Pp)) + '.';
    }
    function step() {
      if (n >= 8) return '';
      var a = C[0], b = Pp[0];
      C = C.slice(1).concat([b]); Pp = Pp.slice(1).concat([a]); n += 1;
      return 'Le controller a envoyé ' + a.v + ' sur MOSI et reçu ' + b.v + ' sur MISO.';
    }
    var one = h('button', { type: 'button', class: 'primary', text: 'Un coup d\'horloge' });
    one.addEventListener('click', function () { draw(step()); });
    var all = h('button', { type: 'button', text: 'Finir l\'octet' });
    all.addEventListener('click', function () { while (n < 8) step(); draw('Les deux octets ont changé de place.'); });
    var reset = h('button', { type: 'button', text: 'Recommencer' });
    reset.addEventListener('click', function () { load(); draw(); });
    el.appendChild(h('p', { class: 'small b', text: 'Registre du controller' })); el.appendChild(rowC);
    el.appendChild(h('p', { class: 'small b', text: 'Registre du peripheral' })); el.appendChild(rowP);
    el.appendChild(h('div', { class: 'row' }, [one, all, reset])); el.appendChild(out);
    el.appendChild(h('p', { class: 'note', text: 'Trait bleu : bit venu du controller. Trait vert : bit venu du peripheral. À chaque coup, le bit 7 de chaque registre sort et entre dans le bit 0 de l\'autre.' }));
    load(); draw();
  };

  P.demos['spi-read'] = function (el) {
    title(el, 'Lire un registre');
    var regs = [0x5A, 0x17, 0xC3, 0x08], holder = h('div', { class: 'table-wrap' });
    el.appendChild(P.buttons(regs.map(function (r, i) { return { label: 'Registre ' + i }; }), function (it, i) {
      var t = h('table');
      t.appendChild(h('thead', null, h('tr', null, [h('th', { text: '' }), h('th', { text: 'Octet 1' }), h('th', { text: 'Octet 2' })])));
      t.appendChild(h('tbody', null, [
        h('tr', null, [h('th', { text: 'MOSI (controller)' }), h('td', { text: hex(0x80 | i) + ' : lire le registre ' + i }), h('td', { text: '0x00 : rien d\'utile' })]),
        h('tr', null, [h('th', { text: 'MISO (peripheral)' }), h('td', { text: 'rien d\'utile' }), h('td', { class: 'b', text: hex(regs[i]) + ' : la valeur demandée' })])
      ]));
      P.clear(holder); holder.appendChild(t);
    }, 0));
    el.appendChild(holder);
    el.appendChild(h('p', { class: 'note', text: 'Le format de la commande dépend du peripheral. Ici, le bit 7 à 1 veut dire lecture, et les autres bits donnent le numéro du registre.' }));
  };

  P.demos['spi-clocks'] = function (el) {
    title(el, 'Compter les coups d\'horloge');
    var a = h('input', { type: 'number', min: 0, max: 16, value: 1 }), b = h('input', { type: 'number', min: 0, max: 16, value: 3 }), c = h('input', { type: 'number', min: 0, max: 100000, value: 4 });
    var f = h('select'), kv = h('div', { class: 'kv' });
    [1, 10, 50].forEach(function (m) { f.appendChild(h('option', { value: m, text: m + ' MHz' })); });
    function draw() {
      var bytes = (+a.value || 0) + (+b.value || 0) + (+c.value || 0), us = bytes * 8 / (+f.value);
      P.clear(kv);
      kv.appendChild(item('Octets échangés', P.fmt(bytes)));
      kv.appendChild(item('Coups d\'horloge', P.fmt(bytes * 8)));
      kv.appendChild(item('Durée', us >= 1000 ? P.fmt(us / 1000, 2) + ' ms' : P.fmt(us, 1) + ' µs'));
    }
    [a, b, c, f].forEach(function (i) { i.addEventListener('input', draw); });
    function field(text, input) { return h('label', { style: 'white-space:nowrap' }, [text + ' ', input]); }
    el.appendChild(h('div', { class: 'row' }, [field('Octets de commande', a), field('Octets d\'adresse', b), field('Octets de données', c), field('SCLK', f)]));
    el.appendChild(kv);
    draw();
  };

  /* ---------- 3. modes ---------- */
  function edgeName(cpol, cpha) { return cpol === cpha ? 'montant' : 'descendant'; }
  P.demos['spi-modes'] = function (el) {
    var only = el.getAttribute('data-only') === 'cpol';
    title(el, only ? 'CPOL : le niveau de repos de l\'horloge' : 'Les quatre modes');
    var cpol = 0, cpha = 0, v = 0xB2, holder = h('div', { class: 'scroll' }), out = h('p', { class: 'out' });
    function draw() {
      var svg = byteSvg(v, cpol, cpha), L = byteLanes(v, cpol, cpha);
      if (!only) {
        for (var i = 0; i < 8; i++) {
          var x = LW + (2 + 2 * i + 1) * SW, y = 18 + 2 * 36 + (L.d[2 + 2 * i] ? 6 : 28);
          svg.appendChild(s('line', { class: 'dash', x1: x, y1: 18 + 36, x2: x, y2: 18 + 3 * 36 - 4 }));
          svg.appendChild(s('circle', { cx: x, cy: y, r: 4, class: 'fok' }));
        }
      }
      P.clear(holder); holder.appendChild(svg);
      out.textContent = only ? 'CPOL = ' + cpol + ' : SCLK est à ' + cpol + ' quand rien ne se passe.'
        : 'Mode ' + (cpol * 2 + cpha) + ' (CPOL = ' + cpol + ', CPHA = ' + cpha + ') : horloge au repos à ' + cpol + ', lecture sur le front ' + edgeName(cpol, cpha) + ' (points verts), changement de MOSI sur l\'autre front.';
    }
    el.appendChild(h('div', { class: 'row' }, [h('label', { text: 'CPOL' }), P.buttons([{ label: '0' }, { label: '1' }], function (it, i) { cpol = i; draw(); }, 0)]));
    if (!only) el.appendChild(h('div', { class: 'row' }, [h('label', { text: 'CPHA' }), P.buttons([{ label: '0' }, { label: '1' }], function (it, i) { cpha = i; draw(); }, 0)]));
    el.appendChild(holder); el.appendChild(out);
    draw();
  };

  P.demos['spi-mismatch'] = function (el) {
    title(el, 'Controller et peripheral dans des modes différents');
    var cm = 0, pm = 0, holder = h('div', { class: 'scroll' }), out = h('p', { class: 'out' });
    function draw() {
      var cpol = cm >> 1, cpha = cm & 1, v = 0xB2, L = byteLanes(v, cpol, cpha), svg = byteSvg(v, cpol, cpha);
      var rising = (pm >> 1) === (pm & 1), good = 0, total = 0;
      for (var j = 1; j < L.clk.length; j++) {
        if (L.clk[j - 1] === L.clk[j] || (L.clk[j] === 1) !== rising) continue;
        var mid = j >= 3 && j <= 17 && (j % 2 === 1), x = LW + j * SW;
        total += 1; if (mid) good += 1;
        svg.appendChild(s('line', { class: 'dash', x1: x, y1: 18 + 36, x2: x, y2: 18 + 3 * 36 - 4 }));
        if (mid) svg.appendChild(s('circle', { cx: x, cy: 18 + 2 * 36 + (L.d[j] ? 6 : 28), r: 4, class: 'fok' }));
        else svg.appendChild(s('text', { x: x, y: 18 + 2 * 36 + 22, 'text-anchor': 'middle', class: 'b fbad', text: '?' }));
      }
      P.clear(holder); holder.appendChild(svg);
      out.textContent = 'Le peripheral lit sur le front ' + (rising ? 'montant' : 'descendant') + '. ' +
        (good === 8 && total === 8 ? 'Chaque lecture tombe au milieu d\'un bit : ça marche.' : 'Ses lectures tombent au moment où MOSI change : les valeurs sont incertaines.');
    }
    var modes = [{ label: 'Mode 0' }, { label: 'Mode 1' }, { label: 'Mode 2' }, { label: 'Mode 3' }];
    el.appendChild(h('div', { class: 'row' }, [h('label', { text: 'Controller' }), P.buttons(modes, function (it, i) { cm = i; draw(); }, 0)]));
    el.appendChild(h('div', { class: 'row' }, [h('label', { text: 'Peripheral' }), P.buttons(modes, function (it, i) { pm = i; draw(); }, 0)]));
    el.appendChild(holder); el.appendChild(out);
    el.appendChild(h('p', { class: 'note', text: 'Les modes 0 et 3 lisent tous les deux sur le front montant, et les modes 1 et 2 sur le front descendant. Beaucoup de peripherals acceptent ainsi deux modes.' }));
    draw();
  };

  /* ---------- 4. plusieurs peripherals ---------- */
  P.demos['spi-multi'] = function (el) {
    title(el, 'Un fil CS par peripheral');
    var low = [false, false, false], holder = h('div', { class: 'scroll' }), out = h('p', { class: 'out' }), names = ['A', 'B', 'C'];
    function draw() {
      var n = low.filter(Boolean).length, W = 560, svg = s('svg', { viewBox: '0 0 ' + W + ' 210', width: W, role: 'img' });
      svg.appendChild(s('rect', { class: 'fillbox', x: 8, y: 20, width: 120, height: 170, rx: 10 }));
      svg.appendChild(s('text', { x: 68, y: 108, 'text-anchor': 'middle', class: 'b', text: 'Controller' }));
      svg.appendChild(s('line', { class: 'wave sacc', x1: 128, y1: 36, x2: 330, y2: 36, style: 'stroke-width:5' }));
      svg.appendChild(s('text', { x: 228, y: 28, 'text-anchor': 'middle', text: 'SCLK, MOSI, MISO (partagés)' }));
      svg.appendChild(s('line', { class: 'wave sacc', x1: 330, y1: 36, x2: 330, y2: 176, style: 'stroke-width:5' }));
      names.forEach(function (nm, i) {
        var y = 26 + i * 62, sel = low[i], bad = sel && n > 1;
        svg.appendChild(s('line', { class: 'wave sacc', x1: 330, y1: y + 20, x2: 420, y2: y + 20, style: 'stroke-width:5' }));
        svg.appendChild(s('rect', { x: 420, y: y, width: 132, height: 48, rx: 8, style: 'stroke-width:2;stroke:var(--' + (bad ? 'bad' : sel ? 'ok' : 'text') + ');fill:var(--' + (bad ? 'bad-soft' : sel ? 'ok-soft' : 'surface') + ')' }));
        svg.appendChild(s('text', { x: 486, y: y + 20, 'text-anchor': 'middle', class: 'b', text: 'Peripheral ' + nm }));
        svg.appendChild(s('text', { x: 486, y: y + 37, 'text-anchor': 'middle', class: 'mut', text: sel ? 'écoute et répond' : 'ignore tout' }));
        svg.appendChild(s('path', { class: 'wave s2', d: 'M128,' + (120 + i * 22) + ' H' + (300 - i * 20) + ' V' + (y + 38) + ' H420', style: 'stroke-width:' + (sel ? 3.5 : 1.5) }));
        svg.appendChild(s('text', { x: 134, y: 114 + i * 22, class: sel ? 'b' : 'mut', text: 'CS ' + nm + ' = ' + (sel ? 0 : 1) }));
      });
      P.clear(holder); holder.appendChild(svg);
      out.textContent = n === 0 ? 'Aucun CS à 0 : personne n\'écoute et MISO flotte.'
        : n === 1 ? 'Un seul CS à 0 : le peripheral ' + names[low.indexOf(true)] + ' est le seul à répondre sur MISO.'
          : 'Conflit : ' + n + ' peripherals pilotent MISO en même temps. Les données sont fausses et les sorties se court-circuitent.';
    }
    var row = h('div', { class: 'legend' });
    names.forEach(function (nm, i) {
      var b = h('button', { type: 'button', text: 'CS ' + nm + ' à 0' });
      b.addEventListener('click', function () { low[i] = !low[i]; b.classList.toggle('on', low[i]); draw(); });
      row.appendChild(b);
    });
    el.appendChild(row); el.appendChild(holder); el.appendChild(out);
    el.appendChild(h('p', { class: 'note', text: 'Broches du controller : 3 fils partagés + 1 fil CS par peripheral. Ici, 3 + 3 = 6.' }));
    draw();
  };

  /* ---------- 5. vitesse ---------- */
  P.demos['spi-speed'] = function (el) {
    title(el, 'Vitesse de SCLK');
    var list = [0.1, 0.5, 1, 2, 5, 10, 20, 50], n = h('input', { type: 'number', min: 1, max: 100000000, value: 1000000 }), kv = h('div', { class: 'kv' }), f = 1;
    function draw() {
      var bytes = +n.value || 0, sec = bytes * 8 / (f * 1e6);
      P.clear(kv);
      kv.appendChild(item('Durée d\'un bit', f >= 1 ? P.fmt(1000 / f) + ' ns' : P.fmt(1 / f) + ' µs'));
      kv.appendChild(item('Octets par seconde', P.fmt(f * 1e6 / 8)));
      kv.appendChild(item('Temps pour ' + P.fmt(bytes) + ' octets', sec >= 1 ? P.fmt(sec, 2) + ' s' : P.fmt(sec * 1000, 1) + ' ms'));
    }
    var sl = P.slider({ label: 'SCLK', min: 0, max: list.length - 1, step: 1, value: 2, format: function (i) { return String(list[i]).replace('.', ',') + ' MHz'; }, oninput: function (i) { f = list[i]; draw(); } });
    n.addEventListener('input', draw);
    el.appendChild(sl);
    el.appendChild(h('div', { class: 'row' }, [h('label', null, ['Octets à transférer ', n])]));
    el.appendChild(kv);
    sl.refresh();
  };

  /* ---------- 5. pannes ---------- */
  var SENT = [0x9F, 0x00, 0x00], EXPECT = [0x4B, 0x1D];
  function rev(b) { var r = 0; for (var i = 0; i < 8; i++) if ((b >> i) & 1) r |= 1 << (7 - i); return r; }
  var FAULTS = {
    none: { label: 'Aucune panne', rx: function () { return [null, 0x4B, 0x1D]; }, why: 'La réponse est celle attendue.' },
    open: { label: 'MISO débranché, ou CS jamais à 0', rx: function () { return [0xFF, 0xFF, 0xFF]; }, why: 'Personne ne pilote MISO. Avec une résistance de rappel vers le haut, le controller lit des 1 partout : 0xFF. Sans elle, il lit n\'importe quoi.' },
    loop: { label: 'MOSI et MISO en court-circuit', rx: function () { return SENT.slice(); }, why: 'Le controller relit exactement ce qu\'il envoie.' },
    mode: { label: 'Mauvais mode SPI', rx: function () { return [null, 0x96, 0x3B]; }, why: 'Les bits sont lus sur le mauvais front, une demi-période trop tard : toute la réponse est décalée d\'un bit vers la gauche.' },
    order: { label: 'Ordre des bits inversé', rx: function () { return [null, rev(0x4B), rev(0x1D)]; }, why: 'Les bons bits arrivent, mais le controller attend le bit 0 en premier : chaque octet est rangé à l\'envers.' },
    fast: {
      label: 'SCLK trop rapide pour ce câblage',
      rx: function () { return [null, 0x4B ^ (1 << Math.floor(Math.random() * 8)), 0x1D ^ (1 << Math.floor(Math.random() * 8))]; },
      why: 'Les bits n\'ont pas le temps de se stabiliser avant d\'être lus : quelques bits sont faux, et pas toujours les mêmes d\'un essai à l\'autre.'
    }
  };
  function faultTable(rx) {
    function cell(v, exp) {
      if (v === null) return h('td', { class: 'muted', text: 'ignoré' });
      var bad = exp !== undefined && exp !== null && v !== exp;
      return h('td', { style: bad ? 'color:var(--bad);font-weight:700' : null }, [hex(v), h('div', { class: 'small mono', text: bin(v) })]);
    }
    var t = h('table');
    t.appendChild(h('thead', null, h('tr', null, [h('th', { text: '' }), h('th', { text: 'Octet 1' }), h('th', { text: 'Octet 2' }), h('th', { text: 'Octet 3' })])));
    t.appendChild(h('tbody', null, [
      h('tr', null, [h('th', { text: 'Envoyé sur MOSI' })].concat(SENT.map(function (v) { return cell(v); }))),
      h('tr', null, [h('th', { text: 'Reçu sur MISO' }), cell(rx[0]), cell(rx[1], EXPECT[0]), cell(rx[2], EXPECT[1])]),
      h('tr', null, [h('th', { text: 'Attendu' }), cell(null), cell(EXPECT[0]), cell(EXPECT[1])])
    ]));
    return h('div', { class: 'table-wrap' }, t);
  }
  P.demos['spi-faults'] = function (el) {
    title(el, 'Lire un identifiant, avec une panne');
    var keys = ['none', 'open', 'loop', 'mode', 'order', 'fast'], sel = h('select', { 'aria-label': 'Panne' }), holder = h('div'), out = h('p', { class: 'out' });
    keys.forEach(function (k) { sel.appendChild(h('option', { value: k, text: FAULTS[k].label })); });
    function draw() { P.clear(holder); holder.appendChild(faultTable(FAULTS[sel.value].rx())); out.textContent = FAULTS[sel.value].why; }
    sel.addEventListener('change', draw);
    var again = h('button', { type: 'button', text: 'Relancer la lecture' });
    again.addEventListener('click', draw);
    el.appendChild(h('div', { class: 'row' }, [h('label', { text: 'Panne' }), sel, again]));
    el.appendChild(holder); el.appendChild(out);
    el.appendChild(h('p', { class: 'note', text: 'Le controller envoie la commande 0x9F, puis deux octets vides pour laisser le peripheral répondre son identifiant : 0x4B, 0x1D.' }));
    draw();
  };
  P.demos['spi-fault-quiz'] = function (el) {
    title(el, 'Diagnostic : quelle est la panne ?');
    var chk = checkOf(el), pool = ['open', 'loop', 'mode', 'order', 'fast'], fault = null, last = null, found = 0, firstTry = true, done = false;
    var holder = h('div'), out = h('p', { class: 'out' }), score = h('p', { class: 'b' }), choices = h('div', { class: 'check', style: 'border:none;margin:0;padding:0' });
    var again = h('button', { type: 'button', text: 'Panne suivante' });
    function show() { score.textContent = 'Pannes trouvées du premier coup : ' + found + ' sur 3.'; }
    function fresh() {
      do { fault = pool[Math.floor(Math.random() * pool.length)]; } while (fault === last);
      last = fault; firstTry = true; done = false; again.hidden = true;
      P.clear(holder); holder.appendChild(faultTable(FAULTS[fault].rx()));
      out.textContent = 'Comparer la ligne reçue à la ligne attendue, puis choisir la cause.';
      P.clear(choices);
      var wrap = h('div', { class: 'choices' });
      pool.forEach(function (k) {
        var b = h('button', { type: 'button', text: FAULTS[k].label, 'data-fault': k });
        b.addEventListener('click', function () {
          if (done) return;
          if (k === fault) {
            b.classList.add('right'); done = true;
            if (firstTry) { found += 1; show(); }
            out.textContent = FAULTS[k].why; again.hidden = false;
            if (found >= 3) P.solve(chk);
          } else {
            b.classList.add('wrong'); b.disabled = true; firstTry = false;
            out.textContent = 'Ce n\'est pas cette panne. Regarder les bits un par un : tous à 1, copie de MOSI, décalés, à l\'envers, ou un seul bit faux ?';
          }
        });
        wrap.appendChild(b);
      });
      choices.appendChild(wrap);
    }
    again.addEventListener('click', fresh);
    el.appendChild(holder); el.appendChild(choices); el.appendChild(out); el.appendChild(h('div', { class: 'row' }, [again])); el.appendChild(score);
    el._fault = function () { return fault; };
    show(); fresh();
  };
})();
