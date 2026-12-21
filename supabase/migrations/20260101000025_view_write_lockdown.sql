-- The two public views are meant to be read-only. They are SECURITY DEFINER views, so any write privilege would let
-- a signed-in user modify the underlying tables. Remove every write privilege.
revoke insert, update, delete, truncate on public.public_entitlements from public, anon, authenticated;
revoke insert, update, delete, truncate on public.active_promotions from public, anon, authenticated;
