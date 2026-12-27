# Savepoint MVP — validation on Windows

Prepared 2026-12-22. Nothing was committed or published; commits, the repo
and the release are yours, under your authorship.

## Install once

1. Rust: https://rustup.rs (MSVC toolchain, default options).
2. Visual Studio C++ Build Tools (the Rust installer points you to them).
3. ffmpeg on PATH: `winget install Gyan.FFmpeg`, then open a new terminal
   and check `ffmpeg -version`.
4. Tauri CLI: `cargo install tauri-cli --version "^2"`.

## Run

```powershell
cd savepoint
cargo test -p savepoint-core
cargo tauri dev
```

## Test in this order

1. **Library**: the Library tab should list your installed Steam games with
   covers and human titles — no raw appids as names, no broken cover
   squares (games without Steam art get a designed placeholder with the
   title). Hover a cover: it lifts and shows the log action. If the list
   is empty, tell me where your Steam is installed.
2. **Diary**: log a game manually (rating 0–10, one decimal), restart the
   app, confirm the entry persisted.
3. **Capture buffer + toast**: press "Start buffer", wait ~30 seconds, open
   a game in borderless-windowed, play a bit, press **Ctrl+Alt+F9**. A
   compact toast should slide in at the bottom-right ("Saving clip…", then
   "Clip saved" with the detected game) WITHOUT freezing the app or
   stealing focus from the game. Quick-rate it in the toast and save, or
   use "Open full log" for the complete form with the clip attached.
   Pressing the hotkey again while a save is in flight is ignored.
4. **Discover**: open the Discover tab and search a game you do NOT have
   installed (e.g. "hollow knight" if it is not in your library, or any
   title). Covers should load in the same grid, cards for games already
   installed/logged carry "Installed" / "In diary" badges. Click a cover:
   the log form opens with the game linked to the Steam catalog; set a
   score, backdate "Finished on" if you like, save, and confirm it lands
   in the Diary with that date. Typing should feel instant (search is
   debounced and runs in the background). Then disconnect the internet
   and search again: you should get an honest "Search unavailable" state
   with a retry button, not a freeze.
5. **Build**: `cargo tauri build` and check the installer under
   `src-tauri/target/release/bundle`.

## Known limits to expect

- Clips are silent (no WASAPI loopback in ffmpeg). Set
  `SAVEPOINT_AUDIO_DEVICE` if you have a DirectShow loopback device.
- Exclusive fullscreen can break Desktop Duplication capture; borderless
  is the reliable mode.
- If Ctrl+Alt+F9 is taken by another app, the app still runs and the log
  button works; the console prints why registration failed.
- The clip may miss up to the last 10 seconds (the segment still being
  written is excluded so the file stays valid).
- The hotkey flow is fully asynchronous: detection snapshot first, clip
  assembly on a background thread with a 60s ffmpeg timeout. If the app
  ever stops responding on Ctrl+Alt+F9 again, that is a regression —
  report it.


## Round 3 — tray, Friday overlay, layered audio, NVENC (2026-12-22)

First build downloads new crates (wasapi, tray-icon, autostart) and
updates Cargo.lock. Then test in this order:

1. **Tray**: window opens, tray icon present. Close the window (X) — it
   hides to the tray, hotkey still works. Left-click tray reopens;
   right-click shows the menu. Start/Stop capture from the tray and from
   the main window stay in sync; tooltip shows buffer state.
2. **Autostart**: toggle "Start with Windows" (tray and main-window
   checkbox reflect each other). Log off/on: Savepoint should start in
   the tray only, no window flash. Toggle off and confirm it stays off.
3. **Friday overlay**: game running borderless, buffer on, Discord in a
   call, press Ctrl+Alt+F9. Small overlay bottom-right, game keeps
   focus. Confirm game, rate 0-10, short review, Enter — saved to the
   diary without the main window opening. Repeat with no game detected:
   inline search should open by itself; pick a result and save.
4. **Clip check** (the important one): play the saved clip and inspect
   its tracks (VLC: Tools > Codec Information, or `ffprobe clip.mp4`).
   Expect video 1080p60 H.264 plus up to three AAC tracks titled Game /
   Discord / Microphone. Mute each track in turn: Discord voices only on
   Discord, game only on Game, your voice only on Microphone. Check the
   file size (typical ~150 MB for 2 min) and that audio is roughly in
   sync with the ending.
