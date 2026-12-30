import './studio.css';
import { supabase } from './supabaseClient.js';

// Public half of the alert key. It is safe to keep in the code; the private half lives only in Supabase.
const VAPID_PUBLIC = 'BJDrmJukr6_9e2lWOnvTyUyYaJPxgdOeeiam26d08lBHGT9oJHv5rLgP2viEIl3o2E8VzOHb6I9PgRY1__L8BRg';

const app = document.getElementById('app');
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

let session = null, isAdmin = false, tab = 'inbox', filter = 'new', openId = null;
let inquiries = [], bookings = [], push = { supported: false, perm: 'default', on: false }, note = '', loginErr = '';

const isStandalone = () => window.navigator.standalone === true || window.matchMedia('(display-mode: standalone)').matches;
const isApple = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

function kind(r) {
  const t = ((r.event_type || '') + ' ' + (r.service || '')).toLowerCase();
  if (t.includes('guide sign')) return 'Guide sign-up';
  if (t.includes('purchase')) return 'Purchase interest';
  if (t.includes('date hold')) return 'Date hold';
  if (t.includes('booking request')) return 'Booking request';
  if (t.includes('wedding')) return 'Wedding';
  return 'Inquiry';
}
function ago(iso) {
  const m = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (m < 1) return 'now';
  if (m < 60) return m + 'm';
  if (m < 1440) return Math.round(m / 60) + 'h';
  if (m < 10080) return Math.round(m / 1440) + 'd';
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}
function pretty(d) {
  if (!d) return '';
  const [y, m, dd] = String(d).slice(0, 10).split('-').map(Number);
  return new Date(y, m - 1, dd).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
}
const newCount = () => inquiries.filter((i) => i.status === 'new').length;

async function load() {
  const today = new Date().toLocaleDateString('en-CA');
  const [i, b] = await Promise.all([
    supabase.from('inquiries').select('*').order('created_at', { ascending: false }).limit(150),
    supabase.from('bookings').select('*').gte('date', today).order('date', { ascending: true }).limit(100),
  ]);
  inquiries = i.data || [];
  bookings = b.data || [];
  try { newCount() ? navigator.setAppBadge && navigator.setAppBadge(newCount()) : navigator.clearAppBadge && navigator.clearAppBadge(); } catch (e) {}
  render();
}

async function refreshPush() {
  push.supported = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  push.perm = 'Notification' in window ? Notification.permission : 'denied';
  push.on = false;
  if (push.supported) {
    try {
      const reg = await navigator.serviceWorker.getRegistration('/studio/');
      const sub = reg && (await reg.pushManager.getSubscription());
      push.on = !!sub && push.perm === 'granted';
    } catch (e) {}
  }
}

function b64(s) {
  const p = '='.repeat((4 - (s.length % 4)) % 4);
  const raw = atob((s + p).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)));
}

async function enableAlerts() {
  note = '';
  try {
    const reg = await navigator.serviceWorker.register('/studio/sw.js', { scope: '/studio/' });
    await navigator.serviceWorker.ready;
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') { note = 'Alerts were not allowed. Turn them on for Studio in Settings, then Notifications.'; return; }
    let sub = await reg.pushManager.getSubscription();
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(VAPID_PUBLIC) });
    const j = sub.toJSON();
    const label = /ipad/i.test(navigator.userAgent) || (isApple && !/iphone/i.test(navigator.userAgent)) ? 'iPad' : isApple ? 'iPhone' : 'Browser';
    const { error } = await supabase.from('push_subscriptions').upsert(
      { endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth, user_email: session.user.email, label },
      { onConflict: 'endpoint' }
    );
    if (error) { note = 'Could not save this device: ' + error.message + ' (did the setup SQL run?)'; return; }
    note = 'Alerts are on for this device.';
  } catch (e) {
    note = 'Something went wrong turning alerts on: ' + (e.message || e);
  } finally {
    await refreshPush();
    render();
  }
}

async function disableAlerts() {
  try {
    const reg = await navigator.serviceWorker.getRegistration('/studio/');
    const sub = reg && (await reg.pushManager.getSubscription());
    if (sub) { await supabase.from('push_subscriptions').delete().eq('endpoint', sub.endpoint); await sub.unsubscribe(); }
    note = 'Alerts are off for this device.';
  } catch (e) { note = 'Could not turn alerts off: ' + (e.message || e); }
  await refreshPush();
  render();
}

async function sendTest() {
  note = 'Sending a test...';
  render();
  const { data, error } = await supabase.functions.invoke('notify', { body: { test: true } });
  if (error) note = 'The test did not go through. The alert function is probably not set up yet (see the setup steps).';
  else note = data && data.sent ? 'Test sent to ' + data.sent + ' device' + (data.sent > 1 ? 's' : '') + '. It should pop up in a few seconds.' : 'The function ran but no device is registered yet. Turn alerts on first.';
  render();
}

