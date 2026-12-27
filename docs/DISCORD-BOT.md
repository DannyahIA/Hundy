# Discord bot: setup and operation

What it does: a user links one Discord channel to their Savepoint
account, and sharing an entry in the app also posts an embed (game,
rating, review excerpt, cover, external media link) into that
channel. The bot has no gateway connection and no privileged
intents — it only receives slash commands over HTTPS and posts
messages through the REST API.

Pieces, all server-side except the app calls:

| Piece | Role |
| --- | --- |
| `supabase/012_discord_bot_media.sql` | `discord_links`, `discord_link_codes`, external-media + platform columns |
| `supabase/functions/discord-interactions` | `/savepoint link` / `/savepoint unlink`, Ed25519-verified |
| `supabase/functions/discord-notify` | app calls it after a share; posts embeds to the caller's linked channels |

**Name first.** Decide the app's final name before inviting the bot
anywhere public. The bot's username/avatar are what every server
sees, renaming later is rate-limited and confusing for servers that
already added it, and the invite link carries the app identity. If
the Savepoint-vs-alternative name question is still open, set
everything up in a private test server and wait.

## 1. Discord application

You already have a Discord app for login (Supabase Auth > Providers
> Discord). Reuse that same app and add a bot to it: one name, one
icon, and the public key below belongs to the same application. A
separate app also works if you prefer isolating the bot token from
the login secret; everything below is identical either way.

1. Go to <https://discord.com/developers/applications> and open
   the app (or **New Application** if creating a separate one).
2. **General Information**: copy the **Public Key** (64 hex chars).
   This becomes `DISCORD_PUBLIC_KEY`. It is not secret, but it must
   match the app or signature verification fails.
3. **Bot** tab: **Add Bot** if there is none. Then **Reset Token**
   and copy the token once — Discord never shows it again. This
   becomes `DISCORD_BOT_TOKEN` and is a real secret: anyone holding
   it can post as the bot in every server it joined.
4. On the same tab, leave all **Privileged Gateway Intents** off.
   This bot never opens a gateway connection.
5. **OAuth2 > General**: copy the **Client ID** (also shown as
   Application ID on General Information). Used in the invite URL
   and command registration.

## 2. Invite the bot to a server

Permissions are minimal — the bot only posts embeds and answers
slash commands:

| Permission | Bit | Value |
| --- | --- | --- |
| Send Messages | `1 << 11` | 2048 |
| Embed Links | `1 << 14` | 16384 |
| Use Application Commands | `1 << 31` | 2147483648 |
| **Total** | | **2147502080** |

Invite URL (replace `CLIENT_ID`):

```
https://discord.com/oauth2/authorize?client_id=CLIENT_ID&scope=bot%20applications.commands&permissions=2147502080
```

Open it, pick a server you manage, authorize. Notes:

- Both scopes matter: `bot` adds the bot user, `applications.commands`
  lets slash commands appear. Inviting with only `bot` is the usual
  reason commands "don't show up".
- If the target channel is private (hidden from @everyone), the bot
  also needs **View Channel** there: either grant it in the
  channel's permission overrides for the bot's role, or use
  permissions `2147503104` (the total above + 1024) in the invite.
  Without it, posting fails with 403 and the link auto-deactivates.
- Channel-level overrides beat server permissions. If posts fail in
  one channel but work in another, check that channel's overrides
  for the bot role (Send Messages + Embed Links must be allowed).

## 3. Supabase: migration, secrets, functions

Run `supabase/012_discord_bot_media.sql` in the SQL Editor (after
011). Then, with the Supabase CLI linked to the project:

```sh
supabase secrets set DISCORD_BOT_TOKEN=<bot token from step 1>
supabase secrets set DISCORD_PUBLIC_KEY=<public key from step 1>

supabase functions deploy discord-notify
supabase functions deploy discord-interactions --no-verify-jwt
```

- `discord-notify` keeps JWT verification **on**: the caller is the
  app with the user's session.
