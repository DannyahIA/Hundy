# Savepoint

A Letterboxd for games, for PC. Signed out, everything stays on your PC; an optional account adds private sync of your diary/shelf metadata (clips stay local), friends and sharing.

You finish a game. You press **Ctrl+Alt+F9**. Savepoint saves the last
minutes from its replay buffer (length configurable, 1–30, default 5) in the background and shows a
Friday/Medal-style overlay (position configurable: center, left-middle
or bottom-right) with the game
it detected running. Confirm the game (or search inline if detection
missed), give it a **0–10 rating** (one decimal place, e.g. 8.5) and a
short review, save, done — the main window never opens. It lands in your
diary: a grid of covers, ratings, reviews and ending clips. Savepoint
lives in the system tray as a light background app; closing the window
minimizes to the tray, and starting with Windows is an opt-in toggle. The
capture buffer starts with the app (stop it from the tray for the
session), prunes its ring every few seconds, and restarts its ffmpeg
if it dies.
The design system is Savepoint's own, "Poster & Blueprint": solid
brutalism with a game soul — flat Night `#050807` slabs, Ultraviolet
`#B84BF0` as the one action and meaning colour (primary button,
selection, live capture, rating, burn edge), orange reserved for
errors, square corners, structural rules, Anton as poster type,
Inter for UI and mono for metadata — Anton and Inter embedded under
the SIL Open Font License. Tokens live in `src/tokens.css`, shared by
the main window and the overlay; the system is documented in
`docs/DESIGN-SYSTEM.md`.

## How it works

Diary entries stay editable after saving (rating, review, date,
clip), and a clip can also come from a video file already on the PC
("Attach clip from PC" copies it into the clips folder, up to 4 GiB).
Discover opens on popular games (hardware filtered out) and searches
the Steam catalog; exact portrait covers come from Steam's keyless
GetItems asset metadata (hash-folder art included) and, for installed
games, the Steam client's own library cache, so newer games
whose art only exists on `store_item_assets` still show portrait
capsules. Design analysis for the next fronts (Steam account library,
audio mixer, community/Discord share) lives in `docs/ANALYSIS-next.md`;
the living task list is `docs/TODO.md`.

- **Installed games**: Savepoint reads your local Steam library
  (`libraryfolders.vdf` + `appmanifest_*.acf`). Manifests with a missing
  or placeholder name (numeric/appid-style, seen on tools and partial
  installs) fall back to the cleaned install directory, so the library
  always shows human titles. Covers come from the Steam client's local
  library cache and Steam's keyless GetItems asset metadata by appid —
  no API key — walking a fallback chain (exact portrait capsule, then
  landscape art) before landing on a designed placeholder with the
  game's title, so a cover is never a broken square.
- **Running game**: on Windows, the foreground window's process is matched
  against your library by install directory, so the log form knows what you
  just finished.
- **Replay buffer (video)**: an ffmpeg sidecar records the desktop at
  60fps into 10-second MPEG-TS segments in a ring directory (Desktop
  Duplication via `ddagrab`, `gdigrab` fallback). The encoder is probed at
  startup: **NVENC > AMF > Quick Sync > libx264 > OpenH264**. Hardware encoders take the D3D11
  frames straight from `ddagrab` (zero-copy, no `hwdownload`); only the
  software fallback downloads to system memory. NVENC runs preset p5,
  CQ23 VBR capped at 16 Mbit/s, so a typical 1080p60 five-minute clip lands
  around 375 MB at the default five minutes (trim it down in the overlay before saving) and quiet scenes far below that. If the chosen encoder
  dies on startup, capture walks down the chain automatically.
- **Replay buffer (audio, three layers)**: ffmpeg has no WASAPI loopback,
  so audio is captured natively in Rust (`wasapi` crate) on its own
  threads, as float32 48kHz stereo WAV segments on the same 10-second
  Unix grid as the video. Three separate layers: **Game** (isolated to
  the detected game's own process tree via WASAPI process loopback in
  include mode — Chrome, Spotify and notifications never enter the
  layer; a foreground watcher retargets it when a known game comes to
  the front, and until one is detected it falls back to system-minus-
  Discord, which Settings can also pin), **Discord** (only Discord's
  process tree, include mode), and **Microphone** (default capture
  device). Which layers make the final clip is selectable in Settings
  and per clip in the overlay (Game/Discord/Mic checkboxes); dropping
  one is a stream-copy remux at save time. Saving muxes whichever layers
  cover the window as separate titled AAC tracks (192/128/128 kbit/s) —
  mute or rebalance a layer in any editor. No Discord running means no
  Discord track and Game falls back to full system loopback. Audio layers
  align with each other to the sample; against the video the residual is
  about ±1s (segment-start approximation), fine for endings, not
  lip-sync. The audio ring costs ~69 MB of disk per layer.
