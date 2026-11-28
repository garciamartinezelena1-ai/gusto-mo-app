-- Gusto Mo · 0003 marketplace (reviewed revision of the draft).
-- Changes vs draft:
--   * shops/listing columns moved to 0001; no direct client INSERT on offers (create_offer() validates seller,
--     price and listing state; the draft let a buyer set seller_id / original price / expiry freely).
--   * reviews only by the buyer a seller marked as sold_to, once per listing (draft allowed anyone to review anyone).
--   * reports: "other" requires text; one open report per reporter+target; reporters can't edit status.
--   * notifications: clients may only set read_at.
--   * orders/deliveries/payouts kept as structure for a future phase (server-only, no client writes).

create type offer_status  as enum ('PENDING','ACCEPTED','DECLINED','COUNTERED','EXPIRED','CANCELLED');
create type report_reason as enum ('scam','fake','inappropriate','prohibited','spam','other');
create type report_status as enum ('open','dismissed','removed','flagged','user_blocked');
create type notif_type    as enum ('new_message','new_offer','offer_accepted','offer_declined','counter_offer',
                                   'product_sold','new_follower','shop_update','boost_expiring','meetup');

create table public.offers (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings(id) on delete cascade,
  buyer_id  uuid not null references public.profiles(id),
  seller_id uuid not null references public.profiles(id),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  parent_offer_id uuid references public.offers(id),            -- counter chain
  made_by text not null check (made_by in ('buyer','seller')),
  original_price_centavos integer not null check (original_price_centavos > 0),
  offer_price_centavos integer not null check (offer_price_centavos > 0),
  message text check (char_length(message) <= 200),
  status offer_status not null default 'PENDING',
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '48 hours',
  check (offer_price_centavos < original_price_centavos),
  check (buyer_id <> seller_id)
);
create unique index one_pending_offer on public.offers(listing_id, buyer_id) where status = 'PENDING';
create index offers_conv on public.offers(conversation_id, created_at);

create table public.shop_follows (
  user_id uuid not null references public.profiles(id) on delete cascade,
  shop_id uuid not null references public.shops(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, shop_id)
);

create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id) on delete cascade,
  subject_user_id uuid not null references public.profiles(id) on delete cascade,
  listing_id uuid not null references public.listings(id) on delete cascade,
  stars smallint not null check (stars between 1 and 5),
  body text check (char_length(body) <= 500),
  created_at timestamptz not null default now(),
  unique (author_id, listing_id),
  check (author_id <> subject_user_id)
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  type notif_type not null,
  title text not null, body text, link text,
  priority smallint not null default 0,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index notif_user on public.notifications(user_id, created_at desc);

create table public.push_tokens (                 -- Capacitor push registration
  token text primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  platform text not null check (platform in ('android','ios','web')),
  updated_at timestamptz not null default now()
);

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  target_type text not null check (target_type in ('listing','user')),
  target_id uuid not null,
  reason report_reason not null,
  details text check (char_length(details) <= 1000),
  status report_status not null default 'open',
  reviewed_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  check (reason <> 'other' or char_length(btrim(coalesce(details, ''))) >= 3)
);
create unique index one_open_report on public.reports(reporter_id, target_type, target_id) where status = 'open';

-- FUTURE PHASE (structure only, server-only writes): Buyer -> Payment -> Order -> Delivery -> Payout.
-- The 5% commission is a preview in the UI; nothing here is charged.
create table public.orders (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings(id),
  offer_id uuid references public.offers(id),
  buyer_id uuid not null references public.profiles(id), seller_id uuid not null references public.profiles(id),
  item_price_centavos integer not null, commission_rate numeric(5,2) not null default 5.00,
  commission_centavos integer not null, seller_receives_centavos integer not null,
  fulfilment text not null check (fulfilment in ('pickup','seller_delivery','gustomo_delivery')),
  status text not null default 'created', created_at timestamptz not null default now()
);
create table public.deliveries (
  id uuid primary key default gen_random_uuid(), order_id uuid not null references public.orders(id),
  address text, fee_centavos integer, rider_ref text, status text not null default 'pending',
  updated_at timestamptz not null default now()
);
create table public.payouts (
  id uuid primary key default gen_random_uuid(), order_id uuid not null references public.orders(id),
  seller_id uuid not null references public.profiles(id), amount_centavos integer not null,
  provider text, provider_ref text unique, status text not null default 'pending', created_at timestamptz default now()
);

-- ---------------------------------------------------------------- RLS
alter table public.offers        enable row level security;
alter table public.shop_follows  enable row level security;
alter table public.reviews       enable row level security;
alter table public.notifications enable row level security;
alter table public.push_tokens   enable row level security;
alter table public.reports       enable row level security;
alter table public.orders        enable row level security;
alter table public.deliveries    enable row level security;
alter table public.payouts       enable row level security;

create policy offers_parties_read on public.offers for select
  using (auth.uid() in (buyer_id, seller_id) or is_admin());
-- offers are created / answered only through create_offer() / respond_to_offer() (0004).

create policy follows_own on public.shop_follows for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy reviews_read on public.reviews for select using (true);
create policy reviews_write on public.reviews for insert with check (
  author_id = auth.uid()
  and exists (select 1 from public.listings l
              where l.id = listing_id and l.status = 'sold'
                and l.sold_to = auth.uid() and l.seller_id = subject_user_id));

create policy notif_own on public.notifications for select using (user_id = auth.uid());
create policy notif_mark_read on public.notifications for update
  using (user_id = auth.uid()) with check (user_id = auth.uid());
revoke update on public.notifications from authenticated, anon;
grant  update (read_at) on public.notifications to authenticated;

create policy push_own on public.push_tokens for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy reports_create on public.reports for insert
  with check (reporter_id = auth.uid() and status = 'open' and reviewed_by is null
              and (target_type <> 'user' or target_id <> auth.uid()));
create policy reports_read   on public.reports for select using (is_admin() or reporter_id = auth.uid());
create policy reports_admin_update on public.reports for update using (is_admin()) with check (is_admin());

create policy orders_parties on public.orders for select using (auth.uid() in (buyer_id, seller_id) or is_admin());
create policy deliveries_parties on public.deliveries for select using (
  exists (select 1 from public.orders o where o.id = order_id and auth.uid() in (o.buyer_id, o.seller_id)) or is_admin());
create policy payouts_seller on public.payouts for select using (seller_id = auth.uid() or is_admin());
