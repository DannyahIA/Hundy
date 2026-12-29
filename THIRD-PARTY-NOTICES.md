# Third-party notices

Hundy itself is MIT (see LICENSE). Release builds bundle the
following third-party software as separate processes/files; none of
it is linked into the Hundy binary.

## FFmpeg (bundled, LGPL)

Release installers include `ffmpeg.exe` and its shared libraries
from the BtbN FFmpeg-Builds project, `win64-lgpl-shared` variant,
FFmpeg 8.1 branch, pinned build
`ffmpeg-n8.1.3-1018-g945159fc5b-win64-lgpl-shared-8.1`
(autobuild-2026-11-30-12-45). See docs/FFMPEG.md for the pin,
checksum and rationale.

FFmpeg is licensed under the GNU Lesser General Public License
(LGPL) version 2.1 or later (this build also enables version 3
components; the exact license texts ship beside the binary in the
installer, copied from the build archive by
scripts/fetch-ffmpeg.ps1). This build contains **no GPL-only
components** (no libx264/libx265).

Source code: FFmpeg source is available from
https://ffmpeg.org/download.html and the exact build scripts and
configuration from https://github.com/BtbN/FFmpeg-Builds at the
pinned autobuild tag above. The shared-library form is used so
users can replace the FFmpeg DLLs with their own build.

## OpenH264 (inside the bundled FFmpeg)

The bundled FFmpeg includes OpenH264, the H.264 codec library by
Cisco Systems, licensed under the BSD 2-Clause license, with
Cisco's patent grant for binaries built from the OpenH264 source.
Source: https://github.com/cisco/openh264

## Other components in the bundled FFmpeg

The BtbN LGPL build statically/dynamically includes other
libraries (e.g. libass, libfreetype, libharfbuzz, libopus,
libvorbis, zlib) under their respective permissive/LGPL licenses.
Their license texts are included in the build archive and copied
beside the binary at packaging time. If any component's terms
conflict with this summary, the shipped license text governs.

## Seal fonts (embedded in the binary)

The score-card burn embeds two TTFs from
`src-tauri/resources/fonts/`: Anton (SIL Open Font License 1.1,
converted from the bundled woff2 subset; license text beside the
font) and DejaVu Sans Mono (DejaVu license, permissive; license
text beside the font). They are written to a temp dir at burn
time and handed to ffmpeg drawtext as explicit font files.
