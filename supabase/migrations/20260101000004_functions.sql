-- Gusto Mo · 0004 server functions. These are the ONLY write path for chat start, offers, meetups, sold,
-- shops, Boost-with-credit and entitlements read-back. All are SECURITY DEFINER with a pinned search_path and
-- derive the caller from auth.uid() (never from a parameter).

create or replace function public._notify(p_user uuid, p_type notif_type, p_title text, p_body text, p_link text, p_prio smallint default 0)
returns void language sql security definer set search_path = public as $$
  insert into public.notifications (user_id, type, title, body, link, priority) values (p_user, p_type, p_title, p_body, p_link, p_prio);
$$;
revoke execute on function public._notify(uuid, notif_type, text, text, text, smallint) from public, anon, authenticated;

-- ---------------------------------------------------------------- start_conversation
create or replace function public.start_conversation(p_listing uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); l public.listings; cid uuid;
begin
  if me is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  select * into l from public.listings where id = p_listing;
  if not found or l.status not in ('available','reserved') then raise exception 'listing_unavailable'; end if;
  if l.seller_id = me then raise exception 'own_listing'; end if;
  if public.blocked_between(me, l.seller_id) then raise exception 'blocked'; end if;
  insert into public.conversations (listing_id, buyer_id, seller_id) values (l.id, me, l.seller_id)
    on conflict (listing_id, buyer_id) do update set last_message_at = public.conversations.last_message_at
    returning id into cid;
  return cid;
end $$;

-- Keep conversation ordering fresh + notify on new text message.
create or replace function public.after_message() returns trigger language plpgsql security definer set search_path = public as $$
declare c public.conversations; other uuid;
begin
  select * into c from public.conversations where id = new.conversation_id;
  update public.conversations set last_message_at = new.created_at where id = c.id;
  if new.kind = 'text' and new.sender_id is not null then
    other := case when new.sender_id = c.buyer_id then c.seller_id else c.buyer_id end;
    perform public._notify(other, 'new_message', 'new_message', left(new.body, 80), '/chat/' || c.id, 0::smallint);
  end if;
  return new;
end $$;
create trigger messages_after after insert on public.messages for each row execute function public.after_message();

create or replace function public.mark_read(p_conversation uuid) returns void
language sql security definer set search_path = public as $$
  update public.messages m set read_at = now()
  where m.conversation_id = p_conversation and m.read_at is null and m.sender_id is distinct from auth.uid()
    and exists (select 1 from public.conversations c where c.id = p_conversation and auth.uid() in (c.buyer_id, c.seller_id));
$$;

-- ---------------------------------------------------------------- offers
create or replace function public.create_offer(p_listing uuid, p_amount_centavos integer, p_message text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); l public.listings; cid uuid; oid uuid;
begin
  if me is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  select * into l from public.listings where id = p_listing for share;
  if not found or l.status <> 'available' then raise exception 'listing_unavailable'; end if;
  if l.seller_id = me then raise exception 'own_listing'; end if;
  if public.blocked_between(me, l.seller_id) then raise exception 'blocked'; end if;
  if p_amount_centavos is null or p_amount_centavos <= 0 or p_amount_centavos >= l.price_centavos then
    raise exception 'invalid_amount'; end if;
  cid := public.start_conversation(p_listing);
  update public.offers set status = 'EXPIRED' where listing_id = l.id and buyer_id = me and status = 'PENDING' and expires_at <= now();
  insert into public.offers (listing_id, buyer_id, seller_id, conversation_id, made_by, original_price_centavos, offer_price_centavos, message)
    values (l.id, me, l.seller_id, cid, 'buyer', l.price_centavos, p_amount_centavos, p_message) returning id into oid;
  insert into public.messages (conversation_id, sender_id, kind, ref_id) values (cid, me, 'offer', oid);
  perform public._notify(l.seller_id, 'new_offer', 'new_offer', l.title, '/chat/' || cid, 1::smallint);
  return oid;
end $$;

