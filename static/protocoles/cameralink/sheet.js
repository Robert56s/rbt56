/* Camera Link - tables de l'aide-memoire, construites a partir de course.js
   pour qu'elles ne puissent pas diverger des demos. */
(function () {
  'use strict';
  var P = window.PROTO, h = P.h, cl = P.cl;

  function table(id, head, rows) {
    var t = document.getElementById(id);
    if (!t) return;
    t.appendChild(h('thead', null, h('tr', null, head.map(function (c) { return h('th', { text: c }); }))));
    t.appendChild(h('tbody', null, rows.map(function (r) {
      return h('tr', null, r.map(function (c, i) { return h(i === 0 ? 'th' : 'td', { text: String(c) }); }));
    })));
  }

  document.addEventListener('DOMContentLoaded', function () {
    table('t-pairs', ['Paire', 'Rôle', 'Sens', 'Résistance de 100 Ω'], cl.pairs.map(function (p) {
      return [p.name, p.role, p.toFg ? 'caméra vers frame grabber' : 'frame grabber vers caméra', p.toFg ? 'côté frame grabber' : 'dans la caméra'];
    }));

    var rows = cl.lanes.map(function (l) {
      return [l.name].concat(l.tx.map(function (t) { return cl.name[t] + ' (' + t + ')'; }));
    });
    rows.push(['Xclk'].concat(cl.clk.map(function (b) { return b ? 'haut' : 'bas'; })));
    table('t-slots', ['Paire', 'Case 1', 'Case 2', 'Case 3', 'Case 4', 'Case 5', 'Case 6', 'Case 7'], rows);

    function port(name, list) { return ['Port ' + name].concat(list.map(function (t) { return String(t); })); }
    table('t-ports', ['', 'bit 0', 'bit 1', 'bit 2', 'bit 3', 'bit 4', 'bit 5', 'bit 6', 'bit 7'], [
      port('A', cl.portA), port('B', cl.portB), port('C', cl.portC)
    ]);
    var tp = document.getElementById('t-ports');
    if (tp) {
      tp.parentNode.parentNode.insertBefore(h('p', { class: 'small', text: 'LVAL : entrée ' + cl.LVAL + '. FVAL : entrée ' + cl.FVAL + '. DVAL : entrée ' + cl.DVAL + '. Spare : entrée ' + cl.SPARE + '.' }), tp.parentNode.nextSibling);
    }

    table('t-pins', ['Signal', 'Broche côté caméra', 'Broche côté frame grabber'], cl.pins.map(function (p) { return [p.sig, p.cam, p.fg]; }));
  });
})();
