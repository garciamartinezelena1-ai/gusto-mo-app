-- Inbox rows also carry the item's first photo and whether the caller is the seller (sales) or the buyer (purchases).
drop function if exists public.my_inbox();
create or replace function public.my_inbox()
returns table (conversation_id uuid, listing_id uuid, listing_title text, listing_status listing_status, listing_price_centavos integer,
               other_id uuid, other_name text, last_body text, last_kind message_kind, last_at timestamptz, unread integer, other_avatar text,
               listing_photo text, i_am_seller boolean)
language sql stable security invoker set search_path = public as $$
  select c.id, l.id, l.title, l.status, l.price_centavos,
         o.id, o.display_name,
         lm.body, lm.kind, c.last_message_at,
         (select count(*)::integer from public.messages m
            where m.conversation_id = c.id and m.read_at is null and m.sender_id is distinct from auth.uid()),
         o.avatar_path,
         (select lp.path from public.listing_photos lp where lp.listing_id = l.id order by lp.position limit 1),
         (c.seller_id = auth.uid())
  from public.conversations c
  join public.listings l on l.id = c.listing_id
  join public.profiles o on o.id = case when c.buyer_id = auth.uid() then c.seller_id else c.buyer_id end
  left join lateral (select m2.body, m2.kind from public.messages m2 where m2.conversation_id = c.id order by m2.created_at desc limit 1) lm on true
  where auth.uid() in (c.buyer_id, c.seller_id)
  order by c.last_message_at desc;
$$;
revoke execute on function public.my_inbox() from public, anon;
grant  execute on function public.my_inbox() to authenticated, service_role;
