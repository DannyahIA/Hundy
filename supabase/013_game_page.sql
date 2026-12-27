-- Run after 012_discord_bot_media.sql. Letterboxd layer, slice 1
-- (Dan, 2026-12-27): stable game identity + the game page.
--
-- What this enables (docs/SECURITY.md has the threat model):
--   * igdb_id on entries (shared), diary_entries/shelf_items
--     (private sync) and profile_favorites: the catalog identity
--     the game page aggregates on. Nullable forever — Steam and
--     manual entries simply have no game page until matched.
--   * entries.cover_url: shared posts finally carry their cover,
--     so feed/game page can render art. Host-allowlisted in the
--     check below, not just https: a cover_url is other people's
--     data rendered in your webview.
--   * game_wants: the ONLY want/playing signal that feeds public
--     counts. It is written by an explicit button on the game
--     page ("I want to play this — counted publicly"), never by
--     sync. The private shelf (shelf_items) stays owner-only and
--     is never read by any aggregate. Rows are owner-readable
--     only; everyone else sees counts through game_stats().
--   * game_stats(igdb_id): community aggregates computed from
--     explicitly PUBLIC shared entries only (visibility='public',
--     not soft-deleted, blocked pairs excluded). Friends-only
--     posts never feed the average; the client shows friends'
--     ratings separately, through normal RLS. The average is
--     null until 3 people rated — no one-person "average".
--     Ratings use each person's latest public entry for the game
--     (replays do not inflate), capped at 10 for the mean (the
--     11 score still counts in the top histogram bucket).
--
-- Until this runs: sharing/sync strip igdb_id/cover_url and keep
-- working; the game page names this file instead of breaking.
--
-- NOTE for whoever consolidates: fold 012 + this file into the
-- reset script (schema.sql) at the next consolidation.

alter table public.entries add column if not exists igdb_id bigint
  check (igdb_id is null or igdb_id > 0);
alter table public.diary_entries add column if not exists igdb_id bigint
  check (igdb_id is null or igdb_id > 0);
alter table public.shelf_items add column if not exists igdb_id bigint
  check (igdb_id is null or igdb_id > 0);
alter table public.profile_favorites add column if not exists igdb_id bigint
  check (igdb_id is null or igdb_id > 0);

-- Cover art hosts are the CDNs the app CSP already allows. The
-- client re-validates before <img> (defense in depth); this check
-- stops a direct-REST write from storing anything else at all.
alter table public.entries add column if not exists cover_url text
  check (cover_url is null or (
    char_length(cover_url) <= 1024
    and cover_url ~ '^https://(cdn\.cloudflare\.steamstatic\.com|shared\.akamai\.steamstatic\.com|images\.igdb\.com)/'));

-- Same allowlist retrofitted onto avatar/favorite covers. NOT
-- VALID: existing rows are not re-checked (the migration must not
-- fail on history), every new write is.
alter table public.profiles
  drop constraint if exists profiles_avatar_url_host;
alter table public.profiles add constraint profiles_avatar_url_host
  check (avatar_url is null
    or avatar_url ~ '^https://cdn\.discordapp\.com/') not valid;
alter table public.profile_favorites
  drop constraint if exists favorites_cover_url_host;
alter table public.profile_favorites add constraint favorites_cover_url_host
  check (cover_url is null or cover_url ~
    '^https://(cdn\.cloudflare\.steamstatic\.com|shared\.akamai\.steamstatic\.com|images\.igdb\.com)/')
  not valid;

create index if not exists entries_igdb_public_idx
  on public.entries (igdb_id, updated_at desc)
  where igdb_id is not null and visibility = 'public' and deleted_at is null;
create index if not exists entries_igdb_idx
  on public.entries (igdb_id)
  where igdb_id is not null and deleted_at is null;
create index if not exists diary_entries_igdb_idx
  on public.diary_entries (owner, igdb_id) where igdb_id is not null;
create index if not exists shelf_items_igdb_idx
  on public.shelf_items (owner, igdb_id) where igdb_id is not null;

create table if not exists public.game_wants (
  owner uuid not null default auth.uid()
    references public.profiles on delete cascade,
  igdb_id bigint not null check (igdb_id > 0),
  mark text not null check (mark in ('want', 'playing')),
  game_name text not null check (char_length(game_name) between 1 and 200),
  updated_at timestamptz not null default now(),
  primary key (owner, igdb_id)
);
create index if not exists game_wants_igdb_idx
  on public.game_wants (igdb_id, mark);