5. **Encoder**: the capture status message names the encoder. On the
   RTX 3050 it should say NVENC. Watch GPU/CPU in Task Manager while the
   buffer runs during gameplay — NVENC should cost almost no CPU.
6. **Quit**: Quit from the tray with the buffer running; confirm no
   ffmpeg process is left behind in Task Manager.

Known risks to report back: compile errors in the new Windows code
(wasapi/tray/autostart APIs were checked against docs/source but the
shell only compiles on Windows), mic layer missing (mono device refusing
stereo autoconvert), Discord layer silent (process tree mismatch),
audio/video offset bigger than ~1s.


## Round 4 — bigger modal, settings, 5-minute buffer, trim, score card (2026-12-22)

1. **Settings**: open the new Settings tab. Pick each modal position
   (Center / Left middle / Bottom right), restart the app, confirm the
   choice persisted and Ctrl+Alt+F9 shows the 480x480 overlay there
   without stealing game focus. Default is Left middle.
2. **5-minute buffer + trim**: buffer on for 5+ minutes, hotkey. The
   overlay should offer "Trim clip". Open it: the modal grows, preview
   plays, sliders set start/end, "Preview selection" plays only that
   range. Done, then Save — the diary clip should be roughly the
   selected range (stream copy: it may start up to ~2s early, keyframe
   accuracy, never late). Also save once WITHOUT trimming and confirm
   the full ~5 minutes land. Check file sizes (~375 MB typical for
   5 min 1080p60 before trimming).
3. **Score card**: in Settings, turn the score card on (5s). Hotkey,
   rate e.g. 9.7, write a short review, save. Status should show
   "Burning score card…" and the saved clip's first seconds should show
   cover + name + score + review bottom-left, gone after 5s, audio
   tracks intact. Time how long the burn takes on NVENC. Turn it off
   and confirm clips save fast again with no card.
4. **Regression**: tray, autostart (now in Settings), Discover search,
   three audio tracks, app never freezes on the hotkey.

Known risks: shell compiles only on Windows (new commands were
code-reviewed, core is test-covered); score-card font falls back
Segoe UI -> Arial; trim preview uses the asset protocol — if the
preview is black, report it with the clip path.


## Round 5 — clips folder moves to Videos\\Savepoint (2026-12-22)

1. **Default location**: start the app, save a clip with the hotkey.
   The file should land in `Videos\Savepoint\clip-*.mp4` (the real
   known-folder Videos location, even if it is redirected), and
   Settings → Clips folder should show that path.
2. **Legacy clips**: entries saved before this change point at
   `AppData\Roaming\dev.dannyahia.savepoint\clips`. They must still
   play in the diary, and trim/score-card on them must still work
   (derived files are written to the current clips folder). Nothing
   in the old folder is moved or deleted.
3. **Change folder**: Settings → Clips folder → Browse… picks another
   folder (try one outside your home, e.g. `D:\Clips`); save a clip
   and confirm it lands there and plays in the diary. Restart the app
   and confirm the choice persisted. Typing a path by hand and
   pressing Enter also works; an unwritable path is rejected with an
   error and the previous folder stays in effect.
4. **Back to default**: "Use default (Videos\Savepoint)" restores the
   default; new clips go there again.
5. **Regression**: ring buffer still lives in AppData (no segment
   files in Videos), diary/settings unchanged, hotkey never freezes.

Known risks: the native folder picker (tauri-plugin-dialog) and the
known-folder lookup only compile/run on Windows; if Browse does
nothing or the build fails on the dialog plugin, report it — typing
the path by hand is the fallback and must keep working.


## Round 6 — lower-third burn, preview, background save, audio selection (2026-12-22)

1. **Burn design**: Settings → score card on (5s). Hotkey in a game,
   score 9.7 + a review, Save. The modal must close **immediately**;
   a small "Saved to diary" card appears bottom-right when processing
   finishes, and the entry appears in the diary then (not before).
   Play the clip: a full-width band slides up/fades in over ~0.45s at
   the bottom — cover left, SAVEPOINT eyebrow, title, review, big
   score right — holds, then slides/fades out at 5s. Audio tracks
   keep their Game/Discord/Microphone names.
