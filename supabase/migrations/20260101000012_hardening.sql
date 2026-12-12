-- Gusto Mo · 0012 security hardening (found by the security review, see STATUS.md).

-- 1) blocked_between() was callable by anyone with ANY pair of ids: it let a stranger map who blocked whom.
--    It now answers only when the caller is one of the two people (every use in the policies/functions already is).
create or replace function public.blocked_between(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and auth.uid() in (a, b)
    and exists (select 1 from public.blocks
      where (blocker_id = a and blocked_id = b) or (blocker_id = b and blocked_id = a));
$$;

-- 2) Default Supabase grants give anon/authenticated every privilege on every table; RLS is the only guard.
--    Take away what the API never needs (TRUNCATE ignores RLS) and anything anonymous visitors could write.
do $$
declare t record;
begin
  for t in select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind in ('r','v') loop
    execute format('revoke truncate, references, trigger on public.%I from anon, authenticated', t.relname);
    execute format('revoke insert, update, delete on public.%I from anon', t.relname);
  end loop;
end $$;
grant insert on public.waitlist to anon;                         -- the landing page sign-up
revoke all on public.admin_users from anon, authenticated;       -- admin list is never readable or writable from the API
revoke insert, delete on public.notifications from authenticated; -- notifications are written only by the database
alter default privileges in schema public revoke truncate, references, trigger on tables from anon, authenticated;

-- 3) Photos: only inside the listing's own folder, and only while the listing can still be edited.
drop policy if exists photos_write on public.listing_photos;
create policy photos_write on public.listing_photos for all
  using (exists (select 1 from public.listings l where l.id = listing_id and l.seller_id = auth.uid()))
  with check (exists (select 1 from public.listings l where l.id = listing_id and l.seller_id = auth.uid()
                      and l.status in ('available','reserved','paused')
                      and path like l.seller_id::text || '/' || l.id::text || '/%'));

-- 4) Push tokens belong to a device, not to an account: whoever signs in on it now receives its notifications.
--    (A plain upsert failed when the previous user's row existed, so the old owner kept receiving the new user's pushes.)
create or replace function public.claim_push_token(p_token text, p_platform text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if p_token is null or char_length(p_token) not between 10 and 4096 then raise exception 'invalid_token'; end if;
  insert into public.push_tokens (token, user_id, platform) values (p_token, auth.uid(), p_platform)
    on conflict (token) do update set user_id = auth.uid(), platform = excluded.platform, updated_at = now();
end $$;
revoke execute on function public.claim_push_token(text, text) from public, anon;
grant  execute on function public.claim_push_token(text, text) to authenticated, service_role;
