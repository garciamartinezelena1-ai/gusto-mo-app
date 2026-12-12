-- pgTAP: RLS and server-function behaviour. Run with `supabase test db`.
begin;
select plan(43);

-- helpers (rolled back with the transaction)
create function public.t_raises(q text, state text) returns boolean language plpgsql as $$
begin execute q; return false;
exception when others then return sqlstate = state or (state is null); end $$;
create function public.t_msg(q text) returns text language plpgsql as $$
begin execute q; return 'ok';
exception when others then return sqlerrm; end $$;
create function public.t_as(u uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', u::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
end $$;
grant execute on function public.t_raises(text, text), public.t_msg(text), public.t_as(uuid) to public;

-- fixtures (as superuser)
insert into auth.users (id) values
  ('a0000000-0000-0000-0000-00000000000a'),   -- seller
  ('b0000000-0000-0000-0000-00000000000b'),   -- buyer
  ('c0000000-0000-0000-0000-00000000000c'),   -- stranger
  ('d0000000-0000-0000-0000-00000000000d');   -- admin
insert into public.admin_users values ('d0000000-0000-0000-0000-00000000000d');
insert into public.listings (id, seller_id, title, price_centavos, category_id, subcategory_id, town_id, condition) values
  ('11111111-1111-1111-1111-111111111111', 'a0000000-0000-0000-0000-00000000000a', 'Android phone', 650000,
   'gadgets', 'mobiles', (select id from public.places where level='municipality' and name='El Nido'), 'used');
insert into public.conversations (id, listing_id, buyer_id, seller_id) values
  ('22222222-2222-2222-2222-222222222222', '11111111-1111-1111-1111-111111111111',
   'b0000000-0000-0000-0000-00000000000b', 'a0000000-0000-0000-0000-00000000000a');
insert into public.messages (conversation_id, sender_id, kind, body) values
  ('22222222-2222-2222-2222-222222222222', 'b0000000-0000-0000-0000-00000000000b', 'text', 'Available pa po?');
insert into public.payments (id, user_id, type, product, amount_centavos, provider, is_test) values
  ('33333333-3333-3333-3333-333333333333', 'a0000000-0000-0000-0000-00000000000a', 'plus', 'plus', 14900, 'test', true);
insert into public.subscriptions (user_id, plan, status, price_centavos, current_period_start, current_period_end, provider, is_test)
  values ('a0000000-0000-0000-0000-00000000000a', 'plus', 'active', 14900, now(), now() + interval '1 month', 'test', true);

select ok((select count(*) from public.places where level='barangay') > 400, 'seed: Palawan barangays loaded');

-- ===== stranger C cannot read A/B private data
set local role authenticated; select public.t_as('c0000000-0000-0000-0000-00000000000c');
select is((select count(*) from public.messages)::int, 0, 'C cannot read A-B messages');
select is((select count(*) from public.conversations)::int, 0, 'C cannot read A-B conversation');
select is((select count(*) from public.payments)::int, 0, 'C cannot read A payments');
select is((select count(*) from public.subscriptions)::int, 0, 'C cannot read A subscriptions');
select is((select count(*) from public.promotion_credits)::int, 0, 'C cannot read credits');
select ok(public.t_raises($$select * from public.admin_users$$, '42501'), 'C cannot read admin list (no privilege at all)');
select ok(public.t_raises($$insert into public.messages (conversation_id, sender_id, kind, body) values ('22222222-2222-2222-2222-222222222222','c0000000-0000-0000-0000-00000000000c','text','hi')$$, '42501'),
  'C cannot post into A-B conversation');
select ok(public.t_raises($$insert into public.messages (conversation_id, sender_id, kind, body) values ('22222222-2222-2222-2222-222222222222','b0000000-0000-0000-0000-00000000000b','text','spoof')$$, '42501'),
  'C cannot spoof B as sender');
select ok(public.t_raises($$update public.listings set title = 'hacked' where id = '11111111-1111-1111-1111-111111111111'$$, null) or
  (select title from public.listings where id = '11111111-1111-1111-1111-111111111111') = 'Android phone', 'C cannot edit A listing');

-- ===== clients can never write money / entitlements / admin
select ok(public.t_raises($$insert into public.payments (user_id, type, product, amount_centavos, provider, status) values ('c0000000-0000-0000-0000-00000000000c','plus','plus',0,'x','paid')$$, '42501'), 'client cannot insert payments');
select ok(public.t_raises($$insert into public.subscriptions (user_id, plan, status, price_centavos, current_period_start, current_period_end, provider) values ('c0000000-0000-0000-0000-00000000000c','business','active',0,now(),now()+interval '1 year','x')$$, '42501'), 'client cannot grant itself a subscription');
select ok(public.t_raises($$insert into public.promotion_credits (user_id, delta, reason) values ('c0000000-0000-0000-0000-00000000000c', 99, 'x')$$, '42501'), 'client cannot mint Boost credits');
select ok(public.t_raises($$insert into public.promotions (listing_id, user_id, boost_product_id, starts_at, ends_at, source) values ('11111111-1111-1111-1111-111111111111','c0000000-0000-0000-0000-00000000000c','boost_7d',now(),now()+interval '7 days','paid')$$, '42501'), 'client cannot insert promotions');
select ok(public.t_raises($$insert into public.admin_users values ('c0000000-0000-0000-0000-00000000000c')$$, '42501'), 'client cannot make itself admin');
select ok(public.t_raises($$update public.plans set price_centavos = 0 where code = 'plus'$$, null) or (select price_centavos from public.plans where code='plus') = 14900, 'non-admin cannot change plan prices');
select ok(public.t_raises($$update public.profiles set sold_count = 50 where id = 'c0000000-0000-0000-0000-00000000000c'$$, '42501'), 'client cannot set own sold_count');
select ok(public.t_raises($$select public.fulfil_payment('33333333-3333-3333-3333-333333333333')$$, '42501'), 'client cannot call fulfil_payment');
select ok(public.t_raises($$insert into public.offers (listing_id, buyer_id, seller_id, conversation_id, made_by, original_price_centavos, offer_price_centavos) values ('11111111-1111-1111-1111-111111111111','c0000000-0000-0000-0000-00000000000c','a0000000-0000-0000-0000-00000000000a','22222222-2222-2222-2222-222222222222','buyer',650000,1000)$$, '42501'), 'client cannot insert offers directly');

-- ===== buyer B: chat + offers
reset role; set local role authenticated; select public.t_as('b0000000-0000-0000-0000-00000000000b');
select is((select count(*) from public.messages)::int, 1, 'B can read own conversation messages');
select ok(public.t_raises($$select public.create_offer('11111111-1111-1111-1111-111111111111', 650000)$$, null), 'offer must be below the price');
create temp table t_offer as select public.create_offer('11111111-1111-1111-1111-111111111111', 500000, 'last price po?') as id;
grant all on t_offer to public;
select is((select count(*) from public.offers)::int, 1, 'B created a PENDING offer through create_offer');
select ok(public.t_raises($$select public.create_offer('11111111-1111-1111-1111-111111111111', 480000)$$, '23505'), 'only one pending offer per buyer and listing');
select ok(public.t_raises($$select public.respond_to_offer((select id from t_offer), 'accept')$$, '42501'), 'buyer cannot accept own offer');

-- seller A responds
reset role; set local role authenticated; select public.t_as('a0000000-0000-0000-0000-00000000000a');
select is((select count(*) from public.offers)::int, 1, 'seller sees the offer');
create temp table t_counter as select public.respond_to_offer((select id from t_offer), 'counter', 600000) as id;
grant all on t_counter to public;
select is((select status::text from public.offers where id = (select id from t_offer)), 'COUNTERED', 'original offer is COUNTERED');
reset role; set local role authenticated; select public.t_as('b0000000-0000-0000-0000-00000000000b');
select public.respond_to_offer((select id from t_counter), 'accept');
select is((select status::text from public.offers where id = (select id from t_counter)), 'ACCEPTED', 'buyer accepts the counter');
select is((select status::text from public.listings where id = '11111111-1111-1111-1111-111111111111'), 'available', 'accepted offer does NOT mark the item sold');

-- ===== sold
select ok(public.t_raises($$select public.mark_sold('11111111-1111-1111-1111-111111111111', 'b0000000-0000-0000-0000-00000000000b')$$, '42501'), 'buyer cannot mark seller item sold');
update public.listings set title = 'hijacked' where id = '11111111-1111-1111-1111-111111111111';
select is((select title from public.listings where id = '11111111-1111-1111-1111-111111111111'), 'Android phone', 'buyer cannot edit the seller listing');
reset role; set local role authenticated; select public.t_as('a0000000-0000-0000-0000-00000000000a');
select ok(public.t_raises($$update public.listings set status = 'sold' where id = '11111111-1111-1111-1111-111111111111'$$, '42501'), 'seller cannot set sold by raw update');
select public.mark_sold('11111111-1111-1111-1111-111111111111', 'b0000000-0000-0000-0000-00000000000b');
select is((select status::text from public.listings where id = '11111111-1111-1111-1111-111111111111'), 'sold', 'mark_sold sets sold');
select is((select sold_count from public.profiles where id = 'a0000000-0000-0000-0000-00000000000a'), 1, 'first sale counted');
select is(public.credit_balance('a0000000-0000-0000-0000-00000000000a'), 1, 'first sale grants 1 free Boost credit');
reset role; set local role authenticated; select public.t_as('c0000000-0000-0000-0000-00000000000c');
select ok(public.t_raises($$select public.start_conversation('11111111-1111-1111-1111-111111111111')$$, null), 'a sold item cannot be contacted');
select is((select count(*) from public.listings where id = '11111111-1111-1111-1111-111111111111')::int, 1, 'sold item stays publicly visible');

-- ===== reviews: only the buyer the seller marked as sold_to
select ok(public.t_raises($$insert into public.reviews (author_id, subject_user_id, listing_id, stars) values ('c0000000-0000-0000-0000-00000000000c','a0000000-0000-0000-0000-00000000000a','11111111-1111-1111-1111-111111111111',1)$$, '42501'), 'stranger cannot review a seller');
reset role; set local role authenticated; select public.t_as('b0000000-0000-0000-0000-00000000000b');
select ok(not public.t_raises($$insert into public.reviews (author_id, subject_user_id, listing_id, stars, body) values ('b0000000-0000-0000-0000-00000000000b','a0000000-0000-0000-0000-00000000000a','11111111-1111-1111-1111-111111111111',5,'Mabait')$$, null), 'actual buyer can review once');

-- ===== reports
select ok(public.t_raises($$insert into public.reports (reporter_id, target_type, target_id, reason) values ('b0000000-0000-0000-0000-00000000000b','user','a0000000-0000-0000-0000-00000000000a','other')$$, '23514'), '"other" report requires text');
select ok(not public.t_raises($$insert into public.reports (reporter_id, target_type, target_id, reason, details) values ('b0000000-0000-0000-0000-00000000000b','user','a0000000-0000-0000-0000-00000000000a','other','Nag-spam sa chat')$$, null), '"other" report with text is accepted');

-- ===== block / unblock
reset role; set local role authenticated; select public.t_as('a0000000-0000-0000-0000-00000000000a');
insert into public.blocks values ('a0000000-0000-0000-0000-00000000000a', 'c0000000-0000-0000-0000-00000000000c');
reset role; set local role authenticated; select public.t_as('c0000000-0000-0000-0000-00000000000c');
select is((select count(*) from public.profiles where id = 'a0000000-0000-0000-0000-00000000000a')::int, 0, 'blocked user cannot see blocker profile');
select is((select count(*) from public.blocks)::int, 0, 'blocked user cannot read the block list');

-- ===== listing limit (Free = 7 active)
reset role;
insert into public.listings (seller_id, title, price_centavos, category_id, town_id)
  select 'c0000000-0000-0000-0000-00000000000c', 'item ' || g, 1000, 'other',
         (select id from public.places where level='municipality' and name='Narra') from generate_series(1, 7) g;
select ok(public.t_raises($$insert into public.listings (seller_id, title, price_centavos, category_id, town_id) values ('c0000000-0000-0000-0000-00000000000c','eighth',1000,'other',(select id from public.places where name='Narra' and level='municipality'))$$, 'P0001'), 'Free plan: 8th active listing is refused');

select * from finish();
rollback;
