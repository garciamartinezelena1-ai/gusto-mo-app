-- Gusto Mo · 0014 performance fixes from the Supabase advisor.
-- 1) Index every foreign key that has no covering index (joins and ON DELETE CASCADE stay fast as tables grow).
create index if not exists ix_ad_campaigns_requester on public.ad_campaigns(requester_id);
create index if not exists ix_blocks_blocked on public.blocks(blocked_id);
create index if not exists ix_deliveries_order on public.deliveries(order_id);
create index if not exists ix_favorites_listing on public.favorites(listing_id);
create index if not exists ix_listing_addons_user on public.listing_addons(user_id);
create index if not exists ix_listings_barangay on public.listings(barangay_id);
create index if not exists ix_listings_reserved_for on public.listings(reserved_for);
create index if not exists ix_listings_shop on public.listings(shop_id);
create index if not exists ix_listings_sold_to on public.listings(sold_to);
create index if not exists ix_listings_town on public.listings(town_id);
create index if not exists ix_meetups_conversation on public.meetups(conversation_id);
create index if not exists ix_meetups_proposed_by on public.meetups(proposed_by);
create index if not exists ix_messages_sender on public.messages(sender_id);
create index if not exists ix_offers_buyer on public.offers(buyer_id);
create index if not exists ix_offers_parent on public.offers(parent_offer_id);
create index if not exists ix_offers_seller on public.offers(seller_id);
create index if not exists ix_orders_buyer on public.orders(buyer_id);
create index if not exists ix_orders_listing on public.orders(listing_id);
create index if not exists ix_orders_offer on public.orders(offer_id);
create index if not exists ix_orders_seller on public.orders(seller_id);
create index if not exists ix_payments_campaign on public.payments(campaign_id);
create index if not exists ix_payments_listing on public.payments(listing_id);
create index if not exists ix_payments_subscription on public.payments(subscription_id);
create index if not exists ix_payments_user on public.payments(user_id);
create index if not exists ix_payouts_order on public.payouts(order_id);
create index if not exists ix_payouts_seller on public.payouts(seller_id);
create index if not exists ix_profiles_barangay on public.profiles(barangay_id);
create index if not exists ix_profiles_town on public.profiles(town_id);
create index if not exists ix_credits_subscription on public.promotion_credits(subscription_id);
create index if not exists ix_promotions_boost on public.promotions(boost_product_id);
create index if not exists ix_promotions_payment on public.promotions(payment_id);
create index if not exists ix_promotions_user on public.promotions(user_id);
create index if not exists ix_push_tokens_user on public.push_tokens(user_id);
create index if not exists ix_referrals_referrer on public.referrals(referrer_id);
create index if not exists ix_reports_reviewed_by on public.reports(reviewed_by);
create index if not exists ix_reviews_listing on public.reviews(listing_id);
create index if not exists ix_reviews_subject on public.reviews(subject_user_id);
create index if not exists ix_shop_follows_shop on public.shop_follows(shop_id);
create index if not exists ix_shops_town on public.shops(town_id);

-- 2) RLS: evaluate auth.uid() once per query instead of once per row. Rewrites every public policy that calls it
--    bare; the meaning is identical. Idempotent (already-wrapped policies are skipped).
do $$
declare p record; q text; w text;
begin
  for p in select schemaname, tablename, policyname, qual, with_check from pg_policies
           where schemaname = 'public' and (qual ~ 'auth\.uid\(\)' or with_check ~ 'auth\.uid\(\)') loop
    q := p.qual; w := p.with_check;
    if q is not null and q ~ 'auth\.uid\(\)' and q !~ 'SELECT auth\.uid\(\)' then
      q := replace(q, 'auth.uid()', '(select auth.uid())'); end if;
    if w is not null and w ~ 'auth\.uid\(\)' and w !~ 'SELECT auth\.uid\(\)' then
      w := replace(w, 'auth.uid()', '(select auth.uid())'); end if;
    if q is distinct from p.qual then
      execute format('alter policy %I on %I.%I using (%s)', p.policyname, p.schemaname, p.tablename, q); end if;
    if w is distinct from p.with_check then
      execute format('alter policy %I on %I.%I with check (%s)', p.policyname, p.schemaname, p.tablename, w); end if;
  end loop;
end $$;

-- 3) listing_photos had a permissive FOR ALL policy that also answered SELECT next to photos_read: split it so reads
--    evaluate one policy.
drop policy if exists photos_write on public.listing_photos;
create policy photos_insert on public.listing_photos for insert
  with check (exists (select 1 from public.listings l where l.id = listing_id and l.seller_id = (select auth.uid())
                      and l.status in ('available','reserved','paused')
                      and path like l.seller_id::text || '/' || l.id::text || '/%'));
create policy photos_update on public.listing_photos for update
  using (exists (select 1 from public.listings l where l.id = listing_id and l.seller_id = (select auth.uid())))
  with check (exists (select 1 from public.listings l where l.id = listing_id and l.seller_id = (select auth.uid())
                      and l.status in ('available','reserved','paused')
                      and path like l.seller_id::text || '/' || l.id::text || '/%'));
create policy photos_delete on public.listing_photos for delete
  using (exists (select 1 from public.listings l where l.id = listing_id and l.seller_id = (select auth.uid())));
