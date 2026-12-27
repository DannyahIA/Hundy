-- Run once, after 002_clips.sql. Community feed (public) + Friends (friends-only).
-- Sharing defaults to friends; public is an explicit choice per entry.
alter table public.entries add column if not exists visibility text not null default 'friends'
  check (visibility in ('friends', 'public'));

create policy entry_public on public.entries for select to authenticated
  using (deleted_at is null and visibility = 'public');

-- Usernames of people who posted publicly are readable; nobody else is listable.
create policy profile_public_read on public.profiles for select to authenticated
  using (exists (select 1 from public.entries e
    where e.owner = profiles.id and e.visibility = 'public' and e.deleted_at is null));

create policy clips_public on storage.objects for select to authenticated
  using (bucket_id = 'clips' and exists (select 1 from public.entries e
    where e.clip_path = storage.objects.name and e.visibility = 'public' and e.deleted_at is null));
