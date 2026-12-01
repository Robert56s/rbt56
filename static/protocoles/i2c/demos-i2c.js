/* I2C - demos interactives. */
(function () {
  'use strict';
  var P = window.PROTO, h = P.h, s = P.s;

  function title(el, text) { el.appendChild(h('div', { class: 'd-title', text: text })); }
  function checkOf(el) { return el.parentNode.querySelector('.check[data-custom]'); }
  function hex(v) { return '0x' + (v < 16 ? '0' : '') + v.toString(16).toUpperCase(); }
  function item(k, v) { return h('div', null, [h('div', { class: 'k', text: k }), h('div', { class: 'v', text: v })]); }
  function parseHex(t) { t = String(t).trim().replace(/^0x/i, ''); return /^[0-9a-f]{1,2}$/i.test(t) ? parseInt(t, 16) : NaN; }
  var ADDR_LABELS = ['A6', 'A5', 'A4', 'A3', 'A2', 'A1', 'A0', 'R/W'];

  /* ---------- chronogramme I2C ----------
     Le temps est coupe en quarts de bit. Un bit = 4 quarts : SCL bas, haut, haut, bas.
     who : 'c' = le controller pilote SDA, 't' = la target, 'n' = personne (la resistance tire a 1). */
  function build(items) {
    var scl = [], sda = [], marks = [];
    function push(c, d) { scl.push(c); sda.push(d); }
    items.forEach(function (it) {
      var q = scl.length;
      if (it.t === 'idle') { push(1, 1); push(1, 1); }
      else if (it.t === 'start') { push(1, 0); push(0, 0); marks.push({ q0: q - 1, q1: q + 2, lab: 'START', kind: 'start' }); }
      else if (it.t === 'rstart') { push(0, 1); push(1, 1); push(1, 0); push(0, 0); marks.push({ q0: q, q1: q + 4, lab: 'START', kind: 'start' }); }
      else if (it.t === 'stop') { push(0, 0); push(1, 0); push(1, 1); marks.push({ q0: q, q1: q + 3, lab: 'STOP', kind: 'stop' }); }
      else { push(0, it.v); push(1, it.v); push(1, it.v); push(0, it.v); marks.push({ q0: q, q1: q + 4, lab: it.lab, kind: 'bit', v: it.v, who: it.who }); }
    });
    return { scl: scl, sda: sda, marks: marks };
  }
  function byteItems(v, who, labs, ackV, ackWho) {
    var out = [];
    for (var i = 7; i >= 0; i--) out.push({ t: 'bit', v: (v >> i) & 1, who: who, lab: labs ? labs[7 - i] : 'b' + i });
    if (ackV !== undefined) out.push({ t: 'bit', v: ackV, who: ackWho, lab: ackV ? 'NACK' : 'ACK' });
    return out;
  }
  /* opts : qw, tau (0 = fronts droits), labels, bands, hlRead, onclick(mark, index), flat, hl (indice de marque surlignee) */
  function render(seq, opts) {
    opts = opts || {};
    var qw = opts.qw || 9, LWd = 44, n = seq.scl.length, W = LWd + n * qw + 8, H = 124;
    var svg = s('svg', { viewBox: '0 0 ' + W + ' ' + H, width: W, role: 'img' });
    var yc1 = 28, yc0 = 56, yd1 = 70, yd0 = 98;
    if (opts.hl !== undefined && opts.hl !== null) {
      opts.hl.forEach(function (k) { var m = seq.marks[k]; svg.appendChild(s('rect', { class: 'hl', x: LWd + m.q0 * qw, y: 18, width: (m.q1 - m.q0) * qw, height: 86, rx: 4 })); });
    }
    seq.marks.forEach(function (m) {
      if (m.kind === 'bit') {
        svg.appendChild(s('line', { class: 'thin', x1: LWd + m.q0 * qw, y1: 20, x2: LWd + m.q0 * qw, y2: 102 }));
        if (opts.hlRead) svg.appendChild(s('rect', { x: LWd + (m.q0 + 1) * qw, y: 22, width: 2 * qw, height: 80, rx: 3, style: 'fill:var(--ok-soft)' }));
      }
      if (opts.labels !== false && m.lab) svg.appendChild(s('text', { class: m.kind === 'bit' ? 'mut' : 'b', x: LWd + (m.q0 + m.q1) / 2 * qw, y: 12, 'text-anchor': 'middle', style: 'font-size:10px', text: m.lab }));
      if (opts.bands !== false && m.kind === 'bit' && m.who !== 'n') {
        svg.appendChild(s('rect', { x: LWd + m.q0 * qw + 1, y: 106, width: 4 * qw - 2, height: 6, rx: 2, style: 'fill:var(--' + (m.who === 'c' ? 'c0' : 'c1') + ')' }));
      }
    });
    svg.appendChild(s('text', { x: 4, y: 46, class: 'b', text: 'SCL' }));
    svg.appendChild(s('text', { x: 4, y: 88, class: 'b', text: 'SDA' }));
    if (opts.flat) {
      svg.appendChild(s('line', { class: 'wave sclk', x1: LWd, y1: yc0, x2: W - 8, y2: yc0, 'stroke-dasharray': '5 4' }));
      svg.appendChild(s('line', { class: 'wave s0', x1: LWd, y1: yd0, x2: W - 8, y2: yd0, 'stroke-dasharray': '5 4' }));
    } else if (opts.tau) {
      [[seq.scl, yc1, yc0, 'sclk'], [seq.sda, yd1, yd0, 's0']].forEach(function (l) {
        var v = 1, d = '', k = 1 - Math.exp(-1 / (6 * opts.tau));
        for (var q = 0; q < n; q++) for (var j = 0; j < 6; j++) {
          v = l[0][q] ? v + (1 - v) * k : 0;
          d += (q + j ? 'L' : 'M') + (LWd + (q + (j + 1) / 6) * qw).toFixed(1) + ',' + (l[2] - v * (l[2] - l[1])).toFixed(1);
        }
        svg.appendChild(s('path', { class: 'wave ' + l[3], d: d }));
      });
    } else {
      svg.appendChild(s('path', { class: 'wave sclk', d: P.wavePath(seq.scl, LWd, yc1, yc0, qw) }));
      svg.appendChild(s('path', { class: 'wave s0', d: P.wavePath(seq.sda, LWd, yd1, yd0, qw) }));
    }
    if (opts.onclick) {
      seq.marks.forEach(function (m, k) {
        var r = s('rect', { x: LWd + m.q0 * qw, y: 16, width: (m.q1 - m.q0) * qw, height: 92, fill: 'transparent', style: 'cursor:pointer', 'data-kind': m.kind });
        r.addEventListener('click', function () { opts.onclick(m, k); });
        svg.appendChild(r);
      });
    }
    return svg;
  }
  var BAND_NOTE = 'Sous SDA, une bande bleue : le controller pilote la ligne. Une bande verte : la target.';

  /* ---------- 1. le bus ---------- */
  P.demos['i2c-bus'] = function (el) {
    title(el, 'Un bus partagé');
    var holder = h('div', { class: 'scroll' }), kv = h('div', { class: 'kv' });
    function draw(n) {
      var W = 620, svg = s('svg', { viewBox: '0 0 ' + W + ' 200', width: W, role: 'img' });
      svg.appendChild(s('line', { class: 'ln', x1: 20, y1: 22, x2: 70, y2: 22 }));
      svg.appendChild(s('text', { x: 76, y: 26, class: 'b', text: 'VDD' }));
      [[56, 80, 'SDA', 's0'], [30, 110, 'SCL', 'sclk']].forEach(function (r) {
        svg.appendChild(s('line', { class: 'ln', x1: r[0], y1: 22, x2: r[0], y2: 36 }));
        svg.appendChild(s('rect', { class: 'fillbox', x: r[0] - 6, y: 36, width: 12, height: 26, rx: 2 }));
        svg.appendChild(s('line', { class: 'ln', x1: r[0], y1: 62, x2: r[0], y2: r[1] }));
        svg.appendChild(s('line', { class: 'wave ' + r[3], x1: r[0], y1: r[1], x2: W - 40, y2: r[1] }));
        svg.appendChild(s('text', { x: W - 34, y: r[1] + 4, class: 'b', text: r[2] }));
      });
      svg.appendChild(s('text', { x: 72, y: 52, class: 'mut', text: 'résistances de rappel' }));
      var boxes = n + 1, bw = Math.min(86, (W - 130) / boxes - 8);
      for (var i = 0; i < boxes; i++) {
        var x = 84 + i * (bw + 8);
        svg.appendChild(s('line', { class: 'wave s0', x1: x + bw * 0.3, y1: 80, x2: x + bw * 0.3, y2: 140 }));
        svg.appendChild(s('line', { class: 'wave sclk', x1: x + bw * 0.7, y1: 110, x2: x + bw * 0.7, y2: 140 }));
        svg.appendChild(s('rect', { class: i ? 'softbox' : 'fillbox', x: x, y: 140, width: bw, height: 44, rx: 8 }));
        svg.appendChild(s('text', { x: x + bw / 2, y: 166, 'text-anchor': 'middle', class: i ? '' : 'b', style: bw < 60 ? 'font-size:10px' : null, text: i ? 'Target ' + i : 'Controller' }));
      }
      P.clear(holder); holder.appendChild(svg);
      P.clear(kv);
      kv.appendChild(item('Fils de signal en I2C', '2'));
      kv.appendChild(item('Même montage en SPI', '3 + ' + n + ' = ' + (3 + n)));
    }
    var sl = P.slider({ label: 'Nombre de targets', min: 1, max: 6, step: 1, value: 3, oninput: draw });
    el.appendChild(sl); el.appendChild(holder); el.appendChild(kv);
    sl.refresh();
  };

  P.demos['i2c-opendrain'] = function (el) {
    title(el, 'Trois appareils sur la même ligne');
    var pull = [false, false, false], names = ['A', 'B', 'C'], holder = h('div', { class: 'scroll' }), out = h('p', { class: 'out' });
    function draw() {
      var lowBy = names.filter(function (n, i) { return pull[i]; }), low = lowBy.length > 0;
      var W = 520, svg = s('svg', { viewBox: '0 0 ' + W + ' 200', width: W, role: 'img' }), col = low ? 'sbad' : 'sok';
      svg.appendChild(s('text', { x: 40, y: 16, 'text-anchor': 'middle', class: 'b', text: 'VDD 3,3 V' }));
      svg.appendChild(s('line', { class: 'ln', x1: 40, y1: 22, x2: 40, y2: 34 }));
      svg.appendChild(s('rect', { class: 'fillbox', x: 33, y: 34, width: 14, height: 32, rx: 2 }));
      svg.appendChild(s('text', { x: 54, y: 54, class: 'mut', text: '4,7 kΩ' }));
      svg.appendChild(s('line', { class: 'ln', x1: 40, y1: 66, x2: 40, y2: 84 }));
      svg.appendChild(s('line', { class: 'wave ' + col, x1: 20, y1: 84, x2: W - 70, y2: 84, style: 'stroke-width:3' }));
      svg.appendChild(s('text', { x: W - 62, y: 88, class: 'b', text: 'SDA = ' + (low ? 0 : 1) }));
      names.forEach(function (nm, i) {
        var x = 150 + i * 110, on = pull[i];
        svg.appendChild(s('line', { class: 'ln', x1: x, y1: 84, x2: x, y2: 112 }));
        if (on) svg.appendChild(s('line', { class: 'wave sbad', x1: x, y1: 112, x2: x, y2: 140 }));
        else svg.appendChild(s('line', { class: 'ln', x1: x, y1: 112, x2: x + 16, y2: 136 }));
        svg.appendChild(s('line', { class: 'ln', x1: x, y1: 140, x2: x, y2: 158 }));
        svg.appendChild(s('line', { class: 'ln', x1: x - 12, y1: 158, x2: x + 12, y2: 158 }));
        svg.appendChild(s('line', { class: 'ln', x1: x - 7, y1: 163, x2: x + 7, y2: 163 }));
        svg.appendChild(s('text', { x: x, y: 184, 'text-anchor': 'middle', class: on ? 'b fbad' : 'mut', text: nm + (on ? ' tire à 0' : ' lâche') }));
      });
      P.clear(holder); holder.appendChild(svg);
      out.textContent = low ? 'SDA = 0 : ' + lowBy.join(' et ') + ' relie' + (lowBy.length > 1 ? 'nt' : '') + ' la ligne à la masse. Le courant passe par la résistance : 3,3 V / 4,7 kΩ = 0,7 mA. Aucun court-circuit, même à plusieurs.'
        : 'SDA = 1 : personne ne tire. La résistance ramène la ligne à VDD.';
    }
    var row = h('div', { class: 'legend' });
    names.forEach(function (nm, i) {
      var b = h('button', { type: 'button', text: nm + ' tire à 0' });
      b.addEventListener('click', function () { pull[i] = !pull[i]; b.classList.toggle('on', pull[i]); draw(); });
      row.appendChild(b);
    });
    el.appendChild(row); el.appendChild(holder); el.appendChild(out);
    draw();
  };

  /* ---------- 2. la trame ---------- */
  P.demos['i2c-rule'] = function (el) {
    title(el, 'Quand SDA peut changer');
    var holder = h('div', { class: 'scroll' });
    function draw(v) { P.clear(holder); holder.appendChild(render(build(byteItems(v, 'c')), { qw: 13, hlRead: true, bands: false })); }
    el.appendChild(h('p', { class: 'note', text: 'Cliquer sur un bit pour le changer.' }));
    el.appendChild(P.byteEditor(0xA6, draw));
    el.appendChild(holder);
    el.appendChild(h('p', { class: 'note', text: 'Zones vertes : SCL est à 1, le récepteur lit SDA. Entre deux zones, SCL est à 0 et SDA a le droit de changer.' }));
    draw(0xA6);
  };

  P.demos['i2c-startstop'] = function (el) {
    title(el, 'Repérer START et STOP');
    var chk = checkOf(el), holder = h('div', { class: 'scroll' }), out = h('p', { class: 'out' }), stage = 0, hl = [];
    var seq = build([{ t: 'idle' }, { t: 'start' }].concat(byteItems(0x90, 'c', null, 0, 't'), [{ t: 'stop' }, { t: 'idle' }]));
    function draw() {
      P.clear(holder);
      holder.appendChild(render(seq, {
        qw: 9, labels: false, bands: false, hl: hl, onclick: function (m, k) {
          var want = stage === 0 ? 'start' : 'stop';
          if (stage > 1) return;
          if (m.kind === want) {
            hl.push(k); stage += 1;
            out.textContent = stage === 1 ? 'Oui, c\'est le START : SDA descend pendant que SCL est à 1. Cliquer maintenant sur le STOP.' : 'Oui, c\'est le STOP : SDA remonte pendant que SCL est à 1.';
            if (stage === 2) P.solve(chk);
          } else {
            out.textContent = 'Non. Ici, SDA ne change que pendant que SCL est à 0 : c\'est un bit ordinaire. Chercher un endroit où SDA change alors que SCL est à 1.';
            P.wrong(chk, 'Ce n\'est pas le ' + (stage === 0 ? 'START' : 'STOP') + '.');
          }
          draw();
        }
      }));
    }
    out.textContent = 'Cliquer sur le START.';
    el.appendChild(holder); el.appendChild(out);
    draw();
  };

  P.demos['i2c-byte'] = function (el) {
    var withAck = el.getAttribute('data-ack') === '1';
    title(el, withAck ? 'Le neuvième bit' : 'Un octet et son accusé de réception');
    var v = 0xA6, ack = true, holder = h('div', { class: 'scroll' }), out = h('p', { class: 'out' });
    function draw() {
      P.clear(holder);
      holder.appendChild(render(build(byteItems(v, 'c', null, ack ? 0 : 1, ack ? 't' : 'n')), { qw: 13 }));
      out.textContent = ack ? 'ACK : la target tire SDA à 0 pendant le neuvième coup d\'horloge. Elle a bien reçu ' + hex(v) + '.'
        : 'NACK : personne ne tire SDA, la résistance la laisse à 1. Le controller sait que personne n\'a pris l\'octet.';
    }
    el.appendChild(h('p', { class: 'note', text: 'Cliquer sur un bit pour le changer.' }));
    el.appendChild(P.byteEditor(v, function (x) { v = x; draw(); }));
    if (withAck) el.appendChild(P.buttons([{ label: 'La target répond' }, { label: 'Personne ne répond' }], function (it, i) { ack = i === 0; draw(); }, 0));
    el.appendChild(holder); el.appendChild(out);
    el.appendChild(h('p', { class: 'note', text: BAND_NOTE }));
    draw();
  };

  /* ---------- 3. l'adresse ---------- */
  function reserved(a) { return a < 0x08 || a > 0x77; }
  P.demos['i2c-address'] = function (el) {
    title(el, 'Le premier octet : adresse et sens');
    var addr = 0x48, rw = 0, input = h('input', { type: 'text', value: '48', size: 3, maxlength: 4, 'aria-label': 'Adresse en hexadécimal' });
    var cells = h('div', { class: 'bits' }), holder = h('div', { class: 'scroll' }), out = h('p', { class: 'out' });
    function draw() {
      var a = parseHex(input.value);
      if (isNaN(a) || a > 0x7F) { out.textContent = 'Entrer une adresse sur 7 bits, de 00 à 7F en hexadécimal.'; return; }
      addr = a;
      var b = (addr << 1) | rw;
      P.clear(cells);
      for (var i = 7; i >= 0; i--) cells.appendChild(h('div', { class: 'bit static g' + (i ? 0 : 2) + (((b >> i) & 1) ? ' one' : '') }, [String((b >> i) & 1), h('small', { text: ADDR_LABELS[7 - i] })]));
      P.clear(holder);
      holder.appendChild(render(build([{ t: 'idle' }, { t: 'start' }].concat(byteItems(b, 'c', ADDR_LABELS, 0, 't'))), { qw: 11 }));
      out.textContent = 'Adresse ' + hex(addr) + ', ' + (rw ? 'lecture' : 'écriture') + ' : (' + hex(addr) + ' x 2) + ' + rw + ' = ' + hex(b) + ' sur le bus.' +
        (reserved(addr) ? ' Attention : cette adresse est réservée par le standard.' : '');
    }
    input.addEventListener('input', draw);
    el.appendChild(h('div', { class: 'row' }, [h('label', null, ['Adresse 0x', input]), P.buttons([{ label: 'Écriture (0)' }, { label: 'Lecture (1)' }], function (it, i) { rw = i; draw(); }, 0)]));
    el.appendChild(cells); el.appendChild(holder); el.appendChild(out);
    draw();
  };

  P.demos['i2c-conv'] = function (el) {
    title(el, 'Adresse sur 7 bits ou sur 8 bits');
    var input = h('input', { type: 'text', value: 'A0', size: 3, maxlength: 4, 'aria-label': 'Octet en hexadécimal' }), kv = h('div', { class: 'kv' });
    function draw() {
      var v = parseHex(input.value);
      P.clear(kv);
      if (isNaN(v)) { kv.appendChild(item('Valeur', 'entrer 00 à FF')); return; }
      kv.appendChild(item('Adresse sur 7 bits', hex(v >> 1)));
      kv.appendChild(item('Octet d\'écriture', hex(v & 0xFE)));
      kv.appendChild(item('Octet de lecture', hex(v | 1)));
    }
    input.addEventListener('input', draw);
    el.appendChild(h('div', { class: 'row' }, [h('label', null, ['Octet lu dans la fiche technique : 0x', input])]));
    el.appendChild(kv);
    draw();
  };

  P.demos['i2c-scan'] = function (el) {
    title(el, 'Scanner le bus');
    var present = [0x1D, 0x3C, 0x48, 0x68], cells = [], timer = null, out = h('p', { class: 'out', text: 'Le controller essaie chaque adresse et regarde si quelqu\'un répond ACK.' });
    var grid = h('div', { style: 'display:grid;grid-template-columns:repeat(16,minmax(0,1fr));gap:2px;max-width:560px' });
    for (var a = 0; a < 128; a++) {
      var c = h('div', { class: 'mono', style: 'text-align:center;font-size:.68em;padding:.25em 0;border-radius:4px;border:1px solid var(--border);background:var(--surface)' + (reserved(a) ? ';opacity:.35' : ''), text: (a < 16 ? '0' : '') + a.toString(16).toUpperCase() });
      cells.push(c); grid.appendChild(c);
    }
    function reset() { cells.forEach(function (c) { c.style.background = 'var(--surface)'; c.style.color = ''; c.style.fontWeight = ''; }); }
    var go = h('button', { type: 'button', class: 'primary', text: 'Scanner' });
    go.addEventListener('click', function () {
      if (timer) clearInterval(timer);
      reset();
      var a = 0x08, found = [];
      timer = setInterval(function () {
        var hit = present.indexOf(a) >= 0;
        cells[a].style.background = hit ? 'var(--ok-soft)' : 'var(--surface-2)';
        if (hit) { cells[a].style.color = 'var(--ok)'; cells[a].style.fontWeight = '700'; found.push(hex(a)); }
        out.textContent = 'Adresse ' + hex(a) + ' : ' + (hit ? 'ACK, quelqu\'un répond.' : 'NACK, personne.');
        a += 1;
        if (a > 0x77) { clearInterval(timer); timer = null; out.textContent = found.length + ' targets trouvées : ' + found.join(', ') + '.'; }
      }, 22);
    });
    el.appendChild(h('div', { class: 'row' }, [go])); el.appendChild(grid); el.appendChild(out);
    el.appendChild(h('p', { class: 'note', text: 'Cases pâles : adresses réservées (00 à 07 et 78 à 7F). Il reste 112 adresses, de 08 à 77.' }));
  };

  /* ---------- 4. transactions ---------- */
  P.demos['i2c-transaction'] = function (el) {
    var read = el.getAttribute('data-mode') === 'read';
    title(el, read ? 'Lire un registre' : 'Écrire dans un registre');
    var regs = [0x5A, 0x17, 0xC3, 0x08], reg = 1, val = 0x3C, holder = h('div', { class: 'bits', style: 'gap:6px' }), out = h('p', { class: 'out' });
    var input = h('input', { type: 'text', value: '3C', size: 3, maxlength: 4, 'aria-label': 'Valeur en hexadécimal' });
    function chip(main, cap, who) {
      return h('div', { class: 'bit static' + (who === 'c' ? ' g0' : who === 't' ? ' g1' : ''), style: 'padding:.4em .6em;font-size:.95em' }, [main, h('small', { text: cap })]);
    }
    function draw() {
      var v = parseHex(input.value);
      if (!read && isNaN(v)) { out.textContent = 'Entrer une valeur de 00 à FF.'; return; }
      P.clear(holder);
      var seq = [chip('START', 'début', 'c'), chip('0x90', 'adresse 0x48 + écriture', 'c'), chip('ACK', 'target', 't'), chip(hex(reg), 'numéro du registre', 'c'), chip('ACK', 'target', 't')];
      if (read) seq = seq.concat([chip('START', 'répété', 'c'), chip('0x91', 'adresse 0x48 + lecture', 'c'), chip('ACK', 'target', 't'), chip(hex(regs[reg]), 'valeur du registre', 't'), chip('NACK', 'controller', 'c'), chip('STOP', 'fin', 'c')]);
      else seq = seq.concat([chip(hex(v), 'valeur à écrire', 'c'), chip('ACK', 'target', 't'), chip('STOP', 'fin', 'c')]);
      seq.forEach(function (c) { holder.appendChild(c); });
      out.textContent = read ? 'Deux temps : une écriture pour dire quel registre, puis une lecture. Le NACK final dit à la target d\'arrêter d\'envoyer.'
        : 'Trois octets : l\'adresse, le numéro du registre, la valeur. La target confirme chacun par un ACK.';
    }
    var ctl = [h('label', { text: 'Registre' }), P.buttons([{ label: '0' }, { label: '1' }, { label: '2' }, { label: '3' }], function (it, i) { reg = i; draw(); }, 1)];
    if (!read) { ctl.push(h('label', null, ['Valeur 0x', input])); input.addEventListener('input', draw); }
    el.appendChild(h('div', { class: 'row' }, ctl));
    el.appendChild(holder); el.appendChild(out);
    el.appendChild(h('p', { class: 'note', text: 'Trait bleu : envoyé par le controller. Trait vert : envoyé par la target.' }));
    draw();
  };

  P.demos['i2c-decode'] = function (el) {
    title(el, 'Décoder le premier octet');
    var chk = checkOf(el), addr = 0, rw = 0, holder = h('div', { class: 'scroll' }), out = h('p', { class: 'out' });
    var input = h('input', { type: 'text', size: 3, maxlength: 4, 'aria-label': 'Adresse en hexadécimal' });
    var dir = h('select', { 'aria-label': 'Sens' });
    dir.appendChild(h('option', { value: '', text: 'Sens' })); dir.appendChild(h('option', { value: '0', text: 'Écriture' })); dir.appendChild(h('option', { value: '1', text: 'Lecture' }));
    function fresh() {
      addr = 0x08 + Math.floor(Math.random() * 0x70); rw = Math.random() < 0.5 ? 0 : 1;
      P.clear(holder);
      holder.appendChild(render(build([{ t: 'idle' }, { t: 'start' }].concat(byteItems((addr << 1) | rw, 'c', null, 0, 't'), [{ t: 'stop' }, { t: 'idle' }])), { qw: 11, labels: false, bands: false }));
      input.value = ''; dir.value = '';
      out.textContent = 'Lire les 7 bits d\'adresse après le START, puis le bit de sens.';
      el.setAttribute('data-answer', hex(addr) + ',' + rw);
    }
    var verify = h('button', { type: 'button', class: 'primary', text: 'Vérifier' });
    verify.addEventListener('click', function () {
      var a = parseHex(input.value);
      if (a === addr && dir.value === String(rw)) { out.textContent = 'Exact : adresse ' + hex(addr) + ', ' + (rw ? 'lecture' : 'écriture') + '.'; P.solve(chk); return; }
      if (a === ((addr << 1) | rw)) out.textContent = 'C\'est l\'octet complet. L\'adresse, ce sont seulement les 7 premiers bits.';
      else if (a !== addr) out.textContent = 'L\'adresse n\'est pas la bonne. Le premier bit après le START est A6, le plus grand.';
      else out.textContent = 'L\'adresse est bonne. Le huitième bit donne le sens : 0 pour écrire, 1 pour lire.';
      P.wrong(chk, 'Pas encore.');
    });
    var again = h('button', { type: 'button', text: 'Autre trame' });
    again.addEventListener('click', fresh);
    el.appendChild(holder);
    el.appendChild(h('div', { class: 'row' }, [h('label', null, ['Adresse 0x', input]), dir, verify, again]));
    el.appendChild(out);
    fresh();
  };

  /* ---------- 5. electrique ---------- */
  var MODES = [
    { label: 'Standard, 100 kHz', f: 100e3, tr: 1000, iol: 3 },
    { label: 'Fast, 400 kHz', f: 400e3, tr: 300, iol: 3 },
    { label: 'Fast-mode Plus, 1 MHz', f: 1e6, tr: 120, iol: 20 }
  ];
  function ohms(r) { return r >= 1000 ? P.fmt(r / 1000, r >= 10000 ? 0 : 1) + ' kΩ' : P.fmt(r) + ' Ω'; }
  P.demos['i2c-rc'] = function (el) {
    title(el, 'Résistance, capacité et temps de montée');
    var rl = [470, 1000, 1500, 2200, 3300, 4700, 6800, 10000, 15000, 22000, 33000, 47000], R = 4700, C = 100, vdd = 3.3, mode = MODES[0];
    var holder = h('div', { class: 'scroll' }), kv = h('div', { class: 'kv' }), out = h('p', { class: 'out' });
    function draw() {
      var tau = R * C * 1e-12, T = 1 / mode.f, W = 520, x0 = 50, x1 = W - 10, yH = 24, yL = 120;
      var svg = s('svg', { viewBox: '0 0 ' + W + ' 150', width: W, role: 'img' });
      [[0.7, '70 %'], [0.3, '30 %']].forEach(function (t) {
        var y = yL - t[0] * (yL - yH);
        svg.appendChild(s('line', { class: 'dash', x1: x0, y1: y, x2: x1, y2: y }));
        svg.appendChild(s('text', { x: 4, y: y + 4, class: 'mut', text: t[1] }));
      });
      svg.appendChild(s('text', { x: 4, y: yH + 4, class: 'mut', text: 'VDD' }));
      svg.appendChild(s('text', { x: 4, y: yL + 4, class: 'mut', text: '0 V' }));
      var d = '', N = 240, v = 0;
      for (var i = 0; i <= N; i++) {
        var t = i / N * 2 * T, ph = (t % T) / T;
        v = ph < 0.5 ? 0 : 1 - Math.exp(-((ph - 0.5) * T) / tau);
        d += (i ? 'L' : 'M') + (x0 + i / N * (x1 - x0)).toFixed(1) + ',' + (yL - v * (yL - yH)).toFixed(1);
      }
      svg.appendChild(s('path', { class: 'wave sclk', d: d }));
      svg.appendChild(s('text', { x: (x0 + x1) / 2, y: 144, 'text-anchor': 'middle', class: 'mut', text: 'SCL sur 2 périodes' }));
      P.clear(holder); holder.appendChild(svg);
      var tr = 0.8473 * tau * 1e9, rmin = (vdd - 0.4) / (mode.iol / 1000), rmax = mode.tr * 1e-9 / (0.8473 * C * 1e-12);
      P.clear(kv);
      kv.appendChild(item('Temps de montée', P.fmt(tr) + ' ns'));
      kv.appendChild(item('Limite du mode', P.fmt(mode.tr) + ' ns'));
      kv.appendChild(item('Résistance la plus petite', ohms(rmin)));
      kv.appendChild(item('Résistance la plus grande', ohms(rmax)));
      var msg;
      if (rmin > rmax) msg = 'Aucune résistance ne convient : le bus a trop de capacité pour ce mode.';
      else if (R < rmin) msg = 'Résistance trop petite : pour tirer la ligne à 0, il faudrait plus de ' + mode.iol + ' mA.';
      else if (tr > mode.tr) msg = 'Résistance trop grande : la ligne monte trop lentement pour ce mode.';
      else msg = 'Cette résistance convient.';
      out.textContent = msg;
      out.style.color = msg === 'Cette résistance convient.' ? 'var(--ok)' : 'var(--bad)';
    }
    var sR = P.slider({ label: 'Résistance', min: 0, max: rl.length - 1, step: 1, value: 5, format: function (i) { return ohms(rl[i]); }, oninput: function (i) { R = rl[i]; draw(); } });
    var sC = P.slider({ label: 'Capacité du bus', min: 10, max: 400, step: 10, value: 100, format: function (v) { return v + ' pF'; }, oninput: function (v) { C = v; draw(); } });
    el.appendChild(P.buttons(MODES, function (m) { mode = m; draw(); }, 0));
    el.appendChild(h('div', { class: 'row' }, [h('label', { text: 'VDD' }), P.buttons([{ label: '1,8 V', v: 1.8 }, { label: '3,3 V', v: 3.3 }, { label: '5 V', v: 5 }], function (it) { vdd = it.v; draw(); }, 1)]));
    el.appendChild(sR); el.appendChild(sC); el.appendChild(holder); el.appendChild(kv); el.appendChild(out);
    el.appendChild(h('p', { class: 'note', text: 'Temps de montée de 30 % à 70 % de VDD = 0,8473 x R x C. Résistance la plus petite = (VDD - 0,4 V) / courant que la sortie peut absorber.' }));
    sR.refresh(); sC.refresh();
  };

  P.demos['i2c-speed'] = function (el) {
    title(el, 'Débit réel');
    var list = [{ label: '100 kHz', f: 100e3 }, { label: '400 kHz', f: 400e3 }, { label: '1 MHz', f: 1e6 }, { label: '3,4 MHz', f: 3.4e6 }], f = 100e3;
    var n = h('input', { type: 'number', min: 1, max: 100000000, value: 1000 }), kv = h('div', { class: 'kv' });
    function draw() {
      var bytes = +n.value || 0, sec = bytes * 9 / f;
      P.clear(kv);
      kv.appendChild(item('Bits par octet sur le bus', '9 (8 + ACK)'));
      kv.appendChild(item('Octets par seconde, au plus', P.fmt(f / 9)));
      kv.appendChild(item('Temps pour ' + P.fmt(bytes) + ' octets', sec >= 1 ? P.fmt(sec, 2) + ' s' : P.fmt(sec * 1000, 1) + ' ms'));
    }
    n.addEventListener('input', draw);
    el.appendChild(P.buttons(list, function (it) { f = it.f; draw(); }, 0));
    el.appendChild(h('div', { class: 'row' }, [h('label', null, ['Octets à transférer ', n])]));
    el.appendChild(kv);
  };

  P.demos['i2c-levels'] = function (el) {
    title(el, 'Un controller 3,3 V et une target 5 V');
    var out = h('div');
    function line(ok, text) { return h('p', { style: 'margin:.3em 0;color:var(--' + (ok ? 'ok' : 'bad') + ')' }, [(ok ? 'Correct. ' : 'Problème. ') + text]); }
    el.appendChild(P.buttons([{ label: 'Résistances vers 3,3 V', v: 3.3 }, { label: 'Résistances vers 5 V', v: 5 }], function (it) {
      P.clear(out);
      if (it.v === 3.3) {
        out.appendChild(line(true, 'Controller 3,3 V : la ligne ne dépasse jamais sa tension.'));
        out.appendChild(line(false, 'Target 5 V : elle ne garantit un 1 qu\'à partir de 0,7 x 5 V = 3,5 V. Le bus monte à 3,3 V : ça peut marcher sur la table et rater ailleurs.'));
      } else {
        out.appendChild(line(false, 'Controller 3,3 V : 5 V sur ses broches dépasse son maximum, sauf si elles sont notées tolérantes 5 V.'));
        out.appendChild(line(true, 'Target 5 V : elle voit des niveaux francs.'));
      }
    }, 0));
    el.appendChild(out);
    el.appendChild(h('p', { class: 'note', text: 'Solution propre : un convertisseur de niveaux I2C entre les deux côtés, chacun avec ses résistances vers sa tension.' }));
  };

  /* ---------- 6. cas avances ---------- */
  P.demos['i2c-stretch'] = function (el) {
    title(el, 'La target retient l\'horloge');
    var holder = h('div', { class: 'scroll' }), out = h('p', { class: 'out' });
    el.appendChild(P.buttons([{ label: 'Sans étirement' }, { label: 'Avec étirement' }], function (it, i) {
      var scl = [], hold = [], k;
      for (k = 0; k < 4; k++) { scl.push(0, 1); hold.push(0, 0); }
      if (i) for (k = 0; k < 6; k++) { scl.push(0); hold.push(1); }
      for (k = 0; k < 4; k++) { scl.push(0, 1); hold.push(0, 0); }
      P.clear(holder);
      holder.appendChild(P.waveSvg({ lanes: [{ label: 'SCL', cls: 'sclk', bits: scl }, { label: 'Target retient', cls: 's1', bits: hold }], slotW: 20, laneH: 38, labelW: 104 }));
      out.textContent = i ? 'La target garde SCL à 0 le temps de préparer sa réponse. Le controller lâche SCL, voit qu\'elle ne remonte pas, et attend.'
        : 'Personne ne retient SCL : l\'horloge est régulière.';
    }, 0));
    el.appendChild(holder); el.appendChild(out);
  };

  P.demos['i2c-arbitration'] = function (el) {
    title(el, 'Deux controllers parlent en même temps');
    var a = 0x90, b = 0x92, rows = h('div'), out = h('p', { class: 'out' });
    function draw() {
      var lose = -1, who = 0, i;
      for (i = 7; i >= 0; i--) { if (((a >> i) & 1) !== ((b >> i) & 1)) { lose = i; who = ((a >> i) & 1) ? 1 : 2; break; } }
      P.clear(rows);
      [['Controller 1', a, 1], ['Controller 2', b, 2], ['SDA', a & b, 0]].forEach(function (r) {
        var row = h('div', { class: 'bits', style: 'margin:.3em 0;align-items:center' });
        row.appendChild(h('span', { class: 'small b rowlab', style: 'width:6.5em', text: r[0] }));
        for (var k = 7; k >= 0; k--) {
          var bit = (r[1] >> k) & 1;
          /* apres le bit perdu, seul le gagnant pilote SDA */
          if (r[2] === 0 && lose >= 0 && k < lose) bit = ((who === 1 ? b : a) >> k) & 1;
          var cls = 'bit static' + (bit ? ' one' : '');
          if (r[2] === who && k === lose) cls += ' err';
          else if (r[2] === who && k < lose) cls += ' off';
          row.appendChild(h('div', { class: cls }, [String(bit), h('small', { text: 'bit ' + k })]));
        }
        rows.appendChild(row);
      });
      out.textContent = lose < 0 ? 'Les deux envoient exactement la même chose : aucun ne remarque l\'autre, pour l\'instant.'
        : 'Au bit ' + lose + ', le controller ' + who + ' envoie 1 mais lit 0 sur SDA : il a perdu et se tait. Le controller ' + (3 - who) + ' continue sans avoir rien remarqué.';
    }
    el.appendChild(h('p', { class: 'small b', text: 'Octet du controller 1' })); el.appendChild(P.byteEditor(a, function (v) { a = v; draw(); }));
    el.appendChild(h('p', { class: 'small b', text: 'Octet du controller 2' })); el.appendChild(P.byteEditor(b, function (v) { b = v; draw(); }));
    el.appendChild(h('p', { class: 'small b', text: 'Ce qui se passe, bit par bit' }));
    el.appendChild(rows); el.appendChild(out);
    draw();
  };

  P.demos['i2c-stuck'] = function (el) {
    title(el, 'Débloquer un bus');
    var left = [], pulses = 0, free = false, out = h('p', { class: 'out' }), kv = h('div', { class: 'kv' });
    var pulse = h('button', { type: 'button', class: 'primary', text: 'Un coup d\'horloge sur SCL' });
    var stop = h('button', { type: 'button', text: 'Envoyer un STOP' });
    function sdaLevel() { return left.length ? left[0] : 1; }
    function draw(msg) {
      P.clear(kv);
      kv.appendChild(item('SDA', free ? '1 (bus libre)' : String(sdaLevel())));
      kv.appendChild(item('Coups d\'horloge envoyés', String(pulses)));
      stop.disabled = free || sdaLevel() === 0;
      pulse.disabled = free;
      out.textContent = msg || (sdaLevel() === 0 ? 'La target attend encore des coups d\'horloge pour finir son octet. Elle tient SDA à 0 : impossible de faire un START.' : 'SDA est remontée. Un STOP remet tout le monde au repos.');
    }
    function fresh() {
      var zeros = 2 + Math.floor(Math.random() * 6);
      left = []; for (var i = 0; i < zeros; i++) left.push(0);
      pulses = 0; free = false; draw();
    }
    pulse.addEventListener('click', function () { if (left.length) left.shift(); pulses += 1; draw(); });
    stop.addEventListener('click', function () { free = true; draw('Bus libre après ' + pulses + ' coup(s) d\'horloge et un STOP.'); });
    var again = h('button', { type: 'button', text: 'Recommencer' });
    again.addEventListener('click', fresh);
    el.appendChild(h('p', { class: 'note', text: 'Le controller a redémarré pendant qu\'une target lui envoyait un octet.' }));
    el.appendChild(kv); el.appendChild(h('div', { class: 'row' }, [pulse, stop, again])); el.appendChild(out);
    fresh();
  };

  /* ---------- 7. pannes ---------- */
  function readSeq(addr, answer) {
    var items = [{ t: 'idle' }, { t: 'start' }].concat(byteItems((addr << 1) | 1, 'c', ADDR_LABELS, answer ? 0 : 1, answer ? 't' : 'n'));
    if (answer) items = items.concat(byteItems(0x5A, 't', null, 1, 'c'));
    return build(items.concat([{ t: 'stop' }, { t: 'idle' }]));
  }
  var FAULTS = {
    none: { label: 'Aucune panne', draw: function () { return render(readSeq(0x48, true), { qw: 8 }); }, why: 'Adresse 0x48 en lecture, ACK, la target envoie 0x5A, le controller répond NACK puis STOP.' },
    nopull: { label: 'Pas de résistances de rappel', draw: function () { return render(readSeq(0x48, true), { qw: 8, flat: true, labels: false, bands: false }); }, why: 'Rien ne ramène les lignes à 1. Elles restent à 0 ou flottent : aucun START n\'est possible.' },
    addr: { label: 'Mauvaise adresse dans le code', draw: function () { return render(readSeq(0x49, false), { qw: 8 }); }, why: 'Le controller appelle 0x49, mais la target est à 0x48. Personne ne tire SDA au neuvième bit : NACK, puis STOP.' },
    slow: { label: 'Résistances trop grandes', draw: function () { return render(readSeq(0x48, true), { qw: 8, tau: 2.6, labels: false, bands: false }); }, why: 'Les descentes sont nettes mais les montées traînent : les lignes n\'atteignent pas le niveau haut à temps, et les bits sont lus de travers.' },
    swap: {
      label: 'SDA et SCL inversées',
      draw: function () { var q = readSeq(0x48, false); return render({ scl: q.sda, sda: q.scl, marks: [] }, { qw: 8 }); },
      why: 'Vu des broches de la target : l\'horloge régulière arrive sur SDA et les données sur SCL. Elle ne voit aucun START valide et ne répond jamais.'
    }
  };
  P.demos['i2c-faults'] = function (el) {
    title(el, 'Lire un octet, avec une panne');
    var keys = ['none', 'nopull', 'addr', 'slow', 'swap'], sel = h('select', { 'aria-label': 'Panne' }), holder = h('div', { class: 'scroll' }), out = h('p', { class: 'out' });
    keys.forEach(function (k) { sel.appendChild(h('option', { value: k, text: FAULTS[k].label })); });
    function draw() { P.clear(holder); holder.appendChild(FAULTS[sel.value].draw()); out.textContent = FAULTS[sel.value].why; }
    sel.addEventListener('change', draw);
    el.appendChild(h('div', { class: 'row' }, [h('label', { text: 'Panne' }), sel]));
    el.appendChild(holder); el.appendChild(out);
    el.appendChild(h('p', { class: 'note', text: 'Ce que montrerait un oscilloscope quand le controller lit un octet à l\'adresse 0x48. ' + BAND_NOTE }));
    draw();
  };
  P.demos['i2c-fault-quiz'] = function (el) {
    title(el, 'Diagnostic : quelle est la panne ?');
    var chk = checkOf(el), pool = ['nopull', 'addr', 'slow', 'swap'], fault = null, last = null, found = 0, firstTry = true, done = false;
    var holder = h('div', { class: 'scroll' }), out = h('p', { class: 'out' }), score = h('p', { class: 'b' }), choices = h('div', { class: 'check', style: 'border:none;margin:0;padding:0' });
    var again = h('button', { type: 'button', text: 'Panne suivante' });
    function show() { score.textContent = 'Pannes trouvées du premier coup : ' + found + ' sur 3.'; }
    function fresh() {
      do { fault = pool[Math.floor(Math.random() * pool.length)]; } while (fault === last);
      last = fault; firstTry = true; done = false; again.hidden = true;
      P.clear(holder);
      var svg = FAULTS[fault].draw();
      Array.prototype.forEach.call(svg.querySelectorAll('text'), function (t) { if (t.getAttribute('y') === '12') t.remove(); });
      holder.appendChild(svg);
      out.textContent = 'Le controller devrait lire un octet à l\'adresse 0x48. Regarder l\'oscilloscope, puis choisir la cause.';
      P.clear(choices);
      var wrap = h('div', { class: 'choices' });
      pool.forEach(function (k) {
        var b = h('button', { type: 'button', text: FAULTS[k].label });
        b.addEventListener('click', function () {
          if (done) return;
          if (k === fault) {
            b.classList.add('right'); done = true;
            if (firstTry) { found += 1; show(); }
            out.textContent = FAULTS[k].why; again.hidden = false;
            if (found >= 3) P.solve(chk);
          } else {
            b.classList.add('wrong'); b.disabled = true; firstTry = false;
            out.textContent = 'Ce n\'est pas cette panne. Les lignes montent-elles à 1 ? Franchement ou lentement ? Y a-t-il un ACK après l\'adresse ?';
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
