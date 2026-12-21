/* Home page: content for the stage and the still sections, and the page logic around them.
   The 3D stage is js/stage.js, loaded from here, so if WebGL or the module fails the page
   falls back to a flat version of the same world. Booking, checkout, sign-up and the
   estimator are js/app.js (window.Muses); nothing here rebuilds them. */
(function () {
  'use strict';
  var M = window.MUSES || { services: [], brand: {}, links: {}, products: [], proof: [] };
  var Muses = window.Muses || {};
  var html = document.documentElement, main = document.getElementById('main');
  var qs = location.search;
  var svc = function (id) { return M.services.filter(function (s) { return s.id === id; })[0] || {}; };
  var $ = function (n) { return '$' + Number(n).toLocaleString('en-US'); };
  var esc = function (t) { return String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'); };
  var q = function (sel, ctx) { return (ctx || document).querySelector(sel); };
  var qa = function (sel, ctx) { return [].slice.call((ctx || document).querySelectorAll(sel)); };
  var mq = window.matchMedia('(max-width: 760px), (max-aspect-ratio: 4/5)');
  var portrait = mq.matches;
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches || /[?&]still\b/.test(qs);
  var big = Math.max(window.innerWidth, window.innerHeight) * Math.min(window.devicePixelRatio || 1, 2) > 1500;
  /* The stage uses the full-size copy of a photograph when the screen can show it. */
  var photo = function (file) { return 'assets/photos/' + (big ? 'large/' : 'web/') + file; };
  var book = function (id, label) { return '<button type="button" class="linkbtn" data-book="' + id + '">' + esc(label) + '</button>'; };
  var PRICE = ' data-concept="Placeholder prices from the Houston price research"';
  var s = { sg: svc('soft-glam'), ev: svc('event-glam'), pr: svc('prom'), hc: svc('hollywood-curls'), bb: svc('bouncy-blowout'), sb: svc('slick-back-bun'),
    bt: svc('bridal-trial'), bd: svc('bridal-day'), le: svc('lesson'), pt: svc('pro-training') };

  /* The seven pans in the compact, in the order they sit. hex is the pigment. */
  var pig = function (n, d) { return (getComputedStyle(html).getPropertyValue('--pan-' + n) || '').trim() || d; };      // the pigments belong to the palette (css/world.css)
  var PANS = [
    { id: 'soft-glam', name: 'soft glam', finish: 'satin', hex: pig(1, '#c78468'), mark: 'm' },
    { id: 'events', name: 'events and prom', finish: 'shimmer', hex: pig(2, '#b98a55'), mark: 'star' },
    { id: 'hair', name: 'hair', finish: 'matte', hex: pig(3, '#5b3525'), mark: 'wave' },
    { id: 'bridal', name: 'bridal', finish: 'cream', hex: pig(4, '#9d1f2c'), mark: 'ring' },
    { id: 'learn', name: 'learn from me', finish: 'satin', hex: pig(5, '#1f4638'), mark: 'book' },
    { id: 'kit', name: 'the kit', finish: 'matte', hex: pig(6, '#e6cdb6'), mark: 'brush' },
    { id: 'about', name: 'muznah', finish: 'blush', hex: pig(7, '#c65a6e'), mark: 'hi' }
  ];

  /* What happens when each pan is touched.
     show: 'portrait' the pigment becomes her portrait in powder, then the photograph
           'stroke'   the pigment is swept into a brush stroke with the photograph inside it
           'mirror'   the bride is held in the mirror; the pigment becomes the object and stays
     obj:  an object the pigment gathers into on the way
     leave: how the pigment goes when you move on
     looks: [file, focus x %, focus y % from the top, zoom, title, note, clip, clip poster] */
  var len = function (m) { if (m < 60) return m + ' minutes'; var hh = Math.floor(m / 60), r = m % 60; return hh + (hh === 1 ? ' hour' : ' hours') + (r ? ' ' + r + ' minutes' : ''); };
  var from = function (x, n) { var t = len(x.minutes); return t.charAt(0).toUpperCase() + t.slice(1) + ', ' + (n || 'from ' + $(x.studio)) + '.'; };
  var SCENES = [
    { pan: 0, show: 'portrait', obj: null, leave: 'tapped', quote: 'soft-glam',
      say: 'My signature. Skin that looks like skin, a soft eye, and a finish that lasts through photos.',
      fine: book('soft-glam', 'Soft glam.') + ' ' + from(s.sg),
      acts: '<button type="button" class="w-btn" data-book="soft-glam">Book this</button><button type="button" class="linkbtn w-link" data-quote="soft-glam">Get a quote</button>',
      looks: [['look-13.jpg', 51, 41, 1.18, 'Soft glam', 'Sculpted, dewy skin. In powder first, then as she is.']] },
    { pan: 1, show: 'stroke', obj: 'lipstick', leave: 'blown', quote: 'event-glam',
      say: 'A little more of everything for galas, engagement shoots and big nights. Fresh and camera-ready for prom, homecoming and quinces.',
      fine: book('event-glam', 'Event glam.') + ' ' + from(s.ev) + ' ' + book('prom', 'Prom and formal.') + ' ' + from(s.pr),
      acts: '<button type="button" class="w-btn" data-book="event-glam">Book this</button><button type="button" class="linkbtn w-link" data-quote="event-glam">Get a quote</button>',
      looks: [['look-11.jpg', 48, 34, 1.4, 'Evening soft glam', 'Bronzed lids and a brown-rose lip for a night out.'],
              ['look-08.jpg', 50, 38, 1.5, 'Formal night', 'Flushed cheeks and wispy lashes for a formal.']] },
    { pan: 2, show: 'stroke', obj: null, leave: 'swept', quote: 'hollywood-curls',
      say: 'Three styles, on their own or added to any makeup slot.',
      fine: book('hollywood-curls', 'Hollywood curls.') + ' ' + from(s.hc) + ' ' + book('bouncy-blowout', 'Bouncy blowout.') + ' ' + from(s.bb) + ' ' + book('slick-back-bun', 'Slick back bun.') + ' ' + from(s.sb),
      acts: '<button type="button" class="w-btn" data-book="hollywood-curls">Book this</button><button type="button" class="linkbtn w-link" data-quote="hollywood-curls">Get a quote</button>',
      looks: [['look-03.jpg', 47, 36, 1.0, 'Soft glam and curls', 'Golden-hour skin with brushed-out Hollywood curls.'],
              ['look-05.jpg', 50, 38, 1.15, 'Soft glam and a blowout', 'Satin skin, a mauve lip and a bouncy blowout.']] },
    { pan: 3, show: 'mirror', obj: 'jhumka', leave: 'tapped', quote: 'group',
      say: 'Mehndi, nikkah, shaadi and walima can each get their own plan. We build your look together before the day.',
      fine: book('bridal-trial', 'Bridal trial.') + ' ' + from(s.bt, $(s.bt.studio)) + ' <b>The day itself,</b> for you and your party, from ' + $(s.bd.from) + '.',
      acts: '<button type="button" class="w-btn" data-book="bridal-call">Book the free call</button><button type="button" class="linkbtn w-link" data-quote="group">Get a group quote</button>',
      looks: [['look-10.jpg', 42, 30, 1.0, 'Nikkah morning', 'Luminous base and a classic liner under an ivory dupatta.'],
              ['look-01.jpg', 50, 22, 1.0, 'Mehndi in pink', 'Fresh skin and a soft rose lip so the dupatta does the talking.'],
              ['look-14.jpg', 46, 36, 1.7, 'Bridal red', 'A traditional red look with a soft-matte base that holds outdoors.']] },
    { pan: 4, show: 'stroke', obj: null, leave: 'blown', quote: 'lesson',
      say: 'Your face, your products, my method. For artists too, one on one or in a room of twenty.',
      fine: book('lesson', 'One-on-one lesson.') + ' ' + from(s.le, $(s.le.studio)) + ' ' + book('pro-training', 'Pro artist training.') + ' ' + from(s.pt, $(s.pt.studio)),
      acts: '<button type="button" class="w-btn" data-book="lesson">Book this</button><button type="button" class="linkbtn w-link" data-quote="lesson">Get a quote</button><a class="w-link" href="#classes">The class</a>',
      looks: [['class-teaching.jpg', 50, 42, 1.2, 'The Art of Layering', 'Houston, October 2026.', 'assets/video/class-loop-close.mp4', 'assets/video/class-loop-close-poster.jpg'],
              ['class-brushes.jpg', 50, 38, 1.25, 'At the masterclass', 'Every step on a real face, layer by layer.']] },
    { pan: 5, show: 'stroke', obj: 'brush', leave: 'tapped', quote: '',
      say: 'What is in my kit, step by step, with a splurge and a save for each one.',
      fine: '<b>Prep, base, conceal, cheeks, brows, set, lips, lock in.</b> Eight steps, and what I reach for at each.',
      acts: '<a class="w-btn w-btn--ghost" href="learn.html">Learn from me</a>', noPrice: true,
      looks: [['hero.jpg', 66, 52, 1.0, 'Everything out', 'Brushes, palette and me.']] }
  ];
  SCENES.forEach(function (sc) { var p = PANS[sc.pan]; sc.id = p.id; sc.name = p.name; sc.finish = p.finish; sc.hex = p.hex; sc.mirror = sc.show === 'mirror'; });

  /* Where the swatch (or the portrait, or the object) sits on the stage, as fractions of the viewport. */
  function rectFor(k) {
    var sc = SCENES[k];
    var short = window.innerHeight < 700;      // a window that is not full height: the object sits higher and smaller, clear of the shade name
    if (sc.mirror) return portrait ? { x: .5, y: .5, w: .46, h: .15, axis: 0 } : short ? { x: .04, y: .1, w: .15, h: .27, axis: 0 } : { x: .035, y: .13, w: .2, h: .36, axis: 0 };
    if (sc.show === 'portrait') return portrait ? { x: .1, y: .2, w: .8, h: .5, axis: 1 } : { x: .5, y: .07, w: .41, h: .77, axis: 0 };
    return portrait ? { x: .06, y: .245, w: .88, h: .46, axis: 1 } : { x: .435, y: .1, w: .545, h: .7, axis: 0 };
  }

  /* ---------- the label, the pan captions, the booking leaflet ---------- */
  var nav = q('.stage-label'), stageSec = q('#top');
  PANS.forEach(function (p) {
    var a = document.createElement('a');
    a.href = '#' + p.id; a.style.setProperty('--c', p.hex);
    a.innerHTML = '<i></i>' + esc(p.id === 'about' ? 'about me' : p.name);
    nav.appendChild(a);
  });
  nav.insertAdjacentHTML('beforeend', '<a href="#book" class="lb-book">how to book</a>');
  SCENES.forEach(function (sc, k) {
    var d = document.createElement('div');
    d.className = 'scene s-pan' + (sc.mirror ? ' s-mirror' : ''); d.id = sc.id; d.dataset.scene = k; d.style.setProperty('--c', sc.hex);
    d.innerHTML =
      '<div class="cap w-shadecard"><div class="head"><h2 class="w-shade" tabindex="-1">' + esc(sc.name) + '</h2><p class="w-note">' + esc(sc.finish) + ' finish</p></div>' +
      '<p class="say">' + esc(sc.say) + '</p><p class="w-fine"' + (sc.noPrice ? '' : PRICE) + '>' + sc.fine + '</p><div class="acts">' + sc.acts + '</div>' +
      '<p class="onward"><button type="button" class="linkbtn" data-go="' + (k + 1 < SCENES.length ? k + 1 : 'book') + '"><i style="--c:' + (k + 1 < SCENES.length ? SCENES[k + 1].hex : 'var(--accent)') + '"></i>next, ' + esc(k + 1 < SCENES.length ? SCENES[k + 1].name : 'how to book') + '</button></p></div>' +
      '<button class="swatch" type="button" tabindex="-1"' + (sc.looks.length > 1 ? ' aria-label="Show another look"' : ' aria-hidden="true"') + '></button>' +
      '<p class="look" aria-live="polite"></p>';
    stageSec.appendChild(d);
  });

  var slots = M.services.filter(function (x) { return x.track === 'slot' && x.minutes > 15; });
  var hexOf = { makeup: PANS[0].hex, hair: PANS[2].hex, bridal: PANS[3].hex, learn: PANS[4].hex };
  var bookSec = document.createElement('div'); bookSec.className = 'scene s-book'; bookSec.id = 'book'; bookSec.dataset.scene = 'book'; stageSec.appendChild(bookSec);
  bookSec.innerHTML = '<form class="w-leaflet" novalidate><h2 class="w-h2" tabindex="-1">how to book</h2><p class="w-note">Directions, as printed on the leaflet in the box.</p><ol class="w-steps">' +
    '<li><p>Pick your shade.</p><div class="chips">' + slots.map(function (x, i) {
      var c = x.id === 'event-glam' || x.id === 'prom' ? PANS[1].hex : hexOf[x.group];
      return '<label class="chip"><input type="radio" name="svc" value="' + x.id + '"' + (i ? '' : ' checked') + '><span><i style="--c:' + c + '"></i>' + esc(x.name) + '</span></label>';
    }).join('') + '</div></li>' +
    '<li><p>My studio, or I come to you.</p><div class="chips"><label class="chip"><input type="radio" name="where" value="studio" checked><span>Studio</span></label><label class="chip"><input type="radio" name="where" value="onsite"><span>On-site</span></label></div></li>' +
    '<li><p>Pick a day and a time.</p><p class="sum"' + PRICE + '></p><button type="submit" class="w-btn">Book a slot</button></li></ol>' +
    '<p class="w-fine also">Weddings and groups start with <a href="#weddings">the estimate</a>. On-site covers Greater Houston.</p></form>';
  var leaflet = q('form', bookSec), sum = q('.sum', bookSec), go = q('.w-btn', bookSec);
  function summarise() {
    var x = svc(leaflet.elements.svc.value), onsite = q('input[value=onsite]', leaflet);
    onsite.disabled = x.onsite == null; if (onsite.disabled) q('input[value=studio]', leaflet).checked = true;
    var where = leaflet.elements.where.value, price = where === 'onsite' ? x.onsite : x.studio;
    var ret = x.retainer === '50%' ? 'Half today holds the slot' : 'A ' + $(x.retainer) + ' retainer holds the slot';
    sum.innerHTML = '<b>' + esc(x.name) + '.</b> ' + x.minutes + ' minutes, ' + $(price) + (where === 'onsite' ? ' at your place' : ' at my studio') + '. ' + ret + ', the rest on the day.';
    go.textContent = 'Book ' + x.name.charAt(0).toLowerCase() + x.name.slice(1);
  }
  leaflet.addEventListener('change', summarise); summarise();
  /* The leaflet drives the real slot picker: it opens on that service, with the place already chosen. */
  leaflet.addEventListener('submit', function (e) {
    e.preventDefault();
    if (!Muses.openBooking) return;
    Muses.openBooking(leaflet.elements.svc.value, { opener: go });
    if (leaflet.elements.where.value === 'onsite') { var r = q('#dlg-booking input[name="bk-where"][value="onsite"]'); if (r && !r.checked) r.click(); }
  });

  /* the quote panel is js/app.js (Muses.openQuote): any [data-quote] control here opens it on that service, or on the group tab */
  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('[data-quote]'); if (!t || !Muses.openQuote) return;
    e.preventDefault(); Muses.openQuote(t.getAttribute('data-quote') || null, t);
  });

  /* ---------- the still sections ---------- */
  (function stills() {
    var b = M.brand || {}, L = M.links || {}, c = M.classNext || {}, cm = M.classMedia || {};
    var tag = q('[data-tagline]'); if (tag && b.headline) tag.textContent = [].concat(b.headline).join(' ');      // brand.headline in data/content.js
    var bio = q('[data-bio]'); if (bio && b.bio) { var cut = b.bio.indexOf('!') + 1; bio.innerHTML = cut > 0 ? '<b>' + esc(b.bio.slice(0, cut)) + '</b>' + esc(b.bio.slice(cut).trim()) : esc(b.bio); }
    var proof = q('[data-proof]');
    if (proof) { var v = {}; (M.proof || []).forEach(function (p) { v[p.label] = p.value; });
      proof.innerHTML = '<b>Contains:</b> <strong>' + esc(v['video views'] || '5.9M') + '</strong> video views, <strong>' + esc(v.clients || '150') + '</strong> clients, soft glam since <strong>' + esc(v['the year I started'] || '2023') + '</strong>, one <strong>20</strong> seat masterclass. Made in Houston.'; }
    var al = q('[data-about-links]');
    if (al) al.innerHTML = '<a href="' + esc(L.instagram) + '" target="_blank" rel="noopener">Instagram</a><a href="' + esc(L.tiktok) + '" target="_blank" rel="noopener">TikTok</a>' +
      (L.resume ? '<a href="' + esc(L.resume) + '" target="_blank" rel="noopener">My résumé</a>' : '') +
      (b.photoCredit ? '<small data-concept="Confirm the credit wording with the photographer">' + esc(b.photoCredit) + '.</small>' : '');
    var cf = q('[data-class-facts]'); if (cf) cf.textContent = (cm.facts || 'Houston, October 2026, 20 seats') + '.';
    var cn = q('[data-class-next]'); if (cn) cn.innerHTML = (c.date ? 'Next class: ' + esc(c.date) + '.' : 'The next date is being set.') + ' <span data-concept="Placeholder class price">A seat is ' + $(c.price || 0) + '.</span>';
    var shelf = q('[data-shelf]');
    if (shelf) shelf.innerHTML = (M.products || []).map(function (p) {
      var notYet = p.slug === 'art-of-layering' ? ' The recording is not filmed yet.' : '', dir = 'assets/products/' + esc(p.slug) + '/';
      return '<li><button type="button" class="book" aria-label="Look inside ' + esc(p.name) + '" aria-pressed="false">' +
        [3, 2, 1].map(function (n) { return '<img class="book-page" style="--n:' + n + '" src="' + dir + 'preview-' + n + '.jpg" alt="" loading="lazy" decoding="async">'; }).join('') +
        '<img class="book-cover" src="' + dir + 'cover.jpg" alt="Cover of ' + esc(p.name) + '" loading="lazy" decoding="async"></button>' +
        '<h3>' + esc(p.name) + '</h3><p class="w-fine" data-concept="Placeholder price, and a credit rule to accept or drop">' + esc(p.audience) + '.' + notYet + '</p>' +
        '<div class="acts"><button type="button" class="w-btn" data-buy="' + esc(p.slug) + '">Buy for ' + $(p.price) + '</button><a class="w-link" href="product-' + esc(p.slug) + '.html">See inside</a></div></li>';
    }).join('');
    // a book tilts toward the pointer and fans its pages when it is touched
    if (shelf) {
      shelf.addEventListener('pointermove', function (e) { var b = e.target.closest('.book'); if (!b || e.pointerType === 'touch') return; var r = b.getBoundingClientRect(); b.style.setProperty('--ry', ((e.clientX - r.left) / r.width - .5) * 26 + 'deg'); b.style.setProperty('--rx', (.5 - (e.clientY - r.top) / r.height) * 16 + 'deg'); });
      shelf.addEventListener('pointerleave', function () { qa('.book', shelf).forEach(function (b) { b.style.removeProperty('--ry'); b.style.removeProperty('--rx'); }); }, true);
      shelf.addEventListener('click', function (e) { var b = e.target.closest('.book'); if (!b) return; var on = b.getAttribute('aria-pressed') !== 'true'; qa('.book', shelf).forEach(function (o) { o.setAttribute('aria-pressed', 'false'); }); b.setAttribute('aria-pressed', String(on)); });
    }
    var loc = q('[data-location]'); if (loc) loc.textContent = (b.locationLine || 'Houston') + '.';
    var so = q('[data-social]');
    if (so) so.innerHTML = '<li><a href="' + esc(L.instagram) + '" rel="noopener" target="_blank">Instagram<span>' + esc(b.handle) + '</span></a></li><li><a href="' + esc(L.tiktok) + '" rel="noopener" target="_blank">TikTok<span>' + esc(b.handle) + '</span></a></li>' +
      '<li><a href="' + esc(L.portal) + '" rel="noopener" target="_blank">Client portal<span>for booked clients</span></a></li><li><button type="button" class="linkbtn" data-signup>Free basics guide</button></li>';

    /* the two class loops: silent, only while on screen, never by themselves under reduced motion */
    var vids = qa('.class-clip video'), btn = q('[data-loop]'), paused = reduced;
    function sync() { if (btn) btn.textContent = vids[0] && vids[0].paused ? 'Play' : 'Pause'; }
    function play(v) { var p = v.play(); if (p && p.catch) p.catch(function () {}); }
    vids.forEach(function (v) { v.addEventListener('play', sync); v.addEventListener('pause', sync); });
    if (btn) btn.addEventListener('click', function () { paused = !vids[0].paused; vids.forEach(function (v) { if (paused) v.pause(); else play(v); }); });
    if (window.IntersectionObserver) vids.forEach(function (v) { new IntersectionObserver(function (en) { if (en[0].isIntersecting) { if (!paused) play(v); } else v.pause(); }, { threshold: .25 }).observe(v); });
    sync();
  })();

  /* ---------- scenes, looks, navigation ---------- */
  var stills = qa('[data-still]'), endSec = q('#end');
  // a thread down the edge of the page: five stops, the one you are at, and how far there is to go
  var trail = document.createElement('nav'); trail.className = 'trail'; trail.setAttribute('aria-label', 'Down the page');
  trail.innerHTML = [['top', 'the palette', 'var(--pan-1)'], ['about', 'muznah', 'var(--pan-7)'], ['weddings', 'weddings', 'var(--pan-4)'], ['guides', 'guides', 'var(--pan-5)'], ['end', 'book', 'var(--accent)']].map(function (t) { return '<a href="#' + t[0] + '" style="--c:' + t[2] + '"><i></i><span>' + t[1] + '</span></a>'; }).join('');
  document.body.appendChild(trail);
  var trailLinks = qa('a', trail);
  var top = q('.w-top');
  var sceneEls = { intro: q('[data-scene="intro"]'), open: q('[data-scene="open"]'), book: bookSec };
  var panEls = SCENES.map(function (sc) { return document.getElementById(sc.id); });
  var navLinks = qa('a', nav);
  var lookIdx = SCENES.map(function () { return 0; });
  var flat = function () { return html.classList.contains('flat'); };
  var sceneOfPan = function (p) { for (var k = 0; k < SCENES.length; k++) if (SCENES[k].pan === p) return k; return -1; };

  function setLook(k) {
    var sc = SCENES[k], lk = sc.looks[lookIdx[k]], el = q('.look', panEls[k]);
    el.innerHTML = '<b>' + esc(lk[4]) + '</b><span>' + esc(lk[5]) + (sc.looks.length > 1 && !flat() ? ' ' + (sc.mirror ? 'Touch the mirror' : 'Touch the swatch') + ' for another look.' : '') + '</span>';
  }
  function place() {
    panEls.forEach(function (el, k) {
      var r = rectFor(k), b = q('.swatch', el), l = q('.look', el);
      if (SCENES[k].mirror) { b.style.cssText = 'left:30%;top:10%;width:60%;height:52%'; l.style.cssText = portrait ? 'left:22px;right:52%;text-align:left;top:' + (r.y + r.h) * 100 + '%' : 'right:var(--pad);bottom:clamp(64px,11vh,110px);max-width:17rem'; return; }
      b.style.cssText = 'left:' + r.x * 100 + '%;top:' + r.y * 100 + '%;width:' + r.w * 100 + '%;height:' + r.h * 100 + '%';
      l.style.cssText = portrait ? 'right:22px;top:calc(' + r.y * 100 + '% - 20px)' : 'right:' + (1 - r.x - r.w + .03) * 100 + 'vw;top:calc(' + (r.y + r.h) * 100 + '% + 2px);max-width:22rem';
    });
  }
  SCENES.forEach(function (_, k) { setLook(k); });
  place();

  var stage = null, curPan = -9, curScene = -1, wanted = null;      // wanted: a pan asked for before the stage was ready
  function nextLook(k) {
    var n = SCENES[k].looks.length; if (n < 2 || !stage || !stage.canShow(k)) return;
    lookIdx[k] = (lookIdx[k] + 1) % n; setLook(k); stage.show(k, lookIdx[k]);
  }
  panEls.forEach(function (el, k) { q('.swatch', el).addEventListener('click', function () { nextLook(k); }); });

  /* Choosing a pan does not scroll the page: the stage plays it in place. If the stage is under a still, come back to it first. */
  var pinnedEnd = function () { return Math.max(0, stageSec.offsetHeight - window.innerHeight); };
  function select(k, focus) {
    var el = k === 'book' ? bookSec : panEls[k]; if (!el) return;
    if (!flat() && !stage) { wanted = k; return; }
    if (flat()) {      // laid flat, the label is a row of tabs: one pan is out at a time
      qa('.scene.cur').forEach(function (e) { e.classList.remove('cur'); }); el.classList.add('cur');
      navLinks.forEach(function (a) { if (a.getAttribute('href') === '#' + el.id) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
      window.scrollTo({ top: nav.getBoundingClientRect().top + window.scrollY - 70, behavior: reduced ? 'auto' : 'smooth' });
    }
    else { if (window.scrollY > pinnedEnd()) window.scrollTo({ top: pinnedEnd(), behavior: reduced ? 'auto' : 'smooth' }); stage.select(k); }
    if (focus) setTimeout(function () { var h = q('[tabindex="-1"]', el); if (h) h.focus({ preventScroll: true }); }, reduced || flat() ? 80 : 1500);
    if (history.replaceState) history.replaceState(null, '', '#' + el.id);
  }
  function toHash(id, focus) {
    var t = document.getElementById(id); if (!t) return false;
    if (id === 'top') { window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' }); return true; }
    if (t.classList.contains('scene')) { select(t.dataset.scene === 'book' ? 'book' : +t.dataset.scene, focus); return true; }
    if (t.tagName === 'DETAILS') t.open = true;
    if (t.closest('dialog')) { t.scrollIntoView({ block: 'start', behavior: reduced ? 'auto' : 'smooth' }); return true; }
    window.scrollTo({ top: t.getBoundingClientRect().top + window.scrollY - (t.tagName === 'DETAILS' ? 90 : 0), behavior: reduced ? 'auto' : 'smooth' });
    if (focus) setTimeout(function () { var h = q('h2, summary', t) || t; if (!h.hasAttribute('tabindex') && h.tagName !== 'SUMMARY') h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); }, reduced ? 60 : 700);
    return true;
  }
  document.addEventListener('click', function (e) {
    var g = e.target.closest && e.target.closest('[data-go]'); if (g) { var v = g.getAttribute('data-go'); select(v === 'book' ? 'book' : +v); return; }
    var o = e.target.closest && e.target.closest('[data-open]');
    if (o) { if (stage) stage.open(); else if (flat()) select(0); else wanted = wanted == null ? 'open' : wanted; return; }
    var a = e.target.closest && e.target.closest('a[href^="#"]'); if (!a) return;
    if (toHash(a.getAttribute('href').slice(1), e.detail === 0)) e.preventDefault();      // detail 0: followed from the keyboard, so focus follows too
  });
  /* arrow keys step from pan to pan while the stage is in view */
  document.addEventListener('keydown', function (e) {
    if ((e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') || !stage || flat() || e.altKey || e.ctrlKey || e.metaKey) return;
    if (window.scrollY > pinnedEnd() + 10 || (e.target.closest && e.target.closest('input, select, textarea, dialog, .chips, video'))) return;
    var order = SCENES.map(function (_, k) { return k; }).concat(['book']), i = order.indexOf(curScene);
    i = i < 0 ? (e.key === 'ArrowRight' ? 0 : order.length - 1) : (i + (e.key === 'ArrowRight' ? 1 : -1) + order.length) % order.length;
    e.preventDefault(); select(order[i]);
  });

  /* the stage rests while a still covers it */
  var ticking = false;
  function onScroll() {
    if (ticking) return; ticking = true;
    requestAnimationFrame(function () {
      ticking = false;
      var vh = window.innerHeight, covered = false;
      stills.forEach(function (p) { var r = p.getBoundingClientRect(); if (r.top <= 0 && r.bottom >= vh) covered = true; });
      if (stills.length && stills[0].getBoundingClientRect().top <= 0) covered = true;      // the stills are one unbroken run
      if (endSec && endSec.getBoundingClientRect().top < vh) covered = false;                // the last section is the stage again
      // the thread down the side of the page: where you are
      var at = 0; trailLinks.forEach(function (a, n) { var t = document.getElementById(a.getAttribute('href').slice(1)); if (t && t.getBoundingClientRect().top < vh * .55) at = n; });
      trailLinks.forEach(function (a, n) { if (n === at) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); a.classList.toggle('is-done', n < at); });
      top.classList.toggle('is-over', stills.length > 0 && stills[0].getBoundingClientRect().top < 70);
      if (stage) stage.rest(covered);
    });
  }
  window.addEventListener('scroll', onScroll, { passive: true }); window.addEventListener('resize', onScroll); onScroll();
  if (mq.addEventListener) mq.addEventListener('change', function () { location.reload(); });
  /* ---------- flat version: no WebGL, or the stage failed to load ---------- */
  function strokeMask(seed) {
    var c = document.createElement('canvas'); c.width = 600; c.height = 500;
    var g = c.getContext('2d'), r = function () { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    g.strokeStyle = '#000'; g.lineCap = 'round';
    for (var i = 0; i < 150; i++) {
      var v = i / 149, d = Math.abs(v - .5) * 2, y = 30 + v * 440 + (r() - .5) * 4;
      var x0 = 22 + d * d * 46 + r() * 22, x1 = 590 - d * d * 70 - r() * r() * 190;
      g.lineWidth = 6.5 + r() * 3; g.beginPath(); g.moveTo(x0, y); g.bezierCurveTo(200, y - 9, 400, y + 7, x1, y - 3); g.stroke();
    }
    return c.toDataURL();
  }
  function goFlat(why) {
    if (flat()) return;
    html.classList.add('flat'); html.classList.remove('gl', 'gl-ready');
    if (why && window.console) console.info('Stage: flat version (' + why + ')');
    panEls.forEach(function (el, k) {
      var lk = SCENES[k].looks[0], img = document.createElement('img'), m = 'url(' + strokeMask(7 + k * 13) + ')';
      img.className = 'flat-swatch'; img.src = 'assets/photos/web/' + lk[0]; img.alt = lk[4]; img.loading = 'lazy';
      img.style.objectPosition = lk[1] + '% ' + lk[2] + '%'; img.style.webkitMaskImage = m; img.style.maskImage = m;
      el.insertBefore(img, q('.swatch', el));
    });
    qa('.scene').forEach(function (e) { e.classList.add('on', 'swept', 'detail'); });
    stageSec.insertBefore(nav, panEls[0]); panEls[0].classList.add('cur'); navLinks[0].setAttribute('aria-current', 'true');
    SCENES.forEach(function (_, k) { setLook(k); });
  }

  /* ---------- hand over to the stage ---------- */
  function setOn(el, on, swept, detail) {
    if (el.classList.contains('on') !== on) el.classList.toggle('on', on);
    if (el.classList.contains('detail') !== !!detail) el.classList.toggle('detail', !!detail);
    if (el.classList.contains('swept') !== !!swept) { el.classList.toggle('swept', !!swept); var b = q('.swatch', el); if (b && b.getAttribute('aria-hidden') !== 'true') b.tabIndex = swept ? 0 : -1; }
  }
  var api = {
    pans: PANS, scenes: SCENES, portrait: portrait, reduced: reduced, section: stageSec, rectFor: rectFor, lookIdx: lookIdx, photo: photo,
    windows: qa('canvas.gfx'), stills: stills, end: endSec, clip: q('.class-clip video'),
    /* called by the stage on every frame it draws. st: { intro, open, scene (index, 'book' or -1), on (its type is up), ready (its picture is down) } */
    onState: function (st) {
      setOn(sceneEls.intro, st.intro); setOn(sceneEls.open, st.open);
      panEls.forEach(function (el, k) { var me = st.scene === k; setOn(el, (me && st.on) || st.next === k, me && st.on && st.ready, me && st.detail); });
      setOn(bookSec, st.scene === 'book' && st.on, false, st.scene === 'book' && st.on);
      if (endSec) endSec.classList.toggle('on', st.scene === 'end' && st.on);
      html.classList.toggle('is-end', st.scene === 'end');
      html.classList.toggle('is-dim', typeof st.scene === 'number' && st.scene >= 0);      // the stage is quiet: the header and label take the light type
      top.classList.toggle('is-leaflet', st.scene === 'book' && st.on);
      var hq = q('.w-top [data-quote]'); if (hq) hq.setAttribute('data-quote', typeof st.scene === 'number' && st.scene >= 0 ? SCENES[st.scene].quote : '');      // the header quote opens on the pan you are looking at
      curScene = st.scene;
      var p = typeof st.scene === 'number' && st.scene >= 0 ? SCENES[st.scene].pan : st.scene === 'book' ? 7 : -1;
      if (p !== curPan) {
        curPan = p;
        navLinks.forEach(function (a, k) { if (k === p) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
        if (navLinks[p] && nav.scrollWidth > nav.clientWidth) nav.scrollTo({ left: navLinks[p].offsetLeft - 40, behavior: reduced ? 'auto' : 'smooth' });
      }
    },
    onHover: function (p) { navLinks.forEach(function (a, k) { a.classList.toggle('hot', k === p); }); },
    go: function (p) { var k = sceneOfPan(p); if (k >= 0) select(k); else toHash(PANS[p].id); },
    next: nextLook,
    ready: function () { html.classList.add('gl-ready'); }
  };

  var ok = false;
  try { var t = document.createElement('canvas'); ok = !!(window.WebGL2RenderingContext && t.getContext('webgl2')); } catch (e) {}
  if (/[?&]flat\b/.test(qs) || !ok) { goFlat(ok ? 'asked for' : 'no WebGL 2'); if (location.hash) setTimeout(function () { toHash(location.hash.slice(1)); }, 80); return; }
  html.classList.add('gl');
  sceneEls.intro.classList.add('on');
  var fontsReady = document.fonts && document.fonts.load ? Promise.race([
    (function () { var cs = getComputedStyle(html), d = cs.getPropertyValue('--display').trim() || 'sans-serif', t = cs.getPropertyValue('--sans').trim() || 'sans-serif';   // whatever world.css names
      return Promise.all([document.fonts.load((cs.getPropertyValue('--dw-mark').trim() || '500') + ' 80px ' + d), document.fonts.load('300 40px ' + d), document.fonts.load('500 30px ' + t)]); })(),
    new Promise(function (r) { setTimeout(r, 2200); })]) : Promise.resolve();
  Promise.all([import('./stage.js'), fontsReady]).then(function (r) {
    return r[0].init(api, document.getElementById('stage'));
  }).then(function (st) {
    stage = st; window.__stage = stage; onScroll();
    var sent = q('.sample .signup-done'); if (sent && window.MutationObserver) new MutationObserver(function () { if (!sent.hidden) stage.act('mark', 'sent'); }).observe(sent, { attributes: true, attributeFilter: ['hidden'] });
    // the pictures further down the page are decoded ahead, one at a time, so the first scroll into them does not wait for it
    setTimeout(function () { var imgs = qa('.still img'); (function next() { var im = imgs.shift(); if (!im) return; im.loading = 'eager'; var d = im.decode ? im.decode() : null; if (d && d.then) d.then(next, next); else setTimeout(next, 200); })(); }, 3500);
    if (wanted === 'open') stage.open(); else if (wanted != null) select(wanted); else if (location.hash) toHash(location.hash.slice(1));
  }).catch(function (e) { if (window.console) console.error(e); goFlat('stage failed'); });
})();