- **Discover**: opening the Discover tab shows what is popular on Steam
  right now, Steam-style — no search needed — and searching swaps the
  grid to catalog results; clearing the search returns to the popular
  list. Log any game from either, installed or not — Friday-style.
  Popular comes from Steam's public, keyless featured-categories
  endpoint (`store.steampowered.com/api/featuredcategories/`, the
  `top_sellers` section; if that ever comes back empty, the parser
  falls back to `new_releases`, then `specials`, deduplicated —
  bundles/packages are filtered out), loaded lazily on the first tab
  opening and kept for the session, with a 30-minute in-memory cache in
  the shell: reopening the tab or clearing a search does not refetch,
  and if a refresh past the TTL fails, the expired list is served and
  the subtitle says it is cached. Search uses the equally keyless
  storefront search endpoint (`store.steampowered.com/api/storesearch/`,
  relevance-ordered, ~10 results, no pagination). Both are fetched from
  Rust with `ureq` on a background thread with an 8s timeout, so offline
  or slow network shows an honest empty state with retry instead of
  freezing the app. Cards badge games already installed or already in
  your diary. This is the one feature that needs a connection;
  everything else stays local.
- **Trim on save**: the overlay's "Trim clip" button expands a simple
  editor over the saved five minutes — preview, start/end sliders, only
  what already happened. The cut is applied on save with stream copy
  (no re-encode); keyframes every 2 seconds keep it accurate to ~2s
  (it can start up to ~2s early, never late). Saving without trimming
  stays one tap.
- **Score card (optional, off by default)**: a PlayStation
  trophy-style acrylic arc band across the bottom of the clip —
  faceted outline (diagonal down from the left, flat middle,
  diagonal up on the right), the clip's own bottom strip blurred
  and darkened behind it, Ultraviolet edge line. The game sits at the
  left as a box protruding above the band: flat 2D cover or
  pseudo-3D box with spine shading and a gentle perspective sway
  (Settings). Game name small above the review, the review typing
  itself out line by line with a cursor, your signature under it
  (Settings → "Signed by"), score large on the right. Duration
  configurable (2–15s). Burning re-encodes the whole clip in the
  background (NVENC: well under clip duration; libx264: possibly
  minutes), audio stream-copied untouched with track titles
  preserved; leave it off and clips stay pure stream copy.
- **Preview player**: the modal's Preview/Trim panel is a small
  editor-style player — play/pause, scrub timeline showing the
  kept trim region, the score-card window and the playhead, and
  Game/Discord/Mic chips for the audio layers. The banner is a
  live HTML overlay synced to playback (same layout, arc,
  typewriter and timing; font/blur rendering approximate), so
  previewing never re-encodes anything.
- **Background save**: pressing Save closes the modal immediately and
  the entry appears in the diary right away, marked **Processing**
  while trim, audio-track selection and the score-card burn run on a
  worker thread. Opening it shows a processing state that swaps to
  the player by itself when the clip is ready; a small bottom-right
  notification reports the outcome. The state is persisted — closing
  the app mid-processing recovers the entry as failed/interrupted on
  the next launch, original clip kept (a failed step likewise keeps
  the best clip available, never loses the log).
- **Clips folder**: saved clips are user media, so they live in
  `Videos\Savepoint` by default (the OS known-folder location), not in
  AppData. Settings can point them at any folder (native picker or typed
  path, validated writable before it persists); the choice is stored in
  `settings.json` (`clips_dir`, `null` = default). Changing it affects
  only new clips: clips saved earlier — including the old AppData
  location from before this move — are never moved or deleted, and diary
  entries pointing there keep playing, trimming and burning cards. The
  temporary capture ring, diary and settings stay in the app data
  directory.
- **Settings**: modal position, score card on/off + duration +
  signature name + 2D/3D box style, clip
  audio layers + game-audio source (isolated/system), clips folder,
  Start with Windows — persisted locally in `settings.json`.
- **Want to play**: a someday shelf next to the diary. The "+ Want"
  pill on any Library or Discover cover adds the game (a game already
  in the diary is refused with a message, never duplicated); the
  Want to play tab shows the shelf as the same cover grid, and
  clicking a cover opens the normal log flow — saving the entry
  moves the game to the diary and off the shelf in the same motion,
  however the log was started. Persisted in its own `wishlist.json`
  next to `diary.json`, written atomically; rows carry `added_at`,
  `updated_at` and a `deleted_at` tombstone (removal is logical,
  re-adding revives the row), the shape a future optional sync
  needs. The diary schema is untouched.
- **Diary**: a single JSON file in the app data directory, written
  atomically. Small volume, no native dependency, easy to back up.

## Honest limits (MVP)

- **Windows is the target platform.** On other platforms the running-game
  detection is a stub and capture uses a synthetic test source.
