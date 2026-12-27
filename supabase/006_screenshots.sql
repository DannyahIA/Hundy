-- Run once, after 005_profile_favorites.sql.
-- Screenshot sharing: a still image beside (or instead of) the clip.
-- Private bucket, signed URLs, same visibility rules as clips:
-- owner always, friends for friends entries, anyone signed in for
-- public entries. Without this migration the app still shares the
-- entry and says the screenshot stayed local.
alter table public.entries add column if not exists screenshot_path text
  check (screenshot_path is null or screenshot_path like owner::text || '/%');

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('screenshots', 'screenshots', false, 10485760,
        array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy screenshots_own on storage.objects for all to authenticated
  using (bucket_id = 'screenshots' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'screenshots' and (storage.foldername(name))[1] = auth.uid()::text);

create policy screenshots_friends on storage.objects for select to authenticated
  using (bucket_id = 'screenshots'
    and public.is_friend(((storage.foldername(name))[1])::uuid));

create policy screenshots_public on storage.objects for select to authenticated
  using (bucket_id = 'screenshots' and exists (select 1 from public.entries e
    where e.screenshot_path = storage.objects.name
      and e.visibility = 'public' and e.deleted_at is null));
