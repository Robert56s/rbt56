/* Packages de composants - formes.
   Chaque package est construit comme une liste de solides convexes d'une seule couleur.
   La meme liste sert a la vue 3D (maillage) et aux vues 2D (enveloppe convexe de chaque solide).
   Repere : X = x du footprint KiCad, Y = -y du footprint, Z vers le haut, carte a z = 0. Unites : mm. */
(function () {
  'use strict';
  var P = window.PKG = window.PKG || {};
  var S = P.shapes = {};
  var PI = Math.PI;

  var C = S.colors = {
    epoxy: '#2a2b30', dot: '#55575f', tin: '#c9ccd1', ceramic: '#e7e4da', mlcc: '#b39468', ferrite: '#4b4d54',
    ledbase: '#f1f0ea', lens: '#efe3a0', tant: '#d9a521', tantbar: '#7b4a10', glass: '#c8532c',
    sleeve: '#232c4a', stripe: '#c5cad4', alu: '#bfc2c7', resbody: '#d8c190', red: '#d93a2f',
    white: '#f1f1ec', phosphor: '#ead24a', can: '#c6c9cd', lid: '#cfcab5', base: '#4d4a47', pcb: '#1f6a47', pad: '#c9aa52',
    hole: '#141518', mark: '#c9ccd2', bga: '#1e5a3e', copper: '#b06c38', film: '#b23a2e', disc: '#c98a35',
    black: '#141414', die: '#3d4353', brown: '#6a3b1c', bred: '#c22a1f', gold: '#b8993b', coin: '#c2c5ca', table: '#d9dde4'
  };

  /* ---------- vecteurs ---------- */
  function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function dot3(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function norm(a) { var l = Math.sqrt(dot3(a, a)) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
  function sign(x) { return x < 0 ? -1 : 1; }

  /* ---------- solides de base ---------- */
  function solid(v, f, color, kind) { return { v: v, f: f, c: color, k: kind || 'body' }; }
  function occ(s) { s.occ = true; return s; }

  function loft(a, b, color, kind) {
    var n = a.length, v = a.concat(b), f = [], i, bot = [], top = [];
    for (i = 0; i < n; i++) { bot.push(n - 1 - i); top.push(n + i); }
    f.push(bot, top);
    for (i = 0; i < n; i++) f.push([i, (i + 1) % n, n + (i + 1) % n, n + i]);
    return solid(v, f, color, kind);
  }
  function atZ(pts, z) { return pts.map(function (p) { return [p[0], p[1], z]; }); }
  function prism(pts, z0, z1, color, kind) { return loft(atZ(pts, z0), atZ(pts, z1), color, kind); }
  function rect(xa, xb, ya, yb) {
    var x0 = Math.min(xa, xb), x1 = Math.max(xa, xb), y0 = Math.min(ya, yb), y1 = Math.max(ya, yb);
    return [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
  }
  function box(xa, xb, ya, yb, za, zb, color, kind) { return prism(rect(xa, xb, ya, yb), Math.min(za, zb), Math.max(za, zb), color, kind); }
  function segs(r) { return r < 0.4 ? 12 : r < 1.5 ? 20 : r < 4 ? 28 : 40; }
  function ring(cx, cy, r, n, a0, a1) {
    var pts = [], i, t;
    if (a1 === undefined) {
      for (i = 0; i < n; i++) { t = (a0 || 0) + i * 2 * PI / n; pts.push([cx + r * Math.cos(t), cy + r * Math.sin(t)]); }
    } else {
      for (i = 0; i <= n; i++) { t = a0 + (a1 - a0) * i / n; pts.push([cx + r * Math.cos(t), cy + r * Math.sin(t)]); }
    }
    return pts;
  }
  function cylZ(cx, cy, r, z0, z1, color, kind) {
    var s = prism(ring(cx, cy, r, segs(r)), z0, z1, color, kind);
    s.sm = { k: 'cyl', p: [cx, cy, 0], d: [0, 0, 1] }; s.s0 = 2;
    return s;
  }
  function cyl(p0, p1, r, color, kind) {
    var d = norm(sub(p1, p0)), u = Math.abs(d[2]) < 0.9 ? norm(cross(d, [0, 0, 1])) : [1, 0, 0], w = cross(d, u);
    var n = segs(r), a = [], b = [], i, t, cs, sn;
    for (i = 0; i < n; i++) {
      t = i * 2 * PI / n; cs = r * Math.cos(t); sn = r * Math.sin(t);
      a.push([p0[0] + u[0] * cs + w[0] * sn, p0[1] + u[1] * cs + w[1] * sn, p0[2] + u[2] * cs + w[2] * sn]);
      b.push([p1[0] + u[0] * cs + w[0] * sn, p1[1] + u[1] * cs + w[1] * sn, p1[2] + u[2] * cs + w[2] * sn]);
    }
    var s = loft(a, b, color, kind);
    s.sm = { k: 'cyl', p: p0, d: d }; s.s0 = 2;
    return s;
  }
  function dome(cx, cy, z, r, color, kind) {
    var n = segs(r), m = 6, v = [], f = [], k, i, a, rr, zz, bot = [];
    for (k = 0; k < m; k++) {
      a = (k / m) * PI / 2; rr = r * Math.cos(a); zz = z + r * Math.sin(a);
      for (i = 0; i < n; i++) v.push([cx + rr * Math.cos(i * 2 * PI / n), cy + rr * Math.sin(i * 2 * PI / n), zz]);
    }
    v.push([cx, cy, z + r]);
    for (i = n - 1; i >= 0; i--) bot.push(i);
    f.push(bot);
    for (k = 0; k < m - 1; k++) for (i = 0; i < n; i++) f.push([k * n + i, k * n + (i + 1) % n, (k + 1) * n + (i + 1) % n, (k + 1) * n + i]);
    for (i = 0; i < n; i++) f.push([(m - 1) * n + i, (m - 1) * n + (i + 1) % n, m * n]);
    var s = solid(v, f, color, kind);
    s.sm = { k: 'sph', c: [cx, cy, z] }; s.s0 = 1;
    return s;
  }
  function ball(cx, cy, cz, r, color, kind) {
    var n = 8, m = 4, v = [], f = [], k, i, a, rr, zz, lo, hi;
    for (k = 1; k < m; k++) {
      a = -PI / 2 + k * PI / m; rr = r * Math.cos(a); zz = cz + r * Math.sin(a);
      for (i = 0; i < n; i++) v.push([cx + rr * Math.cos(i * 2 * PI / n), cy + rr * Math.sin(i * 2 * PI / n), zz]);
    }
    lo = v.length; v.push([cx, cy, cz - r]); hi = v.length; v.push([cx, cy, cz + r]);
    for (i = 0; i < n; i++) {
      f.push([lo, (i + 1) % n, i]);
      for (k = 0; k < m - 2; k++) f.push([k * n + i, k * n + (i + 1) % n, (k + 1) * n + (i + 1) % n, (k + 1) * n + i]);
      f.push([(m - 2) * n + i, (m - 2) * n + (i + 1) % n, hi]);
    }
    var s = solid(v, f, color, kind);
    s.sm = { k: 'sph', c: [cx, cy, cz] }; s.s0 = 0;
    return s;
  }
  /* corps moule : deux troncs de pyramide, plus etroits en bas et en haut */
  function molded(x0, x1, y0, y1, z0, z1, zm, d, color) {
    var full = rect(x0, x1, y0, y1), ins = rect(Math.min(x0, x1) + d, Math.max(x0, x1) - d, Math.min(y0, y1) + d, Math.max(y0, y1) - d);
    return [occ(loft(atZ(ins, z0), atZ(full, zm), color)), occ(loft(atZ(full, zm), atZ(ins, z1), color))];
  }
  S.prim = { box: box, prism: prism, cylZ: cylZ, cyl: cyl, ring: ring, loft: loft, rect: rect, occ: occ, molded: molded, dome: dome, ball: ball };

  /* ---------- pads et contours KiCad ---------- */
  function kinfo(id) {
    var k = P.kicad && P.kicad[id], out = { pads: [], fab: null, crt: null };
    if (!k) return out;
    out.pads = k.pads.map(function (a) {
      return { n: a[0], t: a[1], sh: a[2], x: a[3], y: -a[4], w: a[5], h: a[6], rr: a[7] || 0, d: a[8] || 0,
        pts: a[9] ? a[9].map(function (q) { return [q[0], -q[1]]; }) : null };
    });
    if (k.fab) out.fab = [k.fab[0], -k.fab[3], k.fab[2], -k.fab[1]];
    if (k.crt) out.crt = [k.crt[0], -k.crt[3], k.crt[2], -k.crt[1]];
    return out;
  }
  S.kinfo = kinfo;
  function pad1(K) {
    var i;
    for (i = 0; i < K.pads.length; i++) if (K.pads[i].n === '1' || K.pads[i].n === 'A1') return K.pads[i];
    return K.pads[0] || { x: -1, y: 1 };
  }
  function hull2(pts) {
    var p = pts.slice().sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; }), lo = [], up = [], i;
    function cr(o, a, b) { return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]); }
    for (i = 0; i < p.length; i++) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], p[i]) <= 1e-12) lo.pop(); lo.push(p[i]); }
    for (i = p.length - 1; i >= 0; i--) { while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], p[i]) <= 1e-12) up.pop(); up.push(p[i]); }
    lo.pop(); up.pop();
    return lo.concat(up);
  }
  function padPoly(p) {
    if (p.sh === 'p') return hull2(p.pts);
    var hw = p.w / 2, hh = p.h / 2, r = 0, pts = [], c, i;
    if (p.sh === 'c') return ring(p.x, p.y, hw, 20);
    if (p.sh === 'o') r = Math.min(hw, hh);
    else if (p.sh === 'rr') r = Math.min(p.rr * Math.min(p.w, p.h), Math.min(hw, hh));
    if (r < 0.005) return rect(p.x - hw, p.x + hw, p.y - hh, p.y + hh);
    c = [[hw - r, hh - r, 0], [-(hw - r), hh - r, PI / 2], [-(hw - r), -(hh - r), PI], [hw - r, -(hh - r), 3 * PI / 2]];
    for (i = 0; i < 4; i++) pts = pts.concat(ring(p.x + c[i][0], p.y + c[i][1], r, 4, c[i][2], c[i][2] + PI / 2));
    return pts;
  }
  S.padPoly = padPoly;
  function sideOf(q, hx, hy) {
    var dx = Math.abs(q.x) - hx, dy = Math.abs(q.y) - hy;
    return dx >= dy ? { axis: 'x', sgn: sign(q.x) } : { axis: 'y', sgn: sign(q.y) };
  }

  /* patte en aile de mouette : epaule, pente, pied */
  function gullLead(out, axis, sgn, edge, c, w, uTip, zm, lt, fl, color) {
    function W(u, v, z) { return axis === 'x' ? [edge + sgn * u, c + v, z] : [c + v, edge + sgn * u, z]; }
    function slab(q) {
      var a = [], b = [];
      q.forEach(function (p) { a.push(W(p[0], -w / 2, p[1])); b.push(W(p[0], w / 2, p[1])); });
      out.push(loft(a, b, color, 'lead'));
    }
    if (uTip < 0.06) uTip = 0.06;
    var uF = Math.max(uTip - fl, uTip * 0.3), uS = Math.max(0.02, Math.min(uF * 0.45, uF - 0.03));
    slab([[-0.06, zm - lt / 2], [uS, zm - lt / 2], [uS, zm + lt / 2], [-0.06, zm + lt / 2]]);
    slab([[uS, zm - lt / 2], [uF, 0], [uF, lt], [uS, zm + lt / 2]]);
    slab([[uF, 0], [uTip, 0], [uTip, lt], [uF, lt]]);
  }
  function pinDot(out, K, hx, hy, z, cx, cy) {
    var q = pad1(K), r = Math.max(0.07, Math.min(0.45, Math.min(hx, hy) * 0.14));
    cx = cx || 0; cy = cy || 0;
    out.push(cylZ(cx + sign(q.x - cx) * (hx - 2 * r), cy + sign(q.y - cy) * (hy - 2 * r), r, z, z + 0.006, C.dot, 'mark'));
  }
  function wireDown(out, x, y, zTop, r) { out.push(cyl([x, y, -3], [x, y, zTop], r, C.tin, 'lead')); }

  /* ---------- generateurs ---------- */
  var G = S.G = {};
  S.prim.wireDown = wireDown;

  G.chip = function (p, K, o) {
    var look = o.look && p.cats.indexOf(o.look) >= 0 ? o.look : p.cats[0];
    var L = p.b[0], W = p.b[1], g = p.g, hx = L / 2, hy = W / 2, t = g.t, out = [], H, e, hb;
    H = look === 'R' ? p.b[2] : look === 'LED' ? (g.hled || Math.min(g.hc || p.b[2], W)) : (g.hc || p.b[2]);
    e = look === 'R' ? Math.min(0.02, H * 0.06) : 0;
    if (look === 'LED') {
      hb = H * 0.38;
      out.push(occ(box(-hx + t, hx - t, -hy, hy, 0, hb, C.ledbase)));
      out.push(occ(box(-hx + t * 0.6, hx - t * 0.6, -hy * 0.94, hy * 0.94, hb, H, C.lens)));
      out.push(box(-hx, -hx + t, -hy, hy, 0, hb, C.tin, 'lead'));
      out.push(box(hx - t, hx, -hy, hy, 0, hb, C.tin, 'lead'));
      return out;
    }
    out.push(occ(box(-hx + t, hx - t, -hy, hy, 0, H - e, look === 'C' ? C.mlcc : look === 'L' ? C.ferrite : C.ceramic)));
    out.push(box(-hx, -hx + t, -hy, hy, 0, H, C.tin, 'lead'));
    out.push(box(hx - t, hx, -hy, hy, 0, H, C.tin, 'lead'));
    if (look === 'R') out.push(box(-hx + t, hx - t, -hy * 0.92, hy * 0.92, H - e, H, C.epoxy));
    return out;
  };

  G.molded2 = function (p, K) {
    var L = p.b[0], W = p.b[1], H = p.b[2], g = p.g, hx = L / 2, hy = W / 2, out, span = g.span || L, lw = g.lw;
    var kx = sign(pad1(K).x), d, zm, u;
    if (g.look === 'tant') {
      d = Math.min(0.12, H * 0.06);
      out = molded(-hx + 0.04, hx - 0.04, -hy, hy, 0.03, H, H * 0.5, d, C.tant);
      [-1, 1].forEach(function (s) {
        out.push(box(s * (hx - 0.3), s * hx, -lw / 2, lw / 2, 0, H * 0.55, C.tin, 'lead'));
        out.push(box(s * (hx - Math.min(1.3, L * 0.22)), s * hx, -lw / 2, lw / 2, 0, 0.05, C.tin, 'lead'));
      });
      out.push(box(kx * (hx - d - L * 0.1), kx * (hx - d - L * 0.2), -hy + d + 0.01, hy - d - 0.01, H, H + 0.006, C.tantbar, 'mark'));
      return out;
    }
    d = Math.min(0.15, H * 0.1);
    zm = H * 0.5;
    out = molded(-hx, hx, -hy, hy, g.style === 'flat' ? 0.02 : 0.05, H, zm, d, C.epoxy);
    [-1, 1].forEach(function (s) {
      u = Math.max(span / 2 - hx, 0.06);
      if (g.style === 'gull') gullLead(out, 'x', s, s * hx, 0, lw, u, zm, 0.13, Math.min(0.45, u * 0.6), C.tin);
      else if (g.style === 'flat') out.push(box(s * (hx - 0.2), s * (hx + u), -lw / 2, lw / 2, 0, 0.12, C.tin, 'lead'));
      else {
        out.push(box(s * (hx - d - 0.03), s * (hx + u), -lw / 2, lw / 2, 0, H * 0.52, C.tin, 'lead'));
        out.push(box(s * (hx - 1.0), s * (hx + u), -lw / 2, lw / 2, 0, 0.04, C.tin, 'lead'));
      }
    });
    out.push(box(kx * (hx - d - L * 0.08), kx * (hx - d - L * 0.24), -hy + d + 0.01, hy - d - 0.01, H, H + 0.006, C.mark, 'mark'));
    return out;
  };

  G.melf = function (p, K) {
    var g = p.g, hl = g.l / 2, r = g.d / 2, kx = sign(pad1(K).x), out = [];
    out.push(occ(cyl([-hl + 0.4, 0, r], [hl - 0.4, 0, r], r - 0.03, C.glass)));
    out.push(cyl([-hl, 0, r], [-hl + 0.4, 0, r], r, C.tin, 'lead'));
    out.push(cyl([hl - 0.4, 0, r], [hl, 0, r], r, C.tin, 'lead'));
    out.push(cyl([kx * (hl - 0.55), 0, r], [kx * (hl - 0.9), 0, r], r - 0.015, C.black, 'mark'));
    return out;
  };

  G.gull = function (p, K) {
    var g = p.g, hx = p.b[0] / 2, hy = p.b[1] / 2, bz = p.b[2], so = g.so === undefined ? 0.1 : g.so;
    var zm = so + bz * 0.5, d = Math.min(0.15, bz * 0.1), lt = g.lt || 0.15;
    var out = molded(-hx, hx, -hy, hy, so, so + bz, zm, d, C.epoxy);
    K.pads.forEach(function (q) {
      if (q.t !== 's' || q.sh === 'p') return;
      var sd = sideOf(q, hx, hy), along = sd.axis === 'x' ? q.h : q.w, w = g.tabw && along > g.lw * 3 ? g.tabw : g.lw;
      gullLead(out, sd.axis, sd.sgn, sd.sgn * (sd.axis === 'x' ? hx : hy), sd.axis === 'x' ? q.y : q.x, w,
        g.span / 2 - (sd.axis === 'x' ? hx : hy), zm, lt, g.fl, C.tin);
    });
    if (g.pin1) pinDot(out, K, hx - d, hy - d, so + bz);
    return out;
  };

  G.sot89 = function (p, K) {
    var hx = p.b[0] / 2, hy = p.b[1] / 2, H = p.b[2], lt = 0.4, s = sign(pad1(K).x);
    var out = molded(-hx, hx, -hy, hy, 0.01, H, lt + 0.05, 0.1, C.epoxy);
    [-1.5, 0, 1.5].forEach(function (y) {
      var w = y ? 0.22 : 0.26;
      out.push(box(s * (hx - 0.3), s * (hx + 1.0), y - w, y + w, 0, lt, C.tin, 'lead'));
    });
    out.push(box(-s * (hx - 0.3), -s * (hx + 0.5), -0.85, 0.85, 0, lt, C.tin, 'lead'));
    return out;
  };

  G.dpak = function (p, K) {
    var g = p.g, hx = p.b[0] / 2, hy = p.b[1] / 2, H = p.b[2], big = K.pads[0], s, zm = H * 0.45, out;
    K.pads.forEach(function (q) { if (q.sh !== 'p' && q.w * q.h > big.w * big.h) big = q; });
    s = -sign(big.x);                                   /* cote des pattes */
    out = molded(-hx, hx, -hy, hy, 0.01, H, g.st + 0.1, Math.min(0.3, H * 0.1), C.epoxy);
    out.push(box(-s * hx * 0.2, -s * (hx + g.sext), -g.sw / 2, g.sw / 2, 0, g.st, C.tin, 'lead'));
    K.pads.forEach(function (q) {
      if (q === big || q.sh === 'p' || sign(q.x) !== s) return;
      gullLead(out, 'x', s, s * hx, q.y, g.lw, g.tip - hx, zm, g.lt, g.fl, C.tin);
    });
    out.push(box(s * (hx - 0.1), s * (hx + 0.9), -g.lw / 2, g.lw / 2, zm - g.lt / 2, zm + g.lt / 2, C.tin, 'lead'));
    return out;
  };

  G.totab = function (p, K) {
    var g = p.g, f = K.fab, cx = (f[0] + f[2]) / 2, yB = f[3], hw = g.w / 2, so = g.so, out = [], zh = so + g.holeZ;
    if (g.tab) {
      out.push(occ(box(cx - hw, cx + hw, yB - g.t, yB - g.tt, so, so + g.h, C.epoxy)));
      out.push(box(cx - hw, cx + hw, yB - g.tt, yB, so, so + g.h + g.tab, C.tin, 'lead'));
      out.push(cyl([cx, yB - g.tt - 0.01, zh], [cx, yB + 0.01, zh], g.hole / 2, C.hole, 'mark'));
    } else {
      out.push(occ(box(cx - hw, cx + hw, yB - g.t, yB, so, so + g.h, C.epoxy)));
      out.push(cyl([cx, yB - g.t - 0.01, zh], [cx, yB + 0.01, zh], g.hole / 2, C.hole, 'mark'));
    }
    K.pads.forEach(function (q) {
      if (q.t !== 't') return;
      out.push(box(q.x - g.lw / 2, q.x + g.lw / 2, q.y - g.lt / 2, q.y + g.lt / 2, -3, so + 0.3, C.tin, 'lead'));
      out.push(box(q.x - g.lw * 0.8, q.x + g.lw * 0.8, q.y - g.lt / 2 - 0.01, q.y + g.lt / 2 + 0.01, Math.max(0.3, so - 3.3), so + 0.3, C.tin, 'lead'));
    });
    return out;
  };

  G.to92 = function (p, K) {
    var g = p.g, m = K.pads[1], cx = m.x, cy = m.y, r = g.d / 2, yf = cy - (g.depth - r), n = 26, out = [];
    var a0 = Math.asin((yf - cy) / r), s = prism(ring(cx, cy, r, n, a0, PI - a0), g.so, g.so + g.h, C.epoxy);
    s.sm = { k: 'cyl', p: [cx, cy, 0], d: [0, 0, 1] }; s.s0 = 2; s.s1 = 2 + n;
    out.push(occ(s));
    K.pads.forEach(function (q) { out.push(box(q.x - 0.23, q.x + 0.23, q.y - 0.2, q.y + 0.2, -3, g.so + 0.2, C.tin, 'lead')); });
    return out;
  };

  G.dip = function (p, K) {
    var xs = K.pads.map(function (q) { return q.x; }), ys = K.pads.map(function (q) { return q.y; });
    var cx = (Math.min.apply(null, xs) + Math.max.apply(null, xs)) / 2, cy = (Math.min.apply(null, ys) + Math.max.apply(null, ys)) / 2;
    var hx = p.b[0] / 2, hy = p.b[1] / 2, bz = p.b[2], so = 0.5, zm = so + bz * 0.45, t = 0.25, q1 = pad1(K), s1, r;
    var out = molded(cx - hx, cx + hx, cy - hy, cy + hy, so, so + bz, zm, 0.2, C.epoxy);
    K.pads.forEach(function (q) {
      var s = q.x < cx ? -1 : 1;
      out.push(box(cx + s * (hx - 0.1), q.x + s * t / 2, q.y - 0.7, q.y + 0.7, zm - t / 2, zm + t / 2, C.tin, 'lead'));
      out.push(box(q.x - t / 2, q.x + t / 2, q.y - 0.7, q.y + 0.7, 0.2, zm + t / 2, C.tin, 'lead'));
      out.push(box(q.x - t / 2, q.x + t / 2, q.y - 0.23, q.y + 0.23, -3, 0.2, C.tin, 'lead'));
    });
    s1 = sign(q1.y - cy); r = Math.min(1.0, hx * 0.28);
    out.push(prism(ring(cx, cy + s1 * (hy - 0.21), r, 10, s1 > 0 ? PI : 0, s1 > 0 ? 2 * PI : PI), so + bz, so + bz + 0.008, C.black, 'mark'));
    return out;
  };

  G.qfn = function (p, K) {
    var hx = p.b[0] / 2, hy = p.b[1] / 2, H = p.b[2], area = p.b[0] * p.b[1], e = 0.008;
    var out = [occ(box(-hx, hx, -hy, hy, 0.02, H, C.epoxy))];
    K.pads.forEach(function (q) {
      if (q.t !== 's' || q.sh === 'p' || q.w * q.h > area * 0.12) return;
      var nx = hx - Math.abs(q.x), ny = hy - Math.abs(q.y), s, w;
      if (Math.min(nx, ny) > 0.75) return;
      if (nx <= ny) { s = sign(q.x); w = Math.min(q.w, q.h) * 0.85; out.push(box(s * (hx - 0.4), s * (hx + e), q.y - w / 2, q.y + w / 2, 0, 0.2, C.tin, 'land')); }
      else { s = sign(q.y); w = Math.min(q.w, q.h) * 0.85; out.push(box(q.x - w / 2, q.x + w / 2, s * (hy - 0.4), s * (hy + e), 0, 0.2, C.tin, 'land')); }
    });
    pinDot(out, K, hx, hy, H);
    return out;
  };

  G.bga = function (p, K) {
    var g = p.g, hx = p.b[0] / 2, hy = p.b[1] / 2, H = p.b[2], br = g.ball / 2, zb = g.ball * 0.72, out = [], sub, ins;
    K.pads.forEach(function (q) { if (q.t === 's') out.push(ball(q.x, q.y, zb * 0.55, br, C.tin, 'ball')); });
    if (g.look === 'csp') out.push(occ(box(-hx, hx, -hy, hy, zb, H, C.die)));
    else if (g.look === 'lid') {
      sub = Math.min(1.0, (H - zb) * 0.4);
      out.push(occ(box(-hx, hx, -hy, hy, zb, zb + sub, C.bga)));
      ins = g.lid ? (p.b[0] - g.lid) / 2 : 0.6;
      out.push(occ(box(-hx + ins, hx - ins, -hy + ins, hy - ins, zb + sub, H, C.can)));
    } else {
      sub = g.sub || Math.min(0.3, (H - zb) * 0.3); ins = g.inset || Math.min(0.15, hx * 0.04);
      out.push(occ(box(-hx, hx, -hy, hy, zb, zb + sub, C.bga)));
      out.push(occ(box(-hx + ins, hx - ins, -hy + ins, hy - ins, zb + sub, H, C.epoxy)));
    }
    pinDot(out, K, hx - 0.6, hy - 0.6, H);
    return out;
  };

  G.axial = function (p, K) {
    var g = p.g, a = K.pads[0], b = K.pads[1], cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2, r = g.d / 2, zc = r;
    var l = g.l, x0 = cx - l / 2, x1 = cx + l / 2, wr = g.wire / 2, out = [], kx = sign(a.x - cx);
    function seg(xa, xb, rr, col, kind) { return cyl([Math.min(xa, xb), cy, zc], [Math.max(xa, xb), cy, zc], rr, col, kind); }
    if (g.look === 'res') {
      out.push(occ(seg(x0, x1, r * 0.86, C.resbody)));
      out.push(seg(x0, x0 + l * 0.2, r, C.resbody)); out.push(seg(x1 - l * 0.2, x1, r, C.resbody));
      out.push(seg(x0 + l * 0.07, x0 + l * 0.14, r + 0.012, C.brown, 'mark'));
      out.push(seg(x0 + l * 0.3, x0 + l * 0.37, r * 0.86 + 0.012, C.black, 'mark'));
      out.push(seg(x0 + l * 0.46, x0 + l * 0.53, r * 0.86 + 0.012, C.bred, 'mark'));
      out.push(seg(x1 - l * 0.14, x1 - l * 0.07, r + 0.012, C.gold, 'mark'));
    } else {
      out.push(occ(seg(x0, x1, r, g.look === 'do35' ? C.glass : C.epoxy)));
      out.push(seg(cx + kx * l * 0.4, cx + kx * l * 0.22, r + 0.012, g.look === 'do35' ? C.black : C.stripe, 'mark'));
    }
    [a, b].forEach(function (q) {
      out.push(cyl([Math.min(q.x, cx), cy, zc], [Math.max(q.x, cx), cy, zc], wr, C.tin, 'lead'));
      wireDown(out, q.x, q.y, zc, wr);
      out.push(ball(q.x, q.y, zc, wr, C.tin, 'lead'));
    });
    return out;
  };

  G.radial = function (p, K) {
    var g = p.g, a = K.pads[0], b = K.pads[1], cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2, r = g.d / 2, h = g.h, out = [], th, i, t0, t1, n = 6;
    if (g.look === 'ind') {
      out.push(occ(cylZ(cx, cy, r, 0.05, h * 0.16, C.ferrite)));
      out.push(cylZ(cx, cy, r * 0.9, h * 0.16, h * 0.84, C.copper));
      out.push(occ(cylZ(cx, cy, r, h * 0.84, h, C.ferrite)));
    } else {
      out.push(occ(cylZ(cx, cy, r, 0.05, h, C.sleeve)));
      out.push(cylZ(cx, cy, r * 0.88, h, h + 0.01, C.alu, 'mark'));
      th = Math.atan2(b.y - cy, b.x - cx);
      for (i = 0; i < n; i++) {
        t0 = th - 0.42 + 0.84 * i / n; t1 = th - 0.42 + 0.84 * (i + 1) / n;
        out.push(prism([[cx + r * 0.97 * Math.cos(t0), cy + r * 0.97 * Math.sin(t0)], [cx + (r + 0.02) * Math.cos(t0), cy + (r + 0.02) * Math.sin(t0)],
          [cx + (r + 0.02) * Math.cos(t1), cy + (r + 0.02) * Math.sin(t1)], [cx + r * 0.97 * Math.cos(t1), cy + r * 0.97 * Math.sin(t1)]], h * 0.05, h * 0.96, C.stripe, 'mark'));
      }
    }
    [a, b].forEach(function (q) { wireDown(out, q.x, q.y, 0.3, g.wire / 2); });
    return out;
  };

  G.smdcan = function (p, K) {
    var g = p.g, hw = g.base / 2, c = g.base * 0.2, bh = Math.min(1.5, 0.5 + g.d * 0.07), r = g.d / 2, s1 = sign(pad1(K).x), out = [], a, lw;
    var pts = [[-hw + c, -hw], [hw, -hw], [hw, hw], [-hw + c, hw], [-hw, hw - c], [-hw, -hw + c]];
    if (s1 > 0) pts = pts.map(function (q) { return [-q[0], q[1]]; }).reverse();
    out.push(occ(prism(pts, 0.01, bh, C.epoxy)));
    out.push(occ(cylZ(0, 0, r, bh, g.h, C.alu)));
    a = Math.acos(0.55);
    out.push(prism(ring(0, 0, r * 0.97, 14, (s1 < 0 ? 0 : PI) - a, (s1 < 0 ? 0 : PI) + a), g.h, g.h + 0.008, C.epoxy, 'mark'));
    lw = Math.max(0.5, Math.min(1.2, g.d * 0.1));
    K.pads.forEach(function (q) {
      if (q.sh === 'p') return;
      var s = sign(q.x);
      out.push(box(s * (hw - 0.5), s * (hw + 0.35), -lw / 2, lw / 2, 0, 0.2, C.tin, 'lead'));
    });
    return out;
  };

  G.disc = function (p, K) {
    var g = p.g, a = K.pads[0], b = K.pads[1], cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2, r = g.d / 2, zc = r + 1.2, wr = g.wire / 2, out = [];
    out.push(occ(cyl([cx, cy - g.t / 2, zc], [cx, cy + g.t / 2, zc], r, C.disc)));
    [a, b].forEach(function (q) {
      var s = sign(q.x - cx);
      wireDown(out, q.x, q.y, 0.8, wr);
      out.push(ball(q.x, q.y, 0.8, wr, C.tin, 'lead'));
      out.push(cyl([q.x, q.y, 0.8], [cx + s * r * 0.55, cy, zc - r * 0.78], wr, C.tin, 'lead'));
    });
    return out;
  };

  G.boxfilm = function (p, K) {
    var a = K.pads[0], b = K.pads[1], cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2, out = [];
    out.push(occ(box(cx - p.b[0] / 2, cx + p.b[0] / 2, cy - p.b[1] / 2, cy + p.b[1] / 2, 0.25, p.b[2], C.film)));
    [a, b].forEach(function (q) { wireDown(out, q.x, q.y, 0.3, p.g.wire / 2); });
    return out;
  };

  G.powerind = function (p, K) {
    var hx = p.b[0] / 2, hy = p.b[1] / 2, H = p.b[2], c = p.b[0] * 0.14, out = [];
    var pts = [[-hx + c, -hy], [hx - c, -hy], [hx, -hy + c], [hx, hy - c], [hx - c, hy], [-hx + c, hy], [-hx, hy - c], [-hx, -hy + c]];
    out.push(occ(prism(pts, 0.02, H, C.ferrite)));
    out.push(cylZ(0, 0, Math.min(hx, hy) * 0.6, H, H + 0.008, '#5d5f67', 'mark'));
    K.pads.forEach(function (q) {
      if (q.sh === 'p') return;
      var s = sign(q.x), w = Math.min(q.h / 2, hy - c - 0.05);
      out.push(box(s * (hx - Math.min(1.0, hx * 0.4)), s * (hx + 0.012), -w, w, 0, Math.min(0.5, H * 0.25), C.tin, 'land'));
    });
    return out;
  };

  G.plcc = function (p, K) {
    var hx = p.b[0] / 2, hy = p.b[1] / 2, H = p.b[2], g = p.g, out = molded(-hx, hx, -hy, hy, 0.01, H, H * 0.5, Math.min(0.12, H * 0.1), C.white);
    if (g.lens === 'rect') out.push(box(-hx + 0.35, hx - 0.35, -hy + 0.3, hy - 0.3, H, H + 0.008, C.phosphor, 'mark'));
    else out.push(cylZ(0, 0, g.lens / 2, H, H + 0.008, C.lens, 'mark'));
    K.pads.forEach(function (q) {
      if (q.sh === 'p') return;
      var s = sign(q.x), w = Math.min(q.h * 0.42, hy * 0.9);
      if (g.under) out.push(box(s * (hx - 0.6), s * (hx + 0.008), q.y - w, q.y + w, 0, 0.1, C.tin, 'land'));
      else {
        out.push(box(s * (hx - 0.12), s * (hx + 0.1), q.y - w, q.y + w, 0, H * 0.55, C.tin, 'lead'));
        out.push(box(s * (hx - 0.8), s * (hx + 0.1), q.y - w, q.y + w, 0, 0.05, C.tin, 'lead'));
      }
    });
    return out;
  };

  G.ledtht = function (p, K) {
    var g = p.g, a = K.pads[0], b = K.pads[1], cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2, so = 1.0, r = g.d / 2, out = [];
    out.push(occ(cylZ(cx, cy, g.flange / 2, so, so + g.fh, C.red)));
    out.push(occ(cylZ(cx, cy, r, so + g.fh, so + g.h - r, C.red)));
    out.push(dome(cx, cy, so + g.h - r, r, C.red));
    [a, b].forEach(function (q) { out.push(box(q.x - 0.25, q.x + 0.25, q.y - 0.25, q.y + 0.25, -3, so + 0.1, C.tin, 'lead')); });
    return out;
  };

  function stadium(cx, cy, hl, hw) {
    return ring(cx + (hl - hw), cy, hw, 12, -PI / 2, PI / 2).concat(ring(cx - (hl - hw), cy, hw, 12, PI / 2, 3 * PI / 2));
  }
  G.hc49 = function (p, K) {
    var g = p.g, a = K.pads[0], b = K.pads[1], cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2, hl = g.l / 2, hw = g.w / 2, out = [];
    out.push(prism(stadium(cx, cy, hl, hw), 0.02, 0.45, C.can));
    out.push(occ(prism(stadium(cx, cy, hl - 0.4, hw - 0.4), 0.45, g.h, C.can)));
    [a, b].forEach(function (q) { wireDown(out, q.x, q.y, 0.2, g.wire / 2); });
    return out;
  };
  G.hc49smd = function (p, K) {
    var g = p.g, hl = g.l / 2, hw = g.w / 2, out = [];
    out.push(occ(box(-hl, hl, -hw, hw, 0.01, 1.0, C.epoxy)));
    out.push(occ(prism(stadium(0, 0, hl - 0.5, hw - 0.45), 1.0, g.h, C.can)));
    [-1, 1].forEach(function (s) { out.push(box(s * (hl - 0.3), s * (hl + 0.6), -0.4, 0.4, 0, 0.25, C.tin, 'lead')); });
    return out;
  };
  G.cylxtal = function (p, K) {
    var g = p.g, cx = (K.pads[0].x + K.pads[1].x) / 2, r = g.d / 2, wr = g.wire / 2, yN = K.pads[0].y - g.gap, yF = yN - g.l, out = [];
    out.push(occ(cyl([cx, yF, r], [cx, yN, r], r, C.can)));
    K.pads.forEach(function (q) {
      wireDown(out, q.x, q.y, r, wr);
      out.push(ball(q.x, q.y, r, wr, C.tin, 'lead'));
      out.push(cyl([q.x, q.y, r], [cx + sign(q.x - cx) * 0.4, yN, r], wr, C.tin, 'lead'));
    });
    return out;
  };
  G.xtalsmd = function (p, K) {
    var hx = p.b[0] / 2, hy = p.b[1] / 2, H = p.b[2], zb = H * 0.5, ins = Math.min(0.25, hy * 0.2), e = 0.008, out = [];
    out.push(occ(box(-hx, hx, -hy, hy, 0.01, zb, C.base)));
    out.push(occ(box(-hx + ins, hx - ins, -hy + ins, hy - ins, zb, H, C.lid)));
    K.pads.forEach(function (q) {
      if (q.sh === 'p') return;
      var x0 = Math.max(q.x - q.w / 2, -hx), x1 = Math.min(q.x + q.w / 2, hx), y0 = Math.max(q.y - q.h / 2, -hy), y1 = Math.min(q.y + q.h / 2, hy);
      if (x1 - x0 < 0.05 || y1 - y0 < 0.05) return;
      out.push(box(x0 - (x0 === -hx ? e : 0), x1 + (x1 === hx ? e : 0), y0 - (y0 === -hy ? e : 0), y1 + (y1 === hy ? e : 0), 0, Math.min(0.15, zb * 0.6), C.pad, 'land'));
    });
    return out;
  };

  /* ---------- construction ---------- */
  function bbox(solids, minZ) {
    var lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    solids.forEach(function (s) {
      if (minZ !== undefined && (s.k === 'mark' || s.k === 'land')) return;   /* marquages et contacts affleurants : hors dimensions */
      s.v.forEach(function (v) {
        if (minZ !== undefined && v[2] < minZ - 1e-6) return;
        for (var i = 0; i < 3; i++) { if (v[i] < lo[i]) lo[i] = v[i]; if (v[i] > hi[i]) hi[i] = v[i]; }
      });
    });
    return { lo: lo, hi: hi };
  }
  S.bbox = bbox;

  var cache = {};
  S.build = function (p, o) {
    o = o || {};
    var key = p.id + '|' + (o.look || ''), r = cache[key], K, solids;
    if (r) return r;
    K = kinfo(p.id);
    solids = G[p.fam](p, K, o);
    solids.forEach(function (s) {
      var z0 = 1e9, z1 = -1e9;
      s.v.forEach(function (v) { if (v[2] < z0) z0 = v[2]; if (v[2] > z1) z1 = v[2]; });
      s.z0 = z0; s.z1 = z1;
    });
    r = { solids: solids, bb: bbox(solids), top: bbox(solids, 0), K: K };
    cache[key] = r;
    return r;
  };

  /* carte et pads sous le composant */
  S.board = function (p, built) {
    var K = built.K, bb = built.top, c = K.crt || [bb.lo[0], bb.lo[1], bb.hi[0], bb.hi[1]], out = [];
    var x0 = Math.min(c[0], bb.lo[0]), y0 = Math.min(c[1], bb.lo[1]), x1 = Math.max(c[2], bb.hi[0]), y1 = Math.max(c[3], bb.hi[1]);
    var m = Math.max(1.0, 0.15 * Math.max(x1 - x0, y1 - y0));
    /* g.edge : y KiCad du bord de carte, pour les pieces qui debordent (jack audio) */
    out.push(box(x0 - m, x1 + m, p.g && p.g.edge !== undefined ? Math.max(y0 - m, -p.g.edge) : y0 - m, y1 + m, -1.6, 0, C.pcb, 'board'));
    K.pads.forEach(function (q) {
      if (q.t !== 'n' && (q.sh === 'p' || q.w > 0)) out.push(prism(padPoly(q), 0.002, 0.03, C.pad, 'pad'));
      if (q.d) out.push(cylZ(q.x, q.y, q.d / 2, -1.61, 0.034, C.hole, 'hole'));
    });
    return out;
  };

  /* ---------- vues 2D ---------- */
  var VIEWS = {
    top: function (v) { return [v[0], -v[1], v[2]]; },
    front: function (v) { return [v[0], -v[2], -v[1]]; },
    side: function (v) { return [v[1], -v[2], v[0]]; }
  };
  S.view2d = function (solids, view) {
    var pr = VIEWS[view], items = [], seen = {}, occl = [], x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    if (view === 'top') solids.forEach(function (s) {
      if (!s.occ) return;
      var b = bbox([s]);
      occl.push(b);
    });
    solids.forEach(function (s) {
      var pts = [], depth = -1e9, i, q, h, key, b, k, hide = false;
      if (view === 'top' && !s.occ && s.k !== 'mark' && s.k !== 'pad' && s.k !== 'board' && s.k !== 'hole') {
        b = bbox([s]);
        for (k = 0; k < occl.length; k++) {
          if (occl[k].hi[2] >= b.hi[2] - 1e-6 && b.lo[0] >= occl[k].lo[0] - 1e-6 && b.hi[0] <= occl[k].hi[0] + 1e-6 &&
              b.lo[1] >= occl[k].lo[1] - 1e-6 && b.hi[1] <= occl[k].hi[1] + 1e-6) { hide = true; break; }
        }
        if (hide) return;
      }
      for (i = 0; i < s.v.length; i++) { q = pr(s.v[i]); pts.push([q[0], q[1]]); if (q[2] > depth) depth = q[2]; }
      h = hull2(pts);
      if (h.length < 3) return;
      key = s.c + h.map(function (a) { return a[0].toFixed(2) + ',' + a[1].toFixed(2); }).join(' ');
      if (seen[key] !== undefined) { if (items[seen[key]].d < depth) items[seen[key]].d = depth; return; }
      seen[key] = items.length;
      items.push({ pts: h, c: s.c, d: depth, k: s.k, o: !!s.occ });
      h.forEach(function (a) { if (a[0] < x0) x0 = a[0]; if (a[0] > x1) x1 = a[0]; if (a[1] < y0) y0 = a[1]; if (a[1] > y1) y1 = a[1]; });
    });
    items.sort(function (a, b) { return a.d - b.d; });
    return { items: items, x0: x0, y0: y0, x1: x1, y1: y1 };
  };

  function shade(hex, k) {
    var n = parseInt(hex.slice(1), 16), r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    function f(c) { return Math.max(0, Math.min(255, Math.round(c * k))); }
    return 'rgb(' + f(r) + ',' + f(g) + ',' + f(b) + ')';
  }
  /* Corps du SVG (sans la balise svg) pour une vue : polygones en mm, a placer dans un groupe mis a l'echelle. */
  S.svgItems = function (v2, pxmm, opts) {
    opts = opts || {};
    var sw = pxmm >= 10 ? (0.6 / pxmm) : 0, out = '';
    v2.items.forEach(function (it) {
      var fill = it.c, stroke = '';
      if (opts.outline) { if (it.k === 'pad') fill = '#3a3a3a'; else if (it.o) { fill = 'none'; stroke = ' stroke="#111" stroke-width="0.1"'; } else return; }
      else if (sw) stroke = ' stroke="' + shade(it.c, 0.62) + '" stroke-width="' + sw.toFixed(4) + '" stroke-linejoin="round"';
      out += '<polygon points="' + it.pts.map(function (a) { return a[0].toFixed(3) + ',' + a[1].toFixed(3); }).join(' ') + '" fill="' + fill + '"' + stroke + '/>';
    });
    return out;
  };

  /* ---------- maillage 3D ---------- */
  function rgb(hex) { var n = parseInt(hex.slice(1), 16); return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; }
  S.mesh = function (solids) {
    var n = 0, buf, o = 0;
    solids.forEach(function (s) { s.f.forEach(function (f) { n += (f.length - 2) * 3; }); });
    buf = new Float32Array(n * 9);
    solids.forEach(function (s) {
      var c = rgb(s.c), ctr = [0, 0, 0], i;
      for (i = 0; i < s.v.length; i++) { ctr[0] += s.v[i][0]; ctr[1] += s.v[i][1]; ctr[2] += s.v[i][2]; }
      ctr = [ctr[0] / s.v.length, ctr[1] / s.v.length, ctr[2] / s.v.length];
      s.f.forEach(function (f, fi) {
        var a = s.v[f[0]], nrm = [0, 0, 0], j, p, q, fc = [0, 0, 0], flip, smooth, k, tri, vtx, vn, t, dd;
        for (j = 0; j < f.length; j++) {
          p = s.v[f[j]]; q = s.v[f[(j + 1) % f.length]];
          nrm[0] += (p[1] - q[1]) * (p[2] + q[2]); nrm[1] += (p[2] - q[2]) * (p[0] + q[0]); nrm[2] += (p[0] - q[0]) * (p[1] + q[1]);
          fc[0] += p[0]; fc[1] += p[1]; fc[2] += p[2];
        }
        nrm = norm(nrm);
        fc = [fc[0] / f.length - ctr[0], fc[1] / f.length - ctr[1], fc[2] / f.length - ctr[2]];
        flip = dot3(nrm, fc) < 0;
        if (flip) nrm = [-nrm[0], -nrm[1], -nrm[2]];
        smooth = s.sm && fi >= s.s0 && (s.s1 === undefined || fi < s.s1);
        for (k = 1; k < f.length - 1; k++) {
          tri = flip ? [f[0], f[k + 1], f[k]] : [f[0], f[k], f[k + 1]];
          for (j = 0; j < 3; j++) {
            vtx = s.v[tri[j]]; vn = nrm;
            if (smooth) {
              if (s.sm.k === 'sph') vn = norm(sub(vtx, s.sm.c));
              else { t = sub(vtx, s.sm.p); dd = dot3(t, s.sm.d); vn = norm([t[0] - s.sm.d[0] * dd, t[1] - s.sm.d[1] * dd, t[2] - s.sm.d[2] * dd]); }
            }
            buf[o++] = vtx[0]; buf[o++] = vtx[1]; buf[o++] = vtx[2];
            buf[o++] = vn[0]; buf[o++] = vn[1]; buf[o++] = vn[2];
            buf[o++] = c[0]; buf[o++] = c[1]; buf[o++] = c[2];
          }
        }
      });
    });
    return buf;
  };

  /* decale une liste de solides (copie) */
  S.shift = function (solids, dx, dy, dz) {
    return solids.map(function (s) {
      var c = { v: s.v.map(function (v) { return [v[0] + dx, v[1] + dy, v[2] + dz]; }), f: s.f, c: s.c, k: s.k, occ: s.occ, s0: s.s0, s1: s.s1 };
      if (s.sm) c.sm = s.sm.k === 'sph' ? { k: 'sph', c: [s.sm.c[0] + dx, s.sm.c[1] + dy, s.sm.c[2] + dz] } : { k: 'cyl', p: [s.sm.p[0] + dx, s.sm.p[1] + dy, s.sm.p[2] + dz], d: s.sm.d };
      return c;
    });
  };

  /* piece de 25 cents a cote du composant, pour l'echelle */
  S.coin = function (cx, cy, z) {
    return [cylZ(cx, cy, 11.94, z, z + 1.58, C.coin, 'coin'), cylZ(cx, cy, 10.6, z + 1.58, z + 1.6, '#b4b7bd', 'coin')];
  };
})();
