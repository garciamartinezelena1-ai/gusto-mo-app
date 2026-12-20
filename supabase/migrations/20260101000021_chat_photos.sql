-- Photos in chat: private bucket, only the two people in the conversation can upload/read.
-- (Storage part is Supabase-only, like migration 0005; skipped on the plain-Postgres test database.)
alter table public.messages add column if not exists image_path text;

do $m$ begin
  if to_regnamespace('storage') is null then return; end if;
  insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('chat-photos', 'chat-photos', false, 5242880, array['image/jpeg','image/png','image/webp'])
  on conflict (id) do nothing;
  -- path: {conversation_id}/{sender_id}/{file}.jpg
  execute $p$create policy "gm_chat_photo_insert" on storage.objects for insert to authenticated
    with check (bucket_id = 'chat-photos' and (storage.foldername(name))[2] = auth.uid()::text
      and exists (select 1 from public.conversations c where c.id::text = (storage.foldername(name))[1] and auth.uid() in (c.buyer_id, c.seller_id)))$p$;
  execute $p$create policy "gm_chat_photo_read" on storage.objects for select to authenticated
    using (bucket_id = 'chat-photos'
      and exists (select 1 from public.conversations c where c.id::text = (storage.foldername(name))[1] and auth.uid() in (c.buyer_id, c.seller_id)))$p$;
end $m$;
