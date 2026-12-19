-- pgTAP: only accounts with a verified phone OR a confirmed email can publish listings.
begin;
select plan(6);

create function public.t_raises(q text, state text) returns boolean language plpgsql as $$
begin execute q; return false;
exception when others then return sqlstate = state or (state is null); end $$;
create function public.t_as(u uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', u::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
end $$;
grant execute on function public.t_raises(text, text), public.t_as(uuid) to public;

insert into auth.users (id, email) values ('e0000000-0000-0000-0000-00000000000e', 'email-only@example.com');
insert into auth.users (id, phone, phone_confirmed_at) values ('f0000000-0000-0000-0000-00000000000f', '+639171234567', now());

insert into auth.users (id, email, email_confirmed_at) values ('d0000000-0000-0000-0000-00000000000d', 'confirmed@example.com', now());

set local role authenticated; select public.t_as('e0000000-0000-0000-0000-00000000000e');
select is(public.phone_verified(), false, 'email-only account is not phone verified');
select ok(public.t_raises($$insert into public.listings (seller_id, title, price_centavos, category_id, town_id) values ('e0000000-0000-0000-0000-00000000000e','Surfboard',500000,'sports',(select id from public.places where level='municipality' and name='El Nido'))$$, '42501'),
  'unverified account cannot publish a listing');

reset role; set local role authenticated; select public.t_as('f0000000-0000-0000-0000-00000000000f');
select is(public.phone_verified(), true, 'account with a confirmed phone is verified');
select ok(not public.t_raises($$insert into public.listings (seller_id, title, price_centavos, category_id, town_id) values ('f0000000-0000-0000-0000-00000000000f','Surfboard',500000,'sports',(select id from public.places where level='municipality' and name='El Nido'))$$, null),
  'verified account can publish a listing');

reset role; set local role authenticated; select public.t_as('d0000000-0000-0000-0000-00000000000d');
select is(public.email_verified(), true, 'account with a confirmed email is verified');
select ok(not public.t_raises($$insert into public.listings (seller_id, title, price_centavos, category_id, town_id) values ('d0000000-0000-0000-0000-00000000000d','Surfboard',500000,'sports',(select id from public.places where level='municipality' and name='El Nido'))$$, null),
  'confirmed-email account can publish a listing');

select * from finish();
rollback;
