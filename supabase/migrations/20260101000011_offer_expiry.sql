-- Offers that nobody answers within 48 h expire by themselves. The person who made the offer is told.
-- The app already SHOWS an overdue offer as expired and respond_to_offer() refuses it; this job makes the stored state true.
alter type public.notif_type add value if not exists 'offer_expired';

create or replace function public.expire_offers() returns integer
language plpgsql security definer set search_path = public as $$
declare r record; n integer := 0;
begin
  for r in
    update public.offers o set status = 'EXPIRED'
      where o.status = 'PENDING' and o.expires_at <= now()
      returning o.id, o.listing_id, o.conversation_id, o.made_by, o.buyer_id, o.seller_id
  loop
    n := n + 1;
    perform public._notify(case r.made_by when 'buyer' then r.buyer_id else r.seller_id end, 'offer_expired', 'offer_expired',
      (select title from public.listings where id = r.listing_id), '/chat/' || r.conversation_id, 0::smallint);
  end loop;
  return n;
end $$;
revoke execute on function public.expire_offers() from public, anon, authenticated;
grant  execute on function public.expire_offers() to service_role;

-- Run it every 10 minutes with pg_cron when the extension is available (Supabase: it is). Never fails the migration:
-- if pg_cron is missing, docs/OPERACION.md explains how to schedule it from the dashboard instead.
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.unschedule(jobid) from cron.job where jobname = 'expire-offers';
    perform cron.schedule('expire-offers', '*/10 * * * *', 'select public.expire_offers()');
  end if;
exception when others then
  raise notice 'pg_cron not scheduled: %', sqlerrm;
end $$;