2. **Preview**: hotkey again, click Preview. The clip plays with the
   band overlaid in the modal, animating in/out on the same timing;
   changing score/review/game updates it live. Toggling "Score card"
   off hides the band. Layout/timing should match the burned result;
   font rendering may differ slightly.
3. **Audio selection**: in the modal, uncheck Discord and Mic, save;
   the final clip has only the Game track. Repeat keeping only
   Discord+Mic. Settings → Clip audio sets the defaults the modal
   starts from.
4. **Isolated game audio**: with Chrome playing audio, start the
   buffer, bring the game to the front (give it ~10s), play, hotkey.
   The Game track must contain only the game — no Chrome. Alt-tab to
   Chrome and back: still isolated. Settings → System minus Discord
   restores the old behavior (Chrome back in Game, Discord out).
5. **Latent-bug regression**: stop the buffer and Quit from the tray
   with audio running (no crash); Alt+F4 with the modal focused, then
   hotkey again (modal must return); a diary clip in a custom folder
   outside home still plays after an app restart; diary covers load
   (local cover art not blocked).
6. **Regression**: trim still applies, tray/autostart, Discover,
   diary persistence, hotkey never freezes, saving with everything
   off (no card, all tracks) is still one tap.

Known risks: isolated process loopback and the foreground watcher
only run on Windows; if the Game layer goes silent in isolated mode,
report the game and what the capture status message said — System
mode is the fallback and must keep working.

## Round 7 — acrylic arc card, typewriter, 2D/3D box, preview player (2026-12-22)

1. **Card design**: Settings → score card on (5s), "Signed by" set to
   your name, box style **3D game box**. Hotkey in a game, score 9.7,
   review "escada escada escada escadaaaaa...", Save. Modal closes
   immediately; when the background burn finishes, play the clip:
   acrylic arc band (diagonal-flat-diagonal, red edge, blurred
   game behind it), game box protruding at the left gently swaying,
   game name small, review typing itself out with a cursor, your
   signature under it, 9.7 large on the right, gone by ~5s. Audio
   track names preserved. Time the burn on NVENC.
2. **Flat 2D**: switch Settings to **Flat 2D cover**, save another
   clip: cover straight, no sway, everything else identical.
3. **Preview player**: hotkey, click Preview. Play/pause button and
   clicking the video toggle playback; scrubbing the timeline moves
   through the clip with the banner appearing/disappearing at the
   right moments and the review typing in sync. Timeline shows the
   trim region (blue), the score-card window (yellow strip) and the
   playhead. Game/Discord/Mic chips toggle the audio layers (synced
   with the checkboxes); mute button works. Changing score/review
   updates the banner live. Nothing should stutter or re-encode.
4. **Regression**: trim sliders + Preview selection still work,
   saving with card off is one tap, background-save notification,
   tray, isolated audio.

## Round 8 — diary entry shows while processing (2026-12-22)

1. **Processing state**: score card on, hotkey, score + review, Save.
   Open the Diary immediately: the entry is already there with a
   "Processing" chip on the cover and "processing clip…" in the meta.
   Open it: detail shows a processing panel, not the raw clip. When
   the background job finishes (notification), the open detail swaps
   to the player by itself — no reopening — and the card chip clears.
2. **No-work save**: log a game with no clip (Discover/Library) or a
   clip with card off, no trim, all tracks: entry lands ready
   immediately, no processing flash.
3. **Interrupted**: start a save with the card on, quit Savepoint from
   the tray mid-burn, relaunch. The entry is still in the diary,
   marked "Clip issue" / "clip processing failed"; opening it shows
   the interruption warning and plays the original clip.
4. **Regression**: background-save notification, trim, track
   selection, tray, delete entry (including deleting one that is
   still processing — it stays deleted when the job finishes).


## Round 9 — Discover opens on popular games (2026-12-22)

1. **Popular on open**: start the app, open the Discover tab without
   typing anything. After a brief "Loading popular games…" the grid
   should fill with Steam's current top sellers, subtitle "Popular now
   on Steam…", cards labelled "Popular on Steam". Games you have
   installed or already logged carry "Installed" / "In diary" badges.
   Click a cover: the log form opens as before; save and confirm the
   entry lands in the Diary and the card gains the "In diary" badge
   when you come back to Discover.
