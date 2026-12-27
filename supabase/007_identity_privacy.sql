-- Run once, after 006_screenshots.sql.
-- Discord identity in profiles (avatar/display name from the
-- `identify` scope only — no email), username search, friend
-- requests by user id, and self-service account deletion (LGPD).
alter table public.profiles add column if not exists display_name text
  check (display_name is null or char_length(display_name) between 1 and 64);
alter table public.profiles add column if not exists avatar_url text
  check (avatar_url is null or char_length(avatar_url) <= 512);
grant update (username, display_name, avatar_url) on public.profiles to authenticated;

-- Username search for adding friends without a code. Security
-- definer because profiles RLS only exposes self/friends/public
-- posters; this returns the minimum identity (no friend_code, no
-- email — there is none), prefix match, capped, never yourself.
create function public.search_profiles(query text)
returns table (id uuid, username text, display_name text, avatar_url text)
language sql stable security definer set search_path = '' as $$
  select p.id, p.username, p.display_name, p.avatar_url
  from public.profiles p
  where auth.uid() is not null
    and p.id <> auth.uid()
    and char_length(trim(query)) >= 2
    and (p.username ilike trim(query) || '%'
      or p.display_name ilike trim(query) || '%')
  order by p.username
  limit 10
$$;
revoke execute on function public.search_profiles(text) from public, anon;
grant execute on function public.search_profiles(text) to authenticated;

create function public.request_friend_by_id(target uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if target is null or target = auth.uid() then raise exception 'invalid target'; end if;
  if not exists (select 1 from public.profiles p where p.id = target) then
    raise exception 'invalid target';
  end if;
  if not exists (select 1 from public.friendships f
      where auth.uid() in (f.requester, f.addressee)
        and target in (f.requester, f.addressee)) then
    insert into public.friendships (requester, addressee)
    values (auth.uid(), target);
  end if;
end $$;
revoke execute on function public.request_friend_by_id(uuid) from public, anon;
grant execute on function public.request_friend_by_id(uuid) to authenticated;

-- Delete my account and server data. The app first deletes the
-- user's storage objects through the Storage API (SQL cannot remove
-- the underlying files), then calls this. Deleting the auth user
-- cascades: profiles -> entries, friendships, kudos given,
-- profile_favorites. Kudos on the user's entries cascade from
-- entries. No service_role key ever ships in the app; this function
-- can only ever delete the caller.
create function public.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
begin
  if me is null then raise exception 'not signed in'; end if;
  delete from auth.users where id = me;
end $$;
revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
