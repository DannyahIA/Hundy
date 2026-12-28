# Savepoint Design System — Editorial organizado (B+C)

**Editorial organizado** — B Brutalismo editorial as the soul, C Launcher moderno as the organisation (quiet sidebar, minimal chrome, air). Modern brutalism/maximalism without clutter: one huge thing per screen, the rest quiet. Blueprint is seasoning for specific things only (year card, empty, celebration, ticket), never the base.

Source of truth for Savepoint's visual system. The specimens and sizes here are contract — the app repeats sizes, outlined/filled numbers, buttons, tags and spacing, and divergence is a bug. Tokens live in `src/tokens.css`; layers load `base.css` → `layout.css` → `system.css` → `editorial.css` (the B+C layer, last).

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

- **The accent is a user-chosen token** . Ultraviolet is the brand default and what marketing/screenshots use. Settings offers the official list below as solid swatch masses with mono names; selection is the accent outline. The choice applies instantly everywhere via `--accent` and its derived tokens — main window, quick-log overlay, toasts, year-card canvas, and the score-card burn (Rust `AccentColor`). No surface hardcodes an accent hex; grep before shipping.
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

The official accent list (§3) as solid swatch masses: flat colour
slab, mono uppercase name under it, surface-2 ground, accent
outline on the chosen one, bone focus ring. Radio semantics, same
keyboard behaviour as the status picker. Picking applies instantly
app-wide and persists in settings; a failed save rolls the colour
back visibly.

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
- **Discover:** the family's single poster moment is the featured slot, built with the Diary hero recipe exactly: top popular game full-bleed inside the content area (never over the sidebar), banner filling the right mass and dissolving into breathing squares behind the title, cut initial inverting over the art, meta mono + quiet outlined word over the protagonist title, actions last, rank (#1 top seller) where the Diary score sits, inverting over the corner scrim. The poster bleeds behind the whole page head -- Steam catalog eyebrow and search included -- the way the Diary hero englobes its header (no subtitle line under the eyebrow); the search follows the Diary text-over-image scheme over the art (bold white label with the hard safety shadow and no opaque slab, translucent field so the banner breathes through, legibility floor with a feathered top band) and its dropdown sits above everything, never clipped. The whole hero is clickable and opens that game's log flow (stretched hit button under the head and the copy, cursor + visible focus); Log as finished and + Want keep their own actions above it, and clicking the search, its label or the dropdown never opens the log. No featured game (searching, loading, empty) means no bleed: the head is plain ground. No flat accent slab with a smooth fade, no notch clip on the slot. Search carries the same visible mono label as the Library tool-bar. Community average belongs to the game page (needs an IGDB match and sign-in); a Steam popular row labels what is true instead of inventing a number. Search is Steam-style: typing opens a suggestion dropdown, only Enter updates the page, clicking a suggestion opens that game's log flow. Tool grid below; results are cover cards, same as Library.
- **Shelf:** tool moment, same quiet 3:4 grid. Segmented status filter (All / Want / Playing / Abandoned) with mono counts, hanging below the tool-bar rule right-aligned and glued to it, active inverted white, same gesture as Library and the Diary grouping switch; status lives in the filter counts and one quiet **Move** menu per card (current section marked, Remove in the same menu) — never chip + buttons repeating it.
- **Community:** quiet tool screen, no hero, no head slab: mono kicker (`Public feed`, faint), Anton 36 title, muted 14 subtitle, `+ Log a finished game` CTA at right; white 2px rule with hanging filter tabs (All / Clips / Reviews / 11s, active inverted white) and recent count at left. Feed column max 760px, left-aligned, 48px gap. Card has no box: author row (40px notch avatar, name + `@handle · finished`, mono time right, accent `11` above it), media always 16:9 with 20px diagonal notch, ghost initial, lower scrim, `You finished` kicker + Anton title over the art, play chip top-left when a clip exists (no clip keeps the same 16:9 with cover art, only the chip is missing), white score slab 48px bottom-right (only the 11 in accent), review muted max 640px with the opening sentence in bone, mono word actions (Kudos · N with accent+bold when given; own post swaps in Delete post at right, soft delete to an in-place tombstone with Undo). Spoiler veil blurs media and review until tapped. Public-feed footer with Load more. Empty/loading/signed-out replace the whole content (outlined headline, flat pulsing skeletons, sign-in state).
- **Friends:** same head (kicker `Your circle`, subtitle counts friends and waiting invites, no CTA), same feed card, circle before feed: friend-code ticket (surface-2, caption, code in mono clamp 24–36 as protagonist, generated barcode contained at 224×20 below it, muted explainer, Copy code bordered button + Rotate word action) beside the find box (surface-1, one input for username or code, person rows with Invite), Invites section (Anton 30, waiting count, Accept bordered + Decline word action), quiet presence strip (32px notch avatar + name + dot), then hang filters (All / Clips / 11s) and the feed. Webhook stays quiet at the foot. Empty circle and signed-out states replace the whole content.
- **Settings:** rows on rules, no cards-in-cards. Default sharing audience (Community / Friends only / Offline only) is a visible-options picker; it governs auto-posting only — manual share per entry always overrides, including Offline. Asked once, non-blocking, after the first save while signed in; until answered nothing auto-posts. Section heads: mono kicker + 2px rule. Each row: label + description left, control right. Destructive zone last, orange words.
- **Overlay:** per §8. Poster header, giant score, save = celebration.
- **Year card:** poster format — Night ground, outlined year above solid Anton headline, protagonist numbers (games, hours, top score), small barcode ticket generated from the year record. Built to be screenshotted/shared.

