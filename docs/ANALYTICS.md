# Analytics — opt-in everywhere, named events in the app

Hundy is local-first, so analytics is built to be boring to audit.
The desktop app: one file (`src/analytics.js`), a closed event
taxonomy, no SDK, no autocapture, and nothing sent until the
person says yes. The official website is the one deliberate
exception, documented at the end: full PostHog behind a cookie
banner, SDK loaded only after acceptance.

## How it turns on

1. The **project API key** (`phc_…`) ships in `src/posthog-config.js`
   with host `https://us.i.posthog.com` (US cloud). That key is a
   public ingest key, safe to ship in the app — it can only send
   events, never read data. Fresh installs need no manual config.
   (Forks: swap in your own project's key/host, or empty the key —
   empty = analytics fully off: no banner, no queue, no network,
   the Settings toggle explains it is not configured.)
2. With the key present, first launch shows one non-modal ask
   ("Allow anonymous stats / No thanks"). Default is **off**; nothing
   is collected before an explicit yes. The choice lives in
   Settings → Anonymous usage stats and can be flipped anytime.
   Turning it off stops collection immediately and deletes the local
   queue and the anonymous id.

Why opt-in with a first-use ask instead of on-by-default: a diary of
what someone played is personal. Trust is the product; a smaller,
honest sample beats a bigger one people feel tricked into.

## Identity and transport

- One random UUID per install, generated only after opt-in, never
  linked to Discord/Supabase account, username or Steam id.
- `$geoip_disable: true` — PostHog does not geolocate the IP.
- Plain `fetch` to the PostHog `/batch/` capture API. No SDK: the
  official JS SDK brings autocapture, session replay and feature
  flags we explicitly do not want, and weight a tray app does not need.
- Local queue in `localStorage` (max 100 events, 7-day expiry),
  batched after 1.5 s, retry with backoff, dropped after 3 failures.
  Offline is normal; the UI never waits on analytics.
- Tauri CSP allows connect only to the two PostHog ingest hosts.

## Events (closed list — anything else is dropped in code)

| Event | Properties | Question it answers |
|---|---|---|
| `app_opened` | `surface` main/overlay | How often is the app vs the hotkey overlay the entry point? |
| `tab_viewed` | `tab` | Where do people actually go? Which tabs earn their place? |
| `panel_opened` | `panel` detail/log | Do people relive entries or only log new ones? |
| `game_logged` | `has_clip`, `has_screenshot` (boolean), `rating_bucket` (0-6/7-8/9-10/11), `source` | Core funnel step; how often is there a clip? Score distribution without exact scores |
| `overlay_saved` | `has_clip`, `has_screenshot` (boolean), `rating_bucket` | Does the hotkey flow get used to completion? |
| `clip_saved` | `source` panel/overlay | Clip attach rate per surface |
| `clip_shared` | `audience` friends/public (offline never emits: nothing was shared), `destination` community/discord, `has_clip`, `has_screenshot` (boolean) | Log → share conversion; public vs friends appetite |
| `discover_search` | `result_bucket` 0/1-9/10+ | Does search find things? (Never the query) |
| `want_added` / `want_removed` | — | Wishlist churn |
| `settings_changed` | `setting` (key name only; includes `share_audience`, never its value — offline appetite is inferred from share rate, not collected) | Which settings people touch; never the value |
| `community_feed_viewed` | `feed` community/friends, `configured` | Which surface gets attention; how many installs have community set up |
| `friend_invite_sent` | — | Social graph growth attempts |
| `capture_toggled` | `running` | Do people turn capture off (and forget)? |
| `command_palette_used` | `command` (id) | Which commands earn keyboard use |
| `analytics_opted_in` | — | Opt-in rate denominator sanity |
| `shelf_status_changed` | `status` want/playing/abandoned | Do shelf statuses get used, or is Want enough? |
| `favorite_pinned` | — | Top 10 adoption (never which game) |
| `year_card_downloaded` | — | Year-in-review share intent |
| `kudos_given` | — | Lightweight social engagement rate |
| `account_signin_started` | `provider` discord | How many try to sign in? (Only after the confirm + terms gates; cancelling either is not an attempt) |
| `account_signin_completed` | `provider` discord | Install → account funnel |
| `account_signin_failed` | `provider`, `reason_bucket` refused/network/other | Where sign-in breaks |
| `account_signed_out` | — | Account churn |
| `sync_completed` | `applied_bucket`, `pushed_bucket` 0/1-9/10+ | Does sync move data or only run? |
| `sync_failed` | `reason_bucket` migration/network/auth/other | Silent sync failure becomes a number |
| `draft_created` | — | Ignored/dismissed overlay becomes a rescue draft |
| `draft_resumed` | — | Drafts get picked back up (Finish logging) |
| `draft_completed` | — | Anti-loss works end to end (entry exists, draft retired) |
| `draft_discarded` | — | Drafts are rescue or clutter? |
| `entry_edited` | `fields_bucket` rating/review/media/multiple | Diary is alive or a dead archive? |
| `entry_deleted` | — | Regret / mis-log rate |
| `clip_played` | `source` detail/community | Saved clips get rewatched? (Once per clip view, sound-on; muted hover preview does not count) |
| `overlay_opened` | — | Denominator of the hotkey flow (once per card) |
| `overlay_dismissed` | `had_clip` (boolean) | Main-flow abandonment: closed/ignored unsaved (saving or handing off to the full log does not count) |
| `library_imported` | `games_bucket` 0/1-49/50-199/200+ | Steam library import lands? |
| `friend_accepted` | — | Social graph closes the loop |
| `user_blocked` / `user_reported` | — | Moderation volume (never who or why) |
| `terms_accepted` | — | Friction before the first server feature (accept transition only) |
| `update_offered` / `update_accepted` / `update_postponed` | — | Ask-first auto-update works? |
| `catalog_search` | `result_bucket` 0/1-9/10+ | Catalog finds things? (Never the query) |
| `catalog_game_picked` | `platform_marked` (boolean) | Search becomes a log entry |
| `catalog_manual_entry` | — | How often the catalog misses |
| `discord_bot_linked` / `discord_bot_unlinked` | — | Bot setup completes? |
| `game_page_viewed` | `ratings_bucket` 0/1-2/3-9/10+, `has_friends` (boolean) | Game page earns its place? (Never the game) |
| `game_want_marked` | `mark` want/playing/none | Public want signal gets used? |

