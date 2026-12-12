-- pgTAP: offers expire by themselves and the person who made the offer is told.
begin;
select plan(9);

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
  ('a6000000-0000-0000-0000-0000000000a6', '+639170000061', now()),   -- seller
  ('b6000000-0000-0000-0000-0000000000b6', '+639170000062', now()),   -- buyer
  ('b7000000-0000-0000-0000-0000000000b7', '+639170000063', now());   -- second buyer
insert into public.listings (id, seller_id, title, price_centavos, category_id, town_id) values
  ('d6000000-0000-0000-0000-0000000000d6', 'a6000000-0000-0000-0000-0000000000a6', 'Kayak', 1000000, 'sports',
   (select id from public.places where level='municipality' and name='El Nido'));

set local role authenticated; select public.t_as('b6000000-0000-0000-0000-0000000000b6');
create temp table t_o1 as select public.create_offer('d6000000-0000-0000-0000-0000000000d6', 800000) as id;
reset role; set local role authenticated; select public.t_as('b7000000-0000-0000-0000-0000000000b7');
create temp table t_o2 as select public.create_offer('d6000000-0000-0000-0000-0000000000d6', 700000) as id;
grant all on t_o1, t_o2 to public;

-- ===== nothing is due yet
reset role;
select is((select public.expire_offers()), 0, 'nothing expires before 48 hours');
select is((select count(*)::int from public.offers where status = 'PENDING'), 2, 'both offers are still pending');

-- ===== 49 hours later the first offer is overdue
update public.offers set expires_at = now() - interval '1 hour' where id = (select id from t_o1);
select is((select public.expire_offers()), 1, 'only the overdue offer expires');
select is((select status::text from public.offers where id = (select id from t_o1)), 'EXPIRED', 'the overdue offer is marked expired');
select is((select status::text from public.offers where id = (select id from t_o2)), 'PENDING', 'a live offer is untouched');
select is((select public.expire_offers()), 0, 'running it again changes nothing');

-- ===== the maker (buyer) is told once; the seller who stayed silent is not
select is((select count(*)::int from public.notifications where type = 'offer_expired' and user_id = 'b6000000-0000-0000-0000-0000000000b6'), 1, 'the buyer is told their offer expired');
select is((select count(*)::int from public.notifications where type = 'offer_expired' and user_id = 'a6000000-0000-0000-0000-0000000000a6'), 0, 'the seller gets no notice');

-- ===== players cannot run the job
set local role authenticated; select public.t_as('b6000000-0000-0000-0000-0000000000b6');
select ok(public.t_raises($$select public.expire_offers()$$, '42501'), 'clients cannot run the expiry job');

select * from finish();
rollback;
