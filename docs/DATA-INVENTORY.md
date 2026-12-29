# Data inventory — what is local, what leaves the PC

Audited from the code on 2026-12-26; account sync added 2026-12-27; shared hours/finished date added 2026-12-29. This is the source the privacy
policy (docs/PRIVACY.md) summarizes. Update it whenever a data flow
changes; a flow not listed here should not exist.

## Local only (never uploaded by the app)

| Data | Where | Notes |
|---|---|---|
| Diary entries (game, rating, review, dates, lists, hours, replay flag) | `diary.json` in the app data dir | Local-first. When signed in, metadata (never clip/screenshot files or paths) syncs to the private, owner-only `diary_entries` table (migration 011) so the diary follows the account across devices. Sharing to Community/Friends is a separate explicit copy, below. |
| Clips (captured or attached) | Clips folder (default `Videos\Hundy`, configurable) | Full files stay local. Sharing uploads a prepared copy: first 30 s, 720p, game audio only. Exception: an attached mp4 ≤5 MiB uploads whole if ffmpeg is missing (user's explicit file; UI says so). |
| Screenshots | Same clips folder | Uploaded only when the entry is shared. |
| Shelf / wishlist | `wishlist.json` | Want/Playing/Abandoned. When signed in, syncs to the private, owner-only `shelf_items` table (migration 011). |
| Settings | settings JSON in app data dir | Includes accent, buffer length, default share audience, card author name. Per-device on purpose (clips folder, capture, hotkey are machine facts); not synced. |
| Replay buffer | Ring of 10 s video segments + WAV audio layers (game/Discord/mic) in a temp/app dir | Continuously overwritten, pruned to buffer length + slack. This is screen + voice recording on the user's own PC; it is only kept when the user saves a clip. Deleted segments are overwritten/pruned, not archived. |
| Cover cache, share temp file | App data dir | Steam artwork cache; `share.mp4` prepared copy, overwritten each share. |
| Logs | Console/stderr only | No log file is uploaded anywhere. |

## WebView local storage (the desktop equivalent of cookies)

The app sets **no browser cookies**. The embedded WebView keeps
`localStorage` entries, declared here because the law treats local
storage like cookies:

| Key | Contents | Purpose |
|---|---|---|
| `hundy.session` | Supabase access + refresh tokens, Discord display name, avatar URL | Staying signed in. Deleted on sign-out and on account deletion. |
| `hundy.webhook` | Discord webhook URL the user pasted | "Send to Discord" button. A webhook URL is a secret; it never leaves the PC except to Discord itself. |
| `hundy.analytics_choice` | `on`/`off` | Analytics consent record. |
| `hundy.analytics_id` | Random UUID, created only after opt-in | Anonymous analytics id. Deleted on opt-out. |
| `hundy.analytics_queue` | Queued analytics events (max 100, 7-day expiry) | Offline batching. Deleted on opt-out. |
| `hundy.igdb.client_id` / `.client_secret` / `.token` | User's own Twitch/IGDB key (signed-out fallback) | Catalog search fallback (docs/CATALOG.md); signed-in search uses the `igdb-search` proxy with server-side credentials. Own key only sent to Twitch/IGDB. Removing the key in Settings deletes it. |
| `hundy.discord_notify` | `on`/`off` | Whether shared endings announce in linked Discord channels. |
| `hundy.friends-seen.<account id>` | `1` | The Friends "New" badge was seen by that account on this PC. Local only, never sent anywhere. |
| Cover thumbnail cache | Cache Storage `hundy-covers-v1` (WebP, 300px, 90-day TTL) | Fast/offline covers. Clearable in Settings. |
| Catalog search cache | Recent IGDB results (7 days) | Instant repeat searches; search text only leaves the device when searching (signed in: to the Hundy proxy, which forwards to IGDB and caches public results 10 min; signed out with own keys: to IGDB directly). |

## Supabase (community backend) — only after Discord sign-in

Auth: Discord OAuth via Supabase, PKCE, scope **`identify` only**
(the app requests no email scope; see src/account.js). Supabase
stores the auth user: Discord user id, username/display name,
avatar URL, and whatever Discord returns for `identify`. If the
Supabase Discord provider is configured with extra scopes in the
dashboard, that is a configuration error to fix, not a feature.

Tables (RLS on every one; the publishable key in the app is public
by design, `service_role` never ships in the app):

| Table / bucket | Fields | Who can read |
|---|---|---|
| `profiles` | id, username, friend_code, avatar_url | Self, friends, and (username only in practice) people who posted publicly |
| `entries` (shared only) | owner, entry id, appid, game name, rating, review (≤280 chars), spoiler flag, visibility (friends/public), clip_path, screenshot_path, updated_at, deleted_at | Owner; friends for friends entries; any signed-in user for public entries. Soft-deleted rows (`deleted_at` set) are owner-only for 7 days (restore window, Profile → Recently deleted), then row + clip/screenshot objects are permanently purged |
| `clips` bucket (private) | Prepared clip mp4 at `<owner>/<entry>.mp4`, metadata stripped (`-map_metadata -1`) | Signed URLs; owner, friends, or public-entry readers per policy |
| `screenshots` bucket (private) | Image at `<owner>/<entry>.<ext>` | Same as clips. Note: an attached image may carry EXIF metadata; the app does not strip it yet (TODO). |
| `friendships` | requester, addressee, status | The two people involved |
| `kudos` | entry owner/id, giver, timestamp | Whoever can see the entry |
| `profile_favorites` | owner, entry id, position, game name, appid, cover URL, rating | Self, friends, public posters' profiles |
| `diary_entries` / `shelf_items` (sync, 011+012) | Diary/shelf metadata incl. hand-marked platform, external clip link and Top 10 rank (`favorite_position`, 016); never clip files/paths | Owner only |
| `entries` extra fields (012) | platform, external_media_url/kind (YouTube/Streamable/Vimeo link the user pasted) | Same visibility as the shared entry; embed loads from the provider |
| `discord_links` / `discord_link_codes` (012) | Linked guild/channel ids+names; one-use 15-min link codes | Owner only; bot token is a server secret, never in the app. Only explicitly shared endings are announced (docs/DISCORD-BOT.md) |
| `entries.igdb_id` / `cover_url` (013) | Catalog game id + allowlisted cover URL on shared posts | Same visibility as the shared entry; feeds the game page aggregates (public posts only) |
| `entries.hours_played` / `finished_at` (018) | Hours played (when recorded) + finished date on shared posts | Same visibility as the shared entry; shown on the feed post, public profile (stats sum + recent endings) and game page finished-by/reviews. Sent only by the explicit share; pre-018 shared rows are backfilled by the client once per session from the local diary (already-shared rows only, audience unchanged) — never copied server-side from the private `diary_entries` sync table |
| `diary_entries.igdb_id` / `shelf_items.igdb_id` (013) | Catalog game id in private sync | Owner only; never read by any aggregate |
| `game_wants` (013) | Explicit public want/playing mark per game (button on the game page) | Owner reads own rows; everyone else sees counts only via `game_stats()` |

Auto-share: only under the default audience the user chose
(Community/Friends/Offline). Offline = nothing auto-posts. Manual
share always overrides per entry. Nothing else uploads on its own.

## Analytics (PostHog) — opt-in, off by default

Empty config key = total no-op. After explicit opt-in: closed
taxonomy of named events with enum/boolean properties only
(docs/ANALYTICS.md lists every event). Never game names, appids,
reviews, clips, paths, usernames, queries, exact ratings, settings
values, keystrokes, click text, screen content. `$geoip_disable`
is set; PostHog still receives the request IP at transport level,
as any server does. Random per-install UUID, never linked to the
Discord/Supabase account. Opt-out stops collection and deletes the
local queue and id immediately.

## Other third parties

| Service | When | What it receives |
|---|---|---|
| Steam store API + CDN (`api.steampowered.com`, `store.steampowered.com`, `*.steamstatic.com`) | Library/Discover covers and search | Search terms the user types in Discover, appids for cover art, request IP. No Steam account, no login, no library upload (installed-games detection is local). |
| Discord webhook | User clicks "Send to Discord" | Game name, rating, prepared clip file, request IP. Only to the channel the user configured. |
| Discord OAuth | Sign-in | Handled by Supabase/Discord; scope `identify`. |
| PostHog | Only after analytics opt-in | Events above + request IP. |

Every network request necessarily exposes the user's IP address to
the receiving service. The app itself does not collect or store IPs.

## Soft-delete retention

Deleting a shared post sets `deleted_at`; the post leaves
Community/Friends immediately and only the owner can read it.
Restore window: 7 days. After that, permanent purge removes the
storage objects through the Storage API first, then the row —
by the scheduled Edge Function
`supabase/functions/purge-deleted-entries` (migration
`008_soft_delete.sql` + deploy + pg_cron, see supabase/README.md),
and opportunistically by the app for the signed-in user's own
expired trash when the feed/profile opens or before a share.
"Delete forever" in Recently deleted purges immediately. Local
diary data is never part of server deletion.