alter table public.game_wants enable row level security;
-- Owner-only rows. Public visibility is counts-only, via the RPC.
drop policy if exists game_wants_own on public.game_wants;
create policy game_wants_own on public.game_wants for all to authenticated
  using (owner = auth.uid()) with check (owner = auth.uid());
revoke all on public.game_wants from anon, authenticated;
grant select, insert, update, delete on public.game_wants to authenticated;

-- Community aggregates for one game. Security definer because the
-- counts must span public posters the caller may not otherwise
-- list; it returns aggregates only, never rows, and only over
-- public entries + explicit game_wants. search_path pinned,
-- every reference schema-qualified, caller must be signed in.
create or replace function public.game_stats(p_igdb_id bigint)
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  result jsonb;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if p_igdb_id is null or p_igdb_id <= 0 then
    raise exception 'invalid game';
  end if;
  with latest as (
    select distinct on (e.owner)
      e.owner, e.rating, e.review, e.game_name, e.cover_url, e.updated_at
    from public.entries e
    where e.igdb_id = p_igdb_id
      and e.visibility = 'public'
      and e.deleted_at is null
      and not public.is_blocked(e.owner)
    order by e.owner, e.updated_at desc
  ),
  dist as (
    select least(10, floor(rating))::int as bucket, count(*)::int as n
    from latest group by 1
  )
  select jsonb_build_object(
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
    'want_count', (select count(*)::int from public.game_wants w
                   where w.igdb_id = p_igdb_id and w.mark = 'want'
                     and not public.is_blocked(w.owner)),
    'playing_count', (select count(*)::int from public.game_wants w
                      where w.igdb_id = p_igdb_id and w.mark = 'playing'
                        and not public.is_blocked(w.owner)),
    'my_mark', (select mark from public.game_wants w
                where w.igdb_id = p_igdb_id and w.owner = auth.uid())
  ) into result;
  return result;
end $$;
revoke execute on function public.game_stats(bigint) from public, anon;
grant execute on function public.game_stats(bigint) to authenticated;

-- ------------------------------------------------------------------
-- Security hardening from the 2026-12-27 audit (docs/SECURITY.md).
-- Same migration on purpose: Dan runs one file, the beta gets the
-- game page and the fixes together.
-- ------------------------------------------------------------------

-- H1: discord_links creation is service-role only (the link-code
-- proof in discord-interactions). The app only lists links and
-- unlinks via active=false; it must never insert/retarget a link
-- to a guild/channel it did not prove control of.
revoke insert, update, delete on public.discord_links from authenticated;
grant update (active) on public.discord_links to authenticated;

create or replace function public.touch_updated_at() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;
revoke execute on function public.touch_updated_at()
  from public, anon, authenticated;
drop trigger if exists discord_links_touch on public.discord_links;
create trigger discord_links_touch before update on public.discord_links
  for each row execute function public.touch_updated_at();

-- M2: entries.updated_at is server time. A client-set future
-- timestamp must not pin a post to the top of Community forever.
drop trigger if exists entries_touch on public.entries;
create trigger entries_touch before insert or update on public.entries
  for each row execute function public.touch_updated_at();

-- Sync stamps stay client time (last-write-wins across devices)
-- but clamped: a clock set to year 9999 must not win every merge.
create or replace function public.clamp_sync_stamp() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.updated_at > now() + interval '5 minutes' then
    new.updated_at := now();
  end if;
  return new;
end $$;
revoke execute on function public.clamp_sync_stamp()
  from public, anon, authenticated;
drop trigger if exists diary_entries_clamp on public.diary_entries;
create trigger diary_entries_clamp before insert or update
  on public.diary_entries
  for each row execute function public.clamp_sync_stamp();
drop trigger if exists shelf_items_clamp on public.shelf_items;
create trigger shelf_items_clamp before insert or update
  on public.shelf_items
  for each row execute function public.clamp_sync_stamp();
drop trigger if exists game_wants_touch on public.game_wants;
create trigger game_wants_touch before insert or update
  on public.game_wants
  for each row execute function public.touch_updated_at();

