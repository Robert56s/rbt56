/* Packages de composants - les ecrans : catalogue, fiche, comparateur, aide au choix, feuille a imprimer. */
(function () {
  'use strict';
  var P = window.PKG, S = P.shapes, U = P.ui, h = U.h, fmt = U.fmt;
  var st = U.store.get('state', {}), root, shared = null, catScroll = 0, lastRoute = '';
  st.cat = st.cat || 'all'; st.mount = st.mount || 'all';
  if (st.real === undefined) st.real = true;
  if (st.pcb === undefined) st.pcb = true;
  st.objs = st.objs || ['c25', 'riz'];
  st.cmp = (st.cmp || []).filter(U.byId);
  st.wiz = st.wiz || {};
  st.q = '';
  function save() { var c = {}, k; for (k in st) if (k !== 'q') c[k] = st[k]; U.store.set('state', c); }
  function num(v) { var n = parseFloat(String(v == null ? '' : v).replace(',', '.')); return isFinite(n) ? n : 0; }
  function plain(s) { s = String(s).toLowerCase(); return s.normalize ? s.normalize('NFD').replace(/[̀-ͯ]/g, '') : s; }
  function chipLook(p, cat) { return p.fam === 'chip' && cat && p.cats.indexOf(cat) >= 0 ? cat : undefined; }
  function go(hash) { location.hash = hash; }

  /* ---------- en-tete ---------- */
  function toggleTheme() {
    var cur = document.documentElement.getAttribute('data-theme');
    if (!cur) cur = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    cur = cur === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', cur);
    try { localStorage.setItem('proto:theme', JSON.stringify(cur)); } catch (e) { /* rien */ }
  }
  function header(r) {
    var links = [['', 'Catalogue'], ['comparer', 'Comparer' + (st.cmp.length ? ' (' + st.cmp.length + ')' : '')], ['choisir', 'Aide au choix'], ['imprimer', 'Imprimer']];
    var nav = h('nav', {}, links.map(function (l) {
      return h('a', { href: '#/' + l[0], class: (r.name === l[0] || (r.name === 'p' && l[0] === '')) ? 'active' : '', text: l[1] });
    }));
    nav.appendChild(h('button', { type: 'button', class: 'calbtn ' + (U.cal.done() ? 'ok' : 'todo'), text: U.cal.done() ? 'Écran calibré' : 'Calibrer l\'écran', onclick: U.calDialog }));
    nav.appendChild(h('button', { type: 'button', class: 'theme-btn', text: 'Thème', title: 'Clair ou sombre', onclick: toggleTheme }));
    return h('header', { class: 'site-header no-print' }, [h('a', { class: 'brand', href: '#/', text: 'Packages de composants' }), nav]);
  }
  function calNote() {
    if (U.cal.done()) return null;
    return h('div', { class: 'box warn no-print' }, [
      h('span', { class: 'label', text: 'Écran non calibré' }),
      h('span', { text: 'Les tailles affichées sont approximatives tant que l\'écran n\'est pas calibré. Le réglage prend dix secondes avec une carte bancaire ou une règle. ' }),
      h('button', { type: 'button', class: 'primary', text: 'Calibrer l\'écran', onclick: U.calDialog })
    ]);
  }

  function addNote(box) { var n = calNote(); if (n) box.appendChild(n); }

  /* ---------- vue 3D partagee ---------- */
  function panel3d(getPkgs, getLook) {
    var holder = h('div', { class: 'gl-holder' }), info = h('span', { class: 'gl-info' }), v, first = true;
    if (!shared) {
      shared = { cv: h('canvas', { class: 'gl' }), cb: null };
      shared.v = P.Viewer(shared.cv, function (s) { if (shared.cb) shared.cb(s); });
    }
    v = shared.v;
    if (!v) return h('p', { class: 'muted', text: 'La vue 3D demande WebGL, qui n\'est pas disponible dans ce navigateur.' });
    shared.cb = function (s) {
      var k = s.zoom / U.cal.pxmm();
      info.textContent = Math.abs(k - 1) < 0.03 ? 'Taille réelle' : k > 1 ? 'Agrandi ' + fmt(k, k < 10 ? 1 : 0) + ' fois' : 'Réduit ' + fmt(1 / k, 1) + ' fois';
    };
    holder.appendChild(shared.cv);
    function scene(fit) {
      var pk = getPkgs(), all = [], x = 0, bb;
      pk.forEach(function (p) {
        var b = S.build(p, { look: getLook ? getLook(p) : undefined }), list = st.pcb ? S.board(p, b).concat(b.solids) : b.solids, lb = S.bbox(list), dx = 0, dy = 0;
        if (pk.length > 1) {
          dx = x - lb.lo[0]; dy = -(lb.lo[1] + lb.hi[1]) / 2;
          x += lb.hi[0] - lb.lo[0] + Math.max(1.5, (lb.hi[0] - lb.lo[0]) * 0.12);
        }
        all = all.concat(dx || dy ? S.shift(list, dx, dy, 0) : list);
      });
      if (!all.length) return;
      bb = S.bbox(all);
      if (st.coin3d) { all = all.concat(S.coin(bb.hi[0] + 2.5 + 11.94, (bb.lo[1] + bb.hi[1]) / 2, st.pcb ? -1.6 : 0)); bb = S.bbox(all); }
      v.set(S.mesh(all), bb);
      if (first && pk.length === 1 && pk[0].yaw !== undefined) v.angle(pk[0].yaw, 34);
      else if (first) v.angle(-32, 34);
      if (fit || first) { first = false; setTimeout(v.fit, 0); }
    }
    function tog(key, label) {
      var b = h('button', { type: 'button', class: st[key] ? 'on' : '', text: label });
      b.addEventListener('click', function () { st[key] = !st[key]; save(); b.className = st[key] ? 'on' : ''; scene(true); });
      return b;
    }
    var ctl = h('div', { class: 'row' }, [
      tog('pcb', 'Carte et pads'), tog('coin3d', 'Pièce de 25 cents'),
      h('span', { class: 'sep' }),
      h('button', { type: 'button', text: 'Dessus', onclick: function () { v.angle(0, 90); } }),
      h('button', { type: 'button', text: 'Face', onclick: function () { v.angle(0, 4); } }),
      h('button', { type: 'button', text: 'Trois quarts', onclick: function () { v.angle(-32, 34); } }),
      h('span', { class: 'sep' }),
      h('button', { type: 'button', text: 'Zoom -', onclick: function () { v.zoom(v.zoom() / 1.3); } }),
      h('button', { type: 'button', text: 'Zoom +', onclick: function () { v.zoom(v.zoom() * 1.3); } }),
      h('button', { type: 'button', text: 'Ajuster', onclick: v.fit }),
      h('button', { type: 'button', text: 'Taille réelle', onclick: function () { v.zoom(U.cal.pxmm()); } })
    ]);
    var el = h('div', {}, [holder, h('div', { class: 'gl-bar' }, [info, h('span', { class: 'muted small', text: 'Glisser pour tourner. Pincer, ou Ctrl et la molette, pour zoomer.' })]), ctl]);
    el.refresh = scene;
    setTimeout(function () { scene(true); }, 0);
    return el;
  }

  /* ---------- catalogue ---------- */
  function fitScale(p, look) {
    var t = S.build(p, { look: look }).top;
    return Math.min(80, 118 / (t.hi[0] - t.lo[0]), 76 / (t.hi[1] - t.lo[1]));
  }
  function card(p, look, extra) {
    var px = U.cal.pxmm(), scale = st.real ? px : fitScale(p, look), d = U.partSvg(p, { view: 'top', scale: scale, look: look, pad: 2 });
    return h('a', { class: 'pk', href: '#/p/' + p.id, onclick: function () { st.look = look || null; } }, [
      h('span', { class: 'pk-draw mat', html: d.html }),
      st.real ? null : h('span', { class: 'pk-zoom', text: Math.abs(scale / px - 1) < 0.05 ? 'taille réelle' : scale >= px ? 'agrandi ' + fmt(scale / px, 1) + ' fois' : 'réduit ' + fmt(px / scale, 1) + ' fois' }),
      h('span', { class: 'pk-name', text: p.name }),
      p.alt ? h('span', { class: 'pk-alt', text: p.alt }) : null,
      h('span', { class: 'pk-dim', text: U.sizeText(p, look) }),
      U.level(p.lvl),
      extra || null
    ]);
  }
  function viewCatalogue(main) {
    var list = h('div', {}), count = h('span', { class: 'muted small' });
    function fill() {
      var q = plain(st.q), groups = [], byG = {}, n = 0, px = U.cal.pxmm();
      list.innerHTML = '';
      P.list.forEach(function (p) {
        if (st.cat !== 'all' && p.cats.indexOf(st.cat) < 0) return;
        if (st.mount === 'smd' && !p.smd) return;
        if (st.mount === 'tht' && p.smd) return;
        if (q && plain(p.name + ' ' + (p.alt || '') + ' ' + (p.ex || '') + ' ' + p.grp).indexOf(q) < 0) return;
        if (!byG[p.grp]) { byG[p.grp] = []; groups.push(p.grp); }
        byG[p.grp].push(p); n++;
      });
      count.textContent = n + ' package' + (n > 1 ? 's' : '');
      if (st.real) {
        list.appendChild(h('div', { class: 'ref mat' }, [
          U.objEl(U.objById('c25'), px), U.ruler(Math.max(20, Math.min(50, Math.floor((Math.min(window.innerWidth, 900) - 60 - 24 * px) / px / 10) * 10)), px),
          h('span', { class: 'ref-txt', text: U.cal.done() ? 'Repères en taille réelle : une pièce de 25 cents et une règle en millimètres.' : 'Repères : une pièce de 25 cents et une règle. Écran non calibré, les tailles sont approximatives.' })
        ]));
      }
      if (!n) list.appendChild(h('p', { class: 'muted', text: 'Aucun package ne correspond à ces filtres.' }));
      groups.forEach(function (g) {
        list.appendChild(h('h3', { text: g }));
        list.appendChild(h('div', { class: 'pks' }, byG[g].map(function (p) { return card(p, chipLook(p, st.cat)); })));
      });
    }
    var cats = [{ id: 'all', label: 'Tous' }].concat(P.cats.map(function (c) { return { id: c.id, label: c.name }; }));
    var catSeg = h('div', {}), mountSeg = h('div', {}), sizeSeg = h('div', {});
    function segs() {
      catSeg.innerHTML = ''; mountSeg.innerHTML = ''; sizeSeg.innerHTML = '';
      catSeg.appendChild(U.seg(cats, st.cat, function (id) { st.cat = id; save(); segs(); fill(); }, 'wrap'));
      mountSeg.appendChild(U.seg([{ id: 'all', label: 'SMD et traversant' }, { id: 'smd', label: 'SMD' }, { id: 'tht', label: 'Traversant' }], st.mount, function (id) { st.mount = id; save(); segs(); fill(); }));
      sizeSeg.appendChild(U.seg([{ id: 'r', label: 'Taille réelle' }, { id: 'z', label: 'Agrandi' }], st.real ? 'r' : 'z', function (id) { st.real = id === 'r'; save(); segs(); fill(); }));
    }
    var search = h('input', { type: 'text', placeholder: 'Chercher : 0603, SOT-23, ATmega', 'aria-label': 'Chercher un package', value: st.q });
    search.addEventListener('input', function () { st.q = search.value; fill(); });
    main.appendChild(h('div', { class: 'hero' }, [
      h('div', { class: 'kicker', text: 'Outil' }),
      h('h1', { text: 'Packages de composants' }),
      h('p', { class: 'goal', text: 'Voir la vraie taille d\'un package avant de commander, et choisir celui qui convient au projet.' }),
      h('p', { text: 'Chaque dessin est à l\'échelle. Un clic sur un package ouvre sa fiche : vue 3D, dimensions, pads, footprint KiCad et difficulté de soudure.' })
    ]));
    addNote(main);
    main.appendChild(h('div', { class: 'filters panel' }, [catSeg, h('div', { class: 'row' }, [mountSeg, sizeSeg, search, count])]));
    main.appendChild(list);
    main.appendChild(h('details', { class: 'panel about' }, [
      h('summary', { text: 'Sources et limites' }),
      h('p', { text: 'Les dimensions sont des valeurs nominales. Un même nom de package varie de quelques dixièmes de millimètre d\'un fabricant à l\'autre : avant de dessiner un footprint, lire le dessin coté dans la fiche technique de la pièce.' }),
      h('ul', {}, [
        h('li', { text: 'Pads, contours et zones de garde : librairie de footprints fournie avec KiCad 10.' }),
        h('li', { text: 'Résistances chip : puissances, tensions et épaisseurs des séries Yageo RC et Vishay CRCW.' }),
        h('li', { text: 'Boîtiers TO, SOT, DO et résistances thermiques : fiches techniques onsemi, Vishay, STMicroelectronics et Diodes Incorporated.' }),
        h('li', { text: 'BGA-484 : guide des boîtiers PolarFire SoC de Microchip. Quartz HC-49 : Abracon. DEL : Kingbright.' }),
        h('li', { text: 'Connecteurs, boutons et potentiomètres : fiches techniques JST, Molex, Phoenix Contact, HRO, On Shore, CUI, Hirose, Amphenol, Omron, C&K, CTS, Runtron, Piher, Bourns et Alps Alpine. Chaque modèle a ses propres cotes : celles du catalogue sont celles de la pièce nommée dans la fiche.' }),
        h('li', { text: 'Pièces de monnaie : Monnaie royale canadienne. Carte de calibration : format ID-1 de la norme ISO/IEC 7810.' })
      ]),
      h('p', { text: 'Ce qui n\'est qu\'un ordre de grandeur : les capacités maximales par taille de condensateur, les courants des diodes et des inductances, et les seuils de l\'aide au choix. Ils servent à dégrossir, pas à valider un design.' })
    ]));
    segs(); fill();
  }

  /* ---------- fiche d'un package ---------- */
  function kv(k, v) { return h('div', {}, [h('div', { class: 'k', text: k }), h('div', { class: 'v', text: v })]); }
  function padSummary(p) {
    var K = S.build(p, {}).K, sizes = {}, best = null, n = 0, drill = 0, k;
    K.pads.forEach(function (q) {
      if (q.sh === 'p' || q.t === 'n') return;
      n++; if (q.d) drill = q.d;
      k = fmt(Math.max(q.w, q.h)) + ' x ' + fmt(Math.min(q.w, q.h));
      sizes[k] = (sizes[k] || 0) + 1;
    });
    for (k in sizes) if (!best || sizes[k] > sizes[best]) best = k;
    if (!n) return '';
    return n + ' pads, la plupart de ' + best + ' mm' + (drill ? ', trous de ' + fmt(drill) + ' mm' : '');
  }
  function viewDetail(p, main) {
    var looks = p.fam === 'chip' ? p.cats.filter(function (c) { return 'RCL'.indexOf(c) >= 0 || c === 'LED'; }) : [];
    var look = looks.length ? (st.look && looks.indexOf(st.look) >= 0 ? st.look : looks[0]) : undefined;
    var rv = 'top', stage = h('div', { class: 'stage mat' }), objBar = h('div', { class: 'row' }), dims = h('div', { class: 'dims' }), lookBox = h('div', {}), view3d;
    var idx = P.list.indexOf(p);

    function drawReal() {
      var px = U.cal.pxmm(), row = h('div', { class: 'real-row' }), t = S.build(p, { look: look }).top, len;
      function item(el, name, sub) { return h('div', { class: 'real-item' }, [el, h('span', { class: 'cap', text: name }), sub ? h('span', { class: 'cap muted', text: sub }) : null]); }
      stage.innerHTML = '';
      row.appendChild(item(U.partEl(p, { view: rv, scale: px, look: look, pads: st.pads, board: true, pad: 2 }), p.name));
      if (rv === 'top') st.objs.forEach(function (id) { var o = U.objById(id); if (o) row.appendChild(item(U.objEl(o, px), o.name, o.dim)); });
      stage.appendChild(row);
      len = Math.max(20, Math.min(120, Math.ceil(Math.max(t.hi[0] - t.lo[0], t.hi[1] - t.lo[1]) / 10) * 10 + 10));
      stage.appendChild(U.ruler(len, px));
    }
    function drawObjs() {
      objBar.innerHTML = '';
      objBar.appendChild(h('span', { class: 'muted small', text: 'Comparer avec :' }));
      U.objects.forEach(function (o) {
        var on = st.objs.indexOf(o.id) >= 0;
        objBar.appendChild(h('button', { type: 'button', class: on ? 'on' : '', text: o.name, onclick: function () {
          if (on) st.objs.splice(st.objs.indexOf(o.id), 1); else st.objs.push(o.id);
          save(); drawObjs(); drawReal();
        } }));
      });
    }
    function drawDims() {
      var t = S.build(p, { look: look }).top, ar = U.area(p), grid = h('div', { class: 'kv' }), bw = Math.max(230, Math.min(288, window.innerWidth - 60));
      dims.innerHTML = '';
      dims.appendChild(h('div', { class: 'dim-row mat' }, [['top', 'Dessus'], ['front', 'Face'], ['side', 'Côté']].map(function (v) {
        return h('div', { class: 'dim-item' }, [U.dimView(p, v[0], look, bw, 230), h('span', { class: 'cap', text: v[1] })]);
      })));
      grid.appendChild(kv('Corps', U.bodyText(p)));
      if (p.fam === 'chip') grid.appendChild(kv('Épaisseur', fmt(p.b[2]) + ' mm en résistance' + (p.g.hc ? ', jusqu\'à ' + fmt(p.g.hc) + ' mm en condensateur' : '')));
      grid.appendChild(kv('Avec les pattes', fmt(t.hi[0] - t.lo[0]) + ' x ' + fmt(t.hi[1] - t.lo[1]) + ' mm'));
      grid.appendChild(kv(p.smd ? 'Hauteur sur la carte' : 'Hauteur une fois monté', fmt(t.hi[2], t.hi[2] < 10 ? 2 : 1) + ' mm' + (p.smd ? '' : ' environ')));
      if (p.pitch) grid.appendChild(kv('Pas entre les pattes', fmt(p.pitch) + ' mm'));
      grid.appendChild(kv('Pattes', p.pins + (p.ep ? ' et un pad central' : '')));
      grid.appendChild(kv('Place prise sur la carte', fmt(ar.w, 1) + ' x ' + fmt(ar.h, 1) + ' mm, soit ' + fmt(ar.a, ar.a < 10 ? 1 : 0) + ' mm²'));
      dims.appendChild(grid);
      dims.appendChild(h('p', { class: 'small muted', text: 'Dimensions nominales. La place prise sur la carte est la zone de garde du footprint KiCad, pads compris.' }));
    }
    function setLook(l) {
      look = l; st.look = l; lookBox.innerHTML = '';
      if (looks.length > 1) {
        lookBox.appendChild(h('div', { class: 'row' }, [h('span', { class: 'muted small', text: 'Montrer en :' }),
          U.seg(looks.map(function (c) { return { id: c, label: P.cats.filter(function (x) { return x.id === c; })[0].one }; }), look, function (id) { setLook(id); drawReal(); drawDims(); if (view3d && view3d.refresh) view3d.refresh(true); })]));
      }
    }

    main.appendChild(h('p', { class: 'no-print' }, [h('a', { href: '#/', text: 'Retour au catalogue' })]));
    main.appendChild(h('div', { class: 'hero' }, [
      h('div', { class: 'kicker', text: p.grp }),
      h('h1', {}, [p.name, p.alt ? h('small', { text: ' ' + p.alt }) : null]),
      h('p', { class: 'goal', text: p.note }),
      h('div', { class: 'row' }, [U.level(p.lvl, true)].concat(p.cats.map(function (c) { return h('span', { class: 'tag', text: P.cats.filter(function (x) { return x.id === c; })[0].name }); }))),
      lookBox
    ]));
    setLook(look);

    /* taille reelle */
    var padBtn = h('button', { type: 'button', class: st.pads ? 'on' : '', text: 'Pads du PCB' });
    padBtn.addEventListener('click', function () { st.pads = !st.pads; save(); padBtn.className = st.pads ? 'on' : ''; drawReal(); });
    var viewSeg = h('div', {});
    function drawViewSeg() {
      viewSeg.innerHTML = '';
      viewSeg.appendChild(U.seg([{ id: 'top', label: 'Dessus' }, { id: 'front', label: 'Face' }, { id: 'side', label: 'Côté' }], rv, function (id) { rv = id; drawViewSeg(); drawReal(); }));
    }
    drawViewSeg(); drawObjs(); drawReal();
    main.appendChild(h('section', { class: 'panel' }, [
      h('h2', { text: 'Taille réelle' }), calNote(),
      h('div', { class: 'row' }, [viewSeg, padBtn]), stage, objBar
    ]));

    /* 3D */
    view3d = panel3d(function () { return [p]; }, function () { return look; });
    main.appendChild(h('section', { class: 'panel' }, [h('h2', { text: 'Vue 3D' }), view3d]));

    /* dimensions */
    drawDims();
    main.appendChild(h('section', { class: 'panel' }, [h('h2', { text: 'Dimensions' }), dims]));

    /* soudure et chiffres */
    var L = P.levels[p.lvl], info = [h('h2', { text: 'Soudure et limites' }), h('p', {}, [U.level(p.lvl), ' ' + L.text + ' Outillage : ' + L.tool.toLowerCase() + '.'])];
    if (!p.smd) info.push(h('p', { text: p.bb ? 'Se plante sur un breadboard.' : 'Ne se plante pas sur un breadboard.' }));
    if (p.r) info.push(h('p', { text: 'En résistance : ' + fmt(p.r.p, 3) + ' W de puissance nominale, ' + p.r.v + ' V au plus' + (p.r.approx ? ' (valeurs typiques, elles changent selon la série).' : ' (série standard à couche épaisse).') }));
    if (p.cnote) info.push(h('p', { text: 'En condensateur : ' + p.cnote + '. C\'est un ordre de grandeur, à vérifier chez le distributeur.' }));
    if (p.d) info.push(h('p', { text: 'En diode, courant typique : ' + p.d.i + '.' }));
    if (p.q) info.push(h('p', { text: 'En transistor ou régulateur : environ ' + fmt(p.q.pd) + ' W dissipés sans dissipateur à 25 °C, soit une résistance thermique vers l\'air d\'environ ' + p.q.rth + ' °C/W' + (p.q.sink ? ' (' + p.q.sink + ').' : '.') + ' La fiche technique de la pièce fait foi.' }));
    if (p.rate) info.push(h('p', { text: 'Limite typique : ' + p.rate + '. Elle change d\'un modèle à l\'autre : la fiche technique de la pièce fait foi.' }));
    if (p.ex) info.push(h('p', {}, [h('span', { class: 'muted', text: 'Pièces courantes dans ce package : ' }), p.ex + '.']));
    main.appendChild(h('section', { class: 'panel' }, info));

    /* KiCad */
    var kc = [h('h2', { text: 'Footprint KiCad' })];
    U.kicadRefs(p).forEach(function (r) {
      kc.push(h('div', { class: 'kref' }, [h('span', { class: 'muted small', text: r.label }), h('code', { text: r.ref }), U.copyBtn(r.ref)]));
    });
    kc.push(h('p', { class: 'small muted', text: padSummary(p) + '. Noms de la librairie fournie avec KiCad 10. Le bouton Pads du PCB, plus haut, dessine ces pads sous le composant.' }));
    main.appendChild(h('section', { class: 'panel' }, kc));

    /* navigation */
    var inCmp = st.cmp.indexOf(p.id) >= 0, cmpBtn = h('button', { type: 'button', class: 'primary', text: inCmp ? 'Voir le comparateur' : 'Ajouter au comparateur' });
    cmpBtn.addEventListener('click', function () {
      if (st.cmp.indexOf(p.id) < 0) { if (st.cmp.length >= 6) st.cmp.shift(); st.cmp.push(p.id); save(); }
      go('#/comparer');
    });
    main.appendChild(h('div', { class: 'page-nav no-print' }, [
      idx > 0 ? h('a', { class: 'btn', href: '#/p/' + P.list[idx - 1].id, text: 'Précédent : ' + P.list[idx - 1].name }) : h('span', {}),
      cmpBtn,
      idx < P.list.length - 1 ? h('a', { class: 'btn', href: '#/p/' + P.list[idx + 1].id, text: 'Suivant : ' + P.list[idx + 1].name }) : h('span', {})
    ]));
  }

  /* ---------- comparateur ---------- */
  var PRESETS = [
    ['Chips', ['c0402', 'c0603', 'c0805', 'c1206']],
    ['Transistors', ['sot23', 'sot223', 'dpak', 'to220']],
    ['Huit pattes', ['dip8', 'soic8', 'msop8', 'dfn8']],
    ['Microcontrôleurs', ['dip28', 'tqfp32', 'qfn32', 'bga64']],
    ['Diodes', ['sod323', 'sod123', 'sma', 'do41']],
    ['100 µF', ['c1210', 'tanD', 'ecs63h', 'ecr5']],
    ['Fil à carte', ['hdr1x4', 'jstxh4', 'jstph2', 'jstsh4']],
    ['USB', ['usbc', 'usbmicro', 'usba', 'usbb']],
    ['Boutons', ['tact12', 'tact6', 'tact6smd', 'tact4smd', 'tact3smd']],
    ['Trimmers', ['p3296', 'p3386', 'rm065', 'p3314', 'tc33']]
  ];
  function viewCompare(main) {
    var body = h('div', {});
    function fill() {
      var pk = st.cmp.map(U.byId).filter(Boolean), px = U.cal.pxmm(), sel, row, tb, rows, v3;
      body.innerHTML = '';
      sel = h('select', { 'aria-label': 'Ajouter un package' }, [h('option', { value: '', text: 'Ajouter un package' })]);
      var groups = {}, order = [];
      P.list.forEach(function (p) { if (!groups[p.grp]) { groups[p.grp] = h('optgroup', { label: p.grp }); order.push(p.grp); } groups[p.grp].appendChild(h('option', { value: p.id, text: p.name })); });
      order.forEach(function (g) { sel.appendChild(groups[g]); });
      sel.addEventListener('change', function () { if (sel.value && st.cmp.indexOf(sel.value) < 0) { if (st.cmp.length >= 6) st.cmp.shift(); st.cmp.push(sel.value); save(); render(); } });
      body.appendChild(h('div', { class: 'panel no-print' }, [
        h('div', { class: 'row' }, [h('span', { class: 'muted small', text: 'Exemples :' })].concat(PRESETS.map(function (pr) {
          return h('button', { type: 'button', text: pr[0], onclick: function () { st.cmp = pr[1].slice(); save(); render(); } });
        }))),
        h('div', { class: 'row' }, [sel].concat(pk.map(function (p) {
          return h('button', { type: 'button', class: 'chip', title: 'Retirer ' + p.name, text: p.name + '  x', onclick: function () { st.cmp.splice(st.cmp.indexOf(p.id), 1); save(); render(); } });
        })).concat(pk.length ? [h('button', { type: 'button', text: 'Tout retirer', onclick: function () { st.cmp = []; save(); render(); } })] : []))
      ]));
      if (!pk.length) { body.appendChild(h('p', { class: 'muted', text: 'Choisir un exemple ou ajouter des packages pour les voir côte à côte, à la même échelle.' })); return; }

      row = h('div', { class: 'real-row' }, pk.map(function (p) {
        return h('div', { class: 'real-item' }, [U.partEl(p, { view: 'top', scale: px, pads: st.pads, pad: 2 }), h('a', { class: 'cap', href: '#/p/' + p.id, text: p.name })]);
      }));
      row.appendChild(h('div', { class: 'real-item' }, [U.objEl(U.objById('c25'), px), h('span', { class: 'cap muted', text: '25 cents' })]));
      var padBtn = h('button', { type: 'button', class: st.pads ? 'on' : '', text: 'Pads du PCB', onclick: function () { st.pads = !st.pads; save(); fill(); } });
      body.appendChild(h('section', { class: 'panel' }, [h('h2', { text: 'Taille réelle' }), calNote(), h('div', { class: 'row' }, [padBtn]), h('div', { class: 'stage mat' }, [row, U.ruler(50, px)])]));

      v3 = panel3d(function () { return pk; });
      body.appendChild(h('section', { class: 'panel' }, [h('h2', { text: 'Vue 3D, même échelle' }), v3]));

      rows = [
        ['Corps', function (p) { return U.bodyText(p); }],
        ['Avec les pattes', function (p) { var t = S.build(p, {}).top; return fmt(t.hi[0] - t.lo[0]) + ' x ' + fmt(t.hi[1] - t.lo[1]) + ' mm'; }],
        ['Hauteur', function (p) { var z = S.build(p, {}).top.hi[2]; return fmt(z, z < 10 ? 2 : 1) + ' mm'; }],
        ['Pas', function (p) { return p.pitch ? fmt(p.pitch) + ' mm' : ''; }],
        ['Pattes', function (p) { return String(p.pins); }],
        ['Place sur la carte', function (p) { var a = U.area(p); return fmt(a.a, a.a < 10 ? 1 : 0) + ' mm²'; }],
        ['Soudure', function (p) { return P.levels[p.lvl].name; }],
        ['Outillage', function (p) { return P.levels[p.lvl].tool; }]
      ];
      tb = h('table', {}, [h('thead', {}, [h('tr', {}, [h('th', {})].concat(pk.map(function (p) { return h('th', { text: p.name }); })))]),
        h('tbody', {}, rows.map(function (r) { return h('tr', {}, [h('th', { text: r[0] })].concat(pk.map(function (p) { return h('td', { text: r[1](p) }); }))); }))]);
      body.appendChild(h('section', { class: 'panel' }, [h('h2', { text: 'Chiffres' }), h('div', { class: 'table-wrap' }, [tb])]));
    }
    main.appendChild(h('div', { class: 'hero' }, [h('div', { class: 'kicker', text: 'Outil' }), h('h1', { text: 'Comparer des packages' }),
      h('p', { class: 'goal', text: 'Jusqu\'à six packages côte à côte, tous dessinés à la même échelle.' })]));
    main.appendChild(body);
    fill();
  }

  /* ---------- aide au choix ---------- */
  var HOW = [
    { id: 'bb', label: 'Breadboard', sub: 'rien à souder', max: 1, comfy: 1 },
    { id: 'tht', label: 'PCB, traversant seulement', sub: 'fer à souder', max: 1, comfy: 1 },
    { id: 'iron', label: 'Fer à souder', sub: 'débuts en SMD', max: 2, comfy: 2 },
    { id: 'fine', label: 'Fer à panne fine', sub: 'avec flux et loupe', max: 3, comfy: 2 },
    { id: 'air', label: 'Air chaud ou plaque', sub: 'avec pâte à souder', max: 4, comfy: 3 },
    { id: 'fab', label: 'Four ou usine', sub: 'assemblage par machine', max: 5, comfy: 4 }
  ];
  var STDV = [4, 6.3, 10, 16, 25, 35, 50, 63, 100, 160, 200, 250, 400, 450, 630, 1000];
  var SINK = { to126: 8, to220: 30, to247: 100 };
  function stdV(v) { for (var i = 0; i < STDV.length; i++) if (STDV[i] >= v - 1e-9) return STDV[i]; return Math.ceil(v); }
  function evalPkg(p, w) {
    var H = P.help, x, need, v, c, vn, tj, n, pw, ta, fam;
    switch (w.cat) {
      case 'R':
        if (!p.r) return { skip: true };
        need = num(w.rp) * 2; v = num(w.rv);
        if (p.r.p < need - 1e-9) return { ok: false, why: fmt(p.r.p, 3) + ' W de puissance nominale, il en faut ' + fmt(need, 3) + ' avec la marge' };
        if (v && p.r.v < v) return { ok: false, why: p.r.v + ' V au plus' };
        return { ok: true, info: fmt(p.r.p, 3) + ' W, ' + p.r.v + ' V au plus' + (p.r.approx ? ' (typique)' : '') };
      case 'C':
        x = H.cCV[p.id]; if (!x) return { skip: true };
        c = num(w.cc) * (w.cu === 'pF' ? 1e-6 : w.cu === 'nF' ? 1e-3 : 1); v = num(w.cv);
        vn = v * (x[2] === 'cer' || x[2] === 'tan' ? 2 : 1.5);
        fam = { cer: 'céramique', tan: 'tantale, polarisé', elec: 'électrolytique, polarisé', film: 'film' }[x[2]];
        if (x[1] < vn) return { ok: false, why: fam + ' : tension nominale trop basse dans cette taille' };
        if (x[0] < c * vn * 0.999) return { ok: false, why: fam + ' : trop petit pour cette valeur à cette tension' };
        return { ok: true, info: fam + ', à prendre en ' + fmt(stdV(vn)) + ' V ou plus' };
      case 'L':
        if (w.lUse === 'sig') return p.fam === 'chip' ? { ok: true, info: 'ferrite ou inductance de signal' } : { skip: true };
        x = H.lI[p.id]; if (!x) return { skip: true };
        if (x < num(w.lI)) return { ok: false, why: 'environ ' + fmt(x) + ' A au plus pour 10 µH' };
        return { ok: true, info: 'environ ' + fmt(x) + ' A pour 10 µH' };
      case 'D':
        x = H.dI[p.id]; if (!x) return { skip: true };
        if (x < num(w.dI)) return { ok: false, why: 'courant typique de ' + fmt(x) + ' A' };
        return { ok: true, info: p.d ? p.d.i : 'jusqu\'à ' + fmt(x) + ' A environ' };
      case 'LED':
        x = H.ledUse[p.id]; if (!x) return { skip: true };
        return x.indexOf(w.ledUse) >= 0 ? { ok: true, info: '' } : { skip: true };
      case 'Q':
        if (!p.q) return { skip: true };
        pw = num(w.qp); ta = num(w.qta) || 25; tj = ta + pw * p.q.rth;
        if (tj <= 110) return { ok: true, info: 'environ ' + Math.round(tj) + ' °C à la jonction, sans dissipateur' };
        if (SINK[p.id] && pw <= SINK[p.id]) return { ok: true, info: 'dissipateur obligatoire : ' + fmt((110 - ta) / pw, 1) + ' °C/W au plus de la jonction à l\'air' };
        return { ok: false, why: SINK[p.id] ? 'trop de puissance, même avec un dissipateur' : 'environ ' + Math.round(tj) + ' °C à la jonction' };
      case 'IC':
        n = icTarget(w);
        if (p.pins !== n) return { skip: true };
        return { ok: true, info: p.pins + ' pattes' + (p.pitch ? ', pas de ' + fmt(p.pitch) + ' mm' : '') };
      case 'X':
        return H.xKind[p.id] === w.xk ? { ok: true, info: '' } : { skip: true };
      case 'CON':
        x = p.use || [];
        return x.indexOf(w.conUse) >= 0 || (w.conUse === 'carte' && x.indexOf('debug') >= 0) ? { ok: true, info: p.rate || '' } : { skip: true };
      case 'SW':
        return (p.use || []).indexOf(w.swUse) >= 0 ? { ok: true, info: p.rate || '' } : { skip: true };
      case 'POT':
        return (p.use || []).indexOf(w.potUse) >= 0 ? { ok: true, info: p.rate || '' } : { skip: true };
    }
    return { skip: true };
  }
  /* nombre de pattes retenu : le plus petit package du catalogue qui en a assez */
  function icTarget(w) {
    var n = Math.max(1, Math.round(num(w.icPins)) || 8), best = 0;
    P.list.forEach(function (p) { if (p.cats.indexOf('IC') >= 0 && p.pins >= n && (!best || p.pins < best)) best = p.pins; });
    return best;
  }
  function asm(p, how) {
    if (how.id === 'bb') return p.smd ? 'composant SMD' : p.bb ? null : 'ne se plante pas sur un breadboard';
    if (how.id === 'tht' && p.smd) return 'composant SMD';
    if (p.lvl > how.max) return 'demande : ' + P.levels[p.lvl].tool.toLowerCase();
    return null;
  }
  function viewWizard(main) {
    var w = st.wiz, res = h('div', {}), inputs = h('div', {}), catBox = h('div', {}), howBox = h('div', {});
    function def(k, v) { if (w[k] === undefined) w[k] = v; }
    def('cat', 'R'); def('how', 'iron'); def('rp', 0.05); def('rv', ''); def('cc', 100); def('cu', 'nF'); def('cv', 5);
    def('lUse', 'pow'); def('lI', 1); def('dI', 1); def('ledUse', 'voyant'); def('qp', 0.5); def('qta', 25); def('icPins', 8); def('xk', 'mhz');
    def('conUse', 'fil'); def('swUse', 'push'); def('potUse', 'trim');
    function inp(key, label, unit, step) {
      var e = h('input', { type: 'number', step: step || 'any', min: '0', value: String(w[key]), 'aria-label': label });
      e.addEventListener('input', function () { w[key] = e.value; save(); results(); });
      return h('span', { class: 'field' }, [h('label', { text: label }), e, unit ? h('span', { text: unit }) : null]);
    }
    function radios(key, items) {
      var box = h('div', {});
      function d() { box.innerHTML = ''; box.appendChild(U.seg(items, w[key], function (id) { w[key] = id; save(); d(); fillInputs(); results(); }, 'wrap')); }
      d(); return box;
    }
    function fillInputs() {
      var e, sel;
      inputs.innerHTML = '';
      switch (w.cat) {
        case 'R':
          inputs.appendChild(h('div', { class: 'row' }, [inp('rp', 'Puissance dissipée', 'W'), inp('rv', 'Tension à ses bornes (facultatif)', 'V')]));
          inputs.appendChild(h('p', { class: 'small muted', text: 'P = U² / R = R x I². Marge appliquée : la résistance ne travaille pas à plus de la moitié de sa puissance nominale.' }));
          break;
        case 'C':
          sel = h('select', { 'aria-label': 'Unité' }, ['pF', 'nF', 'µF'].map(function (u) { return h('option', { value: u, text: u, selected: w.cu === u }); }));
          sel.addEventListener('change', function () { w.cu = sel.value; save(); results(); });
          e = inp('cc', 'Capacité', null);
          e.appendChild(sel);
          inputs.appendChild(h('div', { class: 'row' }, [e, inp('cv', 'Tension de service', 'V')]));
          inputs.appendChild(h('p', { class: 'small muted', text: 'Marge appliquée sur la tension : le double en céramique et en tantale, une fois et demie en électrolytique et en film. Un condensateur céramique perd une bonne partie de sa capacité près de sa tension nominale.' }));
          break;
        case 'L':
          inputs.appendChild(radios('lUse', [{ id: 'pow', label: 'Convertisseur à découpage' }, { id: 'sig', label: 'Ferrite, filtre ou RF' }]));
          if (w.lUse === 'pow') inputs.appendChild(h('div', { class: 'row' }, [inp('lI', 'Courant', 'A')]));
          break;
        case 'D':
          inputs.appendChild(h('div', { class: 'row' }, [inp('dI', 'Courant moyen', 'A')]));
          break;
        case 'LED':
          inputs.appendChild(radios('ledUse', [{ id: 'voyant', label: 'Voyant sur la carte' }, { id: 'loin', label: 'Visible de loin ou à travers un boîtier' }, { id: 'eclairage', label: 'Éclairage, ruban, RGB adressable' }]));
          break;
        case 'Q':
          inputs.appendChild(h('div', { class: 'row' }, [inp('qp', 'Puissance dissipée', 'W'), inp('qta', 'Température ambiante', '°C')]));
          inputs.appendChild(h('p', { class: 'small muted', text: 'Régulateur linéaire : P = (Vin - Vout) x I. MOSFET qui conduit : P = I² x RDS(on). Limite visée : 110 °C à la jonction.' }));
          break;
        case 'IC':
          inputs.appendChild(h('div', { class: 'row' }, [inp('icPins', 'Nombre de pattes de la puce', '', '1')]));
          inputs.appendChild(h('p', { class: 'small muted', text: 'Le fabricant offre souvent la même puce dans plusieurs packages : la liste dit lesquels sont à la portée de l\'outillage. Si le catalogue n\'a pas de package avec ce nombre exact de pattes, le nombre juste au-dessus est retenu.' }));
          break;
        case 'X':
          inputs.appendChild(radios('xk', [{ id: 'mhz', label: 'Quartz en MHz, pour un microcontrôleur' }, { id: 'khz', label: 'Quartz de 32,768 kHz, pour une horloge' }]));
          break;
        case 'CON':
          inputs.appendChild(radios('conUse', [{ id: 'fil', label: 'Des fils vers la carte' }, { id: 'alim', label: 'Alimentation' }, { id: 'usb', label: 'USB' },
            { id: 'carte', label: 'Entre deux cartes, programmation' }, { id: 'rf', label: 'Antenne, RF' }, { id: 'media', label: 'Audio, réseau, carte mémoire, nappe' }]));
          inputs.appendChild(h('p', { class: 'small muted', text: 'Pour un connecteur, le courant par contact et le nombre de branchements prévus comptent autant que la taille : lire la limite indiquée sous chaque résultat.' }));
          break;
        case 'SW':
          inputs.appendChild(radios('swUse', [{ id: 'push', label: 'Bouton poussoir' }, { id: 'slide', label: 'Interrupteur marche-arrêt' }, { id: 'dip', label: 'Réglages faits une fois' }]));
          inputs.appendChild(h('p', { class: 'small muted', text: 'Ces boutons commutent des signaux, pas de la puissance : quelques dizaines de milliampères au plus.' }));
          break;
        case 'POT':
          inputs.appendChild(radios('potUse', [{ id: 'trim', label: 'Réglage au tournevis, fait une fois' }, { id: 'multi', label: 'Réglage fin, multitour' }, { id: 'knob', label: 'Bouton tourné par l\'utilisateur' }]));
          break;
      }
    }
    function resCard(c, title, why) {
      var p = c.p, look = chipLook(p, w.cat), px = U.cal.pxmm();
      return h('a', { class: 'pk res', href: '#/p/' + p.id, onclick: function () { st.look = look || null; } }, [
        title ? h('span', { class: 'res-title', text: title }) : null,
        h('span', { class: 'pk-draw mat', html: U.partSvg(p, { view: 'top', scale: px, look: look, pad: 2 }).html }),
        h('span', { class: 'pk-name', text: p.name }),
        h('span', { class: 'pk-dim', text: U.sizeText(p, look) }),
        U.level(p.lvl),
        c.info ? h('span', { class: 'pk-alt', text: c.info }) : null,
        why ? h('span', { class: 'res-why', text: why }) : null
      ]);
    }
    function results() {
      var how = HOW.filter(function (x) { return x.id === w.how; })[0], cands = [], out = [], sug, compact, rest, i;
      res.innerHTML = '';
      P.list.forEach(function (p) {
        if (p.cats.indexOf(w.cat) < 0) return;
        var e = evalPkg(p, w), a;
        if (e.skip) return;
        a = asm(p, how);
        if (!e.ok) out.push({ p: p, why: e.why });
        else if (a) out.push({ p: p, why: a });
        else cands.push({ p: p, info: e.info, a: U.area(p).a });
      });
      cands.sort(function (a, b) { return a.a - b.a; });
      if (!cands.length) {
        res.appendChild(h('div', { class: 'box warn' }, [h('span', { class: 'label', text: 'Aucun package ne convient' }), h('span', { text: 'Avec ces contraintes, rien ne passe dans le catalogue. Voir les raisons plus bas, puis changer l\'outillage ou la demande.' })]));
      } else {
        for (i = 0; i < cands.length && !sug; i++) if (cands[i].p.lvl <= how.comfy && !P.help.rare[cands[i].p.id]) sug = cands[i];
        for (i = 0; i < cands.length && !sug; i++) if (!P.help.rare[cands[i].p.id]) sug = cands[i];
        sug = sug || cands[0];
        compact = cands[0] !== sug ? cands[0] : null;
        rest = cands.filter(function (c) { return c !== sug && c !== compact; });
        res.appendChild(h('div', { class: 'pks' }, [
          resCard(sug, 'Suggestion', 'Le plus petit qui reste confortable avec cet outillage.'),
          compact ? resCard(compact, 'Le plus compact', 'Le plus petit que cet outillage permet de souder.') : null
        ]));
        if (rest.length) {
          res.appendChild(h('h3', { text: 'Aussi possibles, du plus petit au plus grand' }));
          res.appendChild(h('div', { class: 'pks' }, rest.map(function (c) { return resCard(c); })));
        }
      }
      if (out.length) {
        res.appendChild(h('h3', { text: 'Écartés' }));
        res.appendChild(h('ul', { class: 'out' }, out.map(function (o) { return h('li', {}, [h('a', { href: '#/p/' + o.p.id, text: o.p.name }), ' : ' + o.why + '.']); })));
      }
      res.appendChild(h('p', { class: 'small muted', text: 'Les dessins sont en taille réelle. Les limites électriques sont des valeurs typiques : la fiche technique de la pièce choisie fait foi.' }));
    }
    function fillTop() {
      catBox.innerHTML = ''; howBox.innerHTML = '';
      catBox.appendChild(U.seg(P.cats.map(function (c) { return { id: c.id, label: c.one }; }), w.cat, function (id) { w.cat = id; save(); fillTop(); fillInputs(); results(); }, 'wrap'));
      howBox.appendChild(U.seg(HOW.map(function (x) { return { id: x.id, label: x.label + ', ' + x.sub }; }), w.how, function (id) { w.how = id; save(); fillTop(); results(); }, 'wrap'));
    }
    main.appendChild(h('div', { class: 'hero' }, [h('div', { class: 'kicker', text: 'Outil' }), h('h1', { text: 'Aide au choix' }),
      h('p', { class: 'goal', text: 'Trois questions, et le catalogue se réduit aux packages qui conviennent.' })]));
    addNote(main);
    main.appendChild(h('section', { class: 'panel' }, [h('h2', { text: '1. Quel composant ?' }), catBox]));
    main.appendChild(h('section', { class: 'panel' }, [h('h2', { text: '2. Comment la carte sera-t-elle assemblée ?' }), howBox]));
    main.appendChild(h('section', { class: 'panel' }, [h('h2', { text: '3. Quel est le besoin ?' }), inputs]));
    main.appendChild(h('section', { class: 'panel' }, [h('h2', { text: 'Résultat' }), res]));
    fillTop(); fillInputs(); results();
  }

  /* ---------- feuille a imprimer ---------- */
  function sheetItem(p) {
    var b = S.build(p, {}), pv = S.view2d(S.board(p, b).filter(function (s) { return s.k === 'pad'; }), 'top'), v = S.view2d(b.solids, 'top');
    var x0 = Math.min(v.x0, pv.items.length ? pv.x0 : v.x0) - 0.3, y0 = Math.min(v.y0, pv.items.length ? pv.y0 : v.y0) - 0.3;
    var x1 = Math.max(v.x1, pv.items.length ? pv.x1 : v.x1) + 0.3, y1 = Math.max(v.y1, pv.items.length ? pv.y1 : v.y1) + 0.3;
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + (x1 - x0).toFixed(2) + 'mm" height="' + (y1 - y0).toFixed(2) + 'mm" viewBox="' + x0.toFixed(3) + ' ' + y0.toFixed(3) + ' ' + (x1 - x0).toFixed(3) + ' ' + (y1 - y0).toFixed(3) + '">' +
      S.svgItems(pv, 10, { outline: true }) + S.svgItems(v, 10, { outline: true }) + '</svg>';
    return h('div', { class: 'sheet-item' }, [h('span', { html: svg }), h('span', { class: 'sheet-name', text: p.name }), h('span', { class: 'sheet-dim', text: U.sizeText(p) })]);
  }
  function viewPrint(main) {
    var src = st.printSrc || (st.cmp.length ? 'cmp' : 'smd'), sheet = h('div', { class: 'sheet' }), segBox = h('div', {});
    function fill() {
      var list = P.list.filter(function (p) {
        if (src === 'cmp') return st.cmp.indexOf(p.id) >= 0;
        if (src === 'smd') return p.smd;
        if (src === 'tht') return !p.smd;
        return true;
      }), groups = {}, order = [];
      sheet.innerHTML = '';
      sheet.appendChild(h('div', { class: 'sheet-head' }, [
        h('strong', { text: 'Packages en taille réelle' }),
        h('span', { text: ' Imprimer à 100 %, sans ajuster à la page. Pads en gris, contour du boîtier en trait fin.' }),
        h('div', { class: 'sheet-check' }, [h('span', { class: 'sheet-line' }), h('span', { text: 'Ce trait doit mesurer 100 mm sur le papier.' })])
      ]));
      if (!list.length) sheet.appendChild(h('p', { class: 'muted', text: 'Le comparateur est vide.' }));
      list.forEach(function (p) { if (!groups[p.grp]) { groups[p.grp] = []; order.push(p.grp); } groups[p.grp].push(p); });
      order.forEach(function (g) {
        sheet.appendChild(h('div', { class: 'sheet-group' }, [h('h3', { text: g }), h('div', { class: 'sheet-items' }, groups[g].map(sheetItem))]));
      });
      sheet.appendChild(h('p', { class: 'sheet-foot', text: 'rbt56.com/packages. Dimensions nominales. Pads : librairie de footprints KiCad.' }));
    }
    function segs() {
      segBox.innerHTML = '';
      segBox.appendChild(U.seg([{ id: 'cmp', label: 'Le comparateur (' + st.cmp.length + ')' }, { id: 'smd', label: 'Tout le SMD' }, { id: 'tht', label: 'Tout le traversant' }, { id: 'all', label: 'Tout' }], src,
        function (id) { src = id; st.printSrc = id; save(); segs(); fill(); }, 'wrap'));
    }
    main.appendChild(h('div', { class: 'hero no-print' }, [h('div', { class: 'kicker', text: 'Outil' }), h('h1', { text: 'Feuille à imprimer' }),
      h('p', { class: 'goal', text: 'Une feuille avec les pads et le contour de chaque package, à l\'échelle exacte.' }),
      h('p', { text: 'Sur le papier, pas besoin de calibrer : il suffit d\'imprimer à 100 %. On peut alors poser un vrai composant sur son dessin, ou juger de la place qu\'il prendra.' }),
      h('div', { class: 'row' }, [segBox, h('button', { type: 'button', class: 'primary', text: 'Imprimer', onclick: function () { window.print(); } })]),
      h('p', { class: 'small muted', text: 'L\'aperçu ci-dessous suit la taille que le navigateur donne au millimètre, pas le calibrage de l\'écran.' })]));
    main.appendChild(sheet);
    segs(); fill();
  }

  /* ---------- routeur ---------- */
  function route() {
    var parts = location.hash.replace(/^#\/?/, '').split('/');
    return { name: parts[0] || '', arg: parts[1] || '' };
  }
  function render() {
    var r = route(), main = h('main', { class: 'single' }), key = r.name + '/' + r.arg, p = r.name === 'p' ? U.byId(r.arg) : null;
    if (lastRoute === '/' && key !== '/') catScroll = window.pageYOffset;
    if (shared && shared.cv.parentNode) shared.cv.parentNode.removeChild(shared.cv);
    root.innerHTML = '';
    root.appendChild(header(r));
    root.appendChild(main);
    if (p) viewDetail(p, main);
    else if (r.name === 'comparer') viewCompare(main);
    else if (r.name === 'choisir') viewWizard(main);
    else if (r.name === 'imprimer') viewPrint(main);
    else { key = '/'; viewCatalogue(main); }
    root.appendChild(h('footer', { class: 'site-footer no-print' }, [h('p', {}, [
      'Dimensions nominales, tirées des dessins des fabricants et de la librairie KiCad. Pour un vrai footprint, la fiche technique de la pièce fait foi. Pads et contours : librairie de footprints KiCad (CC BY-SA 4.0). ',
      h('a', { href: '/', text: 'rbt56.com' })
    ])]));
    if (key !== lastRoute) window.scrollTo(0, key === '/' ? catScroll : 0);
    lastRoute = key;
  }

  function start() {
    root = document.getElementById('app');
    window.addEventListener('hashchange', render);
    U.cal.on(render);
    render();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
