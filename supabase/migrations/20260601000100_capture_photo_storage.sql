insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'fish-ai-catch-photos',
  'fish-ai-catch-photos',
  false,
  10485760,
  array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists fish_ai_catch_photos_select_own on storage.objects;
create policy fish_ai_catch_photos_select_own on storage.objects
  for select to authenticated
  using (
    bucket_id = 'fish-ai-catch-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists fish_ai_catch_photos_insert_own on storage.objects;
create policy fish_ai_catch_photos_insert_own on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'fish-ai-catch-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists fish_ai_catch_photos_update_own on storage.objects;
create policy fish_ai_catch_photos_update_own on storage.objects
  for update to authenticated
  using (
    bucket_id = 'fish-ai-catch-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'fish-ai-catch-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists fish_ai_catch_photos_delete_own on storage.objects;
create policy fish_ai_catch_photos_delete_own on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'fish-ai-catch-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
