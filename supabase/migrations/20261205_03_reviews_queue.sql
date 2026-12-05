-- ═══════════════════════════════════════════════════════════════════════════
--  Reviews go through the owner before they are public (owner, 5.12).
--
--  The site now sends every new review with hidden = true. Until this runs,
--  the old insert policy only accepts hidden = false, so lib/reviews-remote.ts
--  falls back to publishing straight away and nothing is lost. After it runs,
--  an anonymous insert must be hidden — a crafted request cannot skip the queue.
--  The owner approves in /admin → ביקורות → "אשר ופרסם".
--
--  Run once in the Supabase SQL editor. Safe to run twice.
-- ═══════════════════════════════════════════════════════════════════════════
begin;

do $$
declare p record;
begin
  for p in
    select policyname from pg_policies
     where schemaname = 'public' and tablename = 'reviews' and cmd = 'INSERT'
  loop
    execute format('drop policy %I on public.reviews', p.policyname);
  end loop;
end $$;

create policy reviews_insert_queued on public.reviews
  for insert to anon, authenticated
  with check (hidden = true);

commit;

-- check (read-only): select policyname, cmd, with_check from pg_policies where tablename = 'reviews';
