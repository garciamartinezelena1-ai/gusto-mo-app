-- Gusto Mo · 0013 fixes from the Supabase security advisor (run on the real project after 0001-0012).
-- 1) Trigger functions are never meant to be called through the API: only the trigger machinery runs them.
revoke execute on function public.after_message()        from public, anon, authenticated;
revoke execute on function public.enforce_listing_limit() from public, anon, authenticated;
revoke execute on function public.handle_new_user()      from public, anon, authenticated;
-- 2) Pin the search_path on the three trigger functions that had none.
alter function public.touch_updated_at()                  set search_path = public;
alter function public.guard_listing_write()               set search_path = public;
alter function public.listing_price_and_closed_guard()    set search_path = public;
-- Left as is on purpose: is_admin() and blocked_between() must stay callable by anon because row-level-security
-- policies on listings/profiles call them for signed-out visitors; both answer only about the caller.
