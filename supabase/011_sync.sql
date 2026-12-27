-- Account sync (2026-12-27): the diary and the shelf follow the
-- account across devices. These tables are PRIVATE — owner-only
-- RLS, no friend/public read. Sharing stays in public.entries
-- with its own visibility rules; syncing never publishes anything.
--
-- What syncs: diary metadata (game, cover URL, rating, review,
-- finished date, replay/favorite/hours/lists) and shelf rows
-- (game, cover URL, status). What never syncs: clip and
-- screenshot files or their local paths — media stays on the
-- device that captured it, so an entry synced to another PC
-- simply has no clip there.
--
-- Merge rule (client, src/sync.js + core merge_remote):
-- last-write-wins on updated_at, tombstones (deleted_at) for
-- deletes. Rows are keyed (owner, id) with the id generated on
-- the device that created the row.

create table if not exists public.diary_entries (
  owner uuid not null default auth.uid() references public.profiles on delete cascade,
  id text not null check (char_length(id) <= 64),
  appid bigint,
  game_name text not null check (char_length(game_name) <= 200),
  cover_url text check (cover_url is null or char_length(cover_url) <= 1024),
  rating numeric(3,1) not null check (rating between 0 and 10 or rating = 11),
  review text not null default '' check (char_length(review) <= 4000),
  finished_at text not null check (char_length(finished_at) <= 40),
  replay boolean not null default false,
  favorite boolean not null default false,
  hours_played numeric(6,1) check (hours_played is null or hours_played > 0),
  lists jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  primary key (owner, id)
);

create table if not exists public.shelf_items (
  owner uuid not null default auth.uid() references public.profiles on delete cascade,
  id text not null check (char_length(id) <= 64),
  appid bigint,
  game_name text not null check (char_length(game_name) <= 200),
  cover_url text check (cover_url is null or char_length(cover_url) <= 1024),
  shelf_status text not null default 'want'
    check (shelf_status in ('want', 'playing', 'abandoned')),
  added_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  primary key (owner, id)
);

alter table public.diary_entries enable row level security;
alter table public.shelf_items enable row level security;

drop policy if exists diary_sync_own on public.diary_entries;
create policy diary_sync_own on public.diary_entries for all to authenticated
  using (owner = auth.uid()) with check (owner = auth.uid());

drop policy if exists shelf_sync_own on public.shelf_items;
create policy shelf_sync_own on public.shelf_items for all to authenticated
  using (owner = auth.uid()) with check (owner = auth.uid());

revoke all on public.diary_entries, public.shelf_items from anon, authenticated;
grant select, insert, update, delete
  on public.diary_entries, public.shelf_items to authenticated;
