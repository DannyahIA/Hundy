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
- [x] Hero art/mass runs down to the white rule: stats strip is
  the poster's base (counters plain white on a feathered dark
  backing over the art, accent-ink on the solid-mass fallback),
  no black gap above the rule.
- [ ] Hero background is now the game's wide banner art
  (library_hero / IGDB artwork first, cover fallback): check the
  banner crop in the tall mass and score legibility on Dan's
  screenshot.
- [ ] Banner reaches left toward the title and dissolves into
  squares of varying row lengths (deterministic SVG mask on the
  art only, text in front): check dissolve density/legibility
  where squares pass behind the title and review on Dan's
  screenshot.
- [ ] Seamless seam (Dan, 2026-12-28: residual line must vanish
  completely, transition is image -> dissolve squares only):
  layers overlap past the seam, mask squares run past it at
  full opacity, every scrim/background feathers across it --
  no hard edge anywhere at the seam. Check his crop: no
  vertical line where dissolve meets solid art.
- [ ] Dissolve squares breathe subtly (opacity .94–1, 3 row
  groups, 7.5–13.5s desynchronised, reduced-motion off): Dan
  approved the dissolve 2026-12-28 and asked for the breathing;
  check on his screen that it reads as alive, not bizarre.
- [ ] Legibility floor applied 2026-12-28 (darkening layer over
  the dissolve, corner scrim under score/counters, small text
  plain white bold, only the protagonist numeral inverts, title
  dark stroke edge, card badge solid white/black): check on
  Dan's screenshot, ideally with a light-cover game as latest
  ending, that score labels, counters and title read at a glance
  without the dissolve dying.
- [ ] Still to check: very long game title cropping at the seam,
  hero with the right panel open, narrow window hero.
- [ ] Sticky Log button (Dan, 2026-12-28, closing the page):
  "+ Log a finished game" rides the scroll at its hero spacing
  (fixed inside the content area -- sticky cannot leave the
  overflow-hidden hero; slides left by the panel width when a
  right panel opens, z40 under panels; narrow windows keep it
  in the hero head). Check on his screen: no jump at scroll
  start, readable over covers, no fight with the open panel,
  sidebar button still single/absent as before.
- [ ] Month separators in the grid (Dan, 2026-12-28): "Nov 2025"
  editorial headers between month blocks, count as mono meta,
  built from the visible list so filters leave no orphan
  header. Check grouping, spacing and filter behavior on his
  screenshot.
- [ ] Grouping switch (Dan, 2026-12-28): small Months | Years |
  All segmented, choice persisted in localStorage, **All is
  the default** for anyone who never picked; years separate
  as "2025", All is the old unseparated grid. Capture Game is
  its own control: play triangle / stop square beside the
  label, no big button underneath. Check both on his
  screenshot.
- [ ] Diary controls hang below the white rule (Dan's edit,
  2026-12-28): counters above the rule at the right edge,
  list-filter chips + grouping switch compact under the rule,
  right-aligned and glued to it like tabs (dark slabs, active
  = white of the rule, black digits); both choices persisted
  (list filter too, stale saved filter dropped), All default.
  Check on his screenshot against his edit: controls under
  the rule, grid breathing after them, narrow window keeps
  them right without squeezing the counters.

- [ ] Final hero scale (Dan, 2026-12-28): hollow initial one
  named ghost step larger (400px), cut further past the top
  and right edges, still inverting over the art and behind
  the Log button/score block. The page title stays on one
  line ("Your endings, in the order they happened.") at his
  correction. Check presence vs score/Log legibility on his
  final screenshot.

Diary is closed as a page, pending only Dan's final screenshot
validating the items above.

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
- Year insights moved here from Diary (Dan, 2026-12-28): Diary
  is hero + grid only. Chart redesigned as stacked squares --
  one square per ending in its month column, peak month in
  accent, empty months a faint tick, no y-axis/gridlines;
  tiles shrink as the peak grows, segmented slab past a dozen.
  Year selector + year-card PNG download work from Profile.
- [ ] Validate the squares chart on Dan's screenshot with his
  real year (few endings) and, if possible, a busier year.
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

## Quick-log overlay (the popup) — closed, validated by Dan 2026-12-28

- Normative reference: Dan approved Claude's prototype ("nailed")
  and chose the **medium animation weight**. The prototype file
  lives at `docs/prototypes/popup-quick-log-9-positions.html`;
  the app popup must be **identical** to it — geometry, silhouette,
  tab, diagonals, rails, sizes, spacing, type, colours, states and
  animation — in all 9 grid positions (left/center/right x
  top/middle/bottom). Divergence only where the real app imposes a
  technical limit, named when it happens.
