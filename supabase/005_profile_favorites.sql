-- Run once, after 004_kudos.sql. Inspectable profiles (Dan, 2026-12-26):
-- the Top 10 favorites move from the Diary to a profile other people
-- can open from the feed, so they sync here. Cover/rating are
-- denormalized on purpose: a favorite can point at a diary entry
-- that was never shared, and the profile must still render.
-- Also fixes profiles that never got a row (signed up before the
-- trigger): the owner may create their own profile row.
alter table public.profiles add column if not exists avatar_url text
  check (avatar_url is null or char_length(avatar_url) <= 512);

create policy profile_insert_own on public.profiles for insert to authenticated
  with check (id = auth.uid());
grant insert on public.profiles to authenticated;
grant update (username, avatar_url) on public.profiles to authenticated;

create table public.profile_favorites (
  owner uuid not null default auth.uid() references public.profiles on delete cascade,
  entry_id text not null check (char_length(entry_id) <= 64),
  position int not null check (position between 0 and 9),
  game_name text not null check (char_length(game_name) <= 200),
  appid bigint,
  cover_url text check (cover_url is null or char_length(cover_url) <= 1024),
  rating numeric(3,1) not null check (rating between 0 and 10 or rating = 11),
  updated_at timestamptz not null default now(),
  primary key (owner, entry_id),
  unique (owner, position)
);
alter table public.profile_favorites enable row level security;

-- Readable exactly when the profile is: own, a friend's, or someone
-- who posted publicly. Nobody else is listable.
create policy favorites_read on public.profile_favorites for select to authenticated
  using (
    owner = auth.uid()
    or public.is_friend(owner)
    or exists (select 1 from public.entries e
      where e.owner = profile_favorites.owner
        and e.visibility = 'public' and e.deleted_at is null));
create policy favorites_write_own on public.profile_favorites for all to authenticated
  using (owner = auth.uid()) with check (owner = auth.uid());

revoke all on public.profile_favorites from anon, authenticated;
grant select, insert, update, delete on public.profile_favorites to authenticated;
