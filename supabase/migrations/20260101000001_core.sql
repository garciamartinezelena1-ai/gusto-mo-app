-- Gusto Mo · 0001 core: places, profiles, categories, shops, listings, chat, favourites, blocks.
-- Reviewed rewrite of the missing "0001" the drafts assumed. Differences from the drafts:
--   * admin role lives in admin_users (no role column on profiles => no self-promotion path).
--   * listings carry the final enum/status model from draft 0003 from the start.
--   * every table has RLS enabled; privileged state changes go through SECURITY DEFINER functions (0004).

create extension if not exists pg_trgm;

create type account_type      as enum ('personal','business');
create type listing_status    as enum ('available','reserved','sold','paused','removed');
create type listing_condition as enum ('brand_new','like_new','used');
create type stock_status      as enum ('in_stock','limited','made_to_order','out_of_stock');

-- ---------------------------------------------------------------- places (PSGC)
create table public.places (
  id        integer generated always as identity primary key,
  level     text not null check (level in ('municipality','barangay')),
  name      text not null,
  parent_id integer references public.places(id),
  lat       double precision,           -- municipality centroid only (approximate). Never a user's address.
  lng       double precision,
  check ((level = 'municipality') = (parent_id is null)),
  unique (level, parent_id, name)
);
create index places_parent on public.places(parent_id);

-- ---------------------------------------------------------------- admin
create table public.admin_users (user_id uuid primary key references auth.users(id) on delete cascade);
alter table public.admin_users enable row level security;   -- no policies: service role only

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admin_users where user_id = auth.uid());
$$;

