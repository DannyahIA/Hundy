-- Run once, after 017_unified_game_identity.sql. Shared hours +
-- finished date (Dan, 2026-12-29): the diary always had
-- hours_played/finished_at, and the public profile already summed
-- entries.hours_played and read entries.finished_at -- but the
-- shared copy never carried either field, so community hours
-- showed 0 and shared endings had no finished date. These two
-- columns close that gap.
--
-- Privacy, on purpose:
--   * The columns live on public.entries, the already-shared row,
--     under the exact same visibility/RLS as the rest of the post
--     (friends see friends posts, any signed-in user sees public
--     posts, soft-deleted rows are owner-only). No new policy or
--     grant is needed: the table-level grant to authenticated
--     from schema.sql already covers new columns.
--   * There is deliberately NO SQL backfill from the private
--     diary_entries sync table. Copying private sync data into
--     shared rows server-side would publish fields for entries
--     the owner may have unshared or never shared. Instead the
--     client, once per session, fills nulls only on rows that
--     are already shared, from the local diary entry with the
--     same id, guarded by the row's current visibility -- the
--     audience never changes and nothing private is republished.
--   * Sharing stays the explicit action: private/offline entries
--     send nothing, exactly as before.
--
-- Types mirror the client/core: hours_played numeric(6,1) like
-- the private sync column (011), bounded to the core's
-- 0 < hours <= 10000; finished_at text like the sync column,
-- because the diary stores a calendar day (YYYY-MM-DD, optional
-- THH:MM:SS(.fff)(Z|offset) for older rows), not an instant --
-- a timestamptz would shift the day across timezones. The check
-- bounds the shape/length; the client validates the real
-- calendar date before sending.
--
-- Until this runs: share strips hours_played/finished_at, names
-- this file in the share note, and otherwise works as before;
-- the client backfill logs a named console warning and skips.
--
-- Safe to re-run: add column if not exists, drop-then-add named
-- constraints, create or replace the touch function, drop-then-
-- create its trigger. Nothing is deleted and no row is rewritten.

alter table public.entries add column if not exists hours_played numeric(6,1);
alter table public.entries add column if not exists finished_at text;

alter table public.entries
  drop constraint if exists entries_hours_played_range;
alter table public.entries add constraint entries_hours_played_range
  check (hours_played is null
    or (hours_played > 0 and hours_played <= 10000));

alter table public.entries
  drop constraint if exists entries_finished_at_shape;
alter table public.entries add constraint entries_finished_at_shape
  check (finished_at is null or (
    char_length(finished_at) <= 40
    and finished_at ~ '^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})?)?$'));

-- The client backfill PATCHes only hours_played/finished_at on
-- rows shared before this migration. entries_touch (013) stamps
-- updated_at = now() on every update, which would resurface
-- every old post at the top of the feed as "just now". So: an
-- update that changes nothing except hours_played/finished_at
-- (and updated_at itself) keeps the original updated_at. Any
-- other change -- re-share with a new review, soft delete,
-- restore -- still bumps, exactly as before. The comparison is
-- whole-row jsonb minus those keys, so columns added later are
-- covered automatically. This function is shared with the
-- discord_links/game_wants touch triggers (013); those tables
-- have no hours/finished keys, so for them this only means a
-- no-op update no longer bumps. Run order matters: 013 replaces
-- this function wholesale, so 018 must stay after it.
create or replace function public.touch_updated_at() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE'
     and (to_jsonb(new) - 'hours_played' - 'finished_at' - 'updated_at')
       = (to_jsonb(old) - 'hours_played' - 'finished_at' - 'updated_at') then
    new.updated_at := old.updated_at;
    return new;
  end if;
  new.updated_at := now();
  return new;
end $$;
revoke execute on function public.touch_updated_at()
  from public, anon, authenticated;

drop trigger if exists entries_touch on public.entries;
create trigger entries_touch before insert or update on public.entries
  for each row execute function public.touch_updated_at();

-- Verification (read-only; the SQL editor shows these rows).
-- Expected: finished_at | text | (null) | (null) | YES
--           hours_played | numeric | 6 | 1 | YES
select column_name, data_type, numeric_precision, numeric_scale,
  is_nullable
from information_schema.columns
where table_schema = 'public' and table_name = 'entries'
  and column_name in ('hours_played', 'finished_at')
order by column_name;
