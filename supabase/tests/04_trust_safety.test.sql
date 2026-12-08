-- pgTAP: reports, blocking, bans and moderation. Run with `supabase test db`.
begin;
select plan(24);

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
  ('a2000000-0000-0000-0000-0000000000a2', '+639170000011', now()),   -- seller
  ('b2000000-0000-0000-0000-0000000000b2', '+639170000012', now()),   -- buyer / reporter
  ('c2000000-0000-0000-0000-0000000000c2', '+639170000013', now()),   -- bystander
  ('d2000000-0000-0000-0000-0000000000d2', '+639170000014', now());   -- admin
insert into public.admin_users values ('d2000000-0000-0000-0000-0000000000d2');
update public.profiles set display_name = 'Seller' where id = 'a2000000-0000-0000-0000-0000000000a2';
update public.profiles set display_name = 'Reporter' where id = 'b2000000-0000-0000-0000-0000000000b2';
update public.profiles set display_name = 'Bystander' where id = 'c2000000-0000-0000-0000-0000000000c2';
insert into public.listings (id, seller_id, title, price_centavos, category_id, town_id) values
  ('e2000000-0000-0000-0000-0000000000e1', 'a2000000-0000-0000-0000-0000000000a2', 'Coral souvenir', 50000, 'other', (select id from public.places where level='municipality' and name='El Nido')),
  ('e2000000-0000-0000-0000-0000000000e2', 'a2000000-0000-0000-0000-0000000000a2', 'Snorkel set', 75000, 'sports', (select id from public.places where level='municipality' and name='El Nido'));

-- ===== reports: validation
set local role authenticated; select public.t_as('b2000000-0000-0000-0000-0000000000b2');
select ok(not public.t_raises($$insert into public.reports (reporter_id, target_type, target_id, reason) values ('b2000000-0000-0000-0000-0000000000b2','listing','e2000000-0000-0000-0000-0000000000e1','prohibited')$$, null), 'can report a listing');
select ok(public.t_raises($$insert into public.reports (reporter_id, target_type, target_id, reason) values ('b2000000-0000-0000-0000-0000000000b2','listing','e2000000-0000-0000-0000-0000000000e1','spam')$$, '23505'), 'a second open report on the same target is refused');
select ok(public.t_raises($$insert into public.reports (reporter_id, target_type, target_id, reason) values ('b2000000-0000-0000-0000-0000000000b2','user','a2000000-0000-0000-0000-0000000000a2','other')$$, '23514'), '"other" without text is refused');
select ok(not public.t_raises($$insert into public.reports (reporter_id, target_type, target_id, reason, details) values ('b2000000-0000-0000-0000-0000000000b2','user','a2000000-0000-0000-0000-0000000000a2','other','Asked me to pay GCash first and vanished')$$, null), '"other" with text reaches moderation');
select ok(public.t_raises($$insert into public.reports (reporter_id, target_type, target_id, reason) values ('b2000000-0000-0000-0000-0000000000b2','listing','99999999-9999-9999-9999-999999999999','scam')$$, '42501'), 'cannot report something that does not exist');
select ok(public.t_raises($$insert into public.reports (reporter_id, target_type, target_id, reason) values ('b2000000-0000-0000-0000-0000000000b2','user','b2000000-0000-0000-0000-0000000000b2','spam')$$, '42501'), 'cannot report yourself');
select ok(public.t_raises($$insert into public.reports (reporter_id, target_type, target_id, reason, status) values ('b2000000-0000-0000-0000-0000000000b2','listing','e2000000-0000-0000-0000-0000000000e2','scam','dismissed')$$, '42501'), 'cannot create a report that is already closed');
select is((select count(*) from public.reports)::int, 2, 'reporter sees only their own reports');

-- ===== bystander and non-admins
reset role; set local role authenticated; select public.t_as('c2000000-0000-0000-0000-0000000000c2');
select is((select count(*) from public.reports)::int, 0, 'a bystander cannot read reports');
select ok(public.t_raises($$select public.moderate_report((select id from public.reports limit 1), 'dismiss')$$, '42501'), 'a non-admin cannot moderate');
select is((select count(*) from public.admin_report_queue())::int, 0, 'a non-admin gets an empty queue');

-- ===== admin queue and actions
reset role; set local role authenticated; select public.t_as('d2000000-0000-0000-0000-0000000000d2');
select is((select count(*) from public.admin_report_queue())::int, 2, 'admin sees the open reports');
select is((select target_label from public.admin_report_queue() where target_type = 'listing'), 'Coral souvenir', 'queue shows what was reported');
select public.moderate_report((select id from public.reports where target_type = 'listing'), 'remove');
select is((select status::text from public.listings where id = 'e2000000-0000-0000-0000-0000000000e1'), 'removed', 'remove takes the listing down');
reset role; set local role authenticated; select public.t_as('c2000000-0000-0000-0000-0000000000c2');
select is((select count(*) from public.listings where id = 'e2000000-0000-0000-0000-0000000000e1')::int, 0, 'a removed listing is invisible to the public');
reset role; set local role authenticated; select public.t_as('d2000000-0000-0000-0000-0000000000d2');
select ok(public.t_raises($$select public.moderate_report((select id from public.reports where target_type = 'listing'), 'dismiss')$$, null), 'a handled report cannot be handled twice');
select public.moderate_report((select id from public.reports where target_type = 'user'), 'ban');
select ok((select banned_at is not null from public.profiles where id = 'a2000000-0000-0000-0000-0000000000a2'), 'ban marks the user');
select is((select status::text from public.listings where id = 'e2000000-0000-0000-0000-0000000000e2'), 'removed', 'ban takes down all their listings');

-- ===== banned users cannot act; clients cannot unban themselves
reset role; set local role authenticated; select public.t_as('a2000000-0000-0000-0000-0000000000a2');
select ok(public.t_raises($$insert into public.listings (seller_id, title, price_centavos, category_id, town_id) values ('a2000000-0000-0000-0000-0000000000a2','Again',1000,'other',(select id from public.places where level='municipality' and name='Narra'))$$, '42501'), 'a banned user cannot publish');
select ok(public.t_raises($$update public.profiles set banned_at = null where id = 'a2000000-0000-0000-0000-0000000000a2'$$, '42501'), 'a user cannot lift their own ban');

-- ===== blocking: works for any pair, hides both ways, can be undone
reset role; set local role authenticated; select public.t_as('b2000000-0000-0000-0000-0000000000b2');
insert into public.blocks values ('b2000000-0000-0000-0000-0000000000b2', 'c2000000-0000-0000-0000-0000000000c2');
select is((select display_name from public.my_blocked_users() limit 1), 'Bystander', 'blocked list shows the name even though RLS hides the profile');
select is((select count(*) from public.my_blocked_users())::int, 1, 'one blocked user is listed');
reset role; set local role authenticated; select public.t_as('c2000000-0000-0000-0000-0000000000c2');
select is((select count(*) from public.profiles where id = 'b2000000-0000-0000-0000-0000000000b2')::int, 0, 'the blocked user cannot see the blocker');
reset role; set local role authenticated; select public.t_as('b2000000-0000-0000-0000-0000000000b2');
delete from public.blocks where blocked_id = 'c2000000-0000-0000-0000-0000000000c2';
reset role; set local role authenticated; select public.t_as('c2000000-0000-0000-0000-0000000000c2');
select is((select count(*) from public.profiles where id = 'b2000000-0000-0000-0000-0000000000b2')::int, 1, 'unblocking restores visibility');

select * from finish();
rollback;
