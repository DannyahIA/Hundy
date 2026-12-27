# Next-front analysis (design only, not implemented)

Written 2026-12-22 alongside the idea batch. Nothing here is built; each
front needs Dan's go-ahead before code.

## 1. Steam login: every game on the account, installed × not

Goal: Library shows the whole account, split into installed and not
installed, so logging a finished game never depends on it still being
on disk.

Routes, cheapest first:

- **Public profile + SteamID, no key.** If the profile's game details
  are public, `steamcommunity.com/profiles/<id>/games/?xml=1` (legacy,
  flaky) or the store's dynamicstore userdata endpoint can list owned
  appids without an API key. Fragile, undocumented, breaks when the
  profile is private — and private is Steam's default for game details.
- **Steam Web API key + SteamID64.** `IPlayerService/GetOwnedGames`
  with `include_appinfo=1` returns every owned game with playtime. The
  user generates a key at steamcommunity.com/dev/apikey and pastes it
  once (stored locally, never shipped in the repo — a bundled key would
  be revoked and is against Steam's terms for redistribution). Works
  only when game details are public or the key belongs to the account
  owner viewing themselves; in practice owner key + own SteamID works
  even with a private profile for most fields. This is the robust
  route most third-party tools take.
- **OpenID "Sign in through Steam".** Proves identity and yields the
  SteamID64 without typing it, but grants no API access by itself — it
  still needs a Web API key for owned games. It only removes the
  "find your SteamID" step, at the cost of a redirect flow in a
  desktop app (loopback listener or embedded webview). Worth it later
  for community identity, overkill for a library list.

Recommendation: settings field for SteamID64 (accept profile URL and
resolve vanity via `ISteamUser/ResolveVanityURL`) + optional API key
field, both local-only. Merge owned list with the local manifest scan:
installed = manifest present, not installed = owned minus installed.
Covers come from the same CDN chain. Playtime from the API is a bonus
("finished after 43h" writes itself into the diary). Failure mode is
honest: private profile without key → message explaining the toggle,
local library keeps working.

Costs: one HTTP call per refresh (cache daily), key handling care
(mask in UI, never log), and Steam's API terms (personal use fine).

## 2. Advanced audio mixer (Windows-mixer style)

Today: three fixed layers (Game isolated by process, Discord, Mic),
each on/off per clip. The ask: per-layer and ideally per-app volume,
like the Windows volume mixer.

What WASAPI actually allows:

- **Per-layer gain at mux time** is trivial and safe: capture stays
  raw, the save pipeline applies `volume=` per track before AAC. A
  slider per layer in Settings and in the modal, stored as dB or %.
  This covers 90% of the real need (mic too loud, Discord too quiet)
  with zero capture risk.
- **Per-app capture** is already proven in this codebase: process
  loopback INCLUDE/EXCLUDE by process tree is how Game/Discord are
  isolated. Generalizing to "pick any running app as its own layer"
  means enumerating audio sessions (`IAudioSessionManager2`), mapping
  session → PID, and running one loopback thread per picked app.
  Feasible, but each layer costs a thread + WAV ring (~138 MB per
  layer at the current 5-minute ring), and apps that restart change
  PID. Cap at 4–5 layers.
- **Live level meters** per layer: WASAPI peak meters
  (`IAudioMeterInformation`) per session/device, polled at ~15 Hz and
  pushed to the UI. Cheap, and it makes the mixer feel real. Also
  answers "is my mic even being captured" before saving.
- **What not to do:** virtual audio cables/drivers (VB-CABLE style) —
  installation friction and signing problems; and changing the user's
  actual Windows session volumes from Savepoint — surprising side
  effects in other apps.

Recommendation in order: (a) per-layer gain sliders applied at mux,
(b) live meters in Settings/modal, (c) optional extra app layers via
session enumeration. Each step is independently shippable.

## 3. Community: friends' endings, Discord delivery

Two different needs hide in one ask: *seeing friends' diaries* and
*sending a clip to the group*. They have very different costs.

**Discord delivery is the cheap 80%.** A Discord webhook URL pasted in
Settings lets Savepoint POST the score-card clip (or a trimmed short
version) to a channel — exactly the Medal-to-Discord flow, no bot, no
account system, no server of ours. Constraints: Discord's upload cap
(25 MB free / 50–100 MB Nitro-boosted servers), so the send path needs
a "share encode" (720p, capped bitrate, maybe 60 s max) separate from
the archival clip; the burn card makes the post self-explanatory.
Webhook URL is a secret: store locally, mask in UI, warn that anyone
with it can post. This should ship before any social backend.

**Friends' diaries need a backend** (the TODO already sketches it):
local-first, optional sync, Supabase (Postgres + row-level security),
Discord login, clips stay on the PC with only a chosen short excerpt
uploaded to object storage (R2). Importing Steam friends needs the
Web API key route above plus friends' profiles being public — it
gives a friend *list*, not their Savepoint diaries; the diary still
only exists if they run Savepoint and sync. So Steam-friend import is
a discovery aid, not the social graph itself. The social graph that
matters is "people whose endings I follow", bootstrapped by invite
link, with the spoiler rule from the TODO: clip blurred until you log
the same game.

Order: webhook share → sync + invite-link friends → Steam friend
discovery if it still feels needed.
