-- Waitlist for the coming-soon page. Run once in the Supabase SQL editor (also kept as a migration in the app repo).
-- Anyone (anon key) may INSERT an email; nobody can read, update or delete through the public API.
create table if not exists public.waitlist (
  id uuid primary key default gen_random_uuid(),
  email text not null check (char_length(email) <= 254 and email ~* '^[^\s@]+@[^\s@]+\.[^\s@]{2,}$'),
  lang text check (lang in ('en','tl','es')),
  interest text check (interest in ('buy','sell','shop')),
  created_at timestamptz not null default now()
);
create unique index if not exists waitlist_email_uq on public.waitlist (lower(email));
alter table public.waitlist enable row level security;
drop policy if exists waitlist_insert on public.waitlist;
create policy waitlist_insert on public.waitlist for insert to anon with check (true);
-- No select/update/delete policies => the anon key can only add. Read the list in the dashboard (service role).
revoke all on public.waitlist from anon, authenticated;
grant insert on public.waitlist to anon;

-- If you already ran an earlier version of this file, add the new column with:
-- alter table public.waitlist add column if not exists interest text check (interest in ('buy','sell','shop'));
