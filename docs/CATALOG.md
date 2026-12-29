# Game catalog (IGDB) and cover cache

Hundy's diary and shelf started Steam-shaped (`appid` + Steam cover).
The catalog widens that: search **any** game — console, mobile, retro,
itch.io-only — through [IGDB](https://www.igdb.com/), pick the platform you
played it on, or add a game by hand with no search at all.

Modules:

- `src/catalog.js` → `window.SPCatalog` (search, credentials, local index, UI)
- `src/cover-cache.js` → `window.SPCoverCache` (disk-cached cover thumbnails)
- `supabase/functions/igdb-search/` → the signed-in search proxy
  (Edge Function holding the Twitch secret server-side)

## How search reaches IGDB

IGDB access goes through Twitch OAuth: every request needs a **Client ID**
and a bearer token minted from a **Client Secret**. A secret shipped inside
a desktop app is not a secret — anyone can extract it from the binary or
the webview bundle in minutes — so Hundy never embeds one. Two paths
exist instead:

1. **Signed in (the normal path): the Hundy proxy.** The app sends the
   search text plus its Supabase session JWT to the `igdb-search` Edge
   Function, which verifies the user, rate-limits per user, serves
   repeat queries from a short shared cache, and forwards a fixed-shape
   Apicalypse query to IGDB with the maintainer's Twitch credentials,
   held only as server secrets. No key, no key banner: search just
   works. If the function is deployed but its secrets are missing it
   answers `501 proxy_unconfigured`; if it is not deployed at all the
   gateway answers 404. The app treats both the same: fall back to
   path 2 when the user has keys, or say so honestly when they don't.
2. **Signed out (fallback): bring your own free key.** Each user can
   create their own Twitch developer app (2 minutes, below) and paste
   the keys into Hundy once; search then goes through the Rust shell
   directly. Manual entry works with no account and no keys, so the
   catalog is an enhancement, never a gate.

## Getting your free Twitch / IGDB keys (step by step)

IGDB has no separate signup: IGDB API access *is* a Twitch developer app.

1. Create a Twitch account if you don't have one (twitch.tv), and enable
   two-factor authentication on it — Twitch requires 2FA before you can
   register an application.
2. Go to the Twitch developer console: <https://dev.twitch.tv/console/apps>
   and sign in.
3. Click **Register Your Application**.
4. Fill in:
   - **Name:** anything unique, e.g. `Hundy (yourname)`. If the name is
     taken, add a suffix.
   - **OAuth Redirect URLs:** `http://localhost` — Hundy uses the
     client-credentials flow, which never redirects; Twitch just requires
     a value here.
   - **Category:** `Application Integration` (or anything; it doesn't
     affect IGDB access).
5. Click **Create**, then **Manage** on the new app.
6. Copy the **Client ID**. Click **New Secret** and copy the
   **Client Secret** (shown once — if you lose it, generate a new one;
   the old one stops working).
7. In Hundy, open the catalog ("add a game"), paste both values into
   the key fields, and click **Save keys**. Search should work
   immediately; the first search mints an access token (valid ~60 days,
   cached in memory by the Rust shell and refreshed automatically).

That's it — no approval queue, no payment. Rate limit is roughly
4 requests/second, far above what type-ahead search with debouncing and
result caching uses. Signed-in users never need this; it is the
signed-out fallback (and the same steps create the maintainer app
whose credentials become the proxy's server secrets).

## Where the keys live, and the risk

Keys are stored **only** in this device's `localStorage`:

- `hundy.igdb.client_id`
- `hundy.igdb.client_secret`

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

- Search text is sent **only when you actually search** (typing in the
  catalog box, debounced): signed in, to the Hundy proxy (which
  forwards it to IGDB); signed out with your own keys, to IGDB
  directly. Nothing is sent in the background, and the proxy does not
  log queries.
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

## The proxy (`igdb-search` Edge Function)

Implemented in `supabase/functions/igdb-search/index.ts`, following the
same pattern as `discord-notify` (JWT verification on, caller verified
via `/auth/v1/user`, in-memory brakes). It accepts only
`{ "query": "..." }` from a signed-in user — fields are fixed
server-side, so it cannot be turned into a general IGDB relay — and
returns the raw IGDB games array, the same shape the Rust own-key path
returns, so normalization downstream is identical. Brakes: 60
searches/minute per user, a 10-minute shared result cache (public
catalog data), and upstream spacing under IGDB's ~4 requests/second
per client. The Twitch token is minted and cached server-side and
never leaves the function. Search text is the only user data that
transits; nothing from the diary/shelf is sent, and queries are not
logged.

Maintainer setup, once:

1. Create the Twitch developer app that belongs to Hundy (steps below;
   name it e.g. `Hundy`). Its Client ID/Secret are the server
   credentials — never paste them into the app or the repo.
2. Store them as function secrets:
   `supabase secrets set TWITCH_CLIENT_ID=... TWITCH_CLIENT_SECRET=...`
3. Deploy with JWT verification on:
   `supabase functions deploy igdb-search`
4. Smoke test signed in: Discover → search a console-only title. Before
   step 2/3 the app honestly reports the catalog server is not set up
   yet (or uses the user's own keys when present).

Rotating the secret is a secrets update plus redeploy; no app update
needed. If abuse ever shows up, the per-user limit and cache are the
first knobs; the in-memory brakes are per isolate, same caveat as
`discord-notify`.

## Unified identity: Steam preferred, IGDB second

One game, both ids when known (Dan, 2026-12-29): `steam_appid`
(the legacy `appid` spelling is the same id) and `igdb_id`, either
nullable, manual entries neither. Steam is preferred — cover,
installed state and the store catalog key on it — IGDB is the
any-platform identity. Rules the code follows:

- **Store both ids when known**, never overwrite a known id with
  null. In the database, `supabase/017_unified_game_identity.sql`
  adds `steam_appid` beside `appid`, backfills it, and mirrors the
  two spellings with a trigger so old clients keep working.
- **IGDB maps to Steam:** both search paths request
  `external_games.category,external_games.uid`; category 1 is
  Steam and its `uid` is the appid, so an IGDB pick of a Steam
  game carries both ids from the start.
- **Match Steam first, IGDB second, title last.** Same steam id
  or same igdb id means same game; a Steam-only row and an
  IGDB-only row can still be twins, so the normalized title is
  the final fallback.
- **Discover search merges both catalogs** in parallel (grid and
  suggestions): Steam order and cover win, an IGDB twin folds its
  `igdb_id` and its platforms into the Steam card and disappears,
  IGDB-only games append. Canonical titles read trailing roman
  numerals as digits, so Steam's "Path of Exile 2" and IGDB's
  "Path of Exile II" are one card carrying PC + PlayStation +
  Xbox; the log panel offers those platforms as chips and the
  user picks where they played. Popular stays Steam top sellers.
  Card click opens the game page; Log game / Want are pills on
  the cover, same pattern as Library.
- **Search is games only:** IGDB `category` filters out DLC,
  expansions, bundles, mods, episodes and seasons (base games,
  remakes, remasters, expanded games and ports stay). An
  exact-title search still finds the excluded row, labelled by
  kind. Duplicates inside one IGDB answer collapse, merging
  platforms.
- **The game page complements itself from the catalog:** opened
  from a Steam-only row (popular, shelf, feed), it searches IGDB
  by title and folds in only an identity-safe match (same Steam
  appid, same IGDB id, or exact canonical title with no
  conflicting id) -- PlayStation/Xbox platforms, wide artwork,
  year and the second id -- before the aggregate call. Failure
  or timeout leaves the page exactly as opened; nothing is
  invented.
- **The game page aggregates by either id** (`game_stats_v2`):
  latest public rating per person across both identities, so
  sharing once from Steam and once from the catalog counts once.
  Public want/playing marks key on Steam when present and carry
  both ids.
- **Prefer the Steam cover when both exist**, then IGDB, then the
  monogram (`createCover` chain).

## Cover cache (`src/cover-cache.js`)

Covers from any source (Steam CDN, IGDB) are cached on disk so the diary
and shelf render instantly and offline:

- Backing store: Cache Storage (`hundy-covers-v1`) when available,
  in-memory `Map` otherwise. Key is the cover URL.
- On fetch, covers wider than 300px are downscaled on a canvas and stored
  as WebP (quality 0.85; JPEG fallback where WebP encoding is
  unavailable). Already-small images, GIFs, and SVGs are stored as-is.
- A `localStorage` index sidecar (`hundy.covers.index`) tracks
  timestamps/sizes; entries older than **90 days** are pruned at startup.
- Everything is best-effort and never throws: if a CDN refuses CORS, the
  canvas is tainted, or storage is full, callers silently get the
  original URL back and the `<img>` loads it the old way.
- Renderers call `SPCoverCache.get(url)` (cache-only, no network)
  and `put(url)` after the lazy `<img>` actually loads, so
  offscreen cards never fetch. `resolve(url)` (fetch-and-cache)
  remains for callers that explicitly want the bytes;
  `warm(urls)` idle-prefetches a visible batch;
  `stats()` / `clear()` back the Settings cover-cache row.
- Prefetch before the click (Dan, 2026-12-29): one shared
  priority queue (`prefetch(items)`) -- intent (hover/focus) >
  visible/next rows > probable screens > background -- capped
  queue and per-session budget, 3 concurrent, idle starts,
  save-data/2g and hidden window pause everything but intent.
  Covers cache as thumbnails; banners preload the original into
  the HTTP cache and decode (hero art is never the thumbnail).
  Diary, Discover, log search, Community/Friends and boot
  (Shelf/Library/other Diary rows) feed it; one chain-head
  candidate per game, never bulk fallback guesses.

## Integration notes (for the parent wiring this in)

- Load order: `cover-cache.js` and `catalog.js` are independent global
  scripts; catalog uses the cover cache opportunistically if present.
  Load both before app.js runs Discover search.
- CSP: the webview never calls IGDB/Twitch directly (Rust does), so no
  `connect-src` entries for them; covers need
  `img-src https://images.igdb.com`. (Cover-cache fetches also need
  the cover hosts in `connect-src` — Steam CDN hosts included — or caching
  silently no-ops and images load directly as today.)
- Analytics taxonomy additions: `catalog_search: ['result_bucket']`
  (values `0`, `1_5`, `6_20`, `21_plus`),
  `catalog_game_picked: ['platform_marked']`, `catalog_manual_entry: []`.
- No catalog UI of its own (Dan, 2026-12-29): unified Discover
  search is the only catalog surface, and manual entry is the
  no-result action plus one quiet line under the grid, opening
  the normal log panel with the typed title prefilled.
  `SPCatalog.search(query)` feeds Discover; feed
  `SPCatalog.indexLocal(games)` with diary/shelf games for the
  instant local hits.
