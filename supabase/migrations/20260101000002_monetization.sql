-- Gusto Mo · 0002 monetization (reviewed revision of the draft).
-- Changes vs draft:
--   * plan code 'pro' -> 'plus' (brief: Free / Plus / Business); payment_type gains 'addon'.
--   * business_profiles dropped: shops (0001) is the single storefront table.
--   * listing_addons + referrals added (+10 listings for PHP 99; PHP 50 per friend, max 10).
--   * ad_campaigns: clients can only set request fields; price/status/dates are admin-only (column grants).
--   * fulfilment happens in fulfil_payment() (service role only), never from client code.
-- Clients READ their own financial rows; they never write prices, payments, subscriptions or entitlements.

create type plan_code       as enum ('free','plus','business');
create type sub_status      as enum ('active','cancelled','past_due','expired');
create type payment_status  as enum ('pending','paid','failed','refunded');
create type payment_type    as enum ('boost','plus','business','addon','ad');
create type campaign_status as enum ('pending','active','ended','rejected');
create type ad_placement    as enum ('banner','card','category');

-- Admin-editable catalogue (centavos, PHP)
create table public.plans (
  code            plan_code primary key,
  price_centavos  integer not null check (price_centavos >= 0),
  currency        char(3) not null default 'PHP',
  monthly_credits integer not null default 0 check (monthly_credits >= 0),
  listing_limit   integer not null check (listing_limit > 0),
  has_storefront  boolean not null default false,
  active          boolean not null default true,
  updated_at      timestamptz not null default now()
);
create table public.boost_products (
  id text primary key,
  duration_hours integer not null check (duration_hours > 0),
  price_centavos integer not null check (price_centavos >= 0),
  currency char(3) not null default 'PHP',
  active boolean not null default true
);
create table public.addon_products (
  id text primary key,
  extra_listings integer not null check (extra_listings > 0),
  price_centavos integer not null check (price_centavos >= 0),
  active boolean not null default true
);
create table public.ad_packages (
  placement ad_placement primary key,
  price_per_week_centavos integer not null check (price_per_week_centavos >= 0),
  active boolean not null default true
);

create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  plan plan_code not null check (plan <> 'free'),
  status sub_status not null,
  price_centavos integer not null,                -- price locked at purchase
  currency char(3) not null default 'PHP',
  current_period_start timestamptz not null,
  current_period_end timestamptz not null,
  cancel_at_period_end boolean not null default false,
  provider text not null,
  provider_subscription_ref text unique,
  is_test boolean not null default false,
  created_at timestamptz not null default now(),
  check (current_period_end > current_period_start)
);
create unique index one_live_sub_per_user on public.subscriptions(user_id)
  where status in ('active','cancelled','past_due');

create table public.ad_campaigns (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid references public.profiles(id),
  business_name text not null check (char_length(business_name) <= 80),
  contact text not null check (char_length(contact) <= 80),
  message text check (char_length(message) <= 500),
  placement ad_placement not null, category text,
  duration_days integer not null check (duration_days between 1 and 90),
  quoted_centavos integer,
  status campaign_status not null default 'pending',
  starts_at timestamptz, ends_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id),
  type payment_type not null,
  product text not null,                          -- plan code / boost id / addon id
  amount_centavos integer not null check (amount_centavos >= 0),   -- copied from catalogue by SERVER
  currency char(3) not null default 'PHP',
  status payment_status not null default 'pending',
  provider text not null,
  provider_ref text unique,
  subscription_id uuid references public.subscriptions(id),
  listing_id uuid references public.listings(id),
  campaign_id uuid references public.ad_campaigns(id),
  fulfilled_at timestamptz,                       -- idempotency guard for fulfil_payment()
  is_test boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.promotion_credits (            -- ledger, never a mutable counter
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id),
  delta integer not null check (delta <> 0),       -- +N on renewal / first sale, -1 on use, -N on expiry
  reason text not null,
  subscription_id uuid references public.subscriptions(id),
  created_at timestamptz not null default now()
);
create index credits_user on public.promotion_credits(user_id);

create table public.promotions (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings(id) on delete cascade,
  user_id uuid not null references public.profiles(id),
  boost_product_id text not null references public.boost_products(id),
  starts_at timestamptz not null,
  ends_at timestamptz not null check (ends_at > starts_at),
  source text not null check (source in ('paid','credit')),
  payment_id uuid references public.payments(id),
  created_at timestamptz not null default now()
);
create index promotions_active on public.promotions(listing_id, ends_at);