- **Discord must be running when capture starts** to get its own layer
  (process loopback binds to a live process tree). Opened later, it is
  absent until capture restarts (in isolated mode it never lands in
  Game). Process loopback needs Windows 10 2004+; older builds degrade
  to system loopback + mic.
- **Isolated game audio** binds to the detected Steam game's process
  tree. A game whose audio runs in a separate helper process outside
  that tree, or a non-Steam game, falls back to system-minus-Discord.
  Retargeting when a game comes to the front rewrites the in-progress
  10-second audio segment, so up to one segment of pre-game audio is
  replaced.
- **Switching the default audio device mid-capture** ends that layer
  (segments already written stay valid); restart capture to pick the new
  device up.
- **Borderless-windowed beats exclusive fullscreen** for Desktop
  Duplication capture.
- **ffmpeg ships with the installer** (bundled LGPL build, no
  libx264; see docs/FFMPEG.md and THIRD-PARTY-NOTICES.md). Dev
  builds fall back to ffmpeg on PATH and say so honestly; the diary
  and community work without it, and an attached mp4 within the
  size limit still shares. Captured clips are never uploaded raw
  (they carry Discord/microphone tracks).
- Steam only for now (library and catalog); Epic/GOG detection and
  configurable hotkeys are post-MVP. Discover (popular list and catalog
  search) needs internet; search returns Steam's top matches only — no
  pagination, DLC/bundles can appear in search results (the popular
  list filters them out).

## Build on Windows

Prerequisites: [Rust](https://rustup.rs) (MSVC toolchain), Visual Studio
C++ Build Tools, WebView2 (preinstalled on Windows 11), and the Tauri
CLI. ffmpeg on PATH is only for dev capture; release builds bundle it.

```powershell
cargo install tauri-cli --version "^2"
git clone <this repo>
cd savepoint
cargo tauri dev     # run in development (ffmpeg from PATH if present)
# Release: fetch the pinned bundled ffmpeg, then build with it
powershell -ExecutionPolicy Bypass -File scripts\fetch-ffmpeg.ps1
cargo tauri build --config src-tauri\tauri.release.conf.json
```

## Development

```bash
cargo test -p savepoint-core   # portable logic: Steam parsing, diary, clip ring planning
```

Layout:

- `crates/savepoint-core` — portable, unit-tested logic (Steam library
  parsing, diary store, rating validation, segment ring planning,
  running-game matching, storefront popular/search parsing, settings, trim and score-card planning).
- `src-tauri` — Tauri shell: commands, global hotkey, foreground-window
  detection (`cfg(windows)`), ffmpeg capture, WASAPI audio layers, tray.
- `src` — frontend, plain HTML/CSS/JS, no build step.

## License

MIT. See [LICENSE](LICENSE). Bundled FFmpeg is LGPL; see
[THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md). Privacy:
[docs/PRIVACY.md](docs/PRIVACY.md), security model:
[docs/SECURITY.md](docs/SECURITY.md), data inventory:
[docs/DATA-INVENTORY.md](docs/DATA-INVENTORY.md), terms:
[docs/TERMS.md](docs/TERMS.md).

## Catalog, Discord bot and external clips (2026-12-27)

- **Any-platform catalog:** Discover now also searches IGDB (bring
  your own free Twitch/IGDB key, Settings → Game catalog; see
  [docs/CATALOG.md](docs/CATALOG.md)) or takes a manual entry. You
  mark the platform yourself — no Epic/GOG/console connectors, no
  account linking. Steam library/Discover remain the shortcut.
- **Cover cache:** covers are cached locally as resized WebP
  thumbnails (Settings → Cover cache shows size and clears it).
- **Discord bot:** link a channel in Settings and shared endings
  can be announced there by the Savepoint bot. Setup for the
  maintainer is in [docs/DISCORD-BOT.md](docs/DISCORD-BOT.md);
  only explicitly shared endings are ever sent.
- **External clip links:** a log can carry a YouTube/Streamable/
  Vimeo link instead of uploading media; the community sees the
  embed. Design and the R2 upgrade path:
  [docs/MEDIA-SHARING.md](docs/MEDIA-SHARING.md).
- **Game page:** catalog logs carry their IGDB id, and every
  shared post with one opens a Letterboxd-style game page —
  community average and rating distribution (only from posts
  shared publicly, average hidden until 3 people rated), friends'
  ratings on top, public reviews, and want/playing counts from an
  explicit public mark on the page. Your private diary and shelf
  never feed the aggregates. Needs `supabase/013_game_page.sql`.
- **Analytics:** named events only, opt-in, no content — contract
  and full event list in [docs/ANALYTICS.md](docs/ANALYTICS.md).
  The public project API key ships in `src/posthog-config.js`
  (ingest-only, cannot read data; emptying it = fully off, no banner).
