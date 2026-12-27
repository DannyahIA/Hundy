# Savepoint: identity and interface rules

**The visual system is [DESIGN-SYSTEM.md](DESIGN-SYSTEM.md) — "Poster &
Blueprint" (2026-12-26), built from Dan's three references: solid
brutalism with a game soul.** That file is the source of truth for
colour, type, corners, lines, shadows, components, screen patterns
and anti-slop prohibitions. Tokens live in `src/tokens.css`; the
component layer is `src/system.css`, loaded last. If anything below
or in older docs conflicts with DESIGN-SYSTEM.md, that file wins.

What changed on 2026-12-26: Imperial Red retired for Ultraviolet
`#B84BF0` (same meaning: score, recording/live, selection); Night
went darker and flatter (`#050807`, flat slabs); corners square
(2px on controls/covers, circles only for dot/avatar/switch/play);
soft one-sun shadows replaced by one hard offset shadow on floating
surfaces only; Anton became architecture (poster titles, outlined
type as hierarchy), mono uppercase carries metadata. The same-day
anti-line pass (gap/tone instead of boxes, faint row dividers,
outline only on selection, no pills) is absorbed into the system;
its "no border where space separates" survives, now alongside
structural 2px rules that divide regions on purpose.

## Behaviour rules that are not visual (still binding)

### Show or hide
| Show | On demand (detail, hover) | Never |
|---|---|---|
| cover, name, score, date | review, clip, edit, delete | store ids, internal status, repeated titles |

### States
Every list has loading, empty (says what to do next), error (says
what happened and offers retry) and filled. Disabled keeps its place
and drops to 45% opacity. Colour is never the sole carrier of
meaning: recording, status and errors always have words.

### Score
0 to 10 with one decimal, then 11. Nothing between 10 and 11; 10 and
11 have no decimal. The score may break out of its container (over
the clip, bottom left). One such moment per screen.

### Voice
Short, direct. A button says what it does, and the confirmation uses
the same verb. Metadata may shout in mono uppercase; sentences don't.

### Keyboard
- Everything works without a mouse, with a visible focus ring.
- Ctrl/Cmd+K command palette: every view and main action, arrows +
  Enter, hints inline. N new log, / search, 1–7 views, arrows move
  between covers, Esc closes the top layer and returns focus,
  ? lists shortcuts.
- The right panel keeps focus inside and gives it back on close; it
  never blocks or dims the page beside it.
- Overlay: the global hotkey again moves focus to it; Enter saves
  from the score, Ctrl+Enter from anywhere; Esc dismisses. The
  overlay is the only modal surface, by design (separate window).

### Layout invariants
- Top bar and tab row. No sidebar.
- Entry detail and log are a right side panel: the list makes room
  and stays clickable. From 900px content shrinks beside the panel;
  below that the panel covers it. Down to 640px nothing scrolls
  sideways.
- Perceived speed (Linear lesson, kept): press feedback immediate,
  optimistic wishlist/settings with rollback, save closes the panel
  and processes the clip in background (Processing state in Diary).
  Density with hierarchy, empty states that teach, feedback without
  modal interruption. Not adopted: table density for the diary
  (covers are the content), muted everything-grey (Ultraviolet
  carries meaning).
