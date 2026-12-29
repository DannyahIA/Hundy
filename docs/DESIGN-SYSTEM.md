# Hundy Design System — Editorial organizado (B+C)

**Editorial organizado** — B Brutalismo editorial as the soul, C Launcher moderno as the organisation (quiet sidebar, minimal chrome, air). Modern brutalism/maximalism without clutter: one huge thing per screen, the rest quiet. Blueprint is seasoning for specific things only (year card, empty, celebration, ticket), never the base.

Source of truth for Hundy's visual system. The specimens and sizes here are contract — the app repeats sizes, outlined/filled numbers, buttons, tags and spacing, and divergence is a bug. Tokens live in `src/tokens.css`; layers load `base.css` → `layout.css` → `system.css` → `editorial.css` (the B+C layer, last).

## 0. Foundation contract

- **Visual hierarchy:** size → weight/contrast → colour → position → whitespace, in that order of strength. One element commands per screen; everything else obeys.
- **8pt grid:** every spacing a multiple of 8, 4 as half-step (`--space-half/xs/sm/md/lg/xl/2xl/3xl/4xl`). Internal padding never exceeds the external gap of its group.
- **Type scale 1.25, named steps only:** meta 12, apoio 14, corpo 16, lead 20, título-card 24, título-tela 30, display-sm 36, display 48, pôster 64/96/128/160/192. No loose font-size; clamp only between named steps.
- **Hero full-bleed in layers:** poster background bleeds to the content area's edges (z0), screen header over it inverted (z1), dominant title + score mass (z2), meta/actions last (z3). Overflow is cut by the poster's own edges — never over sidebar, buttons or functional text. Layer order is respected always.
- **Poster moment × tool moment:** hero, year card, empty, celebration, overlay get poster scale (one per screen); grid, Library/Shelf, Settings, forms stay quiet, no ornament.
- **Barcode:** small and contained inside cards/tickets only (friend code, year card, record card), generated deterministically from the record (game|score|date, or the code itself) with irregular widths — never a repeated 3-symbol texture, never page/banner-wide, and out of the hero entirely.

Context: Tauri + Rust desktop app. Letterboxd for games + Medal-style ending clips. Tabs: Diary / Library / Discover / Shelf / Profile / Community / Friends / Settings. Right-side detail/log panel (docked, no backdrop), `Ctrl+Alt+F9` quick-log overlay window, `Ctrl+K` command palette, toasts.

Why this exists: without a system the app reads generic/template-made. Gap/tone instead of boxes, faint dividers, outline only on selection, no pills.

## 1. Principles

1. **Flat masses, not effects.** Separation by solid colour mass, tone step, gap, and structural rule. No gradients, glass, or glow as decoration.
2. **One accent, with meaning.** The accent means score, recording/live, selection. Nothing else is coloured for decoration. Ultraviolet is the brand default; the user may choose another accent in Settings (see §3) — the meaning travels with the hue.
3. **Type is the poster.** Anton at scale does the visual work other apps give to cards and shadows. If a screen feels empty, enlarge type or add air — do not add boxes.
4. **Lines are structural.** A line marks a major region boundary or a form field. It never outlines content just to contain it.
5. **Square and dry.** Square corners, hard shadow only on floating surfaces, short motion. Confident, not cute.
6. **Left-aligned, asymmetric.** Content starts at the words. Centred layout is reserved for celebration and empty states.

## 2. References — taken / refused

| Reference | Taken | Refused |
|---|---|---|
| Bring Me The Horizon poster/shirt | Solid black ground; giant condensed electric-violet type; thin outlined type above solid type; perspective/blueprint grid; uppercase microtext; barcode | Copied tribal/spiky ornament and any band artwork. Sharp motif only as our own simple SVG/CSS, sparingly |
| Pastel fintech mobile | Flat solid colour masses; solid black card as object; big confident type; protagonist numbers; almost no borders — separation by colour mass | Pastel palette (mint/lilac/cream); rounded fintech corners; mobile-card stacking |
| Hickory site | Visible fine grid; mono uppercase technical annotations with leader lines; solid rectangular button; lots of air; blueprint rigour | Light background; isometric illustration as a required asset |

## 3. Colour tokens

Night evolves darker and flatter. All surfaces are flat slabs.

| Token | Value | Use |
|---|---|---|
| `--night` | `#050807` | Window background |
| `--surface-1` | `#0C100E` | Slab: posts, cards, panel body, list ground |
| `--surface-2` | `#141A16` | Raised slab: hover shift, inset block, segmented track |
| `--surface-3` | `#1B221D` | Popover: palette, menus, dialogs, toast |
| `--bone` | `#F4F2EC` | Primary text; bone fills (black text on top) |
| `--muted` | `#A8B0A9` | Secondary text; minimum for body-adjacent text |
| `--faint` | `#7E877F` | Large text and mono metadata only — never body copy |
| `--accent` | user-chosen, default `#B84BF0` | The accent: score, recording/live, selection |
| `--accent-deep` | accent mixed 32% toward black | Pressed/active accent; large masses needing depth |
| `--accent-bright` | accent mixed 28% toward white | Accent hover; accent text needing extra lift on Night |
| `--accent-dim` | accent at 16% alpha | Selected-row wash, active tab wash, badge ground where fill is too loud |
| `--accent-ink` | `#0A0510` | Text on an accent fill, every hue |
| `--destructive` | `#FF9F43` | Destructive actions and errors — always with words |
| `--success` | green (existing token) | Success status only |
| `--warning` | yellow (existing token) | Warning status only |

Rules:

- **The accent is a user-chosen token** . Ultraviolet is the brand default and what marketing/screenshots use. Settings offers the official list below as solid colour masses with name + hex; the active mass carries the `● Active` mark and a taller mass (Ultraviolet also carries the `Default` tag). The choice applies instantly everywhere via `--accent` and its derived tokens — main window, quick-log overlay, toasts, year-card canvas, and the score-card burn (Rust `AccentColor`). No surface hardcodes an accent hex; grep before shipping. First frame carries the user's accent (Dan, 2026-12-29): the chosen id mirrors to localStorage and `src/accent.js` applies it synchronously in <head>; with no mirror the opening splash waits briefly for settings instead of flashing Ultraviolet and swapping mid-open.
- **One accent at a time.** No second decorative hue alongside the chosen one. Community vs Friends, sections, and categories are distinguished by header mass treatment (see §9), never by new hues.
- **Text on the accent is near-black** (`--accent-ink`). Accent text goes on Night/slabs. Never white text on an accent fill.

Official accent list — every colour clears WCAG AA for normal text both ways (accent on Night, near-black on accent fill; ratios measured on `#050807` / `#0A0510`):

| Id | Name | Hex | On Night | Ink on fill |
|---|---|---|---|---|
| `ultraviolet` | Ultraviolet (default) | `#B84BF0` | 5.1:1 | 5.1:1 |
| `imperial-red` | Imperial Red | `#FB3640` | 5.5:1 | 5.5:1 |
| `acid-lime` | Acid Lime | `#A3E635` | 13.3:1 | 13.4:1 |
| `signal-yellow` | Signal Yellow | `#FFD60A` | 14.2:1 | 14.3:1 |
| `electric-cyan` | Electric Cyan | `#22D3EE` | 11.1:1 | 11.2:1 |
| `hot-magenta` | Hot Magenta | `#FF2E88` | 5.7:1 | 5.8:1 |
| `bone` | Bone | `#F4F2EC` | 18.0:1 | 18.0:1 |

Adding a colour means adding it to `src/accent.js`, the Rust `AccentColor` enum, and this table together — and it must pass the same AA both-ways rule. Status colours (destructive/success/warning) never join this list.
- **Status colours are status only** — destructive orange, success green, warning yellow. Never decoration, never category coding. Destructive always carries words ("Delete log", not an orange icon alone).
- **Recording never relies on colour alone:** accent dot **plus** the word `REC` / `Recording`.
- **Gradient exception (only one):** a scrim over cover art for legibility. No other gradient anywhere, including text, buttons, progress, and skeletons.

### Status masses (Shelf)

Translated from reference 2's colour masses to dark. Flat chips, square-ish (2px), mono uppercase label:

| Status | Treatment |
|---|---|
| Playing | Accent fill, near-black text |
| Want | Bone fill, black text |
| Finished / Logged | Surface-2 slab, bone text |
| Abandoned | Dark slab (surface-1 on surface-2 ground or vice versa), muted text |

No other status hues. If a new status appears, give it a mass treatment from this table, not a new colour.

## 4. Typography

| Role | Face | Notes |
|---|---|---|
| Display | **Anton** (open licence, already embedded) | Wordmark, screen titles, hero title, big scores, year card. Uppercase, tight leading |
| UI / body | **Inter** | Everything readable: body, buttons' secondary text, forms, posts |
| Metadata | Mono stack: `ui-monospace, "Cascadia Mono", Consolas, monospace` | No new font file. Uppercase, 11px, letterspaced (`0.08em`–`0.12em`) |

Mono is for metadata: dates, platform, status, counts, who-lines, annotations, kbd, friend code. It is the blueprint voice — if it's a fact about the thing rather than the thing itself, set it in mono.

**Outlined Anton** (`-webkit-text-stroke: 1px var(--bone)` or accent; transparent fill) is a hierarchy device, from reference 1's thin outlined type above solid type:

