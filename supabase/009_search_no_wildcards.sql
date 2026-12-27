-- Run after 008. "%%" or "__" matched every user through ilike; plain prefix match instead.
create or replace function public.search_profiles(query text)
returns table (id uuid, username text, display_name text, avatar_url text)
language sql stable security definer set search_path = '' as $$
  select p.id, p.username, p.display_name, p.avatar_url
  from public.profiles p
  where auth.uid() is not null
    and p.id <> auth.uid()
    and char_length(trim(query)) >= 2
    and (starts_with(lower(p.username), lower(trim(query)))
      or starts_with(lower(p.display_name), lower(trim(query))))
  order by p.username
  limit 10
$$;
