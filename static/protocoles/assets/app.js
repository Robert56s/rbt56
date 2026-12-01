/* Protocoles de communication - moteur commun
   Etapes repliables, questions, progression sauvegardee, quiz, liste a cocher.
   Chaque cours fournit un fichier course.js qui remplit PROTO.course. */
(function () {
  'use strict';
  var P = window.PROTO = window.PROTO || {};
  P.demos = P.demos || {};

  /* ---------- petits outils ---------- */
  P.h = function (tag, attrs, kids) {
    var el = document.createElement(tag);
    P.setAttrs(el, attrs);
    P.append(el, kids);
    return el;
  };
  P.s = function (tag, attrs, kids) {
    var el = document.createElementNS('http://www.w3.org/2000/svg', tag);
    P.setAttrs(el, attrs);
    P.append(el, kids);
    return el;
  };
  P.setAttrs = function (el, attrs) {
    if (!attrs) return;
    Object.keys(attrs).forEach(function (k) {
      var v = attrs[k];
      if (v === null || v === undefined || v === false) return;
      if (k === 'text') el.textContent = v;
      else if (k === 'html') el.innerHTML = v;
      else if (k.slice(0, 2) === 'on') el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? '' : v);
    });
  };
  P.append = function (el, kids) {
    if (kids === null || kids === undefined) return;
    if (!Array.isArray(kids)) kids = [kids];
    kids.forEach(function (k) {
      if (k === null || k === undefined || k === false) return;
      el.appendChild(typeof k === 'string' || typeof k === 'number' ? document.createTextNode(String(k)) : k);
    });
  };
  P.clear = function (el) { while (el.firstChild) el.removeChild(el.firstChild); };

  /* nombre en notation francaise : virgule decimale, espace pour les milliers */
  P.fmt = function (x, digits) {
    if (!isFinite(x)) return '?';
    if (digits === undefined) digits = 0;
    var s = Math.abs(x).toFixed(digits).split('.');
    s[0] = s[0].replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
    return (x < 0 ? '-' : '') + s[0] + (s[1] ? ',' + s[1] : '');
  };
  /* debit lisible : bit/s, kbit/s, Mbit/s, Gbit/s */
  P.rate = function (bps) {
    if (bps >= 1e9) return P.fmt(bps / 1e9, 2) + ' Gbit/s';
    if (bps >= 1e6) return P.fmt(bps / 1e6, bps >= 1e8 ? 0 : 1) + ' Mbit/s';
    if (bps >= 1e3) return P.fmt(bps / 1e3, bps >= 1e5 ? 0 : 1) + ' kbit/s';
    return P.fmt(bps, 0) + ' bit/s';
  };
  /* generateur pseudo-aleatoire reproductible */
  P.rng = function (seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  /* trace d'un signal numerique : bits = tableau de 0/1, un creneau par bit */
  P.wavePath = function (bits, x0, yHi, yLo, w) {
    var d = '', prev = null;
    bits.forEach(function (b, i) {
      var y = b ? yHi : yLo, x = x0 + i * w;
      if (prev === null) d += 'M' + x + ',' + y;
      else if (b !== prev) d += 'V' + y;
      d += 'H' + (x + w);
      prev = b;
    });
    return d;
  };
  P.slider = function (opts) {
    var input = P.h('input', { type: 'range', min: opts.min, max: opts.max, step: opts.step || 1 });
    input.value = opts.value;
    var out = P.h('span', { class: 'out' });
    var row = P.h('div', { class: 'row' }, [
      P.h('label', { text: opts.label }), P.h('div', { class: 'grow' }, input), out
    ]);
    function upd() { out.textContent = opts.format ? opts.format(+input.value) : input.value; opts.oninput(+input.value); }
    input.addEventListener('input', upd);
    row.input = input;
    row.refresh = upd;
    return row;
  };
  P.buttons = function (items, onpick, start) {
    var wrap = P.h('div', { class: 'legend' });
    var btns = items.map(function (it, i) {
      var b = P.h('button', { type: 'button', text: it.label !== undefined ? it.label : it });
      b.addEventListener('click', function () { pick(i); });
      wrap.appendChild(b);
      return b;
    });
    function pick(i) {
      btns.forEach(function (b, j) { b.classList.toggle('on', i === j); });
      onpick(items[i], i);
    }
    wrap.pick = pick;
    if (start !== undefined && start !== null) pick(start);
    return wrap;
  };

  /* ---------- stockage ---------- */
  var store = P.store = {
    get: function (k, d) {
      try { var v = localStorage.getItem('proto:' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; }
    },
    set: function (k, v) { try { localStorage.setItem('proto:' + k, JSON.stringify(v)); } catch (e) { /* stockage indisponible */ } }
  };

  /* ---------- theme ---------- */
  function applyTheme(t) {
    if (t) document.documentElement.setAttribute('data-theme', t);
    else document.documentElement.removeAttribute('data-theme');
  }
  applyTheme(store.get('theme', null));
  function isDark() {
    var t = document.documentElement.getAttribute('data-theme');
    if (t) return t === 'dark';
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  }
  P.isDark = isDark;
  P.cssVar = function (name) { return getComputedStyle(document.documentElement).getPropertyValue(name).trim(); };
  var themeListeners = [];
  P.onTheme = function (fn) { themeListeners.push(fn); };

  /* ---------- progression ---------- */
  function chapKey(file) { return P.course.id + ':' + file; }
  function doneList(file) { return store.get(chapKey(file), []); }
  function chapterDone(ch) { return ch.steps > 0 && doneList(ch.file).length >= ch.steps; }

  /* ---------- en-tete ---------- */
  function buildHeader() {
    var c = P.course, here = document.body.getAttribute('data-file') || '';
    var root = document.body.getAttribute('data-root') || '';
    var header = P.h('header', { class: 'site-header' });
    var brand = P.h('a', { class: 'brand', href: root + 'index.html' }, ['Protocoles']);
    if (c) brand.appendChild(P.h('small', { text: c.title }));
    header.appendChild(brand);
    var nav = P.h('nav');
    if (c) {
      nav.appendChild(P.h('a', { href: 'index.html', text: 'Plan', class: here === 'index.html' ? 'active' : null }));
      c.chapters.forEach(function (ch) {
        var cls = [];
        if (ch.file === here) cls.push('active');
        if (chapterDone(ch)) cls.push('done');
        nav.appendChild(P.h('a', { href: ch.file, text: ch.short, title: ch.title, class: cls.join(' ') || null, 'data-chap': ch.file }));
      });
      if (c.sheet) nav.appendChild(P.h('a', { href: c.sheet, text: 'Aide-mémoire', class: here === c.sheet ? 'active' : null }));
    }
    var tb = P.h('button', { class: 'theme-btn', type: 'button', text: 'Thème' });
    tb.addEventListener('click', function () {
      var next = isDark() ? 'light' : 'dark';
      applyTheme(next); store.set('theme', next);
      themeListeners.forEach(function (fn) { fn(); });
    });
    nav.appendChild(tb);
    header.appendChild(nav);
    document.body.insertBefore(header, document.body.firstChild);
  }

  /* ---------- demos ---------- */
  function initDemos(scope) {
    Array.prototype.forEach.call(scope.querySelectorAll('.demo[data-demo]'), function (el) {
      if (el.getAttribute('data-ready')) return;
      var fn = P.demos[el.getAttribute('data-demo')];
      if (!fn) { el.textContent = 'Démo introuvable : ' + el.getAttribute('data-demo'); return; }
      el.setAttribute('data-ready', '1');
      try { fn(el, P); } catch (e) { el.textContent = 'Erreur dans la démo : ' + e.message; if (window.console) console.error(e); }
    });
  }

  /* ---------- questions ---------- */
  function setupCheck(chk, onSolved) {
    if (chk.getAttribute('data-ready')) return;
    chk.setAttribute('data-ready', '1');
    var label = P.h('div', { class: 'q-label', text: 'Question' });
    chk.insertBefore(label, chk.firstChild);
    var fb = P.h('p', { class: 'fb' });
    var why = chk.querySelector('.why');
    function solved(silent) {
      chk.classList.add('solved');
      fb.className = 'fb show good';
      fb.textContent = 'Bonne réponse.';
      if (onSolved) onSolved(silent);
    }
    function wrong(msg) {
      fb.className = 'fb show bad';
      fb.textContent = msg || 'Pas tout à fait. Essayer une autre réponse.';
    }
    chk._solve = solved;
    chk._wrong = wrong;
    var opts = chk.querySelector('ul.opts');
    if (opts) {
      var answer = +chk.getAttribute('data-answer');
      var wrap = P.h('div', { class: 'choices' });
      Array.prototype.forEach.call(opts.children, function (li, i) {
        var b = P.h('button', { type: 'button', html: li.innerHTML });
        b.addEventListener('click', function () {
          if (chk.classList.contains('solved')) return;
          if (i === answer) { b.classList.add('right'); solved(); }
          else { b.classList.add('wrong'); b.disabled = true; wrong(li.getAttribute('data-hint')); }
        });
        wrap.appendChild(b);
      });
      opts.parentNode.replaceChild(wrap, opts);
      chk.insertBefore(fb, why || null);
    } else if (chk.hasAttribute('data-num')) {
      var target = +chk.getAttribute('data-num');
      var tol = +(chk.getAttribute('data-tol') || 0);
      var input = P.h('input', { type: 'text', inputmode: 'decimal', size: 8, 'aria-label': 'Réponse' });
      var btn = P.h('button', { type: 'button', class: 'primary', text: 'Vérifier' });
      var unit = chk.getAttribute('data-unit');
      function test() {
        if (chk.classList.contains('solved')) return;
        var v = parseFloat(String(input.value).replace(/\s/g, '').replace(',', '.'));
        if (isNaN(v)) { wrong('Entrer un nombre.'); return; }
        if (Math.abs(v - target) <= Math.abs(target) * tol + 1e-9) solved();
        else wrong(chk.getAttribute('data-hint') || 'Ce n\'est pas ça. Refaire le calcul.');
      }
      btn.addEventListener('click', test);
      input.addEventListener('keydown', function (e) { if (e.key === 'Enter') test(); });
      var row = P.h('div', { class: 'num-row' }, [input, unit ? P.h('span', { class: 'muted', text: unit }) : null, btn]);
      chk.insertBefore(row, why || null);
      chk.insertBefore(fb, why || null);
    } else {
      /* question pilotee par une demo : la demo appelle PROTO.solve(element) */
      chk.insertBefore(fb, why || null);
    }
  }
  P.solve = function (chk) { if (chk && chk._solve && !chk.classList.contains('solved')) chk._solve(); };
  P.wrong = function (chk, msg) { if (chk && chk._wrong && !chk.classList.contains('solved')) chk._wrong(msg); };

  /* ---------- etapes ---------- */
  function setupSteps() {
    var steps = Array.prototype.slice.call(document.querySelectorAll('section.step'));
    if (!steps.length) return;
    var file = document.body.getAttribute('data-file');
    var done = doneList(file);
    var bar = document.querySelector('.progress');

    function refreshProgress() {
      if (bar) {
        bar.querySelector('.bar i').style.width = (100 * done.length / steps.length) + '%';
        bar.querySelector('.txt').textContent = done.length + ' / ' + steps.length + ' étapes';
      }
      var link = document.querySelector('.site-header nav a[data-chap="' + file + '"]');
      if (link) link.classList.toggle('done', done.length >= steps.length);
      var end = document.querySelector('.chapter-end');
      if (end) end.hidden = done.length < steps.length;
    }
    function open(step, scroll) {
      steps.forEach(function (s) { if (s !== step) s.classList.remove('is-open'); });
      step.classList.add('is-open');
      initDemos(step);
      if (scroll) step.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    function markDone(step) {
      var id = step.getAttribute('data-id');
      if (done.indexOf(id) < 0) { done.push(id); store.set(chapKey(file), done); }
      step.classList.add('is-done');
      step.querySelector('header .state').textContent = 'Fait';
      refreshProgress();
    }

    steps.forEach(function (step, i) {
      var h2 = step.querySelector('h2');
      var body = P.h('div', { class: 'body' });
      while (step.firstChild) body.appendChild(step.firstChild);
      var header = P.h('header', { tabindex: 0, role: 'button' }, [
        P.h('span', { class: 'n', text: String(i + 1) }), h2, P.h('span', { class: 'state', text: '' })
      ]);
      step.appendChild(header);
      step.appendChild(body);
      function toggle() {
        if (step.classList.contains('is-open')) step.classList.remove('is-open');
        else open(step, false);
      }
      header.addEventListener('click', toggle);
      header.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); } });

      var next = steps[i + 1];
      var navRow = P.h('div', { class: 'step-nav' });
      var nextBtn = P.h('button', { type: 'button', class: 'primary', text: next ? 'Étape suivante' : 'Terminer le chapitre' });
      nextBtn.hidden = true;
      nextBtn.addEventListener('click', function () {
        if (next) open(next, true);
        else {
          step.classList.remove('is-open');
          var end = document.querySelector('.chapter-end');
          if (end) end.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      });
      navRow.appendChild(nextBtn);
      body.appendChild(navRow);

      var checks = Array.prototype.slice.call(body.querySelectorAll('.check'));
      var left = checks.length;
      function oneSolved() {
        left -= 1;
        if (left <= 0) { markDone(step); nextBtn.hidden = false; }
      }
      if (!checks.length) {
        nextBtn.hidden = false;
        nextBtn.addEventListener('click', function () { markDone(step); });
      }
      checks.forEach(function (chk) { setupCheck(chk, oneSolved); });
      if (done.indexOf(step.getAttribute('data-id')) >= 0) {
        step.classList.add('is-done');
        header.querySelector('.state').textContent = 'Fait';
        nextBtn.hidden = false;
      }
    });

    function openAll() { steps.forEach(function (s) { s.classList.add('is-open'); initDemos(s); }); }
    window.addEventListener('beforeprint', openAll);
    var target = null;
    if (location.hash) target = document.querySelector('section.step[data-id="' + location.hash.slice(1) + '"]');
    if (!target) target = steps.filter(function (s) { return !s.classList.contains('is-done'); })[0] || steps[0];
    /* ?tout dans l'adresse : toutes les etapes ouvertes */
    if (/[?&]tout/.test(location.search)) openAll();
    else open(target, !!location.hash);
    refreshProgress();
  }

  /* ---------- quiz ---------- */
  function setupQuiz() {
    Array.prototype.forEach.call(document.querySelectorAll('section.quiz'), function (quiz) {
      var id = quiz.getAttribute('data-quiz');
      var qs = Array.prototype.slice.call(quiz.querySelectorAll('.q'));
      var score = P.h('p', { class: 'score' });
      var redo = P.h('button', { type: 'button', text: 'Recommencer le quiz' });
      var good = 0, answered = 0;
      function show() {
        var best = store.get('quiz:' + id, null);
        score.textContent = 'Résultat : ' + good + ' / ' + qs.length +
          (answered < qs.length ? ' (' + (qs.length - answered) + ' question(s) restante(s))' : '') +
          (best !== null ? ' | Meilleur résultat : ' + best + ' / ' + qs.length : '');
      }
      qs.forEach(function (q, n) {
        var answer = +q.getAttribute('data-answer');
        var text = q.querySelector('.q-text');
        text.insertBefore(P.h('span', { class: 'muted', text: (n + 1) + '. ' }), text.firstChild);
        var opts = q.querySelector('ul.opts');
        var wrap = P.h('div', { class: 'choices' });
        var why = q.querySelector('.why');
        if (why) why.hidden = true;
        Array.prototype.forEach.call(opts.children, function (li, i) {
          var b = P.h('button', { type: 'button', html: li.innerHTML });
          b.addEventListener('click', function () {
            if (q.getAttribute('data-done')) return;
            q.setAttribute('data-done', '1');
            answered += 1;
            if (i === answer) { b.classList.add('right'); good += 1; }
            else { b.classList.add('wrong'); wrap.children[answer].classList.add('right'); }
            if (why) why.hidden = false;
            if (answered === qs.length) {
              var best = store.get('quiz:' + id, null);
              if (best === null || good > best) store.set('quiz:' + id, good);
            }
            show();
          });
          wrap.appendChild(b);
        });
        opts.parentNode.replaceChild(P.h('div', { class: 'check', style: 'border:none;margin:0;padding:0' }, wrap), opts);
      });
      redo.addEventListener('click', function () { location.reload(); });
      quiz.appendChild(score);
      quiz.appendChild(redo);
      show();
    });
  }

  /* ---------- liste a cocher ---------- */
  function setupTodos() {
    Array.prototype.forEach.call(document.querySelectorAll('ul.todo[data-todo]'), function (ul) {
      var key = 'todo:' + ul.getAttribute('data-todo');
      var state = store.get(key, {});
      Array.prototype.forEach.call(ul.children, function (li, i) {
        var box = P.h('input', { type: 'checkbox', id: key + i });
        box.checked = !!state[i];
        box.addEventListener('change', function () { state[i] = box.checked; store.set(key, state); });
        var lab = P.h('label', { for: key + i });
        while (li.firstChild) lab.appendChild(li.firstChild);
        li.appendChild(box);
        li.appendChild(lab);
      });
    });
  }

  /* ---------- cartes du plan ---------- */
  function setupCards() {
    if (!P.course) return;
    var total = 0, doneAll = 0;
    Array.prototype.forEach.call(document.querySelectorAll('.card[data-chap]'), function (card) {
      var ch = P.course.chapters.filter(function (c) { return c.file === card.getAttribute('data-chap'); })[0];
      if (!ch) return;
      var n = Math.min(doneList(ch.file).length, ch.steps);
      total += ch.steps; doneAll += n;
      var prog = card.querySelector('.prog');
      if (prog) prog.textContent = n >= ch.steps ? 'Terminé' : n + ' / ' + ch.steps + ' étapes';
      card.classList.toggle('is-done', n >= ch.steps);
    });
    var bar = document.querySelector('.progress[data-course]');
    if (bar && total) {
      bar.querySelector('.bar i').style.width = (100 * doneAll / total) + '%';
      bar.querySelector('.txt').textContent = doneAll + ' / ' + total + ' étapes';
    }
  }
  /* page d'accueil : progression d'un cours a partir de son nombre total d'etapes */
  function setupCourseCards() {
    Array.prototype.forEach.call(document.querySelectorAll('.card[data-course-id]'), function (card) {
      var id = card.getAttribute('data-course-id');
      var files = (card.getAttribute('data-files') || '').split(',');
      var total = +card.getAttribute('data-steps'), n = 0;
      files.forEach(function (f) { n += store.get(id + ':' + f, []).length; });
      n = Math.min(n, total);
      var prog = card.querySelector('.prog');
      if (prog) prog.textContent = n >= total ? 'Terminé' : n + ' / ' + total + ' étapes';
      card.classList.toggle('is-done', n >= total);
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    buildHeader();
    setupSteps();
    setupQuiz();
    setupTodos();
    setupCards();
    setupCourseCards();
    /* demos hors etape */
    Array.prototype.forEach.call(document.querySelectorAll('.demo[data-demo]'), function (el) {
      var p = el.parentNode, inStep = false;
      while (p && p !== document.body) { if (p.classList && p.classList.contains('step')) { inStep = true; break; } p = p.parentNode; }
      if (!inStep) initDemos(el.parentNode);
    });
  });
})();