- Screen kicker/eyebrow above the solid Anton title.
- The **11** score (the beyond-scale score gets outlined treatment, larger).
- Empty-state headline.
- Never body text. Never small — minimum ~28px, or the stroke turns to mush.

**Scale:** 11 micro (mono) / 12 / 13 / 14 body / 16 / 20 / 28 / 40 / 64 / 96+ poster. Stay on the scale; poster sizes (64, 96+) are for hero title, big score, year card, celebration, overlay score input.

**Numbers:** tabular figures everywhere numbers align or compare (`font-variant-numeric: tabular-nums`) — scores in lists, counts, dates, stats, timers. Protagonist numbers (score, hours, games finished) are set large in Anton, not buried in a sentence.

## 5. Shape, lines, shadow

### Corners — square

| Element | Radius |
|---|---|
| Structure: panels, posts, cards, hero, dialogs, palette, toast, banners | `0` |
| Controls: buttons, inputs, selects, chips, segmented items | `2px` |
| Cover art | `2px` |
| Progress bars | `0` (square ends, square fill) |

Circles only for: status dot, avatar, switch knob, play button. **No pills anywhere** — not chips, not tabs, not badges, not search fields.

### Lines — structural, not decorative

| Line | Spec | Use |
|---|---|---|
| Rule | `2px solid` bone at full or near-full strength | Major regions: under topbar, above tab row, section heads, panel edge (left edge of right panel) |
| Row divider | `1px`, white 14% | Between list/feed rows; starts at the words (inset to text start, not full-bleed box edge) |
| Selection outline | `2px solid var(--accent)`, offset 0 | Selected cover/card/row. This is the only content outline |
| Field border | `1px`, white 38% | Inputs/selects/textareas (meets 3:1 for control boundaries) |

No box-in-box. Never border + shadow + fill together on one element — pick at most two, usually one (fill). If two slabs touch, separate by tone step or gap before reaching for a line.

### Shadow — almost none

Flat slabs separated by tone and rules. **This replaces the previous one-sun soft shadow system entirely.**

Only floating surfaces — command palette, keys dialog, toast, quick-log overlay — get one hard offset shadow:

```css
box-shadow: 8px 8px 0 rgb(0 0 0 / .55);
```

No blur, no spread, no soft drop shadows anywhere. Docked surfaces (right panel, topbar) get no shadow; their 2px rule is the edge.

## 6. Blueprint signature devices

Use in signature zones only, not every screen. Restraint is what makes them read as identity instead of wallpaper.

- **Blueprint grid:** faint grid background, 32px cells, white 3% lines. Seasoning only: year card, empty states, celebration, ticket. Never hero, insights or general screens.
- **Registration marks:** `+` marks at hero and empty-state corners, mono/faint. Small, exact, aligned to the grid.
- **Barcode ticket:** generated from the record with irregular widths, ≤224px wide, inside a card/ticket only (friend code, year card). Decorative (`aria-hidden`), never page-wide, never in the hero.
- **Leader-line annotations:** mono uppercase label + 1px line to the fact it names. For detail-panel facts and insights labels where they earn it. If the label sits naturally beside the value, skip the line.
- **Notch:** sharp clipped corner via `clip-path` on primary button and score badge. Our own simple geometry, used sparingly — this is the only echo of reference 1's spiky ornament. No copied tribal art, ever.

## 7. Motion

Dry and confident.

- Duration **90–160ms**, `ease-out`, short translations (**4–8px**). Fades and small shifts only.
- No spring overshoot in daily use. No tilt, no glow sweep, no shine on covers.
- Cover hover: 2px accent outline + name underline, or slab tone shift. Nothing scales up. **One score per card:** the notch badge carries it (signature, works without a mouse); hover shows full title, date, hours and the action — never the score a second time.
- Panel enter/exit: full-distance slide on the same **220ms** curve the shell reflows on (shell width + right margin animate together; covers reflow continuously, no column snap). One width token, one curve — layered files must not transition different properties. Under 900px the panel overlays and the shell never squeezes. Palette/overlay: short shift + fade. Toast: shift in, no bounce.
- **Celebration is the poster moment** (saved ending, 11 score): bigger type, up to **400ms**. This is the one place motion and scale get loud.
- `prefers-reduced-motion` honoured everywhere: remove translations, keep instant state change; celebration becomes static poster treatment.
- Motion rules: popovers grow from their origin edge; nothing the arrow keys move ever transitions; hit areas reach 44px via invisible `::before` growth, visual size unchanged; hover is a fine-pointer privilege (coarse pointers keep hover-only affordances visible); grids stagger dry (22ms/item, capped ~400ms, Diary grid excluded under the poster); exits are the inverse of entrances, ease-out, never a one-frame vanish; saving confirms with one hard pulse, never a soft scale. Discarded by the brutalist filter: soft button scale, blur crossfades, arc travel, rubber-band scroll.

## 8. Components

States for every interactive component: default / hover / active / focus-visible / disabled. Disabled: muted text, no accent, `not-allowed` where appropriate, never opacity-only on text below contrast floor.

### Buttons

| Variant | Treatment |
|---|---|
| Primary | Accent fill, near-black text (Anton or Inter caps), notch corner. Hover: accent-bright. Active: translate 1px. Focus: 2px bone outline, offset 2px |
| Secondary | Bone fill, black text. Hover: white. Same active/focus |
| Ghost | Text only, bone. Hover: underline. For low-stakes actions and word-actions in feed |
| Destructive | Orange text + words, ghost form. Confirm step for irreversible actions; confirm button carries the verb |

One primary per view region. If everything is accent, nothing is.

### Inputs, select, textarea

Surface-1 fill, 1px border white 38%, radius 2px, bone text, muted placeholder. Focus: border becomes accent **and** 2px bone outline offset 2px (visible even where accent reads as selection). Error: orange border + orange worded message below, never colour alone. Labels: mono uppercase 11px above field. Discover search is the big-field exception (see §9).

### Tab row

Text tabs sitting on a 2px rule. Active tab: accent block behind black text, or accent underline block (4px) under bone text — pick one treatment app-wide and keep it. Inactive: muted text, hover bone. Counts in mono, after the label. No pill tabs, no boxed tabs.

### Cover card

Cover art radius 2px, no border, no shadow. Score badge: accent square (notch optional), black Anton numeral, bottom-left or top-right — one position app-wide. Status chip per §3 masses. Title in Inter (Anton only at hero/Top-10 scale); year/platform in mono. Hover per §7. Selected: 2px accent outline. Missing art: surface-2 slab with outlined Anton initial/title — never a gradient placeholder.

### Feed post (Community / Friends)

Flat surface-1 slab, square, no border. **Media first**: author row (square-notch avatar, display name, @username · relative time, audience in mono), Anton game title, then the 16:9 media slab — screenshot straight in, clip in the shared player with poster frame (the screenshot when both exist), reactive score over the media, media kind as a mono ticket. Review in Inter under the media. No autoplay on load: media signs/loads near the viewport; muted hover preview only with a fine pointer and no reduced-motion preference; click plays with sound. Spoiler veils media + review and does not load the media until revealed. Actions are uppercase mono word-actions (VIEW PROFILE, GIVE KUDOS with count, DELETE SHARED POST on your own) — ghost style, underline on hover. Kudos given: accent text + count, state readable without colour. Loading is flat skeleton slabs, no shimmer.

### List row

Bone primary text, muted secondary, mono metadata right-aligned with tabular numbers. Divider 1px/14% starting at the words. Hover: surface-2 shift. Selected: accent-dim wash + 2px accent left bar or outline. Whole row is the click target (≥36px tall preferred).

### Chip / status

Radius 2px, mono uppercase 11px, flat mass per §3. Chips label; they are not buttons unless they filter — filter chips get hover/active states and a pressed state readable without colour (fill inversion).

### Status picker (log / edit)

Four known statuses — Completed / Want / Playing / Abandoned — are
shown as visible options, never hidden in a select . Radio semantics with a checkbox face: square box
(2px field border), chosen option gets accent fill in the box, a
near-black check, accent outline on the slab, bone mono uppercase
label; unchosen labels muted on surface-2. One click, native radio
keyboard behaviour (Tab in, arrows move, focus ring bone 2px
offset 2px). Exactly one status at a time — the checkbox face
never means multi-select.

Behaviour is unchanged by the control: Completed saves to the
diary (score/date/clip fields visible); Want / Playing / Abandoned
save to the Shelf (diary-only fields step aside, save button reads
"Save to shelf"). In the edit form Completed is fixed and the
shelf options are disabled with the reason in words — a diary
entry is a finished game; moving it back means delete + re-add.
The quick-log overlay stays Completed-only (it exists to score an
ending) and shows no picker.

Rule: **up to ~4 known options = visible options** (status picker,
segmented control, swatches). A select is only for long or
searchable lists (year, game picker).

### Accent picker (Settings)

The official accent list (§3) as solid colour masses, full row
width: each mass is flat in its own colour with near-black ink,
name + hex on it, `Default` tag on Ultraviolet, `● Active` mark
only on the active mass, bone focus ring. The active mass is
taller than the rest (128px against 96px, row reserves the
height, masses on the baseline) whichever colour is chosen --
height is the selection gesture; the Default tag never inflates
a mass (Dan, 2026-12-28). Radio semantics, same
keyboard behaviour as the status picker. Under the masses, a
surface-1 preview strip (mono `Preview`, notch `11` badge in the
accent, `Save to diary` specimen, `Diary · selected`, `● Rec`,
active name · hex at right). Picking applies instantly app-wide
(main window, popup, overlay) and persists in settings; a failed
save rolls the colour back visibly.

