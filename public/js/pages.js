/* ==========================================================================
   Muses by Muz: the other pages, in the world of the home page. Loads after js/app.js.
     learn.html      <main data-page="learn">
     today.html      <main data-page="today">
     product-*.html  <main data-page="product" data-product="<slug>">

   Each page is a few screens, not a long scroll: the depth is behind a control
   (the stairs on Learn, the folds on Today, the pages you turn
   on a guide). Each opens with one moment from the home page's world: a still
   plate of the real stage with that page's pan in the light, a swipe of its
   pigment, and loose grains that cross the screen once and are gone. Nothing
   on a page waits for that moment or needs it.

   Content comes from data/content.js (MUSES),
   data/learn.js (MUSES_LEARN, MUSES_PRODUCTS) and data/today.js (MUSES_TODAY).
   Nothing here sends data anywhere. Buying, booking and signing up all go
   through the shared controls in app.js (data-buy, data-book, data-signup),
   which end at Muses.submit.
   ========================================================================== */
(function () {
  'use strict';

  var M = window.MUSES || {}, Mu = window.Muses, doc = document, root = doc.documentElement;
  if (!Mu) return;
  var PHOTOS = 'assets/photos/web/';
  var money = function (n) { return n ? Mu.money(n) : 'Free'; };
  var reduced = (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) || /[?&]still\b/.test(location.search);
  var phone = window.matchMedia && window.matchMedia('(max-width: 760px)').matches;

  function $(sel, ctx) { return (ctx || doc).querySelector(sel); }
  function $all(sel, ctx) { return Array.prototype.slice.call((ctx || doc).querySelectorAll(sel)); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function concept(note) { return ' data-concept="' + esc(note) + '"'; }
  function hours(m) { if (m < 60) return m + ' minutes'; var h = Math.floor(m / 60), r = m % 60; return h + (h === 1 ? ' hour' : ' hours') + (r ? ' ' + r + ' minutes' : ''); }
  function lower(s) { return s.charAt(0).toLowerCase() + s.slice(1); }
  /* Service prices are shown the way the home page shows them: a short "from $X" with the time.
     The detail is in the slot picker, and in the home page's quote panel when app.js exposes one. */
  function fromLine(s) { return s.studio === 0 ? 'Free, ' + hours(s.minutes) : 'From ' + money(s.studio) + ', ' + hours(s.minutes); }
  function quoteLink(id) { return typeof Mu.openQuote === 'function' ? '<button type="button" class="linkbtn" data-quote="' + (id || '') + '">Get a quote</button>' : ''; }

  /* ---------- the world's chrome: the inner label and the footer leaflet ----------
     The seven pans of the compact, as on the home page. On these pages the line printed
     under the pans is the way back to each of them. */
  var PANS = [
    { id: 'soft-glam', name: 'soft glam', href: 'index.html#services' },
    { id: 'events', name: 'events and prom', href: 'index.html#services' },
    { id: 'hair', name: 'hair', href: 'index.html#services' },
    { id: 'bridal', name: 'bridal', href: 'index.html#weddings' },
    { id: 'learn', name: 'learn from me', href: 'learn.html' },
    { id: 'about', name: 'about me', href: 'index.html#about' }
  ];
  function labelHtml(current) {
    return '<nav class="w-label p-label" aria-label="Shades">' + PANS.map(function (p) {
      return '<a href="' + p.href + '" data-pan="' + p.id + '"' + (p.id === current ? ' aria-current="true"' : '') + '><i></i>' + p.name + '</a>';
    }).join('') + '<a href="index.html#services" data-book class="p-label-book">how to book</a></nav>';
  }
  function footerHtml() {
    var b = M.brand || {}, L = M.links || {};
    return '<footer class="w-blazer w-foot p-foot" id="policies"><div class="w-wrap">' +
      '<div class="p-foot-folds">' +
        '<details class="w-fold"><summary>Good to know: retainers, paying, travel</summary><div class="w-leaflet"><div data-render="policies"></div></div></details>' +
        '<details class="w-fold"><summary>Questions people ask me</summary><div class="w-leaflet"><div data-render="faq"></div></div></details>' +
      '</div>' +
      '<div class="w-foot-top">' +
        '<div><a class="w-mark" href="index.html" aria-label="Muses by Muz, home"><b>m.</b></a><p>' + esc(b.locationLine || 'Houston') + '.</p></div>' +
        '<ul><li><a href="index.html#services">Soft glam, events and hair</a></li><li><a href="index.html#weddings">Bridal and groups</a></li>' +
          '<li><a href="learn.html">Learn from me</a></li><li><a href="product-soft-glam-101.html">Soft Glam 101</a></li></ul>' +
        '<ul><li><a href="' + esc(L.instagram) + '" rel="noopener" target="_blank">Instagram<span>' + esc(b.handle) + '</span></a></li>' +
          '<li><a href="' + esc(L.tiktok) + '" rel="noopener" target="_blank">TikTok<span>' + esc(b.handle) + '</span></a></li>' +
          '<li><a href="' + esc(L.portal) + '" rel="noopener" target="_blank">Client portal<span>for booked clients</span></a></li>' +
          '<li><button type="button" class="linkbtn" data-signup>Free basics guide</button></li></ul>' +
        '<p><button type="button" class="w-btn" data-book>Book a slot</button></p>' +
      '</div>' +
      '<div class="w-foot-base"><p class="w-fine">&copy; Muses by Muz, Houston</p>' +
        '<button type="button" class="switch" role="switch" aria-checked="false" data-concept-switch><span class="switch-track" aria-hidden="true"><span class="switch-dot"></span></span>Concept notes</button></div>' +
    '</div></footer>';
  }

  /* ---------- the opening moment ----------
     The brush stroke is the same drawing the home page uses when it lays the stage flat
     (home.js, strokeMask): bristle lines across a 600 x 500 field, used as a mask. */
  function strokeMask(seed) {
    try {
      var c = doc.createElement('canvas'); c.width = 600; c.height = 500;
      var g = c.getContext('2d'), r = function () { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
      g.strokeStyle = '#000'; g.lineCap = 'round';
      for (var i = 0; i < 150; i++) {
        var v = i / 149, d = Math.abs(v - .5) * 2, y = 30 + v * 440 + (r() - .5) * 4;
        var x0 = 22 + d * d * 46 + r() * 22, x1 = 590 - d * d * 70 - r() * r() * 190;
        g.lineWidth = 6.5 + r() * 3; g.beginPath(); g.moveTo(x0, y); g.bezierCurveTo(200, y - 9, 400, y + 7, x1, y - 3); g.stroke();
      }
      return c.toDataURL();
    } catch (e) { return ''; }
  }
  function swipes(ctx) {
    $all('.w-swipe', ctx).forEach(function (el, i) {
      var m = strokeMask(7 + i * 13 + (el.getAttribute('data-seed') | 0));
      if (m) el.style.setProperty('--mask', 'url(' + m + ')');
    });
  }
  /* The pigment of an element: its --c (a world.css token, or a mix of two), as numbers the canvas can draw with. */
  function shadeOf(el, g) {
    var i = doc.createElement('i'); i.style.cssText = 'position:absolute;width:0;height:0;background-color:var(--c, currentColor)'; el.appendChild(i);
    var col = getComputedStyle(i).backgroundColor; el.removeChild(i);
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, 1, 1); g.fillStyle = col; g.fillRect(0, 0, 1, 1);
    var d = g.getImageData(0, 0, 1, 1).data; g.clearRect(0, 0, 1, 1); g.restore();
    return [d[0], d[1], d[2]];
  }
  /* Loose pigment: grains leave the pan (or the edge of the screen), cross to whatever carries
     data-sweep, and fall away. One pass, then the canvas is removed. Skipped under reduced motion. */
  function sweep(hero) {
    var to = $('[data-sweep]', hero); if (!to || reduced || !window.requestAnimationFrame) return;
    var c = doc.createElement('canvas'), g = c.getContext && c.getContext('2d'); if (!g) return;
    c.className = 'p-grains'; c.setAttribute('aria-hidden', 'true'); hero.appendChild(c);
    var hr = hero.getBoundingClientRect(), tr = to.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 2);
    var W = hr.width, H = Math.min(hr.height, window.innerHeight * 1.2);
    c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); c.style.height = H + 'px'; g.scale(dpr, dpr);
    var from = (hero.getAttribute(phone ? 'data-from-phone' : 'data-from') || '-.06,.08,.06,.3').split(',').map(Number);
    var tx = tr.left - hr.left, ty = tr.top - hr.top, rgb = shadeOf(to, g);
    var N = phone ? 420 : 950, P = [], seed = 11, r = function () { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (var i = 0; i < N; i++) {
      var u = r(), v = r(), k = .78 + r() * .5;
      var ex = tx + (-.05 + u * u * .2) * tr.width, ey = ty + (.06 + v * .88) * tr.height;      // the near end of the stroke only: never over the photograph
      var sx = (from[0] + r() * from[2]) * W, sy = (from[1] + r() * from[3]) * H;
      P.push({ sx: sx, sy: sy, ex: ex, ey: ey, cx: (sx + ex) / 2 + (r() - .5) * 120, cy: Math.min(sy, ey) - 40 - r() * 170,
        d: u * .34 + r() * .12, s: (.7 + r() * r() * 1.9), f: .5 + r(), dx: (r() - .3) * 60,
        col: 'rgb(' + Math.min(255, Math.round(rgb[0] * k + 14)) + ',' + Math.min(255, Math.round(rgb[1] * k + 12)) + ',' + Math.min(255, Math.round(rgb[2] * k + 10)) + ')' });
    }
    var t0 = null, DUR = 3000;
    function frame(now) {
      if (t0 == null) t0 = now;
      var t = (now - t0) / DUR; g.clearRect(0, 0, W, H);
      for (var i = 0; i < N; i++) {
        var p = P[i], a = (t - p.d) / .42; if (a <= 0) continue;
        var x, y, al = 1;
        if (a < 1) { var e = a * a * (3 - 2 * a), q = 1 - e; x = q * q * p.sx + 2 * q * e * p.cx + e * e * p.ex; y = q * q * p.sy + 2 * q * e * p.cy + e * e * p.ey; al = Math.min(1, a * 5); }
        else { var b = (a - 1) / .55; if (b >= 1) continue; x = p.ex - Math.abs(p.dx) * b * .5; y = p.ey + b * b * 120 * p.f; al = (1 - b) * (1 - b); }
        g.globalAlpha = al * .9; g.fillStyle = p.col; g.beginPath(); g.arc(x, y, p.s, 0, 6.2832); g.fill();
      }
      if (t < 1.35) requestAnimationFrame(frame); else if (c.parentNode) c.parentNode.removeChild(c);
    }
    requestAnimationFrame(frame);
  }

  /* silent loops: only while on screen, never by themselves under reduced motion, with a pause control */
  function loops(ctx) {
    $all('.w-loop', ctx).forEach(function (box) {
      var v = $('video', box), btn = $('[data-loop]', box), paused = reduced; if (!v) return;
      function play() { v.muted = true; var p = v.play(); if (p && p.catch) p.catch(function () { /* the poster stays */ }); }
      function sync() { if (btn) btn.textContent = v.paused ? 'Play' : 'Pause'; }
      v.addEventListener('play', sync); v.addEventListener('pause', sync);
      if (btn) btn.addEventListener('click', function () { paused = !v.paused; if (paused) v.pause(); else play(); });
      if (window.IntersectionObserver) new IntersectionObserver(function (en) { if (en[0].isIntersecting) { if (!paused) play(); } else v.pause(); }, { threshold: .25 }).observe(v);
      sync();
    });
  }
  function loopHtml(name, label, cls) {
    return '<div class="w-loop ' + (cls || '') + '"><video muted loop playsinline preload="none" poster="assets/video/' + name + '-poster.jpg" aria-label="' + esc(label) + '">' +
      '<source src="assets/video/' + name + '.mp4" type="video/mp4"></video><button type="button" class="w-loop-toggle" data-loop>Pause</button></div>';
  }
  /* a row of tabs you can walk with the arrow keys */
  function roving(list, sel, onPick) {
    list.addEventListener('keydown', function (e) {
      var tabs = $all(sel, list), i = tabs.indexOf(doc.activeElement), n = tabs.length, cols = +list.getAttribute('data-cols') || 0; if (i < 0) return;
      var j = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 :
        e.key === 'ArrowDown' ? i + (cols || 1) : e.key === 'ArrowUp' ? i - (cols || 1) : null;
      if (j == null) return; e.preventDefault();
      if (cols && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) { if (j < 0 || j >= n) return; } else j = (j + n) % n;
      onPick(j); tabs[j].focus();
    });
  }

  var P = {};

  /* ==========================================================================
     LEARN: the pan, the stairs, the class, one on one
     ========================================================================== */
  function creditTarget(key) {
    var s = Mu.service(key);
    return s ? { key: key, name: key === 'lesson' ? 'a one-on-one lesson' : s.name.toLowerCase(), short: s.name, price: s.studio } : null;
  }
  /* The steps in learning order (data/learn.js: path, then the artist branch). Prices from content.js. */
  function stepsData() {
    var L = window.MUSES_LEARN || {}, texts = L.rungs || {}, creditTo = L.creditTo || {};
    function one(key) {
      var r;
      if (key === 'signup') r = { kind: 'signup', name: 'Free basics guide', price: 0, who: 'For everyone' };
      else if (Mu.product(key)) { var p = Mu.product(key); r = { kind: 'product', name: p.name, price: p.price, who: p.audience, product: p }; }
      else { var s = Mu.service(key); if (!s) return null; r = { kind: 'service', name: key === 'lesson' ? 'One-on-one lesson' : s.name, price: s.studio, who: hours(s.minutes) + (s.onsite ? ', at my studio or yours' : ', at my studio'), service: s }; }
      r.key = key; r.what = texts[key] || ''; r.creditIn = [];
      return r;
    }
    var path = (L.path || ['signup', 'soft-glam-101', 'lesson']).map(one).filter(Boolean);
    var branch = (L.branch || ['pro-training']).map(one).filter(Boolean);
    branch.forEach(function (r, i) { r.branch = true; r.bi = i; });
    var all = path.concat(branch);
    all.forEach(function (r) {
      if (!r.product) return;
      var t = all.filter(function (x) { return x.key === creditTo[r.key]; })[0];
      if (t) t.creditIn.push({ name: r.name, amount: r.price });
    });
    return { path: path, branch: branch, all: all };
  }

  P.learn = function (main) {
    var L = window.MUSES_LEARN || {}, c = M.classLast || {}, cm = M.classMedia || {}, st = stepsData(), all = st.all;
    var fine = all.map(function (r, i) {
      return (i === st.path.length ? 'For artists: ' : '') + '<a href="#step-' + r.key + '">' + esc(r.name) + (r.price ? (r.service ? ', from ' : ', ') + money(r.price) : '') + '.</a>';
    }).join(' ');

    /* One step of the path: its pan, its number and its name. What it is comes first; the price is on the leaflet. */
    function stair(r, i) {
      return '<button type="button" role="tab" class="w-stair" id="stair-' + r.key + '" data-stair="' + i + '" data-depth="' + (r.branch ? r.bi + 3 : i) + '" aria-controls="step-panel" aria-selected="false" tabindex="-1" style="--i:' + (r.branch ? r.bi + 1 : i) + '">' +
        '<span class="w-stair-pan" aria-hidden="true"></span><span class="w-stair-n">' + (r.branch ? r.bi + 1 : i + 1) + '</span>' +
        '<span class="w-stair-name">' + esc(r.name) + '<small>' + esc(r.who) + '</small></span></button>';
    }
    function stepHtml(i) {
      var r = all[i], n = r.branch ? 'For artists, step ' + (r.bi + 1) + ' of ' + st.branch.length : 'Step ' + (i + 1) + ' of ' + st.path.length;
      var acts = '';
      if (r.kind === 'signup') acts = '<button type="button" class="btn btn-ink" data-signup>Send me the guide</button>';
      else if (r.kind === 'product') acts = '<button type="button" class="w-btn" data-buy="' + r.key + '">Buy for ' + money(r.price) + '</button><a class="w-link" href="product-' + r.key + '.html">See what is inside</a>';
      else acts = '<button type="button" class="w-btn" data-book="' + r.key + '">Book this</button><a class="w-link" href="#' + r.key + '">What we cover</a>' + quoteLink(r.key);
      var credit = r.creditIn.map(function (ci) {
        return '<span>Bought ' + esc(ci.name) + '? Its ' + money(ci.amount) + ' comes off.</span> ';
      }).join('');
      var prev = all[i - 1], next = all[i + 1];
      return '<p class="w-note">' + n + (r.key === 'soft-glam-101' ? '. Most people start here' : '') + '</p>' +
        '<div class="p-step-head">' + (r.product ? '<a class="p-step-cover" href="product-' + r.key + '.html" tabindex="-1" aria-hidden="true">' + Mu.coverHtml(r.product, '') + '</a>' : '') +
          '<div><h3 class="p-step-name" tabindex="-1">' + esc(r.name) + '</h3><p class="p-step-price price">' + (r.service ? '<small>from</small>' : '') + money(r.price) + '</p><p class="p-step-who">' + esc(r.who) + '</p></div></div>' +
        '<p class="p-step-what">' + esc(r.what) + '</p>' +
        (credit ? '<p class="w-fine p-step-credit">' + credit + '</p>' : '') +
        '<div class="p-acts">' + acts + '</div>' +
        '<p class="p-step-nav">' + (prev ? '<button type="button" class="linkbtn" data-step-go="' + (i - 1) + '">Back</button>' : '<span></span>') +
          (next ? '<button type="button" class="linkbtn" data-step-go="' + (i + 1) + '">Next: ' + esc(next.name) + '</button>' : '') + '</p>';
    }

    var facts = '<b>When:</b> ' + esc(c.when) + '. <b>Where:</b> ' + esc(c.where) + '. <b>Seats:</b> ' + esc(c.seats) + ', in person.';

    var duo = ['lesson', 'pro-training'].map(function (id) {
      var s = Mu.service(id); if (!s) return '';
      var pts = ((L.oneOnOne || {})[id] || []).map(esc).join('. ');
      var r = all.filter(function (x) { return x.key === id; })[0], ci = r && r.creditIn[0];
      return '<div class="w-shadecard p-one" id="' + id + '"><div class="head"><h3 class="w-h3">' + esc(s.name) + '</h3><p class="w-note">' + hours(s.minutes) + (s.onsite ? ', my studio or yours' : ', at my studio') + '</p></div>' +
        '<p>' + esc(s.blurb) + '</p>' +
        '<p class="w-fine">' + (pts ? '<span' + concept('Draft outline of the session. Correct to how you teach') + '>' + pts + '.</span> ' : '') +
          '<span>' + fromLine(s) + '. A 50% retainer holds the time, paid by Zelle or cash after we talk.</span>' +
          (ci ? ' <span>Bought ' + esc(ci.name) + '? Its ' + money(ci.amount) + ' comes off.</span>' : '') + '</p>' +
        '<div class="p-acts"><button type="button" class="w-btn" data-book="' + id + '">Book this</button>' + quoteLink(id) + '</div></div>';
    }).join('');
    var hl = Mu.service('hair-lesson');
    if (hl) duo += '<div class="w-shadecard p-one" id="hair-lesson"><div class="head"><h3 class="w-h3">' + esc(hl.name) + '</h3><p class="w-note">priced on request</p></div>' +
      '<p>' + esc(hl.blurb) + '</p>' +
      '<div class="p-acts">' + (typeof Mu.openQuote === 'function' ? '<button type="button" class="w-btn" data-quote="inquire:hair-lesson">Ask for a quote</button>' : '') + '</div></div>';

    main.innerHTML =
      '<section class="p-hero p-hero--plate w-umber" id="top" data-from=".1,.1,.2,.26" data-from-phone=".1,.01,.7,.14">' +
        '<div class="p-plate p-plate--learn" aria-hidden="true"></div>' +
        '<div class="w-wrap p-hero-in">' +
          '<div class="w-shadecard p-card"><div class="head"><h1 class="w-shade">learn from me</h1><p class="w-note">satin finish</p></div>' +
            '<p class="say">Three steps, from a free guide to two hours with me one on one, and one for artists. I teach hair one on one too.</p>' +
            '<p class="w-fine">' + fine + '</p>' +
            '<div class="p-acts"><button type="button" class="w-btn" data-book="lesson">Book a lesson</button><a class="w-link" href="#ladder">See the steps</a></div></div>' +
          '<figure class="p-look"><div class="w-swipe p-shade--learn" data-sweep><img src="' + PHOTOS + 'class-audience.jpg" alt="Seen over a guest\'s shoulder: Muznah at her masterclass with a palette in hand, beside the seated model" width="1067" height="1600" style="object-position:50% 22%"></div>' +
            '<figcaption class="w-fine"><b>My masterclass</b><span>' + esc(c.line) + '.</span></figcaption></figure>' +
        '</div>' + labelHtml('learn') +
      '</section>' +

      '<section class="p-sec w-curtain" id="ladder"><div class="w-wrap p-ladder">' +
        '<div class="p-ladder-main"><h2 class="w-h2">The steps, in the order I teach them</h2>' +
          '<p class="w-lede">Start wherever fits. Touch a step to see what it is.</p>' +
          '<div class="w-stairs" role="tablist" aria-orientation="vertical" aria-label="The steps">' + st.path.map(stair).join('') +
            '<p class="w-note w-stairs-tag" role="presentation">and for artists</p>' + st.branch.map(function (r, i) { return stair(r, st.path.length + i); }).join('') +
          '</div>' +
          '<p class="w-note p-ladder-now" aria-live="polite" data-ld-now></p></div>' +
        '<div class="w-leaflet p-step" role="tabpanel" id="step-panel"></div>' +
      '</div></section>' +

      '<section class="p-sec w-blazer" id="class"><div class="w-wrap p-teach">' +
        '<div class="p-class"><div class="p-class-media">' + loopHtml('class-loop-wide', cm.videoAlt || 'Muznah applying makeup to a seated model at the masterclass', 'p-class-loop') +
            '<figure class="w-print p-class-print"><img src="' + PHOTOS + 'class-table.jpg" width="1200" height="1600" loading="lazy" alt="A seat at the class from above: a blue workbook with the m. mark, a card, a sponge and a pen"></figure></div>' +
          '<div class="p-class-text"><p class="w-note">a past event</p><h2 class="w-h2">My masterclass</h2>' +
            '<p>In October I taught a room in Houston, in person. Honestly, a super amazing learning experience.</p>' +
            '<p class="w-ingredients">' + facts + '</p>' +
            '<div class="p-acts"><a class="w-btn" href="#one-on-one">Learn one on one</a></div></div></div>' +
        '<div class="p-ones" id="one-on-one"><h2 class="w-h2">One on one</h2><p class="p-ones-lede">Pick a time and send it to me. Once we have talked, half holds it, and we work on exactly what you need.</p>' + duo + '</div>' +
      '</div></section>' +

      '<section class="p-sec p-sec--short w-clay" id="guide"><div class="w-wrap p-guide">' +
        '<div><h2 class="w-h2">Not sure where to start?</h2><p class="w-lede">Take the free basics guide. Tell me what you are here for and I will send the right next step with it.</p></div>' +
        '<div class="w-leaflet p-guide-leaf"><h3 class="w-h3">The free basics guide</h3><div data-render="signup" data-kind="guide"></div></div>' +
      '</div></section>';

    var tabs = $all('.w-stair', main), panel = $('#step-panel', main), now = $('[data-ld-now]', main), cur = -1;
    function pick(i, focus) {
      if (i < 0 || i >= all.length) return;
      cur = i; var r = all[i];
      tabs.forEach(function (t, k) {
        var on = k === i; t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1;
        t.classList.toggle('is-now', on); t.classList.toggle('is-done', all[k].branch === r.branch ? k < i : false);
      });
      panel.setAttribute('aria-labelledby', 'stair-' + r.key);
      panel.innerHTML = stepHtml(i);
      now.textContent = r.branch ? 'The artist branch, step ' + (r.bi + 1) + ': ' + r.name + '.' : 'You are on step ' + (i + 1) + ' of ' + st.path.length + ': ' + r.name + '.';
      if (focus) { var h = $('.p-step-name', panel); if (h) h.focus({ preventScroll: true }); }
    }
    main.addEventListener('click', function (e) {
      var t = e.target.closest('.w-stair'), g = e.target.closest('[data-step-go]'), a = e.target.closest('a[href^="#step-"]');
      if (t) pick(+t.getAttribute('data-stair'));
      else if (g) pick(+g.getAttribute('data-step-go'), true);
      else if (a) toStep(a.getAttribute('href').slice(6), e);
    });
    roving($('.w-stairs', main), '.w-stair', pick);
    function toStep(key, e) {
      var i = all.map(function (r) { return r.key; }).indexOf(key); if (i < 0) return false;
      if (e) e.preventDefault();
      pick(i); $('#ladder', main).scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
      return true;
    }
    pick(1);       // Soft Glam 101: where most people start
    P.hash = function (id) { var m = /^(?:step|rung)-(.+)$/.exec(id); return m ? toStep(m[1]) : false; };
  };

  /* ==========================================================================
     TODAY: the page a QR card opens at a wedding or class. Phone first.
     ========================================================================== */
  P.today = function (main) {
    var T = window.MUSES_TODAY || {};
    // what went on the face today: her own list in data/today.js, step and product as she writes them
    var used = (T.used || []).map(function (u) {
      return '<li><span class="w-note">' + esc(lower(u.step || '')) + '</span><span><b>' + esc(u.product || '') + '</b>' + (u.note ? '<span class="w-fine">' + esc(u.note) + '</span>' : '') + '</span></li>';
    }).join('');
    var touch = (T.touchups || []).map(function (t) { return '<li><h3>' + esc(t.title) + '</h3><p>' + esc(t.text) + '</p></li>'; }).join('');
    var book = (T.book || []).map(function (id) {
      var s = Mu.service(id); if (!s) return '';
      return '<li><span><b>' + esc(s.name) + '</b><span class="w-fine">' + fromLine(s) + (s.remote ? ', phone or video' : '') + '</span></span>' +
        '<button type="button" class="w-btn" data-book="' + s.id + '">' + (s.studio === 0 ? 'Book the call' : 'Book this') + '</button></li>';
    }).join('');

    main.innerHTML =
      '<section class="p-hero p-today w-clay" id="top" data-from="-.05,.02,.05,.3" data-from-phone="-.1,.0,.1,.2"><div class="w-wrap p-today-in">' +
        '<div class="p-today-hi">' +
          '<figure class="p-today-face"><div class="w-swipe p-shade--today" data-sweep><img src="' + PHOTOS + 'look-09.jpg" alt="Muznah touching up a bride at a lit mirror on a wedding morning" width="1067" height="1600" style="object-position:50% 34%"></div></figure>' +
          '<h1 class="w-h1">' + esc(T.greeting || 'Lovely to meet you today.') + '</h1>' +
          '<p class="p-event"' + concept('Set the event name in data/today.js before each wedding or class') + '>' + (T.event ? esc(T.event) : 'Today: <span class="p-blank">your event name goes here</span>') + '</p>' +
          '<p class="w-lede">' + esc(T.lede || '') + '</p>' +
          '<div class="p-acts"><a class="w-btn" href="#book-me">Book me for your day</a><a class="w-link" href="#touch-ups">Touch-ups for tonight</a></div>' +
        '</div>' +
        '<div class="w-leaflet p-today-leaf">' +
          '<details class="w-fold" name="today" id="used" open><summary>What I used today</summary><div class="p-fold-in"><p>The products from today, in the order they went on.</p>' +
            '<ol class="w-rows p-used"' + concept('Example list. Set today\'s products in data/today.js before each event') + '>' + used + '</ol></div></details>' +
          '<details class="w-fold" name="today" id="touch-ups"><summary>Touch-ups for tonight</summary><div class="p-fold-in"><p>You should not need much. If you do, go in this order.</p>' +
            '<ol class="w-steps">' + touch + '</ol></div></details>' +
          '<details class="w-fold" name="today" id="guide"><summary>My free basics guide</summary><div class="p-fold-in"><p>The handful of steps I teach everyone first. Tell me what you are here for and I will send the right next step with it.</p>' +
            '<div data-render="signup" data-kind="guide"></div></div></details>' +
          '<details class="w-fold" name="today" id="book-me"><summary>Book me for your day</summary><div class="p-fold-in"><p>Pick a time now, while you still remember how today felt. It sends me a request; you pay after we talk, by Zelle or cash.</p>' +
            '<ul class="w-rows">' + book + '</ul>' +
            '<p class="w-fine p-today-wed">Getting married, or bringing a group? ' + (typeof Mu.openQuote === 'function' ? '<button type="button" class="linkbtn" data-quote="group">See your total before you send a message.</button>' : '<a href="index.html#weddings">See your total before you send a message.</a>') +
              ' <button type="button" class="linkbtn" data-book>See every service and time</button></p></div></details>' +
        '</div>' +
      '</div>' + labelHtml('') + '</section>';

    // one fold of the leaflet open at a time (the name attribute does this where it is supported)
    var folds = $all('.p-today-leaf details', main);
    folds.forEach(function (d) { d.addEventListener('toggle', function () { if (d.open) folds.forEach(function (o) { if (o !== d) o.open = false; }); }); });
    P.hash = function (id) { var d = doc.getElementById(id); if (!d || d.tagName !== 'DETAILS') return false; d.open = true; d.scrollIntoView({ block: 'nearest' }); return true; };
    main.addEventListener('click', function (e) { var a = e.target.closest('a[href^="#"]'); if (a && P.hash(a.getAttribute('href').slice(1))) e.preventDefault(); });
  };

  /* ==========================================================================
     PRODUCT: one sales page per guide, in four composed screens.
     The guide as an object and the buy button; what is inside, with pages you can turn;
     who it is for, what it counts toward and the questions; who wrote it and the rest of the shelf.
     ========================================================================== */
  /* The page count is written once, in the product's `length` (copied from its blurb.json). Everything else asks here. */
  function pageCount(D) { var m = /(\d+)-page/.exec(D.length || ''); return m ? +m[1] : 0; }
  function counted(D, text) { return String(text == null ? '' : text).replace(/\{pages\}/g, pageCount(D)); }
  function probe(src) {
    return new Promise(function (resolve) { var im = new Image(); im.onload = function () { resolve(true); }; im.onerror = function () { resolve(false); }; im.src = src; });
  }
  function openPage(src, alt, opener) {
    var d = doc.getElementById('dlg-page');
    if (!d) {
      d = doc.createElement('dialog'); d.id = 'dlg-page'; d.className = 'dlg dlg-page'; d.setAttribute('aria-label', 'Preview page');
      doc.body.appendChild(d);
      d.addEventListener('close', function () { if (!$('dialog[open]')) root.classList.remove('dlg-open'); if (d._opener && d._opener.focus) d._opener.focus(); });
      d.addEventListener('click', function (e) { if (e.target === d || e.target.closest('[data-close]')) d.close(); });
    }
    d._opener = opener;
    d.innerHTML = '<div class="w-zoom w-paper"><button type="button" class="dlg-x" data-close aria-label="Close preview"><span aria-hidden="true"></span></button>' +
      '<div class="w-zoom-scroll" tabindex="0"><img src="' + esc(src) + '" alt="' + esc(alt) + '"></div></div>';
    root.classList.add('dlg-open');
    if (d.showModal) d.showModal(); else d.setAttribute('open', '');
    $('[data-close]', d).focus();
  }
  function buildDeck(mount, D, shown) {
    var base = 'assets/products/' + D.slug + '/';
    if (!shown.length) {
      mount.innerHTML = '<p class="w-note"' + concept('Preview images missing: save preview-1.jpg to preview-3.jpg in assets/products/' + D.slug + '/') + '>Preview pages are being added.</p>';
      return;
    }
    var n = shown.length, order = shown.map(function (_, i) { return i; });   // order[pos] = page index
    mount.innerHTML = '<div class="w-deck"><div class="w-deck-stage" style="--n:' + n + '">' +
      shown.map(function (pv, i) {
        return '<button type="button" class="w-deck-page" data-i="' + i + '"><img src="' + base + pv.file + '" alt="Page ' + pv.page + ' of ' + esc(D.name) + ': ' + esc(pv.caption) + '" width="1200" height="1553" loading="lazy"></button>';
      }).join('') + '</div>' +
      '<div class="w-deck-side"><ol class="w-deck-list">' +
      shown.map(function (pv, i) {
        return '<li><button type="button" class="w-deck-pick" data-pick="' + i + '"><span class="price">p. ' + pv.page + '</span><span>' + esc(pv.caption) + '</span></button></li>';
      }).join('') + '</ol>' +
      '<p class="p-acts">' + (n > 1 ? '<button type="button" class="btn btn-ghost" data-turn>Turn the page</button>' : '') +
      '<button type="button" class="linkbtn" data-zoom>Read this page full size</button></p>' +
      '<p class="w-fine">' + n + ' of ' + pageCount(D) + ' pages shown.</p></div></div>';
    var pages = $all('.w-deck-page', mount), picks = $all('.w-deck-pick', mount), busy = false;
    function paint() {
      order.forEach(function (pi, pos) {
        var el = pages[pi];
        el.setAttribute('data-pos', pos); el.tabIndex = pos === 0 ? 0 : -1;
        el.setAttribute('aria-label', pos === 0 ? 'Read page ' + shown[pi].page + ' full size' : 'Bring page ' + shown[pi].page + ' to the front');
      });
      picks.forEach(function (b, i) { b.setAttribute('aria-pressed', String(order[0] === i)); });
    }
    function toFront(pi) { while (order[0] !== pi) order.push(order.shift()); paint(); }
    function turn() {
      if (busy || n < 2) return;
      var front = pages[order[0]];
      busy = true; front.classList.add('is-out');
      setTimeout(function () { order.push(order.shift()); front.classList.remove('is-out'); paint(); busy = false; }, reduced ? 0 : 260);
    }
    function zoom(opener) { var pv = shown[order[0]]; openPage(base + pv.file, 'Page ' + pv.page + ' of ' + D.name + ': ' + pv.caption, opener); }
    mount.addEventListener('click', function (e) {
      var pg = e.target.closest('.w-deck-page'), pk = e.target.closest('[data-pick]');
      if (pg) { var i = +pg.getAttribute('data-i'); if (order[0] === i) zoom(pg); else toFront(i); }
      else if (pk) toFront(+pk.getAttribute('data-pick'));
      else if (e.target.closest('[data-turn]')) turn();
      else if (e.target.closest('[data-zoom]')) zoom(e.target.closest('[data-zoom]'));
    });
    paint();
  }

  P.product = function (main) {
    var slug = main.getAttribute('data-product'), p = Mu.product(slug), D = (window.MUSES_PRODUCTS || {})[slug];
    if (!p || !D) { main.innerHTML = '<section class="p-sec w-curtain"><div class="w-wrap"><h1 class="w-h1">This guide has moved</h1><p><a href="learn.html">See everything I teach</a></p></div></section>'; return; }
    var L = window.MUSES_LEARN || {}, target = creditTarget((L.creditTo || {})[slug]), b = M.brand || {};
    var base = 'assets/products/' + slug + '/', format = counted(D, D.format);
    var kind = 'guide';
    var buy = function (cls) { return '<button type="button" class="w-btn ' + (cls || '') + '" data-buy="' + slug + '">Buy for ' + money(p.price) + '</button>'; };
    var lists = function (items) { return items.map(function (t) { return '<li>' + esc(counted(D, t)) + '</li>'; }).join(''); };

    var claims = D.benefits.map(function (x) { return '<li><h3>' + esc(x.title) + '</h3><p>' + esc(x.text) + '</p></li>'; }).join('');
    var pending = (D.pending || []).map(function (x) {
      return '<div class="w-pending"' + concept(x.concept) + '><p class="w-note">Not ready yet</p><h3>' + esc(x.title) + '</h3><p>' + esc(x.text) + '</p></div>';
    }).join('');
    var faq = D.faq.map(function (f) { return '<details><summary>' + esc(f.q) + '</summary><p>' + esc(counted(D, f.a)) + '</p></details>'; }).join('');
    var creditAct = !target ? '' : '<button type="button" class="linkbtn" data-book="' + target.key + '">Book ' + esc(target.name) + '</button>';
    var slip = target ? '<div class="w-slip p-slip" id="credit"><p class="w-note">It counts toward your next step</p>' +
      '<ul><li><span>' + esc(p.name) + ', today</span><b class="price">' + money(p.price) + '</b></li>' +
      '<li><span>' + esc(target.short) + '</span><b class="price">' + money(target.price) + '</b></li>' +
      '</ul>' +
      '<div class="p-slip-buy">' + buy() + '<span class="p-slip-more">' + creditAct + '<a class="w-link" href="learn.html#ladder">See all the steps</a></span></div></div>' : '<div class="p-slip">' + buy() + '</div>';
    var others = (M.products || []).filter(function (x) { return x.slug !== slug; }).map(function (x) {
      return '<li><a class="p-other-cover" href="product-' + x.slug + '.html" tabindex="-1" aria-hidden="true">' + Mu.coverHtml(x, '') + '</a>' +
        '<span><a class="p-other-name" href="product-' + x.slug + '.html">' + esc(x.name) + '</a><span class="w-fine">' + esc(x.audience) + '</span></span>' +
        '<button type="button" class="w-btn w-btn--ghost" data-buy="' + x.slug + '">' + money(x.price) + '</button></li>';
    }).join('');
    var v = {}; (M.proof || []).forEach(function (x) { v[x.label] = x.value; });
    var by = '<div class="p-by"><figure class="w-print p-by-print"><img src="' + PHOTOS + 'hero.jpg" width="1600" height="1201" loading="lazy" alt="Muznah lying among her makeup brushes, in a brown blazer"></figure>' +
          '<div class="p-by-text"><p class="w-note">who wrote it</p><h3 class="w-h3 p-by-name">muznah</h3>' +
          '<p class="w-ingredients"><b>Contains:</b> <strong>' + esc(v['video views']) + '</strong> video views, <strong>' + esc(v.clients) + '</strong> clients, soft glam since <strong>' + esc(v['the year I started'] || '2023') + '</strong>. Made in Houston.</p>' +
          '<details class="w-fold p-by-bio"><summary>In my words</summary><p>' + esc(b.bio || '') + '</p>' +
            (b.value ? '<p>' + esc(b.value) + '</p>' : '') + '</details>' +
          '<a class="w-link" href="index.html#about">More about me</a></div></div>';

    main.innerHTML =
      '<section class="p-hero p-hero--product w-curtain" id="top" data-from="-.06,.2,.06,.4" data-from-phone="-.1,.3,.1,.2"><div class="w-wrap p-hero-in">' +
        '<div class="p-card p-product-copy">' +
          '<p class="w-note"><a href="learn.html">Learn from me</a> / a ' + kind + '</p>' +
          '<h1 class="w-h1">' + esc(D.name) + '</h1>' +
          (D.sub ? '<p class="p-product-sub">' + esc(D.sub) + '</p>' : '') +
          '<p class="w-lede">' + esc(D.tagline) + '</p>' +
          '<div class="p-acts">' + buy() + '<a class="w-link" href="#inside">Look inside first</a></div>' +
          '<p class="w-fine">' + esc(format) + '.' +
            (target ? ' <span>Your ' + money(p.price) + ' counts ' + esc(p.credit) + '.</span>' : '') + '</p>' +
        '</div>' +
        '<div class="p-object"><div class="w-swipe p-shade--product" data-sweep aria-hidden="true"></div>' +
          '<div class="w-carton">' + Mu.coverHtml(p, 'w-carton-face') + '<span class="w-carton-side" aria-hidden="true"><span>' + esc(D.name) + '</span></span></div></div>' +
        '<ul class="w-claims" aria-label="What it does for you">' + claims + '</ul>' +
      '</div>' + labelHtml('learn') + '</section>' +

      '<section class="p-sec w-blazer" id="inside"><div class="w-wrap p-inside">' +
        '<div class="p-inside-deck" id="preview"><h2 class="w-h2">Look inside</h2><p class="p-inside-lede">Real pages from the ' + kind + '. Turn them, or open one to read it properly.</p><div data-deck></div></div>' +
        '<div class="w-leaflet p-inside-leaf"><h2 class="w-h3">What is inside</h2><p class="w-note">' + esc(format) + '</p>' +
          (D.availableNow ? '<p class="p-now"><b>Available now.</b> ' + esc(counted(D, D.availableNow)) + '</p>' : '') +
          '<details class="p-inside-more"' + (phone ? '' : ' open') + '><summary>Everything in it, ' + D.whatsInside.length + ' parts</summary><ul class="p-inside-list">' + lists(D.whatsInside) + '</ul></details>' + pending + '</div>' +
      '</div></section>' +

      '<section class="p-sec w-clay" id="who"><div class="w-wrap p-fit">' +
        '<div class="p-fit-who"><h2 class="w-h2">Who it is for</h2><p>' + esc(D.audience) + '</p>' +
          '<div class="p-fit-lists"><div><h3>It is for you if</h3><ul class="p-yes">' + lists(D.forYou) + '</ul></div><div><h3>It is not for you if</h3><ul class="p-no">' + lists(D.notForYou) + '</ul></div></div>' +
          by + '</div>' +
        '<div class="p-fit-side"><div class="w-leaflet p-fit-paper">' + slip +
            '<div id="questions"><h2 class="w-h3">Questions, before you buy</h2><div class="faq"' + concept('Draft answers. Confirm delivery, format and credit rules') + '>' + faq + '</div></div></div>' +
          '<div class="p-others" id="shelf">' + (others ? '<h2 class="w-note">Also on the shelf</h2><ul class="w-rows">' + others + '</ul>' : '') +
            '<p class="w-fine">Not ready to buy? <button type="button" class="linkbtn" data-signup>Get my free basics guide</button> or <button type="button" class="linkbtn" data-book>book a slot</button> and let me do it for you.</p></div></div>' +
      '</div></section>';

    // the small covers are on screen at once: load them now, so the typeset stand-in never flashes
    $all('.p-other-cover img, .w-carton img', main).forEach(function (im) { im.loading = 'eager'; });

    // Show whichever preview pages exist (the image files are delivered separately).
    var deckMount = $('[data-deck]', main);
    Promise.all((D.previews || []).map(function (pv, i) { return probe(base + 'preview-' + (i + 1) + '.jpg'); })).then(function (ok) {
      var shown = [];
      (D.previews || []).forEach(function (pv, i) { if (ok[i]) shown.push({ file: 'preview-' + (i + 1) + '.jpg', page: pv.page, caption: pv.caption }); });
      buildDeck(deckMount, D, shown);
    });
  };

  /* ---------- boot ---------- */
  function boot() {
    var main = $('main[data-page]'); if (!main || main._paged) return;
    var fn = P[main.getAttribute('data-page')]; if (!fn) return;
    main._paged = true;
    fn(main);
    main.insertAdjacentHTML('afterend', footerHtml());
    swipes(doc); Mu.render(doc); loops(doc);
    root.classList.add('p-ready');

    // the header gets its shade once the page has moved under it
    var top = $('.w-top'), tick = false;
    function onScroll() { if (tick) return; tick = true; requestAnimationFrame(function () { tick = false; if (top) top.classList.toggle('is-over', window.scrollY > 24); }); }
    window.addEventListener('scroll', onScroll, { passive: true }); onScroll();

    /* "Get a quote" is app.js's panel (Muses.openQuote(serviceId, opener)); each page wires its own [data-quote] controls.
       If a page is ever served without it, the buttons are taken away rather than left dead. */
    if (typeof Mu.openQuote === 'function') doc.addEventListener('click', function (e) {
      var t = e.target.closest && e.target.closest('[data-quote]'); if (!t) return;
      e.preventDefault(); Mu.openQuote(t.getAttribute('data-quote') || null, t);      // a service id, 'group', or nothing for the last one chosen
    });
    else $all('[data-quote]').forEach(function (bq) { bq.hidden = true; });

    // a link that lands on something inside a control (a step, a pan, a fold) opens it
    function land() {
      var id = decodeURIComponent(location.hash.slice(1)); if (!id) return;
      if (P.hash && P.hash(id)) return;
      var t = doc.getElementById(id); if (t) t.scrollIntoView();
    }
    land(); window.addEventListener('hashchange', land);

    var hero = $('.p-hero', main);
    if (hero && !location.hash) setTimeout(function () { sweep(hero); }, 350);
  }
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', boot); else boot();
})();