function detailRows(r) {
  const when = [pretty(r.preferred_date), r.ready_by_time].filter(Boolean).join(' · ');
  const rows = [['When', when], ['Where', r.glam_location || r.location], ['Address', r.client_address], ['Service', r.service], ['Hair', r.hair_service], ['Guests', r.guest_count], ['Budget', r.budget], ['Heard via', r.how_heard], ['Instagram', r.social_handle], ['Allergies', r.allergies], ['Email', r.email], ['Phone', r.phone]];
  return rows.filter((x) => x[1]).map((x) => '<div class="kv"><b>' + x[0] + '</b><span>' + esc(x[1]) + '</span></div>').join('');
}

function inquiryCard(r) {
  const open = openId === r.id;
  const sub = [pretty(r.preferred_date), r.service || r.event_type].filter(Boolean).join(' · ') || r.email || '';
  let h = '<div class="card"><button class="row" data-act="open" data-id="' + r.id + '"><span class="dot' + (r.status === 'new' ? '' : ' off') + '"></span><span class="grow"><div class="tag">' + esc(kind(r)) + '</div><div class="who">' + esc(r.name) + '</div><div class="sub">' + esc(sub) + '</div></span><span class="ago">' + ago(r.created_at) + '</span></button>';
  if (open) {
    h += '<div class="detail">' + detailRows(r) + (r.message ? '<div class="msg">' + esc(r.message) + '</div>' : '') + '<div class="acts">';
    if (r.phone) h += '<a class="btn fill" href="tel:' + esc(r.phone) + '">Call</a><a class="btn" href="sms:' + esc(r.phone) + '">Text</a>';
    if (r.email) h += '<a class="btn" href="mailto:' + esc(r.email) + '">Email</a>';
    h += '<button class="btn dark" data-act="toggle" data-id="' + r.id + '">' + (r.status === 'new' ? 'Mark handled' : 'Move back to new') + '</button></div></div>';
  }
  return h + '</div>';
}

function inboxView() {
  const list = filter === 'new' ? inquiries.filter((i) => i.status === 'new') : inquiries;
  return '<div class="chips"><button class="chip' + (filter === 'new' ? ' on' : '') + '" data-act="filter" data-f="new">New (' + newCount() + ')</button><button class="chip' + (filter === 'all' ? ' on' : '') + '" data-act="filter" data-f="all">Everything</button><button class="link" data-act="refresh">Refresh</button></div>' +
    (list.length ? list.map(inquiryCard).join('') : '<div class="empty">' + (filter === 'new' ? 'Nothing new. You are all caught up.' : 'No inquiries yet.') + '</div>');
}

function bookingsView() {
  if (!bookings.length) return '<div class="empty">No upcoming bookings yet.<br>Bookings you add in the admin portal show up here.</div>';
  let day = '', h = '';
  bookings.forEach((b) => {
    if (b.date !== day) { day = b.date; h += '<div class="day">' + esc(pretty(b.date)) + '</div>'; }
    h += '<div class="card"><div class="row" style="cursor:default"><span class="grow"><div class="who">' + esc(b.name) + '</div><div class="sub">' + esc([b.time, b.service, b.location].filter(Boolean).join(' · ')) + '</div></span>' + (b.phone ? '<a class="btn" href="tel:' + esc(b.phone) + '">Call</a>' : '') + '</div></div>';
  });
  return h;
}

function alertsView() {
  let h = '<div class="card panel"><h2>Alerts on this device</h2>';
  if (!push.supported) {
    h += '<span class="state">Not available yet</span>';
    if (isApple && !isStandalone()) {
      h += '<p>On iPhone and iPad, alerts only work once Studio is on your Home Screen:</p><ol><li>Open this page in <b>Safari</b>.</li><li>Tap the <b>Share</b> button.</li><li>Tap <b>Add to Home Screen</b>, then <b>Add</b>.</li><li>Open <b>Studio</b> from your Home Screen and come back to this tab.</li></ol>';
    } else {
      h += '<p>This browser does not support alerts. On iPhone or iPad, update to iOS or iPadOS 16.4 or newer and open Studio from the Home Screen.</p>';
    }
  } else if (push.on) {
    h += '<span class="state good">On for this device</span><p>You will get a notification when someone sends an inquiry, a booking request, a date hold, a guide sign-up or purchase interest.</p><div class="acts"><button class="btn fill" data-act="test">Send me a test alert</button><button class="btn" data-act="off">Turn off</button></div>';
  } else if (push.perm === 'denied') {
    h += '<span class="state">Blocked</span><p>Alerts are blocked for Studio. Open Settings, then Notifications, then Studio, and allow them. Then come back here.</p>';
  } else {
    h += '<span class="state">Off</span><p>Turn this on once for each device you use (phone and iPad).</p><div class="acts"><button class="btn fill" data-act="on">Turn on alerts</button></div>';
  }
  if (note) h += '<p style="margin-top:14px;color:var(--ink)">' + esc(note) + '</p>';
  h += '</div>';
  if (!isStandalone()) h += '<div class="card panel"><h2>Put it on your Home Screen</h2><p>In Safari, tap Share, then Add to Home Screen. It opens full-screen like any other app.</p></div>';
  h += '<div style="text-align:center;margin-top:18px"><button class="link" data-act="out">Sign out</button></div>';
  return h;
}

