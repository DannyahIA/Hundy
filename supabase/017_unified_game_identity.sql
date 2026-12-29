-- Run once, after 016_favorite_position.sql. Unified game
-- identity (Dan, 2026-12-29): a game carries BOTH ids when known
-- -- steam_appid (preferred: Steam cover, installed state and
-- the store catalog key on it) and igdb_id (the any-platform
-- catalog identity). The game page aggregates by either, so a
-- Steam game finally has a page with community average/reviews
-- and an IGDB pick that maps to Steam joins the same page
-- instead of splitting the community in two.
--
-- Compatibility, on purpose:
--   * The legacy `appid` column stays. Old clients keep writing
--     it; a trigger mirrors appid <-> steam_appid both ways, so
--     either spelling lands in both columns and nothing already
--     stored is lost or rewritten except the backfill below.
--   * game_stats(bigint) from 013 stays for old clients.
--     game_stats_v2(steam, igdb) is the unified aggregate:
--     rows matching EITHER id, latest public rating per person,
--     so a person who shared once from Steam and once from the
--     catalog still counts once.
--   * game_wants learns steam_appid and its igdb_id becomes
--     nullable: a public want/playing mark needs at least one
--     id, Steam preferred. Existing rows keep working; the
--     (owner, igdb_id) primary key becomes two unique indexes
--     (nulls never collide in Postgres), so upsert by either id
--     deduplicates against a row that carries both.
--   * Until this runs, the client strips steam_appid on write
--     retries and the game page falls back to the 013 aggregate
--     (IGDB) or names this file (Steam-only average).
--
-- Safe to re-run: every step is idempotent (add column if not
-- exists, backfill only where null, drop-then-add constraints,
-- create or replace functions, indexes if not exists, PK swap
-- keyed on the actual PK columns). If a first attempt failed
-- partway -- whether the editor rolled it all back or applied
-- the statements before the error -- just run this whole file
-- again; nothing already applied breaks, and no row is deleted.

-- ------------------------------------------------------------------
-- steam_appid columns + backfill from the legacy appid.
-- ------------------------------------------------------------------
alter table public.entries add column if not exists steam_appid bigint
  check (steam_appid is null or steam_appid > 0);
alter table public.diary_entries add column if not exists steam_appid bigint
  check (steam_appid is null or steam_appid > 0);
alter table public.shelf_items add column if not exists steam_appid bigint
  check (steam_appid is null or steam_appid > 0);
alter table public.profile_favorites add column if not exists steam_appid bigint
  check (steam_appid is null or steam_appid > 0);

update public.entries set steam_appid = appid
  where steam_appid is null and appid is not null and appid > 0;
update public.diary_entries set steam_appid = appid
  where steam_appid is null and appid is not null and appid > 0;
update public.shelf_items set steam_appid = appid
  where steam_appid is null and appid is not null and appid > 0;
update public.profile_favorites set steam_appid = appid
  where steam_appid is null and appid is not null and appid > 0;

-- Mirror trigger: whichever spelling a client writes, both
-- columns agree. steam_appid wins when both arrive and differ
-- (it is the canonical name now); a non-positive value is
-- treated as absent rather than stored. Trigger name starts
-- with "aaa_" so it fires before the 014 tombstone-clear
-- triggers (BEFORE triggers run alphabetically), which then
-- null both spellings on a deleted sync row.
create or replace function public.sync_steam_appid() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.steam_appid is not null and new.steam_appid <= 0 then
    new.steam_appid := null;
  end if;
  if new.appid is not null and new.appid <= 0 then
    new.appid := null;
  end if;
  new.steam_appid := coalesce(new.steam_appid, new.appid);
  new.appid := new.steam_appid;
  return new;
end $$;
revoke execute on function public.sync_steam_appid()
  from public, anon, authenticated;

drop trigger if exists aaa_steam_appid_sync on public.entries;
create trigger aaa_steam_appid_sync before insert or update
  on public.entries
  for each row execute function public.sync_steam_appid();
drop trigger if exists aaa_steam_appid_sync on public.diary_entries;
create trigger aaa_steam_appid_sync before insert or update
  on public.diary_entries
  for each row execute function public.sync_steam_appid();
drop trigger if exists aaa_steam_appid_sync on public.shelf_items;
create trigger aaa_steam_appid_sync before insert or update
  on public.shelf_items
  for each row execute function public.sync_steam_appid();
drop trigger if exists aaa_steam_appid_sync on public.profile_favorites;
create trigger aaa_steam_appid_sync before insert or update
  on public.profile_favorites
  for each row execute function public.sync_steam_appid();