Property values are validated in `analytics.js`: booleans, finite
numbers, or short enum strings only. A call site cannot leak free
text even by mistake — unknown keys and non-enum strings are dropped.
Counts are only ever ranges (`0`, `1-9`, `10+`, `50-199`, `200+`),
never exact numbers; the enum check allows `+`/`-` for those buckets
and still rejects spaces, capitals and other punctuation.

Reading notes: sync runs on boot, window focus and every
5 minutes while signed in, but `sync_completed` fires only when
data actually moved (applied or pushed above zero) — an idle app
in the tray emits nothing. `sync_failed` fires at most once per
reason per session, so an offline retry loop cannot flood either.
Skipped runs (signed out, terms not accepted) emit nothing.
`app_opened` fires once per window load; an app left open
overnight correctly shows no new `app_opened` the next day. `draft_created` fires when the overlay closes unsaved —
the provisional draft written at clip-saved only becomes a rescue
draft then, so overlay saves never inflate it.

## Never collected (desktop app)

Game names, list names or Steam appids (an appid still reveals what someone
played), reviews, clips or clip metadata, file paths, usernames,
friend codes, search queries, exact ratings, settings values,
keystrokes, clicks with element text, screen content, IP geolocation.
There is no autocapture and no session replay.

## Reading the data (suggested first questions)

- Funnel: `app_opened → game_logged → clip_shared`, split by
  `source`/`destination`. Where does it leak?
- Tab retention: `tab_viewed` share per week; a tab under ~2% is a
  candidate to merge or cut.
- Overlay health: `overlay_saved` vs `game_logged` ratio — if the
  hotkey flow is not the main path, the tray story needs work.
- Community appetite: `community_feed_viewed` (public) vs
  `clip_shared` with `audience=public`.

## Official website (site/analytics.js)

The GitHub Pages site uses the **same PostHog project** as the app,
so site visit → `download_clicked` → `app_opened` is one funnel;
every site event carries `surface=website`. A separate project
would split that funnel and double the dashboards for no privacy
gain — revisit only if a web app ships.

Consent design, no dark patterns:

- Banner in English and Portuguese (Brazil), following the page
  language; Accept and Decline have identical size and styling.
- The PostHog SDK script is injected **only after acceptance**
  (or on later visits with a stored acceptance). Declined, or
  Global Privacy Control / Do Not Track with no stored choice:
  zero requests to PostHog, no banner nagging.
- The choice persists in `localStorage` (`hundy-site-consent`,
  versioned) and can be changed any time via "Cookie settings"
  in the footer. Revoking opts out, stops recording, clears
  PostHog cookies/storage and reloads without the SDK.

With acceptance: page views/page-leave, autocapture (copied text
off), heatmaps (`capture_heatmaps`), session replay with
`maskAllInputs: true` and `maskTextSelector: '*'` (all text and
inputs hidden), console-log recording off, person profiles
identified-only, plus named `download_clicked` / `cta_clicked`
(placement and language only) and `site_consent_granted`.

Panel flips required once (code alone is not enough): enable
**Record user sessions** in Project settings → Session replay
(sample rate and retention there; privacy text promises replays
up to 30 days), and enable heatmap capture in Project settings →
Heatmaps, listing the site URLs on the free plan (up to 3 pages:
home, terms, privacy). Add the site to authorized URLs for the
toolbar.