- `discord-interactions` **must** be `--no-verify-jwt`: Discord
  sends no Supabase JWT. Its authentication is the Ed25519
  signature check inside the function. Forgetting the flag is the
  usual reason endpoint validation fails with a 401 from the
  gateway before the function ever runs.
- `SUPABASE_URL`, `SUPABASE_ANON_KEY` and
  `SUPABASE_SERVICE_ROLE_KEY` are injected by Supabase; do not set
  them by hand. The service-role key bypasses RLS, which is why it
  only ever lives in Edge Functions, never in the app.
- Until `DISCORD_BOT_TOKEN` is set, `discord-notify` answers
  `501 { "error": "bot not configured" }` and the app should say so
  plainly instead of pretending the post went out.

## 4. Interactions endpoint

In the Developer Portal, **General Information > Interactions
Endpoint URL**:

```
https://PROJECT_REF.supabase.co/functions/v1/discord-interactions
```

(`PROJECT_REF` is the subdomain of your Supabase project URL.)
Saving makes Discord send a signed PING; the function answers PONG
only if the signature verifies against `DISCORD_PUBLIC_KEY`. If
saving fails: check the public key secret, check the function was
deployed with `--no-verify-jwt`, and read the function logs
(`supabase functions logs discord-interactions`).

## 5. Register the slash command

Command definition (one command, two subcommands):

```json
{
  "name": "savepoint",
  "description": "Link this channel to your Savepoint account",
  "dm_permission": false,
  "default_member_permissions": "16",
  "options": [
    {
      "type": 1,
      "name": "link",
      "description": "Link this channel using a code from the Savepoint app",
      "options": [
        {
          "type": 3,
          "name": "code",
          "description": "6-character code from Savepoint Settings > Discord",
          "required": true,
          "min_length": 6,
          "max_length": 6
        }
      ]
    },
    {
      "type": 1,
      "name": "unlink",
      "description": "Stop Savepoint posts in this channel"
    }
  ]
}
```

`default_member_permissions: "16"` is Manage Channels: the command
is hidden from members who could not link anyway (the function
re-checks the permission server-side; hiding is just UX).

Register it. For testing, register to one guild — it appears
instantly. Global registration can take up to an hour to propagate.

```sh
# Guild-scoped (instant; use while testing). Replace placeholders.
curl -X PUT \
  "https://discord.com/api/v10/applications/CLIENT_ID/guilds/GUILD_ID/commands" \
  -H "Authorization: Bot DISCORD_BOT_TOKEN" \
  -H "Content-Type: application/json" \
  -d @savepoint-command.json

# Global (when ready for everyone):
curl -X PUT \
  "https://discord.com/api/v10/applications/CLIENT_ID/commands" \
  -H "Authorization: Bot DISCORD_BOT_TOKEN" \
  -H "Content-Type: application/json" \
  -d @savepoint-command.json
```

Save the JSON above as `savepoint-command.json` first. `PUT`
replaces the whole command set, so re-running it after an edit is
the update path. Do not commit a filled-in token anywhere; the
placeholders above are deliberate. (Guild ID: enable Developer Mode
in Discord settings, then right-click the server icon > Copy Server
ID.)

## 6. How linking works for a user

1. In Savepoint (Settings > Discord), the app inserts a row into
   `discord_link_codes` with a random 6-character code (A–Z, 0–9;
   avoid look-alikes like `0/O` and `1/I` when generating) and
   shows the code with a 15-minute countdown. Regenerating deletes
   the old code first.
2. The user runs `/savepoint link code:XXXXXX` in the target
   channel. They need Manage Channels there.
3. `discord-interactions` verifies the signature, consumes the
   code (single-use, expiry checked in the same delete), and
   upserts the `discord_links` row for that guild/channel. The
   reply is ephemeral — only the user sees it.
4. From then on, sharing an entry calls `discord-notify`, which
   posts the embed to every active linked channel (max 10).
5. `/savepoint unlink` in the channel deactivates all links
   pointing at it (a mod decision). A user can also toggle or
   delete only their own links in the app (owner-only RLS).

