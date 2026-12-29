# Custom installer — decision and plan

Status: decided 2026-12-28 (Dan: "vamos de instalador proprio").
Slice 1 in this repo: the testable core (`installer/`) and the
screen prototype (`installer/ui/`). The release still ships the
stock NSIS installer until the slices below land and are tested
on Windows. Nothing here changes the updater yet.

## Why stock NSIS cannot reach the prototype

Tauri's NSIS support is bitmaps, page texts and pre/post hooks.
Inner pages are native Win32; the lighting-squares progress
screen, the poster welcome and the folder-and-options screen
need custom pages. The only stock route is forking Tauri's whole
`installer.nsi` template (`bundle.windows.nsis.template`), which
must be re-synced with every tauri-bundler release and owns the
silent/passive/update argument handling the updater depends on —
and even forked, nsDialogs controls still look like Win32, so it
never actually reaches the approved prototype. High maintenance,
medium result.

MSI with a custom WiX Burn bootstrapper can host a real custom
UI, but it is a second toolchain (.NET/WPF or native Burn),
per-user MSI has its own upgrade rules, the updater would switch
to msiexec argument semantics, and today's MSI has none of the
NSIS hooks (kill locking processes, data question). Highest cost,
no advantage for a per-user app.

## Recommendation: our own installer, speaking NSIS's protocol

A second, small Tauri app (`Hundy Setup`) that embeds the
payload and renders the approved prototype with the same design
system as the app. The load-bearing fact: the Tauri updater does
not care what the downloaded `.exe` is. It verifies the minisign
signature against the pubkey already in the app, then runs the
file with the NSIS argument protocol — `/P` passive, `/S`
silent, `/UPDATE`, `/R` restart, `/ARGS` followed by the app's
restart arguments. So the custom installer keeps the exact
artifact name (`Hundy_<version>_x64-setup.exe`), implements
that argument protocol, and the existing installed base updates
into it with no change on their side. Same signing key, same
`latest.json` shape, same endpoint.

Non-negotiables and how each is kept:

- **Auto-update + signature.** The workflow signs the custom
  setup exe with the same `TAURI_SIGNING_PRIVATE_KEY` (tauri
  signer CLI) and generates `latest.json` itself instead of
  tauri-action doing it. Pubkey in the app does not change.
- **Per-user, no admin.** Installs to
  `%LOCALAPPDATA%\Hundy`, registry under HKCU only
  (uninstall entry, Run key untouched), shortcuts in the user's
  Start Menu / Desktop. No elevation prompt ever.
- **Kill locking processes first.** Same rule as today's hook,
  now native code instead of PowerShell: terminate only
  `Hundy.exe`/`ffmpeg.exe` whose image path is under the
  install folder, app first, poll until none remain (bounded).
  64-bit installer, so no 32/64-bit lookup trap.
- **ffmpeg sidecar included.** Payload is the app exe plus
  `ffmpeg/` exactly as `tauri.release.conf.json` bundles today,
  embedded compressed in the setup exe.
- **Terms gate.** Interactive installs show Terms + Privacy
  (generated from `docs/TERMS.md` + `docs/PRIVACY.md`, same
  generator) and only continue on explicit accept, before any
  file is copied. Passive/silent update runs skip pages, as
  today — acceptance is an interactive-install act.
- **Uninstall keeps data by default.** The setup exe copies
  itself into the install folder as the uninstaller
  (`--uninstall`). It asks the prototype's question: keep my
  endings (default) or delete everything, with the clips folder
  asked separately, broad folders refused, silent uninstall
  never deletes clips. Same semantics as today's hooks.
