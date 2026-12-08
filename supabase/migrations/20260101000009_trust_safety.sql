-- Gusto Mo · 0009 trust and safety: validated reports, bans, moderation actions, admin queue, blocked-users list.
-- Required by Apple (guideline 1.2) and Google Play for apps with user-generated content.

alter table public.profiles add column if not exists banned_at timestamptz;   -- server-only: not in the client column grant

create or replace function public.is_banned(p_user uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = p_user and banned_at is not null);
$$;
revoke execute on function public.is_banned(uuid) from public, anon;
grant  execute on function public.is_banned(uuid) to authenticated, service_role;

-- ---------------------------------------------------------------- reports must point at something real
drop policy if exists reports_create on public.reports;
create policy reports_create on public.reports for insert with check (
  reporter_id = auth.uid() and status = 'open' and reviewed_by is null and not public.is_banned(auth.uid())
  and (
    (target_type = 'listing' and exists (select 1 from public.listings l where l.id = target_id and l.seller_id <> auth.uid()))
    or (target_type = 'user' and target_id <> auth.uid() and exists (select 1 from public.profiles p where p.id = target_id))
  ));

-- ---------------------------------------------------------------- banned users cannot publish, write or contact
drop policy if exists listings_insert on public.listings;
create policy listings_insert on public.listings for insert
  with check (seller_id = auth.uid() and status = 'available' and not flagged
              and sold_to is null and sold_at is null and public.phone_verified() and not public.is_banned(auth.uid()));

drop policy if exists messages_send on public.messages;
create policy messages_send on public.messages for insert with check (
  sender_id = auth.uid() and kind = 'text' and not public.is_banned(auth.uid())
  and exists (select 1 from public.conversations c
              join public.listings l on l.id = c.listing_id
              where c.id = conversation_id and auth.uid() in (c.buyer_id, c.seller_id)
                and l.status in ('available','reserved')
                and not public.blocked_between(c.buyer_id, c.seller_id)));

create or replace function public.start_conversation(p_listing uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); l public.listings; cid uuid;
begin
  if me is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if public.is_banned(me) then raise exception 'banned' using errcode = '42501'; end if;
  select * into l from public.listings where id = p_listing;
  if not found or l.status not in ('available','reserved') then raise exception 'listing_unavailable'; end if;
  if l.seller_id = me then raise exception 'own_listing'; end if;
  if public.blocked_between(me, l.seller_id) then raise exception 'blocked'; end if;
  insert into public.conversations (listing_id, buyer_id, seller_id) values (l.id, me, l.seller_id)
    on conflict (listing_id, buyer_id) do update set last_message_at = public.conversations.last_message_at
    returning id into cid;
  return cid;
end $$;

-- ---------------------------------------------------------------- moderation actions (admin only, checked server-side)
-- p_action: dismiss | remove (listing) | flag (listing) | ban (the user who owns the target)
create or replace function public.moderate_report(p_report uuid, p_action text) returns void
language plpgsql security definer set search_path = public as $$
declare r public.reports; owner uuid;
begin
  if not public.is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  select * into r from public.reports where id = p_report for update;
  if not found then raise exception 'report_not_found'; end if;
  if r.status <> 'open' then raise exception 'already_handled'; end if;
  if r.target_type = 'listing' then select seller_id into owner from public.listings where id = r.target_id;
  else owner := r.target_id; end if;

  if p_action = 'dismiss' then
    update public.reports set status = 'dismissed', reviewed_by = auth.uid() where id = r.id;
  elsif p_action = 'remove' then
    if r.target_type <> 'listing' then raise exception 'not_a_listing'; end if;
    update public.listings set status = 'removed' where id = r.target_id;
    update public.reports set status = 'removed', reviewed_by = auth.uid() where id = r.id;
  elsif p_action = 'flag' then
    if r.target_type <> 'listing' then raise exception 'not_a_listing'; end if;
    update public.listings set flagged = true where id = r.target_id;
    update public.reports set status = 'flagged', reviewed_by = auth.uid() where id = r.id;
  elsif p_action = 'ban' then
    if owner is null then raise exception 'target_not_found'; end if;
    if exists (select 1 from public.admin_users where user_id = owner) then raise exception 'cannot_ban_admin'; end if;
    update public.profiles set banned_at = now() where id = owner;
    update public.listings set status = 'removed' where seller_id = owner and status in ('available','reserved','paused');
    update public.reports set status = 'user_blocked', reviewed_by = auth.uid() where id = r.id;
  else
    raise exception 'invalid_action';
  end if;
end $$;

create or replace function public.admin_report_queue()
returns table (report_id uuid, created_at timestamptz, reason report_reason, details text, target_type text, target_id uuid,
               target_label text, owner_id uuid, owner_name text, reporter_name text, open_on_target integer, listing_status listing_status)
language sql stable security definer set search_path = public as $$
  select r.id, r.created_at, r.reason, r.details, r.target_type, r.target_id,
         case when r.target_type = 'listing' then l.title else up.display_name end,
         coalesce(l.seller_id, up.id), coalesce(lp.display_name, up.display_name), rp.display_name,
         (select count(*)::integer from public.reports r2 where r2.status = 'open' and r2.target_type = r.target_type and r2.target_id = r.target_id),
         l.status
  from public.reports r
  left join public.listings l on r.target_type = 'listing' and l.id = r.target_id
  left join public.profiles lp on lp.id = l.seller_id
  left join public.profiles up on r.target_type = 'user' and up.id = r.target_id
  left join public.profiles rp on rp.id = r.reporter_id
  where r.status = 'open' and public.is_admin()
  order by r.created_at asc limit 200;
$$;

-- ---------------------------------------------------------------- blocked users (names are hidden by RLS once blocked, so use a function)
create or replace function public.my_blocked_users() returns table (user_id uuid, display_name text, blocked_at timestamptz)
language sql stable security definer set search_path = public as $$
  select b.blocked_id, p.display_name, b.created_at
  from public.blocks b join public.profiles p on p.id = b.blocked_id
  where b.blocker_id = auth.uid() order by b.created_at desc;
$$;

do $$
declare f text;
begin
  foreach f in array array['moderate_report(uuid,text)','admin_report_queue()','my_blocked_users()'] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated, service_role', f);
  end loop;
end $$;
