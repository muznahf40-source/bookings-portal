/* ==========================================================================
   Muses by Muz: site behaviour. Plain JavaScript, no build step, works from a
   folder (file://). Content comes from data/content.js (window.MUSES).

   Public API (window.Muses):
     mountChrome()            header, phone bottom bar, footer, style chooser, concept switch
     setStyle(id)             'signature' | 'softglam' | 'editorial'
     openBooking(serviceId?, opts?)   the slot picker
     openCheckout(productSlug)
     openSignup()             the free guide sign-up
     submit(hookName, payload)  THE ONLY PLACE DATA WOULD LEAVE THE PAGE (see HANDOFF.md)
     render(root?)            fills any [data-render] mounts inside root
   Auto-wiring: [data-book], [data-buy], [data-signup], [data-inquire].
   ========================================================================== */
(function () {
  'use strict';

  var M = window.MUSES || {};
  var doc = document;
  var root = doc.documentElement;
  var PHOTOS = 'assets/photos/web/';

  var STYLES = [
    { id: 'signature', name: 'Signature', swatch: ['#8C583A', '#F3E6D3', '#C90042'] },
    { id: 'softglam',  name: 'Soft glam', swatch: ['#F7EEEA', '#EBD8D0', '#8E3B52'] },
    { id: 'editorial', name: 'Editorial', swatch: ['#1E2A27', '#F7E2BC', '#E0A458'] }
  ];

  /* ---------- small helpers ---------- */
  function $(sel, ctx) { return (ctx || doc).querySelector(sel); }
  function $all(sel, ctx) { return Array.prototype.slice.call((ctx || doc).querySelectorAll(sel)); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function money(n) { return n === 0 ? 'Free' : n < 0 ? '\u2212$' + Number(-n).toLocaleString('en-US') : '$' + Number(n).toLocaleString('en-US'); }
  function byId(list, id, key) { key = key || 'id'; for (var i = 0; i < (list || []).length; i++) if (list[i][key] === id) return list[i]; return null; }
  function service(id) { return byId(M.services, id); }
  function product(slug) { return byId(M.products, slug, 'slug'); }
  function reducedMotion() { return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches; }
  function concept(note) { return ' data-concept="' + esc(note) + '"'; }

  // Storage can be blocked (private windows, file:// in some browsers). Never let it throw.
  var store = {
    get: function (k) { try { return window.localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { window.localStorage.setItem(k, v); } catch (e) { /* carry on without it */ } }
  };

  /* ---------- dates ---------- */
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function iso(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function fromIso(s) { var p = s.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function addDays(d, n) { var x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() + n); return x; }
  function mins(t) { var p = t.split(':'); return +p[0] * 60 + +p[1]; }
  function hhmm(m) { return pad(Math.floor(m / 60)) + ':' + pad(m % 60); }
  function time12(t) { var m = mins(t), h = Math.floor(m / 60), mm = m % 60; return ((h + 11) % 12 + 1) + ':' + pad(mm) + (h < 12 ? 'am' : 'pm'); }
  function longDate(s) { return fromIso(s).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }); }
  function longDateY(s) { return fromIso(s).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }); }
  function shortDate(s) { return fromIso(s).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }); }
  function duration(m) { if (m < 60) return m + ' minutes'; var h = Math.floor(m / 60), r = m % 60; return h + (h === 1 ? ' hour' : ' hours') + (r ? ' ' + r + ' minutes' : ''); }

  // Deterministic hash (FNV-1a) so the demo calendar looks the same on every visit. No Math.random.
  function hash(str) { var h = 2166136261; for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

  /* ==========================================================================
     STYLE
     ========================================================================== */
  function validStyle(id) { return !!byId(STYLES, id); }
  function setStyle(id, opts) {
    if (!validStyle(id)) id = 'signature';
    root.setAttribute('data-style', id);
    if (!opts || opts.save !== false) store.set('muses.style', id);
    $all('[data-style-set]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-style-set') === id)); });
    var meta = $('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', byId(STYLES, id).swatch[0]);
    return id;
  }
  function initialStyle() {
    var q = null;
    try { q = new URLSearchParams(window.location.search).get('style'); } catch (e) { q = null; }
    if (q && validStyle(q)) return q;
    var s = store.get('muses.style');
    return validStyle(s) ? s : (validStyle(root.getAttribute('data-style')) ? root.getAttribute('data-style') : 'signature');
  }

  /* ==========================================================================
     SUBMIT: the one hook. Nothing on this site sends data anywhere else.
     ==========================================================================
     Hook names: booking (a request: it should email Muznah), weddingInquiry, dateHold, newsletter, checkout.
     To go live, replace the body of this function with a call to your booking
     tool, form service or email tool (see HANDOFF.md for what each hook carries).
     It must keep returning a promise so the success screens still appear.        */
  function submit(hookName, payload) {
    payload = payload || {};
    var record = { hook: hookName, payload: payload, at: new Date().toISOString() };
    submit.log.push(record);
    var C = window.MUSES_CONFIG || {};
    var jobs = [];

    function line(k, v) { return v == null || v === '' ? '' : k + ': ' + v; }
    function summary() {
      var c = payload.client || payload, out = [];
      if (hookName === 'booking') {
        out.push(line('Service', payload.serviceName), line('Where', payload.where + (payload.zone != null ? ' (zone ' + payload.zone + ')' : '')),
          line('Date', payload.date), line('Time', payload.time), line('Length (min)', payload.minutes),
          line('Hair', payload.addons && payload.addons.hair), line('Body glow', payload.addons && payload.addons.bodyGlow ? 'yes' : ''),
          line('Early morning', payload.addons && payload.addons.earlyMorning ? 'yes' : ''),
          line('Total', payload.total != null ? '$' + payload.total : ''), line('Retainer', payload.retainer != null ? '$' + payload.retainer : ''),
          line('Address', c.address), line('Notes', c.notes));
        (payload.lines || []).forEach(function (l) { out.push('  - ' + (l.label || l.name || JSON.stringify(l)) + (l.amount != null ? ': $' + l.amount : '')); });
      } else if (hookName === 'weddingInquiry') {
        out.push(line('Type', payload.type), line('Date', payload.date), line('Notes', payload.notes));
        var e = payload.estimate || {};
        out.push(line('Estimated total', e.total != null ? '$' + e.total : ''), line('People', e.people), line('Services', e.services));
        out.push(line('Estimator', JSON.stringify(payload.estimator || {})));
      } else {
        out.push(JSON.stringify(payload));
      }
      return out.filter(Boolean).join('\n');
    }
    var who = (payload.client && payload.client.name) || payload.name || '';
    var mail = (payload.client && payload.client.email) || payload.email || '';
    var phone = (payload.client && payload.client.phone) || payload.phone || '';

    // 1. Save every request (bookings, wedding inquiries, date holds, guide sign-ups, purchase interest) so it shows in the portal and the Studio app.
    if (C.supabaseUrl && C.supabaseKey) {
      var otherTypes = { dateHold: 'Date hold request (website)', newsletter: 'Guide sign-up (website)', checkout: 'Purchase interest (website)' };
      var row = (hookName !== 'booking' && hookName !== 'weddingInquiry') ? {
        name: who || mail || 'Website visitor', email: mail, phone: phone || null, event_type: otherTypes[hookName] || ('Website message (' + hookName + ')'),
        preferred_date: payload.date || null, service: payload.serviceName || null, message: summary()
      } : hookName === 'booking' ? {
        name: who, email: mail, phone: phone, event_type: 'Booking request (website)',
        preferred_date: payload.date || null, ready_by_time: payload.time || null,
        glam_location: payload.where === 'onsite' ? 'Muznah comes to me' : payload.where === 'remote' ? 'Remote (call)' : 'My studio',
        client_address: (payload.client && payload.client.address) || null,
        service: payload.serviceName || null,
        hair_service: payload.addons && payload.addons.hair ? String(payload.addons.hair) : null,
        message: summary()
      } : {
        name: who, email: mail, phone: phone || null, event_type: payload.type || 'Wedding inquiry (website)',
        preferred_date: payload.date || null,
        guest_count: payload.estimate && payload.estimate.people ? Number(payload.estimate.people) : null,
        service: 'Wedding estimator', message: summary()
      };
      jobs.push(fetch(C.supabaseUrl + '/rest/v1/inquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', apikey: C.supabaseKey, Authorization: 'Bearer ' + C.supabaseKey, Prefer: 'return=minimal' },
        body: JSON.stringify(row)
      }).then(function (r) { if (!r.ok) throw new Error('save failed ' + r.status); }));
    }

    // 2. Email alert to Muznah for every hook.
    if (C.web3formsKey) {
      var subjects = { booking: 'New booking request', weddingInquiry: 'New wedding inquiry', dateHold: 'Date hold request', newsletter: 'New guide sign-up', checkout: 'Guide purchase interest' };
      jobs.push(fetch('https://api.web3forms.com/submit', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ access_key: C.web3formsKey, subject: (subjects[hookName] || 'Website message') + (who ? ' from ' + who : mail ? ' from ' + mail : ''),
          from_name: 'Muses by Muz website', name: who || mail, email: mail, phone: phone, message: summary() })
      }).then(function (r) { if (!r.ok) throw new Error('email failed ' + r.status); }));
    }

    if (!jobs.length) { if (window.console) console.warn('[Muses.submit] no keys configured; ' + hookName + ' was not sent'); return Promise.reject(new Error('not configured')); }

    // Succeed if at least one route (saved or emailed) worked, so a request is never lost to one outage.
    return Promise.all(jobs.map(function (j) { return j.then(function () { return true; }, function (e) { if (window.console) console.error(e); return false; }); }))
      .then(function (res) {
        if (!res.some(Boolean)) { toast('Something went wrong sending that. Please try again or message me on Instagram.'); throw new Error('send failed'); }
        return { ok: true, hook: hookName, payload: payload };
      });
  }
  submit.log = [];

  var toastTimer, toastEl = null;
  function toast(msg) {
    var t = toastEl;
    if (!t) {
      t = doc.createElement('div');
      t.id = 'muses-toast'; t.className = 'toast'; t.setAttribute('role', 'status'); t.setAttribute('aria-live', 'polite');
      toastEl = t;
    }
    // A dialog sits in the top layer, so the toast must live inside the open one to be seen.
    var open = $('dialog[open]');
    (open || doc.body).appendChild(t);
    t.textContent = msg;
    t.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('is-on'); }, 5200);
  }

  /* ==========================================================================
     DIALOGS: native <dialog> gives a focus trap, Escape to close and a top layer.
     We also return focus to whatever opened it.
     ========================================================================== */
  var lastOpener = null;
  function getDialog(id, cls, label) {
    var d = doc.getElementById(id);
    if (d) return d;
    d = doc.createElement('dialog');
    d.id = id; d.className = 'dlg ' + cls; d.setAttribute('aria-label', label);
    doc.body.appendChild(d);
    d.addEventListener('close', function () {
      if (!$('dialog[open]')) root.classList.remove('dlg-open');
      var back = d._opener; d._opener = null;
      if (back && !d._handoff && doc.body.contains(back) && back.focus) back.focus();
      d._handoff = false;
    });
    d.addEventListener('click', function (e) { if (e.target === d) d.close(); });   // click on the backdrop
    return d;
  }
  function showDialog(d, opener) {
    // If another dialog is open (look panel, say), close it and inherit its opener.
    var inherited = null;
    $all('dialog[open]').forEach(function (o) { if (o !== d) { inherited = o._opener; o._handoff = true; o.close(); } });
    d._opener = inherited || opener || lastOpener || doc.activeElement;
    lastOpener = null;
    root.classList.add('dlg-open');
    if (!d.open) { if (d.showModal) d.showModal(); else d.setAttribute('open', ''); }
  }
  function closeBtn(label) { return '<button type="button" class="dlg-x" data-close aria-label="' + esc(label || 'Close') + '"><span aria-hidden="true"></span></button>'; }

  /* ==========================================================================
     CHROME: header, phone bottom bar, footer, style chooser, concept switch
     ========================================================================== */
  function announceHtml() {
    return '<div class="announce s-ground2"><div class="wrap announce-in"><p>Free soft glam guide (PDF).</p>' +
      '<button type="button" class="linkbtn" data-signup>Get the guide</button></div></div>';
  }
  function navLinks() {
    return [
      { href: 'index.html#book', label: 'Book', book: true },     // opens the slot picker; the href is only a no-script fallback
      { href: 'learn.html', label: 'Learn' },
      { href: 'index.html#weddings', label: 'Bridal' },
      { href: 'index.html#about', label: 'About' }
    ];
  }
  function headerHtml() {
    var links = navLinks().map(function (l) { return '<li><a href="' + l.href + '"' + (l.book ? ' data-book' : '') + '>' + l.label + '</a></li>'; }).join('');
    return '<header class="hdr s-ground"><div class="wrap hdr-in">' +
      '<a class="brandmark" href="index.html" aria-label="' + esc(M.brand.name) + ', home"><span class="bm-a">Muses</span> <span class="bm-b">by Muz</span></a>' +
      '<button type="button" class="navtoggle" aria-expanded="false" aria-controls="site-nav">Menu</button>' +
      '<nav id="site-nav" class="nav" aria-label="Main"><ul>' + links + '</ul></nav>' +
      '<button type="button" class="btn btn-book hdr-book" data-book>Book a slot</button>' +
      '</div></header>';
  }
  function bottomBarHtml() {
    return '<div class="bbar s-paper" role="navigation" aria-label="Quick actions">' +
      '<button type="button" class="btn btn-book" data-book>Book a slot</button>' +
      '<a class="bbar-link" href="index.html#weddings">Bridal</a>' +
      '<a class="bbar-link" href="learn.html">Learn</a></div>';
  }
  function footerHtml() {
    var L = M.links || {};
    return '<footer class="ftr s-ground2"><div class="wrap">' +
      '<div class="ftr-top">' +
        '<div class="ftr-brand"><p class="ftr-mark">' + esc(M.brand.name) + '</p><p>' + esc(M.brand.locationLine) + '.</p>' +
          '<button type="button" class="btn btn-book" data-book>Book a slot</button></div>' +
        '<nav class="ftr-nav" aria-label="Footer"><ul>' +
          '<li><a href="index.html#book" data-book>Book a slot</a></li><li><a href="index.html#weddings">Bridal and groups</a></li>' +
          '<li><a href="learn.html">Learn from me</a></li><li><a href="index.html#policies">Policies and FAQ</a></li></ul></nav>' +
        '<div class="ftr-social"><ul>' +
          '<li><a href="' + esc(L.instagram) + '" rel="noopener" target="_blank">Instagram <span>' + esc(M.brand.handle) + '</span></a></li>' +
          '<li><a href="' + esc(L.tiktok) + '" rel="noopener" target="_blank">TikTok <span>' + esc(M.brand.handle) + '</span></a></li>' +
          '<li><a href="' + esc(L.portal) + '" rel="noopener" target="_blank">Client portal <span>for booked clients</span></a></li>' +
          '<li><button type="button" class="linkbtn" data-signup>Free basics guide</button></li></ul></div>' +
      '</div>' +
      '<div class="ftr-base">' +
        '<p class="ftr-small">&copy; Muses by Muz, Houston</p>' +
      '</div></div></footer>';
  }
  function stylePickHtml() {
    var btns = STYLES.map(function (s) {
      return '<button type="button" class="sp-opt" data-style-set="' + s.id + '" aria-pressed="false">' +
        '<span class="sp-sw" aria-hidden="true"><i style="background:' + s.swatch[0] + '"></i><i style="background:' + s.swatch[1] + '"></i><i style="background:' + s.swatch[2] + '"></i></span>' +
        '<span class="sp-name">' + s.name + '</span></button>';
    }).join('');
    return '<div class="stylepick" role="group" aria-label="Site style">' +
      '<button type="button" class="sp-toggle" aria-expanded="false" aria-label="Site style"><span class="sp-dot" aria-hidden="true"></span><span class="sp-word">Style</span></button>' +
      '<div class="sp-list"><span class="sp-label" aria-hidden="true">Style</span>' + btns + '</div></div>';
  }

  var chromeMounted = false;
  function mountChrome() {
    if (chromeMounted) return;
    chromeMounted = true;
    // Pages in the new world (<html data-world>) bring their own header and footer and have no style chooser.
    if (root.hasAttribute('data-world')) return;
    function slot(name, html, where) {
      var s = $('[data-chrome="' + name + '"]');
      if (!s) {
        s = doc.createElement('div'); s.setAttribute('data-chrome', name);
        if (where === 'top') doc.body.insertBefore(s, doc.body.firstChild); else doc.body.appendChild(s);
      }
      s.innerHTML = html;
      return s;
    }
    // Order matters for pages that have no slots: announce above header.
    if (!$('[data-chrome="header"]')) { slot('header', headerHtml(), 'top'); slot('announce', announceHtml(), 'top'); }
    else { slot('header', headerHtml()); if ($('[data-chrome="announce"]')) slot('announce', announceHtml()); else { var a = doc.createElement('div'); a.setAttribute('data-chrome', 'announce'); a.innerHTML = announceHtml(); var h = $('[data-chrome="header"]'); h.parentNode.insertBefore(a, h); } }
    slot('footer', footerHtml());
    slot('bottombar', bottomBarHtml());
    slot('stylepick', stylePickHtml());
    root.classList.add('has-bbar');

    var toggle = $('.navtoggle'), nav = $('#site-nav');
    if (toggle) {
      toggle.addEventListener('click', function () {
        var open = toggle.getAttribute('aria-expanded') !== 'true';
        toggle.setAttribute('aria-expanded', String(open)); nav.classList.toggle('is-open', open);
        toggle.textContent = open ? 'Close' : 'Menu';
      });
      nav.addEventListener('click', function (e) { if (e.target.closest('a')) { toggle.setAttribute('aria-expanded', 'false'); nav.classList.remove('is-open'); toggle.textContent = 'Menu'; } });
    }
    var spt = $('.sp-toggle');
    if (spt) spt.addEventListener('click', function () {
      var open = spt.getAttribute('aria-expanded') !== 'true';
      spt.setAttribute('aria-expanded', String(open)); spt.parentNode.classList.toggle('is-open', open);
    });
    setStyle(root.getAttribute('data-style') || 'signature', { save: false });
  }

  /* ==========================================================================
     BOOKING: the slot picker
     ========================================================================== */
  var B = null;   // booking state

  function rules() { return M.slotRules || {}; }
  function bookRange() { var t = new Date(); var min = addDays(t, 1); return { min: min, max: addDays(t, rules().daysAhead || 60) }; }
  function hairStyle(id) { var s = service(id); return s && s.group === 'hair' ? s : null; }
  function addonFor(id) { return byId(M.addons, id); }
  function addonApplies(id, svc) { var a = addonFor(id); return !!(a && svc && a.appliesTo && a.appliesTo.indexOf(svc.group) > -1 && !svc.remote); }

  function totalMinutes(st) {
    var svc = service(st.serviceId); if (!svc) return 0;
    var h = st.hair ? hairStyle(st.hair) : null;
    return svc.minutes + (h ? h.minutes : 0);
  }
  function specialOn(svc) { if (!svc || !svc.specialUntil) return false; var t = new Date(), today = t.getFullYear() + '-' + pad(t.getMonth() + 1) + '-' + pad(t.getDate()); return today <= svc.specialUntil; }
  function groupSize(svc, n) {
    var l = svc.groupSizes || [], g = l[0];
    for (var i = 0; i < l.length; i++) if (l[i].people === +n) g = l[i];
    var on = specialOn(svc);
    return { people: g.people, regular: g.regular, special: on, price: on ? g.price : g.regular };
  }
  /* The price of the current selection. Edit the rules here if the business rules change. */
  function quote(st) {
    var svc = service(st.serviceId); if (!svc) return null;
    var lines = [], onsite = st.where === 'onsite';
    var base = onsite ? svc.onsite : svc.studio, gs = null;
    if (svc.groupSizes) { gs = groupSize(svc, st.people); base = gs.price; }
    lines.push({ label: svc.name + (gs ? ', ' + gs.people + ' people' + (gs.special ? ' (regular ' + money(gs.regular) + ', limited-time special)' : '') : svc.remote ? '' : onsite ? ', on-site' : ', at the studio'), amount: base });
    if (onsite) { var z = byId(M.zones, st.zone); if (z && z.fee) lines.push({ label: 'Travel, ' + z.name.toLowerCase(), amount: z.fee }); }
    if (st.bodyGlow && addonApplies('body-glow', svc)) lines.push({ label: 'Body glow', amount: addonFor('body-glow').price });
    var h = st.hair && addonApplies('add-hair', svc) ? hairStyle(st.hair) : null;
    if (h) {
      lines.push({ label: 'Hair: ' + h.name, amount: h.studio });
      if (M.comboOff && svc.group !== 'hair') lines.push({ label: 'Makeup and hair together, ' + Math.round(M.comboOff * 100) + '% off', amount: -Math.round((base + h.studio) * M.comboOff) });
    }
    if (st.time && mins(st.time) < 7 * 60) lines.push({ label: 'Early morning start', amount: addonFor('early').price });
    var total = lines.reduce(function (s, l) { return s + l.amount; }, 0);
    var retainer = 0;
    if (typeof svc.retainer === 'number') retainer = Math.min(svc.retainer, total);
    else if (svc.retainer === '50%') retainer = Math.round(total * 0.5);
    return { lines: lines, total: total, retainer: retainer, balance: total - retainer, minutes: totalMinutes(st) };
  }

  function dayState(dateStr, st) {
    var svc = service(st.serviceId), d = fromIso(dateStr), r = rules(), range = bookRange();
    if (d < range.min || d > range.max) return { open: false, why: 'outside the booking window' };
    var dow = d.getDay();
    if ((r.openDays || []).indexOf(dow) < 0) return { open: false, why: 'closed' };
    if (svc && svc.weekdaysOnly && (dow === 0 || dow === 6)) return { open: false, why: 'weekdays only' };
    if ((r.closedDates || []).indexOf(dateStr) > -1) return { open: false, why: 'closed' };
    var free = slotsFor(dateStr, st).filter(function (s) { return !s.taken; }).length;
    return free ? { open: true, free: free } : { open: false, why: 'fully booked' };
  }
  function slotsFor(dateStr, st) {
    var r = rules(), out = [], need = totalMinutes(st) || 60;
    var sat = fromIso(dateStr).getDay() === 6;
    var pct = (typeof r.takenPercent === 'number' ? r.takenPercent : 0) + (sat && r.takenPercent ? 18 : 0);
    function booked(t) { return hash(r.seed + '|' + dateStr + '|' + t) % 100 < pct; }
    if (st.where === 'onsite') (r.earlyStarts || []).forEach(function (t) { out.push({ time: t, early: true, taken: booked(t) }); });
    for (var m = mins(r.open); m + need <= mins(r.close); m += r.stepMinutes) { var t = hhmm(m); out.push({ time: t, early: false, taken: booked(t) }); }
    // after a booked slot the next two hours stay free (slotRules.gapAfter), so those starts are not offered either
    var gap = r.gapAfter || 0, lastBooked = -1e9;
    out.forEach(function (o) { var mm = mins(o.time); if (o.taken) lastBooked = mm; else if (mm - lastBooked < gap) o.taken = true; });
    return out;
  }
  function timeStillValid(st) {
    if (!st.date || !st.time) return false;
    if (!dayState(st.date, st).open) return false;
    var s = byId(slotsFor(st.date, st), st.time, 'time');
    return !!(s && !s.taken);
  }

  function bookingSteps(st) {
    var svc = service(st.serviceId);
    var steps = ['service'];
    if (!svc || !svc.remote) steps.push('where');
    steps.push('when', 'details', 'review');
    return steps;
  }
  var STEP_TITLES = { service: 'What are we doing?', where: 'Where, and any extras?', when: 'Pick a day and a time', details: 'Your details', review: 'Check it over', done: 'Your request is with me' };
  function retainerWord(svc) { return svc && svc.retainer === '50%' ? 'A 50% retainer' : 'A retainer'; }

  function openBooking(serviceId, opts) {
    opts = opts || {};
    var svc = serviceId ? service(serviceId) : null;
    if (svc && svc.track !== 'slot') svc = null;
    B = {
      serviceId: svc ? svc.id : null, where: svc ? (svc.remote ? 'remote' : 'studio') : 'studio', zone: 1,
      bodyGlow: false, hair: null, people: 2, date: null, time: null, viewMonth: null,
      name: '', email: '', phone: '', address: '', notes: opts.note || '', errors: {}, step: 'service', done: false
    };
    if (svc) {
      if (opts.hair && addonApplies('add-hair', svc) && hairStyle(opts.hair)) B.hair = opts.hair;
      B.step = bookingSteps(B)[1];
    }
    var d = getDialog('dlg-booking', 'dlg-booking', 'Book a slot');
    if (!d._wired) { wireBooking(d); d._wired = true; }
    showDialog(d, opts.opener);
    renderBooking(true);
  }

  function summaryHtml() {
    var svc = service(B.serviceId), q = svc ? quote(B) : null, rows = '';
    function row(k, v, cls) { return '<div class="sum-row' + (cls ? ' ' + cls : '') + '"><dt>' + k + '</dt><dd>' + v + '</dd></div>'; }
    if (!svc) return '<div class="sum-empty"><p class="sum-title">Your slot</p><p>Choose a service and it builds here as you go.</p></div>';
    rows += row('Service', esc(svc.name) + '<small>' + duration(q.minutes) + '</small>');
    if (svc.groupSizes) rows += row('People', String(groupSize(svc, B.people).people));
    rows += row('Where', svc.remote ? 'Phone or video' : B.where === 'onsite' ? 'I come to you<small>' + esc(byId(M.zones, B.zone).name + ': ' + byId(M.zones, B.zone).areas.join(', ')) + '</small>' : 'My studio');
    rows += row('When', B.date ? esc(shortDate(B.date)) + (B.time ? ' at ' + time12(B.time) : '<small>choose a time</small>') : '<span class="sum-pending">not chosen yet</span>');
    var extras = q.lines.slice(1).map(function (l) { return row(esc(l.label), money(l.amount), 'sum-extra'); }).join('');
    var totals = q.total === 0 ? '<div class="sum-total"><span>Total</span><strong class="price">Free</strong></div>' :
      '<div class="sum-total"><span>Total</span><strong class="price">' + money(q.total) + '</strong></div>' +
      '<p class="sum-ret">' + (svc.retainer === '50%' ? '50% retainer required: ' : 'Retainer ') + '<strong>' + money(q.retainer) + '</strong> after we talk, balance <strong>' + money(q.balance) + '</strong> on the day. ' + esc(M.brand.payment || '') + '</p>';
    return ''  +
      '<p class="sum-title">Your slot</p><dl class="sum-list">' + rows + extras + '</dl>' + totals;
  }

  function stepServiceHtml() {
    var html = '<p class="step-note step-ret">' + esc(M.brand.retainerNote) + '</p>';
    (M.serviceGroups || []).forEach(function (g) {
      var items = M.services.filter(function (s) { return s.group === g.id && s.track === 'slot' && !s.viaBridal; });
      if (g.id === 'bridal') {
        html += '<fieldset class="pick-group"><legend>Bridal</legend><a class="pick pick-wide pick-link" href="index.html#weddings" data-close-nav><span class="pick-box"><span class="pick-name">Bridal</span><span class="pick-meta">Wedding day, trial, bridal party and family. Everything in one place, with a free 15-minute call to start.</span><span class="pick-price price">Start here</span></span></a></fieldset>';
        return;
      }
      if (!items.length) return;
      html += '<fieldset class="pick-group"><legend>' + esc(g.id === 'hair' ? 'Hair only' : g.name) + '</legend>';
      items.forEach(function (s) {
        var price = s.studio === 0 ? 'Free' : (s.onsite || s.groupSizes ? 'from ' : '') + money(s.studio);
        html += '<label class="pick"><input type="radio" name="bk-service" value="' + s.id + '"' + (B.serviceId === s.id ? ' checked' : '') + ' data-fk="svc-' + s.id + '">' +
          '<span class="pick-box"><span class="pick-name">' + esc(s.name) + '</span><span class="pick-meta">' + duration(s.minutes) + (s.groupSizes ? ', 2 to 4 people' : '') + '</span><span class="pick-price price">' + price + '</span></span></label>';
      });
      html += '</fieldset>';
      if (g.id === 'makeup' && addonApplies('add-hair', service(B.serviceId))) html += '<fieldset class="pick-group"><legend>Add hair to your makeup</legend>' + hairPickHtml() + '</fieldset>';
    });
    return html + '<p class="step-note">Planning a wedding or a group? <a href="index.html#weddings" data-close-nav>Start with the bridal estimator</a> so you see a total first.</p>';
  }

  function hairPickHtml() {
    var html = '<p class="pick-sub">Pick a hair style and it joins this booking. ' + esc(addonFor('add-hair').detail) + '.</p><div class="pick-row">';
    html += '<label class="pick"><input type="radio" name="bk-hair" value=""' + (!B.hair ? ' checked' : '') + ' data-fk="hair-none"><span class="pick-box"><span class="pick-name">No hair</span></span></label>';
    addonFor('add-hair').styles.forEach(function (id) { var h = service(id); html += '<label class="pick"><input type="radio" name="bk-hair" value="' + id + '"' + (B.hair === id ? ' checked' : '') + ' data-fk="hair-' + id + '"><span class="pick-box"><span class="pick-name">' + esc(h.name) + '</span><span class="pick-meta">+' + h.minutes + ' min</span><span class="pick-price price">+' + money(h.studio) + '</span></span></label>'; });
    return html + '</div>';
  }

  function stepWhereHtml() {
    var svc = service(B.serviceId), html = '';
    if (svc.groupSizes) {
      html += '<fieldset class="pick-group"><legend>How many people?</legend>';
      if (specialOn(svc)) html += '<p class="step-note step-ret">Limited-time special through ' + esc(svc.specialLabel) + '. Book by then to get the special rate.</p>';
      svc.groupSizes.forEach(function (g0) {
        var g = groupSize(svc, g0.people);
        html += '<label class="pick pick-wide"><input type="radio" name="bk-people" value="' + g.people + '"' + (+B.people === g.people ? ' checked' : '') + ' data-fk="people-' + g.people + '"><span class="pick-box"><span class="pick-name">' + g.people + ' people</span><span class="pick-meta">' + (g.special ? 'Regular ' + money(g.regular) + ', limited-time special ' + money(g.price) : 'Group of ' + g.people) + '</span><span class="pick-price price">' + money(g.price) + '</span></span></label>';
      });
      html += '</fieldset>';
    }
    html += '<fieldset class="pick-group"><legend>Where</legend>';
    html += '<label class="pick pick-wide"><input type="radio" name="bk-where" value="studio"' + (B.where === 'studio' ? ' checked' : '') + ' data-fk="where-studio"><span class="pick-box"><span class="pick-name">I’ll come to the studio</span><span class="pick-meta">' + esc(M.brand.studioNote) + '</span><span class="pick-price price">' + (svc.groupSizes ? money(groupSize(svc, B.people).price) : money(svc.studio)) + '</span></span></label>';
    if (svc.onsite) html += '<label class="pick pick-wide"><input type="radio" name="bk-where" value="onsite"' + (B.where === 'onsite' ? ' checked' : '') + ' data-fk="where-onsite"><span class="pick-box"><span class="pick-name">Muznah comes to me</span><span class="pick-meta">Home, hotel or venue across Greater Houston</span><span class="pick-price price">' + money(svc.onsite) + '</span></span></label>';
    else html += '<p class="step-note">' + (svc.travelNote ? esc(svc.travelNote) : esc(svc.name) + ' is at the studio only.') + '</p>';
    if (svc.weekdaysOnly) html += '<p class="step-note">' + esc(svc.name) + ' is on a weekday.</p>';
    html += '</fieldset>';
    if (B.where === 'onsite') {
      html += '<fieldset class="pick-group"><legend>Your area</legend>';
      M.zones.forEach(function (z) {
        html += '<label class="pick pick-wide"><input type="radio" name="bk-zone" value="' + z.id + '"' + (B.zone === z.id ? ' checked' : '') + ' data-fk="zone-' + z.id + '"><span class="pick-box"><span class="pick-name">' + esc(z.areas.join(', ')) + '</span><span class="pick-meta">' + esc(z.name) + '</span><span class="pick-price price">' + (z.fee ? '+' + money(z.fee) : 'Included') + '</span></span></label>';
      });
      html += '</fieldset>';
    }
    var glow = addonApplies('body-glow', svc), hair = addonApplies('add-hair', svc);
    if (glow || hair) {
      html += '<fieldset class="pick-group"><legend>Extras</legend>';
      if (glow) { var g = addonFor('body-glow'); html += '<label class="pick pick-wide"><input type="checkbox" name="bk-glow"' + (B.bodyGlow ? ' checked' : '') + ' data-fk="glow"><span class="pick-box"><span class="pick-name">' + esc(g.name) + '</span><span class="pick-meta">' + esc(g.detail) + '</span><span class="pick-price price">+' + money(g.price) + '</span></span></label>'; }
      if (hair) {
        html += '<p class="pick-sub">Add hair to this slot. ' + esc(addonFor('add-hair').detail) + '.</p><div class="pick-row">';
        html += '<label class="pick"><input type="radio" name="bk-hair" value=""' + (!B.hair ? ' checked' : '') + ' data-fk="hair-none"><span class="pick-box"><span class="pick-name">No hair</span></span></label>';
        addonFor('add-hair').styles.forEach(function (id) { var h = service(id); html += '<label class="pick"><input type="radio" name="bk-hair" value="' + id + '"' + (B.hair === id ? ' checked' : '') + ' data-fk="hair-' + id + '"><span class="pick-box"><span class="pick-name">' + esc(h.name) + '</span><span class="pick-meta">+' + h.minutes + ' min</span><span class="pick-price price">+' + money(h.studio) + '</span></span></label>'; });
        html += '</div>';
      }
      html += '</fieldset>';
    }
    return html;
  }

  function calendarHtml() {
    var range = bookRange();
    if (!B.viewMonth) { var base = B.date ? fromIso(B.date) : range.min; B.viewMonth = { y: base.getFullYear(), m: base.getMonth() }; }
    var y = B.viewMonth.y, m = B.viewMonth.m, first = new Date(y, m, 1), days = new Date(y, m + 1, 0).getDate();
    var canPrev = new Date(y, m, 1) > new Date(range.min.getFullYear(), range.min.getMonth(), 1);
    var canNext = new Date(y, m, 1) < new Date(range.max.getFullYear(), range.max.getMonth(), 1);
    var title = first.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    var html = '<div class="cal" role="group" aria-label="Choose a day">' +
      '<div class="cal-head"><button type="button" class="cal-nav" data-cal="-1" aria-label="Previous month"' + (canPrev ? '' : ' disabled') + ' data-fk="cal-prev"><span aria-hidden="true">&lsaquo;</span></button>' +
      '<p class="cal-title" aria-live="polite">' + title + '</p>' +
      '<button type="button" class="cal-nav" data-cal="1" aria-label="Next month"' + (canNext ? '' : ' disabled') + ' data-fk="cal-next"><span aria-hidden="true">&rsaquo;</span></button></div>' +
      '<div class="cal-grid" data-calgrid><div class="cal-dow" aria-hidden="true"><span>Su</span><span>Mo</span><span>Tu</span><span>We</span><span>Th</span><span>Fr</span><span>Sa</span></div><div class="cal-days">';
    for (var b = 0; b < first.getDay(); b++) html += '<span class="cal-blank"></span>';
    // One tab stop in the grid: the chosen day, else the first open day in view.
    var tabDay = null, d, s, st;
    var states = [];
    for (d = 1; d <= days; d++) { s = y + '-' + pad(m + 1) + '-' + pad(d); st = dayState(s, B); states.push({ s: s, st: st }); if (B.date === s) tabDay = s; }
    if (!tabDay) for (d = 0; d < states.length; d++) if (states[d].st.open) { tabDay = states[d].s; break; }
    if (!tabDay) tabDay = states[0].s;
    states.forEach(function (o, i) {
      var open = o.st.open, sel = B.date === o.s;
      var label = longDate(o.s) + (open ? ', ' + o.st.free + ' times open' : ', ' + o.st.why);
      html += '<button type="button" class="cal-day' + (open ? ' is-open' : '') + (sel ? ' is-sel' : '') + '" data-date="' + o.s + '" data-fk="day-' + o.s + '" aria-label="' + esc(label) + '"' +
        (open ? ' aria-pressed="' + sel + '"' : ' aria-disabled="true"') + ' tabindex="' + (o.s === tabDay ? 0 : -1) + '">' + (i + 1) + '</button>';
    });
    html += '</div></div><p class="cal-key"><span class="key-open" aria-hidden="true"></span>Open <span class="key-shut" aria-hidden="true"></span>Closed or full. Arrow keys move between days.</p></div>';
    return html;
  }
  function timesHtml() {
    if (!B.date) return '<div class="times"><p class="times-empty">Choose a day and the open times show here.</p></div>';
    var list = slotsFor(B.date, B), groups = [
      { name: 'Early morning, adds ' + money(addonFor('early').price), f: function (s) { return s.early; } },
      { name: 'Morning', f: function (s) { return !s.early && mins(s.time) < 720; } },
      { name: 'Afternoon', f: function (s) { return mins(s.time) >= 720; } }
    ];
    var html = '<div class="times" role="group" aria-label="Times on ' + esc(longDate(B.date)) + '"><p class="times-date">' + esc(longDate(B.date)) + '</p>';
    groups.forEach(function (g) {
      var items = list.filter(g.f); if (!items.length) return;
      html += '<p class="times-label">' + g.name + '</p><div class="times-row">';
      items.forEach(function (s) {
        html += '<button type="button" class="time' + (B.time === s.time ? ' is-sel' : '') + '" data-time="' + s.time + '" data-fk="time-' + s.time + '"' +
          (s.taken ? ' disabled aria-label="' + time12(s.time) + ', taken"' : ' aria-pressed="' + (B.time === s.time) + '"') + '>' + time12(s.time) + '</button>';
      });
      html += '</div>';
    });
    return html + '</div>';
  }
  function stepWhenHtml() {
    return '<div class="when">' + calendarHtml() + timesHtml() + '</div>';
  }

  function field(name, label, type, value, extra) {
    var err = B.errors[name];
    return '<div class="field' + (err ? ' has-error' : '') + '"><label for="bk-' + name + '">' + label + '</label>' +
      (type === 'textarea'
        ? '<textarea id="bk-' + name + '" name="' + name + '" rows="3" ' + (extra || '') + '>' + esc(value) + '</textarea>'
        : '<input id="bk-' + name + '" name="' + name + '" type="' + type + '" value="' + esc(value) + '" ' + (extra || '') + (err ? ' aria-invalid="true" aria-describedby="bk-' + name + '-err"' : '') + '>') +
      (err ? '<p class="field-err" id="bk-' + name + '-err">' + esc(err) + '</p>' : '') + '</div>';
  }
  function stepDetailsHtml() {
    var svc = service(B.serviceId);
    return '<div class="fields">' +
      field('name', 'Your name', 'text', B.name, 'autocomplete="name" required') +
      field('email', 'Email', 'email', B.email, 'autocomplete="email" required') +
      field('phone', 'Mobile number', 'tel', B.phone, 'autocomplete="tel" required') +
      (B.where === 'onsite' ? field('address', 'Where am I coming to? Address or venue', 'text', B.address, 'autocomplete="street-address" required') : '') +
      field('notes', svc.remote ? 'Your wedding date and anything I should know' : 'Anything I should know? The event, your outfit, skin or lash notes', 'textarea', B.notes) +
      '</div>';
  }
  function stepReviewHtml() {
    var svc = service(B.serviceId), q = quote(B);
    var lines = q.lines.map(function (l) { return '<tr><td>' + esc(l.label) + '</td><td class="num">' + money(l.amount) + '</td></tr>'; }).join('');
    var where = svc.remote ? 'Phone or video call' : B.where === 'onsite' ? 'On-site: ' + esc(B.address) : 'At my studio';
    var pay = q.total === 0 ? '<p class="review-pay">This call is free.</p>' :
      '<div class="review-pay"><p><strong>Nothing is paid here.</strong> This sends your request to me. ' + (svc.retainer === '50%' ? 'A 50% retainer is required to confirm your booking: <span class="price">' + money(q.retainer) + '</span> once we have talked. It holds your slot and comes off your total; the balance of ' + money(q.balance) + ' is due on the day.' : 'Once we have talked, ' + lower(retainerWord(svc)) + ' of <span class="price">' + money(q.retainer) + '</span> holds your slot and comes off your total; the balance of ' + money(q.balance) + ' is due on the day.') + '</p><p>' + esc(M.brand.payment || '') + '</p></div>';
    return '<div class="review"><p class="review-when">' + esc(longDate(B.date)) + ' at ' + time12(B.time) + '</p>' +
      '<p class="review-where">' + where + '. ' + duration(q.minutes) + '.</p>' +
      '<table class="review-lines"' + (q.total ? '' : '') + '><tbody>' + lines + '</tbody><tfoot><tr><td>Total</td><td class="num">' + money(q.total) + '</td></tr></tfoot></table>' +
      pay + '<p class="review-who">' + esc(B.name) + ', ' + esc(B.email) + ', ' + esc(B.phone) + '</p></div>';
  }
  function stepDoneHtml() {
    var svc = service(B.serviceId), dq = quote(B);
    return '<div class="done"><p class="done-when">' + esc(svc.name) + '<br>' + esc(longDate(B.date)) + ' at ' + time12(B.time) + '</p>' +
      '<p>Your request is with me. I will call you at ' + esc(B.phone) + ' to talk it through and confirm. ' + (svc.remote ? 'The call link comes with my confirmation.' : B.where === 'onsite' ? 'My arrival time comes with my confirmation.' : 'The studio is in the Medical Center.') + '</p>' +
      (dq.total && svc.retainer === '50%' ? '<p>A 50% retainer (' + money(dq.retainer) + ') confirms your booking. ' + esc(M.brand.payment || '') + '</p>' : '') +
      '<div class="done-actions"><button type="button" class="btn btn-ink" data-ics data-fk="ics">Add to calendar</button>' +
      '<button type="button" class="btn btn-ghost" data-signup>Get my free basics guide</button></div></div>';
  }
  function lower(t) { return t.charAt(0).toLowerCase() + t.slice(1); }

  function renderBooking(focusHeading) {
    var d = $('#dlg-booking'); if (!d) return;
    var steps = bookingSteps(B), idx = steps.indexOf(B.step), svc = service(B.serviceId);
    var fk = !focusHeading && doc.activeElement && d.contains(doc.activeElement) ? doc.activeElement.getAttribute('data-fk') : null;
    var scroller = $('.bk-body', d), keepScroll = scroller && !focusHeading ? scroller.scrollTop : 0;
    var body = B.done ? stepDoneHtml() : { service: stepServiceHtml, where: stepWhereHtml, when: stepWhenHtml, details: stepDetailsHtml, review: stepReviewHtml }[B.step]();
    var q = svc ? quote(B) : null;
    var title = B.done ? STEP_TITLES.done : STEP_TITLES[B.step];
    var prog = B.done ? '' : '<ol class="bk-prog" aria-label="Step ' + (idx + 1) + ' of ' + steps.length + '">' + steps.map(function (s, i) { return '<li class="' + (i < idx ? 'is-past' : i === idx ? 'is-now' : '') + '"><span class="vh">' + STEP_TITLES[s] + '</span></li>'; }).join('') + '</ol>';
    var nextLabel = B.step === 'review' ? 'Send to Muznah' : 'Continue';
    var mini = svc ? '<p class="bk-mini"><span>' + esc(svc.name) + (B.date && B.time ? ', ' + esc(shortDate(B.date)) + ' ' + time12(B.time) : '') + '</span><strong class="price">' + money(q.total) + '</strong></p>' : '';
    var foot = B.done
      ? '<div class="bk-foot"><button type="button" class="btn btn-ink" data-close data-fk="done-close">Done</button></div>'
      : '<div class="bk-foot">' + mini + '<p class="bk-err" role="alert">' + esc(B.errors._step || '') + '</p><div class="bk-btns">' +
        (idx > 0 ? '<button type="button" class="btn btn-ghost" data-bk="back" data-fk="back">Back</button>' : '') +
        '<button type="button" class="btn btn-book" data-bk="next" data-fk="next">' + nextLabel + '</button></div></div>';
    d.innerHTML = '<div class="bk s-paper' + (B.done ? ' is-done' : '') + '">' +
      '<aside class="bk-side s-ground2" aria-label="Your slot so far">' + summaryHtml() + '</aside>' +
      '<form class="bk-main" novalidate>' + closeBtn('Close booking') +
      '<div class="bk-head">' + prog + '<h2 class="bk-title" tabindex="-1">' + title + '</h2></div>' +
      '<div class="bk-body">' + body + '</div>' + foot + '</form></div>';
    if (toastEl) d.appendChild(toastEl);     // the re-render would otherwise drop the toast
    var target = fk ? $('[data-fk="' + fk + '"]', d) : null;
    if (focusHeading || !target) { var h = $('.bk-title', d); if (h) h.focus(); }
    else { target.focus(); var sc = $('.bk-body', d); if (sc) sc.scrollTop = keepScroll; }
  }

  function readDetails(d) {
    ['name', 'email', 'phone', 'address', 'notes'].forEach(function (n) { var f = $('[name="' + n + '"]', d); if (f) B[n] = f.value.trim(); });
  }
  function validateStep() {
    var e = {};
    if (B.step === 'service' && !B.serviceId) e._step = 'Choose a service to continue.';
    if (B.step === 'when') { if (!B.date) e._step = 'Choose a day to continue.'; else if (!B.time) e._step = 'Choose a time to continue.'; }
    if (B.step === 'details') {
      if (!B.name) e.name = 'Add your name so I know who is coming.';
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(B.email)) e.email = 'Enter an email like name@example.com.';
      if (B.phone.replace(/\D/g, '').length < 10) e.phone = 'Enter a 10-digit mobile number.';
      if (B.where === 'onsite' && !B.address) e.address = 'Add the address or venue I am coming to.';
    }
    B.errors = e;
    return !Object.keys(e).length;
  }
  function bookingPayload() {
    var svc = service(B.serviceId), q = quote(B);
    return { service: svc.id, serviceName: svc.name, where: B.where, zone: B.where === 'onsite' ? B.zone : null, date: B.date, time: B.time, minutes: q.minutes,
      addons: { bodyGlow: !!(B.bodyGlow && addonApplies('body-glow', svc)), hair: B.hair && addonApplies('add-hair', svc) ? B.hair : null, earlyMorning: mins(B.time) < 420 },
      lines: q.lines, total: q.total, retainer: q.retainer, balance: q.balance, request: true, payment: 'after talking: Zelle',
      client: { name: B.name, email: B.email, phone: B.phone, address: B.address, notes: B.notes } };
  }
  function downloadIcs() {
    var svc = service(B.serviceId), q = quote(B), start = B.date.replace(/-/g, '') + 'T' + B.time.replace(':', '') + '00';
    var endM = mins(B.time) + q.minutes, end = B.date.replace(/-/g, '') + 'T' + hhmm(endM).replace(':', '') + '00';
    var where = svc.remote ? 'Phone or video' : B.where === 'onsite' ? B.address : 'Muses by Muz studio, Medical Center, Houston';
    var stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
    function clean(s) { return String(s).replace(/([,;\\])/g, '\\$1').replace(/\n/g, '\\n'); }
    var ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Muses by Muz//Concept//EN', 'CALSCALE:GREGORIAN', 'BEGIN:VEVENT',
      'UID:' + hash(start + B.email) + '@musesbymuz', 'DTSTAMP:' + stamp, 'DTSTART:' + start, 'DTEND:' + end,
      'SUMMARY:' + clean(svc.name + ' with Muznah (Muses by Muz)'), 'LOCATION:' + clean(where),
      'DESCRIPTION:' + clean('Requested, waiting for Muznah to confirm. Total ' + money(q.total) + ', retainer ' + money(q.retainer) + ' after you talk.'), 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
    var a = doc.createElement('a');
    try {
      var url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
      a.href = url; setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
    } catch (e) { a.href = 'data:text/calendar;charset=utf-8,' + encodeURIComponent(ics); }
    a.download = 'muses-by-muz-' + B.date + '.ics';
    doc.body.appendChild(a); a.click(); a.remove();
    return ics;
  }

  function wireBooking(d) {
    d.addEventListener('submit', function (e) { e.preventDefault(); });
    d.addEventListener('change', function (e) {
      var t = e.target;
      if (t.name === 'bk-service') { B.serviceId = t.value; var s = service(t.value); B.where = s.remote ? 'remote' : (B.where === 'onsite' && s.onsite ? 'onsite' : 'studio'); if (!addonApplies('add-hair', s)) B.hair = null; if (!addonApplies('body-glow', s)) B.bodyGlow = false; }
      else if (t.name === 'bk-people') B.people = +t.value;
      else if (t.name === 'bk-where') B.where = t.value;
      else if (t.name === 'bk-zone') B.zone = +t.value;
      else if (t.name === 'bk-glow') B.bodyGlow = t.checked;
      else if (t.name === 'bk-hair') B.hair = t.value || null;
      else return;
      if (B.time && !timeStillValid(B)) B.time = null;
      if (B.date && !dayState(B.date, B).open) { B.date = null; B.time = null; }
      B.errors = {};
      renderBooking(false);
    });
    d.addEventListener('click', function (e) {
      var t = e.target.closest('button, a'); if (!t || !d.contains(t)) return;
      if (t.hasAttribute('data-close')) { d.close(); return; }
      if (t.hasAttribute('data-close-nav')) { d._handoff = true; d.close(); return; }
      if (t.hasAttribute('data-ics')) { downloadIcs(); return; }
      if (t.hasAttribute('data-cal')) { var nm = new Date(B.viewMonth.y, B.viewMonth.m + (+t.getAttribute('data-cal')), 1); B.viewMonth = { y: nm.getFullYear(), m: nm.getMonth() }; renderBooking(false); return; }
      if (t.hasAttribute('data-date')) {
        if (t.getAttribute('aria-disabled') === 'true') return;
        B.date = t.getAttribute('data-date'); if (!timeStillValid(B)) B.time = null; B.errors = {}; renderBooking(false); return;
      }
      if (t.hasAttribute('data-time')) { B.time = t.getAttribute('data-time'); B.errors = {}; renderBooking(false); return; }
      var act = t.getAttribute('data-bk'); if (!act) return;
      var steps = bookingSteps(B), i = steps.indexOf(B.step);
      readDetails(d);
      if (act === 'back') { B.errors = {}; B.step = steps[Math.max(0, i - 1)]; renderBooking(true); return; }
      if (!validateStep()) {
        renderBooking(false);
        var bad = $('[aria-invalid="true"]', d); if (bad) bad.focus();
        return;
      }
      if (B.step === 'review') {
        t.disabled = true;
        submit('booking', bookingPayload()).then(function () { B.done = true; renderBooking(true); });
        return;
      }
      B.step = steps[i + 1]; renderBooking(true);
    });
    // Arrow keys in the calendar grid.
    d.addEventListener('keydown', function (e) {
      var t = e.target; if (!t.classList || !t.classList.contains('cal-day')) return;
      var delta = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
      if (!delta) return;
      e.preventDefault();
      var range = bookRange(), nd = addDays(fromIso(t.getAttribute('data-date')), delta);
      if (nd < range.min) nd = range.min; if (nd > range.max) nd = range.max;
      var s = iso(nd);
      if (nd.getMonth() !== B.viewMonth.m || nd.getFullYear() !== B.viewMonth.y) { B.viewMonth = { y: nd.getFullYear(), m: nd.getMonth() }; renderBooking(false); }
      var b = $('[data-date="' + s + '"]', d);
      if (b) { $all('.cal-day', d).forEach(function (x) { x.tabIndex = -1; }); b.tabIndex = 0; b.focus(); }
    });
  }

  /* ==========================================================================
     CHECKOUT (digital products)
     ========================================================================== */
  function coverHtml(p, cls) {
    // Cover images are delivered separately; if one is missing a typeset cover shows instead.
    return '<span class="cover ' + (cls || '') + '"><span class="cover-fallback" aria-hidden="true"><span class="cover-by">Muses by Muz</span><span class="cover-name">' + esc(p.name) + '</span><span class="cover-sub">' + esc(p.sub || p.audience || '') + '</span></span>' +
      '<img src="assets/products/' + esc(p.slug) + '/cover.jpg" alt="Cover of ' + esc(p.name) + '" loading="lazy" onerror="this.remove()"></span>';
  }
  function openCheckout(slug, opts) {
    var p = product(slug); if (!p) return;
    var d = getDialog('dlg-checkout', 'dlg-small', 'Checkout');
    d.innerHTML = '<div class="panel s-paper">' + closeBtn('Close checkout') +
      '<div class="co-top">' + coverHtml(p, 'cover-sm') + '<div><h2 class="panel-title" tabindex="-1">' + esc(p.name) + '</h2>' + (p.sub ? '<p class="co-sub">' + esc(p.sub) + '</p>' : '') +
      '<p class="co-price price"' + concept('Placeholder price') + '>' + money(p.price) + '</p></div></div>' +
      '<form class="co-form" novalidate><div class="field"><label for="co-email">Email for your download</label><input id="co-email" name="email" type="email" autocomplete="email" placeholder="Email address" required><p class="field-err" hidden>Enter an email like name@example.com.</p></div>' +
      '<button type="submit" class="btn btn-ink btn-block">Buy for ' + money(p.price) + '</button></form>' +
      '<div class="co-done" hidden><p class="co-hook"' + concept('Checkout hook: your Stripe, Square or Gumroad payment link opens here') + '>This is where your checkout link opens. In this concept nothing is charged and nothing is sent.</p>' +
      '<button type="button" class="btn btn-ghost" data-close>Close</button></div></div>';
    showDialog(d, opts && opts.opener);
    $('.panel-title', d).focus();
    $('.co-form', d).addEventListener('submit', function (e) {
      e.preventDefault();
      var input = $('#co-email', d), err = $('.field-err', d), ok = /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(input.value.trim());
      err.hidden = ok; input.setAttribute('aria-invalid', String(!ok)); input.parentNode.classList.toggle('has-error', !ok);
      if (!ok) { input.focus(); return; }
      submit('checkout', { product: p.slug, name: p.name, price: p.price, email: input.value.trim() }).then(function () {
        $('.co-form', d).hidden = true; var done = $('.co-done', d); done.hidden = false; $('[data-close]', done).focus();
      });
    });
    $all('[data-close]', d).forEach(function (b) { b.addEventListener('click', function () { d.close(); }); });
  }

  /* ==========================================================================
     SIGN-UP: free basics guide (newsletter hook)
     ========================================================================== */
  var SORTS = [
    { id: 'book', label: 'I want to book you' },
    { id: 'learn', label: 'I want to learn for myself' },
    { id: 'artist', label: 'I am or want to be an artist' }
  ];
  var formSeq = 0;
  function buildSignup(mount, kind) {
    kind = 'guide';      // (there is no class sign-up list: she is not planning another class right now)
    var n = ++formSeq, id = 'su' + n;
    var sorts = SORTS.map(function (s, i) { return '<label class="chip"><input type="radio" name="sort" value="' + s.id + '"' + (i === 0 ? ' checked' : '') + '><span>' + s.label + '</span></label>'; });
    mount.innerHTML = '<form class="signup" novalidate>' +
      '<fieldset class="chips"><legend>' + 'What brings you here?' + '</legend>' + sorts.join('') + '</fieldset>' +
      '<div class="signup-row"><div class="field"><label for="' + id + 'n">First name</label><input id="' + id + 'n" name="name" type="text" autocomplete="given-name" placeholder="First name"></div>' +
      '<div class="field"><label for="' + id + 'e">Email</label><input id="' + id + 'e" name="email" type="email" autocomplete="email" placeholder="Email address" required><p class="field-err" id="' + id + 'x" hidden>Enter an email like name@example.com.</p></div>' +
      '<button type="submit" class="btn btn-ink">Send me the guide</button></div>' +
      '<p class="signup-fine"' + concept('Draft wording. Match it to what your email tool actually sends') + '>Instant download, free. I may send occasional notes. Unsubscribe any time.</p></form>' +
      '<div class="signup-done" hidden tabindex="-1"></div>';
    var form = $('form', mount), done = $('.signup-done', mount);
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var email = form.elements.email, ok = /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.value.trim()), err = $('.field-err', form);
      err.hidden = ok; email.setAttribute('aria-invalid', String(!ok)); email.parentNode.classList.toggle('has-error', !ok);
      if (ok) email.removeAttribute('aria-describedby'); else { email.setAttribute('aria-describedby', id + 'x'); email.focus(); return; }
      var sort = (form.elements.sort && form.elements.sort.value) || 'learn';
      var payload = { email: email.value.trim(), name: form.elements.name.value.trim(), sort: sort };
      submit('newsletter', payload).then(function () {
        var next = { book: '<button type="button" class="btn btn-book" data-book>Book a slot</button>',
          learn: '<a class="btn btn-ghost" href="product-soft-glam-101.html">See Soft Glam 101, ' + money((product('soft-glam-101') || {}).price) + '</a>',
          artist: '<a class="btn btn-ghost" href="learn.html">See what I teach artists</a>' }[sort];
        var gu = M.brand && M.brand.guideUrl ? '<a class="btn btn-ink" href="' + esc(M.brand.guideUrl) + '" download target="_blank" rel="noopener">Download the guide (PDF)</a>' : '';
        done.innerHTML = gu + '<p class="signup-done-h">' + (gu ? 'Here is your guide.' : 'Thank you.') + '</p><p' + concept('Newsletter hook: connect your email tool so the guide is actually sent') + '>Save it to your phone so it is there when you get ready. While you are here:</p>' + next;
        form.hidden = true; done.hidden = false; done.focus();
      });
    });
  }
  function openSignup(kind, opts) {
    var d = getDialog('dlg-signup', 'dlg-small', 'Sign up');
    d.innerHTML = '<div class="panel s-paper panel-split">' + closeBtn('Close') +
      '<figure class="split-photo"><img src="assets/photos/web/solo-brush-cheek.jpg" alt="Muznah holding a brush to her cheek" width="900" height="1125"><figcaption>Soft glam, skin first.</figcaption></figure>' +
      '<div class="split-body">' +
      '<p class="split-eyebrow">Muses by Muz &middot; The free guide</p><h2 class="panel-title" tabindex="-1">Get the free soft glam guide</h2>' +
      '<p class="panel-lede">The handful of steps I teach everyone first: skin, base and a finish that lasts through photos. Free, and it downloads right away.</p>' +
      '<div class="signup-mount"></div></div></div>';
    buildSignup($('.signup-mount', d), 'guide');
    showDialog(d, opts && opts.opener);
    $('.panel-title', d).focus();
    $('[data-close]', d).addEventListener('click', function () { d.close(); });
  }

  /* ==========================================================================
     LOOK PANEL
     ========================================================================== */
  function openLook(id, opener) {
    var l = byId(M.looks, id); if (!l) return;
    var svc = service(l.book), hair = l.hair ? service(l.hair) : null;
    var tags = l.tags.map(function (t) { return (byId(M.lookTags, t) || {}).name; }).join(', ');
    var d = getDialog('dlg-look', 'dlg-look', 'Look');
    d.innerHTML = '<div class="look-panel s-paper">' + closeBtn('Close look') +
      '<div class="look-img"><img src="' + PHOTOS + l.file + '" alt="' + esc(l.title) + '"></div>' +
      '<div class="look-info"><p class="look-tags">' + esc(tags) + '</p><h2 class="panel-title" tabindex="-1">' + esc(l.title) + '</h2><p class="look-note"' + concept('Caption written for the concept. Confirm the occasion and wording') + '>' + esc(l.note) + '</p>' +
      '<div class="look-actions">' +
      '<button type="button" class="btn btn-book" data-book="' + esc(l.book) + '"' + (hair ? ' data-book-hair="' + esc(l.hair) + '"' : '') + ' data-book-note="Look: ' + esc(l.title) + '">Book this look' + (svc && svc.studio ? ', from ' + money(svc.studio + (hair ? hair.studio : 0)) : '') + '</button>' +
      '<button type="button" class="btn btn-ghost" data-book="lesson" data-book-note="I want to learn this look: ' + esc(l.title) + '">Learn this look</button></div>' +
      '<p class="look-fine">' + (svc ? 'Opens ' + esc(svc.name.toLowerCase()) + (hair ? ' with ' + esc(hair.name.toLowerCase()) + ' added' : '') + ' in the slot picker.' : '') + ' Learning opens a one-on-one lesson.</p></div></div>';
    showDialog(d, opener);
    $('.panel-title', d).focus();
    $('[data-close]', d).addEventListener('click', function () { d.close(); });
  }

  /* ==========================================================================
     RENDERERS: each fills a [data-render="name"] mount from MUSES
     ========================================================================== */
  var R = {};

  R.hero = function (m) {
    var b = M.brand, lines = b.headline.map(function (l) { return '<span class="h-line"><span>' + esc(l) + '</span></span>'; }).join(' ');
    m.innerHTML =
      '<div class="hero-media hero-media-signature"><div class="hero-frame"><img src="' + PHOTOS + 'hero-cut.jpg" alt="Muznah lying among her makeup brushes" width="1600" height="1201"></div></div>' +
      '<div class="hero-media hero-media-softglam"><div class="hero-frame"><img src="' + PHOTOS + 'about.jpg" alt="Muznah Nagaria holding her brushes" width="1280" height="1600"></div><p class="hero-cap">' + esc(b.artist) + ', ' + esc(b.city) + '</p></div>' +
      '<div class="hero-media hero-media-editorial"><div class="hero-frame"><img src="' + PHOTOS + 'look-13.jpg" alt="Soft glam with glowing skin and a slick back bun" width="1067" height="1600"></div></div>' +
      '<div class="hero-copy">' +
        '<p class="hero-loc">' + esc(b.locationLine) + '</p>' +
        '<h1 class="hero-h" aria-label="' + esc(b.headline.join(' ')) + '">' + lines + '</h1>' +
      '</div>' +
      '<div class="hero-doors">' +
        '<button type="button" class="door door-book" data-book><span class="door-label">' + esc(b.doors.book.label) + '</span><span class="door-sub">' + esc(b.doors.book.sub) + '</span></button>' +
        '<a class="door door-learn" href="learn.html"><span class="door-label">' + esc(b.doors.learn.label) + '</span><span class="door-sub">' + esc(b.doors.learn.sub) + '</span></a>' +
      '</div>' +
      '<p class="hero-guide">New here? <button type="button" class="linkbtn" data-signup>Get my free basics guide</button></p>';
  };

  R.proof = function (m) {
    m.innerHTML = '<ul class="proof">' + M.proof.map(function (p) {
      return p.value ? '<li><span class="proof-n">' + esc(p.value) + '</span><span class="proof-l">' + esc(p.label) + '</span></li>'
        : '<li class="is-blank"' + concept(p.concept) + '><span class="proof-n" aria-hidden="true"><i></i></span><span class="proof-l">' + esc(p.label) + '</span></li>';
    }).join('') + '</ul>';
  };

  R.marquee = function (m) {
    var areas = []; M.zones.forEach(function (z) { areas = areas.concat(z.areas); });
    var run = areas.map(function (a) { return '<span>' + esc(a) + '</span>'; }).join('');
    m.innerHTML = '<div class="marquee"><p class="vh">On-site across Greater Houston: ' + esc(areas.join(', ')) + '.</p><div class="marquee-track" aria-hidden="true"><div class="marquee-run">' + run + '</div><div class="marquee-run">' + run + '</div></div></div>';
  };

  function bookLabel(s) {
    if (s.track === 'inquiry') return s.from ? 'Inquire, from ' + money(s.from) : 'Ask for a quote';
    if (s.studio === 0) return 'Book a free call';
    return (s.onsite || s.groupSizes ? 'Book from ' : 'Book for ') + money(s.studio);
  }
  R.services = function (m) {
    var html = '';
    M.serviceGroups.forEach(function (g) {
      var items = M.services.filter(function (s) { return s.group === g.id; });
      html += '<div class="svc-group"><h3 class="svc-group-h">' + esc(g.name) + '</h3><div class="svc-grid">';
      items.forEach(function (s) {
        var meta = s.track === 'inquiry' ? (s.quoteOnly ? 'Ask for a quote' : 'On-site, by inquiry') : duration(s.minutes) + (s.remote ? ', phone or video' : s.onsite ? '. On-site adds travel' : '. Studio only');
        var btn = s.track === 'slot'
          ? '<button type="button" class="btn btn-book" data-book="' + s.id + '"' + '' + '>' + bookLabel(s) + '</button>'
          : '<a class="btn btn-ghost" href="#inquiry" data-inquire="' + s.id + '"' + '' + '>' + bookLabel(s) + '</a>';
        html += '<article class="svc"><div class="svc-photo ph"><img src="' + PHOTOS + s.photo + '" alt="" loading="lazy"></div>' +
          '<div class="svc-body"><h4 class="svc-name">' + esc(s.name) + '</h4><p class="svc-meta">' + meta + '</p><p class="svc-blurb">' + esc(s.blurb) + '</p>' + btn + '</div></article>';
      });
      html += '</div></div>';
    });
    var glow = addonFor('body-glow'), early = addonFor('early');
    html += '<p class="svc-addons">Add-ons: ' + esc(glow.name.toLowerCase()) + ' (' + esc(glow.detail.toLowerCase()) + ') ' + money(glow.price) + ', early morning before 7am ' + money(early.price) + ', and hair can be added to any makeup slot (5% off the two together). On-site adds travel by zone.</p>';
    m.innerHTML = html;
  };


  /* Book board: one large photo that changes with the service you are on, beside a tight list.
     The older card grid (data-render="services") still exists for pages that want it. */
  function stageStyle(photo) {
    var f = (M.photoFocus || {})[photo] || [50, 30, 1.4];
    return 'transform-origin:' + f[0] + '% ' + f[1] + '%;object-position:' + f[0] + '% ' + f[1] + '%;transform:scale(' + f[2] + ')';
  }
  R.bookboard = function (m) {
    var first = M.services[0], list = '';
    M.serviceGroups.forEach(function (g) {
      var items = M.services.filter(function (s) { return s.group === g.id; });
      if (!items.length) return;
      list += '<section class="bb-group"><h3 class="bb-group-h"><span class="bb-thumb ph" aria-hidden="true"><img src="' + PHOTOS + items[0].photo + '" alt="" loading="lazy" style="' + stageStyle(items[0].photo) + '"></span>' + esc(g.name) + '</h3><ul>';
      items.forEach(function (s) {
        var meta = s.track === 'inquiry' ? (s.quoteOnly ? 'Ask for a quote' : 'On-site, by inquiry') : duration(s.minutes) + (s.remote ? ', phone or video' : s.onsite ? '. On-site adds travel' : '. Studio only');
        var btn = s.track === 'slot'
          ? '<button type="button" class="btn btn-book" data-book="' + s.id + '"' + '' + '>' + bookLabel(s) + '</button>'
          : '<a class="btn btn-ghost" href="#inquiry" data-inquire="' + s.id + '"' + '' + '>' + bookLabel(s) + '</a>';
        list += '<li class="bb-row' + (s === first ? ' is-on' : '') + '" data-svc="' + s.id + '"><div class="bb-info"><h4 class="bb-name">' + esc(s.name) + '</h4><p class="bb-meta">' + meta + '</p><p class="bb-blurb">' + esc(s.blurb) + '</p></div>' + btn + '</li>';
      });
      list += '</ul></section>';
    });
    var glow = addonFor('body-glow'), early = addonFor('early');
    m.innerHTML = '<div class="bb"><div class="bb-stage" aria-hidden="true"><div class="bb-photo ph"><img class="bb-img is-on" src="' + PHOTOS + first.photo + '" alt="" style="' + stageStyle(first.photo) + '"><img class="bb-img" alt=""></div>' +
      '<p class="bb-stage-name">' + esc(first.name) + '</p><p class="bb-stage-blurb">' + esc(first.blurb) + '</p></div>' +
      '<div class="bb-list">' + list +
      '<p class="bb-addons">Add-ons: ' + esc(glow.name.toLowerCase()) + ' (' + esc(glow.detail.toLowerCase()) + ') ' + money(glow.price) + ', early morning before 7am ' + money(early.price) + ', and hair can be added to any makeup slot.</p></div></div>';
    var current = first.id, imgs = $all('.bb-img', m), top = 0;
    function show(id) {
      if (id === current) return; var s = service(id); if (!s) return; current = id;
      $all('.bb-row', m).forEach(function (r) { r.classList.toggle('is-on', r.getAttribute('data-svc') === id); });
      top = 1 - top;
      imgs[top].src = PHOTOS + s.photo; imgs[top].setAttribute('style', stageStyle(s.photo));
      imgs[top].classList.add('is-on'); imgs[1 - top].classList.remove('is-on');
      $('.bb-stage-name', m).textContent = s.name; $('.bb-stage-blurb', m).textContent = s.blurb;
    }
    function pick(e) { var r = e.target.closest ? e.target.closest('.bb-row') : null; if (r) show(r.getAttribute('data-svc')); }
    m.addEventListener('mouseover', pick); m.addEventListener('focusin', pick); m.addEventListener('click', pick);
  };

  R.looks = function (m) {
    var chips = '<button type="button" class="filter" data-filter="all" aria-pressed="true">All looks</button>' +
      M.lookTags.map(function (t) { return '<button type="button" class="filter" data-filter="' + t.id + '" aria-pressed="false">' + esc(t.name) + '</button>'; }).join('');
    m.innerHTML = '<div class="filters" role="group" aria-label="Filter looks">' + chips + '</div><div class="wall is-cols" aria-live="polite"></div>';
    var wall = $('.wall', m), tag = 'all';
    var tiles = M.looks.map(function (l) {
      var b = doc.createElement('button');
      b.type = 'button'; b.className = 'look' + (l.poster ? ' is-poster' : ''); b.setAttribute('data-look', l.id); b.setAttribute('data-tags', l.tags.join(' '));
      b.style.aspectRatio = l.w + ' / ' + l.h; b._ratio = l.h / l.w;
      b.innerHTML = '<img src="' + PHOTOS + l.file + '" alt="' + esc(l.title) + '" loading="lazy"><span class="look-cap">' + esc(l.title) + '</span>';
      return b;
    });
    function colCount() { var w = wall.clientWidth || window.innerWidth; return w < 640 ? 2 : w < 980 ? 3 : 4; }
    var lastKey = '';
    /* Each tile goes into whichever column is shortest so far, so the columns end level
       (the last tile in each column then stretches a little to finish flush). */
    function layout(force) {
      var shown = tiles.filter(function (t) { return tag === 'all' || t.getAttribute('data-tags').split(' ').indexOf(tag) > -1; });
      var n = Math.max(1, Math.min(colCount(), shown.length)), key = tag + '|' + n + '|' + colCount();
      if (!force && key === lastKey) return; lastKey = key;
      var cols = [], heights = [], i;
      for (i = 0; i < n; i++) { var c = doc.createElement('div'); c.className = 'wall-col'; cols.push(c); heights.push(0); }
      tiles.forEach(function (t) { t.hidden = shown.indexOf(t) < 0; });
      shown.forEach(function (t) { var k = 0; for (var j = 1; j < n; j++) if (heights[j] < heights[k] - 0.001) k = j; cols[k].appendChild(t); heights[k] += t._ratio; });
      var hold = doc.createElement('div'); hold.hidden = true; hold.className = 'wall-hold';
      tiles.forEach(function (t) { if (t.hidden) hold.appendChild(t); });
      wall.textContent = ''; cols.forEach(function (c) { wall.appendChild(c); }); wall.appendChild(hold);
      wall.style.setProperty('--cols', colCount()); wall.setAttribute('data-count', n);
    }
    layout(true);
    var rt; window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(function () { layout(false); }, 120); });
    m.addEventListener('click', function (e) {
      var f = e.target.closest('.filter');
      if (f) {
        $all('.filter', m).forEach(function (b) { b.setAttribute('aria-pressed', String(b === f)); });
        // FLIP: remember where each tile is, change the layout, then glide from old to new.
        var first = tiles.map(function (t) { return t.hidden ? null : t.getBoundingClientRect(); });
        tag = f.getAttribute('data-filter'); layout(true);
        if (!reducedMotion() && wall.animate) tiles.forEach(function (t, i) {
          if (t.hidden) return;
          var last = t.getBoundingClientRect(), a = first[i];
          if (!a) { t.animate([{ opacity: 0, transform: 'scale(.94)' }, { opacity: 1, transform: 'none' }], { duration: 380, easing: 'cubic-bezier(.2,.7,.2,1)' }); return; }
          var dx = a.left - last.left, dy = a.top - last.top;
          if (dx || dy) t.animate([{ transform: 'translate(' + dx + 'px,' + dy + 'px)' }, { transform: 'none' }], { duration: 480, easing: 'cubic-bezier(.2,.7,.2,1)' });
        });
        return;
      }
      var l = e.target.closest('.look'); if (l) openLook(l.getAttribute('data-look'), l);
    });
  };

  /* ---- Weddings and groups: steps, estimator, check your date, inquiry ---- */
  var W = { bride: true, brideSvc: 'both', n: { both: 3, makeup: 0, hair: 0 }, zone: 1, early: false, events: 1, date: '', shown: 0 };
  var SVC_KEYS = ['both', 'makeup', 'hair'];
  function svcWord(s) { return { both: 'hair and makeup', makeup: 'makeup only', hair: 'hair only' }[s]; }
  /* The wedding and group estimate. Rates come from MUSES.wedding (her homework answers, round 2 2026-12-09).
     One flat rate per person. Guests (everyone but the bride) take groupOff off together once there are groupMin of them, so adding a person or a service never lowers the total. Makeup and hair together take
     comboOff off the bride's two, and 2 events take twoEventsOff (each event is
     charged, travel included). Hair depends on the style, so hair lines say "from". */
  function estimate() {
    var w = M.wedding, P = w.packages || {}, lines = [], people = 0, from = false, n = { both: W.n.both, makeup: W.n.makeup, hair: W.n.hair };
    var others = n.both + n.makeup + n.hair, pkg = false;
    {
      if (W.bride) {
        people += 1;
        if (W.brideSvc !== 'hair') lines.push({ label: 'Bride, makeup', amount: w.bride.makeup });
        if (W.brideSvc !== 'makeup') { lines.push({ label: 'Bride, hair, from', amount: w.bride.hair }); from = true; }
        if (W.brideSvc === 'both' && M.comboOff) lines.push({ label: 'Bride, makeup and hair together, ' + Math.round(M.comboOff * 100) + '% off', amount: -Math.round((w.bride.makeup + w.bride.hair) * M.comboOff) });
      }
      SVC_KEYS.forEach(function (k) {
        var c = n[k], f = !!(w.personFrom && w.personFrom[k]); if (!c) return; if (f) from = true;
        lines.push({ label: c + (c === 1 ? ' person, ' : ' people, ') + svcWord(k) + (f ? ', from' : ''), amount: c * w.person[k] }); people += c;
      });
      // one simple group rate, so booking more never costs less: the guests (not the bride) take groupOff off when there are groupMin or more
      if (others >= (w.groupMin || 2) && w.groupOff) {
        var gsub = n.both * w.person.both + n.makeup * w.person.makeup + n.hair * w.person.hair;
        lines.push({ label: 'Group of ' + others + ', ' + Math.round(w.groupOff * 100) + '% off', amount: -Math.round(gsub * w.groupOff) });
      }
    }
    var sub = lines.reduce(function (s, l) { return s + l.amount; }, 0);
    if (people) {
      var z = byId(M.zones, W.zone); if (z && z.fee) { lines.push({ label: 'Travel, ' + z.name.toLowerCase(), amount: z.fee }); sub += z.fee; }
      if (W.early) { lines.push({ label: 'Starting before ' + time12(w.earlyBefore), amount: w.earlyFee }); sub += w.earlyFee; }
      if (W.events === 2) {
        lines.push({ label: 'Second event, the same again', amount: sub });
        lines.push({ label: 'Two events, ' + Math.round(w.twoEventsOff * 100) + '% off', amount: -Math.round(sub * 2 * w.twoEventsOff) });
      }
    }
    return { lines: lines, total: lines.reduce(function (s, l) { return s + l.amount; }, 0), people: people, from: from };
  }
  function countTo(el, to) {
    var from = W.shown; W.shown = to;
    if (reducedMotion() || from === to) { el.textContent = money(to) === 'Free' ? '$0' : money(to); return; }
    var t0 = null, dur = 420;
    cancelAnimationFrame(el._raf);
    (function tick(ts) {
      if (t0 === null) t0 = ts || performance.now();
      var p = Math.min(1, ((ts || performance.now()) - t0) / dur), e = 1 - Math.pow(1 - p, 3);
      el.textContent = '$' + Math.round(from + (to - from) * e).toLocaleString('en-US');
      if (p < 1) el._raf = requestAnimationFrame(tick);
    })();
  }
  R.weddingSteps = function (m) {
    m.innerHTML = '<ol class="wsteps"' + concept('Draft wedding process. Confirm or change') + '>' + M.wedding.steps.map(function (s, i) { return '<li><span class="wstep-n" aria-hidden="true">' + (i + 1) + '</span><h3>' + esc(s.title) + '</h3><p>' + esc(s.text) + '</p></li>'; }).join('') + '</ol>';
  };
  R.estimator = function (m) {
    var w = M.wedding;
    function seg(name, opts, val) { return opts.map(function (o) { return '<label class="chip"><input type="radio" name="' + name + '" value="' + o[0] + '"' + (String(val) === String(o[0]) ? ' checked' : '') + '><span>' + o[1] + '</span></label>'; }).join(''); }
    function stepper(k, label) {
      return '<div class="stepper"><span id="est-n-' + k + '">' + label + ' <em class="price">' + (w.personFrom && w.personFrom[k] ? 'from ' : '') + money(w.person[k]) + ' each</em></span><button type="button" data-step="-1" data-k="' + k + '" aria-label="One fewer, ' + label.toLowerCase() + '">&minus;</button>' +
        '<output name="n_' + k + '" aria-labelledby="est-n-' + k + '" aria-live="polite">' + W.n[k] + '</output><button type="button" data-step="1" data-k="' + k + '" aria-label="One more, ' + label.toLowerCase() + '">+</button></div>';
    }
    var svcOpts = [['both', 'Hair and makeup'], ['makeup', 'Makeup only'], ['hair', 'Hair only']];
    m.innerHTML = '<div class="est"><form class="est-form" novalidate>' +
      '<fieldset class="est-q"><legend><span class="est-qn" aria-hidden="true">1</span>Is there a bride?</legend>' +
        '<label class="check"><input type="checkbox" name="bride" checked><span>Yes, include the bride</span></label>' +
        '<div class="chips" data-bride-svc role="group" aria-label="The bride is having">' + seg('brideSvc', svcOpts, W.brideSvc) + '</div></fieldset>' +
      '<fieldset class="est-q"><legend><span class="est-qn" aria-hidden="true">2</span>Who else, and what are they having?</legend>' +
        '<div class="steppers">' + stepper('both', 'Hair and makeup') + stepper('makeup', 'Makeup only') + stepper('hair', 'Hair only') + '</div>' +
        '<p class="est-hint">Most parties just set the first row. I can do up to 4 people at a time, the bride included.</p><p class="est-hint est-cap" data-cap-note hidden>That is my limit for one booking. For a bigger party, send the inquiry and we will plan it in rounds.</p></fieldset>' +
      '<fieldset class="est-q"><legend><span class="est-qn" aria-hidden="true">3</span>Where are you getting ready?</legend><div class="chips chips-stack">' + seg('zone', [[0, 'At my studio, Medical Center <em>No travel fee</em>']].concat(M.zones.map(function (z) { return [z.id, esc(z.areas.join(', ')) + (z.fee ? ' <em>+' + money(z.fee) + '</em>' : '')]; })), W.zone) + '</div></fieldset>' +
      '<fieldset class="est-q"><legend><span class="est-qn" aria-hidden="true">4</span>An early start, or two events?</legend><label class="check"><input type="checkbox" name="early"' + (W.early ? ' checked' : '') + '><span>Starting before ' + time12(w.earlyBefore) + ' <em>+' + money(w.earlyFee) + '</em></span></label>' +
        '<label class="check"><input type="checkbox" name="events2"' + (W.events === 2 ? ' checked' : '') + '><span>Two events <em>' + Math.round(w.twoEventsOff * 100) + '% off</em></span></label></fieldset>' +
      '<p class="est-running s-paper" aria-hidden="true"><span>Estimate so far</span><strong class="price" data-est-mini></strong></p>' +
      '</form>' +
      '<div class="est-out s-paper">' +
        '<p class="est-label">Your estimate<span data-est-from hidden>, from</span></p><p class="est-total price" aria-live="polite" aria-atomic="true"><span data-est-total>$0</span></p>' +
        '<ul class="est-lines" data-est-lines></ul><p class="est-fine" data-est-fine></p>' +
        '<div class="est-date"><div class="field"><label for="est-date">Check your date</label><div class="est-date-row"><input id="est-date" type="date" name="date"><button type="button" class="btn btn-ink" data-check-date>Check</button></div></div>' +
        '<div class="est-date-result" data-date-result aria-live="polite"></div></div>' +
        '<a class="btn btn-ghost btn-block" href="#inquiry">Send this to Muznah</a>' +
      '</div></div>';
    var form = $('.est-form', m), totalEl = $('[data-est-total]', m), linesEl = $('[data-est-lines]', m), fineEl = $('[data-est-fine]', m), dateIn = $('#est-date', m), res = $('[data-date-result]', m);
    dateIn.min = iso(addDays(new Date(), 1));
    function update() {
      var e = estimate();
      countTo(totalEl, e.total);
      $('[data-est-mini]', m).textContent = e.total ? money(e.total) : '$0';
      $('[data-bride-svc]', m).hidden = !W.bride;
      var full = guestCount() >= guestCap(); Array.prototype.forEach.call(m.querySelectorAll('[data-step="1"]'), function (b) { b.disabled = full; });
      var capNote = $('[data-cap-note]', m); if (capNote) capNote.hidden = !full;
      linesEl.innerHTML = e.lines.map(function (l) { return '<li><span>' + esc(l.label) + '</span><span>' + money(l.amount) + '</span></li>'; }).join('') || '<li><span>Add at least one person</span><span></span></li>';
      fineEl.textContent = 'This is an estimate, not a quote.' + (e.from ? ' Hair depends on the style, so hair starts from the lowest.' : '');
      $('[data-est-from]', m).hidden = !e.from;
      if (W.date) showDate();
      syncInquiry();
    }
    // she can do four people at once, the bride included
    function guestCap() { return (M.wedding.maxPeople || 4) - (W.bride ? 1 : 0); }
    function guestCount() { return W.n.both + W.n.makeup + W.n.hair; }
    form.addEventListener('change', function () {
      W.bride = form.elements.bride.checked; W.brideSvc = form.elements.brideSvc.value; W.zone = +form.elements.zone.value; W.early = form.elements.early.checked; W.events = form.elements.events2.checked ? 2 : 1;
      ['hair', 'makeup', 'both'].forEach(function (k) { while (guestCount() > guestCap() && W.n[k] > 0) { W.n[k]--; form.elements['n_' + k].value = W.n[k]; } });
      update();
    });
    form.addEventListener('click', function (e) {
      var b = e.target.closest('[data-step]'); if (!b) return;
      var k = b.getAttribute('data-k'), d = +b.getAttribute('data-step');
      if (d > 0 && guestCount() >= guestCap()) return;
      W.n[k] = Math.max(0, Math.min(20, W.n[k] + d)); form.elements['n_' + k].value = W.n[k]; update();
    });
    form.addEventListener('submit', function (e) { e.preventDefault(); });
    var held = '';
    function showDate() {
      if (held === W.date) return;
      var e = estimate();
      res.innerHTML = '<p><strong>' + esc(longDateY(W.date)) + '.</strong> Hold it for ' + w.dateHoldDays + ' days while you decide, and I will confirm it when I call.</p>' +
          '<button type="button" class="btn btn-ink btn-block" data-hold>Ask me to hold this date</button><p class="est-fine">' + money(w.dateHold) + ' keeps it for ' + w.dateHoldDays + ' days, paid by Zelle once we have talked. It counts toward your 50% retainer.</p>';
    }
    function checkDate() {
      W.date = dateIn.value; held = '';
      if (!W.date) { res.innerHTML = '<p class="field-err">Choose a date first.</p>'; return; }
      update();
    }
    $('[data-check-date]', m).addEventListener('click', checkDate);
    dateIn.addEventListener('change', function () { if (dateIn.value) checkDate(); });
    res.addEventListener('click', function (e) {
      var b = e.target.closest('[data-hold]'); if (!b) return;
      b.disabled = true;
      submit('dateHold', { date: W.date, amount: w.dateHold, days: w.dateHoldDays, estimate: estimate() }).then(function () {
        held = W.date;
        res.innerHTML = '<p tabindex="-1"' + concept('Date hold hook: connect it so the request reaches her email') + '><strong>Your request to hold ' + esc(longDateY(W.date)) + ' is with me.</strong> Once we have talked, ' + money(w.dateHold) + ' keeps it for ' + w.dateHoldDays + ' days and comes off your total when you book. Next, tell me about the day below.</p>';
        res.firstChild.focus();
      });
    });
    // On phones the running total strip stays out of the way while the first question is on screen.
    var strip = $('.est-running', m), q1 = $('.est-q', m);
    if (window.IntersectionObserver && strip && q1) new IntersectionObserver(function (en) { strip.classList.toggle('is-away', en[0].isIntersecting); }).observe(q1);
    update();
  };
  function syncInquiry() {
    var box = $('[data-inq-summary]'); if (!box) return;
    var e = estimate(), parts = [];
    if (W.bride) parts.push('bride ' + svcWord(W.brideSvc));
    SVC_KEYS.forEach(function (k) { if (W.n[k]) parts.push(W.n[k] + ' ' + svcWord(k)); });
    box.textContent = (parts.length ? parts.join(', ') : 'No one added yet') + '. ' + (W.early ? 'starting before ' + time12(M.wedding.earlyBefore) + ', ' : '') + (W.events === 2 ? 'two events, ' : '') + (W.zone ? byId(M.zones, W.zone).name.toLowerCase() : 'at the studio') + '. Estimate ' + (e.from ? 'from ' : '') + (e.total ? money(e.total) : '$0') + '.';
    box.textContent = box.textContent.charAt(0).toUpperCase() + box.textContent.slice(1);
    var d = $('#inq-date'); if (d && W.date && !d.value) d.value = W.date;
  }
  R.inquiry = function (m) {
    m.innerHTML = '<form class="inq" novalidate>' +
      '<p class="inq-sum"><span data-inq-summary></span></p>' +
      '<div class="fields fields-2">' +
      '<div class="field"><label for="inq-type">What is this for?</label><select id="inq-type" name="type"><option value="wedding">A wedding</option><option value="group">A group or event</option><option value="editorial">Editorial or brand work</option><option value="hair-lesson">A hair lesson</option></select></div>' +
      '<div class="field"><label for="inq-date">Date, if you have one</label><input id="inq-date" name="date" type="date"></div>' +
      '<div class="field"><label for="inq-name">Your name</label><input id="inq-name" name="name" type="text" autocomplete="name" required><p class="field-err" hidden>Add your name.</p></div>' +
      '<div class="field"><label for="inq-email">Email</label><input id="inq-email" name="email" type="email" autocomplete="email" placeholder="Email address" required><p class="field-err" hidden>Enter an email like name@example.com.</p></div>' +
      '<div class="field"><label for="inq-phone">Mobile number</label><input id="inq-phone" name="phone" type="tel" autocomplete="tel" required><p class="field-err" hidden>Enter a 10-digit mobile number so I can call you.</p></div>' +
      '<div class="field field-full"><label for="inq-notes">Tell me about the day: events, venue, anything on your mind</label><textarea id="inq-notes" name="notes" rows="3"></textarea></div></div>' +
      '<button type="submit" class="btn btn-ink">Send inquiry</button></form>' +
      '<div class="inq-done" hidden tabindex="-1"></div>';
    var form = $('form', m), done = $('.inq-done', m);
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var okAll = true, firstBad = null;
      [['name', function (v) { return v.length > 0; }], ['phone', function (v) { return v.replace(/\D/g, '').length >= 10; }], ['email', function (v) { return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v); }]].forEach(function (c) {
        var f = form.elements[c[0]], ok = c[1](f.value.trim()), err = $('.field-err', f.parentNode);
        err.hidden = ok; f.setAttribute('aria-invalid', String(!ok)); f.parentNode.classList.toggle('has-error', !ok);
        if (!ok) { okAll = false; firstBad = firstBad || f; }
      });
      if (!okAll) { firstBad.focus(); return; }
      submit('weddingInquiry', { type: form.elements.type.value, date: form.elements.date.value, name: form.elements.name.value.trim(), email: form.elements.email.value.trim(), phone: form.elements.phone.value.trim(), notes: form.elements.notes.value.trim(), estimator: { bride: W.bride, brideService: W.bride ? W.brideSvc : null, others: { both: W.n.both, makeup: W.n.makeup, hair: W.n.hair }, zone: W.zone, early: W.early }, estimate: estimate() }).then(function () {
        done.innerHTML = '<p class="signup-done-h">Inquiry sent.</p><p' + concept('Inquiry hook: connect your form or email tool') + '>Your inquiry is with me. I will call you to talk it through. Once we have, I will book it in and take the retainer by Zelle.</p>' +
          '<button type="button" class="btn btn-book" data-book="bridal-call">Book the free 15-minute call</button>';
        form.hidden = true; done.hidden = false; done.focus();
      });
    });
    syncInquiry();
  };

  R.ladder = function (m) {
    m.innerHTML = '<ol class="ladder">' + M.ladder.map(function (s, i) {
      var name = s.name, price, note = s.note || '', action = '', flag = '';
      if (s.kind === 'signup') { price = 'Free'; action = '<button type="button" class="ladder-act" data-signup>Send me the guide</button>'; }
      else if (s.kind === 'product') { var p = product(s.ref); name = p.name; price = money(p.price); note = p.audience; action = '<a class="ladder-act" href="product-' + p.slug + '.html">See what is inside</a>'; }
      else { var sv = service(s.ref); name = s.name || sv.name; price = money(sv.studio); action = '<button type="button" class="ladder-act" data-book="' + sv.id + '">Book a time</button>'; }
      return '<li class="rung" style="--i:' + i + '"><span class="rung-price price"' + flag + '>' + price + '</span><h3 class="rung-name">' + esc(name) + '</h3><p class="rung-note">' + note + '</p>' + action + '</li>';
    }).join('') + '</ol>';
  };


  /* The real class, a past event: a short silent loop and two stills. Facts come only from classLast. */
  R.classBlock = function (m) {
    var c = M.classLast || {}, cm = M.classMedia; if (!cm) return;
    var stills = cm.stills.map(function (s, i) { return '<div class="cb-still cb-still-' + (i + 1) + ' ph"><img src="' + PHOTOS + s.file + '" alt="' + esc(s.alt) + '" loading="lazy"></div>'; }).join('');
    m.innerHTML = '<div class="cb"><div class="cb-video ph"><video muted loop playsinline preload="none" poster="' + esc(cm.poster) + '" aria-label="' + esc(cm.videoAlt) + '"><source src="' + esc(cm.video) + '" type="video/mp4"></video>' +
      '<button type="button" class="cb-toggle" aria-pressed="false">Pause</button></div>' + stills +
      '<div class="cb-text"><h3>' + esc(c.name) + '</h3><p class="cb-facts">' + esc(c.line) + '.</p>' +
      '<p>Want to learn one on one? A lesson is two hours on your own face.</p>' +
      '<button type="button" class="btn btn-ink" data-book="lesson">Book a lesson</button></div></div>';
    var v = $('video', m), btn = $('.cb-toggle', m), userPaused = reducedMotion();
    function sync() { btn.textContent = v.paused ? 'Play' : 'Pause'; btn.setAttribute('aria-label', v.paused ? 'Play the class clip' : 'Pause the class clip'); }
    function play() { var p = v.play(); if (p && p.catch) p.catch(function () { /* autoplay refused: the poster stays */ }); }
    v.addEventListener('play', sync); v.addEventListener('pause', sync); sync();
    btn.addEventListener('click', function () { if (v.paused) { userPaused = false; play(); } else { userPaused = true; v.pause(); } });
    // Plays only while on screen, and never by itself under reduced motion.
    if (window.IntersectionObserver) new IntersectionObserver(function (en) { if (en[0].isIntersecting) { if (!userPaused) play(); } else v.pause(); }, { threshold: 0.25 }).observe(v);
  };

  R.about = function (m) {
    var L = M.links || {};
    m.innerHTML = '<p class="bio">' + esc(M.brand.bio) + '</p>' +
      '<p class="about-links"><a href="' + esc(L.instagram) + '" target="_blank" rel="noopener">Instagram</a><a href="' + esc(L.tiktok) + '" target="_blank" rel="noopener">TikTok</a>' +
      (L.resume ? '<a href="' + esc(L.resume) + '" target="_blank" rel="noopener">My résumé</a>' : '') + '</p>' +
      (M.brand.photoCredit ? '<p class="about-credit"' + concept('Confirm the credit wording with the photographer') + '>' + esc(M.brand.photoCredit) + '.</p>' : '');
  };

  R.reviews = function (m) {
    m.innerHTML = '<ul class="reviews">' + M.reviews.map(function (r) {
      return '<li' + (r.concept ? concept('Placeholder. Paste a real client review here') : '') + '><blockquote><p>' + esc(r.text) + '</p></blockquote><p class="rev-who">' + esc(r.who) + '<span>' + esc(r.what) + '</span></p></li>';
    }).join('') + '</ul>';
  };

  R.signup = function (m) { buildSignup(m, m.getAttribute('data-kind') || 'guide'); };

  R.policies = function (m) {
    m.innerHTML = '<dl class="policies">' + M.policies.map(function (p) { return '<div' + (p.concept ? concept('Draft policy. Confirm or change') : '') + '><dt>' + esc(p.title) + '</dt><dd>' + esc(p.text) + '</dd></div>'; }).join('') + '</dl>';
  };
  R.faq = function (m) {
    m.innerHTML = '<div class="faq">' + M.faq.map(function (f) { return '<details><summary>' + esc(f.q) + '</summary><p>' + esc(f.a) + '</p></details>'; }).join('') + '</div>';
  };

  function render(ctx) {
    $all('[data-render]', ctx || doc).forEach(function (m) {
      if (m._rendered) return;
      var fn = R[m.getAttribute('data-render')];
      if (fn) { fn(m); m._rendered = true; }
    });
  }

  /* ==========================================================================
     THE QUOTE: one panel, two tabs. Muses.openQuote(serviceId, opener)
       serviceId  a slot service id (opens "Just me" on that service), 'group' (opens the group tab), or nothing
       opener     the element focus returns to when the panel closes (optional)
     "Just me" adds up one booking with quote() above and hands it to the slot picker with every choice made.
     "A group or a wedding" is the estimator and the inquiry form (R.estimator, R.inquiry). No sums of its own.
     Pages wire their own [data-quote] controls to it (home.js and pages.js both do).
     ========================================================================== */
  var QS = { svc: null, where: 'studio', zone: 1, glow: false, hair: '' };
  var QUOTE_TINT = { makeup: 'var(--pan-1)', hair: 'var(--pan-3)', bridal: 'var(--pan-4)', learn: 'var(--pan-5)' };      // the pan pigments of whichever palette is on
  function quoteSlots() { return M.services.filter(function (s) { return s.track === 'slot' && s.minutes > 15 && !s.noQuote && !s.viaBridal; }); }
  function quoteSum() {
    var s = service(QS.svc); if (!s) return null;
    if (s.onsite == null) QS.where = 'studio';
    if (!addonApplies('body-glow', s)) QS.glow = false;
    if (!addonApplies('add-hair', s)) QS.hair = '';
    return quote({ serviceId: QS.svc, where: QS.where, zone: QS.zone, bodyGlow: QS.glow, hair: QS.hair || null, time: null });
  }
  function paintQuote(d) {
    var s = service(QS.svc), r = quoteSum(), f = $('.q-me', d); if (!s || !r) return;
    $('[data-q-zone]', d).hidden = QS.where !== 'onsite';
    $('[data-q-extras]', d).hidden = !addonApplies('body-glow', s) && !addonApplies('add-hair', s);
    $('[data-q-glow]', d).hidden = !addonApplies('body-glow', s); $('[data-q-hair]', d).hidden = !addonApplies('add-hair', s);
    $('input[name="q-where"][value="onsite"]', f).disabled = s.onsite == null;
    $all('input[name="q-where"]', f).forEach(function (i) { i.checked = i.value === QS.where; });
    $('input[name="q-glow"]', f).checked = QS.glow;
    $all('input[name="q-hair"]', f).forEach(function (i) { i.checked = i.value === QS.hair; });
    $('[data-q-lines]', d).innerHTML = r.lines.map(function (l) { return '<li><span>' + esc(l.label) + '</span><span>' + money(l.amount) + '</span></li>'; }).join('');
    $('[data-q-total]', d).textContent = money(r.total);
    $('[data-q-fine]', d).textContent = duration(r.minutes).replace(/^\w/, function (c) { return c.toUpperCase(); }) + (s.weekdaysOnly ? ', on a weekday' : '') + '. ' +
      (r.total ? retainerWord(s) + ' of ' + money(r.retainer) + ' after we talk, ' + money(r.balance) + ' on the day. Zelle.' : 'Free.') +
      ' A start before 7am adds ' + money(addonFor('early').price) + '; you choose the time next.';
    $('[data-q-go]', d).textContent = 'Book this, ' + money(r.total).toLowerCase();
  }
  function quoteTab(d, mode) {
    $all('[role="tab"]', d).forEach(function (t) { var on = t.getAttribute('data-tab') === mode; t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1; });
    $all('[role="tabpanel"]', d).forEach(function (p) { p.hidden = p.getAttribute('data-panel') !== mode; });
    if (mode === 'group') render(d);                 // the estimator is built the first time it is asked for
  }
  function openQuote(serviceId, opener) {
    var d = getDialog('dlg-quote', 'dlg-quote', 'Get a quote');
    if (!d._wired) {
      d._wired = true;
      var chips = quoteSlots().map(function (s) {
        var c = s.id === 'event-glam' || s.id === 'prom' ? 'var(--pan-2)' : QUOTE_TINT[s.group];
        return '<label class="chip"><input type="radio" name="q-svc" value="' + s.id + '"><span><i style="--c:' + c + '"></i>' + esc(s.name) + '</span></label>';
      }).join('');
      var hair = (addonFor('add-hair').styles || []).map(function (id) { var h = service(id); return '<label class="chip"><input type="radio" name="q-hair" value="' + id + '"><span>' + esc(h.name) + ' <em>+' + money(h.studio) + '</em></span></label>'; }).join('');
      var glow = addonFor('body-glow');
      d.innerHTML = '<div class="quote w-leaflet">' + closeBtn('Close the quote') +
        '<h2 class="panel-title" tabindex="-1">Get a quote</h2>' +
        '<div class="w-tabs" role="tablist" aria-label="Who is it for"><button type="button" role="tab" data-tab="me" id="qt-me" aria-controls="qp-me">Just me</button><button type="button" role="tab" data-tab="group" id="qt-group" aria-controls="qp-group">A group or a wedding</button></div>' +
        '<div role="tabpanel" id="qp-me" aria-labelledby="qt-me" data-panel="me"><div class="q-grid"><form class="q-me" novalidate>' +
          '<fieldset class="chips"><legend>What are we doing?</legend>' + chips + '</fieldset>' +
          '<fieldset class="chips"><legend>Where?</legend><label class="chip"><input type="radio" name="q-where" value="studio"><span>My studio</span></label><label class="chip"><input type="radio" name="q-where" value="onsite"><span>I come to you</span></label></fieldset>' +
          '<fieldset class="chips chips-stack" data-q-zone><legend>Your area</legend>' + M.zones.map(function (z) { return '<label class="chip"><input type="radio" name="q-zone" value="' + z.id + '"' + (z.id === 1 ? ' checked' : '') + '><span>' + esc(z.areas.join(', ')) + (z.fee ? ' <em>+' + money(z.fee) + '</em>' : '') + '</span></label>'; }).join('') + '</fieldset>' +
          '<fieldset data-q-extras><legend class="q-legend">Anything extra?</legend><label class="check" data-q-glow><input type="checkbox" name="q-glow"><span>' + esc(glow.name) + ' <em>+' + money(glow.price) + '</em></span></label>' +
            '<div class="chips" data-q-hair><label class="chip"><input type="radio" name="q-hair" value="" checked><span>No hair</span></label>' + hair + '</div></fieldset>' +
        '</form><div class="q-slip"><p class="est-label">Your quote</p><p class="est-total" aria-live="polite"><span data-q-total></span></p><ul class="est-lines" data-q-lines></ul><p class="est-fine" data-q-fine></p>' +
          '<button type="button" class="btn btn-book btn-block" data-q-go>Book this</button></div></div></div>' +
        '<div role="tabpanel" id="qp-group" aria-labelledby="qt-group" data-panel="group" hidden><div data-render="estimator"></div>' +
          '<details class="w-fold" id="inquiry"><summary>Send this to me, and tell me about the day</summary><div data-render="inquiry"></div></details></div></div>';
      d.addEventListener('click', function (e) {
        var t = e.target.closest ? e.target.closest('[data-close],[role="tab"],[data-q-go],a[href="#inquiry"]') : null; if (!t) return;
        if (t.hasAttribute('data-close')) { d.close(); return; }
        if (t.getAttribute('role') === 'tab') { quoteTab(d, t.getAttribute('data-tab')); return; }
        if (t.getAttribute('href') === '#inquiry') { e.preventDefault(); e.stopPropagation(); var inq = $('#inquiry', d); inq.open = true; inq.scrollIntoView({ block: 'start', behavior: reducedMotion() ? 'auto' : 'smooth' }); return; }
        // "Book this": the service and hair go in directly; the place, area and body glow by making the same choices in the picker
        var back = d._opener; d._handoff = true; d.close();
        openBooking(QS.svc, { opener: back, hair: QS.hair || null });
        var pick = function (sel) { var r = $('#dlg-booking ' + sel); if (r && !r.checked) r.click(); };
        if (QS.where === 'onsite') { pick('input[name="bk-where"][value="onsite"]'); pick('input[name="bk-zone"][value="' + QS.zone + '"]'); }
        if (QS.glow) pick('input[name="bk-glow"]');
      });
      d.addEventListener('keydown', function (e) {
        var t = e.target; if (!t.getAttribute || t.getAttribute('role') !== 'tab' || (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft')) return;
        var n = t.getAttribute('data-tab') === 'me' ? 'group' : 'me'; quoteTab(d, n); $('[data-tab="' + n + '"]', d).focus(); e.preventDefault(); e.stopPropagation();
      });
      d.addEventListener('change', function (e) {
        var n = e.target.name; if (!n || n.indexOf('q-') !== 0) return;
        if (n === 'q-svc') QS.svc = e.target.value; else if (n === 'q-where') QS.where = e.target.value; else if (n === 'q-zone') QS.zone = +e.target.value; else if (n === 'q-glow') QS.glow = e.target.checked; else if (n === 'q-hair') QS.hair = e.target.value;
        paintQuote(d);
      });
    }
    var s = serviceId && serviceId !== 'group' ? service(serviceId) : null;
    if (s && s.track === 'slot' && s.minutes > 15) { QS.svc = s.id; QS.hair = ''; QS.glow = false; }
    if (!QS.svc) QS.svc = (quoteSlots()[0] || {}).id;
    $all('input[name="q-svc"]', d).forEach(function (i) { i.checked = i.value === QS.svc; });
    var inqType = serviceId && String(serviceId).indexOf('inquire:') === 0 ? serviceId.slice(8) : null;
    quoteTab(d, serviceId === 'group' || inqType ? 'group' : 'me'); paintQuote(d);
    if (inqType) { var inq = $('#inquiry', d), sel = $('#inq-type', d); if (inq) inq.open = true; if (sel) sel.value = inqType; }
    showDialog(d, opener);
    $('.panel-title', d).focus();
  }

  /* ==========================================================================
     GLOBAL WIRING
     ========================================================================== */
  doc.addEventListener('click', function (e) {
    var t = e.target.closest ? e.target.closest('[data-book],[data-buy],[data-signup],[data-style-set],[data-concept-switch],[data-inquire]') : null;
    if (!t) return;
    if (t.hasAttribute('data-style-set')) { setStyle(t.getAttribute('data-style-set')); return; }
    if (t.hasAttribute('data-concept-switch')) {
      var on = !root.classList.contains('concept-notes');
      root.classList.toggle('concept-notes', on); t.setAttribute('aria-checked', String(on)); store.set('muses.concept', on ? '1' : '0');
      if (on) toast('Concept notes are on. Every outlined item is a placeholder to replace.');
      return;
    }
    if (t.hasAttribute('data-inquire')) {
      var sel = $('#inq-type'); if (sel) sel.value = { editorial: 'editorial', 'hair-lesson': 'hair-lesson' }[t.getAttribute('data-inquire')] || 'wedding';
      return;   // the link's own #inquiry anchor does the scrolling
    }
    e.preventDefault();
    if (t.hasAttribute('data-book')) openBooking(t.getAttribute('data-book') || null, { opener: t, note: t.getAttribute('data-book-note') || '', hair: t.getAttribute('data-book-hair') });
    else if (t.hasAttribute('data-buy')) openCheckout(t.getAttribute('data-buy'), { opener: t });
    else openSignup(t.getAttribute('data-signup') || 'guide', { opener: t });
  });

  function boot() {
    setStyle(initialStyle());
    mountChrome();
    render();
    if (store.get('muses.concept') === '1') { root.classList.add('concept-notes'); $all('[data-concept-switch]').forEach(function (b) { b.setAttribute('aria-checked', 'true'); }); }      // remembered from the last page
    $all('[data-group-special]').forEach(function (el) { var gc = service('group-class'); if (specialOn(gc)) el.textContent = ' Group class special for 2 to 4 people, through ' + gc.specialLabel + '.'; });
    root.classList.add('js-ready');
  }

  window.Muses = {
    mountChrome: mountChrome, setStyle: setStyle, openBooking: openBooking, openCheckout: openCheckout,
    openSignup: openSignup, openQuote: openQuote, submit: submit, render: render,
    // extras that later pages can lean on
    openLook: openLook, buildSignup: buildSignup, coverHtml: coverHtml, money: money, service: service, product: product, styles: STYLES,
    quote: quote      // the price of one booking: { serviceId, where, zone, bodyGlow, hair, time } -> { lines, total, retainer, balance, minutes }
  };

  setStyle(initialStyle(), { save: false });
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', boot); else boot();
})();
