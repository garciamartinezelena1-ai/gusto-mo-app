-- Gusto Mo · 0010 managing your own listings.
--  * The "was PHP x" price is computed by the database when the price changes; clients can no longer write it.
--  * Sold and removed listings are closed: they cannot be edited (the sale record and reviews must stay true).
--  * Listings are removed with remove_my_listing() (soft delete). Direct DELETE is gone because it would cascade
--    and erase the buyer's review of a sold item, the chats and the offers.

create or replace function public.listing_price_and_closed_guard() returns trigger language plpgsql as $$
begin
  if tg_op = 'INSERT' then
    new.previous_price_centavos := null;
    return new;
  end if;
  if old.status in ('sold','removed') and current_user in ('authenticated','anon') then
    raise exception 'listing_closed' using errcode = '42501';
  end if;
  if new.price_centavos < old.price_centavos then new.previous_price_centavos := old.price_centavos;
  elsif new.price_centavos > old.price_centavos then new.previous_price_centavos := null;
  else new.previous_price_centavos := old.previous_price_centavos; end if;
  return new;
end $$;
drop trigger if exists listings_price_guard on public.listings;
create trigger listings_price_guard before insert or update on public.listings
  for each row execute function public.listing_price_and_closed_guard();

drop policy if exists listings_delete on public.listings;

create or replace function public.remove_my_listing(p_listing uuid) returns void
language plpgsql security definer set search_path = public as $$
declare l public.listings;
begin
  select * into l from public.listings where id = p_listing for update;
  if not found or l.seller_id <> auth.uid() then raise exception 'not_owner' using errcode = '42501'; end if;
  if l.status not in ('available','reserved','paused') then raise exception 'cannot_remove'; end if;
  update public.listings set status = 'removed' where id = l.id;
  update public.offers set status = 'CANCELLED' where listing_id = l.id and status = 'PENDING';
end $$;
revoke execute on function public.remove_my_listing(uuid) from public, anon;
grant  execute on function public.remove_my_listing(uuid) to authenticated, service_role;
