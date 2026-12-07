-- pgTAP: conversations, messages, inbox, meetups. Run with `supabase test db`.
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
  ('a1000000-0000-0000-0000-0000000000a1', '+639170000001', now()),   -- seller
  ('b1000000-0000-0000-0000-0000000000b1', '+639170000002', now()),   -- buyer
  ('c1000000-0000-0000-0000-0000000000c1', '+639170000003', now());   -- stranger
update public.profiles set display_name = 'Seller' where id = 'a1000000-0000-0000-0000-0000000000a1';
update public.profiles set display_name = 'Buyer'  where id = 'b1000000-0000-0000-0000-0000000000b1';
insert into public.listings (id, seller_id, title, price_centavos, category_id, town_id) values
  ('d1000000-0000-0000-0000-0000000000d1', 'a1000000-0000-0000-0000-0000000000a1', 'Scooter', 4800000, 'vehicles',
   (select id from public.places where level='municipality' and name='El Nido'));

-- ===== buyer starts a conversation
set local role authenticated; select public.t_as('b1000000-0000-0000-0000-0000000000b1');
create temp table t_conv as select public.start_conversation('d1000000-0000-0000-0000-0000000000d1') as id;
grant all on t_conv to public;
select is((select public.start_conversation('d1000000-0000-0000-0000-0000000000d1')), (select id from t_conv), 'starting twice returns the same conversation');
insert into public.messages (conversation_id, sender_id, kind, body) values ((select id from t_conv), 'b1000000-0000-0000-0000-0000000000b1', 'text', 'Available pa po?');
select is((select unread from public.my_inbox()), 0, 'sender has no unread for their own message');

-- ===== seller sees it unread, reads it
reset role; set local role authenticated; select public.t_as('a1000000-0000-0000-0000-0000000000a1');
select ok(public.t_raises($$select public.start_conversation('d1000000-0000-0000-0000-0000000000d1')$$, null), 'seller cannot chat with themselves');
select is((select unread from public.my_inbox()), 1, 'seller sees 1 unread');
select is((select last_body from public.my_inbox()), 'Available pa po?', 'inbox shows the last message');
select is((select other_name from public.my_inbox()), 'Buyer', 'inbox shows the other person');
select public.mark_read((select id from t_conv));
select is((select unread from public.my_inbox()), 0, 'mark_read clears the unread count');

-- ===== meetups
reset role; set local role authenticated; select public.t_as('b1000000-0000-0000-0000-0000000000b1');
select ok(public.t_raises($$select public.propose_meetup((select id from t_conv), 'Town plaza', now() - interval '1 hour')$$, null), 'a meetup in the past is refused');
create temp table t_meet as select public.propose_meetup((select id from t_conv), 'Town plaza', now() + interval '1 day') as id;
grant all on t_meet to public;
select ok(public.t_raises($$select public.respond_meetup((select id from t_meet), 'accept')$$, null), 'the proposer cannot accept their own meetup');
reset role; set local role authenticated; select public.t_as('a1000000-0000-0000-0000-0000000000a1');
select public.respond_meetup((select id from t_meet), 'accept');
select is((select status from public.meetups where id = (select id from t_meet)), 'accepted', 'the other person accepts the meetup');

-- ===== stranger sees nothing
reset role; set local role authenticated; select public.t_as('c1000000-0000-0000-0000-0000000000c1');
select is((select count(*) from public.my_inbox())::int, 0, 'stranger inbox is empty');
select is((select count(*) from public.meetups)::int, 0, 'stranger cannot read meetups');

-- ===== after the item is sold nobody can write or contact
reset role; set local role authenticated; select public.t_as('a1000000-0000-0000-0000-0000000000a1');
select public.mark_sold('d1000000-0000-0000-0000-0000000000d1', 'b1000000-0000-0000-0000-0000000000b1');
reset role; set local role authenticated; select public.t_as('b1000000-0000-0000-0000-0000000000b1');
select ok(public.t_raises($$insert into public.messages (conversation_id, sender_id, kind, body) values ((select id from t_conv), 'b1000000-0000-0000-0000-0000000000b1', 'text', 'hello?')$$, '42501'), 'cannot message once the item is sold');
reset role; set local role authenticated; select public.t_as('c1000000-0000-0000-0000-0000000000c1');
select ok(public.t_raises($$select public.start_conversation('d1000000-0000-0000-0000-0000000000d1')$$, null), 'cannot contact a sold item');
select is((select count(*) from public.notifications)::int, 0, 'stranger has no notifications');

select * from finish();
rollback;
