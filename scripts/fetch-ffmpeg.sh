#!/usr/bin/env bash
# Same pin as fetch-ffmpeg.ps1, for CI/cross-checks (docs/FFMPEG.md).
set -euo pipefail
TAG="autobuild-2026-11-30-12-45"
ASSET="ffmpeg-n8.1.3-1018-g945159fc5b-win64-lgpl-shared-8.1.zip"
SHA256="ee25bbe9f737686b2184ff119cada3f3db3371e73d9a5839c63feaee84537d4e"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
DEST="$ROOT/src-tauri/binaries/ffmpeg"
[ -f "$DEST/ffmpeg.exe" ] && { echo "Bundled ffmpeg already present at $DEST"; exit 0; }
ZIP="${SAVEPOINT_FFMPEG_ZIP:-$(mktemp -d)/$ASSET}"
[ -f "$ZIP" ] || curl -fL -o "$ZIP" "https://github.com/BtbN/FFmpeg-Builds/releases/download/$TAG/$ASSET"
echo "$SHA256  $ZIP" | sha256sum -c -
TMP="$(mktemp -d)"; unzip -q "$ZIP" -d "$TMP"
BIN="$(find "$TMP" -name ffmpeg.exe | head -1)"
mkdir -p "$DEST"
cp "$BIN" "$DEST/"; cp "$(dirname "$BIN")"/*.dll "$DEST/"
find "$TMP" \( -iname 'LICENSE*' -o -iname 'COPYING*' \) -exec cp {} "$DEST/" \; 2>/dev/null || true
echo "Bundled ffmpeg ready at $DEST ($(du -sh "$DEST" | cut -f1) unpacked)."