-- action: accept | decline | counter | cancel. Accepting NEVER marks the listing sold.
create or replace function public.respond_to_offer(p_offer uuid, p_action text, p_amount_centavos integer default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); o public.offers; l public.listings; recipient uuid; maker uuid; new_id uuid;
begin
  if me is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  select * into o from public.offers where id = p_offer for update;
  if not found then raise exception 'offer_not_found'; end if;
  if me not in (o.buyer_id, o.seller_id) then raise exception 'not_a_party' using errcode = '42501'; end if;
  select * into l from public.listings where id = o.listing_id;
  maker     := case o.made_by when 'buyer' then o.buyer_id else o.seller_id end;
  recipient := case o.made_by when 'buyer' then o.seller_id else o.buyer_id end;
  if o.status <> 'PENDING' then raise exception 'offer_not_pending'; end if;
  if o.expires_at <= now() then
    update public.offers set status = 'EXPIRED' where id = o.id; return o.id; end if;
  if public.blocked_between(o.buyer_id, o.seller_id) then raise exception 'blocked'; end if;

  if p_action = 'cancel' then
    if me <> maker then raise exception 'only_maker_can_cancel' using errcode = '42501'; end if;
    update public.offers set status = 'CANCELLED' where id = o.id; return o.id;
  end if;

  if me <> recipient then raise exception 'only_recipient_can_respond' using errcode = '42501'; end if;
  if l.status not in ('available','reserved') then raise exception 'listing_unavailable'; end if;

  if p_action = 'accept' then
    update public.offers set status = 'ACCEPTED' where id = o.id;
    perform public._notify(maker, 'offer_accepted', 'offer_accepted', l.title, '/chat/' || o.conversation_id, 1::smallint);
    return o.id;
  elsif p_action = 'decline' then
    update public.offers set status = 'DECLINED' where id = o.id;
    perform public._notify(maker, 'offer_declined', 'offer_declined', l.title, '/chat/' || o.conversation_id, 1::smallint);
    return o.id;
  elsif p_action = 'counter' then
    if p_amount_centavos is null or p_amount_centavos <= 0 or p_amount_centavos >= l.price_centavos then
      raise exception 'invalid_amount'; end if;
    update public.offers set status = 'COUNTERED' where id = o.id;
    insert into public.offers (listing_id, buyer_id, seller_id, conversation_id, parent_offer_id, made_by,
                               original_price_centavos, offer_price_centavos)
      values (o.listing_id, o.buyer_id, o.seller_id, o.conversation_id, o.id,
              case o.made_by when 'buyer' then 'seller' else 'buyer' end, l.price_centavos, p_amount_centavos)
      returning id into new_id;
    insert into public.messages (conversation_id, sender_id, kind, ref_id) values (o.conversation_id, me, 'offer', new_id);
    perform public._notify(maker, 'counter_offer', 'counter_offer', l.title, '/chat/' || o.conversation_id, 1::smallint);
    return new_id;
  end if;
  raise exception 'invalid_action';
end $$;

create or replace function public.expire_offers() returns integer
language sql security definer set search_path = public as $$
  with e as (update public.offers set status = 'EXPIRED' where status = 'PENDING' and expires_at <= now() returning 1)
  select count(*)::integer from e;
$$;
revoke execute on function public.expire_offers() from public, anon, authenticated;
grant  execute on function public.expire_offers() to service_role;   -- run by scheduled job

-- ---------------------------------------------------------------- mark sold (the ONLY way to set 'sold')
create or replace function public.mark_sold(p_listing uuid, p_buyer uuid default null) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); l public.listings; n integer;
begin
  select * into l from public.listings where id = p_listing for update;
  if not found or l.seller_id <> me then raise exception 'not_owner' using errcode = '42501'; end if;
  if l.status not in ('available','reserved') then raise exception 'not_sellable'; end if;
  if p_buyer is not null and not exists (select 1 from public.conversations c where c.listing_id = l.id and c.buyer_id = p_buyer) then
    raise exception 'buyer_not_in_chat'; end if;
  update public.listings set status = 'sold', sold_to = p_buyer, sold_at = now(),
         reserved_for = null, reserved_until = null where id = l.id;
  update public.offers set status = 'CANCELLED' where listing_id = l.id and status = 'PENDING';
  update public.profiles set sold_count = sold_count + 1 where id = me returning sold_count into n;
  if n = 1 then   -- first sale: celebration + 1 free Boost credit
    insert into public.promotion_credits (user_id, delta, reason) values (me, 1, 'first_sale');
  end if;
  if p_buyer is not null then
    perform public._notify(p_buyer, 'product_sold', 'product_sold', l.title, '/listing/' || l.id, 0::smallint);
  end if;
end $$;

-- ---------------------------------------------------------------- meetups
create or replace function public.propose_meetup(p_conversation uuid, p_place text, p_when timestamptz) returns uuid
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); c public.conversations; mid uuid; other uuid;
begin
  select * into c from public.conversations where id = p_conversation;
  if not found or me not in (c.buyer_id, c.seller_id) then raise exception 'not_a_party' using errcode = '42501'; end if;
  if public.blocked_between(c.buyer_id, c.seller_id) then raise exception 'blocked'; end if;
  if p_when <= now() then raise exception 'date_in_past'; end if;
  insert into public.meetups (conversation_id, proposed_by, place_text, scheduled_at) values (c.id, me, p_place, p_when) returning id into mid;
  insert into public.messages (conversation_id, sender_id, kind, ref_id) values (c.id, me, 'meetup', mid);
  other := case when me = c.buyer_id then c.seller_id else c.buyer_id end;
  perform public._notify(other, 'meetup', 'meetup', p_place, '/chat/' || c.id, 0::smallint);
  return mid;
