/* Camera Link - demos interactives propres a ce protocole. */
(function () {
  'use strict';
  var P = window.PROTO, h = P.h, s = P.s, cl = P.cl;
  var LANE_CLS = ['s0', 's1', 's2', 's3'];

  function title(el, text) { el.appendChild(h('div', { class: 'd-title', text: text })); }
  function checkOf(el) { return el.parentNode.querySelector('.check[data-custom]'); }
  function uid() { return 'i' + Math.random().toString(36).slice(2); }

  /* ---------- 4. serialiseur 7:1 ---------- */
  P.demos['serializer'] = function (el) {
    title(el, 'Le sérialiseur : 28 bits, 4 paires, 7 cases');
    var rnd = P.rng(42), tx = [], slot = -1, timer = null, cells = [];
    for (var i = 0; i < 28; i++) tx[i] = rnd() < 0.5 ? 0 : 1;
    var rows = h('div'), holder = h('div', { class: 'scroll' }), status = h('p', { class: 'out' });
    cl.lanes.forEach(function (l, k) {
      var row = h('div', { class: 'bits', style: 'margin:.25em 0;align-items:center' });
      row.appendChild(h('span', { class: 'small b rowlab', text: l.name }));
      cells[k] = l.tx.map(function (t) {
        var c = h('div', { class: 'bit g' + k, title: 'Cliquer pour inverser' }, [String(tx[t]), h('small', { text: 'in ' + t })]);
        c.addEventListener('click', function () { tx[t] ^= 1; draw(); });
        row.appendChild(c);
        return c;
      });
      rows.appendChild(row);
    });
    function draw() {
      var lanes = cl.serialize(tx);
      cl.lanes.forEach(function (l, k) {
        l.tx.forEach(function (t, j) {
          cells[k][j].firstChild.nodeValue = String(tx[t]);
          cells[k][j].classList.toggle('one', tx[t] === 1);
          cells[k][j].classList.toggle('now', j === slot);
        });
      });
      var wl = lanes.map(function (b, k) { return { label: cl.lanes[k].name, cls: LANE_CLS[k], bits: b, cells: b.map(String) }; });
      wl.push({ label: 'Xclk', cls: 'sclk', bits: cl.clk });
      P.clear(holder);
      holder.appendChild(P.waveSvg({ lanes: wl, slotW: 46, laneH: 36, labelW: 52, hlSlot: slot, slotLabels: ['1', '2', '3', '4', '5', '6', '7'] }));
      if (slot < 0) status.textContent = 'Une période d\'horloge est coupée en 7 cases. Chaque paire envoie un bit par case.';
      else status.textContent = 'Case ' + (slot + 1) + ' : les 4 paires portent en même temps les entrées ' +
        cl.lanes.map(function (l) { return l.tx[slot]; }).join(', ') + '.';
    }
    function stop() { if (timer) { clearInterval(timer); timer = null; play.textContent = 'Lecture'; } }
    var next = h('button', { type: 'button', text: 'Case suivante' });
    next.addEventListener('click', function () { stop(); slot = slot >= 6 ? 0 : slot + 1; draw(); });
    var play = h('button', { type: 'button', class: 'primary', text: 'Lecture' });
    play.addEventListener('click', function () {
      if (timer) { stop(); return; }
      play.textContent = 'Pause';
      timer = setInterval(function () { slot = slot >= 6 ? 0 : slot + 1; draw(); }, 650);
    });
    var shuffle = h('button', { type: 'button', text: 'Nouveaux bits' });
    shuffle.addEventListener('click', function () { for (var i = 0; i < 28; i++) tx[i] = Math.random() < 0.5 ? 0 : 1; draw(); });
    el.appendChild(h('p', { class: 'note', text: 'Les 28 bits en entrée, rangés par paire et dans l\'ordre d\'envoi. "in 7" veut dire entrée TxIN7 de la puce.' }));
    el.appendChild(rows);
    el.appendChild(h('div', { class: 'row' }, [play, next, shuffle]));
    el.appendChild(holder); el.appendChild(status);
    draw();
  };

  /* ---------- 4. trouver le debut du mot ---------- */
  P.demos['clock-word'] = function (el) {
    title(el, 'Trouver le début d\'un mot');
    var chk = checkOf(el), holder = h('div', { class: 'scroll' }), out = h('p', { class: 'out' }), off = 0, picked = -1, N = 21;
    function draw() {
      var clk = [], d = [], rnd = P.rng(off * 13 + 5);
      for (var i = 0; i < N; i++) { clk.push(cl.clk[(i + off) % 7]); d.push(rnd() < 0.5 ? 0 : 1); }
      var slotW = 30, labelW = 52;
      var svg = P.waveSvg({ lanes: [{ label: 'Xclk', cls: 'sclk', bits: clk }, { label: 'X0', cls: 's0', bits: d }], slotW: slotW, laneH: 40, labelW: labelW });
      if (picked >= 0 && (picked + off) % 7 === 0) {
        svg.insertBefore(s('rect', { class: 'hl', x: labelW + picked * slotW, y: 2, width: Math.min(7, N - picked) * slotW, height: 96, rx: 4 }), svg.firstChild);
      }
      for (var j = 0; j < N; j++) {
        (function (j) {
          var r = s('rect', { x: labelW + j * slotW, y: 0, width: slotW, height: 100, fill: 'transparent', style: 'cursor:pointer' });
          r.addEventListener('click', function () {
            picked = j;
            if ((j + off) % 7 === 0) {
              out.textContent = 'Oui. Le mot commence ici et dure 7 cases (zone surlignée).';
              P.solve(chk);
            } else {
              out.textContent = 'Non. Repérer le front montant de l\'horloge, puis avancer de 2 cases.';
              P.wrong(chk, 'Ce n\'est pas la première case d\'un mot.');
            }
            draw();
          });
          svg.appendChild(r);
        })(j);
      }
      P.clear(holder); holder.appendChild(svg);
    }
    function fresh() { off = 1 + Math.floor(Math.random() * 6); picked = -1; out.textContent = 'Cliquer sur la première case d\'un mot.'; draw(); }
    var again = h('button', { type: 'button', text: 'Autre signal' });
    again.addEventListener('click', fresh);
    el.appendChild(holder); el.appendChild(h('div', { class: 'row' }, [again])); el.appendChild(out);
    fresh();
  };

  /* ---------- 4. une periode d'horloge par mot ---------- */
  P.demos['clock-period'] = function (el) {
    title(el, 'La même horloge, découpée de deux façons');
    var holder = h('div', { class: 'scroll' }), out = h('p', { class: 'out' }), N = 21, slotW = 28, labelW = 52;
    function draw(byPeriod) {
      var clk = [], i;
      for (i = 0; i < N; i++) clk.push(cl.clk[i % 7]);
      var svg = P.waveSvg({ lanes: [{ label: 'Xclk', cls: 'sclk', bits: clk }], slotW: slotW, laneH: 48, labelW: labelW, top: 36 });
      var first = svg.firstChild;
      /* bande de fond des cases a (comprise) a b (exclue) */
      function band(a, b, k, text) {
        svg.insertBefore(s('rect', { x: labelW + a * slotW, y: 16, width: (b - a) * slotW, height: 70, rx: 4, style: 'fill:var(--' + (k % 2 ? 'surface-2' : 'accent-soft') + ')' }), first);
        if (text) svg.appendChild(s('text', { x: labelW + (a + b) / 2 * slotW, y: 12, 'text-anchor': 'middle', class: 'b', text: text }));
      }
      if (byPeriod) { band(0, 5, 1, ''); band(5, 12, 0, 'une période'); band(12, 19, 1, 'une période'); band(19, 21, 0, ''); }
      else { band(0, 7, 0, 'mot 1'); band(7, 14, 1, 'mot 2'); band(14, 21, 0, 'mot 3'); }
      for (i = 0; i < N; i++) svg.appendChild(s('text', { class: 'mut', x: labelW + (i + 0.5) * slotW, y: 31, 'text-anchor': 'middle', text: String(i % 7 + 1) }));
      P.clear(holder); holder.appendChild(svg);
      out.textContent = byPeriod
        ? 'Découpée par périodes, l\'horloge est simple : un front montant, 4 cases hautes, puis 3 cases basses. Une période dure 7 cases, comme un mot, mais elle commence 2 cases plus tôt.'
        : 'Découpée par mots, l\'horloge semble faire deux petites impulsions : la fin d\'un niveau haut (cases 1 et 2) et le début du suivant (cases 6 et 7). Ce sont deux moitiés du même niveau haut.';
    }
    el.appendChild(P.buttons([{ label: 'Découper par mots' }, { label: 'Découper par périodes' }], function (it, i) { draw(i === 1); }, 0));
    el.appendChild(holder); el.appendChild(out);
    el.appendChild(h('p', { class: 'note', text: 'Les chiffres sont les numéros de case dans chaque mot. Le signal est le même dans les deux vues : seul le découpage change.' }));
  };

  /* ---------- 4. vitesses ---------- */
  P.demos['clock-rate'] = function (el) {
    title(el, 'Horloge pixel et débits');
    var kv = h('div', { class: 'kv' });
    function item(k, v) { return h('div', null, [h('div', { class: 'k', text: k }), h('div', { class: 'v', text: v })]); }
    function draw(f) {
      var bit = 1000 / (7 * f);
      P.clear(kv);
      kv.appendChild(item('Pixels par seconde', P.fmt(f) + ' millions'));
      kv.appendChild(item('Débit sur une paire (7 x)', P.fmt(7 * f) + ' Mbit/s'));
      kv.appendChild(item('Débit total (28 x)', P.rate(28 * f * 1e6)));
      kv.appendChild(item('Débit vidéo (24 x)', P.rate(24 * f * 1e6)));
      kv.appendChild(item('Durée d\'un bit', P.fmt(bit, 2) + ' ns'));
      kv.appendChild(item('Longueur d\'un bit dans le câble', 'environ ' + P.fmt(bit * 20) + ' cm'));
    }
    var sl = P.slider({ label: 'Horloge pixel', min: 20, max: 85, step: 1, value: 40, format: function (v) { return v + ' MHz'; }, oninput: draw });
    el.appendChild(sl); el.appendChild(kv);
    el.appendChild(h('p', { class: 'note', text: 'La plage 20 à 85 MHz est celle des puces DS90CR287 et DS90CR288A. Dans un câble, le signal avance d\'environ 20 cm par nanoseconde.' }));
    sl.refresh();
  };

  /* ---------- 5. les 28 bits ---------- */
  P.demos['ports'] = function (el) {
    title(el, 'Où voyage chaque bit');
    var info = h('p', { class: 'out', text: 'Cliquer sur un bit pour voir sur quelle paire il voyage.' }), all = [];
    function group(label, list) {
      var row = h('div', { class: 'bits', style: 'margin:.3em 0;align-items:center' });
      row.appendChild(h('span', { class: 'small b rowlab', text: label }));
      list.forEach(function (t) {
        var w = cl.where[t];
        var c = h('div', { class: 'bit g' + w.lane }, [cl.name[t], h('small', { text: 'in ' + t })]);
        c.addEventListener('click', function () {
          all.forEach(function (o) { o.el.classList.remove('now'); });
          c.classList.add('now');
          info.textContent = cl.name[t] + ' : entrée TxIN' + t + ', paire ' + cl.lanes[w.lane].name + ', case ' + (w.slot + 1) + ' sur 7.';
        });
        all.push({ el: c, lane: w.lane });
        row.appendChild(c);
      });
      return row;
    }
    var pick = P.buttons(['Toutes', 'X0', 'X1', 'X2', 'X3'], function (it, i) {
      all.forEach(function (o) { o.el.classList.toggle('off', i > 0 && o.lane !== i - 1); });
    }, 0);
    el.appendChild(h('p', { class: 'note', text: 'Montrer seulement les bits d\'une paire :' }));
    el.appendChild(pick);
    el.appendChild(group('Port A', cl.portA));
    el.appendChild(group('Port B', cl.portB));
    el.appendChild(group('Port C', cl.portC));
    el.appendChild(group('Synchro', [cl.LVAL, cl.FVAL, cl.DVAL, cl.SPARE]));
    el.appendChild(info);
    el.appendChild(h('p', { class: 'note', text: 'Le trait de couleur sous chaque case indique la paire : X0, X1, X2 ou X3.' }));
  };

  /* ---------- 5. formats de pixel ---------- */
  P.demos['pixel-format'] = function (el) {
    title(el, 'Ranger un pixel dans les ports');
    var formats = [
      { label: '8 bits', n: 8 }, { label: '10 bits', n: 10 }, { label: '12 bits', n: 12 },
      { label: '14 bits', n: 14 }, { label: '16 bits', n: 16 }, { label: 'RGB 24 bits', n: 24 }
    ];
    var fmt = formats[2], value = 2748, color = '#3f8fd0';
    var grid = h('div'), out = h('p', { class: 'out' }), ctl = h('div');
    function bitOf(port, i) {
      /* renvoie { label, v } ou null si le bit n'est pas utilise */
      if (fmt.n === 24) {
        var c = parseInt(color.slice(1), 16), comp = port === 0 ? (c >> 16) & 255 : port === 1 ? (c >> 8) & 255 : c & 255;
        return { label: 'RGB'[port] + i, v: (comp >> i) & 1 };
      }
      var idx = port === 0 ? i : port === 1 ? 8 + i : -1;
      if (idx < 0 || idx >= fmt.n) return null;
      return { label: 'bit ' + idx, v: (value >> idx) & 1 };
    }
    function draw() {
      P.clear(grid);
      ['A', 'B', 'C'].forEach(function (name, port) {
        var row = h('div', { class: 'bits', style: 'margin:.3em 0;align-items:center' });
        row.appendChild(h('span', { class: 'small b rowlab', text: 'Port ' + name }));
        for (var i = 7; i >= 0; i--) {
          var b = bitOf(port, i);
          row.appendChild(h('div', { class: 'bit static' + (b ? (b.v ? ' one' : '') : ' off') }, [b ? String(b.v) : '-', h('small', { text: name + i + (b ? ' = ' + b.label : '') })]));
        }
        grid.appendChild(row);
      });
      if (fmt.n === 24) out.textContent = 'Rouge sur le port A, vert sur le port B, bleu sur le port C.';
      else out.textContent = 'Valeur ' + P.fmt(value) + ' sur ' + P.fmt(Math.pow(2, fmt.n) - 1) + '. Les 8 bits de poids faible vont sur le port A' +
        (fmt.n > 8 ? ', les ' + (fmt.n - 8) + ' bits de poids fort sur B0 à B' + (fmt.n - 9) + '.' : '.');
    }
    function controls() {
      P.clear(ctl);
      if (fmt.n === 24) {
        var ci = h('input', { type: 'color', value: color, 'aria-label': 'Couleur du pixel' });
        ci.addEventListener('input', function () { color = ci.value; draw(); });
        ctl.appendChild(h('div', { class: 'row' }, [h('label', { text: 'Couleur du pixel' }), ci]));
      } else {
        var max = Math.pow(2, fmt.n) - 1;
        value = Math.min(value, max);
        var sl = P.slider({ label: 'Valeur du pixel', min: 0, max: max, step: 1, value: value, format: function (v) { return P.fmt(v); }, oninput: function (v) { value = v; draw(); } });
        ctl.appendChild(sl); sl.refresh();
      }
    }
    el.appendChild(P.buttons(formats, function (f) { fmt = f; if (fmt.n !== 24) value = Math.round((Math.pow(2, fmt.n) - 1) * 0.67); controls(); draw(); }, 2));
    el.appendChild(ctl); el.appendChild(grid); el.appendChild(out);
    el.appendChild(h('p', { class: 'note', text: 'Une case avec un tiret est un bit non utilisé par ce format (un seul pixel par coup d\'horloge).' }));
  };

  /* ---------- 5. FVAL et LVAL ---------- */
  var FACE = [
    [40, 40, 210, 210, 210, 210, 40, 40],
    [40, 210, 40, 210, 210, 40, 210, 40],
    [40, 210, 210, 210, 210, 210, 210, 40],
    [40, 210, 40, 40, 40, 40, 210, 40],
    [40, 40, 210, 210, 210, 210, 40, 40]
  ];
  function buildCycles(img, lead, gap) {
    var cyc = [], i, x, y;
    for (i = 0; i < lead; i++) cyc.push({ f: 0, l: 0 });
    for (y = 0; y < img.length; y++) {
      for (x = 0; x < img[y].length; x++) cyc.push({ f: 1, l: 1, v: img[y][x], x: x, y: y });
      if (y < img.length - 1) for (i = 0; i < gap; i++) cyc.push({ f: 1, l: 0 });
    }
    for (i = 0; i < lead; i++) cyc.push({ f: 0, l: 0 });
    return cyc;
  }
  P.demos['frame-timing'] = function (el) {
    title(el, 'Une image de 8 x 5 pixels, coup d\'horloge par coup d\'horloge');
    var cyc = buildCycles(FACE, 3, 2), pos = 0, timer = null;
    var holder = h('div', { class: 'scroll' }), status = h('p', { class: 'out' });
    var grid = h('div', { style: 'display:grid;grid-template-columns:repeat(8,22px);gap:2px' }), px = [];
    for (var i = 0; i < 40; i++) { var c = h('div', { style: 'width:22px;height:22px;border-radius:3px;border:1px solid var(--border)' }); px.push(c); grid.appendChild(c); }
    function draw() {
      var slotW = 13, labelW = 58, top = 8, laneH = 34, W = labelW + cyc.length * slotW + 8, H = top + 3 * laneH + 10;
      var svg = s('svg', { viewBox: '0 0 ' + W + ' ' + H, width: W, role: 'img' });
      if (pos > 0) svg.appendChild(s('rect', { class: 'hl', x: labelW + (pos - 1) * slotW, y: 2, width: slotW, height: H - 4, rx: 3 }));
      for (var k = 0; k <= cyc.length; k++) svg.appendChild(s('line', { class: 'thin', x1: labelW + k * slotW, y1: top, x2: labelW + k * slotW, y2: H - 6 }));
      [['FVAL', 'f', 's2'], ['LVAL', 'l', 's1']].forEach(function (d, n) {
        var y0 = top + n * laneH;
        svg.appendChild(s('text', { x: 4, y: y0 + laneH / 2 + 4, class: 'b', text: d[0] }));
        svg.appendChild(s('path', { class: 'wave ' + d[2], d: P.wavePath(cyc.map(function (c) { return c[d[1]]; }), labelW, y0 + 6, y0 + laneH - 8, slotW) }));
      });
      var yd = top + 2 * laneH;
      svg.appendChild(s('text', { x: 4, y: yd + laneH / 2 + 4, class: 'b', text: 'Port A' }));
      cyc.forEach(function (c, k) {
        if (c.l) svg.appendChild(s('rect', { x: labelW + k * slotW + 1, y: yd + 6, width: slotW - 2, height: laneH - 14, rx: 2, fill: 'rgb(' + c.v + ',' + c.v + ',' + c.v + ')', stroke: 'var(--border)' }));
        else svg.appendChild(s('line', { class: 'dash', x1: labelW + k * slotW + 2, y1: yd + laneH / 2, x2: labelW + (k + 1) * slotW - 2, y2: yd + laneH / 2 }));
      });
      P.clear(holder); holder.appendChild(svg);
      px.forEach(function (c) { c.style.background = 'transparent'; });
      for (var j = 0; j < pos; j++) if (cyc[j].l) px[cyc[j].y * 8 + cyc[j].x].style.background = 'rgb(' + cyc[j].v + ',' + cyc[j].v + ',' + cyc[j].v + ')';
      var cur = pos > 0 ? cyc[pos - 1] : null;
      if (!cur) status.textContent = 'Avancer d\'un coup d\'horloge pour commencer.';
      else if (!cur.f) status.textContent = 'FVAL = 0 : aucune image en cours. Le récepteur attend.';
      else if (!cur.l) status.textContent = 'FVAL = 1 et LVAL = 0 : pause entre deux lignes. Le récepteur ignore les données.';
      else status.textContent = 'LVAL = 1 : pixel valide. Ligne ' + (cur.y + 1) + ', colonne ' + (cur.x + 1) + ', valeur ' + cur.v + '.';
    }
    function stop() { if (timer) { clearInterval(timer); timer = null; play.textContent = 'Lecture'; } }
    var play = h('button', { type: 'button', class: 'primary', text: 'Lecture' });
    play.addEventListener('click', function () {
      if (timer) { stop(); return; }
      if (pos >= cyc.length) pos = 0;
      play.textContent = 'Pause';
      timer = setInterval(function () { pos += 1; draw(); if (pos >= cyc.length) stop(); }, 130);
    });
    var step = h('button', { type: 'button', text: 'Un coup d\'horloge' });
    step.addEventListener('click', function () { stop(); if (pos < cyc.length) pos += 1; draw(); });
    var reset = h('button', { type: 'button', text: 'Recommencer' });
    reset.addEventListener('click', function () { stop(); pos = 0; draw(); });
    el.appendChild(h('div', { class: 'row' }, [play, step, reset]));
    el.appendChild(holder);
    el.appendChild(h('div', { class: 'row', style: 'align-items:flex-start' }, [h('div', null, [h('div', { class: 'small muted', text: 'Image reconstruite par le récepteur' }), grid]), h('div', { class: 'grow' }, status)]));
    draw();
  };

  /* ---------- 5. jouer le recepteur ---------- */
  P.demos['frame-exercise'] = function (el) {
    title(el, 'Jouer le récepteur');
    var chk = checkOf(el), holder = h('div', { class: 'scroll' }), out = h('p', { class: 'out' }), Wd = 0, Hd = 0;
    var inL = h('input', { type: 'number', min: 0, max: 99, 'aria-label': 'Lignes' }), inP = h('input', { type: 'number', min: 0, max: 99, 'aria-label': 'Pixels par ligne' });
    function fresh() {
      Wd = 3 + Math.floor(Math.random() * 7); Hd = 2 + Math.floor(Math.random() * 4);
      var img = [], y, x;
      for (y = 0; y < Hd; y++) { img.push([]); for (x = 0; x < Wd; x++) img[y].push(0); }
      var cyc = buildCycles(img, 2 + Math.floor(Math.random() * 2), 1 + Math.floor(Math.random() * 3));
      P.clear(holder);
      holder.appendChild(P.waveSvg({
        lanes: [{ label: 'FVAL', cls: 's2', bits: cyc.map(function (c) { return c.f; }) }, { label: 'LVAL', cls: 's1', bits: cyc.map(function (c) { return c.l; }) }],
        slotW: 14, laneH: 36, labelW: 52, top: 8
      }));
      inL.value = ''; inP.value = '';
      out.textContent = 'Chaque case entre deux traits fins est un coup d\'horloge.';
    }
    var verify = h('button', { type: 'button', class: 'primary', text: 'Vérifier' });
    verify.addEventListener('click', function () {
      var l = +inL.value, p = +inP.value;
      if (l === Hd && p === Wd) { out.textContent = 'Exact : ' + Hd + ' lignes de ' + Wd + ' pixels, soit ' + Hd * Wd + ' pixels.'; P.solve(chk); }
      else {
        out.textContent = (l !== Hd ? 'Le nombre de lignes est le nombre de fois où LVAL monte pendant que FVAL = 1. ' : '') +
          (p !== Wd ? 'Le nombre de pixels par ligne est le nombre de coups d\'horloge pendant que LVAL = 1.' : '');
        P.wrong(chk, 'Pas encore.');
      }
    });
    var again = h('button', { type: 'button', text: 'Autre image' });
    again.addEventListener('click', fresh);
    el.appendChild(holder);
    el.appendChild(h('div', { class: 'row' }, [h('label', { text: 'Lignes' }), inL, h('label', { text: 'Pixels par ligne' }), inP, verify, again]));
    el.appendChild(out);
    fresh();
  };

  /* ---------- 6. declenchement ---------- */
  P.demos['trigger'] = function (el) {
    title(el, 'Déclencher une image avec une ligne CC');
    var N = 30, pos = 0, timer = null, holder = h('div', { class: 'scroll' }), status = h('p', { class: 'out' });
    function lane(a, b) { var r = []; for (var i = 0; i < N; i++) r.push(i >= a && i < b && i < pos ? 1 : 0); return r; }
    function draw() {
      P.clear(holder);
      holder.appendChild(P.waveSvg({
        lanes: [{ label: 'CC1', cls: 's2', bits: lane(3, 5) }, { label: 'Exposition', cls: 's3', bits: lane(5, 13) }, { label: 'FVAL', cls: 's1', bits: lane(14, 27) }],
        slotW: 18, laneH: 36, labelW: 82, top: 8, hlSlot: pos > 0 && pos <= N ? pos - 1 : null
      }));
      if (pos === 0) status.textContent = 'La caméra attend.';
      else if (pos <= 3) status.textContent = 'Le frame grabber n\'a encore rien demandé.';
      else if (pos <= 5) status.textContent = 'Le frame grabber envoie une impulsion sur CC1.';
      else if (pos <= 13) status.textContent = 'La caméra expose son capteur.';
      else if (pos <= 14) status.textContent = 'La caméra lit son capteur.';
      else if (pos <= 27) status.textContent = 'La caméra envoie l\'image : FVAL = 1.';
      else status.textContent = 'Image envoyée. La caméra attend la prochaine impulsion.';
    }
    var go = h('button', { type: 'button', class: 'primary', text: 'Envoyer une impulsion sur CC1' });
    go.addEventListener('click', function () {
      if (timer) clearInterval(timer);
      pos = 0;
      timer = setInterval(function () { pos += 1; draw(); if (pos >= N) { clearInterval(timer); timer = null; } }, 110);
    });
    el.appendChild(h('div', { class: 'row' }, [go])); el.appendChild(holder); el.appendChild(status);
    el.appendChild(h('p', { class: 'note', text: 'Exemple courant. Le standard ne fixe pas le rôle de CC1 à CC4 : c\'est le manuel de la caméra qui le dit.' }));
    draw();
  };

  /* ---------- 7. compter les paires ---------- */
  var GRP_FILL = { data: 'var(--c0)', clk: 'var(--cclk)', cc: 'var(--c2)', ser: 'var(--c1)', shield: 'var(--muted)' };
  P.demos['pair-count'] = function (el) {
    title(el, 'Les 26 fils du câble');
    var list = [
      { key: 'data', label: 'Données vidéo', txt: '4 paires (X0, X1, X2, X3) = 8 fils' },
      { key: 'clk', label: 'Horloge', txt: '1 paire (Xclk) = 2 fils' },
      { key: 'cc', label: 'Commande', txt: '4 paires (CC1 à CC4) = 8 fils' },
      { key: 'ser', label: 'Liaison série', txt: '2 paires (SerTC, SerTFG) = 4 fils' },
      { key: 'shield', label: 'Blindage', txt: '4 broches reliées au blindage' }
    ];
    var dots = h('div', { style: 'display:flex;flex-wrap:wrap;gap:5px;margin:.6em 0' }), items = [], out = h('p', { class: 'out' });
    list.forEach(function (g) {
      var n = cl.pins.filter(function (p) { return p.grp === g.key; }).length;
      for (var i = 0; i < n; i++) {
        var d = h('span', { style: 'width:18px;height:18px;border-radius:50%;display:inline-block;background:' + GRP_FILL[g.key] + (i % 2 === 1 && g.key !== 'shield' ? ';margin-right:7px' : '') });
        items.push({ el: d, key: g.key }); dots.appendChild(d);
      }
    });
    el.appendChild(P.buttons([{ label: 'Tout' }].concat(list), function (g, i) {
      items.forEach(function (o) { o.el.style.opacity = i === 0 || o.key === g.key ? 1 : 0.2; });
      out.textContent = i === 0 ? 'Un rond = un fil. Deux ronds collés = une paire.' : g.txt + '.';
    }, 0));
    el.appendChild(dots); el.appendChild(out);
  };

  /* ---------- 7. connecteur ---------- */
  P.demos['connector'] = function (el) {
    title(el, 'Le connecteur à 26 broches');
    var side = 'cam', sel = null, grp = null, holder = h('div', { class: 'scroll' }), info = h('p', { class: 'out' });
    function byPin(n) { return cl.pins.filter(function (p) { return p[side] === n; })[0]; }
    function mate(p) { return p.pair ? cl.pins.filter(function (q) { return q.pair === p.pair && q !== p; })[0] : null; }
    function draw() {
      var W = 600, svg = s('svg', { viewBox: '0 0 ' + W + ' 150', width: W, role: 'img' });
      svg.appendChild(s('path', { class: 'softbox', d: 'M30,22 H570 a10,10 0 0 1 10,10 L566,118 a10,10 0 0 1 -10,10 H44 a10,10 0 0 1 -10,-10 L20,32 a10,10 0 0 1 10,-10 Z' }));
      var selP = sel ? byPin(sel) : null, mt = selP ? mate(selP) : null;
      for (var n = 1; n <= 26; n++) {
        (function (n) {
          var p = byPin(n), row = n <= 13 ? 0 : 1, col = (n - 1) % 13;
          var x = 60 + col * 40, y = row === 0 ? 55 : 100;
          var cls = 'pin' + (sel === n ? ' sel' : '') + (mt && mt[side] === n ? ' mate' : '') + (grp && p.grp !== grp ? ' dim' : '');
          var g = s('g', { class: cls, tabindex: 0, role: 'button', 'aria-label': 'Broche ' + n + ', ' + p.sig });
          g.appendChild(s('circle', { cx: x, cy: y, r: 14, style: 'fill:color-mix(in srgb, ' + GRP_FILL[p.grp] + ' 28%, var(--surface))' }));
          g.appendChild(s('text', { x: x, y: y + 4, 'text-anchor': 'middle', class: 'b', text: String(n) }));
          function pick() { sel = n; draw(); }
          g.addEventListener('click', pick);
          g.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } });
          svg.appendChild(g);
        })(n);
      }
      P.clear(holder); holder.appendChild(svg);
      if (!selP) { info.textContent = 'Cliquer sur une broche.'; return; }
      var other = side === 'cam' ? 'fg' : 'cam';
      info.textContent = 'Broche ' + sel + ' : ' + selP.sig + '. ' + cl.groups[selP.grp].label + ', ' + cl.groups[selP.grp].dir + '.' +
        (mt ? ' L\'autre fil de la paire est la broche ' + mt[side] + ' (' + mt.sig + ', entourée en vert).' : '') +
        ' Côté ' + (other === 'fg' ? 'frame grabber' : 'caméra') + ', ce signal est sur la broche ' + selP[other] + '.';
    }
    el.appendChild(P.buttons([{ label: 'Connecteur de la caméra', v: 'cam' }, { label: 'Connecteur du frame grabber', v: 'fg' }], function (it) { side = it.v; draw(); }, 0));
    var keys = ['data', 'clk', 'cc', 'ser', 'shield'];
    var items = [{ label: 'Tout', v: null }].concat(keys.map(function (k) { return { label: cl.groups[k].label, v: k }; }));
    var legend = P.buttons(items, function (it) { grp = it.v; draw(); }, 0);
    Array.prototype.forEach.call(legend.children, function (b, i) {
      if (i > 0) b.insertBefore(h('span', { class: 'swatch', style: 'background:' + GRP_FILL[keys[i - 1]] }), b.firstChild);
    });
    el.appendChild(legend); el.appendChild(holder); el.appendChild(info);
    el.appendChild(h('p', { class: 'note', text: 'Vue de face du connecteur. Rangée du haut : broches 1 à 13. Rangée du bas : broches 14 à 26.' }));
  };

  /* ---------- 7. configurations ---------- */
  P.demos['configs'] = function (el) {
    title(el, 'Les configurations');
    var list = [
      { label: 'Lite', ports: 'A, B', bits: 10, chips: 1, conn: 1, mo: 100 },
      { label: 'Base', ports: 'A, B, C', bits: 24, chips: 1, conn: 1, mo: 255 },
      { label: 'Medium', ports: 'A à F', bits: 48, chips: 2, conn: 2, mo: 510 },
      { label: 'Full', ports: 'A à H', bits: 64, chips: 3, conn: 2, mo: 680 },
      { label: '80 bits', ports: 'A à J', bits: 80, chips: 3, conn: 2, mo: 850 }
    ];
    var kv = h('div', { class: 'kv' }), holder = h('div', { class: 'scroll' });
    function item(k, v) { return h('div', null, [h('div', { class: 'k', text: k }), h('div', { class: 'v', text: v })]); }
    el.appendChild(P.buttons(list, function (c) {
      P.clear(kv);
      kv.appendChild(item('Puces Channel Link', String(c.chips)));
      kv.appendChild(item('Câbles', String(c.conn)));
      kv.appendChild(item('Ports', c.ports));
      kv.appendChild(item('Bits de données, au plus', String(c.bits)));
      kv.appendChild(item('Débit, au plus', c.mo + ' Mo/s'));
      var W = 520, svg = s('svg', { viewBox: '0 0 ' + W + ' 110', width: W, role: 'img' });
      svg.appendChild(s('rect', { class: 'fillbox', x: 10, y: 10, width: 120, height: 90, rx: 8 }));
      svg.appendChild(s('text', { x: 70, y: 28, 'text-anchor': 'middle', class: 'b', text: 'Caméra' }));
      svg.appendChild(s('rect', { class: 'fillbox', x: 390, y: 10, width: 120, height: 90, rx: 8 }));
      svg.appendChild(s('text', { x: 450, y: 28, 'text-anchor': 'middle', class: 'b', text: 'Frame grabber' }));
      for (var i = 0; i < c.chips; i++) {
        var y = 36 + i * 20;
        svg.appendChild(s('rect', { class: 'softbox', x: 84, y: y, width: 40, height: 16, rx: 3 }));
        svg.appendChild(s('text', { x: 104, y: y + 12, 'text-anchor': 'middle', text: 'XYZ'[i] }));
        svg.appendChild(s('rect', { class: 'softbox', x: 396, y: y, width: 40, height: 16, rx: 3 }));
        svg.appendChild(s('text', { x: 416, y: y + 12, 'text-anchor': 'middle', text: 'XYZ'[i] }));
      }
      for (var j = 0; j < c.conn; j++) {
        var yy = c.conn === 1 ? 55 : 44 + j * 30;
        svg.appendChild(s('line', { class: 'wave sacc', x1: 130, y1: yy, x2: 390, y2: yy, style: 'stroke-width:5' }));
        svg.appendChild(s('text', { x: 260, y: yy - 7, 'text-anchor': 'middle', class: 'mut', text: 'câble ' + (j + 1) }));
      }
      P.clear(holder); holder.appendChild(svg);
    }, 1));
    el.appendChild(kv); el.appendChild(holder);
    el.appendChild(h('p', { class: 'note', text: 'X, Y, Z : les puces Channel Link. Chaque puce ajoute 4 paires de données et 1 paire d\'horloge.' }));
  };

  /* ---------- 8. deux facons de recevoir ---------- */
  P.demos['fpga-options'] = function (el) {
    title(el, 'Deux façons de recevoir la vidéo');
    var holder = h('div', { class: 'scroll' }), kv = h('div', { class: 'kv' }), out = h('div');
    function item(k, v) { return h('div', null, [h('div', { class: 'k', text: k }), h('div', { class: 'v', text: v })]); }
    function draw(direct) {
      var W = 600, svg = s('svg', { viewBox: '0 0 ' + W + ' 120', width: W, role: 'img' });
      svg.appendChild(s('rect', { class: 'fillbox', x: 8, y: 25, width: 90, height: 70, rx: 8 }));
      svg.appendChild(s('text', { x: 53, y: 64, 'text-anchor': 'middle', class: 'b', text: 'Caméra' }));
      svg.appendChild(s('rect', { class: 'fillbox', x: 470, y: 15, width: 122, height: 90, rx: 8 }));
      svg.appendChild(s('text', { x: 531, y: 50, 'text-anchor': 'middle', class: 'b', text: 'FPGA' }));
      if (direct) {
        svg.appendChild(s('line', { class: 'wave sacc', x1: 98, y1: 60, x2: 470, y2: 60, style: 'stroke-width:5' }));
        svg.appendChild(s('text', { x: 284, y: 50, 'text-anchor': 'middle', text: '5 paires LVDS (4 données + horloge)' }));
        svg.appendChild(s('text', { x: 531, y: 70, 'text-anchor': 'middle', class: 'mut', text: 'entrées LVDS' }));
        svg.appendChild(s('text', { x: 531, y: 86, 'text-anchor': 'middle', class: 'mut', text: '+ logique 7:1' }));
      } else {
        svg.appendChild(s('line', { class: 'wave sacc', x1: 98, y1: 60, x2: 220, y2: 60, style: 'stroke-width:5' }));
        svg.appendChild(s('text', { x: 159, y: 50, 'text-anchor': 'middle', text: '5 paires LVDS' }));
        svg.appendChild(s('rect', { class: 'fillbox', x: 220, y: 25, width: 110, height: 70, rx: 8 }));
        svg.appendChild(s('text', { x: 275, y: 56, 'text-anchor': 'middle', class: 'b', text: 'DS90CR288A' }));
        svg.appendChild(s('text', { x: 275, y: 74, 'text-anchor': 'middle', class: 'mut', text: 'récepteur' }));
        for (var i = 0; i < 7; i++) svg.appendChild(s('line', { class: 'thin', x1: 330, y1: 36 + i * 8, x2: 470, y2: 36 + i * 8, style: 'stroke:var(--text)' }));
        svg.appendChild(s('text', { x: 400, y: 26, 'text-anchor': 'middle', text: '28 fils + horloge, 3,3 V' }));
        svg.appendChild(s('text', { x: 531, y: 72, 'text-anchor': 'middle', class: 'mut', text: 'entrées simples' }));
      }
      P.clear(holder); holder.appendChild(svg);
      P.clear(kv);
      kv.appendChild(item('Broches du FPGA pour la vidéo', direct ? '10 (5 paires)' : '29 (28 + horloge)'));
      kv.appendChild(item('Puce en plus sur la carte', direct ? 'aucune' : '1 (56 broches)'));
      kv.appendChild(item('Signaux rapides sur le PCB', direct ? '5 paires jusqu\'au FPGA' : '5 paires jusqu\'à la puce'));
      kv.appendChild(item('Travail dans le FPGA', direct ? 'désérialiser et aligner les mots' : 'lire 28 bits à chaque front d\'horloge'));
      P.clear(out);
      out.appendChild(h('p', { class: 'note', text: direct
        ? 'Moins de pièces et moins de broches, mais le FPGA doit avoir des entrées LVDS et retrouver lui-même le début de chaque mot.'
        : 'La puce fait tout le travail rapide. Le FPGA reçoit des signaux ordinaires, mais il lui faut 29 broches libres.' }));
    }
    el.appendChild(P.buttons([{ label: 'Avec une puce récepteur', v: false }, { label: 'Directement dans le FPGA', v: true }], function (it) { draw(it.v); }, 0));
    el.appendChild(holder); el.appendChild(kv); el.appendChild(out);
  };

  /* ---------- 8. sens des 11 paires ---------- */
  P.demos['directions'] = function (el) {
    title(el, 'Entrée ou sortie du FPGA ?');
    var chk = checkOf(el), out = h('p', { class: 'out' }), rows = [];
    var table = h('table'), tb = h('tbody');
    table.appendChild(h('thead', null, h('tr', null, [h('th', { text: 'Paire' }), h('th', { text: 'Rôle' }), h('th', { text: 'Vu du FPGA' }), h('th', { text: 'Résistance de 100 Ω' })])));
    cl.pairs.forEach(function (p) {
      var sel = h('select', { 'aria-label': 'Sens de ' + p.name });
      sel.appendChild(h('option', { value: '', text: 'Choisir' }));
      sel.appendChild(h('option', { value: 'in', text: 'Entrée du FPGA' }));
      sel.appendChild(h('option', { value: 'out', text: 'Sortie du FPGA' }));
      var term = h('td', { class: 'muted', text: '' });
      var tr = h('tr', null, [h('td', { class: 'b', text: p.name }), h('td', { text: p.role }), h('td', null, sel), term]);
      rows.push({ p: p, sel: sel, term: term, tr: tr });
      tb.appendChild(tr);
    });
    table.appendChild(tb);
    var verify = h('button', { type: 'button', class: 'primary', text: 'Vérifier' });
    verify.addEventListener('click', function () {
      var bad = 0;
      rows.forEach(function (r) {
        var ok = r.sel.value === (r.p.toFg ? 'in' : 'out');
        r.sel.style.borderColor = ok ? 'var(--ok)' : 'var(--bad)';
        r.term.textContent = ok ? (r.p.toFg ? 'côté FPGA' : 'dans la caméra') : '';
        if (!ok) bad += 1;
      });
      if (!bad) { out.textContent = '6 entrées et 5 sorties. La résistance est toujours du côté qui reçoit.'; P.solve(chk); }
      else { out.textContent = bad + ' paire(s) à revoir (en rouge). Qui émet ce signal : la caméra ou le FPGA ?'; P.wrong(chk, 'Pas encore.'); }
    });
    el.appendChild(h('div', { class: 'table-wrap' }, table));
    el.appendChild(h('div', { class: 'row' }, [verify])); el.appendChild(out);
  };

  /* ---------- 8. ecart de longueur ---------- */
  P.demos['skew-calc'] = function (el) {
    title(el, 'Écart de longueur entre deux pistes');
    var f = 85, mm = 10, kv = h('div', { class: 'kv' });
    function item(k, v) { return h('div', null, [h('div', { class: 'k', text: k }), h('div', { class: 'v', text: v })]); }
    function draw() {
      var bit = 1e6 / (7 * f), ps = mm * 6.7;
      P.clear(kv);
      kv.appendChild(item('Durée d\'un bit', P.fmt(bit) + ' ps'));
      kv.appendChild(item('Retard dû à l\'écart', P.fmt(ps) + ' ps'));
      kv.appendChild(item('Part d\'un bit', P.fmt(100 * ps / bit, 1) + ' %'));
    }
    var s1 = P.slider({ label: 'Horloge pixel', min: 20, max: 85, step: 1, value: 85, format: function (v) { return v + ' MHz'; }, oninput: function (v) { f = v; draw(); } });
    var s2 = P.slider({ label: 'Écart de longueur', min: 0, max: 100, step: 1, value: 10, format: function (v) { return v + ' mm'; }, oninput: function (v) { mm = v; draw(); } });
    el.appendChild(s1); el.appendChild(s2); el.appendChild(kv);
    el.appendChild(h('p', { class: 'note', text: 'Sur un PCB en FR4, un signal met environ 6,7 ps pour parcourir 1 mm. Le standard accorde au câble 190 ps de décalage à 85 MHz (290 ps à 66 MHz, 390 ps à 40 MHz) : le PCB doit en ajouter le moins possible.' }));
    s1.refresh(); s2.refresh();
  };

  /* ---------- 9. laboratoire de pannes ---------- */
  var IW = 64, IH = 48;
  function sourceImage() {
    /* valeurs sur 12 bits */
    var img = [], x, y;
    for (y = 0; y < IH; y++) {
      img.push([]);
      for (x = 0; x < IW; x++) {
        var v;
        if (y < 12) v = Math.round(x / (IW - 1) * 4095);
        else {
          v = 1500;
          var dx = x - 20, dy = y - 30, r = Math.sqrt(dx * dx + dy * dy);
          if (r < 11) v = Math.round(4095 - r * 170);
          if (x >= 38 && x < 58 && y >= 18 && y < 42) v = ((Math.floor((x - 38) / 4) + Math.floor((y - 18) / 4)) % 2) ? 3600 : 500;
        }
        img[y].push(v);
      }
    }
    return img;
  }
  var FAULTS = {
    none: { label: 'Aucune panne', why: 'Tout est bien branché : l\'image reçue est identique à l\'image envoyée.' },
    invX0: { label: 'Paire X0 inversée (+ et -)', why: 'X0 porte A0 à A5 et B0. En 8 bits, les 6 bits de poids faible de chaque pixel sont inversés : les dégradés sont hachés, mais les zones claires et sombres restent en place. En 12 bits, B0 est le bit 8 : il est inversé aussi.' },
    invX1: { label: 'Paire X1 inversée (+ et -)', why: 'X1 porte B1 à B5, C0 et C1. En 8 bits, ces bits ne servent pas : rien ne change à l\'écran. En 12 bits, les bits 9, 10 et 11 du pixel sont inversés.' },
    invX2: { label: 'Paire X2 inversée (+ et -)', why: 'X2 porte LVAL, FVAL et DVAL. Inversés, ils disent "image" pendant les pauses et "pause" pendant l\'image : le récepteur ne capte que quelques pixels vides.' },
    invX3: { label: 'Paire X3 inversée (+ et -)', why: 'X3 porte A6 et A7. En 8 bits, ce sont les deux bits de poids fort : chaque zone saute à un niveau de gris très différent.' },
    swap01: { label: 'Paires X0 et X1 échangées', why: 'Le récepteur lit les bits de X1 à la place de ceux de X0. En 8 bits, A0 à A5 reçoivent des bits inutilisés (toujours 0) : il ne reste que A6 et A7, donc 4 niveaux de gris.' },
    delay3: { label: 'Paire X3 en retard d\'un bit', why: 'Chaque bit de X3 arrive une case trop tard. Le récepteur lit A7 à la place de A6, et B6 à la place de A7 : les niveaux de gris sont faux.' },
    noterm: { label: 'Pas de résistance de terminaison', why: 'Sans les résistances de 100 Ω, le signal rebondit et des bits sont lus de travers au hasard : des points apparaissent, et une ligne se coupe en deux chaque fois que l\'erreur tombe sur LVAL.' },
    invclk: { label: 'Paire Xclk inversée (+ et -)', why: 'Le récepteur se cale sur le front montant de l\'horloge. Inversée, ce front n\'est plus au même endroit : les mots sont découpés de travers et FVAL n\'est jamais vu.' }
  };
  /* envoie l'image a travers le lien avec une panne, renvoie les lignes recues */
  function simulate(img, fault, twelve) {
    var cyc = [], x, y, i;
    function push(f, l, v) {
      var tx = [], k;
      for (k = 0; k < 28; k++) tx[k] = 0;
      tx[cl.FVAL] = f; tx[cl.LVAL] = l; tx[cl.DVAL] = l;
      if (l) {
        for (k = 0; k < 8; k++) tx[cl.portA[k]] = (v >> k) & 1;
        if (twelve) for (k = 0; k < 4; k++) tx[cl.portB[k]] = (v >> (8 + k)) & 1;
      }
      cyc.push(tx);
    }
    for (i = 0; i < 6; i++) push(0, 0, 0);
    for (y = 0; y < img.length; y++) {
      for (i = 0; i < 4; i++) push(1, 0, 0);
      for (x = 0; x < img[y].length; x++) push(1, 1, twelve ? img[y][x] : img[y][x] >> 4);
    }
    for (i = 0; i < 6; i++) push(0, 0, 0);
    /* quatre flux de bits, 7 cases par coup d'horloge */
    var st = [[], [], [], []];
    cyc.forEach(function (tx) { cl.serialize(tx).forEach(function (b, k) { Array.prototype.push.apply(st[k], b); }); });
    var n = st[0].length, shift = 0, k;
    function inv(k) { st[k] = st[k].map(function (b) { return 1 - b; }); }
    if (fault === 'invX0') inv(0);
    if (fault === 'invX1') inv(1);
    if (fault === 'invX2') inv(2);
    if (fault === 'invX3') inv(3);
    if (fault === 'swap01') { var t = st[0]; st[0] = st[1]; st[1] = t; }
    if (fault === 'delay3') { st[3] = [0].concat(st[3].slice(0, n - 1)); }
    if (fault === 'noterm') {
      var rnd = P.rng(99);
      for (k = 0; k < 4; k++) st[k] = st[k].map(function (b) { return rnd() < 0.002 ? 1 - b : b; });
    }
    /* horloge inversee : le front montant est 3 cases plus tot, les mots commencent 4 cases trop tard */
    if (fault === 'invclk') shift = 4;
    /* le recepteur : une image commence quand FVAL monte et finit quand FVAL reste bas 3 coups d'horloge */
    var lines = [], cur = null, started = false, low = 0;
    for (var c = 0; c * 7 + shift + 7 <= n; c++) {
      var lanes = st.map(function (sb) { return sb.slice(c * 7 + shift, c * 7 + shift + 7); });
      var rx = cl.deserialize(lanes), f = rx[cl.FVAL], l = rx[cl.LVAL];
      if (f) { started = true; low = 0; } else low += 1;
      if (started && low >= 3) break;
      if (f && l) {
        var v = 0;
        for (k = 0; k < 8; k++) v |= rx[cl.portA[k]] << k;
        if (twelve) for (k = 0; k < 4; k++) v |= rx[cl.portB[k]] << (8 + k);
        if (!cur) { cur = []; lines.push(cur); }
        cur.push(twelve ? v >> 4 : v);
      } else cur = null;
    }
    return lines;
  }
  function paint(cv, lines) {
    var w = 0;
    lines.forEach(function (l) { w = Math.max(w, l.length); });
    var ctx = cv.getContext('2d');
    ctx.fillStyle = P.isDark() ? '#2b3240' : '#d9dee8';
    ctx.fillRect(0, 0, cv.width, cv.height);
    lines.slice(0, IH + 16).forEach(function (l, y) {
      l.slice(0, IW + 16).forEach(function (v, x) { ctx.fillStyle = 'rgb(' + v + ',' + v + ',' + v + ')'; ctx.fillRect(x * 4, y * 4, 4, 4); });
    });
    return { w: w, h: lines.length };
  }
  function labPanel(el) {
    var a = h('canvas', { width: (IW + 16) * 4, height: (IH + 16) * 4, style: 'width:100%;max-width:320px' });
    var b = h('canvas', { width: (IW + 16) * 4, height: (IH + 16) * 4, style: 'width:100%;max-width:320px' });
    var dims = h('div', { class: 'small muted' });
    el.appendChild(h('div', { class: 'row', style: 'align-items:flex-start' }, [
      h('div', { class: 'grow' }, [h('div', { class: 'small b', text: 'Image envoyée par la caméra' }), a]),
      h('div', { class: 'grow' }, [h('div', { class: 'small b', text: 'Image reçue' }), b, dims])
    ]));
    return { a: a, b: b, dims: dims };
  }
  P.demos['fault-lab'] = function (el) {
    title(el, 'Casser le lien, une panne à la fois');
    var img = sourceImage(), fault = 'none', twelve = false, out = h('p', { class: 'out' });
    var keys = ['none', 'invX0', 'invX1', 'invX2', 'invX3', 'invclk', 'swap01', 'delay3', 'noterm'];
    var sel = h('select', { 'aria-label': 'Panne' });
    keys.forEach(function (k) { sel.appendChild(h('option', { value: k, text: FAULTS[k].label })); });
    var fmt = P.buttons([{ label: 'Caméra 8 bits', v: false }, { label: 'Caméra 12 bits', v: true }], function (it) { twelve = it.v; if (pan) draw(); }, 0);
    el.appendChild(h('div', { class: 'row' }, [h('label', { text: 'Panne' }), sel]));
    el.appendChild(fmt);
    var pan = labPanel(el);
    function draw() {
      paint(pan.a, img.map(function (r) { return r.map(function (v) { return v >> 4; }); }));
      var lines = simulate(img, fault, twelve), d = paint(pan.b, lines);
      pan.dims.textContent = d.h === 0 ? 'Aucune image reçue : le récepteur ne voit jamais FVAL = 1 avec LVAL = 1.' : 'Image reçue : ' + d.w + ' x ' + d.h + ' pixels (attendu : ' + IW + ' x ' + IH + ').';
      out.textContent = FAULTS[fault].why;
    }
    sel.addEventListener('change', function () { fault = sel.value; draw(); });
    P.onTheme(draw);
    el.appendChild(out);
    el.appendChild(h('p', { class: 'note', text: 'Simulation simplifiée : chaque pixel passe réellement par les 28 bits, les 4 paires et les 7 cases, puis par la panne choisie.' }));
    draw();
  };
  P.demos['fault-quiz'] = function (el) {
    title(el, 'Diagnostic : quelle est la panne ?');
    var chk = checkOf(el), img = sourceImage(), pool = ['invX0', 'invX2', 'invX3', 'swap01', 'noterm'], fault = null, found = 0, last = null, firstTry = true, done = false;
    var pan = labPanel(el), out = h('p', { class: 'out' }), score = h('p', { class: 'b' }), choices = h('div', { class: 'check', style: 'border:none;margin:0;padding:0' });
    var again = h('button', { type: 'button', text: 'Panne suivante' });
    function show() { score.textContent = 'Pannes trouvées du premier coup : ' + found + ' sur 3.'; }
    function fresh() {
      do { fault = pool[Math.floor(Math.random() * pool.length)]; } while (fault === last);
      last = fault; firstTry = true; done = false; again.hidden = true;
      paint(pan.a, img.map(function (r) { return r.map(function (v) { return v >> 4; }); }));
      var d = paint(pan.b, simulate(img, fault, false));
      pan.dims.textContent = d.h === 0 ? 'Aucune image reçue.' : 'Image reçue : ' + d.w + ' x ' + d.h + ' pixels (attendu : ' + IW + ' x ' + IH + ').';
      out.textContent = 'Caméra 8 bits. Comparer les deux images, puis choisir la cause.';
      P.clear(choices);
      var wrap = h('div', { class: 'choices' });
      pool.forEach(function (k) {
        var b = h('button', { type: 'button', text: FAULTS[k].label });
        b.addEventListener('click', function () {
          if (done) return;
          if (k === fault) {
            b.classList.add('right');
            done = true;
            if (firstTry) { found += 1; show(); }
            out.textContent = FAULTS[k].why;
            again.hidden = false;
            if (found >= 3) P.solve(chk);
          } else {
            b.classList.add('wrong'); b.disabled = true; firstTry = false;
            out.textContent = 'Ce n\'est pas cette panne. Regarder ce qui a changé : les niveaux de gris, la taille de l\'image ou des points au hasard.';
          }
        });
        wrap.appendChild(b);
      });
      choices.appendChild(wrap);
    }
    again.addEventListener('click', fresh);
    el.appendChild(choices); el.appendChild(out); el.appendChild(h('div', { class: 'row' }, [again])); el.appendChild(score);
    P.onTheme(function () { paint(pan.a, img.map(function (r) { return r.map(function (v) { return v >> 4; }); })); paint(pan.b, simulate(img, fault, false)); });
    show(); fresh();
  };
})();
