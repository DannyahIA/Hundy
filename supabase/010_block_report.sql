-- Run after 009. Block, report and hardening around them.
create table public.blocks (
  blocker uuid not null default auth.uid() references public.profiles on delete cascade,
  blocked uuid not null references public.profiles on delete cascade,
  primary key (blocker, blocked), check (blocker <> blocked)
);
create table public.reports (
  reporter uuid not null default auth.uid() references public.profiles on delete cascade,
  target uuid not null references public.profiles on delete cascade,
  entry_id text not null default '' check (char_length(entry_id) <= 64),
  reason text not null check (char_length(reason) between 3 and 500),
  created_at timestamptz not null default now(),
  primary key (reporter, target, entry_id), check (reporter <> target)
);
alter table public.blocks enable row level security;
alter table public.reports enable row level security;
create policy blocks_own on public.blocks for all to authenticated
  using (blocker = auth.uid()) with check (blocker = auth.uid());
-- Reports are write-only for users; you read them in the dashboard.
create policy reports_send on public.reports for insert to authenticated
  with check (reporter = auth.uid());
revoke all on public.blocks, public.reports from anon, authenticated;
grant select, insert, delete on public.blocks to authenticated;
grant insert on public.reports to authenticated;

-- True when either side blocked the other.
create function public.is_blocked(other uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.blocks b
    where (b.blocker = auth.uid() and b.blocked = other)
       or (b.blocker = other and b.blocked = auth.uid()))
$$;
revoke execute on function public.is_blocked(uuid) from public, anon;
grant execute on function public.is_blocked(uuid) to authenticated;

-- Restrictive: applies on top of every "allow" policy (clips follow entries).
create policy entries_blocked on public.entries as restrictive for select to authenticated
  using (not public.is_blocked(owner));
create policy favorites_blocked on public.profile_favorites as restrictive for select to authenticated
  using (not public.is_blocked(owner));
create policy kudos_blocked on public.kudos as restrictive for insert to authenticated
  with check (not public.is_blocked(entry_owner));

create function public.on_block() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.friendships where (requester = new.blocker and addressee = new.blocked)
    or (requester = new.blocked and addressee = new.blocker);
  return new;
end $$;
create trigger block_unfriends after insert on public.blocks
  for each row execute function public.on_block();

-- Covers every way of sending a request, including the security definer ones.
create function public.no_blocked_requests() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.blocks b
      where (b.blocker = new.requester and b.blocked = new.addressee)
         or (b.blocker = new.addressee and b.blocked = new.requester)) then
    raise exception 'request not allowed';
  end if;
  return new;
end $$;
create trigger friendships_not_blocked before insert on public.friendships
  for each row execute function public.no_blocked_requests();
revoke execute on function public.on_block(), public.no_blocked_requests() from public, anon, authenticated;

-- Search hides blocked pairs; the blocker can still name who they blocked.
create or replace function public.search_profiles(query text)
returns table (id uuid, username text, display_name text, avatar_url text)
language sql stable security definer set search_path = '' as $$
  select p.id, p.username, p.display_name, p.avatar_url
  from public.profiles p
  where auth.uid() is not null
    and p.id <> auth.uid()
    and not public.is_blocked(p.id)
    and char_length(trim(query)) >= 2
    and (starts_with(lower(p.username), lower(trim(query)))
      or starts_with(lower(p.display_name), lower(trim(query))))
  order by p.username
  limit 10
$$;
create function public.my_blocks() returns table (id uuid, username text)
language sql stable security definer set search_path = '' as $$
  select p.id, p.username from public.blocks b join public.profiles p on p.id = b.blocked
  where b.blocker = auth.uid()
$$;
revoke execute on function public.my_blocks() from public, anon;
grant execute on function public.my_blocks() to authenticated;
