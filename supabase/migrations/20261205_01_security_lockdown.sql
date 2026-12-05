-- ═══════════════════════════════════════════════════════════════════════════
--  20261205_01 · security lockdown — ONE file, run once, all or nothing.
--
--  Closes the scan of 5.12.2026 (CLAUDE-SECURITY-20261205-010426), findings
--  F2-F9, F11 (partly), F13, F20-F31, F33, F34, F38, F39, F42, F47-F49, F52,
--  F53, F56, and gives the helpbot (F18) a real, persistent rate limit.
--  Supersedes 20260925_01 and the safe half of 20260925_03; do not run those.
--
--  HOW TO RUN
--    1. Put the email you sign in to /admin with on the line marked ⚠ below.
--    2. Supabase → SQL Editor → paste the whole file → Run.
--    3. If that email has no Supabase user, the file stops at step 0 and
--       NOTHING is changed (it is one transaction).
--    4. Then: Authentication → Sign In / Providers → Email → turn OFF
--       "Allow new users to sign up". This file makes sign-ups harmless; that
--       switch makes them impossible.
--
--  Safe to run twice. The shop keeps taking orders and reviews throughout.
-- ═══════════════════════════════════════════════════════════════════════════

begin;

-- ── step 0 · who the owner is ──────────────────────────────────────────────
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table if not exists private.admins (
  user_id  uuid primary key references auth.users (id) on delete cascade,
  added_at timestamptz not null default now(),
  note     text
);
revoke all on private.admins from public, anon, authenticated;

insert into private.admins (user_id, note)
select id, 'owner' from auth.users
 where lower(email) = lower('OWNER_EMAIL_HERE')   -- ⚠ your /admin email
on conflict (user_id) do nothing;

do $$
begin
  if not exists (select 1 from private.admins) then
    raise exception 'No admin: put your /admin email on the line marked ⚠ (step 0). Nothing was changed.';
  end if;
end $$;

-- ── step 1 · the one test every policy uses ────────────────────────────────
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = private, pg_catalog
as $$
  select exists (select 1 from private.admins a where a.user_id = auth.uid());
$$;
revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

-- ── step 2 · drop every "any signed-in user" policy ────────────────────────
-- A permissive policy is an OR: a strict policy next to `using (true)` changes
-- nothing. So every policy that lets `authenticated` through on `true` goes,
-- whatever it was named in the dashboard. Public policies with a real
-- condition (reading visible reviews, placing an order) are untouched.
do $$
declare p record;
begin
  for p in
    select schemaname, tablename, policyname
      from pg_policies
     where schemaname = 'public'
       and tablename in ('orders','expenses','shop_settings','reviews','site_events')
       and 'authenticated' = any (roles)
       and (coalesce(qual, '') = 'true' or coalesce(with_check, '') = 'true')
  loop
    execute format('drop policy %I on %I.%I', p.policyname, p.schemaname, p.tablename);
  end loop;
end $$;

-- ── step 3 · owner-only access ─────────────────────────────────────────────
-- orders (F2-F5): customer names, phones, addresses, prices.
drop policy if exists "admin reads every order"   on public.orders;
drop policy if exists "admin updates every order" on public.orders;
drop policy if exists "admin adds an order"       on public.orders;
drop policy if exists "admin deletes an order"    on public.orders;
create policy "admin reads every order"   on public.orders for select to authenticated using (public.is_admin());
create policy "admin updates every order" on public.orders for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "admin adds an order"       on public.orders for insert to authenticated with check (public.is_admin());
create policy "admin deletes an order"    on public.orders for delete to authenticated using (public.is_admin());

-- expenses (F21, F29)
drop policy if exists "admin reads expenses"   on public.expenses;
drop policy if exists "admin writes expenses"  on public.expenses;
drop policy if exists "admin edits expenses"   on public.expenses;
drop policy if exists "admin deletes expenses" on public.expenses;
create policy "admin reads expenses"   on public.expenses for select to authenticated using (public.is_admin());
create policy "admin writes expenses"  on public.expenses for insert to authenticated with check (public.is_admin());
create policy "admin edits expenses"   on public.expenses for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "admin deletes expenses" on public.expenses for delete to authenticated using (public.is_admin());

-- shop_settings (F6, F14, F15, F17, F20, F22-F25, F27, F32-F34): printer access
-- code, stream keys, OAuth secret, ntfy topic, to-dos. The printer agent
-- uses the service_role key and is not affected by RLS.
drop policy if exists "admin reads settings"  on public.shop_settings;
drop policy if exists "admin writes settings" on public.shop_settings;
drop policy if exists "admin edits settings"  on public.shop_settings;
create policy "admin reads settings"  on public.shop_settings for select to authenticated using (public.is_admin());
create policy "admin writes settings" on public.shop_settings for insert to authenticated with check (public.is_admin());
create policy "admin edits settings"  on public.shop_settings for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- reviews (F6, F13, F31, F38): everyone still reads visible reviews; only the
-- owner sees hidden ones, hides, edits and deletes.
drop policy if exists reviews_admin_read   on public.reviews;
drop policy if exists reviews_admin_update on public.reviews;
drop policy if exists reviews_admin_delete on public.reviews;
create policy reviews_admin_read   on public.reviews for select to authenticated using (public.is_admin());
create policy reviews_admin_update on public.reviews for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy reviews_admin_delete on public.reviews for delete to authenticated using (public.is_admin());