-- ---------------------------------------------------------------- profiles
create table public.profiles (
  id             uuid primary key references auth.users(id) on delete cascade,
  display_name   text check (char_length(display_name) between 2 and 50),
  avatar_path    text,
  about          text check (char_length(about) <= 300),
  account_type   account_type not null default 'personal',
  town_id        integer references public.places(id),
  barangay_id    integer references public.places(id),
  location_text  text check (char_length(location_text) <= 80),   -- free text when a place is missing
  locale         text not null default 'tl' check (locale in ('tl','en','es')),
  vacation_until timestamptz,                                       -- Island Break
  onboarded      boolean not null default false,
  sold_count     integer not null default 0 check (sold_count >= 0), -- server-maintained (mark_sold)
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id) values (new.id) on conflict do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;
create trigger profiles_touch before update on public.profiles
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------- blocks
create table public.blocks (
  blocker_id uuid not null references public.profiles(id) on delete cascade,
  blocked_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

-- true if either user blocked the other. SECURITY DEFINER so a blocked user can't read the table.
create or replace function public.blocked_between(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.blocks
    where (blocker_id = a and blocked_id = b) or (blocker_id = b and blocked_id = a));
$$;

-- ---------------------------------------------------------------- categories
create table public.categories (id text primary key, sort integer not null);
create table public.subcategories (
  category_id text not null references public.categories(id) on delete cascade,
  id text not null, sort integer not null,
  primary key (category_id, id)
);

-- ---------------------------------------------------------------- shops (business storefronts)
create table public.shops (
  id            uuid primary key default gen_random_uuid(),
  owner_id      uuid not null unique references public.profiles(id) on delete cascade,
  name          text not null check (char_length(name) between 2 and 60),
  description   text check (char_length(description) <= 1000),
  town_id       integer references public.places(id),
  location_text text check (char_length(location_text) <= 120),   -- general area, not exact address
  opening_hours text check (char_length(opening_hours) <= 200),
  contact       text check (char_length(contact) <= 80),
  logo_path     text, cover_path text,
  created_at    timestamptz not null default now()
);

-- ---------------------------------------------------------------- listings
create table public.listings (
  id                      uuid primary key default gen_random_uuid(),
  seller_id               uuid not null references public.profiles(id) on delete cascade,
  shop_id                 uuid references public.shops(id) on delete set null,
  title                   text not null check (char_length(title) between 3 and 100),
  description             text check (char_length(description) <= 2000),
  price_centavos          integer not null check (price_centavos >= 0 and price_centavos <= 1000000000),
  previous_price_centavos integer check (previous_price_centavos >= 0),
  category_id             text not null references public.categories(id),
  subcategory_id          text,
  condition               listing_condition,                     -- null for services / food
  town_id                 integer not null references public.places(id),
  barangay_id             integer references public.places(id),
  location_text           text check (char_length(location_text) <= 80),
  pickup_available        boolean not null default true,
  seller_delivery         boolean not null default false,
  is_lot                  boolean not null default false,        -- lot / pack
  stock_status            stock_status,
  status                  listing_status not null default 'available',
  reserved_for            uuid references public.profiles(id),
  reserved_until          timestamptz,
  sold_to                 uuid references public.profiles(id),
  sold_at                 timestamptz,
  flagged                 boolean not null default false,
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now(),
  foreign key (category_id, subcategory_id) references public.subcategories(category_id, id)
);
create index listings_feed   on public.listings(status, created_at desc);
create index listings_seller on public.listings(seller_id, status);
create index listings_cat    on public.listings(category_id, subcategory_id) where status in ('available','reserved');
create index listings_title_trgm on public.listings using gin (title gin_trgm_ops);
create trigger listings_touch before update on public.listings
  for each row execute function public.touch_updated_at();

create table public.listing_photos (
  id         uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings(id) on delete cascade,
  path       text not null,           -- storage path: {seller_id}/{listing_id}/{file}
  position   smallint not null default 0 check (position between 0 and 9),
  unique (listing_id, position)
);

create table public.favorites (
  user_id    uuid not null references public.profiles(id) on delete cascade,
  listing_id uuid not null references public.listings(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, listing_id)
);

-- ---------------------------------------------------------------- chat
create table public.conversations (
  id              uuid primary key default gen_random_uuid(),
  listing_id      uuid not null references public.listings(id) on delete cascade,
  buyer_id        uuid not null references public.profiles(id) on delete cascade,
  seller_id       uuid not null references public.profiles(id) on delete cascade,
  last_message_at timestamptz not null default now(),
  created_at      timestamptz not null default now(),
  unique (listing_id, buyer_id),
  check (buyer_id <> seller_id)
);
create index conv_buyer  on public.conversations(buyer_id, last_message_at desc);
create index conv_seller on public.conversations(seller_id, last_message_at desc);

create type message_kind as enum ('text','offer','meetup','system');
create table public.messages (
  id              uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id       uuid references public.profiles(id) on delete set null,   -- null = system
  kind            message_kind not null default 'text',
  body            text check (char_length(body) <= 2000),
  ref_id          uuid,                       -- offer id / meetup id for card messages
  read_at         timestamptz,
  created_at      timestamptz not null default now(),
  check (kind <> 'text' or (body is not null and char_length(btrim(body)) > 0))
);
create index messages_conv on public.messages(conversation_id, created_at);

create table public.meetups (
  id              uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  proposed_by     uuid not null references public.profiles(id),
  place_text      text not null check (char_length(place_text) between 2 and 120),  -- public place name, free text
  scheduled_at    timestamptz not null,
  status          text not null default 'proposed' check (status in ('proposed','accepted','declined','cancelled')),
  created_at      timestamptz not null default now()
);

-- ---------------------------------------------------------------- RLS
alter table public.places        enable row level security;
alter table public.profiles      enable row level security;
alter table public.blocks        enable row level security;
alter table public.categories    enable row level security;
alter table public.subcategories enable row level security;
alter table public.shops         enable row level security;
alter table public.listings      enable row level security;
alter table public.listing_photos enable row level security;
alter table public.favorites     enable row level security;
alter table public.conversations enable row level security;
alter table public.messages      enable row level security;
alter table public.meetups       enable row level security;

create policy places_read        on public.places        for select using (true);
create policy categories_read    on public.categories    for select using (true);
create policy subcategories_read on public.subcategories for select using (true);

-- profiles hold no contact data (email/phone stay in auth.users), so public read is fine.
create policy profiles_read on public.profiles for select
  using (not public.blocked_between(id, auth.uid()) or id = auth.uid());
create policy profiles_update_own on public.profiles for update
  using (id = auth.uid()) with check (id = auth.uid());
-- Clients may only touch these columns. sold_count/created_at/id are server-owned.
revoke update on public.profiles from authenticated, anon;
grant  update (display_name, avatar_path, about, town_id, barangay_id, location_text, locale, vacation_until, onboarded)
  on public.profiles to authenticated;

create policy blocks_own_read   on public.blocks for select using (blocker_id = auth.uid());
create policy blocks_own_insert on public.blocks for insert with check (blocker_id = auth.uid());
create policy blocks_own_delete on public.blocks for delete using (blocker_id = auth.uid());

create policy shops_read  on public.shops for select using (true);
create policy shops_owner_update on public.shops for update
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());
-- shop creation requires the Business plan: done by create_shop() in 0004, never a direct insert.

