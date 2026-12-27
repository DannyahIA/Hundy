-- Run after 011_sync.sql. Discord bot links, link codes, external
-- media links and platform tags.
--
-- What this enables (see docs/DISCORD-BOT.md, docs/MEDIA-SHARING.md):
--   * discord_links: a user points the Savepoint bot at one channel
--     in one server; sharing an entry can then post an embed there
--     via the discord-notify Edge Function. A link is created only
--     by the discord-interactions function after the user proves
--     presence in that channel with a one-time code (below). The
--     owner-only RLS still lets the app list/toggle/delete links.
--   * discord_link_codes: short-lived 6-character codes the app
--     generates; the user runs `/savepoint link code:XXXXXX` in the
--     target channel and the interactions function (service role)
--     consumes the code and writes the discord_links row. Codes are
--     single-use and expire in 15 minutes; treat a live code like a
--     password for that quarter hour.
--   * entries.external_media_url/kind: link-first media sharing
--     (YouTube/Streamable/Vimeo) beside the existing clip bucket,
--     which stays exactly as it is.
--   * platform on diary_entries/shelf_items/entries: free-text
--     platform tag for the catalog ("PC", "PS5", "Switch"...).
--
-- NOTE for whoever consolidates: schema.sql is the reset script;
-- fold this file into it when the next consolidation happens so a
-- fresh project does not need 012 run separately.

create table if not exists public.discord_links (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null default auth.uid() references public.profiles on delete cascade,
  guild_id text not null check (guild_id ~ '^[0-9]{17,20}$'),
  channel_id text not null check (channel_id ~ '^[0-9]{17,20}$'),
  guild_name text check (guild_name is null or char_length(guild_name) <= 100),
  channel_name text check (channel_name is null or char_length(channel_name) <= 100),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner, guild_id, channel_id)
);

create table if not exists public.discord_link_codes (
  code text primary key check (code ~ '^[A-Z0-9]{6}$'),
  owner uuid not null default auth.uid() references public.profiles on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '15 minutes')
);
create index if not exists discord_link_codes_owner_idx
  on public.discord_link_codes (owner);

alter table public.discord_links enable row level security;
alter table public.discord_link_codes enable row level security;

drop policy if exists discord_links_own on public.discord_links;
create policy discord_links_own on public.discord_links for all to authenticated
  using (owner = auth.uid()) with check (owner = auth.uid());

-- The app inserts a code, may read it back (to show the countdown)
-- and deletes it when regenerating or cancelling. Consumption is
-- done by the interactions function with the service role, which
-- bypasses RLS; no other user can ever read someone else's code.
drop policy if exists discord_link_codes_own on public.discord_link_codes;
create policy discord_link_codes_own on public.discord_link_codes for all to authenticated
  using (owner = auth.uid()) with check (owner = auth.uid());

revoke all on public.discord_links, public.discord_link_codes from anon, authenticated;
grant select, insert, update, delete on public.discord_links to authenticated;
grant select, insert, delete on public.discord_link_codes to authenticated;

-- External media link on a shared entry. The app validates the host
-- against the provider allowlist (docs/MEDIA-SHARING.md); the checks
-- here are the floor: https only, bounded length, known kind. A
-- kind without a URL is meaningless and rejected; a URL without a
-- kind is allowed and treated as 'other' by readers, so older app
-- builds that only set the URL still work.
alter table public.entries add column if not exists external_media_url text
  check (external_media_url is null
    or (external_media_url ~ '^https://' and char_length(external_media_url) <= 500));
alter table public.entries add column if not exists external_media_kind text
  check (external_media_kind is null
    or external_media_kind in ('youtube', 'streamable', 'vimeo', 'other'));
alter table public.entries drop constraint if exists entries_external_media_kind_needs_url;
alter table public.entries add constraint entries_external_media_kind_needs_url
  check (external_media_kind is null or external_media_url is not null);

-- Platform tag for the catalog. Free text on purpose: the catalog
-- decides the vocabulary, the database only bounds it.
alter table public.diary_entries add column if not exists platform text
  check (platform is null or char_length(platform) between 1 and 60);
alter table public.shelf_items add column if not exists platform text
  check (platform is null or char_length(platform) between 1 and 60);
alter table public.entries add column if not exists platform text
  check (platform is null or char_length(platform) between 1 and 60);

-- Sync carries the external link too (diary metadata, owner-only),
-- so a log made on the notebook shows its embed on the desktop.
alter table public.diary_entries add column if not exists external_media_url text
  check (external_media_url is null
    or (external_media_url ~ '^https://' and char_length(external_media_url) <= 500));