### Right panel (detail / log)

Square, docked, **2px rule on left edge**, no shadow, no backdrop. Surface-1 ground. Header: mono kicker + Anton title; leader-line annotations for facts (platform, dates, hours) where they earn it. Close is a ghost word/icon button, always in the same corner. Panel opening shifts content on the shared 220ms curve (§7); it never floats over it with blur. Closing slides out before hiding; reduced motion hides at once.

### Quick-log overlay (`Ctrl+Alt+F9`)

Separate window, poster treatment: outlined Anton kicker + solid title, **giant score input** (Anton, poster scale, tabular). Minimal fields — game, score, note — primary button to save. Hard shadow per §5. Saving an ending/11 triggers the celebration treatment.

### Command palette (`Ctrl+K`)

Square, surface-3, hard shadow. Big Inter input at top on a 2px rule. Rows: label + mono hint/kbd right. Active row: **accent fill, black text**. Group heads: mono uppercase faint. No rounded corners, no blur behind.

### Toast

Surface-3 slab, square, **4px accent left bar**, hard shadow. Mono kicker (SAVED / ERROR / …) + Inter message. Error toast: orange left bar + worded message. Celebration variant: Anton headline, bigger type (§7). Auto-dismiss except errors needing action.

### Empty / error / loading

- **Empty:** blueprint grid, registration marks, outlined Anton headline, one Inter sentence, one primary/ghost action. Never a sad illustration, never emoji.
- **Error:** orange mono kicker + plain-words explanation + retry action. State what failed and what to do; no raw codes alone.
- **Loading:** skeleton as flat surface-2 blocks in the real layout's shapes, **pulse opacity only — no shimmer gradient**. Spinners only for indeterminate waits inside a control.

### Banner, switch, segmented, kbd

- **Banner:** full-width flat slab (surface-2, or accent-dim for accent), 2px rule top or bottom, mono kicker + Inter text + ghost action. No rounded info-card.
- **Switch:** square track (2px radius), circular knob (allowed circle), on = accent track/black knob or bone track — state also readable by knob position. Label in Inter, state word where ambiguity matters.
- **Segmented control:** surface-2 track, square; active segment accent fill black text (or bone fill), inactive muted. Mono or Inter caps labels.
- **kbd:** surface-2 slab, 2px radius, mono 11px, 1px border white 14%. No bevel, no shadow.

## 9. Screen patterns

- **Diary:** layered full-bleed hero of the latest ending first (screen header inverted over the poster, YOU FINISHED outlined over the giant Anton title, accent mass right with the game's wide banner art as its background (wide banner only in the fill chain -- Steam library_hero / hero_capsule / main capsule / header, exact payload art ranked with guessed canonical files, IGDB artwork-screenshot first; the portrait card is never stretched or zoom-cropped to fill the poster: with no banner it sits contained on the solid mass, then solid mass + initial alone), edge-to-edge (never a contained card, and the background never overwrites the style: the cut outlined initial stays on top of the art as a graphic layer, inverting via difference; no accent seam line divides the hero (only the dissolve effect and the image; accent lives on buttons/meta/sidebar selection); the banner reaches left toward the title behind the text and dissolves into squares of varying row lengths (deterministic SVG masks on the art only, never a smooth gradient fade, text always in front; the seam is seamless -- layers overlap past it, mask squares run past it at full opacity and every scrim/background feathers across it, so the only transition is image -> dissolve squares, no residual line ; the dissolve squares breathe very subtly (opacity .94–1, three desynchronised row groups on 7.5–13.5s cycles, opacity-only, off under prefers-reduced-motion; solid half, score and initial never animate)); legibility floor over the art wherever text lives (darkening layer above the dissolve below the title/review, corner scrim under Log/score/counters) because inversion alone washes out on mid-tone or busy art; background art is always full-res — the chain's best URL, never the 300px cover-cache thumbnail; no art = solid mass + cut initial only), "Your score / ● Rec · clip saved" in plain white with hard shadow over the corner scrim and only the protagonist score inverting against the art via difference (black stroke behind the fill) over that scrim, counters plain white on a feathered dark backing, giant title white with a dark stroke edge and YOU FINISHED a quiet thin outlined layer subordinate to it (no halo, no thick stroke), review and actions last; no barcode, and no second "latest ending" banner below the hero — the hero is that banner). Then the quiet subtitle/stats line, then the entry grid. No insights here and no Top 10: favorites and year stats are profile identity.
- **Profile:** bleed hero in the shared Diary/Discover recipe -- the #1 favorite's wide banner (latest ending when nothing is pinned) fills the right mass and dissolves into breathing squares behind the giant Anton name, cut initial (first letter of the name, skipping punctuation -- `.dannyah` ghosts a D) inverting over the art, legibility floor wherever text lives, portrait-only art contained on the solid mass and never stretched, no art = solid accent + initial. The player stays protagonist: mono kicker + quiet outlined `Profile` over the name, one-line bio from real counts, four counters (Finished / On shelf / Kudos / Friends) above the white rule, average where the Diary score sits (label plain white with hard shadow, numeral inverting over the corner scrim). Head strip carries the square-notch avatar with the **Shelf summary beside it** (total + playing/want/abandoned counts, one quiet translucent button into the full Shelf screen -- it replaces the Shelf tab). White rule across the content width; `@username · Top 10 · N pinned` meta left and tabs (Overview / Diary / Deleted) hanging below the rule at right, active inverted white. Overview: **Top 10** (capacity 10; five slots show while five or fewer are pinned, expanding to ten slots once a sixth is pinned), every card showing its position `#1`-`#10` in a night rank tag at top left and the white score badge at top right (only the 11 in accent), never a repeated generic badge and never painting over a neighbour; reorder is **pointer drag only** (ghost follows the pointer, origin cell is the placeholder, accent insertion bar in the grid gap; a press that does not travel is a click into the entry -- no arrow buttons, one hint in the section head), order persists locally (`favorite_position`) and syncs via `profile_favorites.position` plus private diary sync (migration 016). Stats faixa under a 4px bone rule (hours, ending clips, in progress, best year), year chart as stacked squares (bone = finished, accent = score 9 or more, surface tick = empty month, legend + count/average; year selector + year-card PNG download here), recent endings as full-width rows (notch thumb, name/meta in normal word wrap -- never letter-by-letter -- white score slab). Diary tab is the approved cover grid without rank tags; Deleted keeps recently deleted shared posts with restore. Other players open their profile from the feed (their Top 10 in their saved order with rank tags, shared endings, kudos received in the counters; shelf/friend counts are not public data, so those counters name visible shared data instead). Top 10 syncs via `profile_favorites` (migration 005; capacity 10 needs 015 -- without it the first four sync and the rest stay local; private rank sync needs 016, without it order still persists locally and publicly). Signed out, the hero stays quiet with a sign-in action and local counters.
- **Library:** tool moment. Quiet 3:4 cover grid; controls in the prototype tool-bar (2px bone rule on top, faint rule below): search with a visible mono label, search and sort in the bar, segmented filter (All / Not logged / Logged / On shelf) hanging below the bar's bottom rule, right-aligned and glued to it like Months/Years/All under the Diary white rule -- compact mono tabs, dark slabs, active inverted to white with black text; sort as mono word-actions (A–Z / Z–A / Score, active in accent-bright), counts in mono. Your score rides the cover as a solid white badge at top right; only the 11 wears the accent. No badge without a diary entry.
- **Game page:** the approved prototype is normative (Dan, 2026-12-29): full-bleed hero poster in the shared Diary recipe literally (buildHeroMass: wide banner chain dissolving into breathing squares toward the title, feathered legibility floor, cut initial inverting, Back anchored top-left of the poster, outlined "Game page" kicker, Anton title, mono meta, Log/Want/Share, community average bottom-right in difference), your record slab, score distribution, compact reviews with kudos and spoiler veil, ending clip in the side column only when a clip exists (no empty slab), finished-by below it, blueprint empty states for no match, no reviews and signed out. Identity is full Steam: the Steam appid is the identity whenever it exists, IGDB only complements platforms and games outside Steam; meta shows platforms (Steam as a platform, PlayStation/Xbox complemented from IGDB even when the page was opened from a Steam-only row), never technical origin.
- **Discover:** the family's single poster moment is the featured slot, built with the Diary hero recipe exactly: top popular game full-bleed inside the content area (never over the sidebar), banner filling the right mass and dissolving into breathing squares behind the title, cut initial inverting over the art, meta mono + quiet outlined word over the protagonist title, actions last, rank (#1 top seller) where the Diary score sits, inverting over the corner scrim. The poster bleeds behind the whole page head -- Steam catalog eyebrow and search included -- the way the Diary hero englobes its header (no subtitle line under the eyebrow); the search follows the Diary text-over-image scheme over the art (bold white label with the hard safety shadow and no opaque slab, translucent field so the banner breathes through, legibility floor with a feathered top band) and its dropdown sits above everything, never clipped. The whole hero is clickable and opens that game's log flow (stretched hit button under the head and the copy, cursor + visible focus); Log as finished and + Want keep their own actions above it, and clicking the search, its label or the dropdown never opens the log. No featured game (searching, loading, empty) means no bleed: the head is plain ground. No flat accent slab with a smooth fade, no notch clip on the slot. Search carries the same visible mono label as the Library tool-bar. Community average belongs to the game page (Steam identity first, catalog match for games outside Steam, plus sign-in); a Steam popular row labels what is true instead of inventing a number. Search is Steam-style: typing opens a suggestion dropdown, only Enter updates the page, clicking a suggestion opens that game's log flow. Tool grid below; results are cover cards, same as Library.
- **Shelf:** tool moment, same quiet 3:4 grid. Segmented status filter (All / Want / Playing / Abandoned) with mono counts, hanging below the tool-bar rule right-aligned and glued to it, active inverted white, same gesture as Library and the Diary grouping switch; status lives in the filter counts and one quiet **Move** menu per card (current section marked, Remove in the same menu) — never chip + buttons repeating it.
- **Community:** quiet tool screen, no hero, no head slab: mono kicker (`Public feed`, faint), Anton 36 title, muted 14 subtitle, `+ Log a finished game` CTA at right; white 2px rule with hanging filter tabs (All / Clips / Reviews / 11s, active inverted white) and recent count at left. Surface spans the full main width (hero, profile, Top 10, heads, grids); only the feed column stays max 760px, left-aligned, 48px gap -- post/clip measure does not grow (Dan, 2026-12-29). The public profile is the own Profile 1:1 (bleed hero, counters, average, Overview/Diary tabs, Top 10, stats, recent endings) minus owner permissions, with visitor actions (add/accept/decline/cancel/remove friend, report, block) in the Shelf box's place. Card has no box: author row (40px notch avatar, name + `@handle · finished`, mono time right, accent `11` above it), media always 16:9 with 20px diagonal notch, ghost initial, lower scrim, `You finished` kicker + Anton title over the art, play chip top-left when a clip exists (no clip keeps the same 16:9 with cover art, only the chip is missing), white score slab 48px bottom-right (only the 11 in accent), review muted max 640px with the opening sentence in bone, mono word actions (Kudos · N with accent+bold when given; own post swaps in Delete post at right, soft delete to an in-place tombstone with Undo). Spoiler veil blurs media and review until tapped. Public-feed footer with Load more. Empty/loading/signed-out replace the whole content (outlined headline, flat pulsing skeletons, sign-in state).
- **Friends:** same head (kicker `Your circle`, subtitle counts friends and waiting invites, no CTA), same feed card, circle before feed: friend-code ticket (surface-2, caption, code in mono clamp 24–36 as protagonist, generated barcode contained at 224×20 below it, muted explainer, Copy code bordered button + Rotate word action) beside the find box (surface-1, one input for username or code, person rows with Invite), Invites section (Anton 30, waiting count, Accept bordered + Decline word action), quiet presence strip (32px notch avatar + name + dot), then hang filters (All / Clips / 11s) and the feed. Webhook stays quiet at the foot. Empty circle and signed-out states replace the whole content.
- **Settings:** the approved prototype, implemented (see the Settings section below §9). Rows on rules, no cards. Default audience (Private / Friends / Community) is a segmented picker inside the Account group, signed-in only; it governs auto-posting only — manual share per entry always overrides, including Private. Asked once, non-blocking, after the first save while signed in; until answered nothing auto-posts.
- **Overlay:** per §8. Poster header, giant score, save = celebration.
- **Year card:** poster format — Night ground, outlined year above solid Anton headline, protagonist numbers (games, hours, top score), small barcode ticket generated from the year record. Built to be screenshotted/shared.

