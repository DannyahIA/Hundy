-- Run once, after 014_audit_fixes.sql. Top 10 favorites
-- (Dan, 2026-12-28): capacity grows from 4 pinned favorites to
-- 10. Display still shows five slots until a sixth is pinned;
-- that rule is client-side. Existing favorites are untouched:
-- positions 0-3 stay valid under the wider check.
alter table public.profile_favorites
  drop constraint if exists profile_favorites_position_check;
alter table public.profile_favorites
  add constraint profile_favorites_position_check
  check (position between 0 and 9);
