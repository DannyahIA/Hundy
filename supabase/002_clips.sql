-- Run once, after schema.sql.
alter table public.entries add column clip_path text
  check (clip_path is null or clip_path like owner::text || '/%');
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('clips', 'clips', false, 6291456, array['video/mp4']);
create policy clips_own on storage.objects for all to authenticated
  using (bucket_id = 'clips' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'clips' and (storage.foldername(name))[1] = auth.uid()::text);
create policy clips_friends on storage.objects for select to authenticated
  using (bucket_id = 'clips' and public.is_friend(((storage.foldername(name))[1])::uuid));
