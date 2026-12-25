-- Gusto Mo · 0029 app home: public, read-only views of promotions + a delivery waitlist.
-- The tables behind these (promotions, subscriptions, ad_campaigns) are private to their owner; the app home needs three
-- tiny public answers, so each is a SECURITY DEFINER function that returns only what the screen shows.

create or replace function public.featured_listing_ids(p_limit integer default 8)
returns table (listing_id uuid) language sql stable security definer set search_path = public as $$
  select p.listing_id from public.promotions p join public.listings l on l.id = p.listing_id
  where p.starts_at <= now() and p.ends_at > now() and l.status in ('available','reserved')
  order by p.starts_at desc limit least(greatest(coalesce(p_limit, 8), 1), 20)
$$;

-- Plan badge (Plus / Business) of sellers, only for live, real (non-test) subscriptions.
create or replace function public.seller_plans(p_users uuid[])
returns table (user_id uuid, plan public.plan_code) language sql stable security definer set search_path = public as $$
  select s.user_id, s.plan from public.subscriptions s
  where s.user_id = any(p_users) and s.status in ('active','cancelled','past_due') and s.current_period_end > now() and not s.is_test
$$;

-- The running sponsor banner, if an admin approved one.
create or replace function public.active_sponsor()
returns table (business_name text, message text) language sql stable security definer set search_path = public as $$
  select c.business_name, c.message from public.ad_campaigns c
  where c.status = 'active' and c.placement in ('banner','card')
    and (c.starts_at is null or c.starts_at <= now()) and (c.ends_at is null or c.ends_at > now())
  order by c.starts_at desc nulls last limit 1
$$;

revoke execute on function public.featured_listing_ids(integer), public.seller_plans(uuid[]), public.active_sponsor() from public;
grant execute on function public.featured_listing_ids(integer), public.seller_plans(uuid[]), public.active_sponsor() to anon, authenticated, service_role;

-- "Delivery sa Gusto Mo" is coming soon: people can join the waitlist (one row each; they only ever see their own).
create table if not exists public.delivery_waitlist (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.delivery_waitlist enable row level security;
create policy waitlist_read   on public.delivery_waitlist for select using (user_id = (select auth.uid()));
create policy waitlist_join   on public.delivery_waitlist for insert with check (user_id = (select auth.uid()));
create policy waitlist_leave  on public.delivery_waitlist for delete using (user_id = (select auth.uid()));
