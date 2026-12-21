-- pgTAP: banned words at publishing + automatic hiding after 3 different reporters.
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

insert into auth.users (id, email, email_confirmed_at) values
  ('a8000000-0000-0000-0000-0000000000a8', 's8@example.com', now()),
  ('b8000000-0000-0000-0000-0000000000b1', 'r1@example.com', now()),
  ('b8000000-0000-0000-0000-0000000000b2', 'r2@example.com', now()),
  ('b8000000-0000-0000-0000-0000000000b3', 'r3@example.com', now());

set local role authenticated; select public.t_as('a8000000-0000-0000-0000-0000000000a8');
select ok(not public.t_raises($$insert into public.listings (id, seller_id, title, price_centavos, category_id, town_id) values ('e8000000-0000-0000-0000-0000000000e1','a8000000-0000-0000-0000-0000000000a8','Snorkel set',75000,'sports',(select id from public.places where level='municipality' and name='El Nido'))$$, null), 'a normal listing publishes');
select ok(public.t_raises($$insert into public.listings (seller_id, title, price_centavos, category_id, town_id) values ('a8000000-0000-0000-0000-0000000000a8','Pistola de aire',75000,'sports',(select id from public.places where level='municipality' and name='El Nido'))$$, 'P0001'), 'banned word in the title is refused (Spanish, accents ignored)');
select ok(public.t_raises($$insert into public.listings (seller_id, title, description, price_centavos, category_id, town_id) values ('a8000000-0000-0000-0000-0000000000a8','Souvenir','Beautiful CORAL piece!',75000,'other',(select id from public.places where level='municipality' and name='El Nido'))$$, 'P0001'), 'banned word in the description is refused (case and punctuation ignored)');
select ok(public.t_raises($$update public.listings set title = 'Shabu' where id = 'e8000000-0000-0000-0000-0000000000e1'$$, 'P0001'), 'editing a listing into a banned word is refused');
select ok(not public.t_raises($$insert into public.listings (seller_id, title, price_centavos, category_id, town_id) values ('a8000000-0000-0000-0000-0000000000a8','Coralline paint brush',1000,'other',(select id from public.places where level='municipality' and name='El Nido'))$$, null), 'whole words only: "coralline" is fine');

-- three different reporters hide the listing
select public.t_as('b8000000-0000-0000-0000-0000000000b1');
insert into public.reports (reporter_id, target_type, target_id, reason) values ('b8000000-0000-0000-0000-0000000000b1','listing','e8000000-0000-0000-0000-0000000000e1','spam');
select public.t_as('b8000000-0000-0000-0000-0000000000b2');
insert into public.reports (reporter_id, target_type, target_id, reason) values ('b8000000-0000-0000-0000-0000000000b2','listing','e8000000-0000-0000-0000-0000000000e1','spam');
select is((select count(*) from public.listings where id = 'e8000000-0000-0000-0000-0000000000e1')::int, 1, 'still visible with 2 reports');
select public.t_as('b8000000-0000-0000-0000-0000000000b3');
insert into public.reports (reporter_id, target_type, target_id, reason) values ('b8000000-0000-0000-0000-0000000000b3','listing','e8000000-0000-0000-0000-0000000000e1','spam');
select is((select count(*) from public.listings where id = 'e8000000-0000-0000-0000-0000000000e1')::int, 0, 'hidden from other people after 3 reports');

select ok(not has_table_privilege('authenticated','public.public_entitlements','INSERT,UPDATE,DELETE') and not has_table_privilege('authenticated','public.active_promotions','INSERT,UPDATE,DELETE'), 'public views are read-only');

select public.t_as('a8000000-0000-0000-0000-0000000000a8');
select ok(public.t_raises($$update public.profiles set display_name = 'Shabu seller' where id = 'a8000000-0000-0000-0000-0000000000a8'$$, 'P0001'), 'banned words are refused in profile names');

select * from finish();
rollback;
