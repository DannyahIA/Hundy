<h1 align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/brand/png/hundy-horizontal-cream.png">
    <img src="docs/brand/png/hundy-horizontal-night.png" alt="Hundy" width="360">
  </picture>
</h1>

**Log the ending.** Hundy is a diary for the games you finish: when the
credits roll, one hotkey saves a clip of the final minutes, and you add
your rating and what you thought — without ever leaving the game.

*Hundy was formerly called Savepoint. Same app, same diary — the name
changed because "hundy" is what speedrunners call a 100% clear, and
finishing a game properly deserves its own word.*

![Hundy diary — your endings, in the order they happened](docs/screenshots/diary.png)

## The moment it keeps

You just beat the final boss. The ending is playing, your friends are
screaming in Discord, and you know that in a week you'll remember
*that* you finished it, but not how it felt.

Hundy is already recording a rolling replay buffer in the background.
Press **Ctrl+Alt+F9** and it saves the last minutes (5 by default,
configurable from 1 to 30), pops a small overlay over your game with
the title it detected, and asks for two things: a **rating from 0 to
10** and a short review. Save, and you're back in the game. The entry
lands in your diary — a grid of covers with your ratings, reviews and
ending clips, like a shelf of everything you've ever finished.

## How it works

1. **Play.** Hundy sits quietly in the system tray, keeping a replay
   buffer of your screen. It knows which Steam game is running.
2. **Finish.** Press **Ctrl+Alt+F9**. The last minutes are saved and
   the log overlay appears — game already filled in.
3. **Rate it.** Give it a score (one decimal place, so 8.5 is a real
   opinion), write a line or two, optionally trim the clip and pick
   which audio layers stay in it.
4. **Keep it.** The entry joins your diary. Edit it later, share it
   with friends, or just scroll your shelf of endings.

No game running, or finished something on console? You can also log
any game by hand: search the Steam catalog, search IGDB with your own
free key, or type it in manually and mark the platform yourself. A
clip can come from a video file already on your PC, or be a
YouTube/Streamable/Vimeo link instead of an upload.

## What you get

- **A diary of endings** — covers, ratings, reviews, dates and clips,
  editable after the fact. Plus a "want to play" shelf for what's next.
- **Clips with real audio layers** — game, Discord and microphone are
  recorded as separate tracks. Keep the call, drop your mic, or ship
  game audio only; your choice per clip. Game audio is isolated to the
  game's own process, so Chrome and Spotify never leak in.
- **Trim before you save** — cut the saved minutes down to the part
  that matters, right in the overlay, with a preview player.
- **Score seal** — optionally burn a trophy stamp into the clip: your
  score, the game, the date, your signature. Off by default.
- **Your Steam library, already there** — installed games are read
  locally, covers included, no API key and no account linking.
  Discover shows what's popular on Steam and searches the catalog for
  games you don't own yet.
- **Friends and community (optional)** — sign in with Discord to sync
  your diary between PCs, see friends' endings, and open a game page
  with the community's average rating and reviews. Link a Discord
  channel and shared endings can be announced there by the Hundy bot.
- **Light and out of the way** — a tray app. Closing the window
  minimizes it; starting with Windows is your choice. Capture uses
  your GPU's hardware encoder (NVENC, AMF or Quick Sync) when
  available, so the buffer costs almost nothing while you play.

## Screenshots

<table>
  <tr>
    <td width="50%">
      <img src="docs/screenshots/quick-log.png" alt="Quick-log overlay over the game">
      <br><em>The quick-log overlay: one hotkey, your score, a line about it — without leaving the game.</em>
    </td>
    <td width="50%">
      <img src="docs/screenshots/library.png" alt="Steam library detected on this PC">
      <br><em>Your installed Steam games, read locally with covers. Click a cover to log it as finished.</em>
    </td>
  </tr>
</table>

![Discover — popular now on Steam](docs/screenshots/discover.png)

*Discover shows what's popular on Steam and searches the catalog for
games you finished elsewhere — or want to finish next.*

## Download

