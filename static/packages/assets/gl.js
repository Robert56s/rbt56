/* Packages de composants - vue 3D.
   Petit moteur WebGL sans dependance : projection orthographique (l'echelle est donc exacte),
   eclairage simple, rotation a la souris ou au doigt. */
(function () {
  'use strict';
  var P = window.PKG = window.PKG || {};

  var VS = 'attribute vec3 aP;attribute vec3 aN;attribute vec3 aC;uniform mat4 uM;uniform mat3 uR;varying vec3 vC;varying vec3 vN;' +
    'void main(){vC=aC;vN=uR*aN;gl_Position=uM*vec4(aP,1.0);}';
  var FS = 'precision mediump float;varying vec3 vC;varying vec3 vN;' +
    'void main(){vec3 n=normalize(vN);' +
    'float d=max(dot(n,normalize(vec3(-0.38,0.52,0.76))),0.0);' +
    'float f=max(dot(n,normalize(vec3(0.65,-0.25,0.45))),0.0);' +
    'vec3 c=vC*(0.34+0.58*d+0.16*f);' +
    'float s=pow(max(dot(n,normalize(vec3(-0.24,0.42,0.87))),0.0),28.0);' +
    'c+=vec3(0.20)*s*(0.35+vC.r);' +
    'gl_FragColor=vec4(c,1.0);}';

  function compile(gl, type, src) {
    var s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    return s;
  }

  /* canvas : element canvas. onChange(state) est appele a chaque rendu. Renvoie null si WebGL manque. */
  P.Viewer = function (canvas, onChange) {
    var gl = null;
    try { gl = canvas.getContext('webgl', { antialias: true, alpha: true }) || canvas.getContext('experimental-webgl'); } catch (e) { gl = null; }
    if (!gl) return null;

    var prog = gl.createProgram();
    gl.attachShader(prog, compile(gl, gl.VERTEX_SHADER, VS));
    gl.attachShader(prog, compile(gl, gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
    gl.useProgram(prog);
    var buf = gl.createBuffer(), aP = gl.getAttribLocation(prog, 'aP'), aN = gl.getAttribLocation(prog, 'aN'), aC = gl.getAttribLocation(prog, 'aC');
    var uM = gl.getUniformLocation(prog, 'uM'), uR = gl.getUniformLocation(prog, 'uR');
    var st = { yaw: -32, pitch: 34, zoom: 20, c: [0, 0, 0], r: 10, n: 0 }, pending = false, self = {};

    function draw() {
      pending = false;
      var dpr = window.devicePixelRatio || 1, w = canvas.clientWidth, h = canvas.clientHeight;
      if (!w || !h) return;
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST);
      if (!st.n) return;
      var t = -st.yaw * Math.PI / 180, a = -(90 - st.pitch) * Math.PI / 180;
      var c = Math.cos(t), s = Math.sin(t), ca = Math.cos(a), sa = Math.sin(a);
      /* R = Rx(a) * Rz(t) */
      var R = [c, -s, 0, ca * s, ca * c, -sa, sa * s, sa * c, ca];
      var sx = 2 * st.zoom / w, sy = 2 * st.zoom / h, sz = -1 / (st.r * 2.2);
      var cx = st.c[0], cy = st.c[1], cz = st.c[2];
      var tx = -(R[0] * cx + R[1] * cy + R[2] * cz), ty = -(R[3] * cx + R[4] * cy + R[5] * cz), tz = -(R[6] * cx + R[7] * cy + R[8] * cz);
      gl.uniformMatrix4fv(uM, false, new Float32Array([
        sx * R[0], sy * R[3], sz * R[6], 0,
        sx * R[1], sy * R[4], sz * R[7], 0,
        sx * R[2], sy * R[5], sz * R[8], 0,
        sx * tx, sy * ty, sz * tz, 1]));
      gl.uniformMatrix3fv(uR, false, new Float32Array([R[0], R[3], R[6], R[1], R[4], R[7], R[2], R[5], R[8]]));
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.enableVertexAttribArray(aP); gl.vertexAttribPointer(aP, 3, gl.FLOAT, false, 36, 0);
      gl.enableVertexAttribArray(aN); gl.vertexAttribPointer(aN, 3, gl.FLOAT, false, 36, 12);
      gl.enableVertexAttribArray(aC); gl.vertexAttribPointer(aC, 3, gl.FLOAT, false, 36, 24);
      gl.drawArrays(gl.TRIANGLES, 0, st.n);
      if (onChange) onChange(st);
    }
    function ask() { if (!pending) { pending = true; (window.requestAnimationFrame || setTimeout)(draw); } }

    /* mesh : Float32Array de S.mesh ; bb : { lo, hi } de la scene */
    self.set = function (mesh, bb) {
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, mesh, gl.STATIC_DRAW);
      st.n = mesh.length / 9;
      st.bb = bb;
      st.c = [(bb.lo[0] + bb.hi[0]) / 2, (bb.lo[1] + bb.hi[1]) / 2, (bb.lo[2] + bb.hi[2]) / 2];
      st.r = Math.max(0.5, Math.sqrt(Math.pow(bb.hi[0] - bb.lo[0], 2) + Math.pow(bb.hi[1] - bb.lo[1], 2) + Math.pow(bb.hi[2] - bb.lo[2], 2)) / 2);
      ask();
    };
    /* cadre la scene : projette les 8 coins de la boite avec l'angle courant */
    self.fit = function () {
      var w = canvas.clientWidth || 300, h = canvas.clientHeight || 300, b = st.bb, i, x, y, z, sx, sy, mx = 0.01, my = 0.01;
      var t = -st.yaw * Math.PI / 180, a = -(90 - st.pitch) * Math.PI / 180, c = Math.cos(t), s = Math.sin(t), ca = Math.cos(a), sa = Math.sin(a);
      if (!b) return;
      for (i = 0; i < 8; i++) {
        x = (i & 1 ? b.hi[0] : b.lo[0]) - st.c[0]; y = (i & 2 ? b.hi[1] : b.lo[1]) - st.c[1]; z = (i & 4 ? b.hi[2] : b.lo[2]) - st.c[2];
        sx = Math.abs(c * x - s * y); sy = Math.abs(ca * s * x + ca * c * y - sa * z);
        if (sx > mx) mx = sx; if (sy > my) my = sy;
      }
      st.zoom = 0.88 * Math.min(w / (2 * mx), h / (2 * my));
      ask();
    };
    self.zoom = function (z) { if (z !== undefined) { st.zoom = Math.max(0.5, Math.min(4000, z)); ask(); } return st.zoom; };
    self.angle = function (yaw, pitch) { st.yaw = yaw; st.pitch = pitch; ask(); };
    self.redraw = ask;
    self.draw = draw;
    self.state = st;

    /* souris et doigts */
    var ptrs = {}, lastDist = 0;
    function count() { return Object.keys(ptrs).length; }
    canvas.addEventListener('pointerdown', function (e) {
      ptrs[e.pointerId] = { x: e.clientX, y: e.clientY };
      try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* rien */ }
      lastDist = 0;
    });
    canvas.addEventListener('pointermove', function (e) {
      var p = ptrs[e.pointerId], ids, a, b, d;
      if (!p) return;
      if (count() === 1) {
        st.yaw -= (e.clientX - p.x) * 0.45;
        st.pitch = Math.max(2, Math.min(90, st.pitch + (e.clientY - p.y) * 0.45));
        ask();
      }
      p.x = e.clientX; p.y = e.clientY;
      if (count() === 2) {
        ids = Object.keys(ptrs); a = ptrs[ids[0]]; b = ptrs[ids[1]];
        d = Math.sqrt(Math.pow(a.x - b.x, 2) + Math.pow(a.y - b.y, 2));
        if (lastDist > 0 && d > 0) self.zoom(st.zoom * d / lastDist);
        lastDist = d;
      }
    });
    function up(e) { delete ptrs[e.pointerId]; lastDist = 0; }
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('wheel', function (e) {
      if (!e.ctrlKey && !e.shiftKey) return;
      e.preventDefault();
      self.zoom(st.zoom * (e.deltaY < 0 ? 1.12 : 1 / 1.12));
    }, { passive: false });
    canvas.addEventListener('dblclick', function () { st.yaw = -32; st.pitch = 34; self.fit(); });
    if (window.ResizeObserver) new ResizeObserver(ask).observe(canvas);
    return self;
  };
})();
