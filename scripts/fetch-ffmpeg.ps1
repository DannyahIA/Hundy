# Fetch the bundled ffmpeg for a release build (docs/FFMPEG.md).
# Pinned BtbN LGPL-shared win64 build, checksum-verified before
# extraction. The binary is never committed to git; this script is
# the only way it enters a build. Idempotent: a verified existing
# bundle is kept. Set SAVEPOINT_FFMPEG_ZIP to reuse a local download.
$ErrorActionPreference = 'Stop'
$Tag = 'autobuild-2026-11-30-12-45'
$Asset = 'ffmpeg-n8.1.3-1018-g945159fc5b-win64-lgpl-shared-8.1.zip'
$Sha256 = 'ee25bbe9f737686b2184ff119cada3f3db3371e73d9a5839c63feaee84537d4e'
$Url = "https://github.com/BtbN/FFmpeg-Builds/releases/download/$Tag/$Asset"
$Root = Split-Path -Parent $PSScriptRoot
$Dest = Join-Path $Root 'src-tauri\binaries\ffmpeg'
if (Test-Path (Join-Path $Dest 'ffmpeg.exe')) {
  Write-Host "Bundled ffmpeg already present at $Dest (delete it to re-fetch)."
  exit 0
}
$Zip = $env:SAVEPOINT_FFMPEG_ZIP
if (-not $Zip) {
  $Zip = Join-Path $env:TEMP $Asset
  Write-Host "Downloading $Url"
  Invoke-WebRequest -Uri $Url -OutFile $Zip
}
$Hash = (Get-FileHash -Algorithm SHA256 $Zip).Hash.ToLower()
if ($Hash -ne $Sha256) { throw "Checksum mismatch: got $Hash, expected $Sha256. Refusing to extract." }
$Tmp = Join-Path $env:TEMP ('savepoint-ffmpeg-' + [guid]::NewGuid())
Expand-Archive -Path $Zip -DestinationPath $Tmp
$Bin = Get-ChildItem -Path $Tmp -Recurse -Filter 'ffmpeg.exe' | Select-Object -First 1
if (-not $Bin) { throw 'ffmpeg.exe not found inside the archive.' }
New-Item -ItemType Directory -Force -Path $Dest | Out-Null
# Ship ffmpeg.exe + its DLLs only: ffplay/ffprobe are dead weight.
Copy-Item (Join-Path $Bin.DirectoryName 'ffmpeg.exe') $Dest
Copy-Item (Join-Path $Bin.DirectoryName '*.dll') $Dest
# License texts from the archive travel with the bundle.
Get-ChildItem -Path $Tmp -Recurse -Include 'LICENSE*','COPYING*' |
  ForEach-Object { Copy-Item $_.FullName (Join-Path $Dest $_.Name) -Force }
Remove-Item -Recurse -Force $Tmp
$Size = [math]::Round(((Get-ChildItem $Dest | Measure-Object Length -Sum).Sum) / 1MB)
Write-Host "Bundled ffmpeg ready at $Dest ($Size MB unpacked)."