2. **Search and clear**: type a title (2+ characters) — results replace
   the popular grid after a short debounce, subtitle shows the result
   count. Clear the search box completely: the popular grid returns
   immediately, with no loading state and no refetch. Typing a single
   character should also keep showing popular. Switch to another tab
   and back: popular is still there instantly (loaded once per
   session; the shell also caches it for 30 minutes).
3. **Offline, popular already loaded**: disconnect the internet, search
   something — honest "Search unavailable" with retry, no freeze.
   Clear the search: popular comes back from memory.
4. **Offline, first open**: quit Savepoint from the tray, stay offline,
   relaunch, open Discover. Expect "Popular games unavailable" with a
   retry button (not an empty grid, not a freeze). Reconnect, click
   "Try again": popular loads. (If a refresh ever fails after the
   30-minute cache expires, the old list is served and the subtitle
   says it is cached — no need to wait 30 minutes to test that.)
5. **Regression**: Discover search badges/click-to-log unchanged,
   toast inline search (Ctrl+Alt+F9 with no game detected) unchanged,
   diary/library/settings untouched, hotkey never freezes.

Known risks: the new `popular_store_games` command only compiles/runs
on Windows like the rest of the shell (core parser is unit-tested,
including the empty-top_sellers fallback to new_releases/specials).
If popular shows different games than Steam's storefront top sellers,
or bundles/packages sneak in, report what you see.

## Round 10 — Hermes design system (2026-12-22)