create table public.listing_addons (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  extra_listings integer not null check (extra_listings > 0),
  payment_id uuid not null unique references public.payments(id),
  created_at timestamptz not null default now()
);

create table public.referrals (
  id uuid primary key default gen_random_uuid(),
  referrer_id uuid not null references public.profiles(id) on delete cascade,
  referred_id uuid not null unique references public.profiles(id) on delete cascade,
  reward_centavos integer not null default 5000,
  rewarded_at timestamptz,
  created_at timestamptz not null default now(),
  check (referrer_id <> referred_id)
);

-- Non-sensitive views for badges/ranking (no prices, no provider refs)
create view public.public_entitlements with (security_invoker = false) as
  select user_id, plan from public.subscriptions
  where status in ('active','cancelled') and current_period_end > now();
create view public.active_promotions with (security_invoker = false) as
  select listing_id, ends_at from public.promotions
  where starts_at <= now() and ends_at > now();

-- ---------------------------------------------------------------- RLS
alter table public.plans             enable row level security;
alter table public.boost_products    enable row level security;
alter table public.addon_products    enable row level security;
alter table public.ad_packages       enable row level security;
alter table public.subscriptions     enable row level security;
alter table public.payments          enable row level security;
alter table public.promotion_credits enable row level security;
alter table public.promotions        enable row level security;
alter table public.listing_addons    enable row level security;
alter table public.referrals         enable row level security;
alter table public.ad_campaigns      enable row level security;

create policy catalog_read on public.plans          for select using (true);
create policy catalog_read on public.boost_products for select using (true);
create policy catalog_read on public.addon_products for select using (true);
create policy catalog_read on public.ad_packages    for select using (true);
create policy catalog_admin on public.plans          for update using (is_admin()) with check (is_admin());
create policy catalog_admin on public.boost_products for update using (is_admin()) with check (is_admin());
create policy catalog_admin on public.addon_products for update using (is_admin()) with check (is_admin());
create policy catalog_admin on public.ad_packages    for update using (is_admin()) with check (is_admin());

create policy own_read on public.subscriptions     for select using (user_id = auth.uid() or is_admin());
create policy own_read on public.payments          for select using (user_id = auth.uid() or is_admin());
create policy own_read on public.promotion_credits for select using (user_id = auth.uid() or is_admin());
create policy own_read on public.promotions        for select using (user_id = auth.uid() or is_admin());
create policy own_read on public.listing_addons    for select using (user_id = auth.uid() or is_admin());
create policy own_read on public.referrals         for select using (referrer_id = auth.uid() or referred_id = auth.uid() or is_admin());
-- no insert/update/delete policies on the tables above => clients are denied.

-- Ad requests: anyone signed in may ask; price, status and dates are admin-only.
create policy ad_request on public.ad_campaigns for insert
  with check (requester_id = auth.uid() and status = 'pending'
              and quoted_centavos is null and starts_at is null and ends_at is null);
create policy ad_read  on public.ad_campaigns for select
  using (requester_id = auth.uid() or is_admin() or status = 'active');
create policy ad_admin on public.ad_campaigns for update using (is_admin()) with check (is_admin());

grant select on public.public_entitlements, public.active_promotions to anon, authenticated;

-- ---------------------------------------------------------------- entitlement helpers
create or replace function public.current_plan(p_user uuid) returns plan_code
language sql stable security definer set search_path = public as $$
  select coalesce((select plan from public.subscriptions
                   where user_id = p_user and status in ('active','cancelled') and current_period_end > now()
                   limit 1), 'free'::plan_code);
$$;

create or replace function public.listing_limit_for(p_user uuid) returns integer
language sql stable security definer set search_path = public as $$
  select (select listing_limit from public.plans where code = public.current_plan(p_user))
       + coalesce((select sum(extra_listings) from public.listing_addons where user_id = p_user), 0)::integer;
$$;

create or replace function public.credit_balance(p_user uuid) returns integer
language sql stable security definer set search_path = public as $$
  select coalesce(sum(delta), 0)::integer from public.promotion_credits where user_id = p_user;
