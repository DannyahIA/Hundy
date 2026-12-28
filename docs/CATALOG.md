# Game catalog (IGDB) and cover cache

Savepoint's diary and shelf started Steam-shaped (`appid` + Steam cover).
The catalog widens that: search **any** game — console, mobile, retro,
itch.io-only — through [IGDB](https://www.igdb.com/), pick the platform you
played it on, or add a game by hand with no search at all.

Modules:

- `src/catalog.js` → `window.SPCatalog` (search, credentials, local index, UI)
- `src/cover-cache.js` → `window.SPCoverCache` (disk-cached cover thumbnails)

## Why there is no built-in IGDB key

IGDB access goes through Twitch OAuth: every request needs a **Client ID**
and a bearer token minted from a **Client Secret**. A secret shipped inside
a desktop app is not a secret — anyone can extract it from the binary or
the webview bundle in minutes. If Savepoint embedded one key for everyone:

- anyone could lift it and burn the quota (IGDB allows ~4 requests/second
  per client) or get it revoked for abuse, breaking catalog search for
  every user at once;
- it would violate Twitch's developer terms, which expect each
  application's secret to stay server-side;
- The maintainer would personally own the fallout of a key that cannot be rotated without
  shipping an update to everyone.

So the honest v1 is **bring your own free key**: each user creates their
own Twitch developer app (2 minutes, below) and pastes the keys into
Savepoint once. Manual entry works with no keys at all, so the catalog is
an enhancement, never a gate.

## Getting your free Twitch / IGDB keys (step by step)

IGDB has no separate signup: IGDB API access *is* a Twitch developer app.

1. Create a Twitch account if you don't have one (twitch.tv), and enable
   two-factor authentication on it — Twitch requires 2FA before you can
   register an application.
2. Go to the Twitch developer console: <https://dev.twitch.tv/console/apps>
   and sign in.
3. Click **Register Your Application**.
4. Fill in:
   - **Name:** anything unique, e.g. `Savepoint (yourname)`. If the name is
     taken, add a suffix.
   - **OAuth Redirect URLs:** `http://localhost` — Savepoint uses the
     client-credentials flow, which never redirects; Twitch just requires
     a value here.
   - **Category:** `Application Integration` (or anything; it doesn't
     affect IGDB access).
5. Click **Create**, then **Manage** on the new app.
6. Copy the **Client ID**. Click **New Secret** and copy the
   **Client Secret** (shown once — if you lose it, generate a new one;
   the old one stops working).
7. In Savepoint, open the catalog ("add a game"), paste both values into
   the key fields, and click **Save keys**. Search should work
   immediately; the first search mints an access token (valid ~60 days,
   cached in memory by the Rust shell and refreshed automatically).

That's it — no approval queue, no payment. Rate limit is roughly
4 requests/second, far above what type-ahead search with debouncing and
result caching uses.

## Where the keys live, and the risk

Keys are stored **only** in this device's `localStorage`:

- `savepoint.igdb.client_id`
- `savepoint.igdb.client_secret`

They are never synced. Per search they are handed to the Rust shell's
`igdb_search` command, which talks to Twitch (`id.twitch.tv`, to mint
the token) and IGDB (`api.igdb.com`) natively — IGDB sends no CORS
headers, so a webview `fetch` can never reach it (that was the
"Could not reach IGDB" bug). The minted token is cached only in Rust
memory, keyed by a fingerprint of the credential pair, and dies with
the app. "Remove keys" in the catalog UI deletes the stored keys (and
any legacy cached-token entry from older builds).

Honest risk note: `localStorage` is readable by any script running in the
app's webview, so the secret's safety rests on the app not loading
untrusted code (it doesn't: no remote scripts, strict CSP). This is the
standard trade-off for a *personal* key on your *own* device — worst case,
someone with access to your unlocked machine could use your key until you
rotate it in the Twitch console. It is **not** an acceptable pattern for a
key shared across users, which is exactly why there is no embedded key.
If you ever suspect misuse, generate a new secret in the Twitch console
and paste it in; the old one dies instantly.

## Privacy

- Search text is sent to IGDB **only when you actually search** (typing in
  the catalog box, debounced). Nothing is sent in the background.
- The query is just the text you typed. No diary entries, ratings,
  reviews, library contents, or identifiers go with it — the local-library
  matching (`indexLocal`/`searchLocal`) runs entirely on-device and its
  results never leave the machine.
- Cover images are fetched from IGDB's image CDN
  (`images.igdb.com`) when results render, then cached on disk (below).
- Recent searches (query + results, max 50, 7 days) are cached in
  `localStorage` so repeat searches are instant and offline-friendly.
  Clearing site/app data removes them.
- Analytics, when opted in, records only bucketed events
  (`catalog_search` with a result-count bucket, `catalog_game_picked` with
  whether a platform was marked, `catalog_manual_entry`) — never the query
  text or the game's name. See `docs/ANALYTICS.md`.

## Upgrade path: a proxy, when/if Savepoint ships to others

BYO-key is right for a personal/finished-repo release, but it's friction
for a public launch. The upgrade is a tiny server-side proxy that holds
one secret properly:

1. Deploy a small function (Cloudflare Worker, Supabase Edge Function —
   Savepoint already uses Supabase for community features) with the Twitch
   Client ID/Secret in server-side env vars.
2. The function mints/caches the Twitch token server-side, accepts a
   search query from the app, forwards the Apicalypse request to IGDB,
   and returns normalized results. Add response caching (queries repeat a
   lot) and per-user rate limiting; require the existing Supabase auth (or
   an app token) so the proxy isn't an open IGDB relay.
3. The app then needs no keys: `SPCatalog.search()` points at the proxy
   instead of `api.igdb.com`, and the credential UI disappears. The
   normalized result shape stays identical, so nothing downstream changes.

Until that exists, do not "temporarily" embed a key — a leaked embedded
secret can't be un-leaked from copies already downloaded.

## Dedupe: Steam vs IGDB entries

The same game can now arrive from two sources: Steam (`appid`, Steam CDN
cover) and IGDB (`igdb_id`, IGDB cover), plus manual entries (neither).
Rules of thumb for integration:

- **Store both ids when known.** An entry should carry `appid` *and*
  `igdb_id` (either may be null) so future syncs/dedupes have a stable
  join key. Never overwrite a known id with null.
- **Match on ids first, names second.** Same `appid` or same `igdb_id`
  means same game. Otherwise, normalized name + release year is the
  fallback heuristic (lowercase, strip punctuation/edition suffixes like
  "GOTY", "Remastered" only with care — remasters are arguably distinct
  entries in a diary).
- **Prefer the Steam cover when both exist** (consistent with existing
  entries and the shelf's look), fall back to the IGDB cover, then to the
  monogram. The existing `createCover` fallback chain already handles a
  missing/broken URL.
- **IGDB can help map to Steam:** IGDB's `external_games` field includes
  Steam app ids for many titles. Not requested today (keeps responses
  small); if dedupe pain appears, adding
  `external_games.category,external_games.uid` to the fields list lets a
  pick auto-fill `appid` when IGDB knows it.
- When a user picks an IGDB result that matches an existing diary/shelf
  entry, prefer **merging into that entry** (fill in `igdb_id`, platform)
  over creating a duplicate row, and let the local-library hits in the
  catalog UI be the first line of defense — they're shown before network
  results precisely so "I already have this" is visible.

## Cover cache (`src/cover-cache.js`)

Covers from any source (Steam CDN, IGDB) are cached on disk so the diary
and shelf render instantly and offline:

- Backing store: Cache Storage (`savepoint-covers-v1`) when available,
  in-memory `Map` otherwise. Key is the cover URL.
- On fetch, covers wider than 300px are downscaled on a canvas and stored
  as WebP (quality 0.85; JPEG fallback where WebP encoding is
  unavailable). Already-small images, GIFs, and SVGs are stored as-is.
- A `localStorage` index sidecar (`savepoint.covers.index`) tracks
  timestamps/sizes; entries older than **90 days** are pruned at startup.
- Everything is best-effort and never throws: if a CDN refuses CORS, the
  canvas is tainted, or storage is full, callers silently get the
  original URL back and the `<img>` loads it the old way.
- `SPCoverCache.resolve(url)` is the one call renderers need;
  `warm(urls)` idle-prefetches (concurrency 4); `stats()` / `clear()`
  back a future settings row ("Cover cache: N images, ~X MB — Clear").

## Integration notes (for the parent wiring this in)

- Load order: `cover-cache.js` and `catalog.js` are independent global
  scripts; catalog uses the cover cache opportunistically if present.
  Load both before the code that mounts the catalog.
- CSP: the webview never calls IGDB/Twitch directly (Rust does), so no
  `connect-src` entries for them; covers need
  `img-src https://images.igdb.com`. (Cover-cache fetches also need
  the cover hosts in `connect-src` — Steam CDN hosts included — or caching
  silently no-ops and images load directly as today.)
- Analytics taxonomy additions: `catalog_search: ['result_bucket']`
  (values `0`, `1_5`, `6_20`, `21_plus`),
  `catalog_game_picked: ['platform_marked']`, `catalog_manual_entry: []`.
- `SPCatalog.mount(container, { onPick, onManual })` renders search +
  local hits + results grid + platform picker + manual form + key entry.
  Feed `SPCatalog.indexLocal(games)` with diary/shelf games for the
  instant local hits.