The base visual system now comes from Hermes ("Prancheta" dark):
monochrome layered surfaces (#101010 window, #181818 card, #1e1e1e
subtle, #1f1f1f popover), hairlines, inverted-ink primary button
(white, dark text), radii 6/8/12/16, one ease-out motion curve,
Inter-first font stack (falls back to Segoe UI if Inter is not
installed). Steam/G Hub cyan stays as the meaning colour: selection,
live capture, active tab, rating, burn edge.

1. **Main window**: Diary/Library/Discover/Settings on the new base;
   cover grid still protagonist; primary buttons white; focus ring
   blue (#3b82f6, deliberately distinct from selection cyan).
2. **Overlay**: still 480x480, check the game row / search / trim do
   not feel cramped at the larger 14px base type.
3. **Toast**: internal toast is now an inverse surface (white) —
   confirm it reads as feedback, not as a glitch.
4. **Burn preview**: unchanged colours by design (matches the burned
   video); only the surrounding chrome follows the new tokens.

## Round 11 — Stability fixes + Night/Imperial Red design system (2026-12-22)

From an external code review, integrated and re-checked:

1. **Buffer auto-starts with the app.** Launch (normal or autostart)
   and confirm capture is already running in the tray/UI without
   pressing Start. Stop it from the tray: it stays off for the
   session and the guard does not restart it. Start it again from
   the tray: works.
2. **Ring pruning.** Leave the buffer running 15+ minutes without
   saving: the `ring` folder under the app data dir stays bounded
   (~5-6 minutes of segments), it does not grow by gigabytes.
   Startup also prunes leftovers from a previous session.
3. **ffmpeg watchdog.** Kill the ffmpeg process in Task Manager while
   the buffer runs: within ~5 s the buffer restarts (new ffmpeg, UI
   status back to running). No console window appears for ffmpeg in
   a release build (`cargo tauri build`).
4. **Hotkey does not eat typed text.** Save a clip, type a rating and
   review without saving, press Ctrl+Alt+F9 again: the typed log
   survives, an error note says the new clip was kept in the clips
   folder. The rating field starts empty (placeholder 0.0); Enter
   with no rating marks it invalid instead of saving 8.0.
5. **New design system.** Night `#000F08` base, Imperial Red
   `#FB3640` primary/score/selection, errors orange, Anton display
   type on headings/brand/score, Inter embedded (no Segoe fallback),
   overlay cover 124x186 (2:3). Burn card edge, eyebrow, author and
   typewriter cursor are red now, matching the preview.

## Round 12 — polish, identity, burn text fix

1. Diary opens with the last-finish hero; covers stagger in, tilt on
   hover; segmented tabs slide; modal springs over a blurred backdrop.
2. White primary buttons; red only on score, recording and selection.
   Anton on headings/hero/score, Inter in body text.
3. Burn a long review with wide characters (MMMM WWWW ...): both
   lines type out fully, nothing clipped at the right edge.
4. Send screenshots of the overlay and the entry detail with real
   games for the next design pass.

## Round 13 — want-to-play list (2026-12-22)

1. Library and Discover cards: hover a cover, "+ Want" pill appears
   top-right. Add a game; the pill turns red "✓ Want", a "Want to
   play" badge lands on the card, and the Want to play tab count
   goes up. Click the pill again to remove.
2. Add the same game twice (Library, then Discover): no duplicate,
   toast says it is already on the shelf. Try adding a game already
   in the diary: refused with a message, nothing added.
3. Want to play tab: cover grid, newest first, "Added <date>" meta.
   The × on hover removes. Empty the list and check the empty state
   points at Discover.
4. Click a wishlist cover: the log form opens pre-filled; save with
   a score and the game lands in the Diary and leaves Want to play
   by itself. Repeat by logging a listed game from Library/Discover
   or the hotkey modal — it leaves the shelf either way.
5. Restart the app: the list is still there (`wishlist.json` next to
   `diary.json` in the app data folder).

## Round 14 — idea batch (2026-12-22 night)

1. Discover search "Resident Evil": Requiem and Veronica now show
   portrait covers (art lives on Steam's store_item_assets host; the
   cover chain tries it before the legacy CDN).
2. Discover with empty search: popular grid shows games only, no
   Steam Deck/Machine/Frame/Controller hardware cards.
3. Library/Discover cards: single "+ Want"/"✓ Want" pill top-right,
   nothing overlapping or clipped at the cover top.
4. Hotkey overlay: detected game shows as a closed selection; the
   search list only opens after clicking it. Same in the main log
   form's installed-game picker.
5. Settings: no 3D box option; burn card cover is flat 2D.
6. Diary detail → Edit entry: change rating/review/date, save, list
   and detail update in place. Attach clip from PC in the log form
   and in edit; the file is copied into the clips folder.
7. Settings → Capture buffer minutes (1–30): set 2, save a clip and
   confirm it covers ~2 minutes; set back to 5. Disk estimate in the
   settings card follows the value.

## Round 15 — hash-folder covers + clipped Discover title (2026-12-22 night)

Round 14's cover fix was wrong: newer games keep each asset under a
per-asset hash folder (`…/apps/<appid>/<hash>/capsule_231x87.jpg`), so
every guessed canonical path 404s and only the exact payload URL
(`tiny_image`/`large_capsule_image`) is real art. The frontend also
dropped the backend candidate list and rebuilt guessed URLs. Now the
exact payload URL is the persisted primary and always ends the chain;
portrait guesses still come first for games that have them. There is
no public vertical capsule for these games (appdetails only returns
header/capsule), so the real capsule is center-cropped into the 2:3
card. Placeholder letter only when Steam hands us no image at all.

1. Discover search "Resident Evil": Requiem and Veronica show real
   capsule art (cropped), no letter placeholder.
2. Add Requiem to Want to play / log it: cover survives restart
   (persisted URL resolves).
3. Switch to Discover from a scrolled tab: heading fully visible,
   not clipped under the topbar; search focus does not scroll.

## Round 16 — real portrait covers via GetItems + local cache (2026-12-22 night)

Round 15's "no public vertical capsule" was wrong too: the keyless
`IStoreBrowseService/GetItems` endpoint returns exact asset metadata,
hash folders included. Verified live: Requiem (3764200)
`library_capsule_2x.jpg` answers 200 at 600x900, Veronica (4824610)
`library_capsule.jpg` 200 at 300x450. Discover search/popular and
Library now enrich covers from GetItems (session cache, best-effort:
offline keeps the old chain); installed games first try the Steam
client's `appcache/librarycache` (canonical, hash-subfolder and
legacy flat layouts). CSP now allows the shared.akamai art host,
which was silently blocking exact URLs before.

1. Discover search "Resident Evil": Requiem and Veronica show real
   portrait covers, not cropped capsules.
2. Library: installed games show portrait covers; go offline and
   reopen — installed covers still show (local cache), Discover
   degrades to the previous chain without breaking.
3. Log Requiem: diary/wishlist cover is the portrait capsule and
   survives restart.