The official site is
[dannyahia.github.io/Hundy](https://dannyahia.github.io/Hundy/),
served from this repository. Grab the Windows installer from the
[latest release](https://github.com/DannyahIA/Hundy/releases/latest).
Those are the only official downloads — any other site offering the
installer is not Hundy. Hundy updates itself from the releases, and
ffmpeg — the capture engine — ships inside the installer, so
there's nothing else to set up.

**Requirements**

- Windows 10 (version 2004 or newer) or Windows 11. Hundy is a
  Windows app; other platforms are not supported yet.
- A Steam library is optional but recommended — it's how Hundy
  detects the game you just finished.
- Borderless-windowed mode captures best; exclusive fullscreen can
  fight the capture.
- Disk space for your clips: a full five-minute 1080p60 clip is
  roughly 375 MB before trimming, less for quiet scenes. Clips live
  in your Videos folder by default (`Videos\Hundy` ) and the folder is configurable.

## Privacy, plainly

- **Signed out, everything stays on your PC.** Diary, shelf, clips,
  settings — nothing uploads, no account needed.
- **Clips stay local.** Even with an account, sync carries diary and
  shelf metadata only (game, rating, review, dates). Clip files never
  sync; an entry opened on another PC simply has no clip there.
- **Sharing is a separate, explicit action.** Only endings you choose
  to share reach friends, the community or the Discord bot — and a
  shared clip is a short prepared excerpt (game audio only), never
  the raw capture with your Discord and microphone tracks.
- **Analytics are opt-in and content-free** — named events only, off
  by default, and declining stores nothing.

The full detail is in [docs/PRIVACY.md](docs/PRIVACY.md), with the
data inventory in [docs/DATA-INVENTORY.md](docs/DATA-INVENTORY.md)
and terms in [docs/TERMS.md](docs/TERMS.md).

## Honest limits

- Windows only for now, and Steam is the only library Hundy reads
  automatically (anything else can be logged manually or via IGDB).
- Discord gets its own audio layer only if it's running when capture
  starts; open it later and it joins after a capture restart.
- Discover and catalog search need an internet connection; the diary
  itself works fully offline.
- Hundy is young and built by one person. Expect rough
  edges, and expect them to get fixed.

---

## For developers

Hundy is a [Tauri](https://tauri.app) app: a Rust shell, a portable
Rust core, and a plain HTML/CSS/JS frontend with no build step.
Capture is an ffmpeg sidecar (Desktop Duplication, hardware encoder
probed at startup: NVENC > AMF > Quick Sync > software fallback);
audio layers are captured natively via WASAPI process loopback.
Account sync, friends and the game page run on Supabase; analytics
are opt-in PostHog. The design system (editorial brutalism, Anton +
Inter, one user-chosen accent) is documented in
[docs/DESIGN-SYSTEM.md](docs/DESIGN-SYSTEM.md), and where the project
is headed lives in [docs/ROADMAP.md](docs/ROADMAP.md).

**Build on Windows** — prerequisites: [Rust](https://rustup.rs)
(MSVC toolchain), Visual Studio C++ Build Tools, WebView2
(preinstalled on Windows 11) and the Tauri CLI. Dev builds use
ffmpeg from PATH if present; release builds bundle the pinned LGPL
build (see [docs/FFMPEG.md](docs/FFMPEG.md)).

```powershell
cargo install tauri-cli --version "^2"
git clone https://github.com/DannyahIA/hundy.git
cd hundy
cargo tauri dev     # run in development
# Release: fetch the pinned bundled ffmpeg, then build with it
powershell -ExecutionPolicy Bypass -File scripts\fetch-ffmpeg.ps1
cargo tauri build --config src-tauri\tauri.release.conf.json
```

**Tests**

```bash
cargo test -p hundy-core   # portable logic: Steam parsing, diary, clip ring planning
```

**Layout**

- `crates/hundy-core` — portable, unit-tested logic (Steam
  library parsing, diary store, rating validation, segment ring
  planning, running-game matching, catalog parsing, settings, trim
  and score-seal planning).
- `src-tauri` — Tauri shell: commands, global hotkey,
  foreground-window detection, ffmpeg capture, WASAPI audio layers,
  tray.
- `src` — frontend, plain HTML/CSS/JS, no build step.


## License

MIT. See [LICENSE](LICENSE). Bundled FFmpeg is LGPL; see
[THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md). Security model:
[docs/SECURITY.md](docs/SECURITY.md).
