// Muses Studio alerts. Deploy as an Edge Function named "notify" with "Verify JWT" turned OFF.
// Secrets it needs (Edge Functions -> Secrets): VAPID_PRIVATE_KEY, and optionally VAPID_SUBJECT.
import webpush from 'npm:web-push@3.6.7';
import { createClient } from 'npm:@supabase/supabase-js@2';

const VAPID_PUBLIC = 'BJDrmJukr6_9e2lWOnvTyUyYaJPxgdOeeiam26d08lBHGT9oJHv5rLgP2viEIl3o2E8VzOHb6I9PgRY1__L8BRg';
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};
const json = (o: unknown, status = 200) =>
  new Response(JSON.stringify(o), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
webpush.setVapidDetails(Deno.env.get('VAPID_SUBJECT') || 'mailto:admin@musesbymuz.us', VAPID_PUBLIC, Deno.env.get('VAPID_PRIVATE_KEY')!);

function describe(table: string, r: Record<string, any>) {
  if (table === 'bookings') {
    return { title: 'New booking', body: [r.name, r.service, r.date].filter(Boolean).join(' · ') };
  }
  const t = ((r.event_type || '') + ' ' + (r.service || '')).toLowerCase();
  let title = 'New inquiry';
  if (t.includes('guide sign')) title = 'New guide sign-up';
  else if (t.includes('purchase')) title = 'Purchase interest';
  else if (t.includes('date hold')) title = 'Date hold request';
  else if (t.includes('booking request')) title = 'New booking request';
  else if (t.includes('wedding')) title = 'New wedding inquiry';
  return { title, body: [r.name, r.service || r.event_type, r.preferred_date].filter(Boolean).join(' · ') };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const body = await req.json().catch(() => ({}));
  let msg: { title: string; body: string };

  if (body.test) {
    // Only a signed-in admin can send a test.
    const token = (req.headers.get('Authorization') || '').replace('Bearer ', '');
    const { data: u } = await db.auth.getUser(token);
    const email = u?.user?.email;
    if (!email) return json({ error: 'not signed in' }, 401);
    const { data: a } = await db.from('admins').select('email').eq('email', email).maybeSingle();
    if (!a) return json({ error: 'not an admin' }, 403);
    msg = { title: 'Muses Studio', body: 'Test alert. Notifications are working.' };
  } else if (['inquiries', 'bookings'].includes(body.table) && body.id) {
    // The database sends only the table and the id. The details are read from the database here,
    // so nobody can make this function send made-up alerts.
    const { data: row } = await db.from(body.table).select('*').eq('id', body.id).maybeSingle();
    if (!row) return json({ ok: false, reason: 'row not found' });
    msg = describe(body.table, row);
  } else {
    return json({ error: 'bad request' }, 400);
  }

  const { data: subs } = await db.from('push_subscriptions').select('*');
  let sent = 0;
  await Promise.all((subs || []).map(async (s: any) => {
    try {
      await webpush.sendNotification(
        { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
        JSON.stringify({ ...msg, url: '/studio/' }),
        { TTL: 86400, urgency: 'high' },
      );
      sent++;
    } catch (e: any) {
      if (e?.statusCode === 404 || e?.statusCode === 410) await db.from('push_subscriptions').delete().eq('endpoint', s.endpoint);
    }
  }));
  return json({ ok: true, sent });
});