-- M5: link codes expire in 15 minutes because the server says so,
-- and nobody holds more than 3 live codes.
create or replace function public.guard_link_code() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.discord_link_codes
    where owner = new.owner and expires_at <= now();
  if (select count(*) from public.discord_link_codes
      where owner = new.owner and expires_at > now()) >= 3 then
    raise exception 'too many active link codes';
  end if;
  new.created_at := now();
  new.expires_at := now() + interval '15 minutes';
  return new;
end $$;
revoke execute on function public.guard_link_code()
  from public, anon, authenticated;
drop trigger if exists discord_link_codes_guard on public.discord_link_codes;
create trigger discord_link_codes_guard before insert
  on public.discord_link_codes
  for each row execute function public.guard_link_code();

-- M6: blocking covers media, kudos and profiles too, not only the
-- entry row. Restrictive policies stack on every allow policy.
drop policy if exists storage_blocked on storage.objects;
create policy storage_blocked on storage.objects
  as restrictive for select to authenticated
  using (
    bucket_id not in ('clips', 'screenshots')
    or (storage.foldername(name))[1] !~ '^[0-9a-f-]{36}$'
    or not public.is_blocked(((storage.foldername(name))[1])::uuid));
drop policy if exists kudos_blocked_read on public.kudos;
create policy kudos_blocked_read on public.kudos
  as restrictive for select to authenticated
  using (not public.is_blocked(entry_owner)
     and not public.is_blocked(giver));
drop policy if exists profiles_blocked on public.profiles;
create policy profiles_blocked on public.profiles
  as restrictive for select to authenticated
  using (id = auth.uid() or not public.is_blocked(id));

-- M4: friend_code is a secret, not profile decoration. Column
-- grant hides it from every select; the owner reads/rotates it
-- through RPCs only.
revoke select on public.profiles from authenticated;
grant select (id, username, display_name, avatar_url)
  on public.profiles to authenticated;
create or replace function public.my_friend_code() returns text
language sql stable security definer set search_path = '' as $$
  select friend_code from public.profiles where id = auth.uid()
$$;
revoke execute on function public.my_friend_code() from public, anon;
grant execute on function public.my_friend_code() to authenticated;
create or replace function public.rotate_friend_code() returns text
language plpgsql security definer set search_path = '' as $$
declare code text;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  update public.profiles
    set friend_code = substr(replace(gen_random_uuid()::text, '-', ''), 1, 12)
    where id = auth.uid()
    returning friend_code into code;
  return code;
end $$;
revoke execute on function public.rotate_friend_code() from public, anon;
grant execute on function public.rotate_friend_code() to authenticated;

-- M7: owners can read their own reports (privacy export).
drop policy if exists reports_own_read on public.reports;
create policy reports_own_read on public.reports
  for select to authenticated using (reporter = auth.uid());
grant select on public.reports to authenticated;

-- M1 (partial): cheap per-user quotas. Storage-byte quotas and
-- dashboard Auth limits stay launch work (docs/SECURITY.md).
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
    select count(*) into n from public.friendships
      where requester = new.requester
        and created_at > now() - interval '1 day';
    if n >= 50 then raise exception 'friend request quota reached'; end if;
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
-- friendships/reports need created_at for the daily quotas.
alter table public.friendships add column if not exists created_at
  timestamptz not null default now();
drop trigger if exists entries_quota on public.entries;
create trigger entries_quota before insert on public.entries
  for each row execute function public.guard_quota();
drop trigger if exists friendships_quota on public.friendships;
create trigger friendships_quota before insert on public.friendships
  for each row execute function public.guard_quota();
drop trigger if exists reports_quota on public.reports;
create trigger reports_quota before insert on public.reports
  for each row execute function public.guard_quota();
drop trigger if exists game_wants_quota on public.game_wants;
create trigger game_wants_quota before insert on public.game_wants
  for each row execute function public.guard_quota();

-- L6: bound the sync lists blob; external media hosts in the DB,
-- not only in the client parser.
alter table public.diary_entries
  drop constraint if exists diary_entries_lists_size;
alter table public.diary_entries add constraint diary_entries_lists_size
  check (pg_column_size(lists) <= 8192) not valid;
alter table public.entries
  drop constraint if exists entries_external_media_host;
alter table public.entries add constraint entries_external_media_host
  check (external_media_url is null or external_media_url ~
    '^https://(www\.youtube\.com|m\.youtube\.com|youtu\.be|streamable\.com|vimeo\.com|player\.vimeo\.com)/')
  not valid;
