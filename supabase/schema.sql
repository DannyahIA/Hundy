-- Run once in the Supabase SQL editor. Security lives here: the app key is public.
create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  username text not null default 'player' check (char_length(username) between 1 and 32),
  friend_code text not null unique default substr(replace(gen_random_uuid()::text,'-',''),1,12)
);
create table public.friendships (
  requester uuid not null references public.profiles on delete cascade,
  addressee uuid not null references public.profiles on delete cascade,
  status text not null default 'pending' check (status in ('pending','accepted')),
  primary key (requester, addressee), check (requester <> addressee)
);
create table public.entries (
  owner uuid not null default auth.uid() references public.profiles on delete cascade,
  id text not null check (char_length(id) <= 64),
  appid bigint,
  game_name text not null check (char_length(game_name) <= 200),
  rating numeric(3,1) not null check (rating between 0 and 10 or rating = 11),
  review text not null default '' check (char_length(review) <= 280),
  spoiler boolean not null default false,
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  primary key (owner, id)
);
alter table public.profiles enable row level security;
alter table public.friendships enable row level security;
alter table public.entries enable row level security;

create function public.is_friend(other uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.friendships f where f.status = 'accepted'
    and ((f.requester = auth.uid() and f.addressee = other)
      or (f.addressee = auth.uid() and f.requester = other)))
$$;

create policy profile_read on public.profiles for select to authenticated using (
  id = auth.uid() or exists (select 1 from public.friendships f
    where auth.uid() in (f.requester, f.addressee) and profiles.id in (f.requester, f.addressee)));
create policy profile_update on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());
create policy friend_read on public.friendships for select to authenticated
  using (auth.uid() in (requester, addressee));
create policy friend_accept on public.friendships for update to authenticated
  using (addressee = auth.uid()) with check (addressee = auth.uid());
create policy friend_remove on public.friendships for delete to authenticated
  using (auth.uid() in (requester, addressee));
create policy entry_own on public.entries for all to authenticated
  using (owner = auth.uid()) with check (owner = auth.uid());
create policy entry_friends on public.entries for select to authenticated
  using (deleted_at is null and public.is_friend(owner));

-- Requests go only through the code, so nobody can list users.
create function public.request_friend(code text) returns void
language plpgsql security definer set search_path = '' as $$
declare target uuid;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  select id into target from public.profiles where friend_code = code;
  if target is null or target = auth.uid() then raise exception 'invalid code'; end if;
  if not exists (select 1 from public.friendships f
      where auth.uid() in (f.requester, f.addressee) and target in (f.requester, f.addressee)) then
    insert into public.friendships (requester, addressee) values (auth.uid(), target);
  end if;
end $$;

create function public.new_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, username) values (new.id,
    left(coalesce(nullif(new.raw_user_meta_data->>'full_name',''), 'player'), 32));
  return new;
end $$;
create trigger on_auth_user after insert on auth.users
  for each row execute function public.new_profile();

revoke all on public.profiles, public.friendships, public.entries from anon, authenticated;
grant select on public.profiles, public.friendships to authenticated;
grant update (username) on public.profiles to authenticated;
grant update (status) on public.friendships to authenticated;
grant delete on public.friendships to authenticated;
grant select, insert, update, delete on public.entries to authenticated;
revoke execute on function public.request_friend(text), public.is_friend(uuid), public.new_profile() from public, anon;
grant execute on function public.request_friend(text), public.is_friend(uuid) to authenticated;
