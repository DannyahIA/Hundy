# Bundled ffmpeg — strategy, license, size

Decision: the end user never installs ffmpeg.
Release builds bundle it; dev builds fall back to PATH and say so.

## Resolution order (one resolver for capture, share, screenshot, trim, burn)

`capture::ffmpeg_path()` in `src-tauri/src/capture.rs`:

1. `HUNDY_FFMPEG` explicit override (dev/support escape hatch)
2. Bundled sidecar: `ffmpeg/ffmpeg.exe` beside the app, or under
   `resources/ffmpeg/` (installer resource layout)
3. `ffmpeg.exe` next to the executable (manual drop-in)
4. `ffmpeg` on PATH (dev builds, user-installed)

First run with no ffmpeg anywhere: capture shows an honest state
("ffmpeg was not found… release builds bundle it; in a dev build,
install ffmpeg or run scripts/fetch-ffmpeg.ps1. Your diary still
works."). Diary, shelf, community reading and attached-mp4 sharing
keep working without it.

## Which build, and why LGPL-shared

- **BtbN FFmpeg-Builds, `win64-lgpl-shared`, FFmpeg 8.1 branch**,
  pinned to a month-end autobuild (kept ~2 years by BtbN, unlike
  dailies): `autobuild-2026-11-30-12-45`,
  `ffmpeg-n8.1.3-1018-g945159fc5b-win64-lgpl-shared-8.1.zip`,
  SHA-256 `ee25bbe9f737686b2184ff119cada3f3db3371e73d9a5839c63feaee84537d4e`.
- **LGPL, not GPL**: the lgpl variant excludes GPL-only components,
  notably **libx264/libx265**. gyan.dev builds are GPL and were
  rejected for distribution. Hundy itself is MIT; shipping a
  GPL ffmpeg as a separate process is legal with source offer, but
  LGPL removes the question entirely.
- **Shared, not static**: `ffmpeg.exe` + `libav*.dll` family.
  Dynamic linking is the straightforward LGPL compliance path
  (users can replace the DLLs); a static LGPL binary would require
  relinkable object files. The exe and DLLs must stay in one folder.
- **Encoders without libx264**: NVENC (`h264_nvenc`), AMF
  (`h264_amf`), Quick Sync (`h264_qsv`) on hardware, **OpenH264**
  (`libopenh264`, BSD-licensed by Cisco) as the software fallback,
  native AAC for audio, `ddagrab`/`gdigrab` for capture. The app
  probes `ffmpeg -encoders` and walks NVENC > AMF > QSV > libx264
  (only if a user's own GPL build provides it) > OpenH264, for both
  capture and share preparation. OpenH264 is less efficient than
  x264 at the same quality; share bitrate caps and capture ceilings
  already bound file size, and hardware encoders cover most gaming
  PCs. That trade is accepted and documented, not hidden.

## How it enters a build (never committed)

```powershell
powershell -ExecutionPolicy Bypass -File scripts\fetch-ffmpeg.ps1
cargo tauri build --config src-tauri\tauri.release.conf.json
```

The fetch script downloads the pinned zip, **verifies SHA-256
before extracting**, and copies only `ffmpeg.exe`, its DLLs and the
license texts into `src-tauri/binaries/ffmpeg/` (gitignored).
`tauri.release.conf.json` maps that folder to the installer's
`ffmpeg/` resource directory. The dev zip and `cargo tauri dev`
work without it (PATH fallback + honest UI). Re-pinning = update
tag, asset and checksum in both fetch scripts and this file, in
one commit, after testing capture on Windows.

## Size

Pinned zip is ~78 MiB. Shipping exe + DLLs (dropping ffplay and
ffprobe) is roughly 100–120 MB unpacked; NSIS LZMA compression
typically brings the installer growth to an estimated **+40–55 MB**.
That is the honest cost of "capture works on any PC". A custom
minimal build (only ddagrab/gdigrab, NVENC/AMF/QSV/OpenH264, AAC,
scale/crop, mp4/ts muxers) could cut this a lot, but means owning
an ffmpeg build pipeline and its license audit; it is a later
optimization, recorded in TODO, not a launch blocker.

## Notices

`THIRD-PARTY-NOTICES.md` at the repo root carries the FFmpeg LGPL
notice, the source offer (exact BtbN tag + upstream FFmpeg), and
OpenH264/Cisco terms. The fetch script also copies the license
texts from the archive next to the binary so they ship in the
installer.

## Failure reporting + score-card fallback (2026-12-29)

Bounded ffmpeg runs capture stderr to a temp log
(`hundy-ffmpeg-<pid>-<stamp>.log` in the OS temp dir); the
user-facing failure is one short stderr line plus the log path,
the detail stays in the log. Every ffmpeg child also gets
`FONTCONFIG_FILE`/`FONTCONFIG_PATH` pointing at a minimal config
Hundy generates in the temp dir (OS font dirs + writable cache):
the bundled BtbN build has fontconfig compiled in but ships no
`fonts.conf`, and drawtext touching it crashed the score-card
fallback with 0xc0000005 (SUPERHOT, 2026-12-29).

The score-card burn itself never relies on fontconfig: embedded
Anton + DejaVu Sans Mono TTFs (`src-tauri/resources/fonts/`,
licenses beside them) are written to the burn temp dir and passed
as explicit `fontfile=` on every attempt. The filter output is
canonicalised before the encoder — square pixels, even dimensions
padded with a 160x90 floor, NV12 for hardware encoders and
yuv420p for software, `-pix_fmt` pinned — so NVENC never receives
odd/anamorphic geometry. The burn retries once on failure with
the software encoder and AAC audio (same embedded fonts),
covering a listed-but-unusable hardware session and an audio
codec MP4 cannot stream-copy. The original clip is kept either
way; partial card output is removed.