- "Peso" in the prototype is animation weight, not stroke:
  medium = card in 380ms / out 190ms, rails in 1100ms / out
  400ms; closing, the card waits for the rails to retract into it
  before leaving. Easings: in cubic-bezier(.7,0,.15,1), out
  cubic-bezier(.85,0,.3,1), frames reversed. Center fades while
  expanding from a central point. Reduced motion: 120ms fade.
- Geometry (prototype constants): rail offset R=8, diagonal run
  D=24, chamfer C=32, filled tab 160 long protruding 24 on the far
  edge near the end opposite the cut, stroke 3. Side-wall cards
  392x536 (hero 208); wide cards (center, center-top,
  center-bottom) 640x404 (hero 168, two-column body). Corners sit
  48px from the perpendicular edge; left/right-middle sit 32px
  below exact center. No border on the wall side.
- Body (prototype rows): score input in Anton accent with step
  triangles beside it and the 11 button apart; 20 skewed
  equaliser segments (drag, snap 0.5, stops at 10); one-line
  review with bottom rule only; clip row (CLIP time, PREVIEW,
  TRIM, OPTIONS); audio toggles overlay above the save row;
  SAVE TO DIARY accent mass with 16px top-right cut, Full log
  quiet. No SAVEPOINT header, no close button: click outside,
  Esc or save closes. Rails/edge never clickable. Stage is the
  monitor work area, transparent, never over the taskbar.
- Settings: position picker is the prototype 3x3 grid
  (32x24 cells, 2px gap). Legacy `bottom-right` migrates to
  `right-bottom`; `left-middle` (default) and `center` keep names.
- App-only states the prototype does not draw (search, trim,
  error, screenshot capture) overlay inside the same card
  silhouette; screenshot lives in the OPTIONS overlay. Real game
  banner art replaces the simulated hero art, same geometry.
Approved deviations from the prototype (Dan, 2026-12-28, after
validating the popup over a game — "perfeito, mas temos alguns
ajustes"): hero banner fills the whole hero dark, fading banner
-> black with the wall/rail side darkest, no light flat shape
when art exists and a dark fallback without art; OPTIONS is an
in-flow row (hero compacts) with an explicit CLOSE, Esc/card
click closes just the panel, never overlaying score or save —
this also fixes the wide/center card; the 11 button sits at the
right end of the equaliser bar; the score is one boxed unit
(number + bigger triangles, focus selects the number) with the
bar in its own slab; an unidentified game shows an accent
"CLICK TO PICK THE GAME" indicator in the hero (discreet
"CHANGE GAME" when identified). Second round (Dan, 2026-12-28): the silhouette
the lines draw is filled solid mass -- wall strip, diagonal
wedges and card backing in the card surface tone, tab and
contour in accent on top -- so no desktop leaks inside the
lines, while the stage outside the silhouette stays fully
transparent and click-outside still closes. Pending endings on
the Diary collapse into one counted slab (big Anton number +
PENDING ENDINGS) that opens the finish/discard queue on click;
never stacked rows over the grid. Third round (Dan,
2026-12-28): PREVIEW expands the card horizontally and the clip
plays in a 16:9 pane beside the form (side walls +600px toward
the room, wide cards +500px symmetric; 380ms out / 190ms back,
silhouette redrawn from the real rect each frame); TRIM opens
the same pane with the cut controls, Esc closes the pane first.
Expansion clamps to the work area; when under 280px fits, the
pane stacks over the body inside the closed silhouette. The
strip between the wall and the rail line is solid black in the
popup tone the whole length of the wall, mirroring by position;
transparency lives only outside the lines, and click-outside
still closes (the strip is decoration, never clickable).
Fourth round (Dan, 2026-12-28): the hero title is fixed at
the compact trim size in every state -- closed, preview,
trim, options, search -- because the giant closed-state
title polluted the popup; no size jump on expand/retract,
legacy 17px trim shrink neutralized. Hierarchy inverted
the same day: YOU FINISHED is the smaller, quieter line
(corpo 16px) and the game title a named step up
(display-sm 36px), still far from the old 49px giant.
Everything else stays identical to the prototype.
- [x] Validated by Dan over a game 2026-12-28 ("perfeito"):
  silhouette, preview/trim expansion, black wall strip, fixed
  compact title, hero flicker fixed. Ships as v0.3.1
  "popup rebranded". Video burn stays last, at Dan's request
  (2026-12-28): after the remaining pages, not before.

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
2. Quick-log overlay (the popup) — done, validated 2026-12-28, v0.3.1.
3. Library / Discover / Shelf as one grid family.
4. Community / Friends / Profile.
5. Settings, palette, toasts, year card, empty states.
6. Narrow window sweep last, once screens are settled.
