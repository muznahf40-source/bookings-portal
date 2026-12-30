-- Muses Studio alerts. Run this once in Supabase: SQL Editor -> New query -> paste -> Run.
-- BEFORE you run it, replace YOUR-PROJECT-URL below (in the one line marked CHANGE THIS)
-- with your Project URL from Settings -> API. It looks like https://abcdxyz.supabase.co

-- 1. Where each phone/iPad that turned alerts on is remembered.
create table if not exists push_subscriptions (
  endpoint text primary key,
  p256dh text not null,
  auth text not null,
  user_email text,
  label text,
  created_at timestamptz not null default now()
);
alter table push_subscriptions enable row level security;
drop policy if exists "admin manage push" on push_subscriptions;
create policy "admin manage push" on push_subscriptions for all using (is_admin()) with check (is_admin());

-- 2. Let the app see new inquiries the moment they arrive.
do $$ begin
  alter publication supabase_realtime add table inquiries;
exception when others then null; end $$;

-- 3. When a row is added to inquiries or bookings, tell the "notify" function.
create extension if not exists pg_net with schema extensions;

create or replace function notify_studio() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
begin
  perform net.http_post(
    url := 'YOUR-PROJECT-URL/functions/v1/notify',   -- CHANGE THIS
    headers := jsonb_build_object('Content-Type', 'application/json'),
    body := jsonb_build_object('table', TG_TABLE_NAME, 'id', NEW.id)
  );
  return NEW;
exception when others then
  return NEW;   -- never block a booking or inquiry because an alert failed
end $$;

drop trigger if exists studio_alert_inquiries on inquiries;
create trigger studio_alert_inquiries after insert on inquiries for each row execute function notify_studio();
drop trigger if exists studio_alert_bookings on bookings;
create trigger studio_alert_bookings after insert on bookings for each row execute function notify_studio();