end $$;

create or replace function public.respond_meetup(p_meetup uuid, p_action text) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); m public.meetups; c public.conversations;
begin
  select * into m from public.meetups where id = p_meetup for update;
  if not found then raise exception 'not_found'; end if;
  select * into c from public.conversations where id = m.conversation_id;
  if me not in (c.buyer_id, c.seller_id) then raise exception 'not_a_party' using errcode = '42501'; end if;
  if m.status <> 'proposed' then raise exception 'not_pending'; end if;
  if p_action = 'cancel' and me = m.proposed_by then update public.meetups set status = 'cancelled' where id = m.id;
  elsif p_action in ('accept','decline') and me <> m.proposed_by then
    update public.meetups set status = case p_action when 'accept' then 'accepted' else 'declined' end where id = m.id;
  else raise exception 'invalid_action'; end if;
end $$;

-- ---------------------------------------------------------------- shops (Business plan only)
create or replace function public.create_shop(p_name text, p_town integer default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); sid uuid;
begin
  if me is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if not (select has_storefront from public.plans where code = public.current_plan(me)) then
    raise exception 'plan_required' using errcode = '42501'; end if;
  insert into public.shops (owner_id, name, town_id) values (me, p_name, p_town) returning id into sid;
  update public.profiles set account_type = 'business' where id = me;
  return sid;
end $$;

-- ---------------------------------------------------------------- Boost with a credit (test-mode friendly)
create or replace function public.boost_with_credit(p_listing uuid, p_product text) returns uuid
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); l public.listings; bp public.boost_products; pid uuid;
begin
  perform pg_advisory_xact_lock(hashtext(me::text));
  select * into l from public.listings where id = p_listing;
  if not found or l.seller_id <> me then raise exception 'not_owner' using errcode = '42501'; end if;
  if l.status <> 'available' then raise exception 'listing_unavailable'; end if;
  select * into bp from public.boost_products where id = p_product and active;
  if not found then raise exception 'unknown_product'; end if;
  if public.credit_balance(me) < 1 then raise exception 'no_credits'; end if;
  if exists (select 1 from public.promotions where listing_id = l.id and ends_at > now()) then raise exception 'already_boosted'; end if;
  insert into public.promotion_credits (user_id, delta, reason) values (me, -1, 'boost_used');
  insert into public.promotions (listing_id, user_id, boost_product_id, starts_at, ends_at, source)
    values (l.id, me, bp.id, now(), now() + make_interval(hours => bp.duration_hours), 'credit') returning id into pid;
  return pid;
end $$;

-- ---------------------------------------------------------------- Island Break (vacation mode)
create or replace function public.start_island_break(p_until timestamptz) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_until <= now() then raise exception 'date_in_past'; end if;
  update public.profiles set vacation_until = p_until where id = auth.uid();
  update public.listings set status = 'paused' where seller_id = auth.uid() and status = 'available';
end $$;
create or replace function public.end_island_break() returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.profiles set vacation_until = null where id = auth.uid();
  update public.listings set status = 'available' where seller_id = auth.uid() and status = 'paused';
end $$;
-- Note: resuming re-checks the listing limit through the trigger; excess listings stay paused (error is raised).

-- ---------------------------------------------------------------- my_entitlements (client read-back, bound to auth.uid())
create or replace function public.my_entitlements() returns table (plan plan_code, listing_limit integer, active_listings integer, credits integer)
language sql stable security definer set search_path = public as $$
  select public.current_plan(auth.uid()), public.listing_limit_for(auth.uid()),
         (select count(*)::integer from public.listings where seller_id = auth.uid() and status in ('available','reserved')),
         public.credit_balance(auth.uid());
$$;

-- ---------------------------------------------------------------- privileges: only logged-in users call these
do $$
declare f text;
begin
  foreach f in array array[
    'start_conversation(uuid)','mark_read(uuid)','create_offer(uuid,integer,text)','respond_to_offer(uuid,text,integer)',
    'mark_sold(uuid,uuid)','propose_meetup(uuid,text,timestamptz)','respond_meetup(uuid,text)','create_shop(text,integer)',
    'boost_with_credit(uuid,text)','start_island_break(timestamptz)','end_island_break()','my_entitlements()'] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated, service_role', f);
  end loop;
end $$;

-- ---------------------------------------------------------------- realtime (Supabase only)
do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.messages, public.offers, public.notifications, public.meetups;
  end if;
end $$;
