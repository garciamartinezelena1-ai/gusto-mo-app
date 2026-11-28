-- Gusto Mo · 0005 storage buckets + policies. Supabase-only (uses the `storage` schema); NOT exercised by the local
-- plain-Postgres test runner. Verify on a real Supabase project (`supabase db reset`, then upload as two users).
-- Convention: object path = {auth.uid()}/{...}. Users write only inside their own folder; reads are public
-- (listing photos must be visible to anonymous visitors). Strip EXIF/GPS from photos client-side before upload.
do $$
begin
  if to_regnamespace('storage') is null then return; end if;

  insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
    ('listing-photos', 'listing-photos', true, 5242880, array['image/jpeg','image/png','image/webp']),
    ('avatars',        'avatars',        true, 2097152, array['image/jpeg','image/png','image/webp']),
    ('shop-media',     'shop-media',     true, 5242880, array['image/jpeg','image/png','image/webp'])
  on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

  execute $p$create policy "gm_public_read" on storage.objects for select
    using (bucket_id in ('listing-photos','avatars','shop-media'))$p$;
  execute $p$create policy "gm_own_folder_insert" on storage.objects for insert to authenticated
    with check (bucket_id in ('listing-photos','avatars','shop-media') and (storage.foldername(name))[1] = auth.uid()::text)$p$;
  execute $p$create policy "gm_own_folder_update" on storage.objects for update to authenticated
    using (bucket_id in ('listing-photos','avatars','shop-media') and (storage.foldername(name))[1] = auth.uid()::text)$p$;
  execute $p$create policy "gm_own_folder_delete" on storage.objects for delete to authenticated
    using (bucket_id in ('listing-photos','avatars','shop-media') and (storage.foldername(name))[1] = auth.uid()::text)$p$;
end $$;