- **WebView2 chicken-and-egg.** A Tauri installer needs the
  WebView2 runtime to draw itself; stock NSIS downloads the
  bootstrapper when it is missing. The custom installer embeds
  the ~1.8 MB evergreen bootstrapper and, before opening any
  window, checks for the runtime and runs the bootstrapper
  silently if absent (needs internet in that case, same as
  today's default downloadBootstrapper mode). Windows 11 and
  current Windows 10 ship the runtime, so this path is rare —
  but it must exist, or first install on a clean old machine
  shows nothing.
- **SmartScreen.** Unchanged by going custom: the setup exe is
  still unsigned for Authenticode until a code-signing
  certificate exists (already on the roadmap). The minisign
  updater signature is a different thing and already works.
  Release notes keep naming the SmartScreen warning honestly.

## Architecture

- `installer/` — detached crate (own `[workspace]`, not a member
  of the app workspace, so app builds never wait on it).
  Slice 1 is the pure core with unit tests: argument protocol
  parsing, install/uninstall plan, kill-scope predicate,
  payload manifest validation, data-deletion guards.
- `installer/ui/` — the five prototype screens (Welcome poster,
  Terms, Folder & options, Installing with lighting squares,
  Done; plus Uninstall) in the design system. Slice 1 is a
  clickable prototype with mock progress; slice 2 wires it to
  the Tauri shell.
- Payload: build script packs `Hundy.exe` + `ffmpeg/` +
  license texts into one compressed blob embedded with
  `include_bytes!`, with a manifest (path, size, sha256) the
  core validates before copying. Install is staged: extract to
  a temp folder beside the target, verify, then swap — a failed
  update never leaves a half-copied app.
- Modes: interactive (full prototype flow), `/P` passive
  (squares progress only, no interaction, used by the updater),
  `/S` silent (no window), `--uninstall`, `/UPDATE` (skip terms
  and folder choice, install over the existing folder), `/R`
  (relaunch app with `/ARGS` after install).

## What changes in the release workflow

Today tauri-action builds, bundles NSIS+MSI, signs updater
artifacts and writes `latest.json`. With the custom installer:

1. `tauri build --no-bundle` for the app exe (ffmpeg fetched as
   today).
2. Pack payload, build the installer crate with it embedded.
3. Sign `Hundy_<version>_x64-setup.exe` with the tauri
   signer CLI using the existing secret; write `latest.json`
   (version, notes, pub_date, windows-x86_64 url + signature).
4. Upload setup exe, `.sig` and `latest.json` to the draft
   release (gh CLI), replacing tauri-action.
5. MSI target is dropped: it already lacks the kill hook and
   the data question, and maintaining two installers is the cost
   this move exists to remove. Named trade-off: anyone who
   installed via MSI updates through the setup exe from then on;
   the app folder layout is identical, so it just works.

Cache-warm keeps seeding the same caches; the installer crate
joins the warm build so releases stay fast.

## Risks, named

- **Updater protocol drift.** If a future tauri-plugin-updater
  changes the arguments it passes, the installer must follow.
  Mitigation: parse leniently, ignore unknown switches, and the
  argument tests in the core pin today's protocol.
- **WebView2 absent + offline.** First install cannot draw or
  fetch the runtime. Same limitation as today's default mode;
  the bootstrapper path at least names it on screen via a native
  message box fallback.
- **We own install correctness now.** Shortcuts, registry,
  uninstall entry, downgrade refusal in update mode, locked
  files, interrupted installs. Mitigation: staged swap, the
  core's unit tests, and slice order below — NSIS stays the
  shipped installer until the custom one passes the full matrix
  on Windows.
- **Antivirus/SmartScreen reputation resets.** A new unsigned
  exe shape starts with no reputation. It already has none;
  code signing remains the fix, on the roadmap.
- **Size.** Tauri shell + payload + bootstrapper: expect the
  setup exe to grow by roughly the shell size (a few MB
  compressed) over today's NSIS. Acceptable; measured in slice 2.

## Slices, each testable on Windows before the next

1. **Core + screens (this slice).** Argument protocol, plans,
   guards, manifest — unit-tested logic, no release change.
   Clickable UI prototype faithful to the approved screens.
2. **Shell + payload.** Tauri window rendering the screens,
   embedded payload extraction to a chosen folder, shortcuts,
   registry uninstall entry, WebView2 check + bootstrapper.
   Test: fresh install on Dan's PC beside the NSIS one.
3. **Modes.** `/P`, `/S`, `/UPDATE`, `/R`, `/ARGS`, kill-locking
   processes, staged swap, downgrade refusal. Test: simulate an
   update by running the setup with updater arguments over an
   installed older build, capture running, orphan ffmpeg.
4. **Uninstaller.** `--uninstall` flow with the data question,
   clips folder guard, Run-key cleanup. Test: keep-data and
   delete-everything paths, silent uninstall.
5. **Workflow cutover.** Signer + `latest.json` generation,
   tauri-action removed, MSI dropped, release notes updated.
   Test: full release candidate; update from the last NSIS
   version into the custom installer via the real updater —
   that hop is the one that must not break.