-- Tombstones must not keep the new spelling either (014). The
-- function is replaced wholesale, same body plus steam_appid.
create or replace function public.clear_sync_tombstone() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.deleted_at is null then
    return new;
  end if;
  if tg_table_name = 'diary_entries' then
    new.appid := null;
    new.steam_appid := null;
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
    -- favorite_position (016) deliberately untouched: referencing
    -- it here would break tombstones on a database where 016 has
    -- not run yet, and a bare rank carries no user content.
  elsif tg_table_name = 'shelf_items' then
    new.appid := null;
    new.steam_appid := null;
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

create index if not exists entries_steam_public_idx
  on public.entries (steam_appid, updated_at desc)
  where steam_appid is not null and visibility = 'public'
    and deleted_at is null;
create index if not exists entries_steam_idx
  on public.entries (steam_appid)
  where steam_appid is not null and deleted_at is null;
create index if not exists diary_entries_steam_idx
  on public.diary_entries (owner, steam_appid)
  where steam_appid is not null;
create index if not exists shelf_items_steam_idx
  on public.shelf_items (owner, steam_appid)
  where steam_appid is not null;

-- ------------------------------------------------------------------
-- game_wants: either id, Steam preferred.
--
-- ORDER MATTERS here (first version of this file got it wrong
-- and died with 42P16 "column igdb_id is in a primary key"):
-- igdb_id is half of the 013 primary key (owner, igdb_id), and
-- Postgres refuses to drop NOT NULL from a PK column. So the
-- sequence is: add the surrogate id, swap the PK onto it, and
-- only then make igdb_id nullable.
-- ------------------------------------------------------------------

-- 1. New columns. The backfill + set default/not null also heal
--    a partial first attempt where id exists but is nullable.
alter table public.game_wants add column if not exists steam_appid bigint
  check (steam_appid is null or steam_appid > 0);
alter table public.game_wants add column if not exists id uuid
  not null default gen_random_uuid();
update public.game_wants set id = gen_random_uuid() where id is null;
alter table public.game_wants
  alter column id set default gen_random_uuid();
alter table public.game_wants alter column id set not null;

-- 2. Swap the (owner, igdb_id) primary key for the surrogate
--    key. Keyed on the actual PK columns, not the constraint
--    name, so a re-run after any partial state converges:
--    legacy PK -> dropped and replaced; PK already on (id),
--    whatever its name -> kept; no PK -> created. No foreign
--    key references game_wants, so dropping the PK is safe,
--    and no row is touched.
do $$
declare
  pk_name text;
  pk_cols text[];
begin
  select c.conname,
    (select array_agg(a.attname::text)
     from pg_attribute a
     where a.attrelid = c.conrelid and a.attnum = any(c.conkey))
    into pk_name, pk_cols
  from pg_constraint c
  where c.conrelid = 'public.game_wants'::regclass
    and c.contype = 'p';
  if pk_name is not null and pk_cols <> array['id'] then
    execute format('alter table public.game_wants drop constraint %I',
      pk_name);
    pk_name := null;
  end if;
  if pk_name is null then
    alter table public.game_wants
      add constraint game_wants_pkey_id primary key (id);
  end if;
end $$;

-- 3. Only now, with igdb_id out of the PK, may it go nullable.
--    owner stays not null (stated explicitly because dropping
--    a PK does not clear NOT NULL, and we want it kept).
alter table public.game_wants alter column igdb_id drop not null;
alter table public.game_wants alter column owner set not null;
alter table public.game_wants
  drop constraint if exists game_wants_igdb_id_check;
alter table public.game_wants
  add constraint game_wants_igdb_id_check
  check (igdb_id is null or igdb_id > 0);
alter table public.game_wants
  drop constraint if exists game_wants_has_identity;
alter table public.game_wants
  add constraint game_wants_has_identity
  check (steam_appid is not null or igdb_id is not null);

-- 4. One unique index per identity (below). A row carrying both
--    ids blocks a second row for the same person under either
--    spelling; nulls never collide, so Steam-only and IGDB-only
--    rows coexist. These are also the on_conflict targets the
--    client upserts against, so they must stay non-partial.

create unique index if not exists game_wants_owner_steam_uidx
  on public.game_wants (owner, steam_appid);
create unique index if not exists game_wants_owner_igdb_uidx
  on public.game_wants (owner, igdb_id);
create index if not exists game_wants_steam_idx
  on public.game_wants (steam_appid, mark);

