-- Photo framing and swaps, set from the admin portal (Website tab, Photos).
-- One row per photo file name. Everyone can read it (the public site needs it); only you can change it.
create table if not exists photo_overrides (
  file text primary key,
  x numeric,
  y numeric,
  zoom numeric,
  url text,
  updated_at timestamptz not null default now()
);
alter table photo_overrides enable row level security;
drop policy if exists "public can read photo overrides" on photo_overrides;
drop policy if exists "admin can insert photo overrides" on photo_overrides;
drop policy if exists "admin can update photo overrides" on photo_overrides;
drop policy if exists "admin can delete photo overrides" on photo_overrides;
create policy "public can read photo overrides" on photo_overrides for select using (true);
create policy "admin can insert photo overrides" on photo_overrides for insert with check (is_admin());
create policy "admin can update photo overrides" on photo_overrides for update using (is_admin());
create policy "admin can delete photo overrides" on photo_overrides for delete using (is_admin());
