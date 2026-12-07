/* ELE2307 - démonstrations interactives du cours 11 (transistor bipolaire) et cartes de révision de la page du final (s'appuie sur la boîte à outils de widgets.js) */
(function () {
  'use strict';
  const W = window.ELE && window.ELE.wk;
  if (!W) { console.error('widgets.js doit être chargé avant widgets8.js'); return; }
  const { el, rangeInput, readout, header, setupCanvas, drawAxes, fr, sci, sup, cssVar } = W;
  const KB = 8.617333e-5, Q = 1.602177e-19, NI = 1.5e10;       // eV/K, C, cm⁻³ (silicium à 300 K)
  const VT = KB * 300;                                         // potentiel thermique kT/q à 300 K (V)
  const val = inp => parseFloat(inp.value);
  const colors = () => ({ e: cssVar('--accent'), h: cssVar('--bad'), d: cssVar('--accent-2'), w: cssVar('--warn'), t: cssVar('--text'), m: cssVar('--muted'), s: cssVar('--surface'), s2: cssVar('--surface-2') });
  const par = (...r) => 1 / r.reduce((a, x) => a + 1 / x, 0);
  function selIn(labelHtml, options, value) {
    const sel = el('select');
    options.forEach(([v, t]) => sel.appendChild(el('option', { value: v }, t)));
    if (value !== undefined) sel.value = value;
    return { lab: el('label', {}, [el('span', { html: labelHtml }), sel]), input: sel };
  }
  function polyline(ctx, pts, color, width = 2.2, dash = null) {
    ctx.strokeStyle = color; ctx.lineWidth = width; ctx.setLineDash(dash || []); ctx.beginPath();
    pts.forEach((p, i) => { if (i === 0) ctx.moveTo(p[0], p[1]); else ctx.lineTo(p[0], p[1]); });
    ctx.stroke(); ctx.setLineDash([]);
  }
  /** Notation scientifique systématique : 1,45 × 10⁴ */
  const sc = (x, d = 2) => { if (!isFinite(x) || x === 0) return String(x); let e = Math.floor(Math.log10(Math.abs(x))), m = Number((x / Math.pow(10, e)).toFixed(d)); if (Math.abs(m) >= 10) { m /= 10; e += 1; } return fr(m, d) + ' × 10' + sup(e); };
  /** Plus petite valeur ronde (1 ; 2 ; 2,5 ; 5 × 10^k) supérieure ou égale à x. */
  function nice(x) { const e = Math.pow(10, Math.floor(Math.log10(x))), m = x / e; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * e; }
  /** Valeur avec préfixe d'unité : 1,06 mA ; 10,6 µA ; 81,6 kΩ */
  function eng(x, unit, d = 3) {
    if (!isFinite(x)) return '-';
    if (x === 0) return '0 ' + unit;
    const pre = [[1e9, 'G'], [1e6, 'M'], [1e3, 'k'], [1, ''], [1e-3, 'm'], [1e-6, 'µ'], [1e-9, 'n'], [1e-12, 'p'], [1e-15, 'f']];
    const a = Math.abs(x); let k = pre.findIndex(p => a >= p[0]); if (k < 0) k = pre.length - 1;
    const m = x / pre[k][0], dig = Math.max(0, d - 1 - Math.floor(Math.log10(Math.abs(m))));
    return fr(m, dig) + ' ' + pre[k][1] + unit;
  }

  /* ===================== Animation : les électrons traversent la base ===================== */
  function widgetBjtFlow(c) {
    header(c, 'Les électrons traversent la base (animation)',
      'L’émetteur maintient une concentration fixe d’électrons à l’entrée de la base (réglée par V<sub>BE</sub>). Chaque électron diffuse au hasard : il est collecté s’il atteint le bord droit, il disparaît s’il se recombine avant (éclair jaune). Le rapport des deux compteurs est le gain β. Le gain est gardé petit exprès, pour que les recombinaisons soient visibles.');
    const inj = rangeInput('Injection (V<sub>BE</sub>)', 12, 3, 28, 1, v => fr(v, 0) + ' électrons');
    const wB = rangeInput('Longueur de la base w', 120, 50, 220, 5, v => fr(v / 100, 2) + ' µm');
    const tau = rangeInput('Durée de vie τ<sub>N</sub>', 3000, 400, 12000, 100, v => fr(v / 60, 0) + ' s');
    const btnPause = el('button', { class: 'btn secondary', type: 'button' }, 'Pause');
    const btnReset = el('button', { class: 'btn secondary', type: 'button' }, 'Compteurs à zéro');
    const canvas = el('canvas', { class: 'plot' });
    const out = el('div');
    c.append(el('div', { class: 'controls' }, [inj.lab, wB.lab, tau.lab, el('label', {}, [el('span', {}, 'Animation'), el('span', {}, [btnPause, ' ', btnReset])])]), canvas, out);
    const SIG = 7, DIFF = SIG * SIG / 2, SLAB = 10, H = 262, Y0 = 34, Y1 = 150, NB = 12;      // pas de diffusion (px), D (px²/image)
    let running = true, visible = true, raf = null, frame = 0, nC = 0, nB = 0, g = null;
    let parts = [], flashes = [], deco = null;
    const bins = new Array(NB).fill(0);
    const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) { running = false; btnPause.textContent = 'Reprendre'; }
    const gaussStep = () => (Math.random() + Math.random() + Math.random() - 1.5) * 2 * SIG;
    function geometry(w) {
      const s = Math.min(1, w / 640), wpx = val(wB.input) * s, xb0 = Math.round(0.30 * w), xb1 = xb0 + wpx;
      return { w, s, wpx, xb0, xb1, x0: 10, x1: w - 10 };
    }
    function makeDeco() {
      deco = { em: [], ho: [] };
      for (let i = 0; i < 46; i++) deco.em.push({ u: Math.random(), v: Math.random(), p: Math.random() * 6.28 });
      for (let i = 0; i < 12; i++) deco.ho.push({ u: Math.random(), v: Math.random(), p: Math.random() * 6.28 });
    }
    function step() {
      frame++;
      const n0 = val(inj.input), pRec = 1 / val(tau.input), w = g.wpx;
      let inSlab = 0;
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i];
        if (p.fall) { p.x += 7; if (p.x > g.x1 - g.xb0) parts.splice(i, 1); continue; }
        p.x += gaussStep(); p.y += (Math.random() - 0.5) * 0.08;
        if (p.y < 0.04) p.y = 0.04; if (p.y > 0.96) p.y = 0.96;
        if (p.x < 0) { parts.splice(i, 1); continue; }                        // retour dans l'émetteur
        if (p.x >= w) { p.fall = true; nC++; continue; }                      // collecté : courant de collecteur
        if (Math.random() < pRec) { flashes.push({ x: p.x, y: p.y, a: 1 }); parts.splice(i, 1); nB++; continue; }   // recombiné : courant de base
        if (p.x < SLAB) inSlab++;
        const k = Math.min(NB - 1, Math.floor(p.x / w * NB)); bins[k] += 1;
      }
      for (let k = 0; k < 3 && inSlab < n0; k++, inSlab++) parts.push({ x: Math.random() * SLAB, y: Math.random() * 0.92 + 0.04, fall: false });
      for (let k = 0; k < NB; k++) bins[k] *= 0.997;                          // moyenne glissante du profil
      for (let i = flashes.length - 1; i >= 0; i--) { flashes[i].a -= 0.04; if (flashes[i].a <= 0) flashes.splice(i, 1); }
    }
    function draw() {
      const { ctx, w } = setupCanvas(canvas, H), C = colors();
      const old = g; g = geometry(w);
      if (old && Math.abs(old.wpx - g.wpx) > 0.5) { parts = parts.filter(p => p.fall || p.x < g.wpx); bins.fill(0); }
      const yy = v => Y0 + v * (Y1 - Y0);
      // régions
      ctx.globalAlpha = 0.13; ctx.fillStyle = C.e; ctx.fillRect(g.x0, Y0, g.xb0 - g.x0, Y1 - Y0); ctx.fillRect(g.xb1, Y0, g.x1 - g.xb1, Y1 - Y0);
      ctx.fillStyle = C.h; ctx.fillRect(g.xb0, Y0, g.wpx, Y1 - Y0); ctx.globalAlpha = 1;
      ctx.strokeStyle = C.m; ctx.lineWidth = 1; ctx.strokeRect(g.x0, Y0, g.x1 - g.x0, Y1 - Y0);
      ctx.beginPath(); ctx.moveTo(g.xb0, Y0); ctx.lineTo(g.xb0, Y1); ctx.moveTo(g.xb1, Y0); ctx.lineTo(g.xb1, Y1); ctx.stroke();
      ctx.font = 'bold 13px sans-serif'; ctx.fillStyle = C.t; ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'center';
      ctx.fillText('émetteur N⁺', (g.x0 + g.xb0) / 2, 22); ctx.fillText('base P', (g.xb0 + g.xb1) / 2, 22); ctx.fillText('collecteur N', (g.xb1 + g.x1) / 2, 22);
      // porteurs de décor : électrons de l'émetteur, trous de la base
      const tt = frame * 0.05;
      deco.em.forEach(d => { ctx.fillStyle = C.e; ctx.beginPath(); ctx.arc(g.x0 + 6 + d.u * (g.xb0 - g.x0 - 12) + 2.5 * Math.sin(tt + d.p), yy(0.05 + 0.9 * d.v) + 2.5 * Math.cos(1.3 * tt + d.p), 3.2, 0, 6.2832); ctx.fill(); });
      deco.ho.forEach(d => { ctx.fillStyle = C.s; ctx.strokeStyle = C.h; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(g.xb0 + 6 + d.u * Math.max(4, g.wpx - 12) + 2 * Math.sin(0.7 * tt + d.p), yy(0.06 + 0.88 * d.v) + 2 * Math.cos(tt + d.p), 3.2, 0, 6.2832); ctx.fill(); ctx.stroke(); });
      // électrons en transit
      ctx.fillStyle = C.e;
      parts.forEach(p => { ctx.beginPath(); ctx.arc(g.xb0 + p.x, yy(p.y), 3.4, 0, 6.2832); ctx.fill(); });
      flashes.forEach(f => { ctx.globalAlpha = Math.max(0, f.a); ctx.strokeStyle = C.w; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(g.xb0 + f.x, yy(f.y), 4 + 9 * (1 - f.a), 0, 6.2832); ctx.stroke(); });
      ctx.globalAlpha = 1;
      // profil de concentration mesuré et droite théorique
      const py0 = Y1 + 22, py1 = H - 22, top = Math.max(1e-9, Math.max.apply(null, bins));
      ctx.strokeStyle = C.m; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(g.xb0, py0 - 4); ctx.lineTo(g.xb0, py1); ctx.lineTo(g.xb1 + 10, py1); ctx.stroke();
      ctx.globalAlpha = 0.3; ctx.fillStyle = C.e;
      for (let k = 0; k < NB; k++) { const hh = (py1 - py0) * bins[k] / top; ctx.fillRect(g.xb0 + k * g.wpx / NB, py1 - hh, g.wpx / NB - 1, hh); }
      ctx.globalAlpha = 1;
      polyline(ctx, [[g.xb0, py1 - (py1 - py0) / (1 - 0.5 / NB)], [g.xb1, py1]], C.w, 1.8, [6, 4]);      // n(x) = n(0)(1 − x/w), calée sur la première barre
      ctx.font = '12px sans-serif'; ctx.fillStyle = C.m; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      if (w - g.xb1 > 190) { ctx.fillText('barres : profil n(x) mesuré', g.xb1 + 22, py0 + 12); ctx.fillText('tirets : droite théorique', g.xb1 + 22, py0 + 30); }
      ctx.textAlign = 'center'; ctx.textBaseline = 'top'; ctx.fillText('0', g.xb0, py1 + 4); ctx.fillText('w', g.xb1, py1 + 4);
    }
    function readouts() {
      const tT = g.wpx * g.wpx / (2 * DIFF), tN = val(tau.input), beta = tN / tT;
      out.innerHTML = '';
      out.appendChild(readout([
        ['Électrons collectés (courant I<sub>C</sub>)', String(nC)], ['Électrons recombinés (courant I<sub>B</sub>)', String(nB)],
        ['Gain mesuré : collectés / recombinés', nB > 0 ? fr(nC / nB, 1) : '-'], ['Gain théorique β = τ<sub>N</sub>/τ<sub>T</sub>', fr(beta, 1)],
        ['Temps de transit τ<sub>T</sub> = w²/2D', fr(tT / 60, 1) + ' s'], ['Durée de vie τ<sub>N</sub>', fr(tN / 60, 0) + ' s']
      ]));
      out.appendChild(el('p', { class: 'w-note', html: 'À essayer : raccourcir la base (le temps de transit varie comme w², le gain grimpe) ; augmenter l’injection (les deux compteurs accélèrent ensemble, le gain ne change pas : I<sub>C</sub> et I<sub>B</sub> sont tous deux proportionnels à e<sup>qV<sub>BE</sub>/kT</sup>) ; allonger la durée de vie (moins de recombinaisons, gain plus grand). Le gain mesuré fluctue tant que les compteurs sont petits. Dans un vrai transistor, β vaut plutôt 100 à 300.' }));
    }
    let last = 0, acc = 0, shown = 0;
    function loop(now) {
      raf = null; if (!running || !visible) return;
      acc += Math.min(100, last ? now - last : 16.7); last = now;
      while (acc >= 16.6) { step(); acc -= 16.6; }
      draw(); if (frame - shown >= 30) { shown = frame; readouts(); }
      raf = requestAnimationFrame(loop);
    }
    function kick() { if (running && visible && raf === null) { last = 0; raf = requestAnimationFrame(loop); } }
    function zero() { nC = 0; nB = 0; readouts(); }
    btnPause.addEventListener('click', () => { running = !running; btnPause.textContent = running ? 'Pause' : 'Reprendre'; kick(); });
    btnReset.addEventListener('click', zero);
    [inj.input, wB.input, tau.input].forEach(i => i.addEventListener('input', () => { draw(); zero(); kick(); }));
    if ('IntersectionObserver' in window) new IntersectionObserver(es => { visible = es[0].isIntersecting; kick(); }, { threshold: 0.05 }).observe(canvas);
    makeDeco(); g = geometry(canvas.clientWidth || 600); draw(); readouts(); kick();
    c.bjtFlowState = () => ({ frame, running, visible, nC, nB, n: parts.length, wpx: g.wpx, beta: val(tau.input) / (g.wpx * g.wpx / (2 * DIFF)) });   // pour les tests
    c.bjtFlowAdvance = n => { for (let i = 0; i < n; i++) step(); draw(); readouts(); return c.bjtFlowState(); };
    window.addEventListener('resize', draw); document.addEventListener('themechange', draw);
  }

  /* ===================== Courants et gain à partir de la physique ===================== */
  function widgetBjtCurrents(c) {
    header(c, 'Courants du transistor à partir de la base',
      'Transistor NPN au silicium à 300 K, section A = 10⁻⁵ cm². Les formules (11.2) à (11.5) des notes donnent I<sub>C</sub>, I<sub>B</sub> et β à partir de la longueur de la base, de la durée de vie et de V<sub>BE</sub>.');
    const AREA = 1e-5;
    const vbe = rangeInput('Tension V<sub>BE</sub> (V)', 0.65, 0.5, 0.8, 0.005, v => fr(v, 3));
    const wb = rangeInput('Longueur de la base w (µm)', 1, 0.2, 3, 0.05, v => fr(v, 2));
    const lt = rangeInput('Durée de vie τ<sub>N</sub>', Math.log10(1e-7), -8.3, -5.7, 0.05, v => eng(Math.pow(10, v), 's', 2));
    const ln = rangeInput('Dopage N<sub>B</sub> (cm⁻³)', 16, 15, 18, 0.1, v => sc(Math.pow(10, v), 1));
    const db = rangeInput('Diffusion D<sub>b</sub> (cm²/s)', 10, 5, 35, 1, v => fr(v, 0));
    const canvas = el('canvas', { class: 'plot' });
    const out = el('div');
    c.append(el('div', { class: 'controls' }, [vbe.lab, wb.lab, lt.lab, ln.lab, db.lab]), canvas, out);
    function update() {
      const V = val(vbe.input), w = val(wb.input) * 1e-4, tN = Math.pow(10, val(lt.input)), NBs = Math.pow(10, val(ln.input)), D = val(db.input), C = colors();
      const nbe = NI * NI / NBs, n0 = nbe * Math.exp(V / VT), IS = Q * AREA * D * nbe / w, IC = IS * Math.exp(V / VT), IB = Q * AREA * w * n0 / (2 * tN), tT = w * w / (2 * D), beta = tN / tT;
      const { ctx, w: cw, h } = setupCanvas(canvas, 250);
      const box = { x0: 92, y0: 16, x1: cw - 16, y1: h - 42 };
      const ymax = nice(n0 * 1.05);
      const { sx, sy } = drawAxes(ctx, box, [0, 3], [0, ymax], { nx: 6, ny: 4, xfmt: v => fr(v, 1), yfmt: v => (v === 0 ? '0' : sc(v, 1)), xlabel: 'position dans la base x (µm)', ylabel: 'n_b(x) (cm⁻³)' });
      ctx.globalAlpha = 0.25; ctx.fillStyle = C.e; ctx.beginPath(); ctx.moveTo(sx(0), sy(0)); ctx.lineTo(sx(0), sy(n0)); ctx.lineTo(sx(w * 1e4), sy(0)); ctx.closePath(); ctx.fill(); ctx.globalAlpha = 1;
      polyline(ctx, [[sx(0), sy(n0)], [sx(w * 1e4), sy(0)]], C.e, 2.6);
      polyline(ctx, [[sx(w * 1e4), box.y0], [sx(w * 1e4), box.y1]], C.m, 1, [4, 4]);
      ctx.font = '12px sans-serif'; ctx.fillStyle = C.t; ctx.textAlign = 'left'; ctx.textBaseline = 'bottom';
      ctx.fillText('n_b(0) = ' + sc(n0, 2) + ' cm⁻³', sx(0) + 8, Math.max(sy(n0) - 2, box.y0 + 14));
      ctx.fillStyle = C.m; ctx.textBaseline = 'top'; ctx.fillText('w : bord du collecteur', Math.min(sx(w * 1e4) + 6, cw - 150), box.y0 + 2);
      out.innerHTML = '';
      out.appendChild(readout([
        ['Courant de saturation I<sub>S</sub>', eng(IS, 'A')], ['Courant de collecteur I<sub>C</sub>', eng(IC, 'A')], ['Courant de base I<sub>B</sub>', eng(IB, 'A')],
        ['Gain β = I<sub>C</sub>/I<sub>B</sub> = τ<sub>N</sub>/τ<sub>T</sub>', fr(beta, beta < 100 ? 1 : 0)], ['Temps de transit τ<sub>T</sub> = w²/2D<sub>b</sub>', eng(tT, 's', 2)],
        ['Électrons minoritaires à l’équilibre n<sub>be</sub>', sc(nbe, 2) + ' cm⁻³'], ['Transconductance g<sub>m</sub> = I<sub>C</sub>/V<sub>T</sub>', eng(IC / VT, 'S')], ['Résistance r<sub>π</sub> = β V<sub>T</sub>/I<sub>C</sub>', eng(beta * VT / IC, 'Ω')]
      ]));
      const warn = n0 > NBs / 10 ? ' <strong>Attention :</strong> n<sub>b</sub>(0) n’est plus petit devant N<sub>B</sub> ; le modèle de faible injection des notes cesse d’être valable.' : '';
      out.appendChild(el('p', { class: 'w-note', html: 'La pente du triangle donne I<sub>C</sub> (diffusion), son aire donne I<sub>B</sub> (recombinaison). +59,5 mV sur V<sub>BE</sub> multiplient les deux courants par 10 sans toucher à β ; seuls w, D<sub>b</sub> et τ<sub>N</sub> changent le gain. Avec ce modèle, β dépasse vite 1000 : dans un vrai transistor il est aussi limité par les trous réinjectés dans l’émetteur, que les notes négligent.' + warn }));
    }
    [vbe.input, wb.input, lt.input, ln.input, db.input].forEach(i => i.addEventListener('input', update));
    update(); window.addEventListener('resize', update); document.addEventListener('themechange', update);
  }

  /* ===================== Droite de charge et régions d'opération ===================== */
  function widgetBjtLoadLine(c) {
    header(c, 'Point d’opération : droite de charge et régions',
      'Montage de l’exercice 1 des notes : une source V<sub>1</sub> et une résistance R<sub>B</sub> fixent I<sub>B</sub>, une source V<sub>2</sub> et une résistance R<sub>C</sub> donnent la droite de charge. Le point d’opération est à l’intersection de la droite de charge et de la caractéristique du I<sub>B</sub> choisi.');
    const pre = selIn('Transistor', [['ex1', 'Exercice 1 : β = 50, V_BE = 1 V, V_CE(sat) = 1 V'], ['si', 'Silicium courant : β = 150, V_BE = 0,7 V, V_CE(sat) = 0,2 V']], 'ex1');
    const v1 = rangeInput('Source de base V<sub>1</sub> (V)', 11, 0, 30, 0.5, v => fr(v, 1));
    const lrb = rangeInput('Résistance de base R<sub>B</sub>', 5, 4, 6.3, 0.02, v => eng(Math.pow(10, v), 'Ω'));
    const v2 = rangeInput('Source de collecteur V<sub>2</sub> (V)', 11, 2, 20, 0.5, v => fr(v, 1));
    const rc = rangeInput('Résistance de collecteur R<sub>C</sub> (kΩ)', 1, 0.2, 5, 0.1, v => fr(v, 1));
    const canvas = el('canvas', { class: 'plot' });
    const out = el('div');
    c.append(el('div', { class: 'controls' }, [pre.lab, v1.lab, lrb.lab, v2.lab, rc.lab]), canvas, out);
    function update() {
      const T = pre.input.value === 'ex1' ? { beta: 50, vbe: 1, vsat: 1 } : { beta: 150, vbe: 0.7, vsat: 0.2 };
      const V1 = val(v1.input), RB = Math.pow(10, val(lrb.input)), V2 = val(v2.input), RC = val(rc.input) * 1e3, C = colors();
      const IB = Math.max(0, (V1 - T.vbe) / RB), ICsat = Math.max(0, (V2 - T.vsat) / RC), ICact = T.beta * IB;
      let region, IC, VCE;
      if (IB <= 0) { region = 'coupure'; IC = 0; VCE = V2; }
      else if (ICact >= ICsat) { region = 'saturation'; IC = ICsat; VCE = Math.min(T.vsat, V2); }
      else { region = 'active'; IC = ICact; VCE = V2 - RC * IC; }
      const { ctx, w, h } = setupCanvas(canvas, 300);
      const box = { x0: 56, y0: 14, x1: w - 16, y1: h - 42 };
      const imax = 5 * nice(Math.max(1e-3, 1.2 * Math.max(V2 / RC, IC)) * 1e3 / 5);     // mA, cinq graduations rondes
      const { sx, sy } = drawAxes(ctx, box, [0, 20], [0, imax], { nx: 10, ny: 5, xfmt: v => fr(v, 0), yfmt: v => fr(v, imax < 5 ? 2 : 1), xlabel: 'tension collecteur-émetteur V_CE (V)', ylabel: 'courant de collecteur I_C (mA)' });
      ctx.globalAlpha = 0.18; ctx.fillStyle = C.w; ctx.fillRect(sx(0), box.y0, sx(T.vsat) - sx(0), box.y1 - box.y0); ctx.globalAlpha = 1;
      // famille de caractéristiques : 0,5 ; 1 ; 1,5 ; 2 fois le I_B actuel (ou des valeurs repères en coupure)
      const ibRef = IB > 0 ? IB : ICsat / T.beta / 2 || 1e-5;
      [0.5, 1, 1.5, 2].forEach(k => {
        const i = T.beta * ibRef * k * 1e3; if (i > imax) return;
        polyline(ctx, [[sx(0), sy(0)], [sx(T.vsat), sy(i)], [sx(20), sy(i)]], C.e, k === 1 && IB > 0 ? 2.6 : 1.3, k === 1 && IB > 0 ? null : [5, 4]);
        ctx.font = '11px sans-serif'; ctx.fillStyle = C.e; ctx.textAlign = 'right'; ctx.textBaseline = 'bottom'; ctx.fillText('I_B = ' + eng(ibRef * k, 'A', 2), sx(20) - 4, sy(i) - 2);
      });
      polyline(ctx, [[sx(0), sy(V2 / RC * 1e3)], [sx(V2), sy(0)]], C.h, 2.2);
      ctx.fillStyle = C.d; ctx.beginPath(); ctx.arc(sx(VCE), sy(IC * 1e3), 6, 0, 6.2832); ctx.fill();
      ctx.font = '12px sans-serif'; ctx.fillStyle = C.w; ctx.textAlign = 'left'; ctx.textBaseline = 'top'; ctx.fillText('saturation', sx(0) + 3, box.y0 + 2);
      out.innerHTML = '';
      out.appendChild(readout([
        ['Courant de base I<sub>B</sub> = (V<sub>1</sub> − V<sub>BE</sub>)/R<sub>B</sub>', eng(IB, 'A')], ['β I<sub>B</sub> (ce que le transistor laisserait passer)', eng(ICact, 'A')],
        ['Courant maximal du circuit (V<sub>2</sub> − V<sub>CE(sat)</sub>)/R<sub>C</sub>', eng(ICsat, 'A')], ['Région d’opération', region],
        ['Courant de collecteur I<sub>C</sub>', eng(IC, 'A')], ['Tension V<sub>CE</sub>', fr(VCE, 2) + ' V'],
        ['Plus petit I<sub>B</sub> qui sature', eng(ICsat / T.beta, 'A')], ['V<sub>1</sub> à la limite de la saturation', fr(T.vbe + RB * ICsat / T.beta, 1) + ' V']
      ]));
      out.appendChild(el('p', { class: 'w-note', html: 'Droite de charge (rouge) : I<sub>C</sub> = (V<sub>2</sub> − V<sub>CE</sub>)/R<sub>C</sub>. En région active, I<sub>C</sub> = β I<sub>B</sub> et V<sub>CE</sub> s’ajuste. Si β I<sub>B</sub> dépasse le courant maximal du circuit, le transistor sature : V<sub>CE</sub> reste à V<sub>CE(sat)</sub> et augmenter I<sub>B</sub> ne change plus rien. Les valeurs de départ sont celles de l’exercice 1 : point d’opération à 6 V et 5 mA, saturation à partir de V<sub>1</sub> = 21 V.' }));
    }
    [pre.input, v1.input, lrb.input, v2.input, rc.input].forEach(i => i.addEventListener('input', update));
    update(); window.addEventListener('resize', update); document.addEventListener('themechange', update);
  }

  /* ===================== Amplificateur à émetteur commun ===================== */
  function widgetCeAmplifier(c) {
    header(c, 'Amplificateur à émetteur commun des notes',
      'Montage de la figure 12 : V<sub>CC</sub> = 15 V, R<sub>B1</sub> = 2 kΩ, R<sub>B2</sub> = 1 kΩ, C<sub>i</sub> = C<sub>o</sub> = 0,1 µF, c<sub>π</sub> = 200 pF, V<sub>A</sub> = 80 V, V<sub>T</sub> = 25 mV. Les valeurs de départ redonnent les chiffres des notes ; changez R<sub>E</sub> pour voir le gain.');
    const VCC = 15, RB1 = 2e3, RB2 = 1e3, VA = 80, VTn = 0.025, CI = 1e-7, CO = 1e-7, CPI = 200e-12, RSIG = 50;
    const re = rangeInput('Résistance d’émetteur R<sub>E</sub> (kΩ)', 4, 0.2, 6, 0.1, v => fr(v, 1));
    const rc = rangeInput('Résistance de collecteur R<sub>C</sub> (kΩ)', 4, 1, 8, 0.1, v => fr(v, 1));
    const rl = rangeInput('Charge R<sub>L</sub> (kΩ)', 5, 1, 50, 0.5, v => fr(v, 1));
    const bt = rangeInput('Gain en courant β = h<sub>fe</sub>', 100, 50, 300, 10, v => fr(v, 0));
    const byp = selIn('Condensateur de découplage sur R<sub>E</sub>', [['0', 'non (montage des notes)'], ['1', 'oui : R_E court-circuitée en petit signal']], '0');
    const canvas = el('canvas', { class: 'plot' });
    const out = el('div');
    c.append(el('div', { class: 'controls' }, [re.lab, rc.lab, rl.lab, bt.lab, byp.lab]), canvas, out);
    function update() {
      const RE = val(re.input) * 1e3, RC = val(rc.input) * 1e3, RL = val(rl.input) * 1e3, beta = val(bt.input), bypass = byp.input.value === '1', C = colors();
      const RTh = par(RB1, RB2), VTh = VCC * RB2 / (RB1 + RB2);
      const IB = (VTh - 0.7) / (RTh + (beta + 1) * RE), IC = beta * IB, IE = IC + IB, VCE = VCC - IC * RC - IE * RE;
      const sat = VCE < 0.3;
      const hie = VTn / IB, ro = (VA + Math.max(VCE, 0)) / IC, REac = bypass ? 0 : RE;
      const RinTR = hie + (beta + 1) * REac, Rin = par(RinTR, RTh);
      const RoutTR = REac > 0 ? ro * (beta * REac / (REac + hie) + 1) + REac * hie / (REac + hie) : ro, Rout = par(RoutTR, RC);
      const Av = -beta * par(RC, RL) / RinTR;
      const f1 = 1 / (2 * Math.PI * Rin * CI), f2 = 1 / (2 * Math.PI * (Rout + RL) * CO), fh = 1 / (2 * Math.PI * par(RSIG, RinTR, RTh) * CPI);
      const { ctx, w, h } = setupCanvas(canvas, 280);
      const box = { x0: 56, y0: 14, x1: w - 16, y1: h - 42 };
      const { sx, sy } = drawAxes(ctx, box, [1, 9], [-40, 50], { nx: 8, ny: 9, xfmt: v => ['10', '100', '1 k', '10 k', '100 k', '1 M', '10 M', '100 M', '1 G'][Math.round(v) - 1], yfmt: v => fr(v, 0), xlabel: 'fréquence (Hz)', ylabel: 'gain en tension (dB)' });
      if (!sat) {
        const pts = [];
        for (let i = 0; i <= 320; i++) {
          const lf = 1 + 8 * i / 320, f = Math.pow(10, lf);
          const gdb = 20 * Math.log10(Math.abs(Av)) - 10 * Math.log10(1 + (f1 / f) ** 2) - 10 * Math.log10(1 + (f2 / f) ** 2) - 10 * Math.log10(1 + (f / fh) ** 2);
          if (gdb >= -40) pts.push([sx(lf), sy(gdb)]);
        }
        polyline(ctx, pts, C.e, 2.6);
        [[Math.max(f1, f2), 'coupure basse'], [fh, 'coupure haute']].forEach(([f, name]) => {
          const x = sx(Math.log10(f)); if (x < box.x0 || x > box.x1) return;
          polyline(ctx, [[x, box.y0], [x, box.y1]], C.w, 1.2, [5, 4]);
          ctx.font = '11px sans-serif'; ctx.fillStyle = C.w; ctx.textAlign = 'center'; ctx.textBaseline = 'top'; ctx.fillText(name, Math.max(box.x0 + 40, Math.min(box.x1 - 40, x)), box.y0 + 2);
        });
        polyline(ctx, [[box.x0, sy(0)], [box.x1, sy(0)]], C.m, 1, [2, 4]);
      }
      out.innerHTML = '';
      out.appendChild(readout([
        ['Courant de base I<sub>B</sub>', eng(IB, 'A')], ['Courant de collecteur I<sub>C</sub>', eng(IC, 'A')], ['Tension V<sub>CE</sub>', fr(VCE, 2) + ' V' + (sat ? ' : saturé' : ' : région active')],
        ['h<sub>ie</sub> = V<sub>T</sub>/I<sub>B</sub>', eng(hie, 'Ω')], ['1/h<sub>oe</sub> = (V<sub>A</sub> + V<sub>CE</sub>)/I<sub>C</sub>', sat ? '-' : eng(ro, 'Ω')],
        ['Résistance d’entrée R<sub>in</sub>', eng(Rin, 'Ω')], ['Résistance de sortie R<sub>out</sub>', sat ? '-' : eng(Rout, 'Ω')],
        ['Gain en tension A<sub>v</sub>', sat ? '-' : (fr(Av, Math.abs(Av) < 10 ? 3 : 1) + ' V/V (' + fr(20 * Math.log10(Math.abs(Av)), 1) + ' dB)').replace(/-/g, '−')],
        ['Coupures basses f<sub>CBi</sub> ; f<sub>CBo</sub>', eng(f1, 'Hz') + ' ; ' + eng(f2, 'Hz')], ['Coupure haute f<sub>CH</sub>', eng(fh, 'Hz')]
      ]));
      out.appendChild(el('p', { class: 'w-note', html: (sat ? '<strong>Le transistor est saturé</strong> (V<sub>CE</sub> sous 0,3 V) : le modèle petit signal ne s’applique plus. Augmenter R<sub>E</sub> ou diminuer R<sub>C</sub>. ' : '') + 'Sans découplage, A<sub>v</sub> ≈ −(R<sub>C</sub> ∥ R<sub>L</sub>)/R<sub>E</sub> : le gain ne dépend presque pas du transistor, mais il est faible (−0,547 avec les valeurs des notes). Diminuer R<sub>E</sub> augmente le gain et déplace le point d’opération. Avec un condensateur de découplage idéal, R<sub>E</sub> reste dans la polarisation mais disparaît du petit signal : A<sub>v</sub> = −h<sub>fe</sub>(R<sub>C</sub> ∥ R<sub>L</sub>)/h<sub>ie</sub>, de l’ordre de −94, et la coupure haute descend parce que c<sub>π</sub> voit une résistance plus grande.' }));
    }
    [re.input, rc.input, rl.input, bt.input, byp.input].forEach(i => i.addEventListener('input', update));
    update(); window.addEventListener('resize', update); document.addEventListener('themechange', update);
  }

  /* ===================== Cartes de révision (page du final) ===================== */
  function widgetFlashcards(c) {
    const src = document.querySelector(c.dataset.source || '#banque');
    const cards = src ? Array.from(src.querySelectorAll('details.qa')) : [];
    header(c, 'Mode rafale : cartes de révision',
      'Les questions de la banque ci-dessous, une à la fois et dans le désordre. Répondre à voix haute ou sur papier, puis vérifier. Les cartes marquées « à revoir » reviennent à la fin du paquet.');
    if (!cards.length) { c.appendChild(el('p', { class: 'w-note' }, 'Aucune question trouvée.')); return; }
    const store = (window.ELE && window.ELE.store) || { get: (k, f) => f, set: () => { } };
    const KEY = 'flash:' + (c.dataset.key || 'final');
    const themes = Array.from(new Set(cards.map(d => d.dataset.theme || 'Autres')));
    const sel = selIn('Thème', [['*', 'Toute la matière (' + cards.length + ' cartes)']].concat(themes.map(t => [t, t + ' (' + cards.filter(d => (d.dataset.theme || 'Autres') === t).length + ')'])), '*');
    const btnRestart = el('button', { class: 'btn secondary', type: 'button' }, 'Recommencer le paquet');
    const card = el('div', { class: 'box def' });
    const bar = el('div', { class: 'progress-bar' }, [el('span')]);
    const status = el('p', { class: 'small' });
    c.append(el('div', { class: 'controls' }, [sel.lab, el('label', {}, [el('span', {}, 'Paquet'), btnRestart])]), bar, status, card);
    let known = new Set(store.get(KEY, [])), queue = [], shown = false;
    const pool = () => cards.map((d, i) => i).filter(i => sel.input.value === '*' || (cards[i].dataset.theme || 'Autres') === sel.input.value);
    function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
    function build() { queue = shuffle(pool().filter(i => !known.has(i))); shown = false; render(); }
    function render() {
      const p = pool(), done = p.filter(i => known.has(i)).length;
      bar.firstChild.style.width = (p.length ? 100 * done / p.length : 0) + '%';
      status.textContent = done + ' carte(s) sue(s) sur ' + p.length + ' ; ' + queue.length + ' restante(s) dans le paquet.';
      card.innerHTML = '';
      if (!queue.length) {
        card.appendChild(el('span', { class: 'label' }, 'Paquet terminé'));
        card.appendChild(el('p', {}, 'Toutes les cartes de ce thème sont marquées comme sues. « Recommencer le paquet » remet tout à zéro pour un nouveau tour.'));
        return;
      }
      const d = cards[queue[0]];
      card.appendChild(el('span', { class: 'label' }, d.dataset.theme || 'Question'));
      card.appendChild(el('p', { html: '<strong>' + d.querySelector('summary').innerHTML + '</strong>' }));
      if (!shown) {
        card.appendChild(el('button', { class: 'btn', type: 'button', onclick: () => { shown = true; render(); } }, 'Voir la réponse'));
      } else {
        const body = d.querySelector('.body');
        card.appendChild(el('div', { html: body ? body.innerHTML : '' }));
        card.appendChild(el('p', {}, [
          el('button', { class: 'btn', type: 'button', onclick: () => { known.add(queue.shift()); store.set(KEY, Array.from(known)); shown = false; render(); } }, 'Je savais'), ' ',
          el('button', { class: 'btn secondary', type: 'button', onclick: () => { queue.push(queue.shift()); shown = false; render(); } }, 'À revoir')
        ]));
      }
    }
    sel.input.addEventListener('change', build);
    btnRestart.addEventListener('click', () => { pool().forEach(i => known.delete(i)); store.set(KEY, Array.from(known)); build(); });
    build();
    c.flashState = () => ({ cards: cards.length, queue: queue.length, known: known.size, shown });   // pour les tests
  }

  /* ===================== Enregistrement ===================== */
  Object.assign(window.ELE.widgets, {
    'bjt-flow': widgetBjtFlow, 'bjt-currents': widgetBjtCurrents, 'bjt-load-line': widgetBjtLoadLine, 'ce-amplifier': widgetCeAmplifier, flashcards: widgetFlashcards
  });
  if (window.ELE.initWidgets) window.ELE.initWidgets();
})();