## Settings (approved prototype, implemented 2026-12-28)

Dan approved the Settings prototype on the design-system page
("perfeito o prototipo, pode seguir, usa ele de base"); divergence
from it is a bug. Where the app has no real control, the row is
omitted and named below — never a dead switch pretending to work.

**Head.** Mono faint kicker `This PC + account`, Anton 36
`Settings`, muted 14 subtitle ("Local settings apply right away and stay
on this PC. Account settings sync while you are signed in.").
Language (Dan, 2026-12-29): English and pt-BR, chosen in the
installer and changeable in Settings > Appearance, applied live
with no restart across UI, popup, tray, toasts, modals and the
login return page. First run follows the installer choice, else
the system language (pt -> pt-BR, anything else English). Dates,
numbers and plurals follow the chosen locale; legal texts show
the chosen language's complete section. English source strings
live in code; locale tables in `src/i18n.js` (a third language is
one more table). `scripts/check-i18n.py` guards static coverage.
Right: square status pill (1px white-20% border, mono 12
uppercase, min-height 40, 10px accent square + text,
`role=status`). Signed in: `All changes saved`. Signed out:
`Saved on this PC`. While a real save runs: `Saving…`, accent
border, pulsing square. Errors stay named in the pill (orange)
without losing the previous state. Every change — Rust settings,
autostart, capture start/stop, reduce motion, analytics, IGDB key,
cover cache, Discord announce, sign-in/out, account deletion —
passes through `Saving…` and lands back on the saved text that
matches what actually persisted.

**Grammar.** Group margin-top 48. Group head: mono 12 uppercase
accent-bright title + faint 14 subtitle at right, 2px bone rule
under. Row: 24px vertical padding, 1px white-14% rule under, grid
`minmax(0,1fr) auto` gap 32 at ≥760px (stacks below); label 16
bold bone, description 14 muted max 480, control right. No cards.
Segmented picker visible up to ~4 options (active = accent mass,
near-black ink); select only for long lists; switch = square track
+ circular knob + `On`/`Off` word.

**Groups and rows (all backed by real state).**

1. **Account** / "Discord and default audience" — Connected account
   (notch avatar + name / `Discord · @handle` + `Connected` chip +
   faint `Disconnect` word = real sign-out), Default audience
   segmented `[Private|Friends|Community]` over the real
   `share_audience` (`Private` = offline), Discord bot row (link
   code, linked channels, announce toggle).
2. **Appearance** / "Accent and reading" — Accent full width: the 7
   official masses (name + hex, `Default` on Ultraviolet,
   `● Active` only on the active one, active mass taller) +
   surface-1 preview strip. Reduce
   motion switch: a real local preference (`localStorage`,
   `src/reduce-motion.js`) that cuts CSS animation/transition in
   both windows and is honoured by the quick-log popup, panels,
   cover tilt and community previews alongside the OS
   `prefers-reduced-motion`.
3. **Quick-log popup** / "Position and hotkey" — Popup position 3×3
   miniature (64×48 cells, 2px gap) with mono readout
   `Selected · Left · middle`, persisting the real
   `modal_position`. Hotkey shown as kbd and editable: `Change`
   suspends the global shortcut and records the next
   combination (Ctrl/Alt/Win plus a key, or a function key;
   invalid combinations are named and recording continues, Esc
   or clicking elsewhere cancels and resumes the old hotkey),
   `Reset to Ctrl+Alt+F9` restores the default. The shell
   registers the new combination before persisting; a conflict
   keeps the previous hotkey active and says so.
4. **Capture & audio** / "What goes into the clip" — Capture game
   switch (the same start/stop state as the sidebar), Recording
   length segmented `[1|5|10|15 min]` over `buffer_minutes` with a
   custom 1–30 field (a custom value keeps its own checked segment
   and the disk estimate stays in the description), Game audio /
   Discord voice / Microphone switches over the real
   `audio_tracks`, Game audio source segmented
   (isolated/system), Start with Windows (autostart plugin).
5. **Clips & storage** / "Where endings live" — Clips folder
   (resolved real path in a mono field, `Change` = native picker,
   `Open` = opens the folder, `Use default` word), Storage used
   (real file count + bytes of the clips folder), Score card burn
   switch + Signed by + Card duration (real watermark settings),
   Cover cache (real count/size + clear), Game catalog (IGDB) key
   row (the least-wrong home: it is a local key for a local cache
   of games, not account or privacy data).
6. **Privacy & data** / "Your data, your call" — local-vs-server
   summary, Anonymous analytics switch (real opt-in, off by
   default), Export my data (`Export data` button; local + server
   JSON, local-only signed out), danger zone (2px `#FF9F43` border,
   mono orange title, `Delete account` outline, inline
   `Type DELETE to confirm` + input + `Delete forever` disabled
   until exact `DELETE` + `Cancel`) over the real deletion flow
   (storage files first, RPC second, local diary intact).
7. **About** / "Version and terms" — `Hundy <version>` Anton 30
   with the number in accent-bright (real version from the app,
   honest dash if unreadable), "Every ending, kept.",
   `Check for updates` outline running the real updater, the
   auto-update card's synced home under it (same state and actions
   as the corner card — see Auto-update below), `Terms of use` /
   `Privacy policy` words opening the real texts, "Made by
   Daniel Tavares" mono faint.

**Signed out.** Status reads `Saved on this PC`. The Account group
becomes the surface-1 slab (padding 32): kicker
`Account · signed out`, Anton 30 "Your endings, synced" with
"Your endings," outlined, the prototype text, primary notch
`Sign in with Discord` + ghost `Create account →` (same Discord
flow — the account is created on first login, and the slab says
so). Audience and Discord bot rows and the danger zone disappear;
the faint note takes the danger zone's place: "Deleting your
account lives inside the account: sign in to see the destructive
zone. Export and analytics work signed out, because they belong
to this PC." Everything
local stays operable. Login/logout/delete re-render the account
surfaces, danger zone, status pill and sidebar card in place, no
reload (`hundy:session-changed`).

