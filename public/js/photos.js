/* Photo overrides: lets the admin portal (Website tab, Photos) change where each photo
   is framed, zoom it, or swap it for another upload. The settings live in the Supabase
   table photo_overrides, one row per photo file name. Without them every photo keeps its default. */
(function () {
  var C = window.MUSES_CONFIG || {};
  if (!C.supabaseUrl || !C.supabaseKey || !window.fetch) return;
  var map = {};

  function keyOf(src) {
    var m = String(src || '').split('?')[0].match(/([^\/]+\.(?:jpe?g|png|webp))$/i);
    return m ? m[1].toLowerCase() : '';
  }
  function set(el, prop, v) { if (el.style[prop] !== v) el.style[prop] = v; }

  function apply(img) {
    if (!img || img.tagName !== 'IMG') return;
    var k = img.dataset.pkey;
    if (k === undefined) k = img.dataset.pkey = keyOf(img.getAttribute('src'));
    var o = k && map[k];
    if (!o) return;
    if (o.url && img.getAttribute('src') !== o.url) img.setAttribute('src', o.url);
    if (o.x != null && o.y != null) {
      var p = o.x + '% ' + o.y + '%';
      set(img, 'objectPosition', p);
      if (img.style.getPropertyValue('--pos') !== p) img.style.setProperty('--pos', p);
      set(img, 'transformOrigin', p);
    }
    var z = +o.zoom > 1 ? String(o.zoom) : '';
    set(img, 'scale', z);
  }
  function applyAll(root) {
    if (!Object.keys(map).length) return;
    if (root.tagName === 'IMG') apply(root);
    if (root.querySelectorAll) Array.prototype.forEach.call(root.querySelectorAll('img'), apply);
  }

  var mo = new MutationObserver(function (recs) {
    recs.forEach(function (r) {
      if (r.type === 'childList') Array.prototype.forEach.call(r.addedNodes, function (n) { if (n.nodeType === 1) applyAll(n); });
      else if (r.target.tagName === 'IMG') apply(r.target);
    });
    mo.takeRecords();
  });

  fetch(C.supabaseUrl + '/rest/v1/photo_overrides?select=file,x,y,zoom,url', {
    headers: { apikey: C.supabaseKey, Authorization: 'Bearer ' + C.supabaseKey }
  }).then(function (r) { return r.ok ? r.json() : []; }).then(function (rows) {
    rows.forEach(function (o) { map[String(o.file).toLowerCase()] = o; });
    applyAll(document.documentElement);
    mo.observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['src'] });
    mo.takeRecords();
  }).catch(function () {});
})();
