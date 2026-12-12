-- pgTAP: attacks. Each test tries something a hostile client could try through the API.
begin;
select plan(19);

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
  ('a7000000-0000-0000-0000-0000000000a7', '+639170000071', now()),   -- seller
  ('b7000000-0000-0000-0000-0000000000b7', '+639170000072', now()),   -- buyer who blocks the seller
  ('c7000000-0000-0000-0000-0000000000c7', '+639170000073', now());   -- stranger / attacker
insert into public.listings (id, seller_id, title, price_centavos, category_id, town_id, status) values
  ('d7000000-0000-0000-0000-0000000000d7', 'a7000000-0000-0000-0000-0000000000a7', 'Board', 500000, 'sports', (select id from public.places where level='municipality' and name='El Nido'), 'available'),
  ('d8000000-0000-0000-0000-0000000000d8', 'a7000000-0000-0000-0000-0000000000a7', 'Sold board', 500000, 'sports', (select id from public.places where level='municipality' and name='El Nido'), 'sold');
insert into public.blocks values ('b7000000-0000-0000-0000-0000000000b7', 'a7000000-0000-0000-0000-0000000000a7');
insert into public.notifications (user_id, type, title) values ('a7000000-0000-0000-0000-0000000000a7', 'new_message', 'new_message');

-- ===== privacy of who blocked whom
set local role anon;
select is(public.blocked_between('b7000000-0000-0000-0000-0000000000b7', 'a7000000-0000-0000-0000-0000000000a7'), false, 'anonymous visitors cannot probe block relationships');
reset role; set local role authenticated; select public.t_as('c7000000-0000-0000-0000-0000000000c7');
select is(public.blocked_between('b7000000-0000-0000-0000-0000000000b7', 'a7000000-0000-0000-0000-0000000000a7'), false, 'a stranger cannot probe block relationships');
reset role; set local role authenticated; select public.t_as('b7000000-0000-0000-0000-0000000000b7');
select is(public.blocked_between('b7000000-0000-0000-0000-0000000000b7', 'a7000000-0000-0000-0000-0000000000a7'), true, 'the blocker still sees their own block');
select is((select count(*)::int from public.listings where id = 'd7000000-0000-0000-0000-0000000000d7'), 0, 'blocking still hides the seller''s listings');

-- ===== anonymous visitors can read the public catalogue but write nothing
reset role; select set_config('request.jwt.claim.sub', '', true), set_config('request.jwt.claims', '', true); set local role anon;
select is((select count(*)::int from public.listings where status = 'available'), 1, 'anonymous visitors see available listings');
select ok(public.t_raises($$insert into public.listings (seller_id, title, price_centavos, category_id, town_id) values ('a7000000-0000-0000-0000-0000000000a7','Fake',1,'other',1)$$, '42501'), 'anonymous visitors cannot publish');
select ok(public.t_raises($$update public.listings set price_centavos = 1$$, '42501'), 'anonymous visitors cannot change prices');
select ok(public.t_raises($$delete from public.profiles$$, '42501'), 'anonymous visitors cannot delete profiles');
select ok(public.t_raises($$select * from public.admin_users$$, '42501'), 'anonymous visitors cannot read the admin list');

-- ===== a signed-in attacker
reset role; set local role authenticated; select public.t_as('c7000000-0000-0000-0000-0000000000c7');
select ok(public.t_raises($$insert into public.admin_users values ('c7000000-0000-0000-0000-0000000000c7')$$, '42501'), 'cannot make yourself an admin');
select ok(public.t_raises($$select * from public.admin_users$$, '42501'), 'cannot read the admin list');
select ok(public.t_raises($$truncate public.listings$$, '42501'), 'cannot truncate tables (TRUNCATE ignores row security)');
select ok(public.t_raises($$insert into public.notifications (user_id, type, title) values ('c7000000-0000-0000-0000-0000000000c7','new_offer','x')$$, '42501'), 'cannot forge notifications');
select is((select count(*)::int from public.notifications), 0, 'cannot read other people''s notifications');
select ok(public.t_raises($$update public.profiles set sold_count = 99 where id = 'c7000000-0000-0000-0000-0000000000c7'$$, '42501'), 'cannot raise your own seller level');

-- ===== photos only inside the listing's folder, only on editable listings
reset role; set local role authenticated; select public.t_as('a7000000-0000-0000-0000-0000000000a7');
select ok(public.t_raises($$insert into public.listing_photos (listing_id, path, position) values ('d7000000-0000-0000-0000-0000000000d7','c7000000-0000-0000-0000-0000000000c7/other/0.jpg',0)$$, '42501'), 'cannot attach someone else''s photo to your listing');
select ok(public.t_raises($$insert into public.listing_photos (listing_id, path, position) values ('d8000000-0000-0000-0000-0000000000d8','a7000000-0000-0000-0000-0000000000a7/d8000000-0000-0000-0000-0000000000d8/0.jpg',0)$$, '42501'), 'cannot add photos to a sold listing');
select ok(not public.t_raises($$insert into public.listing_photos (listing_id, path, position) values ('d7000000-0000-0000-0000-0000000000d7','a7000000-0000-0000-0000-0000000000a7/d7000000-0000-0000-0000-0000000000d7/0.jpg',0)$$, null), 'a photo in the right folder is accepted');

-- ===== a phone changes hands: the new user receives its pushes, the old one no longer does
select public.claim_push_token('device-token-0000001', 'android');
reset role; set local role authenticated; select public.t_as('c7000000-0000-0000-0000-0000000000c7');
select public.claim_push_token('device-token-0000001', 'android');
select is((select user_id::text from public.push_tokens where token = 'device-token-0000001'), 'c7000000-0000-0000-0000-0000000000c7', 'the device now belongs to whoever signed in last');

select * from finish();
rollback;
