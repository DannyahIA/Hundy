-- Run once, after 003_public_feed.sql. Kudos (Strava-style):
-- one tap, no comments, no downvotes, never on your own entry.
-- A kudo is visible exactly when the entry it points at is.
create table public.kudos (
  entry_owner uuid not null,
  entry_id text not null,
  giver uuid not null default auth.uid() references public.profiles on delete cascade,
  created_at timestamptz not null default now(),
  primary key (entry_owner, entry_id, giver),
  foreign key (entry_owner, entry_id)
    references public.entries (owner, id) on delete cascade,
  check (giver <> entry_owner)
);
alter table public.kudos enable row level security;

-- Entry visibility, same rule as the feeds: own, friend, or public.
create function public.can_see_entry(entry_owner uuid, entry_id text)
returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.entries e
    where e.owner = entry_owner and e.id = entry_id
      and e.deleted_at is null
      and (e.owner = auth.uid()
        or e.visibility = 'public'
        or public.is_friend(e.owner)))
$$;

create policy kudos_read on public.kudos for select to authenticated
  using (public.can_see_entry(entry_owner, entry_id));
create policy kudos_give on public.kudos for insert to authenticated
  with check (giver = auth.uid()
    and public.can_see_entry(entry_owner, entry_id));
create policy kudos_take_back on public.kudos for delete to authenticated
  using (giver = auth.uid());

revoke all on public.kudos from anon, authenticated;
grant select, insert, delete on public.kudos to authenticated;
revoke execute on function public.can_see_entry(uuid, text) from public, anon;
grant execute on function public.can_see_entry(uuid, text) to authenticated;