Why codes instead of mapping Discord user ids: login already goes
through Discord OAuth, but the app never learns the Discord user id
of the person running a command in a channel, and storing that
mapping would be one more identifier to protect. The code proves
both halves — "I own this Savepoint account" (generated while
signed in) and "I can manage this channel" (ran the command there)
— and then it is gone.

## 7. Notify behavior and limits

- Rate limit: one notify per user per 30 seconds, enforced in
  memory in the function. It is per isolate, so treat it as a spam
  brake, not a hard guarantee.
- Discord 429: one retry after `retry_after`, capped at 5s.
- Discord 403/404 (bot kicked, channel deleted, permissions
  revoked): the link is marked `active = false` so shares stop
  failing against it. Re-linking with a fresh code reactivates it.
- Embeds set `allowed_mentions: { parse: [] }`: review text can
  never ping @everyone, roles or users in someone else's server.
- Spoiler entries wrap the review in Discord spoiler tags.
- `audience: "offline"` is refused by the function even if the app
  asks — offline means nothing leaves the machine.

## 8. App-side contract (for whoever wires the UI)

Generate a code (authenticated insert; `owner` defaults to
`auth.uid()`, `expires_at` defaults to +15 minutes):

```http
POST /rest/v1/discord_link_codes   { "code": "K7QX2M" }
```

List / toggle / delete links: plain PostgREST on `discord_links`
(owner-only RLS). `guild_name`/`channel_name` are null until
something fills them — the interaction payload does not carry
names — so display the ids or a generic label for now.

Notify after a share:

```http
POST /functions/v1/discord-notify
Authorization: Bearer <user JWT>
{ "entry_id": "<entries.id>", "audience": "friends" }
```

or with explicit fields (`title`, `rating`, `review_excerpt`,
`cover_url`, `external_media_url`, `platform`) when the entry row
is not synced yet. Response: `{ notified, results[] }` with a
per-link outcome; `501` means the bot is not configured yet and
the UI should say that instead of showing success.

## 9. Security notes

- The bot token lives only in Supabase secrets. Never in the app,
  the repo, a screenshot or a support message. If it leaks:
  Developer Portal > Bot > **Reset Token**, then
  `supabase secrets set DISCORD_BOT_TOKEN=<new>` and redeploy is
  not needed (secrets are read at cold start; the next invocation
  picks it up, or redeploy to force it).
- Signature verification is not optional. An unverified
  interactions endpoint would let anyone forge link/unlink calls
  for any guild/channel. The function fails closed (500) if
  WebCrypto Ed25519 is unavailable in the runtime; the documented
  fallback is a pure-JS verifier (e.g. `tweetnacl` via esm.sh)
  behind the same `verifySignature` shape — never "skip the check".
- A live link code is a bearer credential for 15 minutes: whoever
  runs it in a channel they manage links that channel to the
  code owner's account. That is why codes are short-lived,
  single-use, shown only in the app, and answered ephemerally.
- The bot asks for the least permissions that work, no privileged
  intents, and it cannot read message history. It can only post
  where a user linked it and a channel manager allowed it.
- Deleting a Savepoint account cascades `discord_links` and
  `discord_link_codes` (owner FK). The bot stays in the server —
  removing it is the server admin's action — but it will never
  post for that account again.

## Troubleshooting

| Symptom | Likely cause |
| --- | --- |
| Endpoint URL won't save in the portal | Wrong `DISCORD_PUBLIC_KEY`, or function deployed without `--no-verify-jwt` |
| `/savepoint` doesn't appear | Bot invited without `applications.commands` scope, or global command still propagating (use guild registration to test) |
| Command hidden for a member | They lack Manage Channels (`default_member_permissions`) |
| "code invalid or expired" | Code older than 15 min, already used, or regenerated (old code deleted) |
| Share succeeds, no Discord post | Link deactivated after a 403/404, or notify returned 501/429 — check the response body and function logs |
| Posts work in one channel, 403 in another | Channel permission overrides for the bot role (View/Send/Embed) |
