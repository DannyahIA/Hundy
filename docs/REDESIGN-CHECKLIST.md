# Redesign checklist — B+C direction, page by page

Direction approved 2026-12-27 on the living design-system page
(`Savepoint_Design_System.html`, normative reference) and applied to
the app the same day as the editorial layer (`src/editorial.css` on
top of `src/tokens.css`). This checklist tracks the gradual,
page-by-page pass that follows: each screen gets prototyped,
compared against the contract, and validated by Dan's screenshot on
Windows before it counts as done.

The contract every screen must meet (full text in
`docs/DESIGN-SYSTEM.md`, section 0):

- Visual hierarchy: size → weight/contrast → color → position →
  whitespace. One element commands, the rest obey.
- 8pt spacing grid, 4 as half-step; inner padding never larger
  than the outer gap of its group.
- 1.25 type scale, named steps only (meta 12, support 14, body 16,
  lead 20, card title 24, screen title 30, display-sm 36, display
  48, poster 64–192). No loose font sizes.
- Poster moment (hero, year card, empty state, celebration,
  overlay — one per screen) vs tool moment (grids, Library/Shelf,
  Settings, forms — quiet, no ornament).
- Hero full-bleed in layers: poster background bleeds to the edges
  of the content area, never over the sidebar; functional content
  in front, layer order respected.
- Barcode only small and contained in cards/tickets (friend code,
  year card, record card), generated from the record; never
  page-wide, never in the hero.
- Blueprint is seasoning for specific things (year card, empty
  state, celebration, ticket), not the base. Focus: poster +
  modern brutalism.
- Accent Ultraviolet `#B84BF0` by default, 7 user-selectable
  accents; score reacts/inverts over media; square corners; Anton
  for display, mono only for real metadata.

Status legend: **applied** = editorial layer covers it in code;
**validated** = Dan saw it running on Windows and approved;
**prototype pending** = needs its own design pass against the
contract before it counts.

## Diary / home — applied, validated

- [x] Hero full-bleed: screen header over the poster with inverted
  colors, YOU FINISHED outlined over the giant Anton title, accent
  mass with the game art as full-bleed background at full quality
  (no 300px cache thumbnail), hollow initial over the art, score
  block inverting over it, no barcode in the hero.
- [x] Duplicate "last ending" banner below the hero removed.
- [x] Sidebar quiet (launcher organization), single Log button
  while the hero is visible, brand/capture not clipped at 232px.
- [x] Validated by Dan's Windows screenshots, 2026-12-27
  (hero with red and violet accents, cover grid below).
- [ ] Still to check: very long game title cropping at the seam,
  light-colored art under the inverted score block, hero with the
  right panel open, narrow window hero.

## Library — applied, prototype pending

- Editorial layer covers section head, cover grid, cards, reactive
  score badge, filters as solid mass.
- [ ] Prototype pass: screen title hierarchy vs grid, card title
  step, spacing audit against 8pt, empty/filtered states.
- [ ] Validate by screenshot.

## Discover — applied, prototype pending

- Same grid/card treatment as Library in code.
- [ ] Prototype pass: does Discover get a poster moment (featured
  game) or stay tool-quiet? Decide before styling.
- [ ] Validate by screenshot.

## Shelf — applied, prototype pending

- Same grid/card treatment; status groups (Want/Playing/etc.).
- [ ] Prototype pass: group headers hierarchy, counts as metadata,
  spacing between groups.
- [ ] Validate by screenshot.

## Profile — applied, prototype pending

- Name in Anton display, quiet meta, Top 4 with mono empty slots
  (`.profile-head`, `.top-four-grid` in `editorial.css`).
- [ ] Prototype pass: is Profile a poster moment (identity) or
  tool? Top 4 as tickets with contained barcode, or plain covers?
- [ ] Recently-deleted list and stats in tool treatment.
- [ ] Validate by screenshot (own profile and a friend's).

## Community — applied, prototype pending

- Posts as slabs with Anton title, word actions, contained lede
  (`.post`, `.community-lede`).
- [ ] Prototype pass: feed header hierarchy, media-first card vs
  contract, spoiler treatment, skeleton loading slabs.
- [ ] Validate by screenshot with two accounts.

## Friends — applied, partially validated

- Friend code is a ticket: large mono code + small barcode
  generated from the code (`.friend-ticket`, `.barcode-ticket`).
  Dan called this one wonderful on the design page.
- [ ] Prototype pass: friends list, invites, search-by-username
  rows in tool treatment; header mass (bone slab) consistency.
- [ ] Validate by screenshot in the app.

## Settings — applied, prototype pending

- Quiet tool cards, lead titles, no ornament (`.settings-card`).
- [ ] Audit: picker options never squeezed (min width rule),
  accent picker showing the 7 colors, privacy section hierarchy.
- [ ] Validate by screenshot.

## Right panel (detail / log) — applied, prototype pending

- Display title, poster-sm score in the editorial layer; drawer
  without backdrop, navigation stays alive.
- [ ] Prototype pass: log form hierarchy (status picker, segmented
  score 0–10 + 11), detail view media and actions, panel width vs
  shell shrink.
- [ ] Validate by screenshot, panel open over Diary and Community.

## Command palette (Ctrl/Cmd+K) — applied, prototype pending

- Square, hard shadow, accent selection (`.palette`).
- [ ] Prototype pass: row hierarchy, mono shortcuts, empty state.
- [ ] Validate by screenshot.

## Quick-log overlay (the popup) — partial, prototype pending

- The modal (`#logOverlay` in `src/index.html`) received the
  editorial layer (`.modal`), but was not redesigned as its own
  poster moment; the toast window (`src/toast.html`) loads
  `editorial.css` too.
- [ ] Decide: overlay as celebration/poster (score protagonist,
  game art background, inverted score) vs tool form. It is the
  "you finished" moment, so poster is the likely answer.
- [ ] Trim editor, status/score controls, audience choice in the
  new hierarchy; layer order over the game-facing toast.
- [ ] Validate by screenshot with a real capture.

## Toasts — applied, prototype pending

- Accent bar + hard shadow (`.toast`, `.toast-region`); separate
  toast window loads the editorial layer.
- [ ] Check over a running game (classic corner vs overlay mode),
  Undo toast for soft delete.
- [ ] Validate by screenshot.

## Year card — applied, prototype pending

- Barcode is a contained 224px ticket generated from the year
  record; blueprint seasoning allowed here.
- [ ] Prototype pass: poster composition of the exported PNG,
  numbers hierarchy, accent behavior.
- [ ] Validate by exporting a real card.

## Empty states — applied, prototype pending

- Blueprint grid seasoning lives here (`.empty-state`).
- [ ] One empty state per screen reviewed: Diary empty, Library
  empty, Community empty, Friends empty, search with no results.
- [ ] Validate by screenshot.

## Narrow window — partial

- Below 901px the shell returns to top bar + tabs
  (`@media (max-width: 900px)` in `editorial.css`); layout.css has
  its own 640/900/1200 breakpoints from before.
- [ ] Audit hero, sidebar-to-topbar transition, grid columns and
  panel behavior at narrow widths against the contract.
- [ ] Validate by screenshot at ~800px and ~600px wide.

## Order of work

1. Diary leftovers (long title, light art, panel open, narrow).
2. Quick-log overlay (the popup) — highest-visibility moment.
3. Library / Discover / Shelf as one grid family.
4. Community / Friends / Profile.
5. Settings, palette, toasts, year card, empty states.
6. Narrow window sweep last, once screens are settled.
