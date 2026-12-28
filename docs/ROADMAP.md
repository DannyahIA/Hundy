# Roadmap

Where Savepoint is headed, in rough order. Nothing here is a promise
with a date; the app stays local-first and fully usable without an
account at every step.

## Now

- Page-by-page visual pass in the current design direction
  (Library / Discover / Shelf, then Community / Friends / Profile,
  then Settings and the remaining surfaces).
- Score-card burn on screenshots, reusing the clip burn's art.
- Stability: monitor choice for capture (today: primary monitor),
  configurable hotkey, orphan-ffmpeg cleanup if the app crashes,
  clip disk usage management.

## Next

- Comments on shared posts, only together with moderation
  (block/report; account deletion already exists).
- Importing history (Steam library, CSV from other trackers).
- Share card image (cover, score, one line).
- Code signing for the installer, so SmartScreen stops warning
  about an unknown publisher.
- Session storage in the Windows Credential Manager instead of
  localStorage.

## Later / exploring

- Steam account library (installed × not installed), Epic/GOG
  detection.
- Audio mixer controls per layer.
- Importing Discord friends (needs Discord's restricted
  `relationships.read` scope and approval).
- Leaner self-built ffmpeg to shrink the installer, only with a
  license audit of the custom build.
- HowLongToBeat times, only with a legitimate data source — no
  scraping, no invented numbers.

## Not planned

- Uploading raw captured clips (they carry Discord/microphone
  tracks; only the prepared share clip ever leaves the PC).
- Anything that requires an account to use the diary.
