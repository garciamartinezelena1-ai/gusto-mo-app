-- pgTAP: managing your own listings.
begin;
select plan(15);

create function public.t_raises(q text, state text) returns boolean language plpgsql as $$
begin execute q; return false;
exception when others then return sqlstate = state or (state is null); end $$;
create function public.t_as(u uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', u::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
end $$;
grant execute on function public.t_raises(text, text), public.t_as(uuid) to public;

insert into auth.users (id, phone, phone_confirmed_at) values
  ('a3000000-0000-0000-0000-0000000000a3', '+639170000021', now()),   -- seller
  ('b3000000-0000-0000-0000-0000000000b3', '+639170000022', now());   -- buyer / other
insert into public.listings (id, seller_id, title, price_centavos, category_id, town_id) values
  ('f3000000-0000-0000-0000-0000000000f1', 'a3000000-0000-0000-0000-0000000000a3', 'Surfboard', 100000, 'sports', (select id from public.places where level='municipality' and name='El Nido')),
  ('f3000000-0000-0000-0000-0000000000f2', 'a3000000-0000-0000-0000-0000000000a3', 'Snorkel', 50000, 'sports', (select id from public.places where level='municipality' and name='El Nido')),
  ('f3000000-0000-0000-0000-0000000000f3', 'a3000000-0000-0000-0000-0000000000a3', 'Bike', 300000, 'vehicles', (select id from public.places where level='municipality' and name='El Nido'));
update public.listings set status = 'sold', sold_at = now() where id = 'f3000000-0000-0000-0000-0000000000f2';

-- ===== owner pauses and resumes
set local role authenticated; select public.t_as('a3000000-0000-0000-0000-0000000000a3');
update public.listings set status = 'paused' where id = 'f3000000-0000-0000-0000-0000000000f1';
select is((select status::text from public.listings where id = 'f3000000-0000-0000-0000-0000000000f1'), 'paused', 'owner can pause');
update public.listings set status = 'available' where id = 'f3000000-0000-0000-0000-0000000000f1';
select is((select status::text from public.listings where id = 'f3000000-0000-0000-0000-0000000000f1'), 'available', 'owner can resume');

-- ===== price history is computed by the database
update public.listings set price_centavos = 80000 where id = 'f3000000-0000-0000-0000-0000000000f1';
select is((select previous_price_centavos from public.listings where id = 'f3000000-0000-0000-0000-0000000000f1'), 100000, 'lowering the price records the old price');
update public.listings set previous_price_centavos = 999999 where id = 'f3000000-0000-0000-0000-0000000000f1';
select is((select previous_price_centavos from public.listings where id = 'f3000000-0000-0000-0000-0000000000f1'), 100000, 'a client cannot invent a "was" price');
update public.listings set price_centavos = 120000 where id = 'f3000000-0000-0000-0000-0000000000f1';
select is((select previous_price_centavos from public.listings where id = 'f3000000-0000-0000-0000-0000000000f1'), null, 'raising the price clears it');

-- ===== other people cannot touch it
reset role; set local role authenticated; select public.t_as('b3000000-0000-0000-0000-0000000000b3');
update public.listings set title = 'hijacked' where id = 'f3000000-0000-0000-0000-0000000000f1';
select is((select title from public.listings where id = 'f3000000-0000-0000-0000-0000000000f1'), 'Surfboard', 'another user cannot edit it');
select ok(public.t_raises($$select public.remove_my_listing('f3000000-0000-0000-0000-0000000000f1')$$, '42501'), 'another user cannot remove it');

-- ===== sold listings are closed and cannot be deleted away
reset role; set local role authenticated; select public.t_as('a3000000-0000-0000-0000-0000000000a3');
select ok(public.t_raises($$update public.listings set title = 'Snorkel (new)' where id = 'f3000000-0000-0000-0000-0000000000f2'$$, '42501'), 'a sold listing cannot be edited');
select ok(public.t_raises($$select public.remove_my_listing('f3000000-0000-0000-0000-0000000000f2')$$, null), 'a sold listing cannot be removed');
delete from public.listings where id = 'f3000000-0000-0000-0000-0000000000f2';
select is((select count(*) from public.listings where id = 'f3000000-0000-0000-0000-0000000000f2')::int, 1, 'direct DELETE no longer works');

-- ===== removing cancels pending offers and hides the listing
reset role; set local role authenticated; select public.t_as('b3000000-0000-0000-0000-0000000000b3');
select public.create_offer('f3000000-0000-0000-0000-0000000000f3', 250000);
reset role; set local role authenticated; select public.t_as('a3000000-0000-0000-0000-0000000000a3');
select public.remove_my_listing('f3000000-0000-0000-0000-0000000000f3');
select is((select status::text from public.listings where id = 'f3000000-0000-0000-0000-0000000000f3'), 'removed', 'remove_my_listing soft-deletes');
select is((select status::text from public.offers where listing_id = 'f3000000-0000-0000-0000-0000000000f3'), 'CANCELLED', 'pending offers are cancelled');
reset role; set local role authenticated; select public.t_as('b3000000-0000-0000-0000-0000000000b3');
select is((select count(*) from public.listings where id = 'f3000000-0000-0000-0000-0000000000f3')::int, 0, 'a removed listing is hidden from everyone else');

-- ===== resuming past the plan limit is refused
reset role;
insert into public.listings (seller_id, title, price_centavos, category_id, town_id)
  select 'a3000000-0000-0000-0000-0000000000a3', 'extra ' || g, 1000, 'other', (select id from public.places where level='municipality' and name='Narra') from generate_series(1, 6) g;
update public.listings set status = 'paused' where id = 'f3000000-0000-0000-0000-0000000000f1';
insert into public.listings (seller_id, title, price_centavos, category_id, town_id) values ('a3000000-0000-0000-0000-0000000000a3', 'seventh', 1000, 'other', (select id from public.places where level='municipality' and name='Narra'));
set local role authenticated; select public.t_as('a3000000-0000-0000-0000-0000000000a3');
select ok(public.t_raises($$update public.listings set status = 'available' where id = 'f3000000-0000-0000-0000-0000000000f1'$$, 'P0001'), 'resuming over the Free plan limit is refused');
select is((select active_listings from public.my_entitlements()), 7, 'entitlements report 7 active listings');

select * from finish();
rollback;
