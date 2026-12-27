-- Run once, after 013_game_page.sql. Server-side audit fixes
-- (2026-12-27). Safe to re-run: every object is create-or-replace /
-- drop-if-exists, and the one-time cleanups only touch rows that
-- still carry content.
--
-- What this closes:
--   1. Sync tombstones kept their content forever. Deleting a
--      diary/shelf row sets deleted_at and the full row (review,
--      rating, lists, cover, external link) stayed on the server
--      indefinitely, readable by anyone with the database. Now a
--      trigger strips every content column the moment deleted_at
--      is set (insert or update), existing tombstones are cleaned
--      in place below, and purge_expired_sync_tombstones() lets
--      the purge Edge Function hard-delete tombstones after
--      90 days. Shared entries (public.entries) are NOT stripped:
--      their soft delete is a 7-day restore window ("Recently
--      deleted") and the existing purge already hard-deletes them
--      with their media. The diary/shelf have no restore UI, so
--      there is nothing to keep the content for.
--   2. Last-write-wins was client-enforced only. A stale device
--      (or a crafted REST call) could overwrite a newer synced
--      row with an older updated_at. A trigger now rejects
--      updates whose updated_at is older than the stored one.
--      Equal stamps pass: re-pushing the same row is idempotent.
--   3. A pending friend request exposed the target's profile:
--      profile_read allowed reading either side of any friendship
--      row, so sending a request (by search id or friend code)
--      immediately unlocked the target's username/display
--      name/avatar before they accepted. Now the requester reads
--      the target only after acceptance; the addressee can still
--      read the requester, which the Invites list needs. Side
--      effect, accepted: the app's "Waiting on: <name>" line for
--      outgoing requests falls back to "player" until acceptance
--      (the name was the leak). Public posters stay readable via
--      profile_public_read (003), and the restrictive
--      profiles_blocked policy (013) still stacks on top.
--   4. Deleting a friend request reset the daily quota: the
--      013 quota counted existing friendships rows, so send 50,
--      delete them, send 50 more. Requests are now counted in an
--      append-only ledger the user cannot delete from. (Reports
--      never had this hole: users have no delete grant on
--      reports. Entries/game_wants quotas are totals, not daily.)
--
-- Trigger ordering on diary_entries/shelf_items is alphabetical
-- by trigger name, and the names are chosen for it:
--   *_clamp (013)            future stamps clamped to now() first,
--   *_guard_updated_at       then the stale-write check compares
--                            the clamped stamp, and
--   *_tombstone_clear        clearing last (it never touches
--                            updated_at, so it cannot trip the
--                            guard; a stale tombstone is rejected
--                            before anything is stripped).

-- ------------------------------------------------------------------
-- 1. Tombstone content clearing
-- ------------------------------------------------------------------
-- game_name becomes the sentinel '(deleted)', not '': the shelf
-- merge in the client skips rows with an empty game_name, so an
-- empty-name tombstone would never propagate the delete to other
-- devices. The sentinel carries no user content and keeps the
-- NOT NULL / length checks happy. owner/id/updated_at/deleted_at
-- (and shelf added_at, the merge stamp fallback) are the minimum
-- a tombstone needs to do its job.
create or replace function public.clear_sync_tombstone() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.deleted_at is null then
    return new;
  end if;
  if tg_table_name = 'diary_entries' then
    new.appid := null;
    new.game_name := '(deleted)';
    new.cover_url := null;
    new.rating := 0;
    new.review := '';
    new.finished_at := '';
    new.replay := false;
    new.favorite := false;
    new.hours_played := null;
    new.lists := '[]'::jsonb;
    new.platform := null;
    new.igdb_id := null;
    new.external_media_url := null;
  elsif tg_table_name = 'shelf_items' then
    new.appid := null;
    new.game_name := '(deleted)';
    new.cover_url := null;
    new.shelf_status := 'want';
    new.platform := null;
    new.igdb_id := null;
  end if;
  return new;
end $$;
revoke execute on function public.clear_sync_tombstone()
  from public, anon, authenticated;
drop trigger if exists diary_entries_tombstone_clear on public.diary_entries;
create trigger diary_entries_tombstone_clear before insert or update
  on public.diary_entries
  for each row execute function public.clear_sync_tombstone();
drop trigger if exists shelf_items_tombstone_clear on public.shelf_items;
create trigger shelf_items_tombstone_clear before insert or update
  on public.shelf_items
  for each row execute function public.clear_sync_tombstone();

-- One-time cleanup of tombstones that predate the trigger. Only
-- rows still carrying content are touched, and updated_at is not
-- set here, so other devices see no phantom edit (they already
-- hold the tombstone; the 013 clamp may still pull a far-future
-- stamp back to now(), as it does on any write). The
-- trigger above would strip these anyway — the explicit SETs keep
-- the cleanup readable and correct even if read in isolation.
update public.diary_entries set
  appid = null, game_name = '(deleted)', cover_url = null,
  rating = 0, review = '', finished_at = '', replay = false,
  favorite = false, hours_played = null, lists = '[]'::jsonb,
  platform = null, igdb_id = null, external_media_url = null
where deleted_at is not null
  and (game_name <> '(deleted)' or appid is not null
    or cover_url is not null or rating <> 0 or review <> ''
    or finished_at <> '' or replay or favorite
    or hours_played is not null or lists <> '[]'::jsonb
    or platform is not null or igdb_id is not null
    or external_media_url is not null);
update public.shelf_items set
  appid = null, game_name = '(deleted)', cover_url = null,
  shelf_status = 'want', platform = null, igdb_id = null
where deleted_at is not null
  and (game_name <> '(deleted)' or appid is not null
    or cover_url is not null or shelf_status <> 'want'
    or platform is not null or igdb_id is not null);

-- Purge scan support, same shape as entries_deleted_at_idx (008).
create index if not exists diary_entries_deleted_at_idx
  on public.diary_entries (deleted_at)
  where deleted_at is not null;
create index if not exists shelf_items_deleted_at_idx
  on public.shelf_items (deleted_at)
  where deleted_at is not null;

-- Hard-delete sync tombstones after 90 days. Service role only;
-- called by the purge-deleted-entries Edge Function on the same
-- schedule as the shared-entries purge. Bounded batches (500 per
-- table per run) so one run never becomes a table-wide delete.
-- 90 days is the resurrection tradeoff: a device offline longer
-- than that still holds the live row locally and will re-push it
-- on its next sync, so the entry reappears (content intact on
-- that device, deleted again in one tap). Shorter would resurrect
-- sooner; forever is what this migration exists to end. The
-- content itself is already gone from day one — this only bounds
-- how long the empty tombstone shell is kept.
create or replace function public.purge_expired_sync_tombstones()
returns table (diary_deleted integer, shelf_deleted integer)
language plpgsql security definer set search_path = '' as $$
begin
  with expired as (
    select owner, id from public.diary_entries
    where deleted_at < now() - interval '90 days'
    order by deleted_at
    limit 500
  ), gone as (
    delete from public.diary_entries d
    using expired e
    where d.owner = e.owner and d.id = e.id
    returning 1
  )
  select count(*)::int into diary_deleted from gone;
  with expired as (
    select owner, id from public.shelf_items
    where deleted_at < now() - interval '90 days'
    order by deleted_at
    limit 500
  ), gone as (
    delete from public.shelf_items s
    using expired e
    where s.owner = e.owner and s.id = e.id
    returning 1
  )
  select count(*)::int into shelf_deleted from gone;
  return next;
end $$;
revoke execute on function public.purge_expired_sync_tombstones()
  from public, anon, authenticated;
grant execute on function public.purge_expired_sync_tombstones()
  to service_role;

-- ------------------------------------------------------------------
-- 2. updated_at guard: no stale sync writes
-- ------------------------------------------------------------------
-- Insert is unguarded (a new row has nothing to regress). The
-- client already filters pushes to rows newer than the server's,
-- so in normal operation this only fires on a race (another
-- device synced between fetch and push) or a crafted call; the
-- batch fails, the next sync refetches and the stale row is
-- filtered out client-side. Rejecting beats silently keeping the
-- old row: the caller learns its write did not land.
create or replace function public.guard_sync_updated_at() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.updated_at < old.updated_at then
    raise exception 'stale sync update rejected';
  end if;
  return new;
end $$;
revoke execute on function public.guard_sync_updated_at()
  from public, anon, authenticated;
drop trigger if exists diary_entries_guard_updated_at on public.diary_entries;
create trigger diary_entries_guard_updated_at before update
  on public.diary_entries
  for each row execute function public.guard_sync_updated_at();
drop trigger if exists shelf_items_guard_updated_at on public.shelf_items;
create trigger shelf_items_guard_updated_at before update
  on public.shelf_items
  for each row execute function public.guard_sync_updated_at();

-- ------------------------------------------------------------------
-- 3. Pending requests do not expose the target profile
-- ------------------------------------------------------------------
drop policy if exists profile_read on public.profiles;
create policy profile_read on public.profiles for select to authenticated
  using (
    id = auth.uid()
    or exists (select 1 from public.friendships f
      where (f.status = 'accepted'
          and auth.uid() in (f.requester, f.addressee)
          and profiles.id in (f.requester, f.addressee))
        or (f.status = 'pending'
          and f.addressee = auth.uid()
          and f.requester = profiles.id)));

-- ------------------------------------------------------------------
-- 4. Friend-request quota ledger (deleting a request no longer
--    resets the daily quota)
-- ------------------------------------------------------------------
-- Append-only from the user's side: RLS on, no policies, no
-- grants. Only the quota trigger (security definer) writes here,
-- and it prunes the caller's own events older than a day on each
-- request, so the table holds at most a day of requests per
-- active user. Account deletion cascades the rows away.
create table if not exists public.friend_request_events (
  requester uuid not null references public.profiles on delete cascade,
  created_at timestamptz not null default now()
);
create index if not exists friend_request_events_requester_idx
  on public.friend_request_events (requester, created_at);
alter table public.friend_request_events enable row level security;
revoke all on public.friend_request_events from anon, authenticated;

-- Backfill from the rows the old quota counted, so running this
-- migration does not hand everyone a fresh 50. Guarded on an
-- empty ledger so a re-run does not double-count. (friendships
-- created_at defaults to the 013 run for older rows, so some
-- long-standing friendships count as recent for one day — that
-- is exactly what the old quota already did.)
insert into public.friend_request_events (requester, created_at)
select requester, created_at from public.friendships
where created_at > now() - interval '1 day'
  and not exists (select 1 from public.friend_request_events);

-- Same function as 013, with the friendships branch counting the
-- ledger instead of live rows. The advisory lock serializes
-- concurrent requests from one user so two parallel inserts
-- cannot both pass at 49. Trigger order helps too:
-- friendships_not_blocked (010) sorts before friendships_quota,
-- so a blocked request never reaches the ledger; and if the
-- friendships insert itself then fails, the whole statement —
-- ledger row included — rolls back.
create or replace function public.guard_quota() returns trigger
language plpgsql security definer set search_path = '' as $$
declare n bigint;
begin
  if tg_table_name = 'entries' then
    -- Upsert re-share of an existing row is an update, not growth.
    if exists (select 1 from public.entries
               where owner = new.owner and id = new.id) then
      return new;
    end if;
    select count(*) into n from public.entries where owner = new.owner;
    if n >= 10000 then raise exception 'entry quota reached'; end if;
  elsif tg_table_name = 'friendships' then
    perform pg_advisory_xact_lock(
      hashtext('friend_request_quota:' || new.requester::text));
    delete from public.friend_request_events
      where requester = new.requester
        and created_at <= now() - interval '1 day';
    select count(*) into n from public.friend_request_events
      where requester = new.requester
        and created_at > now() - interval '1 day';
    if n >= 50 then raise exception 'friend request quota reached'; end if;
    insert into public.friend_request_events (requester)
      values (new.requester);
  elsif tg_table_name = 'reports' then
    select count(*) into n from public.reports
      where reporter = new.reporter
        and created_at > now() - interval '1 day';
    if n >= 20 then raise exception 'report quota reached'; end if;
  elsif tg_table_name = 'game_wants' then
    if exists (select 1 from public.game_wants
               where owner = new.owner and igdb_id = new.igdb_id) then
      return new;
    end if;
    select count(*) into n from public.game_wants where owner = new.owner;
    if n >= 1000 then raise exception 'game want quota reached'; end if;
  end if;
  return new;
end $$;
revoke execute on function public.guard_quota()
  from public, anon, authenticated;
