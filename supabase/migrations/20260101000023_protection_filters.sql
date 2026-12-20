-- Gusto Mo · 0023 protection filters: banned words at publishing, and automatic hiding after several reports.

-- 1) Banned words. Matched as whole words/phrases, ignoring case, accents and punctuation. The table is private
--    (no policies): only the trigger reads it. To add a word an admin runs: insert into public.banned_terms values ('word');
create table if not exists public.banned_terms (term text primary key check (term = lower(term)));
alter table public.banned_terms enable row level security;
insert into public.banned_terms (term) values
('gun'),('guns'),('firearm'),('firearms'),('pistol'),('rifle'),('shotgun'),('ammo'),('ammunition'),('grenade'),('baril'),('pistola'),('escopeta'),('municion'),('arma de fuego'),('armas de fuego'),
('marijuana'),('marihuana'),('cannabis'),('cocaine'),('cocaina'),('heroin'),('heroina'),('shabu'),('methamphetamine'),('meth'),('mdma'),('ecstasy'),('lsd'),('hashish'),
('coral'),('corals'),('corales'),('taklobo'),('tridacna'),('giant clam'),('pangolin'),('pawikan'),('sea turtle'),('tortuga marina'),('tortuga carey'),('tortoiseshell'),('ivory'),('marfil'),('rhino horn'),
('counterfeit'),('knockoff'),('falsificado'),('fake id'),('escort'),('prostitute'),('prostitucion')
on conflict do nothing;

create or replace function public.normalize_text(p text) returns text language sql immutable as $$
  select ' ' || btrim(regexp_replace(translate(lower(coalesce(p, '')), 'áàäâéèëêíìïîóòöôúùüûñ', 'aaaaeeeeiiiioooouuuun'), '[^a-z0-9]+', ' ', 'g')) || ' ';
$$;

create or replace function public.has_banned_term(p text) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.banned_terms b where position(' ' || b.term || ' ' in public.normalize_text(p)) > 0);
$$;
revoke execute on function public.has_banned_term(text) from public, anon;
grant execute on function public.has_banned_term(text) to authenticated, service_role;

-- not SECURITY DEFINER on purpose: current_user must stay the caller (admin/SQL-editor writes are not filtered)
create or replace function public.check_listing_terms() returns trigger language plpgsql as $$
begin
  if current_user in ('authenticated','anon') and public.has_banned_term(new.title || ' ' || coalesce(new.description, '')) then
    raise exception 'prohibited_item' using errcode = 'P0001';
  end if;
  return new;
end $$;
drop trigger if exists listings_terms on public.listings;
create trigger listings_terms before insert or update of title, description on public.listings
  for each row execute function public.check_listing_terms();

-- 2) Three different people reporting the same listing hide it until an admin looks at it (dismissing the reports brings it back).
alter policy listings_read on public.listings using (
  seller_id = auth.uid() or public.is_admin()
  or (status in ('available','reserved','sold') and not flagged and not public.blocked_between(seller_id, auth.uid()))
);

create or replace function public.auto_hide_reported() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.target_type = 'listing' and (select count(distinct reporter_id) from public.reports
        where target_type = 'listing' and target_id = new.target_id and status = 'open') >= 3 then
    update public.listings set flagged = true where id = new.target_id;
  end if;
  return new;
end $$;
drop trigger if exists reports_auto_hide on public.reports;
create trigger reports_auto_hide after insert on public.reports for each row execute function public.auto_hide_reported();

create or replace function public.moderate_report(p_report uuid, p_action text) returns void
language plpgsql security definer set search_path = public as $$
declare r public.reports; owner uuid;
begin
  if not public.is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  select * into r from public.reports where id = p_report for update;
  if not found then raise exception 'report_not_found'; end if;
  if r.status <> 'open' then raise exception 'already_handled'; end if;
  if r.target_type = 'listing' then select seller_id into owner from public.listings where id = r.target_id;
  else owner := r.target_id; end if;

  if p_action = 'dismiss' then
    update public.reports set status = 'dismissed', reviewed_by = auth.uid() where id = r.id;
    -- a listing hidden automatically by several reports comes back when no other report is still open
    if r.target_type = 'listing' and not exists (select 1 from public.reports x where x.target_type = 'listing' and x.target_id = r.target_id and x.status = 'open') then
      update public.listings set flagged = false where id = r.target_id and status <> 'removed';
    end if;
  elsif p_action = 'remove' then
    if r.target_type <> 'listing' then raise exception 'not_a_listing'; end if;
    update public.listings set status = 'removed' where id = r.target_id;
    update public.reports set status = 'removed', reviewed_by = auth.uid() where id = r.id;
  elsif p_action = 'flag' then
    if r.target_type <> 'listing' then raise exception 'not_a_listing'; end if;
    update public.listings set flagged = true where id = r.target_id;
    update public.reports set status = 'flagged', reviewed_by = auth.uid() where id = r.id;
  elsif p_action = 'ban' then
    if owner is null then raise exception 'target_not_found'; end if;
    if exists (select 1 from public.admin_users where user_id = owner) then raise exception 'cannot_ban_admin'; end if;
    update public.profiles set banned_at = now() where id = owner;
    update public.listings set status = 'removed' where seller_id = owner and status in ('available','reserved','paused');
    update public.reports set status = 'user_blocked', reviewed_by = auth.uid() where id = r.id;
  else
    raise exception 'invalid_action';
  end if;
end $$;