$$;
revoke execute on function public.current_plan(uuid), public.listing_limit_for(uuid), public.credit_balance(uuid) from public, anon;
grant  execute on function public.current_plan(uuid), public.listing_limit_for(uuid), public.credit_balance(uuid) to authenticated, service_role;
-- NOTE: these accept any uuid; a caller learning another user's plan is low risk but avoid in client code:
-- the client uses my_entitlements() (0004) which is bound to auth.uid().

-- Active listings (available + reserved) count toward the limit; sold/paused/removed do not.
create or replace function public.enforce_listing_limit() returns trigger
language plpgsql security definer set search_path = public as $$
declare used integer;
begin
  if new.status in ('available','reserved') then
    if tg_op = 'UPDATE' and old.status in ('available','reserved') then return new; end if;
    select count(*) into used from public.listings
      where seller_id = new.seller_id and status in ('available','reserved')
        and id <> new.id;
    if used >= public.listing_limit_for(new.seller_id) then
      raise exception 'listing_limit_reached' using errcode = 'P0001';
    end if;
  end if;
  return new;
end $$;
create trigger listings_limit before insert or update of status on public.listings
  for each row execute function public.enforce_listing_limit();

-- ---------------------------------------------------------------- seed catalogue
insert into public.plans (code, price_centavos, monthly_credits, listing_limit, has_storefront) values
  ('free',            0, 0,  7, false),
  ('plus',        14900, 2, 20, false),
  ('business',    89900, 4, 30, true);
insert into public.boost_products (id, duration_hours, price_centavos) values
  ('boost_24h', 24, 2900), ('boost_3d', 72, 5900), ('boost_7d', 168, 9900);
insert into public.addon_products (id, extra_listings, price_centavos) values ('listings_10', 10, 9900);
insert into public.ad_packages (placement, price_per_week_centavos) values
  ('banner', 150000), ('card', 80000), ('category', 60000);
-- Ad prices come from the prototype's CONFIG.ads (PHP 1,500 / 800 / 600) and are placeholders until the owner confirms.

-- ---------------------------------------------------------------- fulfilment (service role ONLY)
-- Called by the payment webhook after the signature is verified and the provider API confirms the payment.
create or replace function public.fulfil_payment(p_payment uuid) returns void
language plpgsql security definer set search_path = public as $$
declare p public.payments; plan_row public.plans; bp public.boost_products; ap public.addon_products;
        sub_id uuid; now_ts timestamptz := now();
begin
  select * into p from public.payments where id = p_payment for update;
  if not found then raise exception 'payment not found'; end if;
  if p.fulfilled_at is not null then return; end if;               -- idempotent
  if p.status <> 'paid' then raise exception 'payment not paid'; end if;

  if p.type in ('plus','business') then
    select * into plan_row from public.plans where code = p.product::plan_code;
    update public.subscriptions set status = 'expired'
      where user_id = p.user_id and status in ('active','cancelled','past_due');
    insert into public.subscriptions (user_id, plan, status, price_centavos, current_period_start,
                                      current_period_end, provider, is_test)
      values (p.user_id, plan_row.code, 'active', p.amount_centavos, now_ts, now_ts + interval '1 month',
              p.provider, p.is_test) returning id into sub_id;
    if plan_row.monthly_credits > 0 then
      insert into public.promotion_credits (user_id, delta, reason, subscription_id)
        values (p.user_id, plan_row.monthly_credits, 'plan_credits', sub_id);
    end if;
    update public.payments set subscription_id = sub_id where id = p.id;
  elsif p.type = 'boost' then
    select * into bp from public.boost_products where id = p.product;
    insert into public.promotions (listing_id, user_id, boost_product_id, starts_at, ends_at, source, payment_id)
      values (p.listing_id, p.user_id, bp.id, now_ts, now_ts + make_interval(hours => bp.duration_hours), 'paid', p.id);
  elsif p.type = 'addon' then
    select * into ap from public.addon_products where id = p.product;
    insert into public.listing_addons (user_id, extra_listings, payment_id) values (p.user_id, ap.extra_listings, p.id);
  end if;
  update public.payments set fulfilled_at = now_ts, updated_at = now_ts where id = p.id;
end $$;
revoke execute on function public.fulfil_payment(uuid) from public, anon, authenticated;
grant  execute on function public.fulfil_payment(uuid) to service_role;