-- site_events (F53): the shop's analytics are the owner's.
drop policy if exists site_events_read_owner   on public.site_events;
drop policy if exists site_events_delete_owner on public.site_events;
create policy site_events_read_owner   on public.site_events for select to authenticated using (public.is_admin());
create policy site_events_delete_owner on public.site_events for delete to authenticated using (public.is_admin());

-- storage · review-photos (F13, F48). The bucket is public, so photo URLs keep
-- working without any SELECT policy; dropping the public one stops anyone
-- from LISTING the bucket (and finding photos of reviews you took down).
drop policy if exists review_photos_read         on storage.objects;
drop policy if exists review_photos_admin_delete on storage.objects;
drop policy if exists review_photos_admin_read   on storage.objects;
create policy review_photos_admin_read   on storage.objects for select to authenticated
  using (bucket_id = 'review-photos' and public.is_admin());
create policy review_photos_admin_delete on storage.objects for delete to authenticated
  using (bucket_id = 'review-photos' and public.is_admin());

-- ── step 4 · what a stranger may still write, and in what shape ────────────
-- A small trigger helper: refuse a burst. Real traffic is far below these.
create or replace function private.too_many(p_table regclass, p_col text, p_window interval, p_max int)
returns boolean
language plpgsql
stable
security definer
set search_path = public, pg_catalog
as $$
declare n int;
begin
  -- Upper bound too: rows written before this file could carry a future
  -- timestamp, and they must not keep the window full forever.
  execute format('select count(*) from %s where %I > now() - $1 and %I <= now() + interval ''1 minute''',
                 p_table, p_col, p_col)
     into n using p_window;
  return n >= p_max;
end $$;
revoke all on function private.too_many(regclass, text, interval, int) from public, anon, authenticated;

-- orders (F7, F9, F26, F28, F30, F56): a customer's row always arrives as a NEW
-- order. Whatever the browser sends for decision, shipment, progress or the
-- email stamps is overwritten. jsonb_populate_record skips columns that do
-- not exist, so an older table without shipment/progress still works.
create or replace function public.orders_guard_insert()
returns trigger
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
begin
  if public.is_admin() then
    return new;                       -- the owner keying in an order by hand
  end if;
  if private.too_many('public.orders', 'placed_at', interval '10 minutes', 30) then
    raise exception 'too many orders right now, try again in a few minutes'
      using errcode = 'P0001';
  end if;
  new := jsonb_populate_record(new, jsonb_build_object(
    'placed_at',           now(),
    'decision',            'pending',
    'decision_note',       '',
    'decided_at',          null,
    'progress',            '[]'::jsonb,
    'shipment',            null,
    'live_email_at',       null,
    'ready_email_at',      null,
    'notified_started_at', null,
    'notified_done_at',    null
  ));
  return new;
end $$;
revoke all on function public.orders_guard_insert() from public, anon, authenticated;
drop trigger if exists orders_guard_insert on public.orders;
create trigger orders_guard_insert before insert on public.orders
  for each row execute function public.orders_guard_insert();

-- Shape. NOT VALID = checked on every new row, existing rows left alone.
alter table public.orders drop constraint if exists orders_ref_shape;
alter table public.orders drop constraint if exists orders_sizes;
alter table public.orders
  add constraint orders_ref_shape check (ref ~ '^[A-Za-z0-9-]{4,40}$') not valid,
  add constraint orders_sizes check (
        pg_column_size(lines)    < 256 * 1024
    and pg_column_size(customer) <  16 * 1024
    and char_length(coalesce(note, ''))    <= 4000
    and char_length(coalesce(inquiry, '')) <= 8000
    and (items_total is null or items_total between 0 and 1000000)
  ) not valid;

-- reviews (F8, F39, F47, F52): photo only from this project's own bucket,
-- created_at is the server's (no pinning a review to the top), bursts refused.
create or replace function public.reviews_guard_insert()
returns trigger
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
begin
  if public.is_admin() then
    return new;
  end if;
  if private.too_many('public.reviews', 'created_at', interval '10 minutes', 10) then
    raise exception 'too many reviews right now, try again later' using errcode = 'P0001';
  end if;
  new.created_at := now();
  new.hidden     := false;
  return new;
end $$;
revoke all on function public.reviews_guard_insert() from public, anon, authenticated;
drop trigger if exists reviews_guard_insert on public.reviews;
create trigger reviews_guard_insert before insert on public.reviews
  for each row execute function public.reviews_guard_insert();

