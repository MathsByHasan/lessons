/* webfirst/runtime/wf.js (20 Dec 2026, web-first trial): the lesson player for a web-first page (render.js).
   WHAT: one screen at a time; Next / Space / right arrow / a click on the screen shows the next step; Back goes exactly one click
         back, at once. Elements with data-s="k" show when the step reaches k (earlier steps stay on screen).
   LIKED STYLES: LK2 flying numbers - when a working line or answer appears, each number in it that was already on the screen (in the
         question, an earlier step or the answer of a step) flies from there into its new place (about 0.9 s). Motion plans
         (motion/*.json, the kit's format) draw on the picture on their click. "Less motion" (button) shows every end state at once;
         the device setting is NOT followed (decided 20 Dec: moves play unless the student presses Less motion).
   STUDENTS ALONE: answer boxes with Check (fair forms: spaces, units, £, π, 0.5 / .5); a wrong answer that matches the Common slip
         names the slip, then a hint, then points to the steps. Marks typed on Mark it pages add up on My marks (kept on this device).
   API for checks: window.__wf = { N, cur, step, n(i), show(i, step), next(), back() }. */
(function () {
  'use strict';
  var S = [].slice.call(document.querySelectorAll('section.scr')), N = S.length, cur = 0, step = 0, flights = [];
  var lm = function () { return document.body.classList.contains('lm'); };
  var nOf = function (i) { return +S[i].dataset.n || 0; };
  var where = document.getElementById('where');

  /* ---------- motion plans (copied from the kit's web/lib/motion/player.js, same JSON) ---------- */
  var NS = 'http://www.w3.org/2000/svg';
  function mk(tag, at, par) { var e = document.createElementNS(NS, tag); for (var k in at) e.setAttribute(k, at[k]); if (par) par.appendChild(e); return e; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  var live = [];
  function tween(ms, delay, fn) {
    if (lm() || !(window.anime && window.anime.animate) || !ms) { fn(1); return; }
    var o = { t: 0 }; var an = window.anime.animate(o, { t: 1, duration: ms, delay: delay || 0, ease: 'inOutCubic', onUpdate: function () { fn(o.t); }, onComplete: function () { fn(1); } });
    live.push(an);
  }
  function Player(box, spec) {
    var P = this; P.spec = spec; P.k = -1; P.H = spec.H;
    P.svg = mk('svg', { viewBox: '0 0 ' + spec.W + ' ' + spec.H, preserveAspectRatio: 'none', 'aria-hidden': 'true', 'class': 'mot' }, box);
    P.u = spec.W / (7.0 * 72);   /* picture units per pt: the kit's picture box is about 7 in wide */
    P.parts = {}; spec.parts.forEach(function (d) { P.parts[d.id] = { d: d, g: mk('g', {}, P.svg) }; });
    P.goTo(-1, false);
  }
  Player.prototype.y = function (y) { return this.H - y; };
  Player.prototype.paint = function (id) {
    var P = this, it = P.parts[id], d = it.d, s = it.s, g = it.g, u = P.u;
    while (g.firstChild) g.removeChild(g.firstChild);
    g.style.opacity = s.vis; if (s.vis <= 0) return;
    var ax = s.ax, ay = P.y(s.ay);
    g.setAttribute('transform', 'translate(' + s.tx + ',' + (-s.ty) + ') rotate(' + (-s.rot) + ' ' + ax + ' ' + ay + ') translate(' + ax + ' ' + ay + ') scale(' + s.sx + ' ' + s.sy + ') translate(' + (-ax) + ' ' + (-ay) + ')');
    var st = { stroke: d.stroke || 'none', 'stroke-width': (d.lw || 3) * u, fill: d.fill || 'none', 'stroke-linejoin': 'round', 'stroke-linecap': 'round' };
    if (d.alpha !== undefined) st['fill-opacity'] = d.alpha;
    if (d.dash) st['stroke-dasharray'] = d.dash.map(function (v) { return v * u; }).join(' ');
    if (d.type === 'poly' || d.type === 'line') {
      var pts = d.pts.map(function (p) { return [p[0], P.y(p[1])]; }), closed = d.type === 'poly' && d.closed !== false;
      if (closed) pts = pts.concat([pts[0]]);
      var dd = 'M' + pts.map(function (p) { return p[0] + ',' + p[1]; }).join(' L');
      if (s.draw < 1) { var L = 0; for (var i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
        var e = mk('path', Object.assign({}, st, { d: dd, fill: 'none' }), g); e.setAttribute('stroke-dasharray', (L * s.draw) + ' ' + (L + 1)); return; }
      mk('path', Object.assign(st, { d: dd + (closed ? ' Z' : '') }), g);
    } else if (d.type === 'grid') {
      var cw = d.w / d.cols, ch = d.h / d.rows, n = d.cols * d.rows, show = Math.round(n * s.fill);
      for (var k = 0; k < show; k++) { var r = Math.floor(k / d.cols), c = k % d.cols; mk('rect', Object.assign({}, st, { x: d.x + c * cw, y: P.y(d.y + (r + 1) * ch), width: cw, height: ch }), g); }
    } else if (d.type === 'text') {
      var t = mk('text', { x: d.x, y: P.y(d.y), 'font-size': (d.pt || 22) * u, fill: d.color || '#C00000', 'font-weight': d.bold === false ? '400' : '700', 'text-anchor': d.anchor || 'middle', 'dominant-baseline': 'central', 'font-family': 'Calibri,Carlito,sans-serif' }, g);
      if (d.bg) { t.setAttribute('paint-order', 'stroke'); t.setAttribute('stroke', d.bg); t.setAttribute('stroke-width', 6 * u); }
      t.textContent = d.t;
    } else if (d.type === 'wedge') {
      var a0 = d.a0 * Math.PI / 180, a1 = s.a1 * Math.PI / 180, cx = d.c[0], cy = P.y(d.c[1]), R = d.r;
      if (Math.abs(s.a1 - d.a0) >= 359.9) { mk('circle', Object.assign(st, { cx: cx, cy: cy, r: R }), g); return; }
      var big = Math.abs(s.a1 - d.a0) > 180 ? 1 : 0, sw = s.a1 > d.a0 ? 0 : 1;
      mk('path', Object.assign(st, { d: 'M' + cx + ',' + cy + ' L' + (cx + R * Math.cos(a0)) + ',' + (cy - R * Math.sin(a0)) + ' A' + R + ',' + R + ' 0 ' + big + ' ' + sw + ' ' + (cx + R * Math.cos(a1)) + ',' + (cy - R * Math.sin(a1)) + ' Z' }), g);
    }
  };
  Player.prototype.reset = function () { for (var id in this.parts) { var d = this.parts[id].d, c = d.c || d.pts && d.pts[0] || [d.x || 0, d.y || 0];
    this.parts[id].s = { vis: d.on ? 1 : 0, tx: 0, ty: 0, rot: 0, ax: c[0], ay: c[1], sx: 1, sy: 1, draw: 1, fill: d.on ? 1 : 0, a1: d.a1 !== undefined ? d.a1 : 0 }; } };
  Player.prototype.act = function (a, s0, t) {
    var s = Object.assign({}, s0), ab = a.about; if (ab && (a.a === 'turn' || a.a === 'flip' || a.a === 'grow')) { s.ax = ab[0]; s.ay = ab[1]; }
    switch (a.a) {
      case 'show': s.vis = lerp(s0.vis, 1, t); if (s0.fill === 0) s.fill = 1; break;   case 'hide': s.vis = lerp(s0.vis, 0, t); break;
      case 'draw': s.vis = 1; s.draw = t; break;   case 'fill': s.vis = 1; s.fill = t; break;
      case 'move': s.tx = s0.tx + a.by[0] * t; s.ty = s0.ty + a.by[1] * t; break;   case 'turn': s.rot = s0.rot + a.deg * t; break;
      case 'flip': if (a.axis === 'y') s.sy = s0.sy * lerp(1, -1, t); else s.sx = s0.sx * lerp(1, -1, t); break;
      case 'grow': s.sx = s0.sx * lerp(1, a.k, t); s.sy = s0.sy * lerp(1, a.k, t); break;   case 'sweep': s.vis = 1; s.a1 = lerp(s0.a1, a.a1, t); break;
    }
    return s;
  };
  Player.prototype.goTo = function (k, animate) {
    var P = this, at = P.spec.at;
    if (!animate || k !== P.k + 1) { P.reset(); for (var j = 0; j <= k; j++) at[j].do.forEach(function (a) { var it = P.parts[a.id]; it.s = P.act(a, it.s, 1); }); for (var id in P.parts) P.paint(id); P.k = k; return; }
    P.k = k; at[k].do.forEach(function (a) { var it = P.parts[a.id], s0 = it.s; it.s = P.act(a, s0, 1);
      tween(a.ms === undefined ? 900 : a.ms, a.delay || 0, function (t) { var keep = it.s; it.s = P.act(a, s0, t); P.paint(a.id); if (t >= 1) it.s = keep; }); });
  };
  var players = [];   /* {scr, p} */
  S.forEach(function (sc, i) { [].forEach.call(sc.querySelectorAll('[data-motion]'), function (b) { try { players.push({ scr: i, p: new Player(b, JSON.parse(b.dataset.motion)) }); } catch (e) {} }); });
  function syncMotion(i, s, animate) { players.forEach(function (o) { if (o.scr !== i) return; var at = o.p.spec.at, k = -1; at.forEach(function (a, j) { if (a.k != null && s >= a.k) k = j; }); if (k !== o.p.k) o.p.goTo(k, animate); }); }

  /* ---------- picture overlays with several ops (r1, final look 3): the kit's anim5.py kinds, same times ---------- */
  var timers = [];
  function ovState(ops, s) {   /* end state after click s: shown?, moved by (x, y) of the picture, turned by deg */
    var st = { on: !(ops[0] && (ops[0].kind === 'fade' || ops[0].kind === 'appear')), x: 0, y: 0, r: 0 };
    ops.forEach(function (o) { if (o.k > s) return; if (o.kind === 'fade' || o.kind === 'appear') st.on = true; else if (o.kind === 'gone') st.on = false;
      else if (o.kind === 'move') { st.x += o.arg[0]; st.y += o.arg[1]; } else if (o.kind === 'spin') st.r += +o.arg; });
    return st;
  }
  function ovPut(e, st, w, h) { e.style.visibility = st.on ? 'visible' : 'hidden'; e.style.opacity = st.on ? 1 : 0;
    e.style.transform = 'translate(' + (st.x / w * 100) + '%,' + (st.y / h * 100) + '%) rotate(' + st.r + 'deg)'; }
  function syncOv(i, s, forward) {
    timers.forEach(clearTimeout); timers = [];
    [].forEach.call(S[i].querySelectorAll('img.mvo'), function (e) {
      var ops = e._ops || (e._ops = JSON.parse(e.dataset.ops)), w = ops[0].w, h = ops[0].h, now = ops.filter(function (o) { return o.k === s; });
      if (!forward || lm() || !now.length || paused) { ovPut(e, ovState(ops, s), w, h); return; }
      var st = ovState(ops, s - 1); ovPut(e, st, w, h);
      now.sort(function (a, b) { return a.d - b.d; }).forEach(function (o) {
        timers.push(setTimeout(function () {
          var from = 'translate(' + (st.x / w * 100) + '%,' + (st.y / h * 100) + '%) rotate(' + st.r + 'deg)';
          if (o.kind === 'fade' || o.kind === 'appear') { st.on = true; ovPut(e, st, w, h); if (o.kind === 'fade' && e.animate) e.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 500 }); }
          else if (o.kind === 'gone') { st.on = false; ovPut(e, st, w, h); }
          else { if (o.kind === 'move') { st.x += o.arg[0]; st.y += o.arg[1]; } else if (o.kind === 'spin') st.r += +o.arg;
            ovPut(e, st, w, h); if (e.animate) e.animate([{ transform: from }, { transform: e.style.transform }], { duration: o.kind === 'spin' ? 1200 : 1000, easing: 'ease-in-out' }); }
        }, o.d));
      });
    });
  }

  /* ---------- flying numbers (LK2) ---------- */
  function stopFlights() { flights.forEach(function (f) { try { f.a && f.a.pause(); } catch (e) {} if (f.el.parentNode) f.el.remove(); f.t.style.visibility = ''; }); flights = []; live.forEach(function (a) { try { a.pause(); } catch (e) {} }); live = []; }
  function visible(e) { while (e && e !== document.body) { if (e.classList.contains('off') || e.hidden) return false; e = e.parentElement; } return true; }
  /* ctxOf(n): the money sign before a number and the unit word after it ("£4" -> {cur:1}, "4 m" -> {unit:"m"}, "8 slabs" -> {unit:"slabs"}).
     Why (r2, teaching T5): two different 4s on one screen (4 m side, £4 a slab) must not swap places; the context tells them apart. */
  function ctxOf(n) {
    var blk = n.closest('p, td, th, li, .scr') || n.parentElement, r = document.createRange(); r.selectNodeContents(blk); r.setEndBefore(n);
    var before = r.toString(), r2 = document.createRange(); r2.selectNodeContents(blk); r2.setStartAfter(n); var after = r2.toString();
    var u = /^\s?[MABSPC]\d/.test(after) ? '' : (after.match(/^\s?([A-Za-z]+[²³]?|%)/) || [])[1] || '';   /* a bare ² (3²) is a power, not a unit */   /* a mark label (M1, A1) is not a unit */
    if (/^(x|by|and|or|to|of|in|is|the|a|on|for)$/i.test(u)) u = '';
    return { cur: /£\s*$/.test(before) ? 1 : 0, unit: u.toLowerCase(), ratio: /:\s*$/.test(before) || /^\s*:/.test(after) ? 1 : 0 };
  }
  function fly(newEls) {
    if (lm() || !(window.anime && window.anime.animate)) return;
    var sc = S[cur], all = [].slice.call(sc.querySelectorAll('.n')), d = 0;
    var isNew = function (c) { return newEls.some(function (e) { return e === c || e.contains(c); }); };
    newEls.forEach(function (el) {
      if (!(el.classList.contains('fly') || el.querySelector('.fly'))) return;
      [].forEach.call(el.querySelectorAll('.n'), function (t) {
        if (t.closest('.how') || !visible(t)) return;   /* the "what to do" words do not fly; a line still hidden gets nothing (r1, teaching T5) */
        var stepEl = t.closest('li.step'), inRes = !!t.closest('.res'), inAns = !!t.closest('.answer'), inCell = !!t.closest('td');
        /* r2 (teaching T5): a step's RESULT is a new number (worked out on this click): it does not fly.
           The final answer and a table cell take their number from a step's result (a cell from the result of its own click). A working line takes it from the question
           (the number lit in this step's colour first), an earlier result or an earlier working line. */
        var fr = t.closest('.fr'), denom = !!(fr && fr.lastElementChild && fr.lastElementChild.contains(t));
        var tc = ctxOf(t), src = null;
        /* r3 (teaching T5): a number the step's own words already name ("Add the 4 corners", "Two circles", "Ratio 3 : 1") is not taken from elsewhere */
        var how = stepEl && stepEl.querySelector('.how'), hw = how ? ' ' + how.textContent.toLowerCase() + ' ' : '';
        var NW = { 2: 'two|double|twice|half|halve', 3: 'three|third', 4: 'four|quarter', 5: 'five', 6: 'six', 8: 'eight', 10: 'ten' }, tv = +t.dataset.v;
        if (!inRes && !inAns && !inCell && hw && (new RegExp('[^\\d.]' + String(t.dataset.v).replace('.', '\\.') + '\\s*(?!(?:cm|mm|m|km|metres?|g|kg|in|inch|inches|slabs? per)\\b)(?:[a-z]+|:)').test(hw) || (NW[tv] && new RegExp('\\b(' + NW[tv] + ')').test(hw)))) return;
        all.forEach(function (c, ci) {
          if (c === t || el.contains(c) || !c.getBoundingClientRect().width || (isNew(c) && !(inCell && c.closest('.res'))) || c.dataset.v !== t.dataset.v || !visible(c) || c.closest('header.st, .tags, .qhead, .colh, .sub')) return;
          var rank;
          if (inRes) return;   /* a step's result is worked out on this click: it does not come from anywhere */
          var cfr = c.closest('.fr'), cden = !!(cfr && cfr.lastElementChild && cfr.lastElementChild.contains(c)) || /÷\s*$/.test((c.previousSibling || {}).textContent || '');
          var litq = c.closest('mark.hx.lit'), stq = c.closest('mark[data-st]'), litMine = !!(stepEl && ((litq && +litq.dataset.c === +stepEl.dataset.s) || (stq && stepEl.dataset.st !== undefined && stq.dataset.st === stepEl.dataset.st)));
          if (denom !== cden && !(denom && litMine)) return;   /* r3 (T5): a fraction bottom / ÷ number pairs only with another, or with the question number lit for this step ("2 m²" a pack) */
          if (denom && c.closest('.qbar, .st') && !litMine) return;   /* the bottom of a fraction (÷ 2, ÷ 100, ÷ 4 parts) comes from a step, not from the question */
          else if (inAns || inCell) { if (!c.closest('.res')) return; rank = 4; }
          else { var lit = c.closest('mark.hx.lit'); rank = c.closest('.res') ? 4 : lit && stepEl && +lit.dataset.c === +stepEl.dataset.s ? 4.5 : c.closest('.qbar, .st') ? 2 : c.closest('.work, td, .tans') ? 1 : 0; }
          if (!rank) return;
          if (litMine) rank = Math.max(rank, 4.5);   /* the question words lit in this step's colour are its own source */
          var cc = ctxOf(c); if (cc.cur !== tc.cur && (cc.unit || tc.unit)) return;                       /* £4 never becomes 4 m */
          if (cc.unit && tc.unit && cc.unit !== tc.unit && !inAns) return;                  /* 8 slabs never becomes 8 white */
          if (cc.unit && tc.unit && cc.unit === tc.unit) rank += .3;
          if (tc.ratio && !cc.ratio && c.closest('.qbar, .st')) return;          /* a ratio part never comes from "3 metres" (r3 T5) */
          if (cc.unit && !tc.unit && !litMine) { var meas = /^(cm|mm|m|km|metres?|g|kg|in|inch|inches|ml|l)$/.test(cc.unit) || (/^[a-z]+[²³]$/.test(cc.unit) && rank >= 4);
            if (/^[a-z]+[²³]$/.test(cc.unit) && rank < 4 && !litMine) return;   /* an area or volume in the question ("2 m²") is not a side or a halving 2 */
            if (!meas) rank -= 2.5; else if (rank < 4) rank -= 1.5; if (rank <= 0) return; }   /* "2 m²" (an area) never becomes a bare 2 */   /* "4 parts" never becomes a £4 cost; "4 metres" in the question loses to a working line */   /* "4 metres" -> a bare 4: an earlier working line wins */
          /* nearest earlier wins a tie: the later of two equal candidates in reading order, if it comes before the target */
          var before = c.compareDocumentPosition(t) & Node.DOCUMENT_POSITION_FOLLOWING;
          if (before) rank += .1;
          if (!src || rank > src.r || (rank === src.r && before)) src = { c: c, r: rank };
        });
        if (!src) return;
        var a = src.c.getBoundingClientRect(), b = t.getBoundingClientRect(); if (!a.width || !b.width) return;
        /* for the check scripts only (window.__wfLog set by a test): what flew from where to where */
        if (window.__wfLog) { var ctx = function (e) { var blk = e.closest('p, td, th, li, .qbar') || e.parentElement; return (blk.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 70); };
          window.__wfLog.push({ s: cur + 1, k: API.step, v: t.dataset.v, from: ctx(src.c), to: ctx(t), fy: Math.round(a.top), ty: Math.round(b.top) }); }
        var kz = t.offsetHeight ? b.height / t.offsetHeight : 1;   /* board view: the stage is scaled, so the flyer is too */
        var f = document.createElement('span'); f.className = 'flyer'; f.textContent = t.textContent;
        f.style.left = a.left + 'px'; f.style.top = a.top + 'px'; f.style.fontSize = (parseFloat(getComputedStyle(t).fontSize) * kz) + 'px'; document.body.appendChild(f);
        t.style.visibility = 'hidden';
        var rec = { el: f, t: t };
        rec.a = window.anime.animate(f, { translateX: b.left - a.left, translateY: b.top - a.top, scale: [1, 1.25, 1], duration: 900, delay: d, ease: 'inOutQuad',
          onComplete: function () { f.remove(); t.style.visibility = ''; } });
        if (paused) rec.a.pause();
        flights.push(rec); d += 150;
      });
    });
  }

  /* ---------- show a screen at a step ---------- */
  function apply(i, s, forward) {
    var sc = S[i], newEls = [];
    [].forEach.call(sc.querySelectorAll('[data-s]'), function (e) { var k = +e.dataset.s, on = k <= s; e.classList.toggle('off', !on); e.setAttribute('aria-hidden', on ? 'false' : 'true');
      e.classList.remove('in'); if (forward && k === s) { void e.offsetWidth; e.classList.add('in'); newEls.push(e); } });
    [].forEach.call(sc.querySelectorAll('[data-c]'), function (e) { e.classList.toggle('lit', +e.dataset.c <= s); });
    if (sc.dataset.pk) { var p2 = s >= +sc.dataset.pk, ol = sc.querySelector('ol.steps'); sc.classList.toggle('pg2', p2); sc.classList.toggle('pg1', !p2); if (ol) ol.style.setProperty('--r', p2 ? ol.dataset.r2 : ol.dataset.r1); boardPage(sc, p2); }
    if (board) sc.scrollTop = 0;   /* board view: steps split over 2 pages */
    syncMotion(i, s, forward); syncOv(i, s, forward);
    if (forward && newEls.length) {
      var moved = false;
      if (!board) { var vis = newEls.filter(function (e) { return e.getClientRects().length; }), last = vis[vis.length - 1] || newEls[newEls.length - 1];
        var r = last.getBoundingClientRect(), bar = document.getElementById('ctl').offsetHeight + 12, top = document.getElementById('top').offsetHeight + 8;
        /* r1 (final look 1): the newest click must end ABOVE the bottom bar, not under it */
        var dy = r.bottom > innerHeight - bar ? Math.min(r.bottom - (innerHeight - bar), r.top - top) : r.top < top ? r.top - top : 0;
        if (Math.abs(dy) > 1) { moved = true; window.scrollBy({ top: dy, behavior: lm() ? 'auto' : 'smooth' }); } }
      /* r2 (teaching N1): numbers fly only AFTER the page has stopped scrolling, so they start and land in the right places */
      var go = function () { if (cur === i && step === s) fly(newEls); };
      if (moved && !lm()) { var done = false, once = function () { if (done) return; done = true; window.removeEventListener('scrollend', once); requestAnimationFrame(go); };
        window.addEventListener('scrollend', once); setTimeout(once, 700); }
      else requestAnimationFrame(go); }
  }
  function show(i, s, forward) {
    stopFlights(); i = Math.max(0, Math.min(N - 1, i)); var changed = i !== cur || !S[i].classList.contains('cur');
    if (changed) { S.forEach(function (x, j) { x.hidden = j !== i; x.classList.toggle('cur', j === i); }); window.scrollTo(0, 0); if (board && !S[i].dataset.fit) fitOne(S[i]); }
    cur = i; step = Math.max(0, Math.min(nOf(i), s || 0)); apply(i, step, !!forward && !changed);
    where.textContent = (i + 1) + ' / ' + N + (nOf(i) ? '  ·  click ' + step + ' of ' + nOf(i) : '');
    if (history.replaceState) history.replaceState(null, '', '#s' + (i + 1));
    API.cur = cur; API.step = step; updMarks();
  }
  function next() { if (step < nOf(cur)) show(cur, step + 1, true); else if (cur < N - 1) show(cur + 1, 0, false); }
  function back() { if (step > 0) show(cur, step - 1, false); else if (cur > 0) show(cur - 1, nOf(cur - 1), false); }
  var API = window.__wf = { N: N, cur: 0, step: 0, n: nOf, show: function (i, s) { show(i, s || 0, false); }, next: next, back: back };

  /* ---------- fair answer checking ---------- */
  function nums(t) { t = String(t).replace(/(\d)\s*[-−–]\s*(?=\d)/g, '$1 - ').replace(/\{v:([^|}]*)\|([^}]*)\}/g, '$1 $2').replace(/\{([^|}]*)\|([^}]*)\}/g, '($1)/($2)').replace(/[−–]/g, '-').replace(/(\d),(?=\d{3}\b)/g, '$1');
    var out = []; t.replace(/-?\d*\.?\d+(?:\s*\/\s*\d+)?/g, function (m) { var v = m.indexOf('/') > 0 ? m.split('/').reduce(function (a, b) { return +a / +b; }) : +m; out.push(v); return m; }); return out; }
  function words(t) { return String(t).toLowerCase().replace(/[^a-z ]/g, ' ').split(/\s+/).filter(function (w) { return w.length >= 4 && !/^(that|this|than|more|less|with|from|area|units?|cm|boxes|tins|slabs)$/.test(w); }); }
  /* inRange(u, entry): an accept entry with ranges, e.g. "54, 1157..1160": the user's numbers, in order, each equal or inside (r3 facts N2) */
  function inRange(u, entry) { var want = []; entry.replace(/(-?\d*\.?\d+)(?:\.\.(-?\d*\.?\d+))?/g, function (m, a, b) { want.push([+a, b === undefined ? +a : +b]); return m; });
    var un = nums(u); return un.length === want.length && want.every(function (w, j) { return un[j] >= w[0] - 1e-9 && un[j] <= w[1] + 1e-9; }); }
  function same(user, exp, inp) {
    var u = String(user).trim(); if (!u) return null;
    if (inp && inp.dataset.acc) { var acc = inp.dataset.acc.split('||'); for (var j = 0; j < acc.length; j++) if (/\.\./.test(acc[j]) ? inRange(u, acc[j]) : same(u, acc[j])) return true; }
    exp = String(exp).replace(/\b[A-Za-z]+\s+\d+\s*:/g, ' ');   /* "Shape 1: 25" -> the 1 is a name, not an answer (r1, facts ANS-A) */
    /* "Show that": the key value written anywhere in the student's sentence is enough ("£13.75, less than £14") (r3 facts N1) */
    if (inp && inp.dataset.show === '1' && inp.dataset.acc) { var un0 = nums(u); if (inp.dataset.acc.split('||').some(function (x) { var v = nums(x); return v.length === 1 && un0.some(function (y) { return Math.abs(y - v[0]) < 1e-9; }); })) return true; }
    if (inp && inp.dataset.show === '1' && !inp.dataset.acc) { var ev = nums(exp), uv = nums(u); if (uv.length === 1 && ev.length && Math.abs(uv[0] - ev[ev.length - 1]) < 1e-6 * Math.max(1, Math.abs(uv[0]))) return true; }
    var hasPi = /π/.test(exp), en = nums(exp.replace(/^\([a-z]\)\s*/i, '').replace(/\s\([a-z]\)\s/gi, ' ')), un = nums(u);
    if (hasPi && !/π|pi/i.test(u)) return false;
    var lead = exp.match(/^\s*([A-Za-z][A-Za-z ]*?)\s*[:.]/);   /* a word answer first ("Vance:  19.6 ...") */
    if (lead && !/^\(?[a-z]\)?$/i.test(lead[1])) return u.toLowerCase().indexOf(lead[1].toLowerCase()) >= 0;
    if (!en.length) { var w = words(exp); return w.length ? w.every(function (x) { return u.toLowerCase().indexOf(x) >= 0; }) : u.toLowerCase() === exp.toLowerCase(); }
    if (un.length !== en.length) return false;
    var eq = function (a, b) { return Math.abs(a - b) < 1e-6 * Math.max(1, Math.abs(a)); };
    if (en.every(function (v, j) { return eq(v, un[j]); })) return true;
    /* a list answer may come in any order (r1, facts ANS-B: "any order" in the scheme) */
    var left = un.slice(); return en.every(function (v) { var j = left.findIndex(function (x) { return eq(v, x); }); if (j < 0) return false; left.splice(j, 1); return true; });
  }
  function onCheck(inp) {
    var box = inp.closest('.turn, .qcard, li, .card') || inp.parentElement, fb = box.querySelector('.fb'), r = same(inp.value, inp.dataset.a, inp);
    inp.dataset.tries = (+inp.dataset.tries || 0) + 1;
    if (!fb) { inp.style.borderColor = r ? '#1E7B46' : r === false ? '#B00020' : ''; return; }
    if (r === null) { fb.textContent = 'Type your answer first.'; fb.className = 'fb'; return; }
    if (r) { fb.textContent = '✅ Right!  Well done.'; fb.className = 'fb ok'; return; }
    var slip = inp.dataset.slip || '', t = +inp.dataset.tries; fb.className = 'fb no';
    if (slip && same(inp.value, slip.split(/\.\s/)[0])) fb.textContent = '✗ Common slip:  ' + slip;
    else if (t === 1) fb.textContent = '✗ Not yet.' + (inp.dataset.hint ? '  💡 ' + inp.dataset.hint : '  Look at the steps above and try again.');
    else fb.textContent = '✗ Not yet.  Open the Answer and the steps, then try the next one.';
  }

  /* ---------- marks (this device only) ---------- */
  var KEY = 'wf-marks-' + location.pathname;
  function getM() { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { return {}; } }
  function setM(k, v) { var m = getM(); m[k] = v; try { localStorage.setItem(KEY, JSON.stringify(m)); } catch (e) {} }
  function group(k) { return /^Easy/.test(k) ? 'Easy questions' : /^Medium/.test(k) ? 'Medium questions' : /^Hard/.test(k) ? 'Hard questions' : k; }
  function updMarks() {
    var m = getM(), sums = {}, tot = 0, any = false;
    for (var k in m) { if (m[k] === '' || isNaN(+m[k])) continue; var g = group(k); sums[g] = (sums[g] || 0) + (+m[k]); tot += +m[k]; any = true; }
    [].forEach.call(document.querySelectorAll('output[data-sum]'), function (o) { o.textContent = o.dataset.sum in sums ? sums[o.dataset.sum] : '–'; });
    [].forEach.call(document.querySelectorAll('output[data-total]'), function (o) { o.textContent = any ? tot : '–'; });
    [].forEach.call(document.querySelectorAll('input.mk'), function (i) { if (document.activeElement !== i && m[i.dataset.key] !== undefined) i.value = m[i.dataset.key]; });
  }

  /* ---------- timers (always the teacher's or student's choice) ---------- */
  function timer(b) {
    if (b._t) { clearInterval(b._t); b._t = null; b.textContent = b._lab; return; }
    b._lab = b._lab || b.textContent; var end = Date.now() + (+b.dataset.sec) * 1000;
    var tick = function () { var s = Math.max(0, Math.round((end - Date.now()) / 1000)); b.textContent = s ? '⏱ ' + Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2) + '  (stop)' : '⏰ Time is up'; if (!s) { clearInterval(b._t); b._t = null; } };
    tick(); b._t = setInterval(tick, 1000);
  }

  /* ---------- CLASS BOARD VIEW (her card 20 Dec 16:51; rule: class board first, one page for class and for students alone) ----------
     board = true: each screen is a fixed 1280 x 720 stage (wf.css body.board), scaled to fill the space between the bars.
     Default: board view on a wide screen with a mouse (a class PC or laptop on the board); work-alone view on phones and tablets.
     The 🖥 Board view button switches; the choice is kept on this device. ?mode=board / ?mode=alone in the address forces one. */
  var board = false, MODE = 'wf-mode', H0 = /^#s(\d+)$/.exec(location.hash);   /* read the screen in the address before anything rewrites it */
  /* fits(sc): the stage holds everything (height and width) AND no box has words sticking out of it (a narrow step column) */
  function fits(sc) { if (sc.scrollHeight > sc.clientHeight + 1 || sc.scrollWidth > sc.clientWidth + 1) return false;
    var bx = sc.querySelectorAll('.step, .answer, .check, .slip, .qbar, .card, .turn, .facts li'); for (var j = 0; j < bx.length; j++) { var e = bx[j]; if (!e.getClientRects().length) continue; if (e.scrollWidth > e.clientWidth + 2 || (e.classList.contains('qcard') && e.scrollHeight > e.clientHeight + 2)) return false; } return true; }
  /* fitOne(sc): try the fit levels in order until the screen fits its 1280 x 720 stage at every click (layout keeps hidden steps' room,
     so the end state is the tallest). in: a section; out: classes f1/f2/f3 and, if still too tall, a 2-page split (data-pk). */
  function fitOne(sc) {
    var wasH = sc.hidden; sc.hidden = false; var wasV = sc.style.visibility; sc.style.visibility = 'hidden';
    sc.classList.remove('f1', 'f2', 'f3', 'pg1', 'pg2', 'tc1', 'tc2', 'wp', 'wp2'); delete sc.dataset.pk; ['--ph', '--ph2', '--bh', '--cph'].forEach(function (v) { sc.style.removeProperty(v); });
    [].forEach.call(sc.querySelectorAll('[data-pg]'), function (e) { e.removeAttribute('data-pg'); });
    unsplitBoard(sc);
    var go = function () { return !fits(sc); };
    if (go()) sc.classList.add('f1');
    /* smaller pictures, step by step, down to a floor where labels still read from the back (picture 200 px of 720) */
    for (var ph = 280; go() && ph >= 200; ph -= 20) { sc.style.setProperty('--ph', ph + 'px'); sc.style.setProperty('--bh', (ph - 30) + 'px'); sc.style.setProperty('--cph', Math.round(ph * .5) + 'px'); }
    if (sc.classList.contains('k-board')) { if (go()) sc.classList.add('f2'); if (go()) splitBoard(sc); if (sc.dataset.pk ? !pagesFit(sc) : go()) sc.classList.add('f3'); }
    else if (go()) split(sc);
    /* r3 (final look N2/N4, layout N4/N6): grow pictures while the screen (both pages of a split one) still fits, so a board is never half empty */
    if (!sc.classList.contains('k-board')) {
      var ol2 = sc.querySelector('ol.steps');
      var ok = function () { if (!sc.dataset.pk) return fits(sc); var r = true;   /* each page with its own step rows (--r), as apply() shows it */
        [1, 2].forEach(function (q) { sc.classList.remove('pg1', 'pg2'); sc.classList.add('pg' + q); if (ol2 && ol2.dataset['r' + q]) ol2.style.setProperty('--r', ol2.dataset['r' + q]); r = r && fits(sc); }); return r; };
      if (ok() && sc.querySelector('.pi > .pic, .card img.pic, .picbox img')) {
        /* a wide picture held by its column: try a wider picture column (both pages must still fit) */
        var pic = sc.querySelector('.pi > .pic'), wrap = pic && pic.closest('.picwrap');
        if (pic && wrap && pic.getBoundingClientRect().width > wrap.getBoundingClientRect().width - 30) { sc.classList.add('wp'); if (!ok()) sc.classList.remove('wp'); }
        var ph0 = parseFloat(sc.style.getPropertyValue('--ph')) || 400, cph0 = parseFloat(sc.style.getPropertyValue('--cph')) || 190;
        for (var g = ph0 + 40; g <= 640; g += 40) { sc.style.setProperty('--ph', g + 'px'); if (!ok()) { sc.style.setProperty('--ph', (g - 40) + 'px'); break; } }
        for (var c = cph0 + 30; c <= 420; c += 30) { sc.style.setProperty('--cph', c + 'px'); if (!ok()) { sc.style.setProperty('--cph', (c - 30) + 'px'); break; } }
        /* page 2 of a split screen often has room page 1 has not: its own wider column and picture height (--ph2) */
        if (sc.dataset.pk && pic && wrap) { if (!sc.classList.contains('wp')) { sc.classList.add('wp2'); if (!ok()) sc.classList.remove('wp2'); }
          var p2 = parseFloat(sc.style.getPropertyValue('--ph')) || 400;
          for (var g2 = p2 + 40; g2 <= 640; g2 += 40) { sc.style.setProperty('--ph2', g2 + 'px'); if (!ok()) { sc.style.setProperty('--ph2', (g2 - 40) + 'px'); break; } } }
      }
      sc.classList.remove('pg1', 'pg2');
    }
    sc.dataset.fit = sc.dataset.pk ? (!sc.classList.contains('k-board') || pagesFit(sc) ? 'split' : 'over') : fits(sc) ? 'ok' : 'over';
    sc.scrollTop = 0; sc.style.visibility = wasV; sc.hidden = wasH;
  }
  /* split(sc): the steps go over two pages of the same screen (her rule: long solutions in two columns, or split over two screens).
     Page 1 = the question, picture and steps 1..m; page 2 = the question, picture, steps m+1..n, answer, Check, slip, your turn.
     m = the most steps that fit page 1 while page 2 also fits; one step column first, then two. The click that shows step m+1
     turns the page; Back turns it back. If no m fits both pages, the screen stays one page and is reported 'over'. */
  /* carry(more, st, m): r3 (teaching B1): page-1 results that page-2 working uses are copied into the "on the page before" line,
     so the class still sees them and the numbers fly from there */
  function carry(more, st, m) {
    var sc0 = more.closest('section.scr'), inQ = {}; [].forEach.call(sc0.querySelectorAll('.qbar .n'), function (n) { inQ[n.dataset.v] = 1; });
    var want = {}; st.slice(m).forEach(function (x) { [].forEach.call(x.querySelectorAll('.work .n, .w .n'), function (n) { if (!inQ[n.dataset.v]) want[n.dataset.v] = 1; }); });
    var got = [], seen = {};
    for (var j = m - 1; j >= 0; j--) [].forEach.call(st[j].querySelectorAll('.res'), function (r) { var ns = [].filter.call(r.querySelectorAll('.n'), function (n) { return want[n.dataset.v]; });
      ns = ns.filter(function (n) { return !seen['v' + n.dataset.v]; }); if (ns.length) { ns.forEach(function (n) { seen['v' + n.dataset.v] = 1; }); got.unshift(r); } });
    if (!got.length) return;
    var box = document.createElement('span'); box.className = 'carry'; box.appendChild(document.createTextNode('  From page 1: '));
    got.forEach(function (r, i) { var c = r.cloneNode(true); c.removeAttribute('data-s'); [].forEach.call(c.querySelectorAll('[data-s]'), function (e) { e.removeAttribute('data-s'); }); c.classList.remove('off'); c.removeAttribute('aria-hidden');
      if (i) box.appendChild(document.createTextNode(',  ')); box.appendChild(c); });
    more.appendChild(box);
  }
  function split(sc) {
    var ol = sc.querySelector('ol.steps'); if (!ol) return; var st = [].slice.call(ol.children), n = st.length; if (n < 2) return;
    var after = []; for (var e = ol.nextElementSibling; e; e = e.nextElementSibling) after.push(e);
    var gd = ol.parentElement.querySelector('.guess'), more = sc.querySelector('.more');
    if (!more) { more = document.createElement('p'); more.className = 'more'; ol.parentElement.insertBefore(more, ol); }
    var page = function (m, p, two) { st.forEach(function (x, j) { x.setAttribute('data-pg', j < m ? '1' : '2'); }); after.forEach(function (x) { x.setAttribute('data-pg', '2'); }); if (gd) gd.setAttribute('data-pg', '1');
      ol.style.setProperty('--r', Math.ceil((p === 1 ? m : n - m) / 2)); sc.classList.toggle('pg1', p === 1); sc.classList.toggle('pg2', p === 2); sc.classList.toggle('tc' + p, !!two); return fits(sc); };
    /* each page: one step column if it fits, else two columns (tc1 / tc2) */
    var pageOk = function (m, p) { return page(m, p, false) || page(m, p, true); };
    sc.classList.remove('f1');
    for (var m = n - 1; m >= 1; m--) { if (!pageOk(m, 1)) continue; if (pageOk(m, 2)) { sc.classList.remove('pg1', 'pg2');
        more.textContent = m > 1 ? '▲ Steps 1 to ' + m + ' are on the page before (Back).' : '▲ Step 1 is on the page before (Back).'; carry(more, st, m); ol.dataset.r1 = Math.ceil(m / 2); ol.dataset.r2 = Math.ceil((n - m) / 2);
        sc.dataset.pk = st[m].dataset.s; return; } }
    st.concat(after).forEach(function (x) { x.removeAttribute('data-pg'); }); if (gd) gd.removeAttribute('data-pg'); more.remove();
    ol.style.setProperty('--r', Math.ceil(n / 2)); sc.classList.remove('pg1', 'pg2', 'tc1', 'tc2'); sc.classList.add('f1');
  }
  function unsplitBoard(sc) { var bq = sc.querySelector('.bq'); if (sc.dataset.n0 !== undefined) { sc.dataset.n = sc.dataset.n0; delete sc.dataset.n0; }
    [].forEach.call(sc.querySelectorAll('[data-bs]'), function (e) { delete e.dataset.s; delete e.dataset.bs; e.classList.remove('off', 'in'); e.removeAttribute('aria-hidden'); });
    if (bq && bq.dataset.q1) { var q = sc.querySelectorAll('.qcard').length; delete bq.dataset.q1; delete bq.dataset.q2; bq.style.setProperty('--nq', q); bq.classList.remove('n1', 'n2', 'n3'); bq.classList.add('n' + q);
      var mo = sc.querySelector('.more'); if (mo) mo.remove(); } }
  /* pagesFit(sc): a split screen fits on both its pages */
  function pagesFit(sc) { var ok = true; ['pg1', 'pg2'].forEach(function (c) { sc.classList.remove('pg1', 'pg2'); sc.classList.add(c); boardPage(sc, c === 'pg2'); ok = ok && fits(sc); });
    sc.classList.remove('pg1', 'pg2'); boardPage(sc, false); return ok; }
  /* splitBoard(sc): rule 52 (her answer 20 Dec 13:57): when the questions do not fit one board at 16 pt, show them as boards of 2
     (Q1-Q2, then Q3; one more click on the same screen). The 15.5 pt floor is used only if a page still does not fit. */
  function splitBoard(sc) {
    var qs = [].slice.call(sc.querySelectorAll('.qcard')); if (qs.length < 2) return; var m = qs.length > 2 ? 2 : 1;
    if (sc.dataset.n0 === undefined) sc.dataset.n0 = sc.dataset.n;
    qs.forEach(function (q, j) { q.setAttribute('data-pg', j < m ? '1' : '2'); if (j >= m) { q.dataset.s = +sc.dataset.n0 + 1; q.dataset.bs = 1; } });   /* page 2's questions come on the new click */
    var bq = sc.querySelector('.bq'); bq.dataset.q1 = m; bq.dataset.q2 = qs.length - m;
    if (sc.dataset.n0 === undefined) sc.dataset.n0 = sc.dataset.n; sc.dataset.n = +sc.dataset.n0 + 1; sc.dataset.pk = +sc.dataset.n0 + 1;
    var more = document.createElement('p'); more.className = 'more'; more.textContent = m > 1 ? '▲ Q1 to Q' + m + ' are on the page before (Back).' : '▲ Q1 is on the page before (Back).'; bq.parentElement.insertBefore(more, bq);
  }
  /* boardPage(sc, two): a split board shows its own number of question columns on each page */
  function boardPage(sc, two) { var bq = sc.querySelector('.bq'); if (!bq || !bq.dataset.q1) return; var q = two ? +bq.dataset.q2 : +bq.dataset.q1;
    bq.style.setProperty('--nq', q); bq.classList.remove('n1', 'n2', 'n3'); bq.classList.add('n' + q); }
  function layout() {
    var de = document.documentElement, m = document.getElementById('lesson');
    if (!board) { m.style.removeProperty('--ah'); m.style.removeProperty('--k'); return; }
    var th = document.getElementById('top').offsetHeight, ch = document.getElementById('ctl').offsetHeight, ah = innerHeight - th - ch - 8;
    m.style.setProperty('--ah', ah + 'px'); m.style.setProperty('--k', Math.min((innerWidth - 12) / 1280, (ah - 6) / 720));
  }
  function setBoard(on, keep) {
    stopFlights(); board = !!on; document.documentElement.classList.toggle('board', board); document.body.classList.toggle('board', board);
    /* the button names the view it switches TO (a changing label, so no aria-pressed) */
    var b = document.getElementById('bView'); b.textContent = board ? '✍️ Work alone' : '🖥 Board view';
    if (keep) try { localStorage.setItem(MODE, board ? 'board' : 'alone'); } catch (e) {}
    layout(); S.forEach(function (x) { unsplitBoard(x); [].forEach.call(x.querySelectorAll('[data-pg]'), function (e) { e.removeAttribute('data-pg'); }); delete x.dataset.fit; x.classList.remove('f1', 'f2', 'f3', 'pg1', 'pg2', 'tc1', 'tc2', 'wp', 'wp2'); delete x.dataset.pk; });
    if (board) { S.forEach(fitOne);
      /* a picture that loads after the fit: measure its screen again (its room is kept by width/height, so this is a safety net) */
      [].forEach.call(document.querySelectorAll('section.scr img'), function (im) { im.loading = 'eager'; if (!im.complete) im.addEventListener('load', function () { if (!board) return; var sc = im.closest('section.scr'); fitOne(sc); if (sc === S[cur]) show(cur, step); }, { once: true }); }); }
    API.board = board; show(cur, step);
  }
  function fitAll() { if (board) { layout(); S.forEach(fitOne); show(cur, step); } }
  API.fitAll = fitAll; API.setBoard = function (on) { setBoard(on, false); };
  (function () { var q = /[?&]mode=(board|alone)/.exec(location.search), sv = null; try { sv = localStorage.getItem(MODE); } catch (e) {}
    var want = q ? q[1] === 'board' : sv ? sv === 'board' : window.matchMedia && matchMedia('(min-width: 1200px) and (min-height: 600px) and (pointer: fine)').matches;
    document.getElementById('bView').onclick = function () { setBoard(!board, true); };
    if (want) setBoard(true, false); else setBoard(false, false);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitAll);
    window.addEventListener('load', fitAll);
    var rt; window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(function () { if (board) { layout(); } }, 150); });
  })();

  /* ---------- events ---------- */
  document.getElementById('bNext').onclick = next; document.getElementById('bBack').onclick = back;
  document.getElementById('bMenu').onclick = function () { var m = S.findIndex ? S.findIndex(function (x) { return x.classList.contains('k-menu'); }) : -1; show(m < 0 ? 0 : m, 0); };
  /* settings (WB2): colour overlay + light-to-dark slider, black and white, bigger text, less motion, read aloud, read the maths. Kept on this device. */
  var $ = function (id) { return document.getElementById(id); }, PREF = 'wf-set';
  function getP() { try { return JSON.parse(localStorage.getItem(PREF) || '{}'); } catch (e) { return {}; } }
  function setP() { var p = { ovc: $('ovc').value, ovs: $('ovs').value, bw: $('bw').checked, big: $('big').checked, lm: $('lmc').checked };
    try { localStorage.setItem(PREF, JSON.stringify(p)); } catch (e) {} useP(p); }
  function useP(p) { $('ovl').style.background = p.ovc || 'transparent'; $('ovl').style.opacity = p.ovc ? (+p.ovs || 25) / 100 : 0;
    document.body.classList.toggle('bw', !!p.bw); document.body.classList.toggle('big', !!p.big);
    var was = lm(); document.body.classList.toggle('lm', !!p.lm); if (was !== !!p.lm) { stopFlights(); show(cur, step); } }
  (function () { var p = getP(); $('ovc').value = p.ovc || ''; $('ovs').value = p.ovs || 25; $('bw').checked = !!p.bw; $('big').checked = !!p.big; $('lmc').checked = !!p.lm; useP(p); })();
  ['ovc', 'ovs', 'bw', 'big', 'lmc'].forEach(function (id) { $(id).addEventListener('input', setP); $(id).addEventListener('change', setP); });
  $('bSet').onclick = function () { var o = $('setp').hidden; $('setp').style.top = ($('top').getBoundingClientRect().bottom + 6) + 'px'; $('setp').hidden = !o; this.setAttribute('aria-expanded', o); };
  $('setx').onclick = function () { $('setp').hidden = true; $('bSet').setAttribute('aria-expanded', 'false'); };
  /* Pause: stops every move where it is; press again to go on */
  var paused = false;
  $('bPause').onclick = function () { paused = !paused; this.setAttribute('aria-pressed', paused); this.textContent = paused ? '▶ Play' : '⏸ Pause';
    var all = live.concat(flights.map(function (f) { return f.a; })).filter(Boolean); all.forEach(function (a) { try { paused ? a.pause() : a.play(); } catch (e) {} });
    if (document.getAnimations) document.getAnimations().forEach(function (a) { try { paused ? a.pause() : a.play(); } catch (e) {} }); };
  /* read aloud: the words now on screen; with "Read the maths" a fraction or vector is read by its name ("3 over 4") */
  function sayText() { var c = S[cur].cloneNode(true); [].forEach.call(c.querySelectorAll('.off, [hidden], input, button'), function (e) { e.remove(); });
    if ($('rmath').checked) [].forEach.call(c.querySelectorAll('[role=math]'), function (e) { e.replaceWith(' ' + e.getAttribute('aria-label') + ' '); });
    return c.textContent.replace(/×/g, ' times ').replace(/÷/g, ' divided by ').replace(/−/g, ' minus ').replace(/²/g, ' squared ').replace(/π/g, ' pi ').replace(/\s+/g, ' ').trim(); }
  $('bRead').onclick = function () { if (!window.speechSynthesis) return; var on = this.getAttribute('aria-pressed') !== 'true'; speechSynthesis.cancel(); this.setAttribute('aria-pressed', on);
    if (on) { var u = new SpeechSynthesisUtterance(sayText()); u.lang = 'en-GB'; var b = this; u.onend = function () { b.setAttribute('aria-pressed', 'false'); }; speechSynthesis.speak(u); } };
  var INTER = 'button, input, a, summary, details, label, select, textarea';
  document.getElementById('lesson').addEventListener('click', function (e) {
    var t = e.target;
    if (t.closest('.chk')) { var inp = t.closest('.tryrow').querySelector('input.ans'); onCheck(inp); return; }
    if (t.closest('.timer')) { timer(t.closest('.timer')); return; }
    if (t.closest('.tog')) { var tg = t.closest('.tog'), pp = document.getElementById(tg.dataset.t), op = pp.hidden; pp.hidden = !op; tg.setAttribute('aria-expanded', op); return; }
    if (t.closest('.go')) { show(+t.closest('.go').dataset.to - 1, 0); return; }
    if (t.closest('.jump')) { e.preventDefault(); show(cur + (+t.closest('.jump').dataset.rel), 0); return; }
    if (t.closest('.pm')) { var p = t.closest('.team').querySelector('.pts'); p.textContent = Math.max(0, +p.textContent + (+t.closest('.pm').dataset.d)); return; }
    if (t.closest('.opt')) { var b = t.closest('.opt'), ol = b.closest('ol.opts'), ok = +b.dataset.i === +ol.dataset.correct, fb = ol.parentElement.querySelector('.fb');
      [].forEach.call(ol.querySelectorAll('.opt'), function (x) { x.classList.remove('picked', 'ok', 'no'); }); b.classList.add('picked', ok ? 'ok' : 'no');
      if (fb) { fb.className = 'fb ' + (ok ? 'ok' : 'no'); var why = b.parentElement.querySelector('.why'); fb.textContent = ok ? '✅ Right!' : '✗ ' + (why ? why.textContent.replace(/^✗\s*/, '') : 'Not this one.  Try again.'); } return; }
    if (t.closest('.tf')) { var c = t.closest('.card'), b2 = t.closest('.tf'), rv = c.querySelector('.rev'), ok2 = b2.dataset.ok === rv.dataset.ok, fb2 = c.querySelector('.fb');
      [].forEach.call(c.querySelectorAll('.tf'), function (x) { x.classList.remove('picked', 'ok', 'no'); }); b2.classList.add('picked', ok2 ? 'ok' : 'no'); fb2.className = 'fb ' + (ok2 ? 'ok' : 'no'); fb2.textContent = ok2 ? '✅ Right!' : '✗ Look again.'; return; }
    if (t.closest(INTER) || (window.getSelection && String(window.getSelection()).length)) return;
    next();
  });
  document.getElementById('lesson').addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target.matches('input.ans')) { e.preventDefault(); onCheck(e.target); } });
  document.getElementById('lesson').addEventListener('input', function (e) { if (e.target.matches('input.mk')) { setM(e.target.dataset.key, e.target.value); updMarks(); } });
  document.addEventListener('keydown', function (e) {
    if (e.target.closest && e.target.closest('input, textarea, select')) return;
    if (e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === ' ' || e.key === '>' || e.key === '.') { e.preventDefault(); next(); }
    else if (e.key === 'ArrowLeft' || e.key === 'PageUp' || e.key === '<' || e.key === ',') { e.preventDefault(); back(); }
  });
  show(H0 ? +H0[1] - 1 : 0, 0);
})();
