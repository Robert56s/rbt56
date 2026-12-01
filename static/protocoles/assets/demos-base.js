/* Protocoles de communication - demos de base, reutilisables d'un protocole a l'autre :
   pixels et debit, serie et parallele, horloge, paire differentielle (LVDS), liaison serie asynchrone. */
(function () {
  'use strict';
  var P = window.PROTO, h = P.h, s = P.s;

  function title(el, text) { el.appendChild(h('div', { class: 'd-title', text: text })); }

  /* Chronogramme : plusieurs lignes de signaux numeriques, un creneau par bit.
     opts = { lanes: [{ label, cls, bits, cells }], slotW, laneH, labelW, top, hlSlot, slotLabels } */
  P.waveSvg = function (opts) {
    var slotW = opts.slotW || 34, laneH = opts.laneH || 34, labelW = opts.labelW || 64, top = opts.top || 18;
    var n = 0;
    opts.lanes.forEach(function (l) { n = Math.max(n, l.bits.length); });
    var W = labelW + n * slotW + 8, H = top + opts.lanes.length * laneH + 6;
    var svg = s('svg', { viewBox: '0 0 ' + W + ' ' + H, width: W, height: H, role: 'img' });
    if (opts.hlSlot !== undefined && opts.hlSlot !== null && opts.hlSlot >= 0) {
      svg.appendChild(s('rect', { class: 'hl', x: labelW + opts.hlSlot * slotW, y: 2, width: slotW, height: H - 4, rx: 4 }));
    }
    for (var i = 0; i <= n; i++) {
      svg.appendChild(s('line', { class: 'thin', x1: labelW + i * slotW, y1: top - 4, x2: labelW + i * slotW, y2: H - 4 }));
    }
    if (opts.slotLabels) {
      opts.slotLabels.forEach(function (t, i) {
        svg.appendChild(s('text', { class: 'mut', x: labelW + (i + 0.5) * slotW, y: 11, 'text-anchor': 'middle', text: t }));
      });
    }
    opts.lanes.forEach(function (l, k) {
      var y0 = top + k * laneH, yHi = y0 + 6, yLo = y0 + laneH - 8;
      svg.appendChild(s('text', { x: 4, y: y0 + laneH / 2 + 4, class: 'b', text: l.label }));
      svg.appendChild(s('path', { class: 'wave ' + (l.cls || 'sacc'), d: P.wavePath(l.bits, labelW, yHi, yLo, slotW) }));
      if (l.cells) {
        l.cells.forEach(function (t, i) {
          if (t === null || t === undefined) return;
          svg.appendChild(s('text', { class: 'mut', x: labelW + (i + 0.5) * slotW, y: y0 + laneH / 2 + 4, 'text-anchor': 'middle', text: t }));
        });
      }
    });
    return svg;
  };

  /* rangee de 8 bits cliquables, poids fort a gauche */
  function byteEditor(value, onchange, labels) {
    var wrap = h('div', { class: 'bits' }), bits = [];
    for (var i = 7; i >= 0; i--) bits[i] = (value >> i) & 1;
    var cells = [];
    function draw() {
      cells.forEach(function (c, k) {
        var i = 7 - k;
        c.firstChild.nodeValue = String(bits[i]);
        c.classList.toggle('one', bits[i] === 1);
      });
    }
    for (var k = 0; k < 8; k++) {
      (function (i) {
        var c = h('div', { class: 'bit', title: 'Cliquer pour inverser' }, [String(bits[i]), h('small', { text: labels ? labels[i] : 'bit ' + i })]);
        c.addEventListener('click', function () {
          bits[i] ^= 1; draw();
          var v = 0; for (var j = 0; j < 8; j++) v |= bits[j] << j;
          onchange(v, bits.slice());
        });
        cells.push(c); wrap.appendChild(c);
      })(7 - k);
    }
    draw();
    wrap.setValue = function (v) { for (var j = 0; j < 8; j++) bits[j] = (v >> j) & 1; draw(); };
    return wrap;
  }
  P.byteEditor = byteEditor;

  /* ---------- 1. niveaux de gris ---------- */
  P.demos['gray-levels'] = function (el) {
    title(el, 'Bits par pixel et niveaux de gris');
    var cv = h('canvas', { width: 512, height: 56, style: 'width:100%;height:56px' });
    var out = h('p', { class: 'big out' });
    function draw(n) {
      var ctx = cv.getContext('2d'), levels = Math.pow(2, n);
      for (var x = 0; x < 512; x++) {
        var lv = Math.floor(x / 512 * levels);
        var g = Math.round(lv / (levels - 1) * 255);
        ctx.fillStyle = 'rgb(' + g + ',' + g + ',' + g + ')';
        ctx.fillRect(x, 0, 1, 56);
      }
      out.textContent = n + ' bit' + (n > 1 ? 's' : '') + ' par pixel = ' + P.fmt(levels) + ' niveaux';
    }
    var sl = P.slider({ label: 'Bits par pixel', min: 1, max: 12, value: 3, oninput: draw });
    el.appendChild(sl); el.appendChild(cv); el.appendChild(out);
    sl.refresh();
  };

  /* ---------- 1. ordre de balayage ---------- */
  P.demos['scan-order'] = function (el) {
    title(el, 'Ordre d\'envoi des pixels');
    var W = 8, Hh = 5, cells = [], pos = 0, timer = null;
    var grid = h('div', { style: 'display:grid;grid-template-columns:repeat(' + W + ',1fr);gap:3px;max-width:360px' });
    for (var i = 0; i < W * Hh; i++) {
      var c = h('div', { class: 'bit static', style: 'min-width:0', text: String(i + 1) });
      cells.push(c); grid.appendChild(c);
    }
    var status = h('p', { class: 'out' });
    function draw() {
      cells.forEach(function (c, i) { c.classList.toggle('one', i < pos); c.classList.toggle('now', i === pos - 1); });
      if (pos === 0) status.textContent = 'Rien n\'est encore envoyé.';
      else status.textContent = 'Dernier pixel envoyé : ligne ' + (Math.floor((pos - 1) / W) + 1) + ', colonne ' + ((pos - 1) % W + 1) + ' (' + pos + ' sur ' + W * Hh + ').';
    }
    function stop() { if (timer) { clearInterval(timer); timer = null; play.textContent = 'Lecture'; } }
    var play = h('button', { type: 'button', class: 'primary', text: 'Lecture' });
    play.addEventListener('click', function () {
      if (timer) { stop(); return; }
      if (pos >= W * Hh) pos = 0;
      play.textContent = 'Pause';
      timer = setInterval(function () { pos += 1; draw(); if (pos >= W * Hh) stop(); }, 140);
    });
    var step = h('button', { type: 'button', text: 'Un pixel' });
    step.addEventListener('click', function () { stop(); if (pos < W * Hh) pos += 1; draw(); });
    var reset = h('button', { type: 'button', text: 'Recommencer' });
    reset.addEventListener('click', function () { stop(); pos = 0; draw(); });
    el.appendChild(grid);
    el.appendChild(h('div', { class: 'row' }, [play, step, reset]));
    el.appendChild(status);
    draw();
  };

  /* ---------- 1. debit necessaire ---------- */
  P.demos['data-rate'] = function (el) {
    title(el, 'Débit d\'une caméra');
    var w = h('input', { type: 'number', min: 1, max: 20000, value: 1024 });
    var hh = h('input', { type: 'number', min: 1, max: 20000, value: 1024 });
    var fps = h('input', { type: 'number', min: 1, max: 100000, value: 30 });
    var bits = h('select');
    [8, 10, 12, 14, 16, 24].forEach(function (b) { bits.appendChild(h('option', { value: b, text: b + ' bits' })); });
    bits.value = '16';
    var out = h('p', { class: 'big out' });
    var holder = h('div', { class: 'scroll' });
    var links = [
      { name: 'UART, 115 200 bauds', bps: 115200 },
      { name: 'I2C rapide, 400 kbit/s', bps: 4e5 },
      { name: 'SPI, environ 50 Mbit/s', bps: 5e7 },
      { name: 'Camera Link Base, 2,04 Gbit/s', bps: 2.04e9 }
    ];
    function draw() {
      var need = (+w.value || 0) * (+hh.value || 0) * (+bits.value) * (+fps.value || 0);
      out.textContent = 'Débit nécessaire : ' + P.rate(need);
      var W = 620, rowH = 30, x0 = 220, x1 = W - 70, lo = 4, hi = 10;
      function X(bps) { var v = Math.log(Math.max(bps, 1)) / Math.LN10; return x0 + (Math.min(Math.max(v, lo), hi) - lo) / (hi - lo) * (x1 - x0); }
      var svg = s('svg', { viewBox: '0 0 ' + W + ' ' + (links.length * rowH + 44), width: W, role: 'img' });
      links.forEach(function (l, i) {
        var y = 8 + i * rowH, ok = l.bps >= need;
        svg.appendChild(s('text', { x: 4, y: y + 15, text: l.name }));
        svg.appendChild(s('rect', { x: x0, y: y + 3, width: Math.max(X(l.bps) - x0, 2), height: 16, rx: 4, class: ok ? 'fok' : 'fbad' }));
        svg.appendChild(s('text', { x: X(l.bps) + 6, y: y + 15, class: 'b', text: ok ? 'suffit' : 'trop lent' }));
      });
      var xn = X(need), yb = 8 + links.length * rowH;
      svg.appendChild(s('line', { class: 'ln', x1: xn, y1: 4, x2: xn, y2: yb + 4 }));
      svg.appendChild(s('text', { x: Math.min(Math.max(xn, x0 + 40), x1 - 10), y: yb + 20, 'text-anchor': 'middle', class: 'b', text: 'besoin : ' + P.rate(need) }));
      svg.appendChild(s('text', { x: x0, y: yb + 34, class: 'mut', text: 'échelle logarithmique : chaque graduation vaut 10 fois la précédente' }));
      P.clear(holder); holder.appendChild(svg);
    }
    [w, hh, fps, bits].forEach(function (i) { i.addEventListener('input', draw); });
    function field(text, input) { return h('label', { style: 'white-space:nowrap' }, [text + ' ', input]); }
    el.appendChild(h('div', { class: 'row' }, [
      field('Largeur', w), field('Hauteur', hh), field('Bits par pixel', bits), field('Images par seconde', fps)
    ]));
    el.appendChild(out); el.appendChild(holder);
    draw();
  };

  /* ---------- 2. serie et parallele ---------- */
  P.demos['serial-parallel'] = function (el) {
    title(el, 'Le même octet, en série puis en parallèle');
    var holder = h('div');
    function draw(v) {
      var bits = [];
      for (var i = 0; i < 8; i++) bits.push((v >> i) & 1);
      P.clear(holder);
      holder.appendChild(h('p', { class: 'small b', text: 'En série : 1 fil, 8 coups d\'horloge' }));
      var clk = []; var data = []; var lab = [];
      bits.forEach(function (b, i) { data.push(b, b); clk.push(0, 1); lab.push('bit ' + i); });
      var sv = P.waveSvg({ lanes: [{ label: 'Horloge', cls: 'sclk', bits: clk }, { label: 'Fil', cls: 's0', bits: data }], slotW: 26, labelW: 70 });
      lab.forEach(function (t, i) { sv.appendChild(s('text', { class: 'mut', x: 70 + (i * 2 + 1) * 26, y: 11, 'text-anchor': 'middle', text: t })); });
      holder.appendChild(h('div', { class: 'scroll' }, sv));
      holder.appendChild(h('p', { class: 'small b', text: 'En parallèle : 8 fils, 1 coup d\'horloge' }));
      var lanes = [{ label: 'Horloge', cls: 'sclk', bits: [0, 1] }];
      bits.forEach(function (b, i) { lanes.push({ label: 'Fil ' + i + ' = ' + b, cls: 's0', bits: [b, b] }); });
      holder.appendChild(h('div', { class: 'scroll' }, P.waveSvg({ lanes: lanes, slotW: 52, laneH: 24, labelW: 70 })));
    }
    el.appendChild(h('p', { class: 'note', text: 'Cliquer sur un bit pour le changer.' }));
    el.appendChild(byteEditor(0xA5, draw));
    el.appendChild(holder);
    draw(0xA5);
  };

  /* ---------- 2. horloge et retard ---------- */
  P.demos['clock-sampling'] = function (el) {
    title(el, 'Lire au bon moment');
    var sent = [1, 0, 1, 1, 0, 0, 1, 0], holder = h('div', { class: 'scroll' }), out = h('p', { class: 'out' });
    function draw(pct) {
      var d = pct / 100, T = 62, x0 = 78, W = x0 + 9 * T, top = 20;
      var svg = s('svg', { viewBox: '0 0 ' + W + ' 168', width: W, role: 'img' });
      /* horloge : front montant au milieu de chaque case */
      var cy1 = top + 6, cy0 = top + 30, dpath = 'M' + x0 + ',' + cy0;
      for (var k = 0; k < 8; k++) dpath += 'H' + (x0 + (k + 0.5) * T) + 'V' + cy1 + 'H' + (x0 + (k + 1) * T) + 'V' + cy0;
      dpath += 'H' + (x0 + 8.5 * T);
      svg.appendChild(s('text', { x: 4, y: top + 22, class: 'b', text: 'Horloge' }));
      svg.appendChild(s('path', { class: 'wave sclk', d: dpath }));
      /* donnees, retardees de d periodes, avec des fronts inclines */
      var y1 = top + 56, y0 = top + 80, slope = 0.1 * T;
      function Y(b) { return b ? y1 : y0; }
      var p = 'M' + x0 + ',' + Y(sent[0]), prev = sent[0];
      for (var i = 0; i < 8; i++) {
        var xs = x0 + (i + d) * T;
        if (i === 0) { p += 'H' + Math.max(xs, x0); }
        if (i > 0 && sent[i] !== prev) p += 'L' + (xs - slope) + ',' + Y(prev) + 'L' + (xs + slope) + ',' + Y(sent[i]);
        prev = sent[i];
      }
      p += 'H' + (x0 + 8.5 * T);
      svg.appendChild(s('text', { x: 4, y: top + 72, class: 'b', text: 'Données' }));
      svg.appendChild(s('path', { class: 'wave s0', d: p }));
      /* lecture a chaque front montant */
      var good = 0, txt = [];
      for (var k2 = 0; k2 < 8; k2++) {
        var xk = x0 + (k2 + 0.5) * T;
        var idx = Math.floor(k2 + 0.5 - d);
        var near = Math.abs(0.5 - d) < 0.1001;
        var a = sent[Math.max(Math.min(Math.floor(k2 + 0.5 - d + 0.11), 7), 0)], b = sent[Math.max(Math.min(Math.floor(k2 + 0.5 - d - 0.11), 7), 0)];
        var unsure = near && a !== b;
        var val = idx < 0 ? sent[0] : sent[Math.min(idx, 7)];
        var ok = !unsure && idx === k2;
        if (ok) good += 1;
        svg.appendChild(s('line', { class: 'dash', x1: xk, y1: top, x2: xk, y2: top + 96 }));
        svg.appendChild(s('circle', { cx: xk, cy: unsure ? (y1 + y0) / 2 : Y(val), r: 4.5, class: ok ? 'fok' : 'fbad' }));
        svg.appendChild(s('text', { x: xk, y: top + 116, 'text-anchor': 'middle', class: 'b ' + (ok ? 'fok' : 'fbad'), text: unsure ? '?' : String(val) }));
        svg.appendChild(s('text', { x: xk, y: top + 134, 'text-anchor': 'middle', class: 'mut', text: String(sent[k2]) }));
        txt.push(unsure ? '?' : val);
      }
      svg.appendChild(s('text', { x: 4, y: top + 116, class: 'b', text: 'Bit lu' }));
      svg.appendChild(s('text', { x: 4, y: top + 134, class: 'mut', text: 'Bit envoyé' }));
      P.clear(holder); holder.appendChild(svg);
      out.textContent = good === 8 ? 'Les 8 bits sont lus correctement.' : (8 - good) + ' bit(s) sur 8 sont faux ou incertains.';
    }
    var sl = P.slider({
      label: 'Retard des données', min: 0, max: 100, step: 5, value: 0,
      format: function (v) { return v + ' % d\'une période'; }, oninput: draw
    });
    el.appendChild(sl); el.appendChild(holder); el.appendChild(out);
    el.appendChild(h('p', { class: 'note', text: 'Le récepteur lit le fil de données à chaque front montant de l\'horloge (traits pointillés).' }));
    sl.refresh();
  };

  /* ---------- 3. paire differentielle ---------- */
  P.demos['diff-pair'] = function (el) {
    var withSwap = el.getAttribute('data-swap') === '1';
    title(el, withSwap ? 'Fils + et - inversés' : 'Une paire différentielle');
    var value = 0xB2, swap = false, holder = h('div', { class: 'scroll' });
    function draw() {
      var bits = [];
      for (var i = 7; i >= 0; i--) bits.push((value >> i) & 1);
      var T = 52, x0 = 96, W = x0 + 8 * T + 8;
      var svg = s('svg', { viewBox: '0 0 ' + W + ' 222', width: W, role: 'img' });
      var yHi = 30, yLo = 74;
      svg.appendChild(s('text', { x: 4, y: 20, class: 'b', text: 'Les deux fils' }));
      svg.appendChild(s('text', { x: 4, y: yHi + 4, class: 'mut', text: '1,375 V' }));
      svg.appendChild(s('text', { x: 4, y: yLo + 4, class: 'mut', text: '1,025 V' }));
      svg.appendChild(s('line', { class: 'dash', x1: x0, y1: (yHi + yLo) / 2, x2: W - 8, y2: (yHi + yLo) / 2 }));
      svg.appendChild(s('text', { x: 4, y: (yHi + yLo) / 2 + 4, class: 'mut', text: '1,2 V' }));
      svg.appendChild(s('path', { class: 'wave s0', d: P.wavePath(bits, x0, yHi, yLo, T) }));
      svg.appendChild(s('path', { class: 'wave sclk', d: P.wavePath(bits.map(function (b) { return 1 - b; }), x0, yHi, yLo, T) }));
      svg.appendChild(s('text', { x: W - 8, y: 20, 'text-anchor': 'end', class: 'f0 b', text: 'fil +' }));
      svg.appendChild(s('text', { x: W - 48, y: 20, 'text-anchor': 'end', class: 'fclk b', text: 'fil -' }));
      var dHi = 112, dLo = 156, got = bits.map(function (b) { return swap ? 1 - b : b; });
      svg.appendChild(s('text', { x: 4, y: 102, class: 'b', text: 'Différence' }));
      svg.appendChild(s('text', { x: 4, y: dHi + 4, class: 'mut', text: '+0,35 V' }));
      svg.appendChild(s('text', { x: 4, y: dLo + 4, class: 'mut', text: '-0,35 V' }));
      svg.appendChild(s('line', { class: 'dash', x1: x0, y1: (dHi + dLo) / 2, x2: W - 8, y2: (dHi + dLo) / 2 }));
      svg.appendChild(s('text', { x: 4, y: (dHi + dLo) / 2 + 4, class: 'mut', text: '0 V' }));
      svg.appendChild(s('path', { class: 'wave s1', d: P.wavePath(got, x0, dHi, dLo, T) }));
      svg.appendChild(s('text', { x: 4, y: 188, class: 'b', text: 'Bit lu' }));
      svg.appendChild(s('text', { x: 4, y: 208, class: 'mut', text: 'Bit envoyé' }));
      got.forEach(function (b, i) {
        var ok = b === bits[i];
        svg.appendChild(s('text', { x: x0 + (i + 0.5) * T, y: 188, 'text-anchor': 'middle', class: 'b ' + (ok ? 'fok' : 'fbad'), text: String(b) }));
        svg.appendChild(s('text', { x: x0 + (i + 0.5) * T, y: 208, 'text-anchor': 'middle', class: 'mut', text: String(bits[i]) }));
      });
      P.clear(holder); holder.appendChild(svg);
    }
    el.appendChild(h('p', { class: 'note', text: 'Cliquer sur un bit pour le changer.' }));
    el.appendChild(byteEditor(value, function (v) { value = v; draw(); }));
    if (withSwap) {
      var box = h('input', { type: 'checkbox', id: 'swap-' + Math.random().toString(36).slice(2) });
      box.addEventListener('change', function () { swap = box.checked; draw(); });
      el.appendChild(h('div', { class: 'row' }, [box, h('label', { for: box.id, text: 'Inverser les fils + et - à l\'arrivée' })]));
    }
    el.appendChild(holder);
    draw();
  };

  /* ---------- 3. bruit ---------- */
  P.demos['noise'] = function (el) {
    title(el, 'Un fil seul contre une paire, avec le même parasite');
    var rnd = P.rng(7), bits = [], N = 16, K = 8;
    for (var i = 0; i < N; i++) bits.push(rnd() < 0.5 ? 0 : 1);
    /* parasite : somme de sinusoides, valeur entre -1 et 1 */
    function noise(t) { return 0.5 * Math.sin(t * 1.7 + 1) + 0.3 * Math.sin(t * 4.3 + 2.2) + 0.2 * Math.sin(t * 9.1 + 0.4); }
    var holder = h('div', { class: 'scroll' }), out = h('p', { class: 'out' });
    function draw(mv) {
      var amp = mv / 1000, T = 36, x0 = 110, W = x0 + N * T + 8;
      var svg = s('svg', { viewBox: '0 0 ' + W + ' 318', width: W, role: 'img' });
      var scale = 60; /* pixels par volt */
      function trace(yMid, fn, cls) {
        var d = '';
        for (var j = 0; j <= N * K; j++) {
          var t = j / K, v = fn(Math.min(Math.floor(t), N - 1), t);
          d += (j ? 'L' : 'M') + (x0 + t * T).toFixed(1) + ',' + (yMid - v * scale).toFixed(1);
        }
        svg.appendChild(s('path', { class: 'wave ' + cls, d: d, style: 'stroke-width:1.6' }));
      }
      /* un seul fil : niveau 1,375 ou 1,025 V, seuil a 1,2 V */
      var m1 = 62;
      svg.appendChild(s('text', { x: 4, y: 16, class: 'b', text: 'Un seul fil' }));
      svg.appendChild(s('line', { class: 'dash', x1: x0, y1: m1, x2: W - 8, y2: m1 }));
      svg.appendChild(s('text', { x: 4, y: m1 + 4, class: 'mut', text: 'seuil 1,2 V' }));
      trace(m1, function (i, t) { return (bits[i] ? 0.175 : -0.175) + amp * noise(t); }, 's2');
      var e1 = 0;
      bits.forEach(function (b, i) {
        var v = (b ? 0.175 : -0.175) + amp * noise(i + 0.5), r = v > 0 ? 1 : 0;
        if (r !== b) e1 += 1;
        svg.appendChild(s('text', { x: x0 + (i + 0.5) * T, y: 128, 'text-anchor': 'middle', class: 'b ' + (r === b ? 'fok' : 'fbad'), text: String(r) }));
      });
      svg.appendChild(s('text', { x: 4, y: 128, class: 'b', text: 'Bit lu' }));
      /* paire : le parasite s'ajoute aux deux fils */
      var m2 = 214;
      svg.appendChild(s('text', { x: 4, y: 166, class: 'b', text: 'Paire différentielle' }));
      trace(m2, function (i, t) { return (bits[i] ? 0.175 : -0.175) + amp * noise(t); }, 's0');
      trace(m2, function (i, t) { return (bits[i] ? -0.175 : 0.175) + amp * noise(t); }, 'sclk');
      svg.appendChild(s('text', { x: 4, y: m2 + 4, class: 'mut', text: 'fils + et -' }));
      svg.appendChild(s('text', { x: 4, y: 280, class: 'b', text: 'Bit lu' }));
      svg.appendChild(s('text', { x: 4, y: 302, class: 'mut', text: 'Bit envoyé' }));
      bits.forEach(function (b, i) {
        svg.appendChild(s('text', { x: x0 + (i + 0.5) * T, y: 280, 'text-anchor': 'middle', class: 'b fok', text: String(b) }));
        svg.appendChild(s('text', { x: x0 + (i + 0.5) * T, y: 302, 'text-anchor': 'middle', class: 'mut', text: String(b) }));
      });
      P.clear(holder); holder.appendChild(svg);
      out.textContent = 'Fil seul : ' + e1 + ' erreur(s) sur ' + N + ' bits. Paire différentielle : 0 erreur.';
    }
    var sl = P.slider({
      label: 'Amplitude du parasite', min: 0, max: 800, step: 20, value: 0,
      format: function (v) { return P.fmt(v / 1000, 2) + ' V'; }, oninput: draw
    });
    el.appendChild(sl); el.appendChild(holder); el.appendChild(out);
    sl.refresh();
  };

  /* ---------- 3. terminaison ---------- */
  P.demos['termination'] = function (el) {
    title(el, 'Le courant, la résistance et la tension');
    var holder = h('div', { class: 'scroll' }), out = h('p', { class: 'out' }), none = false, R = 100;
    function draw() {
      var W = 560, svg = s('svg', { viewBox: '0 0 ' + W + ' 150', width: W, role: 'img' });
      svg.appendChild(s('rect', { class: 'fillbox', x: 10, y: 35, width: 110, height: 80, rx: 8 }));
      svg.appendChild(s('text', { x: 65, y: 70, 'text-anchor': 'middle', class: 'b', text: 'Émetteur' }));
      svg.appendChild(s('text', { x: 65, y: 88, 'text-anchor': 'middle', class: 'mut', text: '3,5 mA' }));
      svg.appendChild(s('rect', { class: 'fillbox', x: 440, y: 35, width: 110, height: 80, rx: 8 }));
      svg.appendChild(s('text', { x: 495, y: 78, 'text-anchor': 'middle', class: 'b', text: 'Récepteur' }));
      svg.appendChild(s('line', { class: 'wave s0', x1: 120, y1: 50, x2: 440, y2: 50 }));
      svg.appendChild(s('line', { class: 'wave sclk', x1: 120, y1: 100, x2: 440, y2: 100 }));
      svg.appendChild(s('text', { x: 240, y: 43, 'text-anchor': 'middle', class: 'mut', text: 'fil + : le courant part' }));
      svg.appendChild(s('text', { x: 240, y: 118, 'text-anchor': 'middle', class: 'mut', text: 'fil - : le courant revient' }));
      svg.appendChild(s('path', { class: 'ln', d: 'M300,46 l10,4 l-10,4' }));
      svg.appendChild(s('path', { class: 'ln', d: 'M310,96 l-10,4 l10,4' }));
      if (!none) {
        svg.appendChild(s('line', { class: 'ln', x1: 400, y1: 50, x2: 400, y2: 60 }));
        svg.appendChild(s('rect', { class: 'fillbox', x: 391, y: 60, width: 18, height: 30, rx: 3 }));
        svg.appendChild(s('line', { class: 'ln', x1: 400, y1: 90, x2: 400, y2: 100 }));
        svg.appendChild(s('text', { x: 386, y: 79, 'text-anchor': 'end', class: 'b', text: R + ' Ω' }));
      } else {
        svg.appendChild(s('text', { x: 400, y: 79, 'text-anchor': 'middle', class: 'fbad b', text: 'rien' }));
      }
      P.clear(holder); holder.appendChild(svg);
      if (none) {
        out.textContent = 'Sans résistance, le courant n\'a pas de chemin : la tension n\'est pas fixée et tout le signal rebondit au bout du câble.';
      } else {
        var mv = 3.5 * R, refl = Math.abs((R - 100) / (R + 100)) * 100;
        out.textContent = '3,5 mA x ' + R + ' Ω = ' + P.fmt(mv) + ' mV entre les deux fils. ' +
          (R === 100 ? 'La résistance est égale à l\'impédance du câble (100 Ω) : rien ne rebondit.'
            : 'Le câble fait 100 Ω : environ ' + P.fmt(refl) + ' % du signal rebondit vers l\'émetteur.');
      }
    }
    var sl = P.slider({ label: 'Résistance', min: 50, max: 200, step: 10, value: 100, format: function (v) { return v + ' Ω'; }, oninput: function (v) { R = v; draw(); } });
    var box = h('input', { type: 'checkbox', id: 'noterm-' + Math.random().toString(36).slice(2) });
    box.addEventListener('change', function () { none = box.checked; draw(); });
    el.appendChild(sl);
    el.appendChild(h('div', { class: 'row' }, [box, h('label', { for: box.id, text: 'Enlever la résistance' })]));
    el.appendChild(holder); el.appendChild(out);
    sl.refresh();
  };

  /* ---------- liaison serie asynchrone ---------- */
  function uartBits(v) {
    var b = [1, 1, 0];
    for (var i = 0; i < 8; i++) b.push((v >> i) & 1);
    b.push(1, 1);
    return b;
  }
  function uartSvg(v, showLabels) {
    var bits = uartBits(v), cells = ['repos', 'repos', 'start'];
    for (var i = 0; i < 8; i++) cells.push(showLabels ? 'bit ' + i : '?');
    cells.push('stop', 'repos');
    var svg = P.waveSvg({ lanes: [{ label: 'Ligne', cls: 's1', bits: bits }], slotW: 44, laneH: 44, labelW: 50, slotLabels: cells });
    if (showLabels) {
      bits.forEach(function (b, i) {
        if (i < 3 || i > 10) return;
        svg.appendChild(s('text', { x: 50 + (i + 0.5) * 44, y: 44, 'text-anchor': 'middle', class: 'b', text: String(b) }));
      });
    }
    return svg;
  }
  P.demos['uart-frame'] = function (el) {
    title(el, 'Un caractère sur la liaison série');
    var input = h('input', { type: 'text', maxlength: 1, value: 'A', size: 2, 'aria-label': 'Caractère' });
    var baud = h('select');
    [9600, 19200, 38400, 57600, 115200].forEach(function (b) { baud.appendChild(h('option', { value: b, text: P.fmt(b) + ' bauds' })); });
    var holder = h('div', { class: 'scroll' }), out = h('p', { class: 'out' });
    function draw() {
      var ch = input.value || 'A', v = ch.charCodeAt(0) & 255;
      P.clear(holder); holder.appendChild(uartSvg(v, true));
      var us = 1e6 / +baud.value;
      out.textContent = 'Le caractère ' + ch + ' vaut ' + v + ' (0x' + v.toString(16).toUpperCase() + '). Un bit dure ' + P.fmt(us, us < 100 ? 1 : 0) +
        ' µs. Les 10 bits prennent ' + P.fmt(us * 10 / 1000, 2) + ' ms.';
    }
    input.addEventListener('input', draw); baud.addEventListener('change', draw);
    el.appendChild(h('div', { class: 'row' }, [h('label', { text: 'Caractère' }), input, h('label', { text: 'Vitesse' }), baud]));
    el.appendChild(holder); el.appendChild(out);
    draw();
  };
  P.demos['uart-decode'] = function (el) {
    title(el, 'Décoder une trame');
    var rnd = P.rng(Date.now() & 0xffff), target = 0, guess = 0;
    var holder = h('div', { class: 'scroll' }), out = h('p', { class: 'out' });
    var chk = el.parentNode.querySelector('.check[data-custom]');
    var editor = byteEditor(0, function (v) { guess = v; out.textContent = 'Valeur choisie : ' + guess + ' (0x' + guess.toString(16).toUpperCase() + ')'; });
    function fresh() {
      do { target = Math.floor(rnd() * 254) + 1; } while (target === 0xFF);
      guess = 0; editor.setValue(0);
      P.clear(holder); holder.appendChild(uartSvg(target, false));
      out.textContent = 'Lire les 8 bits sur le chronogramme, puis régler les cases.';
    }
    var verify = h('button', { type: 'button', class: 'primary', text: 'Vérifier' });
    verify.addEventListener('click', function () {
      if (guess === target) { out.textContent = 'Exact : ' + target + ' (0x' + target.toString(16).toUpperCase() + ').'; P.solve(chk); }
      else {
        var rev = 0; for (var i = 0; i < 8; i++) if ((target >> i) & 1) rev |= 1 << (7 - i);
        out.textContent = guess === rev ? 'Les bits sont à l\'envers : le premier bit reçu est le bit 0, celui de droite.' : 'Pas encore. Le premier bit après le start est le bit 0.';
        P.wrong(chk, 'Pas encore la bonne valeur.');
      }
    });
    var again = h('button', { type: 'button', text: 'Autre trame' });
    again.addEventListener('click', fresh);
    el.appendChild(holder);
    el.appendChild(h('p', { class: 'note', text: 'Cases : bit 7 à gauche, bit 0 à droite.' }));
    el.appendChild(editor);
    el.appendChild(h('div', { class: 'row' }, [verify, again]));
    el.appendChild(out);
    fresh();
  };
})();