alter table public.reviews drop constraint if exists reviews_photo_own_bucket;
alter table public.reviews add constraint reviews_photo_own_bucket check (
  photo is null
  or photo ~ '^https://[a-z0-9]+\.supabase\.co/storage/v1/object/public/review-photos/[A-Za-z0-9._-]{1,120}$'
) not valid;

-- site_events (F42, F49): server clock, small props, no prototype keys, and a
-- ceiling on bursts so nobody can fill the database.
create or replace function public.site_events_guard_insert()
returns trigger
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
begin
  if private.too_many('public.site_events', 'created_at', interval '10 minutes', 5000) then
    return null;                      -- drop silently: analytics, not orders
  end if;
  new.created_at := now();
  return new;
end $$;
revoke all on function public.site_events_guard_insert() from public, anon, authenticated;
drop trigger if exists site_events_guard_insert on public.site_events;
create trigger site_events_guard_insert before insert on public.site_events
  for each row execute function public.site_events_guard_insert();

alter table public.site_events drop constraint if exists site_events_props_size;
alter table public.site_events drop constraint if exists site_events_source_shape;
alter table public.site_events
  add constraint site_events_props_size check (props is null or pg_column_size(props) < 2048) not valid,
  add constraint site_events_source_shape check (source !~ '^__' and source !~ '[[:cntrl:]]') not valid;

-- The insert policy was dropped in step 2 (it said `with check (true)`).
drop policy if exists site_events_insert_public on public.site_events;
create policy site_events_insert_public on public.site_events
  for insert to anon, authenticated with check (true);

-- ── step 5 · collected_models (F11, F41, F55) — the part that fits today ───
-- The Chrome extension still writes with the public key, so anon keeps write
-- access, but only to rows 1 (the sweep) and 2 (the heartbeat), only a JSON
-- object, and only under 512 KB. Full fix = 20260925_02 (the extension signs
-- in as its own user); that needs a change in the extension first.
do $$
declare p record;
begin
  if to_regclass('public.collected_models') is null then return; end if;
  for p in
    select policyname from pg_policies
     where schemaname = 'public' and tablename = 'collected_models'
       and cmd in ('INSERT', 'UPDATE', 'ALL') and 'anon' = any (roles)
  loop
    execute format('drop policy %I on public.collected_models', p.policyname);
  end loop;
  execute $p$create policy "extension writes the latest sweep" on public.collected_models
    for insert to anon
    with check (id in (1, 2) and jsonb_typeof(doc) = 'object' and pg_column_size(doc) < 512 * 1024)$p$;
  execute $p$create policy "extension replaces the latest sweep" on public.collected_models
    for update to anon
    using (id in (1, 2))
    with check (id in (1, 2) and jsonb_typeof(doc) = 'object' and pg_column_size(doc) < 512 * 1024)$p$;
end $$;

-- ── step 6 · helpbot rate limit (F18) ──────────────────────────────────────
-- The edge function calls this with the service_role key. Counts per UTC day,
-- per caller and in total; returns false once either cap is reached.
create table if not exists private.helpbot_usage (
  day   date not null,
  key   text not null,
  count int  not null default 0,
  primary key (day, key)
);
revoke all on private.helpbot_usage from public, anon, authenticated;

create or replace function public.helpbot_take(p_key text, p_per_key int, p_global int)
returns boolean
language plpgsql
volatile
security definer
set search_path = private, pg_catalog
as $$
declare d date := (now() at time zone 'utc')::date; mine int; total int;
begin
  insert into private.helpbot_usage (day, key, count) values (d, '*', 1)
    on conflict (day, key) do update set count = private.helpbot_usage.count + 1
    returning count into total;
  insert into private.helpbot_usage (day, key, count) values (d, left(coalesce(p_key, '?'), 80), 1)
    on conflict (day, key) do update set count = private.helpbot_usage.count + 1
    returning count into mine;
  delete from private.helpbot_usage where day < d - 7;
  return mine <= p_per_key and total <= p_global;
end $$;
revoke all on function public.helpbot_take(text, int, int) from public, anon, authenticated;
grant execute on function public.helpbot_take(text, int, int) to service_role;

-- ── step 7 · order emails sent by the server (F12, F16, F19) ───────────────
-- The order-email edge function records each letter here, so a confirmation
-- goes out once per order. RLS on, no policies: only service_role touches it.
create table if not exists public.order_emails (
  ref     text not null,
  kind    text not null check (kind in ('placed', 'live', 'ready')),
  sent_at timestamptz not null default now(),
  primary key (ref, kind)
);
alter table public.order_emails enable row level security;
revoke all on public.order_emails from anon, authenticated;

commit;

-- ── after running · prove it (read only) ───────────────────────────────────
-- Signed in to /admin as yourself, everything works as before. In the SQL
-- editor:
--   select tablename, policyname, cmd, roles, qual from pg_policies
--    where schemaname = 'public' order by tablename, policyname;
-- No row for orders / expenses / shop_settings / reviews / site_events should
-- say roles {authenticated} with qual "true".