**Honest degradations (prototype rows with no real control).**
Omitted, not faked: "Open when a game closes" switch (does not exist);
Clip length in seconds and Clip quality (capture is a
minutes-long replay buffer at the encoder's own quality);
Microphone device select (system default only); Keep original
clips switch (originals are always kept); the whole Overlay group
(no configurable overlay or REC indicator); storage limit bar
(no limit exists, so Storage used is a readout with no invented
denominator). `Create account` is the same Discord sign-in, named
as such in the slab.

## Auto-update (approved prototype, implemented 2026-12-28)

- **Quiet card, never a modal.** Surface-3 slab in the content
  corner (bottom-right, clear of the sidebar), accent bar, hard
  offset, mono kicker, Anton title with the version in
  accent-bright, word actions beside one accent-notch primary.
  It never steals focus and sits below panels/modals/palette.
  Settings > About is its synced home: the same card as a
  surface-1 slab in the settings flow, same state, same actions,
  always reachable — including while the corner card is queued,
  postponed or dismissed. While Settings is the active view the
  corner card hides; About is the surface there.
- **Checks automatic, consequences manual.** Check on launch,
  every 6 hours, and on focus after an hour. Download and restart
  only on an explicit click, in either home. The old blocking
  native dialog (download + install + restart in one step) is gone.
- **States, in words:** available (`Hundy <v> is ready to
  download`, expandable `What's new` release notes as plain text,
  `Download update` / `Remind me in 7 days` / dismiss-this-version
  ×); downloading (ten squares lighting in the accent + mono
  percentage, honest megabytes when the server sends no total);
  ready (`Restart now` / `Next launch` — the installer persists on
  disk, so next launch returns ready without re-downloading; if
  persisting failed the card says so and the word is `Later`);
  installing; postponed 7 days (confirmation, then silence for that
  version; a newer version is never suppressed); dismissed version
  (never pops up again, still downloadable in About); up to date
  (corner only after a manual check, auto-dismissing; automatic
  checks stay silent); error with `Try again`, naming the stage
  (check / download / install) and the real error — an automatic
  check failure (offline) never pops the corner, About carries it.
- **Queue, don't interrupt.** The corner card holds while Capture
  Game is recording, while the quick-log is open, while a
  log/detail panel or modal dialog is up, and while the main
  window is hidden or unfocused; it surfaces when the window is
  idle and focused. Once the user engages (Download / Restart /
  Try again / manual check) that notice may stay despite the
  queue. About names the queue reason while a card is waiting.
- **Persistence:** postponed-until + version and dismissed version
  in `localStorage`; next-launch deferral is session-only; the
  downloaded installer + sidecar live next to the diary
  (`pending-update.bin/.json`), length- and version-checked before
  reuse, cleared on install or when a check finds nothing newer.

## Fixed sidebar + family notch (2026-12-28)

- **The sidebar is structure apart from the pages.** The shell is exactly the window height; only the content column scrolls. Brand, Capture Game, navigation and the user block never scroll away, in any view, narrow or wide, panel open or closed. Banners belong to the scrolling content. Narrow windows keep the same rule: topbar and tab row fixed, content scrolls, user block anchored at the foot. The sidebar Log button reserves its space on every screen: while the Diary hero carries its own Log, the sidebar one hides with `visibility` (never `display`), keeping its exact box, so nothing in the sidebar hops when entering or leaving the Diary.
- **Logo placement** (Dan, 2026-12-29): the titlebar carries the written name only, no mark; the sidebar carries the final lockup, mark + HUNDY wordmark aligned on one row: cream trophy (`#F4F1EA`) with a negative diamond, clear space 14 grid units, minimum 16px for the mark and 24px height for a lockup, never outlined/gradient/glowing/distorted (kit and rules in `docs/brand/LEIAME.md`). Logo animations only, the rest of the app unchanged (Dan, 2026-12-29; `src/hundy-motion.js` + `src/motion.js`): `open` full-window on a visible cold start, click/key skips, never on autostart-minimized or tray restore; `entrance` on the sidebar mark after it and once as a preview when the accent changes; `unlock` on the sidebar mark when a finished game lands (celebrate toast); `loading` looping inside loading states while on screen; tray frames (kit `motion/tray-32`) loop in Rust only while recording, static app icon idle. The crystal that becomes the trophy carries **the user's accent colour**, read live; the settled mark is cream. `burn` stays unwired: the approved score seal already signs the clip and the kit burn movie is fixed red against the user's accent. No fixed brand red anywhere in the app — `#FB3640` is only the Imperial Red accent option (Dan, 2026-12-29). Reduced motion shows the final frame, static. Raster surfaces that cannot recolour at runtime stay neutral cream/night: app/tray icons (`scripts/generate-app-icons.py`; tray inherits via `default_window_icon()`, dedicated tray icons wait in `docs/brand/ico/`), installer bitmaps, site header/footer/favicon (`site/assets/logo.svg`). The kit's red app icon/avatar are marketing-only.
- **Friends is account-only in the sidebar** (Dan, 2026-12-29): signed out there is no Friends item at all; Community stays, it can be peeked without an account. Signed in, Friends carries a quiet mono "New" ticket at the row's right edge (bone on raised slab, never accent) until the Friends page is opened for the first time; seen is remembered per account on that installation and never returns for that account there. Login/logout repaint the sidebar in place; logging out from Friends lands on Community. Number keys and palette hints follow the visible sidebar (signed out, Settings is 6).
- **Sidebar user:** identity anchored at the foot of the fixed sidebar. Square avatar with the diagonal notch, name in body type, @username in mono meta, separation by mass (surface slab), no line stack. Signed in, it opens Profile; signed out it is a quiet door to Settings, where sign-in lives. **Profile has no sidebar item** (Dan, 2026-12-28): the user card is its only door -- chevron affordance, hover mass, and while Profile is up the card carries the active state (surface + accent bar, like the selected nav item). The command palette's Go to Profile goes through the same card; number keys follow the sidebar order (Diary 1 ... Settings 7). Switching Overview/Diary/Deleted never hops: panels reserve a viewport of height, scroll anchoring is off in the content column, the switch pins scrollTop, and hanging tabs are one weight (active is colour only, never width).
- **Family notch:** Library, Discover and Shelf covers carry a diagonal cut at the top right and bottom left of the art (18px). The cut is on art and overlay only: score badge, want toggle and status chip sit outside the clip and stay whole. Hover and focus draw an intentional **X** at each cut corner: one 3px stroke closing the cut along its diagonal, one shorter 3px stroke crossing it, centred on the cut and clipped by the silhouette, symmetric in both corners, identical for hover and focus. Diary covers do not carry it yet; spreading it is a separate decision.

## Window chrome + scrollbars (2026-12-28)

- **The main window wears our chrome, not Windows'.** It is undecorated (`decorations: false`, shadow kept for the resize edge and DWM shadow, Night `backgroundColor` so no white flash); a minimal 32px titlebar (`src/window.js`, end of `src/editorial.css`) is a concept inside the layout, Discord-style (Dan, 2026-12-28): not transparency for its own sake and not a band laid over the app -- no translucent strip, no divider, no backdrop blur. Brand sits on the sidebar's own inset, controls in the content's top-right corner, and the poster heroes (Diary, Discover, Profile) flow to the very top edge of the window under the glyphs; screens without a hero keep the same row over the quiet page ground and content scrolls under it. The shell is the full window; sidebar and `<main>` reserve the bar's height as top padding and each hero pulls up by that reserve, so copy never hides under the bar and poster heights are unchanged. Narrow windows keep topbar/tabs in flow under the bar, so heroes bleed to the top of `<main>` there instead of reaching the bar. Quiet chrome, not a second logo: mono uppercase name only at left, no mark (white in the blend so it inverts over art -- the accent lives in the sidebar entrance, not here); square 40px controls right (minimize / maximize-restore / close, drawn 10px glyphs). The title text and glyphs react to the backdrop like the type over the heroes (Dan, 2026-12-28): white in a `mix-blend-mode: difference` group, inverting against whatever bleeds under the bar -- near-white over dark art, dark over light art, the complementary hue over saturated art -- over a corner-only legibility feather (`.titlebar-floor`, feathered Night radial in the controls' corner alone, never a click target, no full-width band): the feather pulls busy art dark first so the inversion never washes to mid-grey, the same recipe as the hero score scrim, and no opaque box sits behind the chrome. Hover is a white wash inside the group, differenced into a visible slab on any backdrop; **close alone hovers solid red** (`#c42b1c`) with a white glyph -- that hover leaves the blend (`:has()` unblends the bar), because differenced red is not red. Focus ring is white inside the button and inverts with the glyph; unfocused window dims the white before it inverts, so the chrome steps back against every backdrop. Screens without a hero keep the same chrome over the quiet page ground, reading near-white and still. Drag by the bar, double-click toggles maximize, the glyph follows the real window state via the resize listener (button, snap and Win+arrow all stay truthful). Close is the window's own `close()`: Rust still intercepts it, so close-to-tray (and real close when no tray) behaves exactly as the native button did. The right panel owns the full window height (Dan, 2026-12-29): its hero art bleeds under the transparent titlebar like the page heroes -- no black band cutting the art -- while copy reserves the bar's height and the close X sits fixed below it, top-left in both panels, an accent notch slab that never scrolls away. Panel geometry is top:0/bottom:0/height:auto; a height:100% panel starting below the bar runs one titlebar past the window bottom and cuts the footer (the maximized-footer bug). The toast/quick-log window gets no titlebar. Permissions live in `src-tauri/capabilities/main-window.json`, main window only.
- **Window placement:** first run centers on the primary monitor's work area. After that the window reopens where the user left it -- position, size and maximized, saved in `window-state.json` beside settings (never inside Settings, which the frontend rewrites wholesale). A saved position that no longer makes sense (monitor unplugged, titlebar unreachable) centers on the primary instead; partially off-screen but reachable is pulled back inside its monitor.
- **Snap, honestly:** dragging uses `startDragging()`, a caption drag, so Aero Snap (drag to edge/top) and Win+arrow / Win+Z keep working, and edge resize keeps working on the undecorated frame. The one native behaviour given up is the **Win11 snap-layouts hover flyout** on the maximize button -- HTML cannot offer the native hit-test it needs.
- **Scrollbars are system, never OS default.** Every scrollable surface (content, right panel, palette, dropdowns, legal/keys dialogs, textarea, quick-log popup results/search) gets the same bar: thin (10px track, 6px visible thumb), square, `surface-3` thumb on transparent track, **accent on hover**, accent-bright while dragging, no arrows, no rounded thumb. WebKit pseudo-elements carry WebView2; `scrollbar-width/color` are the fallback for engines without them (scoped, because Chromium drops the pseudo-elements once the standard properties are set). The tab row never shows a bar. A native `<select>` popup list is drawn by Windows and cannot be styled -- the one exception. Legal/consent dialogs sit on `surface-3`, where that thumb would vanish, so their body bar is the one contrast exception: `input`-tone thumb on a `surface-2` track, same geometry and hover.
- **Legal/consent dialogs are a fixed frame** (Dan, 2026-12-29): header fixed at the top, actions fixed at the foot, only the body between them scrolls, and that body's scrollbar is always shown. They open at the top of the text -- initial focus lands on the body without scrolling, never on the end actions, which would pull the opening view to the bottom. Terms, sign-in consent, privacy, analytics ask and the different-account warning all share this one structure (`src/dialog.js`); no native `confirm` for consent text.
- **Legal texts are complete in-app** (Dan, 2026-12-29): Terms and Privacy dialogs show the full PT-BR + EN texts, never a summary and never "see docs/... in the repository". `docs/TERMS.md` and `docs/PRIVACY.md` are the single source; `scripts/generate-legal-text.py` generates `src/legal-text.js` from them (`--check` fails on drift). Full texts use the wide reading frame: 680px, 15px/1.65 Inter, 62ch measure, clear section headings, table rows as stacked blocks.
- **One bar at a time, none when the page fits.** The document itself never scrolls (`html`/`body` overflow hidden in the main window, including while the detail panel is open); no reserved empty gutter (`scrollbar-gutter` is `auto`, so a fitting page shows no phantom track) -- the legal dialog body is the exception above, its gutter always reserved so the shown bar never shifts the text; with a right panel or a modal dialog open, `<main>` keeps scrolling but hides its bar so the foreground surface owns the single visible one. Profile panels reserve one screenful minus titlebar and content padding, not a raw `100dvh`, so they no longer overflow by that difference.

## 10. Anti-slop prohibitions

If a change introduces any of these, it is wrong regardless of how it looks in isolation:

- No pills (chips, tabs, badges, search, buttons).
- No glassmorphism, no backdrop blur.
- No decorative gradients or glows. Accent is flat or absent — **no purple-blue gradient, ever**.
- No soft drop shadows; no border + shadow + fill together; no border on everything.
- No rounded-20 cards; no generic SaaS grey.
- No emoji as icons. Icons are drawn (SVG), mono/word actions preferred in feed.
- No centred-everything layouts.
- No copied assets or tribal art from references; no paid fonts.
- No new accent hues for sections/categories; no status colour as decoration.
- No shimmer skeletons, tilt/glow-sweep covers, springy daily motion.

## 11. Accessibility floor

- **Focus ring always visible:** 2px bone outline, offset 2px, on every interactive element. Never remove without replacement.
- **Contrast:** bone `#F4F2EC` on Night for primary text; muted `#A8B0A9` is the floor for body-adjacent text; faint `#7E877F` only for large text and mono metadata. Near-black text on accent and bone fills.
- **Targets:** ≥32px, 36px preferred. Whole row/card clickable where the row/card is the action.
- **Colour never sole carrier of meaning:** recording = dot + word; destructive = orange + verb; status = mass + mono label; selected = outline/wash + position/state; kudos = colour + weight/count change.
- Reduced motion honoured (§7). Barcode and grid are decorative (`aria-hidden`).

## 12. Migration note

- Tokens in `src/tokens.css` (colour, type scale, radius, lines, shadow, motion). Component layer in `src/system.css`, **loaded last** so it wins over legacy sheets during migration.
- Older rules (Imperial Red, Night `#000F08` ground, one-sun soft shadow, pill/rounded treatments) are superseded, not merged.
- Migrate screen by screen, Community/Friends first (weakest visual read). A screen is done when it passes §10 and §11 without exceptions, not when it merely has accent on it.
- New component or screen: compose from §8/§9 first. If it genuinely needs a new pattern, add it here in the same change — the system grows by amendment, not by local invention.

## 13. Amendments

- **Score scale, not a slider.** 21 square segments (0–10, half points, whole points taller), Anton number as protagonist, **11 as a separate outlined state** beyond the scale. Typing stays (0.1 precision), arrows step 0.5 (Shift 0.1), focus ring visible. Same component in log, edit and overlay (`src/score.js`). No round thumb, no pill, no gradient.
- **Status picker geometry.** Check box owns a fixed grid column (`18px 1fr`); the label can never slide under it. Two columns in narrow panels, four when wide. Same component for status, share audience and default audience.
- **Reactive score.** Over media only (cover art, video frame, hero), the protagonist score inverts against what is behind it via `mix-blend-mode: difference` — but inversion alone is never the legibility plan (it washes out on mid-tone/busy art). It always sits over a localized dark scrim that pulls any backdrop down first, so white+difference lands near-white, with a black stroke behind the fill for a hard edge. Small text over art (score labels, counters, meta) is plain white, bold, hard shadow, feathered dark backing where needed — never inverted. Card notch = solid white slab + black digits + hard accent shadow, readable on every cover. Never on flat surfaces (accent score there), never for body text.
- **Player.** One component (`src/player.js`) for detail and feed; trim preview keeps its editor controls. Square seek bar with accent progress + visible buffer + square thumb + hover time, mono word buttons (PLAY/PAUSE, MUTE, speed, LOOP, PIP, FULL), tabular clock, targets ≥32px. **Fullscreen is the container**, never the bare `<video>`: black letterbox, aspect preserved, no native controls, score and bar inside, controls/cursor fade after 2.5s idle while playing, Esc exits. Click video toggles, double-click fullscreen; keyboard only while the player is focused (click/tab) or fullscreen — Space/K, ←/→ ±5s, J/L ±10s, ↑/↓ volume, M mute, F fullscreen — and never leaks to global shortcuts. PiP button hides itself where the WebView lacks support.
- **Screenshot endings.** An entry carries clip, screenshot, both or neither. Capture = last frame of the replay buffer (same source as clips); attach copies an image from the PC. Preview in log/edit/detail; card cover falls back to the screenshot; share uploads the still (migration `006_screenshots.sql`) under the same audience/spoiler rules, degrading to entry-only with the file named when the migration is missing.
- **Screen tops:** Diary opens with the layered full-bleed hero (poster moment, header englobed with inverted colours). Other screens: mono eyebrow + Anton display-sm title + one useful subtitle or stats line, numbers once. Tool screens stay quiet; one poster moment per screen, maximum.
- **Panel swapping.** One right panel at a time, swapped directly: clicking any card/entry with a panel open replaces its content (log ↔ detail) without closing first. Unsaved typing asks once before discarding; cancelling keeps the panel.


## Shell, panel and picker responsiveness

- One shrink mechanism only: with a side panel open the shell's width and right margin animate together (220ms); no legacy padding may shrink it a second time. The shell is a container — header, tabs and grids respond to the width left beside the panel, not the window.
- Tabs never show a horizontal scrollbar: they compress, counts drop first, invisible scroll is the last resort. Header stays one row; capture copy and tagline yield before anything stacks.
- Visible-options picker (status, share audience, settings audience): an option never goes below 158px; the grid wraps to fewer columns, down to one, instead of crushing labels. Labels never break mid-word; the check keeps its own column.
- Settings rows stack below 760px (label + description above the control); segmented pickers wrap instead of crushing labels.
- Community media rule: clips shared are the first 30 seconds, 720p, compressed to roughly 4 MB, always prepared; the full local clip never uploads. Screenshots upload as light images in the same share.


## Avatar (Discord identity)

Square with the cut notch, monogram slab fallback when the Discord
CDN URL dies. Circles are allowed for avatars by the corner rule,
but square+notch is the Hundy signature, so identity surfaces
(feed author, friends, invites, profile) all use the square. Avatar
refreshes at sign-in/share; a stale URL degrades to the monogram,
never to a broken-image icon.

## Discord login return page (implemented 2026-12-28)

The standalone local page the browser shows after Discord OAuth,
served by the loopback listener (`oauth_loopback` in
`src-tauri/src/lib.rs`) in place of the old raw
"Done. Return to Hundy." text. Approved prototype, implemented
as designed: final mark + ghost mark, Anton state ("You're in."), one
instruction (return to Hundy), `Close this tab`, and on success
a 5s countdown bar that tries to auto-close the tab and honestly
rewrites its note ("If this tab stays open, close it by hand…") if
the browser refuses; `prefers-reduced-motion` stops the countdown
and leaves the button. Cancelled (`error=access_denied`: "No hard
feelings.") and error (any other `error`/`error_code`: "That
didn't land.") have their own states and texts, never auto-close,
and never blame the person. In the chosen app language, wearing the accent chosen in
Settings (the loopback reads it in-process and passes only the
validated enum -- one of the seven official colours -- into
the page; Dan, 2026-12-28), no network dependency: the bundled Anton/Inter latin
woff2 are embedded in the single document as data URIs, because
the listener closes as soon as the callback is answered.

**Honest degradations.** The prototype's connected-account row is
omitted: at callback time the loopback holds only the one-time
code, and identity exists only after `account.js` exchanges it
(the PKCE verifier never leaves the app), so the page invents no
handle -- Settings → Account shows the real connected row once
the exchange lands. Nothing from the callback is interpolated
into the page (no code, token or `error_description`), and the
page strips the callback query from the address bar/history on
load. The error code, sanitized to a bounded token, travels to
the app only and is shown in the Settings → Account note, which
is where the error state points. A callback with neither code nor
error gets a bare 404 and the sign-in wait continues.

## Soft delete + media-first feed

- **Deleting a shared post is a soft delete.** It leaves Community/Friends immediately, stays restorable for **7 days** in Profile → Recently deleted (days left in mono, Restore, Delete forever), and an Undo toast covers the first seconds. The confirm and the toast both say the local diary entry stays — server deletion never touches the diary. After 7 days the row and its clip/print objects are purged (Storage API first, row second; Edge Function `purge-deleted-entries` on a schedule, plus opportunistic purge of your own expired trash when the app opens/shares). Re-sharing a deleted entry restores the same row, never duplicates.
- **Feed cards show the media up front** per the Feed post structure above. Friends uses the identical card; only the header mass and the audience differ.


## Quick-log popup

The popup is specified here in full: all 9 grid positions
(left/center/right x top/middle/bottom), geometry, silhouette,
tab, diagonals, rails, sizes, spacing, type, colours, states
and animation, at the **medium animation weight**. Do not
reinterpret or "improve" it; divergence only where the real
app imposes a technical limit, named below.

"Peso" is animation weight, not stroke. Medium: card in 380ms /
out 190ms, rails in 1100ms / out 400ms, closing card delayed
until the rails retract into it; easings cubic-bezier(.7,0,.15,1)
in and cubic-bezier(.85,0,.3,1) out with reversed frames.
Center fades expanding from a central point. Reduced motion:
120ms fade only.

Silhouette: one continuous accent contour,
stroke 3, rail offset 8 from the wall, 24px diagonal run, 32px
chamfer, filled tab 160 long protruding 24 on the far edge near
the end opposite the cut. Side-wall cards 392x536 with a 208px
hero; wide cards (center, center-top, center-bottom) 640x404
with a 168px hero and two-column body. Corners sit 48px from
the perpendicular edge; left/right-middle 32px below exact
center. No border on the wall side: pulled out of the wall.
No HUNDY header, no close button; click outside, Esc or
save closes. Rails and edge are decoration (pointer-events:
none); the transparent work-area stage backdrop owns the
outside click and never covers the taskbar.

Body: Anton accent score number with step triangles beside it,
11 as its own outlined button, 20 skewed equaliser segments as
the drag surface (snap 0.5, stops at 10), one-line review with
a bottom rule, clip row (CLIP time / PREVIEW / TRIM / OPTIONS),
audio toggles in an overlay above the save row, SAVE TO DIARY
accent mass with a 16px top-right cut and a quiet Full log.
Hero takes the whole top full-bleed: real banner art (simulated
shapes only with no art), square dissolve overlay, ghost initial
inverting, quiet outlined YOU FINISHED, name protagonist.
Settings position picker is the 3x3 grid; legacy
`bottom-right` migrates to `right-bottom`.

Popup details: hero banner fills the whole hero dark, fading banner
-> black with the wall/rail side darkest, no light flat shape
when art exists and a dark fallback without art; OPTIONS is an
in-flow row (hero compacts) with an explicit CLOSE, Esc/card
click closes just the panel, never overlaying score or save —
this also fixes the wide/center card; the 11 button sits at the
right end of the equaliser bar; the score is one boxed unit
(number + bigger triangles, focus selects the number) with the
bar in its own slab; an unidentified game shows an accent
"CLICK TO PICK THE GAME" indicator in the hero (discreet
"CHANGE GAME" when identified). The silhouette
the lines draw is filled solid mass -- wall strip, diagonal
wedges and card backing in the card surface tone, tab and
contour in accent on top -- so no desktop leaks inside the
lines, while the stage outside the silhouette stays fully
transparent and click-outside still closes. Pending endings on
the Diary collapse into one counted slab (big Anton number +
PENDING ENDINGS) that opens the finish/discard queue on click;
never stacked rows over the grid. PREVIEW expands the card horizontally and the clip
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


## Card burn (approved prototype, implemented 2026-12-28)

The seal burned into the ending clip is a trophy stamp, not a
watermark and not a lower-third band: score mass, solid Night
slab, record barcode, bottom-left. It replaces the acrylic arc
band (cover, typed review, score on the right), which is gone
from the burn and from the toast preview alike. The prototype's
other corners and score buttons were specimen controls; the app
burns bottom-left only, with the entry's real score.

- **Score mass:** Anton score in a solid mass, accent fill for an
  11 and bone for every other score, accent-ink digits, diagonal
  notch cut from the mass's bottom-left corner. Scores print as
  `11`/`10` bare, otherwise one decimal (`9.0`).
- **Slab:** solid Night with a bone hairline inset, so the seal
  reads on light and dark frames alike -- no blur, no acrylic, no
  shadow. Mono kicker `Finished · Hundy` in accent-bright,
  Anton uppercase title (ellipsized, never wrapped), mono meta
  `Dec 27, 2026 · @signature` in muted, and the contained
  128x14 barcode in accent generated deterministically from the
  record (`title|score|YYYY-MM-DD`, prototype generator verbatim:
  same record, same bars, in the clip and in the preview).
- **Data, honestly threaded:** title and score from the entry;
  date from the entry's finished date (today when the log left it
  blank); signature from Settings "Signed by", printed as
  `@name`; accent is the owner's chosen accent. The review and
  the cover are not on the seal.
- **Timing:** stamps in at 0.4s (scale 1.5 -> 1 around its centre
  plus fade, settled at 0.64s), holds, leaves over the last 0.8s
  (fade + drop) so the last frame is only the game. The Card
  duration setting (2-15s, default 5) is the seal's whole window
  from clip start: stamp-in and exit keep their prototype
  lengths and the hold absorbs the setting, so 8s reproduces the
  prototype's 0.4/7.2/8.0 exactly and 5s leaves 4.2-5.0s.
- **Geometry:** prototype CSS px composed at 2x on a 1920-wide
  reference and scaled to the clip width (margin 32, seal height
  224, score type 96 in a 176-minimum mass, title 48, kicker 20,
  meta 24, barcode 256x28, notch 28, all design px). The toast
  preview renders the same seal in container units over the
  preview player, synced to playback.
- **Cost and failure:** burning still re-encodes the whole clip
  in the background after save (audio stream-copied, titles
  preserved); a failed burn keeps the original clip and warns,
  the entry stays. Off by default.
- **Declared limits:** ffmpeg drawtext cannot read the bundled
  Anton woff2, so the burn embeds an Anton TTF (converted from
  the same subset) plus DejaVu Sans Mono and passes both as
  explicit `fontfile=` on every attempt — never a fontconfig
  name lookup, which crashed the fallback burn on the bundled
  Windows ffmpeg (SUPERHOT, 2026-12-29). Drawtext has no
  letter-spacing, so the kicker/meta tracking is preview-only.
  Screenshot burn is still roadmap and will reuse this seal art.

## Behaviour rules (not visual, still binding)

- **Show / on demand / never:** cover, name, score and date show;
  review, clip, edit and delete are on demand (detail, hover);
  store ids, internal status and repeated titles never show.
- **States:** every list has loading, empty (says what to do next),
  error (says what happened, offers retry) and filled. Disabled
  keeps its place at 45% opacity. Colour is never the sole carrier
  of meaning: recording, status and errors always have words.
- **Score:** 0–10 with one decimal, then 11. Nothing between 10
  and 11; 10 and 11 have no decimal. One score breakout moment
  per screen.
- **Voice:** short, direct. A button says what it does and the
  confirmation uses the same verb. Metadata may shout in mono
  uppercase; sentences don't.
- **Keyboard:** everything works without a mouse, visible focus
  ring. Ctrl/Cmd+K palette (arrows + Enter), N new log, / search,
  1–7 views, arrows between covers, Esc closes the top layer and
  returns focus, ? lists shortcuts. The right panel keeps focus
  inside, gives it back on close, and never blocks or dims the
  page beside it. Overlay: hotkey again moves focus to it, Enter
  saves from the score, Ctrl+Enter from anywhere, Esc dismisses.
- **Perceived speed:** press feedback immediate, optimistic
  wishlist/settings with rollback, save closes the panel and
  processes the clip in background. Density with hierarchy, empty
  states that teach, feedback without modal interruption.

## Installer (approved prototype; custom installer decided 2026-12-28)

Dan decided on a custom installer: stock NSIS inner pages are
native Win32 and never reach the prototype. Plan, architecture
and slices in `docs/INSTALLER.md`; slice 1 (core + screens) is
in `installer/`. Until it passes the Windows matrix, releases
ship the stock NSIS mapping described below.

The prototype's five screens (Welcome poster, Folder & options,
Installing, Done, Uninstall) mapped onto stock Tauri NSIS — the
whole `installer.nsi` template is deliberately NOT forked: a fork
must be re-synced with every tauri-bundler release and owns the
silent/passive/updater argument handling, and breaking the updater
for poster type is a bad trade. What entered, screen by screen:

- **Welcome:** sidebar poster bitmap (`src-tauri/windows/sidebar.bmp`,
  164x314: final cream mark + HUNDY SETUP kicker, hollow EVERY
  ENDING, cream KEPT., lighting squares, ACCOUNT OPTIONAL /
  HOTKEY CTRL+ALT+F9 meta, ghost mark, FREE - BY
  DANIEL TAVARES) beside MUI welcome title "Every ending, kept." and
  the prototype lede verbatim. Version/size meta from the prototype
  is not printed: the version is in the installer file name and a
  hardcoded size would go stale — no invented numbers. Inner pages
  carry `header.bmp` (150x57) as header/uninstaller-header art.
  Bitmaps are generated by `scripts/generate-installer-assets.py`
  (Anton from `src/fonts/anton-latin.woff2`, mark from
  `docs/brand/png/hundy-mark-cream.png`, neutral cream/night:
  the installer runs before any accent is chosen).
- **Terms step (between Welcome and Folder):** `bundle.licenseFile`
  points at `src-tauri/windows/LICENSE.rtf`, generated from
  `docs/TERMS.md` + `docs/PRIVACY.md` by
  `scripts/generate-installer-license.py` (re-run after editing
  either). The file is pure-ASCII RTF (ansicpg1252, accents as
  `\'xx` escapes): WiX builds the MSI database in cp1252 and a
  single character outside it fails the release at light.exe
  (LGHT0311) — first the arrow in "Settings > Privacy", then the
  invisible UTF-8 BOM the Tauri txt-to-RTF conversion carried
  through as U+FEFF. Generating the RTF here removes the conversion,
  the BOM and raw UTF-8 from the path; the generator normalizes
  characters outside cp1252 to ASCII and refuses unknown offenders.
  NSIS shows it as the license page; the only way forward
  is "I Agree", before the folder page and before any file is
  copied. The MSI gets the same license page from the same file.
  Silent/passive updater runs skip pages, as before — acceptance is
  an interactive-install act, not re-asked on every update.
- **Folder & options:** stock directory page with the prototype's
  folder-row text ("Just the app... reinstalling never touches
  them", no admin, current-user install). Desktop shortcut and
  "Open Hundy when done" are the finish page's own checkboxes
  (Tauri desktop-shortcut checkbox; `MUI_FINISHPAGE_RUN` relabelled
  in `NSIS_HOOK_PREFINISHPAGE`). Start Menu shortcut always created.
  **Start with Windows is not switched on by the installer** — stock
  NSIS has no options page to ask on, and the app owns that choice
  (tray/Settings, off by default, Run key is the source of truth);
  the directory and finish texts say where to turn it on instead of
  faking a switch. Named limit.
- **Installing:** native MUI progress bar + file list, with
  DetailPrint lines in the prototype's voice ("your diary is not
  touched by this"). The lighting-squares + Anton-percentage screen
  needs a custom nsDialogs page, i.e. the forked template refused
  above; the squares live in the sidebar/header art. Named limit.
  The pre-existing kill-locking-processes hook (orphaned ffmpeg
  holding DLLs) runs in PREINSTALL/PREUNINSTALL. It looks processes
  up via CIM `Win32_Process.ExecutablePath`, never `Get-Process
  .Path`: this 32-bit installer launches 32-bit PowerShell, whose
  `.Path` is empty for the 64-bit app/ffmpeg, which made the first
  version of the hook a silent no-op (0.2.0 -> 0.4.0 update died
  on avcodec-62.dll). It kills only Hundy/ffmpeg under the
  install folder, app first, and polls until none remain.
- **Done:** finish title "You're kept.", prototype lede with
  Ctrl+Alt+F9, Capture/Hotkey/Account meta as text, run checkbox
  "Open Hundy when done - straight into your diary". Finish
  texts ride `NSIS_HOOK_PREFINISHPAGE` (tauri-bundler >= 2.11; older
  bundlers never insert the macro and stock texts show — harmless).
- **Uninstall:** Tauri's confirm page already asks with an
  unchecked-by-default "Delete the application data" checkbox —
  unchecked is "Keep my endings" (the default), checked deletes
  `%APPDATA%\dev.dannyahia.hundy` (diary, shelf, settings,
  capture ring, legacy clips). The confirm text spells both choices
  in the prototype's words. Finished clips live outside app data
  (`Videos\Hundy`, or the Settings clips folder captured in
  PREUNINSTALL before settings are deleted), so POSTUNINSTALL asks
  about that folder separately — only when app data was deleted,
  exact path shown, default No/keep, broad folders (profile/Videos/
  Documents/install dir) refused outright. Silent uninstalls never
  delete clips (`/DELETEAPPDATA` covers app data only). The
  Start-with-Windows Run entry pointing into the removed folder is
  cleaned up. MSI uninstall has none of this: it removes the app
  and keeps all data.
- **Ground:** Bone page ground, Night ink — a Night ground would
  leave the finish page's native checkboxes black-on-black. The
  poster darkness is the sidebar. Inner pages (license, directory,
  progress) are native Win32 and look like the OS; that is the
  honest ceiling without a forked template.

Retest on Windows before release: fresh install (Welcome poster,
I Agree gate, folder page, finish checkboxes), update over the
previous version (silent/passive path, ffmpeg orphan kill), MSI
license page, uninstall keeping data, uninstall deleting data +
clips prompt, and a custom clips folder.

- **Log/edit panel is the approved prototype (Dan, 2026-12-29).** One panel, one design for registering and editing: hero bleed at panel scale (Diary/game-page mass recipe, title + platform meta over the art, Change game as a word action), unified Steam + IGDB search in place (signed in, no key; manual is the no-result row), the popup score system (boxed giant number, up/down steppers, skewed equaliser bar, 11 as its own outlined box), platform chips, status segmented, localized date entry (field order and long preview follow the selected language), review + spoiler switch, audience segmented (Private/Friends/Community, real share intent), ending clip 16:9 or the quiet dashed no-clip line, save fixed in the footer. Editing reuses the panel; changing the game keeps score/date/review/clip, resets platform to the new game's options, and warns with undo. Identity is full Steam: Steam reads as a platform, IGDB only complements platforms and off-Steam games, conflicting ids veto a match.

- **Top 10 breathing + platform mark (Dan, 2026-12-29):** the grid uses wide gutters (48px rows / 32px columns), titles cap at two lines so rows stay even, and card meta is only the black-and-white platform symbol plus the finish date (PlayStation 1-5, Xbox original/360/One/Series, every Nintendo console -- NES, SNES, N64, GameCube, Wii, Wii U, Switch, Switch 2, Game Boy, DS, 3DS -- and Steam use Dan's supplied marks recolored white on transparency, no background, in `src/assets/platforms/`; Game Boy Advance/Color fall back to the Game Boy mark, DSi to DS, New 3DS to 3DS, Virtual Boy/unnumbered Nintendo to the generic oval; PC/manual, PSP/PS Vita and unnumbered PlayStation keep glyphs drawn in the system) -- no "clip saved" text. Same on own and public profile, and on recent-ending rows. The log panel score is the popup score system: boxed giant number with up/down steppers (hold to repeat), skewed equaliser bar snapping to half points, 11 as its own outlined box.

- **Entry detail + date + status (Dan, 2026-12-29):** entry detail is hero bleed (banner mass behind, portrait cover left of the rating, title over art) with the body scrolling and actions + share in a compact fixed footer anchored to the viewport bottom, every button whole. Date entry is one localized input (pt-BR DD/MM/YYYY, en MM/DD/YYYY) with an accent calendar icon opening a system calendar modal. Platform chips choose alone -- no redundant select/text beside them; free text only for manual games with no options. Status is editable: Finished -> Want/Playing/Abandoned warns, stashes score/review/date/clip locally, unshares, moves to shelf; logging Finished again restores from the stash. Steam hours prefill from the public profile (local SteamID, no key), named source, editable, never invented.

- **Interface size + footer/search containment (Dan, 2026-12-29):**
  Settings > Appearance carries Interface size, 75–150% in 5-point
  steps, persisted as `ui_scale_percent`. It is whole-app webview
  zoom in both windows (main, panels and quick-log popup), so
  breakpoints and container queries reflow at the scaled viewport
  instead of clipping. The entry-detail footer is a compact fixed
  grid (Pin/Edit/Delete; audience + spoiler; Share/Discord/Game
  page) that never scrolls itself -- the body above it does, short
  window included. Popup game search is contained in the card
  silhouette with its own internal list scroll; errors while
  searching land in the in-flow search note, never as a banner over
  the results. Log-panel date/calendar/hours share one aligned
  grid row: labels level, inputs one height.
