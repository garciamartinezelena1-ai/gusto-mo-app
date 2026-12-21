-- Gusto Mo · 0028 evaluate auth.uid() once per query (not once per row) in the listings read policy.
alter policy listings_read on public.listings using (
  seller_id = (select auth.uid()) or public.is_admin()
  or (status in ('available','reserved','sold') and not flagged and not public.blocked_between(seller_id, (select auth.uid())))
);
