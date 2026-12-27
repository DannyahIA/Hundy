# Savepoint — security model and audit notes

Testing-period hardening pass, 2026-12-27 (Dan asked for explicit
XSS / SQL-injection validation before anything public). This file
records what was checked, what was fixed, and what still needs a
maintainer audit. It is a working document, not a
guarantee.

## Trust boundaries

- **The Supabase publishable (anon) key ships in the app.** It is
  public by design; every authorization decision lives in Postgres
  RLS policies, column grants and `security definer` functions.
  The service-role key, Discord bot token and Twitch secret never
  ship in the client (bot token = Edge Function secret; IGDB
  secret = the user's own, stored on their PC, see CATALOG.md).
- **Other users' rows are hostile input.** Reviews, usernames,
  game titles, cover/avatar URLs and external-media links can be
  written directly via REST, bypassing the app. Rendering and DB
  checks assume that.
- **The private diary/shelf sync tables are owner-only** and are
  never read by any aggregate. Community numbers come only from
  explicitly shared posts (public) and the explicit public
  want/playing mark (`game_wants`, migration 013).

## XSS

Audit of every `innerHTML` / HTML-parsing sink and every
user-content render in `src/*.js` + `src/*.html` (2026-12-27):

- **No exploitable XSS found.** There is no escape helper and no
  DOMPurify; none is needed because other-user text is only ever
  set via `textContent` / `createElement` (the `el(tag, text, cls)`
  pattern). The 10 `innerHTML` sites are pure literals or
  hardcoded constants (the year chart interpolates only counts).
  Zero `insertAdjacentHTML`, `outerHTML`, `document.write`,
  `srcdoc`, `eval`, inline handlers, or user URL in an `href`.
- **External-media embeds** (YouTube/Streamable/Vimeo) are rebuilt
  from a strict-regex-extracted ID on canonical hosts
  (`src/media.js`); the raw user URL is never embedded or linked,
  and validation repeats at save, share and render.
- Fixed in this pass (image-URL injection, low severity — local
  image display / tracker, never script):
  - Avatar and cover `<img>` sources are host-allowlisted in the
    client (Discord CDN for avatars; Steam/IGDB CDNs for covers)
    in `community.js`, `app.js`, `catalog.js`, `toast.js`.
    `asset:`/`data:`/arbitrary-host URLs render as the monogram
    fallback. Local cover paths are accepted only in the Steam
    `appcache/librarycache` shape the backend produces.
  - Migration 013 mirrors the allowlist in DB checks
    (`entries.cover_url`, `profile_favorites.cover_url`,
    `profiles.avatar_url`, the last two `NOT VALID` so history
    cannot fail the migration).
  - IGDB `image_id` and Steam `appid` are pattern-validated before
    URL concatenation; the Steam payload asset base is restricted
    to the two steamstatic hosts.
  - Embed iframes gained
    `sandbox="allow-scripts allow-same-origin allow-presentation"`
    (no top navigation/popups from a provider frame). **Needs a
    Windows test of all three providers** — if one breaks, loosen
    deliberately, not by removing the sandbox.
  - `fileSrc()` no longer falls back to a raw path into `src`.
- **CSP** (`src-tauri/tauri.conf.json`): `default-src 'self'` with
  allowlisted `connect-src`/`img-src`/`media-src`/`frame-src`;
  this pass appended `script-src 'self'; object-src 'none';
  base-uri 'none'; form-action 'self'`. Residual: `style-src
  'unsafe-inline'` (literal `cssText` in a few components) and the
  asset protocol scope `$HOME/**, $APPDATA/**, $TEMP/**` (clips
  folder is user-chosen; runtime `grant_clip_scope` narrows per
  file, but the static scope is still broad — revisit before
  public release).

## SQL injection

- All client data access is PostgREST (`/rest/v1/...`) or RPC with
  JSON bodies — parameters are never string-built into SQL.
  Interpolated query-string values are ids: UUIDs from the JWT/DB
  and validated integers (`igdb_id`); this pass wrapped the
  remaining id interpolations in `encodeURIComponent`.
- RPCs (`request_friend`, `search_profiles`, `game_stats`, …) take
  typed parameters; inside, queries are static with bound
  variables. Username search is prefix-only via `starts_with`
  (009 removed `ilike` wildcards), capped at 10, blocked pairs
  hidden.
- Edge Functions use the Supabase client with parameterized
  filters; no raw SQL strings. (See audit notes below.)

## RLS and aggregates (013)

- `game_wants`: owner-only rows; the public sees counts only.
- `game_stats(igdb_id)`: `security definer`, `search_path=''`,
  schema-qualified, signed-in only, aggregates only over
  `visibility='public'`, non-deleted entries, blocked pairs
  excluded, latest rating per person, average `null` under 3
  ratings. Friends-only posts never feed it; friends' ratings on
  the game page are read through ordinary RLS.
- New indexes are partial (public/non-deleted) to keep the
  aggregate scan cheap.

## Analytics

PostHog taxonomy stays closed (`src/analytics.js`): named events,
enum/boolean properties, opt-in, refuse = nothing collected or
queued, no autocapture/heatmap, no game names/ids/reviews. The
game page adds `game_page_viewed` (ratings bucket + has-friends
boolean) and `game_want_marked` (mark enum) — never which game.

## Audit findings fixed in migration 013 (2026-12-27)

A second read-only audit (SQLi/RLS/Edge Functions/secrets) found
no SQL injection and no client secrets, but real authorization
gaps. Fixed in `supabase/013_game_page.sql` + client/Edge code:

- **H1 — Discord link bypass:** `discord_links` was insertable/
  retargetable directly via PostgREST, skipping the link-code
  proof. Now creation is service-role only; the app can only list
  and set `active=false` (column grant).
- **M2 — feed pinning:** `entries.updated_at` is forced to server
  `now()` by trigger; sync stamps are clamped to now+5min.
- **M4 — friend_code leak:** column grant hides it; owner reads/
  rotates via `my_friend_code()` / `rotate_friend_code()` RPCs.
  (Usernames are still non-unique — impersonation is possible;
  decide before public launch.)
- **M5 — link codes:** server sets 15-minute expiry, max 3 live
  codes per owner, expired rows purged on insert.
- **M6 — incomplete blocking:** restrictive block policies now
  cover storage media, kudos reads and profiles. Already-issued
  signed URLs still live out their hour.
- **M7 — privacy export/delete:** export paginates and includes
  sync/blocks/reports/links/game_wants/kudos-received; account
  deletion paginates storage and aborts if file removal fails
  instead of orphaning clips.
- **M1 (partial) — quotas:** entries 10k/user, friend requests
  50/day, reports 20/day, game_wants 1k/user, link codes above.
  Storage-byte quotas remain launch work.
- Edge Functions: notify trusts the stored entry over body fields
  and allowlists cover/media hosts + audience enum; interactions
  rejects stale (>5min) signed payloads and validates unlink ids;
  purge is POST-only with constant-time secret compare and must
  deploy `--no-verify-jwt` (cron sends only the secret header).
- Analytics: numeric properties are dropped outright (buckets are
  enum strings), closing the exact-value leak path.
- CSP: `img-src` gained `https://*.supabase.co` (signed
  screenshots were CSP-blocked — functional bug).

## Rate limits and abuse

- DB constraints bound every user string; kudos/reports/blocks are
  primary-key deduplicated; link codes are single-use, 15-minute.
- Beyond the 013 quotas and the notify function's 30s/user brake,
  there is no app-level rate limiting on shares/kudos/search.
  Acceptable for a closed beta; before public launch confirm
  Supabase Auth rate limits in the dashboard (disable email/
  anonymous sign-ins if unused — only Discord OAuth is used),
  consider captcha, storage-byte quotas, and a moderation process
  (comments are deliberately not built yet).

## Still needs maintainer audit

- Run migration 013 and re-run the Supabase Security Advisor;
  test game page + aggregates with two real accounts (public vs
  friends-only vs blocked).
- Windows validation: embed sandbox (3 providers), game page
  visuals, catalog log → share → game page end to end, consent
  refused on the notebook sends nothing to PostHog.
- Asset protocol scope narrowing; `style-src 'unsafe-inline'`
  removal; screenshot EXIF stripping (already in TODO).
- IGDB secret in localStorage is readable by any XSS — there is
  none known, but moving catalog search behind a proxy removes
  the class entirely (CATALOG.md).
- Session tokens in localStorage: same reasoning; acceptable for
  a desktop webview, revisit if the app ever embeds web content.
  Long-term: OS keychain for refresh token / IGDB secret / Discord
  webhook, narrower asset scope, `withGlobalTauri` off.
- Dashboard-only settings could not be audited from the repo:
  Auth providers/rate limits/captcha, Security Advisor output.
  Dan: confirm only Discord OAuth is enabled.

## External audit of v0.1.1 and fixes in v0.1.2 (2026-12-27)

An independent audit cloned the repo, ran all migrations in a clean
Postgres and attacked RLS as a hostile user: access rules held
(no reading others' entries/sync tables, no forged Discord link,
no `friend_code` leak, no pointing at others' clips), `game_stats`
refused anonymous and aggregates only public posts, Edge Function
signature/window checks were correct, no consent path sent before
opt-in or after opt-out, and a history scan found no private key,
service-role key or webhook. It also found, and v0.1.2 fixes:

- **Terms/privacy did not cover sync** (login auto-uploads the
  private diary) nor the bot, public aggregates or IGDB; the
  analytics list was incomplete. PRIVACY/TERMS rewritten PT+EN
  (all 50 events listed), terms VERSION bumped to force
  re-acceptance, sign-in dialog and privacy card copy corrected.
- **Account switch merged/uploaded the local diary** to the new
  account. The client now stores the last sync owner and asks
  before merging into a different account; declining sends nothing.
- **Sync tombstones kept full content forever.** Client pushes
  scrubbed tombstones (and re-scrubs legacy ones); migration 014
  strips content server-side on delete, cleans existing tombstones,
  and the purge hard-deletes empty tombstone shells after 90 days.
- **Moderator `/savepoint unlink` was reversible** (`active=false`
  could be toggled back). Unlink now deletes the link rows.
- Link-code flow now names the account being linked and requires
  a Confirm button click; bot embed escapes user markdown.
- Sync timestamp comparison uses instants (no more resend-all),
  reads paginate past the 1000-row cap, invalid rows are isolated,
  and migration 014 adds a trigger rejecting stale `updated_at`.
- Release workflow actions pinned by commit SHA (the signing key
  passes through tauri-action).
- Pending friend request no longer exposes the target profile;
  deleting a request no longer resets the daily quota (014 ledger).

Not verified by the audit: compilation, Edge Functions running,
the real Supabase project, published binaries, IGDB command detail.
Dan still needs to run migration 014, redeploy the three Discord/
purge functions, and validate v0.1.2 on Windows with two accounts
(account-switch prompt, tombstone scrub, unlink delete).
