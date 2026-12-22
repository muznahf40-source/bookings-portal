/* ==========================================================================
   Muses by Muz: the home page. Plain JavaScript, no build step.
   Booking, quotes, checkout and sign-up are js/app.js (window.Muses). The 3D
   lipstick is next/stage.js, loaded from here, so if WebGL or the module fails
   the hero still works: the stroke and the name are drawn here, in 2D.
     1  facts from data/content.js
     2  the hero: one stroke of lipstick, her name cut out of it, the lipstick
     3  the board: the services strip, the wedding palette, the guides, the clips
     4  the free guide, offered: the bar, and after a booking
     5  small things: header, in-page links, quote buttons
   ========================================================================== */
(function () {
  'use strict';
  var doc = document, root = doc.documentElement, M = window.MUSES || {}, Muses = window.Muses || {};
  var qs = location.search;
  var still = (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) || /[?&]still\b/.test(qs);
  function $(s, c) { return (c || doc).querySelector(s); }
  function $$(s, c) { return Array.prototype.slice.call((c || doc).querySelectorAll(s)); }
  function money(n) { return '$' + Number(n).toLocaleString('en-US'); }
  function svc(id) { return (M.services || []).filter(function (s) { return s.id === id; })[0]; }
  function mins(m) { if (m < 60) return m + ' minutes'; var h = Math.floor(m / 60), r = m % 60; return h + (h === 1 ? ' hour' : ' hours') + (r ? ' ' + r + ' min' : ''); }
  function facts(ids) { var list = ids.map(svc).filter(Boolean); if (!list.length) return null;
    return { from: 'from ' + money(Math.min.apply(null, list.map(function (s) { return s.studio; }))), mins: (list.length > 1 ? 'from ' : '') + mins(Math.min.apply(null, list.map(function (s) { return s.minutes; }))) }; }
  var store = { get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };
  root.classList.add('n-js');

  /* ---------- 1. Facts from content.js ---------- */
  $$('[data-svc]').forEach(function (p) { var f = facts((p.getAttribute('data-ids') || '').split(' ')); if (!f) return;
    $$('[data-from]', p).forEach(function (el) { el.textContent = f.from; }); $$('[data-mins]', p).forEach(function (el) { el.textContent = f.mins; }); });
  $$('[data-price]').forEach(function (el) { var p = (M.products || []).filter(function (x) { return x.slug === el.getAttribute('data-price'); })[0]; if (p) el.textContent = money(p.price); });
  if (M.links) $$('[data-social]').forEach(function (a) { var u = M.links[a.getAttribute('data-social')]; if (u) a.href = u; });
  if (M.brand) { var hd = $('[data-handle]'); if (hd && M.brand.handle) hd.textContent = M.brand.handle; }

  /* ---------- 2. The hero ----------
     One stroke of lipstick with "Muses by Muz" knocked out of it (on a phone: two strokes, one for each line).
     The stroke is worked out pixel by pixel once, the way a real swipe looks: pressed on at a rounded start, dragged
     in long streaks, a little heavier along its edges, and lifted off at the end, where the cream thins and runs out.
     While it is being drawn it is uncovered behind a moving front, and the lipstick (stage.js) is told where that
     front is. The letters are cut out last, as type, so they stay sharp at any size; and because they are only ever holes in
     the stroke, no letter can be seen before the lipstick has painted over it. */
  var hero = $('.hero'), title = $('[data-title]'), words = $$('span', title), ink = $('[data-ink]'), glc = $('#stage'), stillBox = $('[data-still]'), restBox = $('[data-rest]'), tool = $('.colors');
  var g2 = ink.getContext('2d');
  var LEN = 7.75, REACH = 7.22;      // the lipstick's length and its reach to the middle of the slanted face, in case radii (as in stage.js)
  var HEAD = -40, HEAD_B = -12;      // the way its body leans while it draws (degrees clockwise from "to the right"): up and to the right on wide screens, out to the right on phones. Never down over the words and buttons.
  var L = null, stage = null, flat = false, T = { t: 0, dur: 1, playing: false, segs: [], lay: 0 };
  var ptr = { x: -.4, y: 0, hot: 0, tx: -.4, ty: 0, thot: 0 };

  function h1(n) { var x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); }
  function n1(x) { var i = Math.floor(x), f = x - i; f = f * f * (3 - 2 * f); return h1(i) + (h1(i + 1) - h1(i)) * f; }
  function h2(x, y) { var v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); }
  function n2(x, y) { var ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
    var a = h2(ix, iy), b = h2(ix + 1, iy), c = h2(ix, iy + 1), d = h2(ix + 1, iy + 1); return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy; }
  function sstep(a, b, x) { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); }
  function clamp(x, a, b) { return Math.min(b, Math.max(a, x)); }
  function boxBlur(a, w, h, r) { var t = new Float32Array(a.length), n = 2 * r + 1, x, y, sum;
    for (y = 0; y < h; y++) { sum = 0; for (x = -r; x <= r; x++) sum += a[y * w + Math.min(w - 1, Math.max(0, x))]; for (x = 0; x < w; x++) { t[y * w + x] = sum / n; sum += a[y * w + Math.min(w - 1, x + r + 1)] - a[y * w + Math.max(0, x - r)]; } }
    for (x = 0; x < w; x++) { sum = 0; for (y = -r; y <= r; y++) sum += t[Math.min(h - 1, Math.max(0, y)) * w + x]; for (y = 0; y < h; y++) { a[y * w + x] = sum / n; sum += t[Math.min(h - 1, y + r + 1) * w + x] - t[Math.max(0, y - r) * w + x]; } }
    return a; }
  function hexRgb(h) { h = h.trim().replace('#', ''); if (h.length === 3) h = h.replace(/./g, '$&$&'); var n = parseInt(h, 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
  function accent() { return hexRgb((getComputedStyle(root).getPropertyValue('--m-accent') || '#ab3a55')); }

  /* the middle of the stroke wanders a little, and flicks up as the lipstick leaves (v: 0 top .. 1 bottom of the picture) */
  function centre(u, asp, sd) { return .5 + (n1(u * asp * .33 + sd) - .5) * .06 - .07 * Math.pow(sstep(.86, 1, u), 2); }
  /* one stroke, w x h pixels. tail: how much of its length (in stroke heights) runs dry at the end.
     It is worked out in parts (columns, then rows), so on the first visit it can be spread over several frames. */
  function strokeJob(w, h, c, sd, tail) {
    var cv = doc.createElement('canvas'); cv.width = w; cv.height = h;
    var g = cv.getContext('2d'), img = g.createImageData(w, h), d = img.data, A = new Float32Array(w * h), Hf = new Float32Array(w * h), TN = new Float32Array(w * h), SH = new Float32Array(w * h);
    var asp = w / h, x, y, i, px = h / 150;      // px: the size of one "bristle" of drag, kept in proportion to the stroke
    var cols = function (xa, xb) { for (x = xa; x < xb; x++) {
      var u = x / w, X = x / h, Xe = (w - x) / h, vc = centre(u, asp, sd);
      var hw = .44 * (.84 + .16 * sstep(0, .45, X)) * (.42 + .58 * sstep(0, tail * 1.2, Xe)) * (.975 + .05 * n1(X * .8 + sd * 1.3));      // pressed on, then easing off as it lifts
      for (y = 0; y < h; y++) {
        var dv = (y / h - vc) / hw, ad = Math.abs(dv), ty = (y - vc * h) / px;
        var s1 = n1(ty / 9 + sd * 3.1), s2 = n1(ty / 3.2 + sd * 5.7), s3 = n2(X * 1.3, ty / 16 + sd), s4 = n2(X * 5, ty / 4 + sd * 2);
        var e = ad + (n1(X * 2.2 + (dv > 0 ? 31 : 0) + sd * 7) - .5) * .05 + (n1(X * 9 + (dv > 0 ? 17 : 0) + sd * 3) - .5) * .014;
        var edge = 1 - sstep(1 - 2.4 / (hw * h), 1, e);
        var round = 1 - Math.sqrt(Math.max(0, 1 - Math.min(1, ad * ad)));
        var aS = sstep(0, 2.4 / h, X - (.07 + .3 * round + (s3 - .5) * .05));                                   // a rounded start, where it was pressed on
        var thin = 1 - sstep(0, tail, Xe - (.06 + .2 * round));                                            // the end: the cream thins to a film, then breaks into a few soft tongues
        var thr = clamp(.3 + .6 * n1(ty / 30 + sd * 3.1) + .06 * (s1 - .5) + .14 * (s3 - .5), .1, .97), aT = (1 - sstep(thr - .035, thr + .035, thin)) * (1 - .22 * sstep(.25, .95, thin));
        var skip = sstep(.82, .95, s2 * .5 + s4 * .5) * sstep(.7, .97, ad) * .35;                         // near the edges the drag skips a little
        var cov = edge * aS * aT * (1 - skip);
        i = y * w + x; A[i] = cov;
        var ridge = sstep(.68, .93, ad);                                                                   // product is pushed out to the edges
        Hf[i] = cov * (.7 + .3 * ridge + .1 * (s1 - .5));
        TN[i] = (1 + (s1 - .5) * .1 + (s2 - .5) * .06 + (s4 - .5) * .05) * (1 - .08 * ridge) * (1 + .05 * thin);
        SH[i] = Math.exp(-Math.pow((dv + .4) / .27, 2)) * (.45 + .55 * s1) + .5 * Math.exp(-Math.pow((dv - .52) / .16, 2)) * s2;      // a soft sheen along the upper third, a quieter one low down
      }
    } };
    var k = Math.max(1, Math.round(h * .012));
    var rows = function (ya, yb) { for (y = ya; y < yb; y++) for (x = 0; x < w; x++) {
      i = y * w + x; var a = A[i]; if (a < .004) { d[i * 4 + 3] = 0; continue; }
      var x0 = Math.max(0, x - k), x1 = Math.min(w - 1, x + k), y0 = Math.max(0, y - k), y1 = Math.min(h - 1, y + k);
      var slope = clamp((Hf[y1 * w + x1] - Hf[y0 * w + x0]) * 3.4, -1, 1);                                   // lit from the upper left, like everything else on the page
      var grain = h2(x * 1.3 + sd, y * 1.7) - .5;
      var tone = TN[i] * (1 + slope * .2) * (1 + grain * .02) * (.9 + .1 * a), add = (26 * SH[i] + 40 * Math.max(0, slope)) * a * a;
      d[i * 4] = clamp(c[0] * tone + add, 0, 255); d[i * 4 + 1] = clamp(c[1] * tone + add * .9, 0, 255); d[i * 4 + 2] = clamp(c[2] * tone + add * .9, 0, 255);
      d[i * 4 + 3] = 255 * Math.min(1, a);
    } };
    // the steps, in order: each is a few milliseconds
    var steps = [], n, CH = Math.max(8, Math.round(26000 / h));
    for (n = 0; n < w; n += CH) steps.push(cols.bind(null, n, Math.min(w, n + CH)));
    steps.push(function () { boxBlur(Hf, w, h, Math.max(1, Math.round(h * .014))); });
    for (n = 0; n < h; n += 48) steps.push(rows.bind(null, n, Math.min(h, n + 48)));
    steps.push(function () { g.putImageData(img, 0, 0); });
    return { canvas: cv, steps: steps };
  }
  function makeStroke(w, h, c, sd, tail) { var j = strokeJob(w, h, c, sd, tail); j.steps.forEach(function (f) { f(); }); return j.canvas; }
  function makeStrokeSlowly(w, h, c, sd, tail) { var j = strokeJob(w, h, c, sd, tail), i = 0; return new Promise(function (done) {
    (function go() { var t = performance.now(); while (i < j.steps.length && performance.now() - t < 12) j.steps[i++](); if (i < j.steps.length) setTimeout(go, 0); else done(j.canvas); })();
  }); }

  /* where everything goes, read from the page as it is laid out: the lines of the name, a stroke for each, and the place the lipstick comes to rest */
  var canLS = 'letterSpacing' in g2; if (!canLS) title.classList.add('no-ls');
  var made = {};
  function fontOf(el) { var c = getComputedStyle(el); return { css: c.fontStyle + ' ' + c.fontWeight + ' ' + c.fontSize + ' ' + c.fontFamily, ls: canLS ? (parseFloat(c.letterSpacing) || 0) : 0, px: parseFloat(c.fontSize) || 100 }; }
  function measure(gently) {
    var W = hero.clientWidth, H = hero.clientHeight, em = parseFloat(getComputedStyle(title).fontSize) || 100, dpr = Math.min(window.devicePixelRatio || 1, 2);
    var U = em / (parseFloat(getComputedStyle(root).getPropertyValue('--tk')) || 1);      // the title's unit before a lettering scales it: the strokes and the lipstick are sized from this, so they do not change with the letters
    var tilt = (parseFloat(getComputedStyle(hero).getPropertyValue('--tilt')) || 0) * Math.PI / 180, cos = Math.cos(tilt), sin = Math.sin(tilt);
    var ox = title.offsetLeft, oy = title.offsetTop + title.offsetHeight / 2, th = title.offsetHeight, phone = restBox.offsetHeight > 0;
    var ws = words.map(function (el) {      // each word in its own face (the lock-up has two), with the ink it really covers
      var f = fontOf(el), t = el.textContent; g2.font = f.css; if (canLS) g2.letterSpacing = f.ls + 'px';
      var m = g2.measureText(t), asc = m.fontBoundingBoxAscent || f.px, desc = m.fontBoundingBoxDescent || f.px * .26, base = el.offsetTop + (el.offsetHeight - (asc + desc)) / 2 + asc - th / 2;
      return { text: t, font: f.css, ls: f.ls, x: el.offsetLeft, base: base, top: base - (m.actualBoundingBoxAscent || f.px * .7), bot: base + (m.actualBoundingBoxDescent || 0), l: el.offsetLeft - (m.actualBoundingBoxLeft || 0), r: el.offsetLeft + (m.actualBoundingBoxRight || el.offsetWidth) };
    });
    if (canLS) g2.letterSpacing = '0px';
    var two = ws.length > 1 && ws[1].base > ws[0].base + em * .5;
    var here = function (x, y) { return { x: ox + x * cos - y * sin, y: oy + x * sin + y * cos }; };      // from the title's own (tilted) frame to the hero's
    var q = dpr, col = accent(), tailEm = phone ? .8 : 1.2, tail = phone ? .55 : .85;
    var lines = (two ? ws.map(function (w) { return [w]; }) : [ws]).map(function (g, n) {
      var top = Math.min.apply(null, g.map(function (w) { return w.top; })), bot = Math.max.apply(null, g.map(function (w) { return w.bot; }));
      var x0 = Math.min.apply(null, g.map(function (w) { return w.l; })) - U * (phone ? .3 : .42), x1 = Math.max.apply(null, g.map(function (w) { return w.r; })) + U * tailEm;
      var hS = Math.max(bot - top + U * (two ? .36 : .44), U * (two ? 1.12 : 1.22)), cy = (top + bot) / 2;      // the stroke is as tall as these letters need, and never thin
      var ln = { x: x0, y: cy - hS / 2, w: x1 - x0, h: hS, sd: 2.3 + n * 4.1, rx: hS * .3 };
      var bw = Math.round(ln.w * q), bh = Math.round(ln.h * q), key = [bw, bh, col.join(), n].join(':');
      ln.asp = bw / bh; ln.bmp = made[key] || (gently ? null : (made[key] = makeStroke(bw, bh, col, ln.sd, tail)));
      if (!ln.bmp) ln.later = function () { return makeStrokeSlowly(bw, bh, col, ln.sd, tail).then(function (cv) { made[key] = ln.bmp = cv; }); };
      ln.tip = function (r) {      // where the lipstick touches when this much of the stroke is down (r: 0..1), in the hero's pixels
        var fx = ln.rx * .7 + r * (ln.w - ln.rx * .2), u = clamp((fx - ln.rx * .5) / ln.w, 0, 1);
        return here(ln.x + fx - ln.rx * .12, ln.y + centre(u, ln.asp, ln.sd) * ln.h);      // the leading edge of the stroke is under the bullet, so nothing is uncovered ahead of it
      };
      return ln;
    });
    // the lipstick at rest: as large as the room allows. Wide screens: beside the end of the stroke, clear of the review tool. Phones: lying under the name.
    var last = lines[lines.length - 1], end = last.tip(1), S0 = U * (phone ? .56 : .6), best = { S: 0 }, box, a, a0, a1, S;
    if (phone) { box = { x: 4, y: restBox.offsetTop - U * .12, w: W - 8, h: restBox.offsetHeight + U * .12 + 8 }; a0 = 6; a1 = 26; }
    else { box = { x: end.x - U * .34, y: end.y - U * .52 }; box.w = W - 8 - (tool && tool.offsetWidth ? tool.offsetWidth + 6 : 0) - box.x; box.h = H - 6 - box.y; a0 = 38; a1 = 80; }
    for (a = a0; a <= a1; a++) { S = Math.min(S0, box.w / (LEN * Math.cos(a * Math.PI / 180) + 2.1), box.h / (LEN * Math.sin(a * Math.PI / 180) + 2.1)); if (S > best.S + .01) best = { S: S, a: a }; }
    var rest = { S: best.S, x: box.x + best.S * 1.05, y: box.y + best.S * 1.05, head: best.a };
    return { W: W, H: H, dpr: dpr, em: em, U: U, tilt: tilt, ox: ox, oy: oy, words: ws, lines: lines, two: two, phone: phone, rest: rest, head: phone ? HEAD_B : HEAD, up: -glc.offsetTop };
  }
  function plan() {      // the timing: down onto the page, the stroke (or two, with a hop between), then it is laid down
    var n = L.lines.length, ds = n > 1 ? .9 : 1.55, t = .3, segs = [];
    L.lines.forEach(function (ln, i) { segs.push({ a: t, b: t + ds }); t += ds + (i < n - 1 ? .36 : 0); });
    T.segs = segs; T.lay = t; T.dur = t + .85;
  }
  function ease(t) { t = clamp(t, 0, 1); return t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }
  function at(t) {      // everything about one moment: how much of each stroke is down, and where the lipstick is
    var n = L.lines.length, st = { rev: [], k: 0, lift: 0 }, i, s, p, a, b;
    for (i = 0; i < n; i++) { s = T.segs[i]; st.rev.push(t < s.a ? -1 : ease((t - s.a) / (s.b - s.a))); }
    if (t <= T.segs[0].a) { p = Math.pow(1 - t / T.segs[0].a, 2); a = L.lines[0].tip(0); st.tip = { x: a.x + p * L.U * .55, y: a.y - p * L.U * .8 }; st.lift = p * L.U * .7; }      // it comes in from above and to the right
    else if (t >= T.lay) { st.tip = L.lines[n - 1].tip(1); st.k = (t - T.lay) / (T.dur - T.lay); }
    else for (i = 0; i < n; i++) { s = T.segs[i];
      if (t <= s.b) { st.tip = L.lines[i].tip(Math.max(0, st.rev[i])); break; }
      if (i < n - 1 && t < T.segs[i + 1].a) { p = ease((t - s.b) / (T.segs[i + 1].a - s.b)); a = L.lines[i].tip(1); b = L.lines[i + 1].tip(0);
        st.tip = { x: a.x + (b.x - a.x) * p, y: a.y + (b.y - a.y) * p }; st.lift = Math.sin(Math.PI * p) * L.U * .55; break; }
    }
    return st;
  }
  function drawInk(st) {
    var d = L.dpr, i, ln, r, F;
    g2.setTransform(d, 0, 0, d, 0, 0); g2.clearRect(0, 0, L.W, L.H);
    g2.translate(L.ox, L.oy); g2.rotate(L.tilt);
    for (i = 0; i < L.lines.length; i++) {
      ln = L.lines[i]; r = st.rev[i]; if (r < 0) continue;
      g2.save();
      if (r < 1) { F = ln.rx * .7 + r * (ln.w - ln.rx * .2); g2.beginPath(); g2.rect(ln.x - 2, ln.y - 2, F - ln.rx + 3, ln.h + 4); g2.ellipse(ln.x + F - ln.rx, ln.y + ln.h * (centre(F / ln.w, ln.asp, ln.sd)), ln.rx, ln.h * .5, 0, -Math.PI / 2, Math.PI / 2); g2.clip(); }
      if (ln.bmp) g2.drawImage(ln.bmp, ln.x, ln.y, ln.w, ln.h);
      g2.restore();
    }
    // a band of light lies across the stroke and moves with the pointer
    var a = L.lines[0], z = L.lines[L.lines.length - 1], x0 = Math.min(a.x, z.x), x1 = Math.max(a.x + a.w, z.x + z.w), sx = x0 + (x1 - x0) * (.5 + ptr.x * .46), bw = L.U * 1.5, gr;
    g2.globalCompositeOperation = 'source-atop';
    gr = g2.createLinearGradient(sx - bw, 0, sx + bw, L.U * .5); gr.addColorStop(0, 'rgba(255,244,240,0)'); gr.addColorStop(.5, 'rgba(255,244,240,.17)'); gr.addColorStop(1, 'rgba(255,244,240,0)');
    g2.fillStyle = gr; g2.fillRect(x0 - 4, a.y - 4, x1 - x0 + 8, z.y + z.h - a.y + 8);
    // her name, cut out of it
    g2.globalCompositeOperation = 'destination-out'; g2.fillStyle = '#000'; g2.textBaseline = 'alphabetic';
    L.words.forEach(function (w) { g2.font = w.font; if (canLS) g2.letterSpacing = w.ls + 'px'; g2.fillText(w.text, w.x, w.base); });
    g2.globalCompositeOperation = 'source-over'; if (canLS) g2.letterSpacing = '0px';
  }
  var inkKey = '';
  function paint() {
    if (!L) return;
    var st = at(T.t), key = st.rev.join() + '|' + ptr.x.toFixed(3) + '|' + L.W + 'x' + L.H;
    if (key !== inkKey) { inkKey = key; drawInk(st); }
    if (stage) {
      stage.pose({ S: L.rest.S, ax: st.tip.x, ay: st.tip.y + L.up, ah: L.head, bx: L.rest.x, by: L.rest.y + L.up, bh: L.rest.head, k: st.k, lift: st.lift + ptr.hot * L.rest.S * .16,
        turn: st.k >= 1 ? ptr.x * .34 + ptr.hot * .1 : 0, lx: ptr.x, ly: ptr.y });
      stage.render();
    }
  }
  var raf = 0, lastT = 0;
  function kick() { if (!raf) raf = requestAnimationFrame(frame); }
  function frame(now) {
    raf = 0; var dt = Math.min(.05, lastT ? (now - lastT) / 1000 : 1 / 60), moving = false, f = 1 - Math.pow(.0015, dt);
    if (T.playing) { T.t += dt; moving = true; if (T.t >= T.dur) { T.t = T.dur; T.playing = false; } }
    ['x', 'y', 'hot'].forEach(function (k) { var dlt = ptr['t' + k] - ptr[k]; if (Math.abs(dlt) > .003) { ptr[k] += dlt * f; moving = true; } else ptr[k] = ptr['t' + k]; });
    paint();
    if (moving) { lastT = now; kick(); } else lastT = 0;
  }
  function play() { if (!L) return; T.t = 0; T.playing = true; lastT = 0; hero.classList.remove('is-hot'); ptr.thot = 0; kick(); }
  function finished() { T.t = T.dur; T.playing = false; kick(); }
  window.__hero = { play: play, seek: function (t) { T.playing = false; T.t = clamp(t, 0, T.dur); kick(); }, state: function () { return { t: T.t, dur: T.dur, playing: T.playing, flat: flat, live: !!stage, type: root.getAttribute('data-type'), layout: L && { two: L.two, phone: L.phone, rest: L.rest, em: L.em } }; } };      // for the test sheets

  function layout(gently) {      // gently: the strokes are made over several frames (the first visit); the promise says when they are in
    var W = hero.clientWidth, H = hero.clientHeight, pending = Promise.resolve(); if (!W || !H) return pending;
    L = measure(gently); plan();
    L.lines.forEach(function (ln) { if (ln.later) pending = pending.then(ln.later); });
    ink.width = Math.round(W * L.dpr); ink.height = Math.round(H * L.dpr); inkKey = '';
    if (stage) stage.size(W, H + L.up);
    var r = L.rest, side = LEN * 1.5 * r.S, a = r.head * Math.PI / 180, canon = L.phone ? 14 : 60;      // the still, for where there is no WebGL
    stillBox.classList.toggle('is-b', L.phone);
    stillBox.style.cssText = 'width:' + side.toFixed(1) + 'px;height:' + side.toFixed(1) + 'px;transform:translate(' + (r.x + Math.cos(a) * REACH * r.S / 2 - side / 2).toFixed(1) + 'px,' + (r.y + Math.sin(a) * REACH * r.S / 2 - side / 2).toFixed(1) + 'px) rotate(' + (r.head - canon).toFixed(1) + 'deg)';
    return pending;
  }
  /* the pointer: the light on the stroke follows it, the lipstick turns a little under it, and lifts when it is about to be picked up */
  function over(e) {
    if (!L || T.playing) return false; var b = hero.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top, r = L.rest, a = r.head * Math.PI / 180;
    var dx = Math.cos(a), dy = Math.sin(a), t = clamp((x - r.x) * dx + (y - r.y) * dy, -r.S * .4, LEN * r.S), px = r.x + dx * t - x, py = r.y + dy * t - y;
    return px * px + py * py < r.S * r.S * 1.25;
  }
  if (!still) {
    hero.addEventListener('pointermove', function (e) {
      if (e.pointerType === 'touch') return; var b = hero.getBoundingClientRect();
      ptr.tx = clamp((e.clientX - b.left) / b.width * 2 - 1, -1, 1); ptr.ty = clamp((e.clientY - b.top) / b.height * 2 - 1, -1, 1);
      var hot = over(e) && !(e.target.closest && e.target.closest('button, a')); ptr.thot = hot ? 1 : 0; hero.classList.toggle('is-hot', hot); kick();
    });
    hero.addEventListener('pointerleave', function () { ptr.thot = 0; hero.classList.remove('is-hot'); kick(); });
    hero.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('button, a')) return; if (over(e)) play(); });      // pick the lipstick up and it draws the stroke again
  }

  function goFlat(why) {
    if (flat) return; flat = true; stage = null; root.classList.add('flat'); glc.classList.remove('is-on');
    if (why && window.console) console.info('Lipstick: still version (' + why + ')');
  }
  var wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  var loaded = new Promise(function (r) { if (doc.readyState === 'complete') r(); else window.addEventListener('load', r); });
  function titleFonts() { return Promise.all(words.map(function (el) { return doc.fonts.load(fontOf(el).css, el.textContent); }).concat([doc.fonts.load('600 40px Outfit', 'm.')])).catch(function () {}); }      // the chosen lettering, and the weight of the mark on the lipstick
  var fontsReady = doc.fonts && doc.fonts.load ? Promise.race([titleFonts(), wait(2400)]) : Promise.resolve();
  var warming = Promise.race([Promise.resolve().then(warmBoard), wait(2600)]);      // started as soon as this script has built the board's tiles, so it is part of the page's first paint
  var ok = !!window.WebGL2RenderingContext && !/[?&]flat\b/.test(qs);
  if (!ok) goFlat(window.WebGL2RenderingContext ? 'asked for' : 'no WebGL 2');
  // three.js itself is evaluated while the page loads (the module script in the head). The lipstick is built once the type is in, in small slices.
  var staging = !ok ? Promise.resolve(null) : Promise.all([import('./stage.js'), fontsReady]).then(function (r) { return wait(0).then(function () { return r[0]; }); }).then(function (m) {      // (fetched at once; built when the type is in and the layout is known)
    return m.init({ canvas: glc, host: hero, head: L ? L.rest.head : 60, small: window.matchMedia && window.matchMedia('(max-width: 760px)').matches, lost: function () { goFlat('the graphics context was lost'); } });
  }).catch(function (e) { var none = /no WebGL/.test(e && e.message); if (!none && window.console) console.error(e); goFlat(none ? 'no WebGL 2' : 'the lipstick failed to load'); return null; });
  function arrive(st) { if (!st || flat) return; stage = st; window.__stage = st; if (L) st.size(L.W, L.H + L.up); paint(); glc.classList.add('is-on'); }

  fontsReady.then(function () { return layout(!(still || flat)); }).then(function () {
    coverSwatch();
    if ('ResizeObserver' in window) { var rz = 0, seen = false; new ResizeObserver(function () { if (!seen) { seen = true; return; } clearTimeout(rz); rz = setTimeout(function () { var was = T.playing; layout(); if (!was) T.t = T.dur; kick(); }, 140); }).observe(hero); }
    if (still || flat) { finished(); staging.then(function (st) { arrive(st); }); return; }
    // the stroke waits for the lipstick, but not for long: if it is slow to arrive the stroke is drawn without it and it is laid in place afterwards
    var began = false, begin = function () { if (began) return; began = true; requestAnimationFrame(play); };
    Promise.all([staging, loaded, warming]).then(function (r) { if (!began) { arrive(r[0]); if (flat) { began = true; finished(); } else begin(); } else arrive(r[0]); ahead(); });
    loaded.then(function () { return wait(2600); }).then(begin);
  });

  /* The first time the browser paints the board it has to make ready every effect the tiles use (soft shadows on rounded tiles,
     gradients, the blended portrait, clipped photographs). On a cold visit that cost one long frame at the first scroll. So, before
     the lipstick moves, the board's pictures are decoded and a small, all but invisible copy of the board is painted once inside
     the first screen and then taken away. The copy is inert: no ids, no hooks, no clips. */
  function warmBoard() {
    var board = $('.bento'); if (!board || !board.cloneNode) return Promise.resolve();
    var w = doc.createElement('div'), c = board.cloneNode(true), r = board.getBoundingClientRect();
    $$('video', c).forEach(function (v) { v.parentNode.removeChild(v); });
    [c].concat($$('*', c)).forEach(function (e) { e.removeAttribute('id'); [].slice.call(e.attributes).forEach(function (a) { if (a.name.indexOf('data-') === 0 || a.name === 'for' || a.name === 'name') e.removeAttribute(a.name); }); });
    $$('img', c).forEach(function (im) { im.loading = 'eager'; });
    w.setAttribute('aria-hidden', 'true'); w.inert = true; c.style.padding = '0'; c.style.margin = '0';
    w.style.cssText = 'position:absolute;left:0;top:0;z-index:0;width:' + Math.round(r.width) + 'px;height:' + Math.round(Math.min(r.height, 1400)) + 'px;transform-origin:0 0;transform:scale(.2);opacity:.02;pointer-events:none;overflow:hidden;contain:strict';
    w.appendChild(c); hero.appendChild(w);      // now, so it is part of the page's very first paint
    var imgs = $$('img', board).map(function (im) { im.loading = 'eager'; return im.decode ? im.decode().catch(function () {}) : null; });
    return Promise.all(imgs).then(function () { return new Promise(function (done) {
      requestAnimationFrame(function () { requestAnimationFrame(function () { setTimeout(function () { hero.removeChild(w); done(); }, 90); }); });
    }); });
  }
  /* the two clips are started once and paused, well after the stroke is down, so their players exist before they scroll into view (starting one cost a long frame at the first scroll) */
  function ahead() { setTimeout(function () {
    var vids = $$('.bento video');
    (function next() {
      var v = vids.shift(); if (!v) return;
      if (still || !v.paused) { v.preload = 'metadata'; setTimeout(next, 200); return; }
      v._warming = true; var pr = v.play();
      var done = function () { if (v._warming) { v._warming = false; if (!v._wanted) v.pause(); } setTimeout(next, 250); };
      if (pr && pr.then) pr.then(done, done); else setTimeout(done, 300);
    })();
  }, T.dur * 1000 + 500); }
  /* the free guide's stand-in cover carries one small stroke of the same lipstick */
  function coverSwatch() { $$('[data-cover-sw]').forEach(function (b) { if (b.firstChild) return; b.appendChild(makeStroke(330, 84, accent(), 9.4, .7)); }); }

  /* ---------- 3. The board ---------- */
  function playClip(v) { var p = v.play(); if (p && p.catch) p.catch(function () {}); }
  // the services strip: one panel open at a time
  var strip = $('[data-strip]'), panels = $$('.svc', strip);
  function open(p, focusCard) {
    if (p.classList.contains('is-on')) return;
    panels.forEach(function (o) {
      var on = o === p; o.classList.toggle('is-on', on); $('.svc-tab', o).setAttribute('aria-expanded', String(on));
      var v = $('video', o); if (v) { if (on && !still) playClip(v); else v.pause(); }
    });
    if (focusCard) { var b = $('.svc-card .b', p); if (b) b.focus({ preventScroll: true }); }
  }
  panels.forEach(function (p) {
    $('.svc-tab', p).addEventListener('click', function (e) { e.stopPropagation(); open(p, e.detail === 0); });
    p.addEventListener('click', function () { open(p); });
    p.addEventListener('pointermove', function (e) {      // (movement, not arrival: a panel that slides under a still pointer must not open itself)
      if (e.pointerType !== 'mouse' || !(e.movementX || e.movementY) || p.classList.contains('is-on') || p._wait) return;
      p._wait = setTimeout(function () { p._wait = 0; open(p); }, 110);
    });
    p.addEventListener('pointerleave', function () { clearTimeout(p._wait); p._wait = 0; });
  });
  /* the wedding palette: each pan is one way to book her for a wedding or a group. The prices are hers (homework rows 13-33),
     read from content.js (wedding and its packages), so they move with it. Pressing a pan shows what it is,
     and the button then opens the group quote with that option already set. */
  var WD = M.wedding, PK = WD.packages, trial = svc('bridal-trial');
  var brideBoth = WD.bride.makeup + WD.bride.hair - Math.round((WD.bride.makeup + WD.bride.hair) * M.comboOff), partyTotal = brideBoth + 3 * WD.person.both - Math.round(3 * WD.person.both * WD.groupOff);
  var OPTIONS = [      // set: what the group quote is opened with, so the price on the pan is the total that quote shows (before travel)
    { id: 'bride', name: 'Bride only', tag: 'Bride only', say: 'bride only', shade: '#b5475f', finish: 'satin', line: 'Your makeup on the day. Add hair in the quote if you want it. I come to you.',
      price: money(WD.bride.makeup) + ', makeup', set: { bride: 'makeup', type: 'wedding' } },
    { id: 'party', name: 'Bride and party', tag: 'With party', say: 'bride and party', shade: '#dba198', finish: 'satin', line: 'You and three people getting ready with you, hair and makeup, on one schedule.',
      price: money(partyTotal) + ' for you and three', set: { bride: 'both', both: 3, type: 'wedding' } },
    { id: 'multi', name: 'South Asian multi-day', tag: 'Multi-day', say: 'South Asian multi-day', shade: '#c79a5e', finish: 'shimmer', line: 'Mehndi, nikkah, shaadi, walima: a look and a plan for each event, when you book me for ' + PK.multi.events + ' events.',
      price: money(PK.multi.perEvent) + ' an event', set: { bride: 'makeup', type: 'wedding' } },
    { id: 'trial', name: 'Trial run', tag: 'Trial run', say: 'a trial run', shade: '#e6c9b3', finish: 'matte', line: trial.blurb,
      price: money(trial.studio), book: 'bridal-trial' },
    { id: 'guests', name: 'Family and guests', tag: 'Family and guests', say: 'family and guests', shade: '#8f5566', finish: 'satin', line: 'Mothers, sisters, guests: makeup for two. No bride needed.',
      price: money(2 * WD.person.makeup - Math.round(2 * WD.person.makeup * WD.groupOff)) + ' for two', set: { bride: null, makeup: 2, type: 'group' } }
  ];
  var palBox = $('[data-pal]'), wedInfo = $('.wed-info'), wedBtn = $('[data-wed-quote]'), pans = [], wedSel = -1;
  /* pressed powder, seen from above: a fine weave from the press, a little mottling, grain; the shimmer pan carries flecks */
  function panTexture(cv, hex, finish, sd) {
    var r = cv.getBoundingClientRect(), d = Math.min(window.devicePixelRatio || 1, 2), w = Math.round(r.width * d), h = Math.round(r.height * d); if (w < 8 || h < 8 || (cv.width === w && cv.height === h)) return;
    cv.width = w; cv.height = h; var g = cv.getContext('2d'), img = g.createImageData(w, h), dd = img.data, c = hexRgb(hex), x, y, i, u, v, lt, add;
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
      u = x / d; v = y / d; i = (y * w + x) * 4;
      lt = 1 + (h2(x * 1.7 + sd, y * 1.3) - .5) * (finish === 'matte' ? .09 : .06) + (n2(u / 13 + sd, v / 13) - .5) * .1 + Math.sin((u + v) * 1.7) * Math.sin((u - v) * 1.7) * .03 + .07 - .13 * (y / h) - .05 * (x / w);
      add = finish === 'shimmer' && h2(Math.floor(x / 1.4) * 1.7 + sd * 7, Math.floor(y / 1.4) * 2.3) > .972 ? 62 : finish === 'satin' ? 8 * Math.exp(-Math.pow((v / (h / d) - .34) / .2, 2)) : 0;
      dd[i] = clamp(c[0] * lt + add, 0, 255); dd[i + 1] = clamp(c[1] * lt + add * .94, 0, 255); dd[i + 2] = clamp(c[2] * lt + add * .82, 0, 255); dd[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
  }
  function pickPan(k, quiet) {
    if (k === wedSel) return; wedSel = k; var o = OPTIONS[k];
    pans.forEach(function (b, i) { b.setAttribute('aria-checked', String(i === k)); b.tabIndex = i === k ? 0 : -1; });
    $('[data-wed-name]').textContent = o.name; $('[data-wed-price]').textContent = o.price; $('[data-wed-line]').textContent = o.line;
    wedBtn.textContent = o.book ? 'Book ' + o.say : 'Get a quote for ' + o.say;
    if (!quiet) { wedInfo.classList.remove('is-fresh'); void wedInfo.offsetWidth; wedInfo.classList.add('is-fresh'); }
  }
  if (palBox) {
    OPTIONS.forEach(function (o, k) {
      var b = doc.createElement('button'); b.type = 'button'; b.className = 'pan'; b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', 'false'); b.setAttribute('aria-label', o.name + ', ' + o.price); b.style.setProperty('--shade', o.shade);
      b.innerHTML = '<span class="pan-well"><canvas aria-hidden="true"></canvas><i class="pan-press" aria-hidden="true"></i></span><span class="pan-name" aria-hidden="true">' + o.tag + '</span>';
      b.addEventListener('click', function () { pickPan(k); });
      palBox.appendChild(b); pans.push(b);
    });
    palBox.addEventListener('keydown', function (e) {      // a radio group: the arrows move the choice
      var step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0; if (!step) return;
      e.preventDefault(); var k = (wedSel + step + pans.length) % pans.length; pickPan(k); pans[k].focus();
    });
    pickPan(0, true);
    var texture = function () { pans.forEach(function (b, k) { panTexture($('canvas', b), OPTIONS[k].shade, OPTIONS[k].finish, 3.7 + k * 5.3); }); };
    if ('ResizeObserver' in window) new ResizeObserver(function () { (window.requestIdleCallback || setTimeout)(texture); }).observe(palBox); else setTimeout(texture, 300);
    /* the quote panel is app.js's and is not changed: once it is open, its own controls are set to the chosen option (bride or not and what she is having, how many others), and the option is written into the note */
    wedBtn.addEventListener('click', function () {
      var o = OPTIONS[wedSel];
      if (o.book) { if (Muses.openBooking) Muses.openBooking(o.book, { opener: wedBtn }); return; }      // the trial is a slot she can simply book
      if (!Muses.openQuote) return; Muses.openQuote('group', wedBtn);
      setTimeout(function () {
        var d = $('dialog[open]'), f = d && $('.est-form', d), fire = function (el, t) { el.dispatchEvent(new Event(t, { bubbles: true })); }; if (!d) return;
        if (f) {
          var br = f.elements.bride, kind = o.set.bride && $('input[name="brideSvc"][value="' + o.set.bride + '"]', f); if (br && br.checked !== !!o.set.bride) br.click(); if (kind && !kind.checked) kind.click();
          ['both', 'makeup', 'hair'].forEach(function (key) { var out = f.elements['n_' + key], want = o.set[key] || 0, guard = 0, btn; if (!out) return;
            while (Number(out.value) !== want && guard++ < 14) { btn = $('[data-step="' + (want > Number(out.value) ? 1 : -1) + '"][data-k="' + key + '"]', f); if (!btn) break; btn.click(); } });
        }
        var ty = $('#inq-type', d), nt = $('#inq-notes', d);
        if (ty) { ty.value = o.set.type; fire(ty, 'change'); }
        if (nt && (!nt.value || /^Option: /.test(nt.value))) { nt.value = 'Option: ' + o.name + '. '; fire(nt, 'input'); }
      }, 90);
    });
  }
  // the guides: a tap lifts a cover and shows its price (hover and focus do the same in the stylesheet)
  var guides = $('[data-guides]');
  if (guides) guides.addEventListener('click', function (e) {
    var li = e.target.closest('li'); if (!li || li.classList.contains('is-free') || e.target.closest('[data-buy], a')) return; var c = $('.cv', li), up = !li.classList.contains('is-up');
    $$('li:not(.is-free)', guides).forEach(function (o) { o.classList.remove('is-up'); $('.cv', o).setAttribute('aria-expanded', 'false'); });
    if (up) { li.classList.add('is-up'); c.setAttribute('aria-expanded', 'true'); }
  });
  // the clips run only while they are on screen; the class clip has a pause button; under reduced motion they stay still
  var clip = $('[data-clip]'), toggle = $('[data-clip-toggle]'), userPaused = still;
  function setToggle() { if (!toggle || !clip) return; toggle.classList.toggle('is-paused', clip.paused); toggle.setAttribute('aria-label', clip.paused ? 'Play the video' : 'Pause the video'); }
  if (clip && toggle) { clip.addEventListener('play', setToggle); clip.addEventListener('pause', setToggle); setToggle();
    toggle.addEventListener('click', function () { if (clip.paused) { userPaused = false; playClip(clip); } else { userPaused = true; clip.pause(); } }); }
  if ('IntersectionObserver' in window) {
    var vio = new IntersectionObserver(function (es) { es.forEach(function (e) {
      var v = e.target; v._wanted = e.isIntersecting && !still; if (!e.isIntersecting) { if (!v._warming) v.pause(); return; }
      if (still) return;
      if (v === clip) { if (!userPaused) playClip(v); } else if (v.closest('.svc').classList.contains('is-on')) playClip(v);
    }); }, { threshold: .2 });
    $$('.bento video').forEach(function (v) { vio.observe(v); });
    var sentinel = doc.createElement('i'); sentinel.style.cssText = 'position:absolute;top:0;left:0;width:1px;height:24px;pointer-events:none'; doc.body.insertBefore(sentinel, doc.body.firstChild);
    new IntersectionObserver(function (es) { $('[data-top]').classList.toggle('is-stuck', !es[0].isIntersecting); }).observe(sentinel);
  }

  /* ---------- 4. The free guide, offered ----------
     At the top (the bar), in the hero, first among the guides, and in the confirmation after a booking or a group quote. Everything uses the sign-up that already exists (Muses.openSignup and its newsletter hook). Nothing is sent
     that the visitor did not ask for. Once they have the guide, the offers stop. */
  function hasGuide() { return store.get('muses.guide') === '1' || (Muses.submit && Muses.submit.log || []).some(function (r) { return r.hook === 'newsletter'; }); }
  function gotGuide() { store.set('muses.guide', '1'); root.classList.add('no-bar'); $$('.guide-offer').forEach(function (o) { if (!o._sent) o.remove(); }); }
  // the bar at the top
  var barX = $('[data-guidebar-x]'); if (barX) barX.addEventListener('click', function () { store.set('muses.guidebar', '0'); root.classList.add('no-bar'); });
  // app.js names its sign-up panel after the basics guide; on this page it is the soft glam guide
  var NAME = 'Free soft glam guide (PDF)';
  function dress(dlg) {
    var t = $('.panel-title', dlg); if (t && /basics guide/i.test(t.textContent)) t.textContent = NAME;
    $$('[data-signup]', dlg).forEach(function (b) { if (/basics guide/i.test(b.textContent)) b.textContent = 'Get my free soft glam guide (PDF)'; });
  }
  // after a booking or a group quote: the confirmation offers the guide, once, unless they already have it
  function offer(done) {
    if (!done || done._offered || hasGuide()) return; done._offered = true;
    var own = $('[data-signup]', done); if (own) return;      // the confirmation already carries the way to it (renamed above)
    var log = (Muses.submit && Muses.submit.log) || [], last = log[log.length - 1], email = last && last.payload && (last.payload.email || (last.payload.contact || {}).email) || '';
    var box = doc.createElement('div'); box.className = 'guide-offer';
    box.innerHTML = '<b>While you are here: my free soft glam guide (PDF)</b><p>The handful of steps I teach everyone first.</p>' +
      (email ? '<button type="button" class="b b--sm" data-offer-send>Get the guide with ' + email.replace(/[&<>"]/g, '') + '</button>' : '<button type="button" class="b b--sm" data-signup>Get the guide</button>') +
      '<p class="fine">Instant download, free. I may send occasional notes. Unsubscribe any time.</p>';
    done.appendChild(box);
    var send = $('[data-offer-send]', box);
    if (send) send.addEventListener('click', function () { box._sent = true; Muses.submit('newsletter', { email: email, name: (last.payload.name || (last.payload.contact || {}).name || ''), sort: 'book' }).then(function () { box.innerHTML = '<b>Here is your guide.</b>' + (((window.MUSES||{}).brand||{}).guideUrl ? '<p><a class="b b--sm" href="' + window.MUSES.brand.guideUrl + '" download target="_blank" rel="noopener">Download the guide (PDF)</a></p>' : ''); gotGuide(); }); });
  }
  if (window.MutationObserver) new MutationObserver(function () {
    $$('dialog[open]').forEach(function (dlg) {
      dress(dlg);
      offer($('.done', dlg)); var inq = $('.inq-done', dlg); if (inq && !inq.hidden) offer(inq);
      var su = $('.signup-done', dlg); if (su && !su.hidden) gotGuide();
    });
    if (!$('dialog[open]') && hasGuide() && store.get('muses.guide') !== '1') gotGuide();
  }).observe(doc.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['open', 'hidden'] });

  // the pop-up: the same sign-up, offered once, a few seconds in. It never comes back after it has been shown, or once they have the guide.
  setTimeout(function () {
    if (hasGuide() || store.get('muses.popup') === '1' || $('dialog[open]') || !Muses.openSignup) return;
    store.set('muses.popup', '1'); Muses.openSignup('guide', {});
  }, 9000);

  // kind words: real reviews only, from content.js (M.reviews). The section stays hidden until there are three or more.
  var revBox = $('[data-reviews]'), revGrid = $('[data-rev-grid]');
  if (revBox && revGrid && M.reviews && M.reviews.length >= 3) {
    var esc2 = function (t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
    revGrid.innerHTML = M.reviews.map(function (r) { return '<blockquote class="rev"><p>\u201C' + esc2(r.text) + '\u201D</p><cite>' + esc2(r.who) + (r.what ? ', ' + esc2(r.what) : '') + '</cite></blockquote>'; }).join('');
    revBox.hidden = false;
  }

  /* ---------- 5. Small things ---------- */
  doc.addEventListener('click', function (e) {
    var t = e.target.closest ? e.target.closest('[data-quote],a[href^="#"],a[href$="index.html#weddings"]') : null; if (!t) return;
    if (t.hasAttribute('data-quote')) { e.preventDefault(); if (Muses.openQuote) Muses.openQuote(t.getAttribute('data-quote') || null, t); return; }
    var href = t.getAttribute('href');
    if (href.charAt(0) === '#') {                    // in-page links: scrolled to smoothly, and the address keeps the hash
      var to = href.length > 1 ? doc.getElementById(href.slice(1)) : null; if (!to && href !== '#top') return;
      e.preventDefault(); (to || doc.body).scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'start' });
      try { history.replaceState(null, '', location.pathname + location.search + href); } catch (err) {}
      if (to && t.classList.contains('w-skip')) { to.setAttribute('tabindex', '-1'); to.focus({ preventScroll: true }); }
      return;
    }
    // inside the slot picker, "start with the estimator" points at the old home page: here it opens the group quote
    e.preventDefault(); e.stopPropagation(); if (Muses.openQuote) Muses.openQuote('group', null);
  }, true);


})();
