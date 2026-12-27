# Media sharing: external links first

Decision: shared entries can carry an **external media link**
(YouTube, Streamable, Vimeo) instead of an uploaded video file.
The existing clip flow is unchanged — the prepared 30s/720p clip
still uploads to the private `clips` bucket exactly as today. The
external link is the path for full endings, longer captures and
anything the user already published somewhere, at zero storage and
bandwidth cost to Savepoint: the provider transcodes, serves and
absorbs the traffic, and the user keeps ownership of the video on
their own channel.

Schema (migration 012): `entries.external_media_url` (https only,
≤ 500 chars) + `entries.external_media_kind`
(`youtube` | `streamable` | `vimeo` | `other`). A kind without a
URL is rejected by constraint; a URL without a kind reads as
`other`. The app sets both.

## Providers

| Kind | Accepted URLs | Embed (built from extracted id) | Thumbnail |
| --- | --- | --- | --- |
| `youtube` | `youtube.com/watch?v=ID`, `youtu.be/ID`, `youtube.com/shorts/ID`, `youtube.com/live/ID` | `https://www.youtube-nocookie.com/embed/ID` | `https://i.ytimg.com/vi/ID/hqdefault.jpg` |
| `streamable` | `streamable.com/ID` | `https://streamable.com/e/ID` | oEmbed lookup, else cover |
| `vimeo` | `vimeo.com/ID`, `player.vimeo.com/video/ID` | `https://player.vimeo.com/video/ID` | oEmbed lookup, else cover |
| `other` | any https URL | none — link-out card only | game cover |

Thumbnail fallback chain everywhere (feed card, Discord embed):
provider thumbnail → game cover → placeholder. Spoiler entries
blur the thumbnail the same way screenshots blur today.

## Validation rules (app-side; DB checks are only the floor)

1. Parse with `URL`. Require `https:`, no username/password in the
   URL, length ≤ 500.
2. Match the hostname against the exact allowlist —
   `youtube.com`, `www.youtube.com`, `m.youtube.com`, `youtu.be`,
   `streamable.com`, `www.streamable.com`, `vimeo.com`,
   `www.vimeo.com`, `player.vimeo.com`. Exact match only: no
   `endsWith`, so `youtube.com.evil.example` and
   `notyoutube.com` fail.
3. Extract the video id with a strict per-provider pattern
   (YouTube ids: `[A-Za-z0-9_-]{6,20}`; Streamable:
   `[A-Za-z0-9]{4,12}`; Vimeo: digits). If extraction fails, the
   link is `other`, never a guessed embed.
4. **Rebuild** the embed/thumbnail URLs from the extracted id.
   Never put a user-supplied URL in an iframe `src` directly —
   that is how a "video link" becomes an arbitrary page embedded
   in the feed (phishing surface, clickjacking, tracking).
5. Store the user's original URL in `external_media_url` (it is
   what Discord and link-out cards point at) and the detected
   kind beside it. Re-derive the embed from the URL at render
   time with the same rules, so a row written by a buggy or old
   client still cannot smuggle an iframe.

## Rendering and privacy

- **Click-to-load facade**: show the thumbnail with a play button;
  only create the iframe after the user clicks. The feed stays
  fast, and no provider cookies/scripts load for entries nobody
  plays.
- YouTube embeds use `youtube-nocookie.com`. Iframes get
  `referrerpolicy="strict-origin-when-cross-origin"`,
  `loading="lazy"` and a minimal `allow` list
  (`autoplay; encrypted-media; picture-in-picture` — no
  `camera`/`microphone`/`geolocation`).
- **Audience mismatch warning**: a friends-only Savepoint entry
  pointing at an unlisted/public video is only as private as the
  video link. Anyone with the link can watch and reshare it
  outside Savepoint's audience rules. When the user attaches an
  external link to a non-public entry, the UI should say so in one
  line before saving. The reverse also holds: deleting the
  Savepoint entry does not delete the video — account deletion
  cascades the row, the provider copy is the user's to remove.
- Discord notify uses the external URL as the embed URL plus a
  "Watch" field; Discord unfurls the provider link itself.

## Moderation

Reports already target the entry; removing the entry (or clearing
its `external_media_url`) removes the link everywhere Savepoint
shows it. The video itself is the provider's jurisdiction — a
takedown there turns the embed into a dead player, which the
facade should render as "video unavailable" with the cover
thumbnail rather than a broken frame. No Savepoint-side copy
exists to purge, which is the point.

## Why not the alternatives

- **Discord CDN as file host**: attachment URLs are signed and
  expire (roughly a day), so links rot; using Discord as a generic
  file host is against its terms; and uploads would need the bot
  in a channel it controls, with size limits below a decent
  capture. The bot posts embeds — it is not storage.
- **P2P (WebTorrent etc.)**: the video exists only while the
  owner's desktop app is online and seeding, NAT traversal from a
  Tauri app is unreliable, peers see each other's IPs, and
  moderation/deletion (LGPD included) cannot be honored once
  pieces are distributed. A diary whose endings vanish when a PC
  sleeps is worse than a link.
- **Bigger Supabase buckets for everything**: works, but video
  egress is the first bill that grows with success, and the free
  tier pauses. The 30s prepared clip is deliberately small enough
  for this; full-length video is not.

## Upgrade path: Cloudflare R2 (documented next step, not built)

Trigger to revisit: users without a YouTube/Streamable channel ask
for in-app upload of longer captures, or external-link friction
shows up as abandoned shares. R2 is the natural step because
egress is free, which removes the cost that actually scales.

Sketch, when the time comes:

1. **Bucket**: one private R2 bucket, object keys
   `owner/entry_id/<random>.<ext>` — same shape as the current
   `clips` bucket so policies and purge logic translate.
2. **Upload**: an Edge Function (user JWT, like discord-notify)
   issues a short-lived presigned PUT after checking content type
   and declared size; the app uploads directly to R2, never
   through Supabase. The row records the object key, size and
   duration.
3. **Playback**: presigned GET URLs minted per view for
   friends/public entries after the same visibility check the
   feed already does — or a public bucket with unguessable keys
   only if entries become public-by-default, which they are not.
4. **Caps**: per-user quota (e.g. total GB + max file size +
   max duration) enforced in the presign function against a
   usage column/table; over quota means "attach an external link
   instead", which keeps the free path always available.
5. **Lifecycle**: soft-delete purge extends to R2 objects (the
   purge function already removes storage before rows; R2 delete
   joins that step). Account deletion likewise.
6. **Cost shape** (check current pricing before committing): R2
   standard storage is about US$0.015/GB-month with a 10 GB free
   tier, request pricing per million operations, and **zero
   egress fees**. A thousand users with 1 GB each is roughly
   US$15/month of storage and no bandwidth surprise — the reason
   this is the upgrade path and Supabase Storage overage is not.

Until that trigger fires, external links plus the 30s bucket clip
cover the need with no new bill and no new vendor.
