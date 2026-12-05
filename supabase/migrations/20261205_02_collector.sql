-- ═══════════════════════════════════════════════════════════════════════════
--  20261205_02 · the Chrome extension writes as its own user (finding F11).
--  Supersedes 20260925_02. Run AFTER 20261205_01, and only after steps 1-3.
--
--  1. Supabase → Authentication → Users → Add user → Create new user:
--     a NEW email just for the extension (not your admin login), a long
--     random password, "Auto Confirm User" on.
--  2. Chrome → the Unit 3D extension → Options: that email + password →
--     "שמירה ובדיקה" must say it saved. Then click the extension icon once
--     and check /admin → approvals shows a fresh heartbeat.
--  3. GitHub → repo Settings → Secrets → Actions: COLLECTOR_EMAIL and
--     COLLECTOR_PASSWORD with the same values (the nightly sync reads with
--     them). On your PC, sync-daily.bat needs the same two as environment
--     variables.
--  4. Put that email on the line marked ⚠ below and run this file.
--
--  Undo (if the sweep stops): rerun step 5 of 20261205_01.
-- ═══════════════════════════════════════════════════════════════════════════
begin;

create table if not exists private.collectors (
  user_id uuid primary key references auth.users (id) on delete cascade,
  note    text
);
revoke all on private.collectors from public, anon, authenticated;

insert into private.collectors (user_id, note)
select id, 'chrome extension' from auth.users
 where lower(email) = lower('COLLECTOR_EMAIL_HERE')   -- ⚠ the extension's email
on conflict (user_id) do nothing;

do $$
begin
  if not exists (select 1 from private.collectors) then
    raise exception 'No collector: put the extension user''s email on the line marked ⚠. Nothing was changed.';
  end if;
  if exists (select 1 from private.collectors c join private.admins a using (user_id)) then
    raise exception 'The collector must not be your admin account. Nothing was changed.';
  end if;
end $$;

create or replace function public.is_collector()
returns boolean language sql stable security definer
set search_path = private, pg_catalog
as $$ select exists (select 1 from private.collectors c where c.user_id = auth.uid()); $$;
revoke all on function public.is_collector() from public, anon;
grant execute on function public.is_collector() to authenticated;

-- Every existing policy goes; the three below are the whole access list.
do $$
declare p record;
begin
  for p in select policyname from pg_policies where schemaname = 'public' and tablename = 'collected_models' loop
    execute format('drop policy %I on public.collected_models', p.policyname);
  end loop;
end $$;

create policy "collector writes the sweep" on public.collected_models
  for insert to authenticated
  with check (public.is_collector() and id in (1, 2) and jsonb_typeof(doc) = 'object' and pg_column_size(doc) < 512 * 1024);
create policy "collector replaces the sweep" on public.collected_models
  for update to authenticated
  using (public.is_collector() and id in (1, 2))
  with check (public.is_collector() and id in (1, 2) and jsonb_typeof(doc) = 'object' and pg_column_size(doc) < 512 * 1024);
create policy "owner and collector read the sweep" on public.collected_models
  for select to authenticated
  using (public.is_admin() or public.is_collector());

commit;
