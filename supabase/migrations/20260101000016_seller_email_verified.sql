-- Sellers need a CONFIRMED EMAIL (no SMS provider yet). Phone verification is no longer required to publish.
create or replace function public.email_verified() returns boolean
language sql stable security definer set search_path = public, auth as $$
  select exists (select 1 from auth.users where id = auth.uid() and email_confirmed_at is not null);
$$;
revoke execute on function public.email_verified() from public, anon;
grant execute on function public.email_verified() to authenticated, service_role;

drop policy if exists listings_insert on public.listings;
create policy listings_insert on public.listings for insert
  with check (seller_id = (select auth.uid()) and status = 'available' and not flagged
              and sold_to is null and sold_at is null
              and (public.email_verified() or public.phone_verified())
              and not public.is_banned((select auth.uid())));