## Fixed sidebar + family notch (2026-12-28)

- **The sidebar is structure apart from the pages.** The shell is exactly the window height; only the content column scrolls. Brand, Capture Game, navigation and the user block never scroll away, in any view, narrow or wide, panel open or closed. Banners belong to the scrolling content. Narrow windows keep the same rule: topbar and tab row fixed, content scrolls, user block anchored at the foot. The sidebar Log button reserves its space on every screen: while the Diary hero carries its own Log, the sidebar one hides with `visibility` (never `display`), keeping its exact box, so nothing in the sidebar hops when entering or leaving the Diary.
- **Sidebar user:** identity anchored at the foot of the fixed sidebar. Square avatar with the diagonal notch, name in body type, @username in mono meta, separation by mass (surface slab), no line stack. Signed in, it opens Profile; signed out it is a quiet door to Settings, where sign-in lives. **Profile has no sidebar item** (Dan, 2026-12-28): the user card is its only door -- chevron affordance, hover mass, and while Profile is up the card carries the active state (surface + accent bar, like the selected nav item). The command palette's Go to Profile goes through the same card; number keys follow the sidebar order (Diary 1 ... Settings 7). Switching Overview/Diary/Deleted never hops: panels reserve a viewport of height, scroll anchoring is off in the content column, the switch pins scrollTop, and hanging tabs are one weight (active is colour only, never width).
- **Family notch:** Library, Discover and Shelf covers carry a diagonal cut at the top right and bottom left of the art (18px). The cut is on art and overlay only: score badge, want toggle and status chip sit outside the clip and stay whole. Hover and focus draw an intentional **X** at each cut corner: one 3px stroke closing the cut along its diagonal, one shorter 3px stroke crossing it, centred on the cut and clipped by the silhouette, symmetric in both corners, identical for hover and focus. Diary covers do not carry it yet; spreading it is a separate decision.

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
- Settings cards are only as tall as their content, aligned to the top of their row, one padding and title rhythm.
- Community media rule: clips shared are the first 30 seconds, 720p, compressed to roughly 4 MB, always prepared; the full local clip never uploads. Screenshots upload as light images in the same share.


## Avatar (Discord identity)

Square with the cut notch, monogram slab fallback when the Discord
CDN URL dies. Circles are allowed for avatars by the corner rule,
but square+notch is the Savepoint signature, so identity surfaces
(feed author, friends, invites, profile) all use the square. Avatar
refreshes at sign-in/share; a stale URL degrades to the monogram,
never to a broken-image icon.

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
No SAVEPOINT header, no close button; click outside, Esc or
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
