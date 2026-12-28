-- Run once, after 007_identity_privacy.sql.
-- Soft delete for shared entries (Dan, 2026-12-26): deleting a
-- shared post sets entries.deleted_at instead of removing the row.
-- The owner can restore it for 7 days ("Recently deleted" in the
-- Profile tab); after that the row and its clip/screenshot objects
-- are permanently purged.
--
-- What already worked before this migration: deleted_at and the
-- owner policy exist since schema.sql, and the friends/public
-- entry policies already require deleted_at is null, so a soft-
-- deleted post disappears from Community/Friends immediately and
-- only the owner can still read it. This migration closes the
-- remaining holes and adds the server-side purge plumbing:
--   1. Storage friend policies were folder-wide: any friend could
--      sign a URL for any object in the owner's folder, including
--      media of a soft-deleted (or never-shared) entry. They now
--      require a live entry that points at that exact object.
--   2. Top 10 favorites hide a game whose shared entry is in the
--      trash (a favorite that was never shared still shows).
--   3. An index for the purge scan, and a service-role-only
--      function listing expired trash for the purge Edge Function
--      (supabase/functions/purge-deleted-entries). Storage files
--      must be removed through the Storage API — deleting
--      storage.objects rows in SQL leaves the files behind — so
--      the purge is an Edge Function, not a SQL delete. See
--      supabase/README.md for deploy + pg_cron scheduling.
-- Until this runs, the app still soft-deletes/restores and purges
-- the owner's expired trash opportunistically when it opens; only
-- the storage-policy tightening and the unattended server purge
-- wait for this file.

create index if not exists entries_deleted_at_idx
  on public.entries (deleted_at)
  where deleted_at is not null;

-- Clips: friends may read media only through a live entry.
drop policy if exists clips_friends on storage.objects;
create policy clips_friends on storage.objects for select to authenticated
  using (bucket_id = 'clips' and exists (
    select 1 from public.entries e
    where e.clip_path = storage.objects.name
      and e.deleted_at is null
      and public.is_friend(e.owner)));

drop policy if exists clips_public on storage.objects;
create policy clips_public on storage.objects for select to authenticated
  using (bucket_id = 'clips' and exists (
    select 1 from public.entries e
    where e.clip_path = storage.objects.name
      and e.visibility = 'public' and e.deleted_at is null));

-- Screenshots: same rule as clips.
drop policy if exists screenshots_friends on storage.objects;
create policy screenshots_friends on storage.objects for select to authenticated
  using (bucket_id = 'screenshots' and exists (
    select 1 from public.entries e
    where e.screenshot_path = storage.objects.name
      and e.deleted_at is null
      and public.is_friend(e.owner)));

drop policy if exists screenshots_public on storage.objects;
create policy screenshots_public on storage.objects for select to authenticated
  using (bucket_id = 'screenshots' and exists (
    select 1 from public.entries e
    where e.screenshot_path = storage.objects.name
      and e.visibility = 'public' and e.deleted_at is null));

-- Top 10: readable exactly when the profile is, except a favorite
-- whose shared entry sits in the trash stays hidden until restore
-- (or forever, once purged). Never-shared favorites are unaffected.
drop policy if exists favorites_read on public.profile_favorites;
create policy favorites_read on public.profile_favorites for select to authenticated
  using (
    (owner = auth.uid()
      or public.is_friend(owner)
      or exists (select 1 from public.entries e
        where e.owner = profile_favorites.owner
          and e.visibility = 'public' and e.deleted_at is null))
    and not exists (select 1 from public.entries e
      where e.owner = profile_favorites.owner
        and e.id = profile_favorites.entry_id
        and e.deleted_at is not null));

-- Expired trash for the purge worker. Service role only: the app
-- never calls this (it purges its own trash through owner RLS).
create function public.expired_deleted_entries()
returns table (owner uuid, id text, clip_path text, screenshot_path text)
language sql stable security definer set search_path = '' as $$
  select e.owner, e.id, e.clip_path, e.screenshot_path
  from public.entries e
  where e.deleted_at is not null
    and e.deleted_at < now() - interval '7 days'
  order by e.deleted_at
  limit 500
$$;
revoke execute on function public.expired_deleted_entries() from public, anon, authenticated;
grant execute on function public.expired_deleted_entries() to service_role;
