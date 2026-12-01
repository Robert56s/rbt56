/* UART - demos interactives. Les demos uart-frame et uart-decode sont dans assets/demos-base.js. */
(function () {
  'use strict';
  var P = window.PROTO, h = P.h, s = P.s;

  function title(el, text) { el.appendChild(h('div', { class: 'd-title', text: text })); }
  function checkOf(el) { return el.parentNode.querySelector('.check[data-custom]'); }
  function hex(v) { return '0x' + (v < 16 ? '0' : '') + v.toString(16).toUpperCase(); }
  function item(k, v) { return h('div', null, [h('div', { class: 'k', text: k }), h('div', { class: 'v', text: v })]); }
  function ones(v) { var n = 0; while (v) { n += v & 1; v >>= 1; } return n; }

  /* ---------- 1. les fils ---------- */
  P.demos['uart-wires'] = function (el) {
    title(el, 'Brancher deux cartes');
    var holder = h('div', { class: 'scroll' }), out = h('p', { class: 'out' });
    function draw(crossed) {
      var W = 560, svg = s('svg', { viewBox: '0 0 ' + W + ' 190', width: W, role: 'img' });
      [[8, 'Carte A', 150, 'end'], [402, 'Carte B', 402, 'start']].forEach(function (b, k) {
        svg.appendChild(s('rect', { class: 'fillbox', x: b[0], y: 16, width: 150, height: 158, rx: 10 }));
        svg.appendChild(s('text', { x: b[0] + 75, y: 36, 'text-anchor': 'middle', class: 'b', text: b[1] }));
        ['TX', 'RX', 'GND'].forEach(function (p, i) {
          svg.appendChild(s('text', { x: k ? b[0] + 10 : b[0] + 140, y: 74 + i * 40, 'text-anchor': k ? 'start' : 'end', class: 'b', text: p }));
        });
      });
      /* yA : hauteur de la broche sur la carte A, yB : sur la carte B */
      function wire(yA, yB, cls, fcls, toRight, bad) {
        var d = toRight ? 'M158,' + yA + ' H230 L330,' + yB + ' H' + (bad ? 402 : 390) : 'M402,' + yB + ' H330 L230,' + yA + ' H' + (bad ? 158 : 170);
        svg.appendChild(s('path', { class: 'wave ' + (bad ? 'sbad' : cls), d: d }));
        if (!bad) svg.appendChild(s('path', { class: fcls, d: toRight ? 'M402,' + yB + ' l-12,-6 v12 z' : 'M158,' + yA + ' l12,-6 v12 z' }));
      }
      if (crossed) {
        wire(70, 110, 's0', 'f0', true, false);
        wire(110, 70, 's1', 'f1', false, false);
      } else {
        wire(70, 70, 's0', 'f0', true, true);
        wire(110, 110, 's1', 'f1', true, true);
      }
      svg.appendChild(s('line', { class: 'ln', x1: 158, y1: 150, x2: 402, y2: 150 }));
      svg.appendChild(s('text', { x: 280, y: 166, 'text-anchor': 'middle', class: 'mut', text: 'masse commune' }));
      P.clear(holder); holder.appendChild(svg);
      out.textContent = crossed ? 'Le TX de chaque carte va sur le RX de l\'autre. Chaque fil a un seul émetteur.'
        : 'Erreur : les deux TX sont reliés ensemble et se battent. Les deux RX sont reliés ensemble et personne ne leur parle.';
    }
    el.appendChild(P.buttons([{ label: 'Croisé (correct)', v: true }, { label: 'Droit (erreur)', v: false }], function (it) { draw(it.v); }, 0));
    el.appendChild(holder); el.appendChild(out);
  };

  var BAUDS = [9600, 19200, 38400, 57600, 115200, 230400, 460800, 921600];
  P.demos['uart-baud'] = function (el) {
    title(el, 'Baud rate et durée d\'un bit');
    var kv = h('div', { class: 'kv' });
    function draw(i) {
      var b = BAUDS[i], us = 1e6 / b;
      P.clear(kv);
      kv.appendChild(item('Durée d\'un bit', P.fmt(us, us < 10 ? 2 : 1) + ' µs'));
      kv.appendChild(item('Caractères par seconde (8N1)', P.fmt(b / 10)));
      kv.appendChild(item('Temps pour 1000 caractères', P.fmt(1e7 / b, 1) + ' ms'));
    }
    var sl = P.slider({ label: 'Baud rate', min: 0, max: BAUDS.length - 1, step: 1, value: 4, format: function (i) { return P.fmt(BAUDS[i]) + ' bauds'; }, oninput: draw });
    el.appendChild(sl); el.appendChild(kv);
    el.appendChild(h('p', { class: 'note', text: 'En 8N1, un caractère occupe 10 bits sur le fil : 1 start, 8 données, 1 stop.' }));
    sl.refresh();
  };

  /* ---------- 2. la trame ---------- */
  P.demos['uart-order'] = function (el) {
    title(el, 'L\'ordre des bits sur le fil');
    var row = h('div', { class: 'bits' }), out = h('p', { class: 'out' });
    function draw(v) {
      P.clear(row);
      row.appendChild(h('div', { class: 'bit static g2' }, ['0', h('small', { text: 'start' })]));
      for (var i = 0; i < 8; i++) row.appendChild(h('div', { class: 'bit static g0' + (((v >> i) & 1) ? ' one' : '') }, [String((v >> i) & 1), h('small', { text: 'bit ' + i })]));
      row.appendChild(h('div', { class: 'bit static g2 one' }, ['1', h('small', { text: 'stop' })]));
      out.textContent = 'Octet ' + hex(v) + '. Sur le fil, le premier bit de données est le bit 0, le plus petit : ' + (v & 1) + '.';
    }
    el.appendChild(h('p', { class: 'small b', text: 'L\'octet, écrit comme d\'habitude (bit 7 à gauche)' }));
    el.appendChild(P.byteEditor(0x4B, draw));
    el.appendChild(h('p', { class: 'small b', text: 'Sur le fil, dans l\'ordre du temps (le premier envoyé à gauche)' }));
    el.appendChild(row); el.appendChild(out);
    draw(0x4B);
  };

  /* bits d'une trame : fmt = { data, parity: 'N' | 'E' | 'O', stop } */
  function frameBits(v, fmt) {
    var bits = [0], labs = ['start'], i, d = v & ((1 << fmt.data) - 1);
    for (i = 0; i < fmt.data; i++) { bits.push((d >> i) & 1); labs.push('bit ' + i); }
    if (fmt.parity !== 'N') { bits.push(fmt.parity === 'E' ? ones(d) % 2 : 1 - ones(d) % 2); labs.push('parité'); }
    for (i = 0; i < fmt.stop; i++) { bits.push(1); labs.push('stop'); }
    return { bits: bits, labs: labs };
  }
  P.demos['uart-format'] = function (el) {
    title(el, 'Régler le format');
    var fmt = { data: 8, parity: 'N', stop: 1 }, v = 0x4B, holder = h('div', { class: 'scroll' }), kv = h('div', { class: 'kv' }), out = h('p', { class: 'out' });
    function draw() {
      var f = frameBits(v, fmt), bits = [1].concat(f.bits, [1]), labs = ['repos'].concat(f.labs, ['repos']);
      var svg = P.waveSvg({ lanes: [{ label: 'TX', cls: 's1', bits: bits }], slotW: 42, laneH: 44, labelW: 40, slotLabels: labs });
      bits.forEach(function (b, i) { if (i > 0 && i < bits.length - 1) svg.appendChild(s('text', { x: 40 + (i + 0.5) * 42, y: 44, 'text-anchor': 'middle', class: 'b', text: String(b) })); });
      P.clear(holder); holder.appendChild(svg);
      P.clear(kv);
      kv.appendChild(item('Nom du format', fmt.data + fmt.parity + fmt.stop));
      kv.appendChild(item('Bits sur le fil par caractère', String(f.bits.length)));
      kv.appendChild(item('Part de bits utiles', P.fmt(100 * fmt.data / f.bits.length) + ' %'));
      var d = v & ((1 << fmt.data) - 1);
      out.textContent = fmt.parity === 'N' ? 'Pas de bit de parité.'
        : 'Les données contiennent ' + ones(d) + ' bit(s) à 1. Parité ' + (fmt.parity === 'E' ? 'paire' : 'impaire') + ' : le bit de parité vaut ' + f.bits[fmt.data + 1] + ', pour que le total de 1 soit ' + (fmt.parity === 'E' ? 'pair' : 'impair') + '.';
    }
    el.appendChild(h('p', { class: 'note', text: 'Cliquer sur un bit pour le changer.' }));
    el.appendChild(P.byteEditor(v, function (x) { v = x; draw(); }));
    el.appendChild(h('div', { class: 'row' }, [h('label', { text: 'Bits de données' }), P.buttons([{ label: '8', v: 8 }, { label: '7', v: 7 }], function (it) { fmt.data = it.v; draw(); }, 0)]));
    el.appendChild(h('div', { class: 'row' }, [h('label', { text: 'Parité' }), P.buttons([{ label: 'Aucune (N)', v: 'N' }, { label: 'Paire (E)', v: 'E' }, { label: 'Impaire (O)', v: 'O' }], function (it) { fmt.parity = it.v; draw(); }, 0)]));
    el.appendChild(h('div', { class: 'row' }, [h('label', { text: 'Bits de stop' }), P.buttons([{ label: '1', v: 1 }, { label: '2', v: 2 }], function (it) { fmt.stop = it.v; draw(); }, 0)]));
    el.appendChild(holder); el.appendChild(kv); el.appendChild(out);
    draw();
  };

  /* ---------- 3. la reception ---------- */
  P.demos['uart-sampling'] = function (el) {
    title(el, 'Où le récepteur lit chaque bit');
    var v = 0x4B, pct = +(el.getAttribute('data-start') || 0), holder = h('div', { class: 'scroll' }), out = h('p', { class: 'out' });
    function draw() {
      var T = 46, LWd = 76, bits = [1, 0], i, k;
      for (i = 0; i < 8; i++) bits.push((v >> i) & 1);
      bits.push(1, 1);
      var W = LWd + bits.length * T + 8, svg = s('svg', { viewBox: '0 0 ' + W + ' 150', width: W, role: 'img' });
      var yHi = 34, yLo = 70, xe = LWd + T, r = 1 + pct / 100, got = 0, bad = 0, stopOk = true;
      for (i = 0; i <= bits.length; i++) svg.appendChild(s('line', { class: 'thin', x1: LWd + i * T, y1: 20, x2: LWd + i * T, y2: 84 }));
      ['repos', 'start', 'bit 0', 'bit 1', 'bit 2', 'bit 3', 'bit 4', 'bit 5', 'bit 6', 'bit 7', 'stop', 'repos'].forEach(function (t, j) {
        svg.appendChild(s('text', { class: 'mut', x: LWd + (j + 0.5) * T, y: 12, 'text-anchor': 'middle', text: t }));
      });
      svg.appendChild(s('text', { x: 4, y: 56, class: 'b', text: 'Ligne' }));
      svg.appendChild(s('path', { class: 'wave s1', d: P.wavePath(bits, LWd, yHi, yLo, T) }));
      svg.appendChild(s('text', { x: 4, y: 108, class: 'b', text: 'Bit lu' }));
      svg.appendChild(s('text', { x: 4, y: 130, class: 'mut', text: 'Bit envoyé' }));
      for (k = 0; k < 10; k++) {
        var x = xe + T * r * (k + 0.5), slot = 1 + Math.floor((x - xe) / T), val = bits[Math.min(Math.max(slot, 0), bits.length - 1)], ok = slot === 1 + k;
        if (!ok) bad += 1;
        if (k >= 1 && k <= 8 && val) got |= 1 << (k - 1);
        if (k === 9 && !val) stopOk = false;
        svg.appendChild(s('line', { class: 'dash', x1: x, y1: 22, x2: x, y2: 94 }));
        svg.appendChild(s('circle', { cx: x, cy: val ? yHi : yLo, r: 4.5, class: ok ? 'fok' : 'fbad' }));
        svg.appendChild(s('text', { x: x, y: 108, 'text-anchor': 'middle', class: 'b ' + (ok ? 'fok' : 'fbad'), text: String(val) }));
        svg.appendChild(s('text', { x: LWd + (1 + k + 0.5) * T, y: 130, 'text-anchor': 'middle', class: 'mut', text: String(bits[1 + k]) }));
      }
      P.clear(holder); holder.appendChild(svg);
      var slip = Math.abs(pct) * 9.5 / 100;
      out.textContent = 'Au bit de stop, le point de lecture a glissé de ' + P.fmt(slip, 2) + ' bit. ' +
        (bad === 0 ? 'Chaque lecture tombe dans le bon bit : octet reçu ' + hex(got) + '.'
          : bad + ' lecture(s) tombent dans le bit voisin : octet reçu ' + hex(got) + (stopOk ? '' : ', avec une erreur de trame') + '.');
    }
    var sl = P.slider({
      label: 'Écart de vitesse du récepteur', min: -10, max: 10, step: 0.5, value: pct,
      format: function (x) { return (x > 0 ? '+' : '') + P.fmt(x, 1) + ' %'; }, oninput: function (x) { pct = x; draw(); }
    });
    el.appendChild(h('p', { class: 'note', text: 'Cliquer sur un bit pour le changer.' }));
    el.appendChild(P.byteEditor(v, function (x) { v = x; draw(); }));
    el.appendChild(sl); el.appendChild(holder); el.appendChild(out);
    el.appendChild(h('p', { class: 'note', text: 'Traits pointillés : les instants où le récepteur lit la ligne, comptés depuis le front descendant du bit de start. Écart positif : le récepteur compte trop lentement.' }));
    sl.refresh();
  };

  /* ---------- simulation bit a bit ----------
     La ligne est decrite par OS echantillons par bit de l'emetteur. Repos = 1. */
  var OS = 16;
  function txLine(text, fmt, gap) {
    var line = [], i, j;
    function put(b, n) { for (var k = 0; k < n * OS; k++) line.push(b); }
    put(1, 3);
    for (i = 0; i < text.length; i++) {
      var f = frameBits(text.charCodeAt(i), fmt);
      for (j = 0; j < f.bits.length; j++) put(f.bits[j], 1);
      put(1, gap);
    }
    /* long repos a la fin, pour qu'un recepteur beaucoup plus lent puisse finir sa trame */
    put(1, 140);
    return line;
  }
  /* ratio = duree d'un bit du recepteur / duree d'un bit de l'emetteur */
  function receive(line, ratio, fmt) {
    var rb = OS * ratio, out = [], pos = 1, n = line.length;
    function at(x) { var k = Math.round(x); return k < n ? line[k] : null; }
    while (pos < n) {
      /* attendre un front descendant */
      while (pos < n && !(line[pos - 1] === 1 && line[pos] === 0)) pos += 1;
      if (pos >= n) break;
      if (at(pos + rb / 2) !== 0) { pos += 1; continue; }
      var v = 0, k, b, bad = false, np = fmt.parity !== 'N' ? 1 : 0;
      for (k = 0; k < fmt.data; k++) { b = at(pos + rb * (1.5 + k)); if (b === null) { bad = true; break; } if (b) v |= 1 << k; }
      if (bad) break;
      var perr = false;
      if (np) { b = at(pos + rb * (1.5 + fmt.data)); if (b === null) break; perr = ((ones(v) + b) % 2) !== (fmt.parity === 'E' ? 0 : 1); }
      var sp = pos + rb * (1.5 + fmt.data + np), st = at(sp);
      if (st === null) break;
      out.push({ v: v, ferr: st === 0, perr: perr });
      pos = Math.round(sp) + 1;
    }
    return out;
  }
  function show(c) { return c >= 32 && c <= 126 ? String.fromCharCode(c) : '.'; }
  function summary(text, res, idle) {
    var kv = h('div', { class: 'kv' });
    kv.appendChild(item('Texte envoyé', text + ' (' + text.length + ' octets)'));
    kv.appendChild(item('Texte reçu', res.length ? res.map(function (r) { return show(r.v); }).join('') : 'rien'));
    kv.appendChild(item('Octets reçus', String(res.length)));
    kv.appendChild(item('Erreurs de trame', String(res.filter(function (r) { return r.ferr; }).length)));
    kv.appendChild(item('Erreurs de parité', String(res.filter(function (r) { return r.perr; }).length)));
    kv.appendChild(item('Ligne au repos, vue du récepteur', String(idle)));
    var wrap = h('div', null, kv);
    if (res.length) wrap.appendChild(h('p', { class: 'small mono', text: 'Reçu, en hexadécimal : ' + res.map(function (r) { return hex(r.v).slice(2); }).join(' ') }));
    return wrap;
  }
  var N81 = { data: 8, parity: 'N', stop: 1 };

  P.demos['uart-garble'] = function (el) {
    title(el, 'Le récepteur n\'a pas le bon baud rate');
    var text = 'Bonjour', holder = h('div'), out = h('p', { class: 'out' });
    var list = [{ label: '9 600', b: 9600 }, { label: '57 600', b: 57600 }, { label: '115 200', b: 115200 }, { label: '230 400', b: 230400 }];
    el.appendChild(h('p', { class: 'note', text: 'L\'émetteur envoie "' + text + '" à 115 200 bauds. Baud rate du récepteur :' }));
    el.appendChild(P.buttons(list, function (it) {
      var res = receive(txLine(text, N81, 1), 115200 / it.b, N81);
      P.clear(holder); holder.appendChild(summary(text, res, 1));
      out.textContent = it.b === 115200 ? 'Même vitesse des deux côtés : le texte arrive intact.'
        : it.b < 115200 ? 'Le récepteur compte trop lentement : il saute des bits et fabrique moins d\'octets, tous faux.'
          : 'Le récepteur compte trop vite : il lit plusieurs fois le même bit et fabrique trop d\'octets, tous faux.';
    }, 2));
    el.appendChild(holder); el.appendChild(out);
  };

  /* ---------- 4. niveaux ---------- */
  P.demos['uart-levels'] = function (el) {
    title(el, 'Le même octet, quatre façons de le porter');
    var holder = h('div', { class: 'scroll' }), out = h('p', { class: 'out' }), v = 0x4B;
    var list = [
      { label: 'Logique 3,3 V', hi: '3,3 V', lo: '0 V', kind: 'ttl', txt: 'Logique 3,3 V : 0 V pour un 0, 3,3 V pour un 1. C\'est ce qui sort directement d\'un microcontrôleur ou d\'un FPGA. Fait pour quelques dizaines de centimètres.' },
      { label: 'Logique 5 V', hi: '5 V', lo: '0 V', kind: 'ttl', txt: 'Logique 5 V : la même chose avec 5 V. Attention aux broches 3,3 V qui ne supportent pas 5 V.' },
      { label: 'RS-232', hi: '+6 V', lo: '-6 V', kind: '232', txt: 'RS-232 : les niveaux sont inversés et bien plus grands. Un 1 est une tension négative (de -3 à -15 V), un 0 une tension positive (de +3 à +15 V). Fait pour quelques mètres de câble.' },
      { label: 'RS-485', hi: '', lo: '', kind: '485', txt: 'RS-485 : une paire différentielle, où le récepteur lit la différence entre deux fils. Des dizaines ou des centaines de mètres, et plusieurs appareils sur la même paire. Les noms A et B ne désignent pas toujours le même fil d\'un fabricant à l\'autre.' }
    ];
    el.appendChild(P.buttons(list, function (it) {
      var bits = [1, 1, 0], i, T = 40, LWd = 62;
      for (i = 0; i < 8; i++) bits.push((v >> i) & 1);
      bits.push(1, 1);
      var W = LWd + bits.length * T + 8, svg = s('svg', { viewBox: '0 0 ' + W + ' 120', width: W, role: 'img' }), yHi = 30, yLo = 86;
      var inv = bits.map(function (b) { return 1 - b; });
      ['repos', 'repos', 'start', 'b0', 'b1', 'b2', 'b3', 'b4', 'b5', 'b6', 'b7', 'stop', 'repos'].forEach(function (t, j) {
        svg.appendChild(s('text', { class: 'mut', x: LWd + (j + 0.5) * T, y: 12, 'text-anchor': 'middle', text: t }));
        svg.appendChild(s('text', { class: 'b', x: LWd + (j + 0.5) * T, y: 112, 'text-anchor': 'middle', text: String(bits[j]) }));
      });
      if (it.kind === '485') {
        svg.appendChild(s('path', { class: 'wave s0', d: P.wavePath(bits, LWd, yHi, yLo, T) }));
        svg.appendChild(s('path', { class: 'wave sclk', d: P.wavePath(inv, LWd, yHi, yLo, T) }));
        svg.appendChild(s('text', { x: 4, y: yHi + 4, class: 'f0 b', text: 'un fil' }));
        svg.appendChild(s('text', { x: 4, y: yLo + 4, class: 'fclk b', text: 'l\'autre' }));
      } else {
        svg.appendChild(s('text', { x: 4, y: yHi + 4, class: 'mut', text: it.hi }));
        svg.appendChild(s('text', { x: 4, y: yLo + 4, class: 'mut', text: it.lo }));
        if (it.kind === '232') {
          svg.appendChild(s('line', { class: 'dash', x1: LWd, y1: (yHi + yLo) / 2, x2: W - 8, y2: (yHi + yLo) / 2 }));
          svg.appendChild(s('text', { x: 4, y: (yHi + yLo) / 2 + 4, class: 'mut', text: '0 V' }));
        }
        svg.appendChild(s('path', { class: 'wave s1', d: P.wavePath(it.kind === '232' ? inv : bits, LWd, yHi, yLo, T) }));
      }
      P.clear(holder); holder.appendChild(svg);
      out.textContent = it.txt;
    }, 0));
    el.appendChild(holder); el.appendChild(out);
    el.appendChild(h('p', { class: 'note', text: 'En bas de chaque case, le bit transporté. La trame est la même partout, seule la tension change.' }));
  };

  P.demos['uart-flow'] = function (el) {
    title(el, 'Un récepteur plus lent que l\'émetteur');
    var CAP = 8, st, timer = null, flow = false, cells = h('div', { class: 'bits' }), kv = h('div', { class: 'kv' }), out = h('p', { class: 'out' });
    function reset() { st = { buf: 0, sent: 0, read: 0, lost: 0, t: 0, wait: false }; }
    function draw() {
      P.clear(cells);
      for (var i = 0; i < CAP; i++) cells.appendChild(h('div', { class: 'bit static' + (i < st.buf ? ' one' : '') }, [i < st.buf ? 'x' : '-', h('small', { text: 'case ' + (i + 1) })]));
      P.clear(kv);
      kv.appendChild(item('Octets envoyés', String(st.sent)));
      kv.appendChild(item('Octets traités', String(st.read)));
      kv.appendChild(item('Octets perdus', String(st.lost)));
      out.textContent = !flow ? (st.lost ? 'Le tampon est plein : les octets qui arrivent sont perdus.' : 'L\'émetteur envoie sans se soucier du récepteur.')
        : st.wait ? 'Tampon presque plein : le récepteur demande d\'attendre, l\'émetteur fait une pause.' : 'Le récepteur a de la place : l\'émetteur envoie.';
      out.style.color = st.lost ? 'var(--bad)' : '';
    }
    function stop() { if (timer) { clearInterval(timer); timer = null; go.textContent = 'Démarrer'; } }
    function tick() {
      st.t += 1;
      if (flow) { if (st.buf >= CAP - 2) st.wait = true; else if (st.buf <= 2) st.wait = false; } else st.wait = false;
      if (!st.wait) { st.sent += 1; if (st.buf < CAP) st.buf += 1; else st.lost += 1; }
      if (st.t % 3 === 0 && st.buf > 0) { st.buf -= 1; st.read += 1; }
      draw();
      if (st.sent >= 60) stop();
    }
    var go = h('button', { type: 'button', class: 'primary', text: 'Démarrer' });
    go.addEventListener('click', function () {
      if (timer) { stop(); return; }
      if (st.sent >= 60) reset();
      go.textContent = 'Pause'; timer = setInterval(tick, 160);
    });
    var again = h('button', { type: 'button', text: 'Recommencer' });
    again.addEventListener('click', function () { stop(); reset(); draw(); });
    el.appendChild(P.buttons([{ label: 'Sans contrôle de flux' }, { label: 'Avec RTS/CTS' }], function (it, i) { flow = i === 1; if (st) { stop(); reset(); draw(); } }, 0));
    el.appendChild(h('p', { class: 'small b', text: 'Tampon du récepteur' })); el.appendChild(cells);
    el.appendChild(h('div', { class: 'row' }, [go, again])); el.appendChild(kv); el.appendChild(out);
    el.appendChild(h('p', { class: 'note', text: 'L\'émetteur envoie 3 octets pendant que le récepteur en traite 1.' }));
    reset(); draw();
  };

  /* ---------- 5. pannes ---------- */
  var MSG = 'Salut';
  var FAULTS = {
    none: { label: 'Aucune panne', run: function () { return { res: receive(txLine(MSG, N81, 3), 1, N81), idle: 1 }; }, why: 'Même baud rate, même format, fils croisés : le texte arrive intact.' },
    baud: { label: 'Baud rate différent des deux côtés', run: function () { return { res: receive(txLine(MSG, N81, 3), 2, N81), idle: 1 }; }, why: 'Le récepteur est réglé à la moitié de la vitesse. Il saute un bit sur deux : moins d\'octets que prévu, et tous faux. Selon le texte, il signale ou non des erreurs de trame.' },
    swap: { label: 'TX et RX non croisés', run: function () { return { res: [], idle: 1 }; }, why: 'Le RX du récepteur n\'est relié à aucun TX. La ligne reste au repos et rien n\'arrive, sans aucune erreur signalée.' },
    invert: {
      label: 'Niveaux inversés (RS-232 branché sans convertisseur)',
      run: function () { return { res: receive(txLine(MSG, N81, 3).map(function (b) { return 1 - b; }), 1, N81), idle: 0 }; },
      why: 'La ligne est à 0 au repos au lieu de 1. Le récepteur prend les bits de données pour des bits de start : des octets faux et des erreurs de trame.'
    },
    parity: { label: 'Parité réglée d\'un seul côté', run: function () { return { res: receive(txLine(MSG, N81, 3), 1, { data: 8, parity: 'E', stop: 1 }), idle: 1 }; }, why: 'L\'émetteur est en 8N1, le récepteur attend 8E1. Les données sont bonnes, mais le récepteur prend le bit de stop pour un bit de parité : erreur de parité sur les octets qui ont un nombre pair de 1.' }
  };
  P.demos['uart-faults'] = function (el) {
    title(el, 'Recevoir un texte, avec une panne');
    var keys = ['none', 'baud', 'swap', 'invert', 'parity'], sel = h('select', { 'aria-label': 'Panne' }), holder = h('div'), out = h('p', { class: 'out' });
    keys.forEach(function (k) { sel.appendChild(h('option', { value: k, text: FAULTS[k].label })); });
    function draw() { var r = FAULTS[sel.value].run(); P.clear(holder); holder.appendChild(summary(MSG, r.res, r.idle)); out.textContent = FAULTS[sel.value].why; }
    sel.addEventListener('change', draw);
    el.appendChild(h('div', { class: 'row' }, [h('label', { text: 'Panne' }), sel]));
    el.appendChild(holder); el.appendChild(out);
    el.appendChild(h('p', { class: 'note', text: 'Simulation bit à bit : la ligne est reconstruite, puis lue par un récepteur qui cherche les fronts descendants et lit au milieu de chaque bit. Un point remplace un caractère non affichable.' }));
    draw();
  };
  P.demos['uart-fault-quiz'] = function (el) {
    title(el, 'Diagnostic : quelle est la panne ?');
    var chk = checkOf(el), pool = ['baud', 'swap', 'invert', 'parity'], fault = null, last = null, found = 0, firstTry = true, done = false;
    var holder = h('div'), out = h('p', { class: 'out' }), score = h('p', { class: 'b' }), choices = h('div', { class: 'check', style: 'border:none;margin:0;padding:0' });
    var again = h('button', { type: 'button', text: 'Panne suivante' });
    function show2() { score.textContent = 'Pannes trouvées du premier coup : ' + found + ' sur 3.'; }
    function fresh() {
      do { fault = pool[Math.floor(Math.random() * pool.length)]; } while (fault === last);
      last = fault; firstTry = true; done = false; again.hidden = true;
      var r = FAULTS[fault].run();
      P.clear(holder); holder.appendChild(summary(MSG, r.res, r.idle));
      out.textContent = 'Le terminal devrait afficher "' + MSG + '". Regarder ce qui est reçu, puis choisir la cause.';
      P.clear(choices);
      var wrap = h('div', { class: 'choices' });
      pool.forEach(function (k) {
        var b = h('button', { type: 'button', text: FAULTS[k].label, 'data-fault': k });
        b.addEventListener('click', function () {
          if (done) return;
          if (k === fault) {
            b.classList.add('right'); done = true;
            if (firstTry) { found += 1; show2(); }
            out.textContent = FAULTS[k].why; again.hidden = false;
            if (found >= 3) P.solve(chk);
          } else {
            b.classList.add('wrong'); b.disabled = true; firstTry = false;
            out.textContent = 'Ce n\'est pas cette panne. Regarder le nombre d\'octets reçus, les deux compteurs d\'erreurs et le niveau de la ligne au repos.';
          }
        });
        wrap.appendChild(b);
      });
      choices.appendChild(wrap);
    }
    again.addEventListener('click', fresh);
    el.appendChild(holder); el.appendChild(choices); el.appendChild(out); el.appendChild(h('div', { class: 'row' }, [again])); el.appendChild(score);
    el._fault = function () { return fault; };
    show2(); fresh();
  };
})();
