-- Run once, after 015_top_ten_favorites.sql. Top 10 order
-- (Dan, 2026-12-28): the private diary sync carries each pinned
-- entry's rank so a reorder follows the account across devices.
-- The public profile order already lives in
-- profile_favorites.position (005/015). Existing rows keep null
-- until the next pin/reorder stamps a rank; the client degrades
-- without this column (sync retries without it).
alter table public.diary_entries
  add column if not exists favorite_position int
  check (favorite_position is null
    or (favorite_position >= 0 and favorite_position < 10));
