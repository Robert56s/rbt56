/* Packages de composants - formes des connecteurs, boutons et potentiometres.
   Memes regles que shapes.js : solides convexes d'une seule couleur, repere X = x KiCad, Y = -y KiCad, Z vers le haut.
   Dans data.js, g.box et les positions sont donnes en coordonnees KiCad ; les cotes (side, dir) sont dans le repere 3D :
   "y-" est la face avant, vers l'observateur, c'est-a-dire le bas du footprint dans KiCad. */
(function () {
  'use strict';
  var P = window.PKG, S = P.shapes, G = S.G, m = S.prim, C = S.colors, PI = Math.PI;
  var box = m.box, prism = m.prism, cylZ = m.cylZ, cyl = m.cyl, ring = m.ring, loft = m.loft, occ = m.occ;
  C.cream = '#e9e4d2'; C.green = '#2f8a50'; C.blue = '#2e62b8'; C.goldm = '#c8a64a'; C.dipred = '#b8372d'; C.steel = '#b4b7bd'; C.shaft = '#dcdee2';

  function bx(p, K) { var b = p.g.box; return b ? [b[0], -b[3], b[2], -b[1]] : K.fab; }
  function tht(K) { return K.pads.filter(function (q) { return q.t === 't'; }); }
  function post(out, q, top, w) { out.push(box(q.x - w / 2, q.x + w / 2, q.y - w / 2, q.y + w / 2, -3, top, C.tin, 'lead')); }
  function ext(list, key) { var v = list.map(function (q) { return q[key]; }); return [Math.min.apply(null, v), Math.max.apply(null, v)]; }
  /* rectangle arrondi dans un plan quelconque : renvoie des points [u, v] */
  function rrect(cu, cv, w, h, r) {
    var hw = w / 2, hh = h / 2, pts = [], c, i;
    r = Math.min(r, hw, hh);
    if (r < 0.01) return [[cu - hw, cv - hh], [cu + hw, cv - hh], [cu + hw, cv + hh], [cu - hw, cv + hh]];
    c = [[hw - r, hh - r, 0], [-(hw - r), hh - r, PI / 2], [-(hw - r), -(hh - r), PI], [hw - r, -(hh - r), 3 * PI / 2]];
    for (i = 0; i < 4; i++) pts = pts.concat(ring(cu + c[i][0], cv + c[i][1], r, 5, c[i][2], c[i][2] + PI / 2));
    return pts;
  }
  /* extrude un profil [u, z] le long de l'axe ax ('x' ou 'y') entre a et b */
  function slab(pts, ax, a, b, color, kind) {
    function at(t) { return pts.map(function (q) { return ax === 'y' ? [q[0], t, q[1]] : [t, q[0], q[1]]; }); }
    return loft(at(a), at(b), color, kind);
  }
  /* pattes automatiques : tige pour un trou, languette plate pour un pad SMD qui depasse du corps */
  function autoLeads(out, K, b, zTop, noSide) {
    K.pads.forEach(function (q) {
      var x0, x1, y0, y1, w, r;
      if (q.sh === 'p') return;
      if (q.t === 't') {
        if (q.d >= 1.6) out.push(box(q.x - q.d * 0.35, q.x + q.d * 0.35, q.y - 0.2, q.y + 0.2, -2.6, zTop, C.tin, 'lead'));
        else { r = Math.min(0.5, Math.max(0.2, q.d * 0.36)); m.wireDown(out, q.x, q.y, zTop, r); }
        return;
      }
      if (q.t !== 's') return;
      x0 = q.x - q.w / 2; x1 = q.x + q.w / 2; y0 = q.y - q.h / 2; y1 = q.y + q.h / 2;
      if (x0 >= b[0] - 0.05 && x1 <= b[2] + 0.05 && y0 >= b[1] - 0.05 && y1 <= b[3] + 0.05) return;
      if (y0 < b[1] - 0.05) { w = q.w * 0.3; out.push(box(q.x - w, q.x + w, y0 + 0.1 * q.h, b[1] + 0.1, 0, 0.15, C.tin, 'lead')); }
      else if (y1 > b[3] + 0.05) { w = q.w * 0.3; out.push(box(q.x - w, q.x + w, b[3] - 0.1, y1 - 0.1 * q.h, 0, 0.15, C.tin, 'lead')); }
      else if (noSide) return;
      else if (x0 < b[0] - 0.05) { w = q.h * 0.3; out.push(box(x0 + 0.1 * q.w, b[0] + 0.1, q.y - w, q.y + w, 0, 0.15, C.tin, 'lead')); }
      else { w = q.h * 0.3; out.push(box(b[2] - 0.1, x1 - 0.1 * q.w, q.y - w, q.y + w, 0, 0.15, C.tin, 'lead')); }
    });
  }

  /* barrette male : pitch, bh (hauteur du plastique), pw (cote de la broche), top (sommet des broches) */
  G.header = function (p, K) {
    var g = p.g, ps = tht(K), h2 = g.pitch / 2, xs = ext(ps, 'x'), ys = ext(ps, 'y'), out = [], b;
    b = g.box ? bx(p, K) : [xs[0] - h2, ys[0] - h2, xs[1] + h2, ys[1] + h2];
    out.push(occ(box(b[0], b[2], b[1], b[3], 0.02, g.bh, C.epoxy)));
    ps.forEach(function (q) { post(out, q, g.top, g.pw); });
    return out;
  };

  /* barrette femelle : pitch, h */
  G.socket = function (p, K) {
    var g = p.g, ps = tht(K), h2 = g.pitch / 2, xs = ext(ps, 'x'), ys = ext(ps, 'y'), out = [];
    out.push(occ(box(xs[0] - h2, xs[1] + h2, ys[0] - h2, ys[1] + h2, 0.02, g.h, C.epoxy)));
    ps.forEach(function (q) {
      out.push(box(q.x - 0.5, q.x + 0.5, q.y - 0.5, q.y + 0.5, g.h, g.h + 0.006, C.hole, 'mark'));
      post(out, q, 0.2, 0.5);
    });
    return out;
  };

  /* embase a parois : h, fl (fond), wall, ptop, pw, col, gap { side, w }, only (une seule paroi), wtop (hauteur de cette paroi) */
  G.shroud = function (p, K) {
    var g = p.g, b = bx(p, K), x0 = b[0], y0 = b[1], x1 = b[2], y1 = b[3], w = g.wall, col = C[g.col || 'epoxy'], out = [];
    var sides = g.only ? [g.only] : ['x-', 'x+', 'y-', 'y+'], top = g.wtop || g.h, in0 = g.only ? 0 : w;
    out.push(occ(box(x0, x1, y0, y1, 0.02, g.fl, col)));
    function wall(xa, xb, ya, yb) { if (xb - xa > 0.01 && yb - ya > 0.01) out.push(box(xa, xb, ya, yb, g.fl, top, col)); }
    sides.forEach(function (s) {
      var a, mid, gp = g.gap && g.gap.side === s ? g.gap.w / 2 : 0;
      if (s[0] === 'x') {
        a = s[1] === '-' ? [x0, x0 + w] : [x1 - w, x1]; mid = (y0 + y1) / 2;
        if (gp) { wall(a[0], a[1], y0, mid - gp); wall(a[0], a[1], mid + gp, y1); } else wall(a[0], a[1], y0, y1);
      } else {
        a = s[1] === '-' ? [y0, y0 + w] : [y1 - w, y1]; mid = (x0 + x1) / 2;
        if (gp) { wall(x0 + in0, mid - gp, a[0], a[1]); wall(mid + gp, x1 - in0, a[0], a[1]); } else wall(x0 + in0, x1 - in0, a[0], a[1]);
      }
    });
    tht(K).forEach(function (q) { post(out, q, g.ptop, g.pw); });
    return out;
  };

  /* bornier a vis : h, screw (diametre de la vis), hole (entree du fil), pw */
  G.termblock = function (p, K) {
    var g = p.g, b = bx(p, K), H = g.h, out = [], step = (b[3] - b[1]) * 0.28, zs = H * 0.6;
    out.push(occ(box(b[0], b[2], b[1], b[3], 0.02, zs, C.green)));
    out.push(occ(box(b[0], b[2], b[1] + step, b[3], zs, H, C.green)));
    tht(K).forEach(function (q) {
      var r = g.screw / 2;
      out.push(cylZ(q.x, q.y, r, H, H + 0.006, C.steel, 'mark'));
      out.push(box(q.x - r * 0.8, q.x + r * 0.8, q.y - r * 0.16, q.y + r * 0.16, H + 0.006, H + 0.012, C.hole, 'mark'));
      out.push(box(q.x - g.hole / 2, q.x + g.hole / 2, b[1] - 0.012, b[1], zs * 0.18, zs * 0.18 + g.hole, C.hole, 'mark'));
      post(out, q, 0.3, g.pw);
    });
    return out;
  };

  /* coque ou boitier avec une ouverture : h, z0, col, r (rayon de la section), mouth { dir, w, h, z, r, round, off, tongue },
     nose { collar: [w, len, h], dia, len }, flap { d, z0, col } */
  G.shell = function (p, K) {
    var g = p.g, b = bx(p, K), z0 = g.z0 === undefined ? 0.02 : g.z0, H = g.h, col = C[g.col || 'steel'], out = [], mo = g.mouth;
    var ax = mo ? mo.dir[0] : 'y', s = mo && mo.dir[1] === '+' ? 1 : -1, e = 0.012;
    var cu = ax === 'y' ? (b[0] + b[2]) / 2 : (b[1] + b[3]) / 2, wu = ax === 'y' ? b[2] - b[0] : b[3] - b[1];
    var a0 = ax === 'y' ? b[1] : b[0], a1 = ax === 'y' ? b[3] : b[2], f = s > 0 ? a1 : a0, zc, t, n, fb;
    function bxa(u0, u1, t0, t1, za, zb, c, k) { return ax === 'y' ? box(u0, u1, t0, t1, za, zb, c, k) : box(t0, t1, u0, u1, za, zb, c, k); }
    function pt(u, tt, z) { return ax === 'y' ? [u, tt, z] : [tt, u, z]; }
    if (g.flap) {
      fb = f - s * g.flap.d;
      out.push(occ(bxa(cu - wu / 2, cu + wu / 2, Math.min(fb, s > 0 ? a0 : a1), Math.max(fb, s > 0 ? a0 : a1), z0, H, col)));
      out.push(occ(bxa(cu - wu / 2 + 0.3, cu + wu / 2 - 0.3, Math.min(fb, f), Math.max(fb, f), g.flap.z0, H, C[g.flap.col || 'ferrite'])));
      out.push(occ(bxa(cu - wu / 2, cu + wu / 2, Math.min(fb, f), Math.max(fb, f), z0, g.flap.z0 * 0.6, col)));
    } else if (g.r) out.push(occ(slab(rrect(cu, z0 + (H - z0) / 2, wu, H - z0, g.r), ax, a0, a1, col)));
    else out.push(occ(box(b[0], b[2], b[1], b[3], z0, H, col)));
    if (mo) {
      zc = mo.z; cu += mo.off || 0;
      if (mo.round) out.push(cyl(pt(cu, f, zc), pt(cu, f + s * e, zc), mo.w / 2, C.hole, 'mark'));
      else out.push(slab(rrect(cu, zc, mo.w, mo.h, mo.r || 0), ax, Math.min(f, f + s * e), Math.max(f, f + s * e), C.hole, 'mark'));
      t = mo.tongue;
      if (t) out.push(slab(rrect(cu, t.z, t.w, t.h, 0), ax, Math.min(f + s * e, f + s * 2 * e), Math.max(f + s * e, f + s * 2 * e), C[t.col || 'white'], 'mark'));
    }
    n = g.nose;
    if (n) {
      zc = n.z;
      if (n.collar) out.push(occ(bxa(cu - n.collar[0] / 2, cu + n.collar[0] / 2, Math.min(f, f + s * n.collar[1]), Math.max(f, f + s * n.collar[1]), z0, n.collar[2], col)));
      t = f + s * (n.collar ? n.collar[1] : 0);
      out.push(occ(cyl(pt(cu, t, zc), pt(cu, t + s * n.len, zc), n.dia / 2, C.steel)));
      out.push(cyl(pt(cu, t + s * n.len, zc), pt(cu, t + s * (n.len + e), zc), n.dia * 0.3, C.hole, 'mark'));
    }
    autoLeads(out, K, b, 0.3, g.noSide);
    return out;
  };

  /* coaxial : base (boite g.box ou fab), bh, bcol, d, h, c [x, y] KiCad */
  G.coax = function (p, K) {
    var g = p.g, b = bx(p, K), cx = g.c ? g.c[0] : 0, cy = g.c ? -g.c[1] : 0, out = [], r = g.d / 2;
    out.push(occ(box(b[0], b[2], b[1], b[3], 0.02, g.bh, C[g.bcol || 'goldm'])));
    out.push(occ(cylZ(cx, cy, r, g.bh, g.h, C.goldm)));
    out.push(cylZ(cx, cy, r * 0.74, g.h, g.h + 0.006, C.white, 'mark'));
    out.push(cylZ(cx, cy, r * 0.22, g.h + 0.006, g.h + 0.012, C.goldm, 'mark'));
    autoLeads(out, K, b, 0.3);
    return out;
  };

  /* bouton poussoir : bh (corps), h (total), pd (diametre du poussoir) ou ps [x, y], ph (sommet du poussoir), cap [x, y, sommet], pcol, plate */
  G.tact = function (p, K) {
    var g = p.g, b = bx(p, K), cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2, bh = g.bh, out = [], pl = g.plate === false ? 0 : Math.min(0.3, bh * 0.12);
    out.push(occ(box(b[0], b[2], b[1], b[3], 0.02, bh - pl, C.epoxy)));
    if (pl) out.push(occ(box(b[0], b[2], b[1], b[3], bh - pl, bh, C.steel)));
    if (g.pd) out.push(occ(cylZ(cx, cy, g.pd / 2, bh, g.ph || g.h, C[g.pcol || 'epoxy'])));
    else out.push(occ(box(cx - g.ps[0] / 2, cx + g.ps[0] / 2, cy - g.ps[1] / 2, cy + g.ps[1] / 2, bh, g.ph || g.h, C[g.pcol || 'epoxy'])));
    if (g.cap) out.push(occ(box(cx - g.cap[0] / 2, cx + g.cap[0] / 2, cy - g.cap[1] / 2, cy + g.cap[1] / 2, g.ph, g.cap[2], C[g.pcol || 'epoxy'])));
    K.pads.forEach(function (q) {
      var s = q.x < cx ? -1 : 1, edge = s < 0 ? b[0] : b[2];
      if (q.t === 't') {
        out.push(box(q.x - 0.15, q.x + 0.15, q.y - 0.35, q.y + 0.35, -3, 1.0, C.tin, 'lead'));
        if (Math.abs(q.x - edge) > 0.05) out.push(box(Math.min(q.x, edge) - 0.15, Math.max(q.x, edge) + 0.15, q.y - 0.35, q.y + 0.35, 0.7, 1.0, C.tin, 'lead'));
      }
    });
    autoLeads(out, { pads: K.pads.filter(function (q) { return q.t === 's'; }) }, b, 0.3);
    return out;
  };

  /* interrupteur a glissiere : h, lever [x0, y0, x1, y1, z0, z1] en coordonnees KiCad, slot idem (marque sombre) */
  G.slide = function (p, K) {
    var g = p.g, b = bx(p, K), out = [], l = g.lever, sl = g.slot;
    out.push(occ(box(b[0], b[2], b[1], b[3], 0.02, g.h, C.steel)));
    if (sl) out.push(box(sl[0], sl[2], -sl[3], -sl[1], g.h, g.h + 0.006, C.hole, 'mark'));
    out.push(occ(box(l[0], l[2], -l[3], -l[1], l[4], l[5], C.epoxy)));
    autoLeads(out, K, b, 0.3);
    return out;
  };

  /* DIP switch : h, knob (depassement des curseurs), col */
  G.dipsw = function (p, K) {
    var g = p.g, b = bx(p, K), cx = (b[0] + b[2]) / 2, out = [], seen = {};
    out.push(occ(box(b[0], b[2], b[1], b[3], 0.3, g.h, C[g.col || 'dipred'])));
    tht(K).forEach(function (q) {
      var k = q.y.toFixed(2);
      out.push(box(q.x - 0.13, q.x + 0.13, q.y - 0.25, q.y + 0.25, -3, 0.35, C.tin, 'lead'));
      if (seen[k]) return;
      seen[k] = 1;
      out.push(box(cx - 1.9, cx + 1.9, q.y - 0.7, q.y + 0.7, g.h, g.h + 0.006, C.hole, 'mark'));
      out.push(box(cx - 1.75, cx - 0.35, q.y - 0.55, q.y + 0.55, g.h + 0.006, g.h + g.knob, C.white));
    });
    return out;
  };

  /* trimmer : h (corps), z0, col, round [cx, cy, r] KiCad, rotor [cx, cy, dia, sommet, couleur], cross */
  G.trimmer = function (p, K) {
    var g = p.g, b = bx(p, K), out = [], col = C[g.col || 'blue'], z0 = g.z0 === undefined ? 0.3 : g.z0, ro = g.rotor, cx, cy, d;
    if (g.round) out.push(occ(cylZ(g.round[0], -g.round[1], g.round[2], z0, g.h, col)));
    else out.push(occ(box(b[0], b[2], b[1], b[3], z0, g.h, col)));
    if (ro) {
      cx = ro[0]; cy = -ro[1]; d = ro[2];
      out.push(occ(cylZ(cx, cy, d / 2, g.h, ro[3], C[ro[4] || 'white'])));
      out.push(box(cx - d * 0.4, cx + d * 0.4, cy - d * 0.08, cy + d * 0.08, ro[3], ro[3] + 0.006, C.hole, 'mark'));
      if (g.cross) out.push(box(cx - d * 0.08, cx + d * 0.08, cy - d * 0.4, cy + d * 0.4, ro[3], ro[3] + 0.006, C.hole, 'mark'));
    }
    autoLeads(out, K, b, z0 + 0.1);
    return out;
  };

  /* potentiometre ou encodeur a axe : h (corps), c [x, y] KiCad, bush [dia, sommet], shaft [dia, sommet], col, scol */
  G.pot = function (p, K) {
    var g = p.g, b = bx(p, K), cx = g.c[0], cy = -g.c[1], out = [], zb = g.h;
    out.push(occ(box(b[0], b[2], b[1], b[3], 0.3, g.h, C[g.col || 'steel'])));
    if (g.bush) { out.push(occ(cylZ(cx, cy, g.bush[0] / 2, g.h, g.bush[1], C.tin))); zb = g.bush[1]; }
    out.push(occ(cylZ(cx, cy, g.shaft[0] / 2, zb, g.shaft[1], C[g.scol || 'shaft'])));
    K.pads.forEach(function (q) {
      var ex, ey;
      if (q.t !== 't' || q.d >= 1.6) return;
      /* broche hors du corps : une languette la relie au boitier */
      ex = q.x < b[0] ? b[0] : q.x > b[2] ? b[2] : q.x; ey = q.y < b[1] ? b[1] : q.y > b[3] ? b[3] : q.y;
      if (ex !== q.x || ey !== q.y) out.push(box(Math.min(q.x, ex) - 0.3, Math.max(q.x, ex) + 0.3, Math.min(q.y, ey) - 0.3, Math.max(q.y, ey) + 0.3, 0.7, 1.0, C.tin, 'lead'));
    });
    autoLeads(out, K, b, 1.0);
    return out;
  };
})();