create policy listings_read on public.listings for select using (
  seller_id = auth.uid() or public.is_admin()
  or (status in ('available','reserved','sold') and not public.blocked_between(seller_id, auth.uid()))
);
create policy listings_insert on public.listings for insert
  with check (seller_id = auth.uid() and status = 'available' and not flagged
              and sold_to is null and sold_at is null);
create policy listings_update on public.listings for update
  using (seller_id = auth.uid()) with check (seller_id = auth.uid());
create policy listings_delete on public.listings for delete using (seller_id = auth.uid());

create policy photos_read on public.listing_photos for select using (
  exists (select 1 from public.listings l where l.id = listing_id));       -- inherits listing visibility
create policy photos_write on public.listing_photos for all
  using (exists (select 1 from public.listings l where l.id = listing_id and l.seller_id = auth.uid()))
  with check (exists (select 1 from public.listings l where l.id = listing_id and l.seller_id = auth.uid()));

create policy favorites_own on public.favorites for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy conv_parties_read on public.conversations for select
  using (auth.uid() in (buyer_id, seller_id) or public.is_admin());
-- conversations are created by start_conversation() (0004) so sold/blocked listings can't be contacted.

create policy messages_parties_read on public.messages for select using (
  exists (select 1 from public.conversations c where c.id = conversation_id
          and auth.uid() in (c.buyer_id, c.seller_id)));
create policy messages_send on public.messages for insert with check (
  sender_id = auth.uid() and kind = 'text'
  and exists (select 1 from public.conversations c
              join public.listings l on l.id = c.listing_id
              where c.id = conversation_id and auth.uid() in (c.buyer_id, c.seller_id)
                and l.status in ('available','reserved')
                and not public.blocked_between(c.buyer_id, c.seller_id)));

create policy meetups_parties_read on public.meetups for select using (
  exists (select 1 from public.conversations c where c.id = conversation_id
          and auth.uid() in (c.buyer_id, c.seller_id)));
-- meetups are written by propose_meetup()/respond_meetup() (0004).

-- Column-level guard on listings: server-owned fields can't be changed by the client.
create or replace function public.guard_listing_write() returns trigger language plpgsql as $$
begin
  if current_user in ('authenticated','anon') then
    if tg_op = 'UPDATE' then
      if new.seller_id <> old.seller_id or new.flagged <> old.flagged
         or new.sold_to is distinct from old.sold_to or new.sold_at is distinct from old.sold_at then
        raise exception 'protected listing field' using errcode = '42501';
      end if;
      if new.status in ('sold','removed') and new.status <> old.status then
        raise exception 'use mark_sold() / moderation to set this status' using errcode = '42501';
      end if;
      if old.status in ('sold','removed') and new.status <> old.status then
        raise exception 'sold or removed listings cannot be reopened' using errcode = '42501';
      end if;
    end if;
  end if;
  return new;
end $$;
create trigger listings_guard before insert or update on public.listings
  for each row execute function public.guard_listing_write();
