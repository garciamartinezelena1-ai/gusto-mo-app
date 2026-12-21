-- Gusto Mo · 0026 QA fixes
-- 1) Banned words also apply to profile names/bios and shop names/descriptions (not only listings).
create or replace function public.check_profile_terms() returns trigger language plpgsql as $$
begin
  if current_user in ('authenticated','anon') and public.has_banned_term(coalesce(new.display_name, '') || ' ' || coalesce(new.about, '')) then
    raise exception 'prohibited_item' using errcode = 'P0001';
  end if;
  return new;
end $$;
alter function public.check_profile_terms() set search_path = public;
drop trigger if exists profiles_terms on public.profiles;
create trigger profiles_terms before insert or update of display_name, about on public.profiles
  for each row execute function public.check_profile_terms();

create or replace function public.check_shop_terms() returns trigger language plpgsql as $$
begin
  if current_user in ('authenticated','anon') and public.has_banned_term(coalesce(new.name, '') || ' ' || coalesce(new.description, '')) then
    raise exception 'prohibited_item' using errcode = 'P0001';
  end if;
  return new;
end $$;
alter function public.check_shop_terms() set search_path = public;
drop trigger if exists shops_terms on public.shops;
create trigger shops_terms before insert or update of name, description on public.shops
  for each row execute function public.check_shop_terms();

-- 2) Marking an item sold WITHOUT naming a buyer no longer counts as a sale: it used to inflate sold_count (seller level)
--    and hand out the free first-sale Boost credit with nobody on the other side.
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
  if p_buyer is not null then
    update public.profiles set sold_count = sold_count + 1 where id = me returning sold_count into n;
    if n = 1 then   -- first sale: celebration + 1 free Boost credit
      insert into public.promotion_credits (user_id, delta, reason) values (me, 1, 'first_sale');
    end if;
    perform public._notify(p_buyer, 'product_sold', 'product_sold', l.title, '/listing/' || l.id, 0::smallint);
  end if;
end $$;