-- Quota guard (013/014) keyed on igdb_id alone: an upsert that
-- only carries steam_appid would count as growth every time.
-- Same function, identity-aware existence check.
create or replace function public.guard_quota() returns trigger
language plpgsql security definer set search_path = '' as $$
declare n bigint;
begin
  if tg_table_name = 'entries' then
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
    if exists (select 1 from public.game_wants w
               where w.owner = new.owner
                 and ((new.steam_appid is not null
                       and w.steam_appid = new.steam_appid)
                   or (new.igdb_id is not null
                       and w.igdb_id = new.igdb_id))) then
      return new;
    end if;
    select count(*) into n from public.game_wants where owner = new.owner;
    if n >= 1000 then raise exception 'game want quota reached'; end if;
  end if;
  return new;
end $$;
revoke execute on function public.guard_quota()
  from public, anon, authenticated;

-- ------------------------------------------------------------------
-- Unified aggregate. Same privacy rules as 013: PUBLIC shared
-- entries only, blocked pairs out, average null until 3 people,
-- latest rating per person across BOTH identities, want/playing
-- counts are distinct people (a mark carrying both ids, or two
-- legacy rows merged by identity, still counts once).
-- ------------------------------------------------------------------
create or replace function public.game_stats_v2(
  p_steam_appid bigint,
  p_igdb_id bigint
)
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  result jsonb;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if (p_steam_appid is null or p_steam_appid <= 0)
     and (p_igdb_id is null or p_igdb_id <= 0) then
    raise exception 'invalid game';
  end if;
  with latest as (
    select distinct on (e.owner)
      e.owner, e.rating, e.review, e.game_name, e.cover_url,
      e.steam_appid, e.igdb_id, e.updated_at
    from public.entries e
    where ((p_steam_appid is not null and p_steam_appid > 0
            and e.steam_appid = p_steam_appid)
        or (p_igdb_id is not null and p_igdb_id > 0
            and e.igdb_id = p_igdb_id))
      and e.visibility = 'public'
      and e.deleted_at is null
      and not public.is_blocked(e.owner)
    order by e.owner, e.updated_at desc
  ),
  dist as (
    select least(10, floor(rating))::int as bucket, count(*)::int as n
    from latest group by 1
  ),
  marks as (
    select distinct on (w.owner) w.owner, w.mark
    from public.game_wants w
    where ((p_steam_appid is not null and p_steam_appid > 0
            and w.steam_appid = p_steam_appid)
        or (p_igdb_id is not null and p_igdb_id > 0
            and w.igdb_id = p_igdb_id))
      and not public.is_blocked(w.owner)
    order by w.owner,
      -- Steam-keyed row wins if a legacy pair ever coexists.
      (w.steam_appid is not null) desc,
      w.updated_at desc
  )
  select jsonb_build_object(
    'steam_appid', p_steam_appid,
    'igdb_id', p_igdb_id,
    'game_name', (select game_name from latest
                  order by updated_at desc limit 1),
    'cover_url', (select cover_url from latest
                  where cover_url is not null
                  order by updated_at desc limit 1),
    'finished_people', (select count(*)::int from latest),
    'ratings_count', (select count(*)::int from latest),
    'average', case when (select count(*) from latest) >= 3
      then (select round(avg(least(rating, 10)), 1) from latest)
      else null end,
    'distribution', coalesce(
      (select jsonb_object_agg(bucket::text, n) from dist), '{}'::jsonb),
    'reviews_count', (select count(*)::int from latest
                      where char_length(trim(review)) > 0),
    'want_count', (select count(*)::int from marks where mark = 'want'),
    'playing_count',
      (select count(*)::int from marks where mark = 'playing'),
    'my_mark', (select mark from marks where owner = auth.uid())
  ) into result;
  return result;
end $$;
revoke execute on function public.game_stats_v2(bigint, bigint)
  from public, anon;
grant execute on function public.game_stats_v2(bigint, bigint)
  to authenticated;

-- Verification (read-only; the SQL editor shows this row).
-- Expected: game_wants_pkey_id | YES | true
select
  (select conname from pg_constraint
   where conrelid = 'public.game_wants'::regclass
     and contype = 'p') as game_wants_pk,
  (select is_nullable from information_schema.columns
   where table_schema = 'public' and table_name = 'game_wants'
     and column_name = 'igdb_id') as igdb_id_nullable,
  exists (select 1 from pg_proc
          where pronamespace = 'public'::regnamespace
            and proname = 'game_stats_v2') as game_stats_v2_exists;
