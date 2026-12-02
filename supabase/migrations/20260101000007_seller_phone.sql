-- Gusto Mo · 0007 sellers need a verified mobile number.
-- Anyone can browse, chat and buy with an email-only or Google account. To PUBLISH a listing the account must have a
-- confirmed phone (auth.users.phone_confirmed_at). The rule is enforced in the database, not only in the UI.
create or replace function public.phone_verified() returns boolean
language sql stable security definer set search_path = public, auth as $$
  select exists (select 1 from auth.users where id = auth.uid() and phone_confirmed_at is not null);
$$;
revoke execute on function public.phone_verified() from public, anon;
grant  execute on function public.phone_verified() to authenticated, service_role;

drop policy if exists listings_insert on public.listings;
create policy listings_insert on public.listings for insert
  with check (seller_id = auth.uid() and status = 'available' and not flagged
              and sold_to is null and sold_at is null and public.phone_verified());
