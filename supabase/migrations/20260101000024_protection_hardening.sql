-- Tidy-ups found by the Supabase security advisor after 0023.
alter function public.normalize_text(text) set search_path = public;
alter function public.check_listing_terms() set search_path = public;
-- trigger function: never meant to be called through the API
revoke execute on function public.auto_hide_reported() from public, anon, authenticated;