function shell() {
  const n = newCount();
  const title = { inbox: 'Inbox', bookings: 'Bookings', alerts: 'Alerts' }[tab];
  return '<div class="wrap"><div class="top"><div><small>Muses by Muz</small><h1>' + title + '</h1></div></div>' +
    (tab === 'inbox' ? inboxView() : tab === 'bookings' ? bookingsView() : alertsView()) + '</div>' +
    '<nav class="tabs"><button class="' + (tab === 'inbox' ? 'on' : '') + '" data-act="tab" data-t="inbox">INBOX' + (n ? '<span class="badge">' + n + '</span>' : '') + '</button><button class="' + (tab === 'bookings' ? 'on' : '') + '" data-act="tab" data-t="bookings">BOOKINGS</button><button class="' + (tab === 'alerts' ? 'on' : '') + '" data-act="tab" data-t="alerts">ALERTS</button></nav>';
}

function loginView(msg) {
  return '<div class="login"><h1>Muses Studio</h1><p>Your private inbox for inquiries and bookings.</p><input id="em" type="email" placeholder="Email" autocomplete="username" autocapitalize="off"><input id="pw" type="password" placeholder="Password" autocomplete="current-password"><div class="err">' + esc(msg || '') + '</div><button class="btn fill" data-act="login">Sign in</button></div>';
}

function render() {
  if (session === undefined) return;
  if (!session) { app.innerHTML = loginView(loginErr); return; }
  if (!isAdmin) { app.innerHTML = '<div class="login"><h1>Muses Studio</h1><p>This app is only for Muznah. This account does not have access.</p><button class="btn" data-act="out">Sign out</button></div>'; return; }
  const y = window.scrollY;
  app.innerHTML = shell();
  window.scrollTo(0, y);
}

app.addEventListener('click', async (e) => {
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const a = el.dataset.act;
  if (a === 'login') {
    const email = document.getElementById('em').value.trim(), password = document.getElementById('pw').value;
    if (!email || !password) { loginErr = 'Enter your email and password.'; render(); return; }
    el.disabled = true;
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) { loginErr = error.message; render(); }
  } else if (a === 'out') { await supabase.auth.signOut(); }
  else if (a === 'tab') { tab = el.dataset.t; if (tab === 'alerts') { await refreshPush(); } render(); window.scrollTo(0, 0); }
  else if (a === 'filter') { filter = el.dataset.f; render(); }
  else if (a === 'refresh') { await load(); }
  else if (a === 'open') { openId = openId === el.dataset.id ? null : el.dataset.id; render(); }
  else if (a === 'toggle') {
    const r = inquiries.find((x) => x.id === el.dataset.id);
    if (!r) return;
    const status = r.status === 'new' ? 'contacted' : 'new';
    const { error } = await supabase.from('inquiries').update({ status }).eq('id', r.id);
    if (!error) { r.status = status; openId = null; await load(); }
  }
  else if (a === 'on') { el.disabled = true; await enableAlerts(); }
  else if (a === 'off') { await disableAlerts(); }
  else if (a === 'test') { await sendTest(); }
});
app.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.id === 'pw') { const b = app.querySelector('[data-act="login"]'); b && b.click(); } });

async function checkAdmin() {
  isAdmin = false;
  if (session) {
    const { data } = await supabase.from('admins').select('email').eq('email', session.user.email).maybeSingle();
    isAdmin = !!data;
  }
}

let live = null;
function listen() {
  if (live) { supabase.removeChannel(live); live = null; }
  if (!isAdmin) return;
  live = supabase.channel('studio-inq').on('postgres_changes', { event: '*', schema: 'public', table: 'inquiries' }, () => load()).subscribe();
}

session = undefined;
supabase.auth.getSession().then(async ({ data }) => {
  session = data.session;
  await checkAdmin();
  await refreshPush();
  if (isAdmin) await load(); else render();
  listen();
});
supabase.auth.onAuthStateChange(async (_e, s) => {
  if (s && session && s.user.id === session.user.id) return;
  session = s;
  loginErr = '';
  await checkAdmin();
  await refreshPush();
  if (isAdmin) await load(); else render();
  listen();
});
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && isAdmin) load(); });
