// Discord interactions endpoint: /savepoint link + /savepoint unlink.
//
// This is how a Discord channel gets attached to a Savepoint
// account without ever mapping Discord user ids: the app generates
// a 6-character code (discord_link_codes, migration 012), the user
// runs `/savepoint link code:XXXXXX` in the target channel, and
// this function consumes the code and writes the discord_links row
// for that guild/channel. Presence in the channel + possession of
// the code is the proof; codes are single-use and expire in 15
// minutes, which also makes request replay harmless.
//
// Deploy:  supabase functions deploy discord-interactions --no-verify-jwt
//          (--no-verify-jwt is required: Discord sends no Supabase
//          JWT. The Ed25519 signature below is the authentication.)
// Secrets: DISCORD_PUBLIC_KEY (hex, from the Developer Portal).
//          SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY are injected.
// Then set the Interactions Endpoint URL in the Developer Portal
// to https://<project-ref>.supabase.co/functions/v1/discord-interactions
// and register the slash command (docs/DISCORD-BOT.md has both).
//
// No gateway, no privileged intents: HTTP interactions + REST only.

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const PUBLIC_KEY_HEX = Deno.env.get("DISCORD_PUBLIC_KEY") ?? "";

// Discord permission bits.
const PERM_ADMINISTRATOR = 0x8n;
const PERM_MANAGE_CHANNELS = 0x10n;

function hexToBytes(hex: string): Uint8Array | null {
  if (!/^[0-9a-fA-F]+$/.test(hex) || hex.length % 2 !== 0) return null;
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

// Ed25519 via WebCrypto. Deno (Supabase Edge Runtime) supports the
// raw "Ed25519" algorithm; if a future runtime drops it, importKey
// throws and we fail closed with a 500 — the fallback is a pure-JS
// verifier such as tweetnacl from esm.sh, documented in
// docs/DISCORD-BOT.md. Never skip verification to "make it work":
// an unverified endpoint lets anyone link/unlink any channel.
async function verifySignature(
  signatureHex: string,
  timestamp: string,
  body: string,
): Promise<boolean> {
  const publicKey = hexToBytes(PUBLIC_KEY_HEX);
  const signature = hexToBytes(signatureHex);
  if (!publicKey || publicKey.length !== 32) return false;
  if (!signature || signature.length !== 64) return false;
  const key = await crypto.subtle.importKey(
    "raw",
    publicKey,
    { name: "Ed25519" },
    false,
    ["verify"],
  );
  return crypto.subtle.verify(
    { name: "Ed25519" },
    key,
    signature,
    new TextEncoder().encode(timestamp + body),
  );
}

async function rest(path: string, init: RequestInit = {}): Promise<Response> {
  return fetch(`${SUPABASE_URL}${path}`, {
    ...init,
    signal: AbortSignal.timeout(10_000),
    headers: {
      apikey: SERVICE_KEY,
      Authorization: `Bearer ${SERVICE_KEY}`,
      "Content-Type": "application/json",
      ...(init.headers ?? {}),
    },
  });
}

// Ephemeral reply: only the person who ran the command sees it.
// Link codes and errors never land in the channel history.
function ephemeral(content: string): Response {
  return Response.json({ type: 4, data: { content, flags: 64 } });
}

type Interaction = {
  type?: number;
  guild_id?: string;
  channel_id?: string;
  member?: { permissions?: string };
  data?: {
    name?: string;
    options?: Array<{
      name?: string;
      type?: number;
      options?: Array<{ name?: string; value?: unknown }>;
    }>;
  };
};

function canManageChannels(interaction: Interaction): boolean {
  try {
    const perms = BigInt(interaction.member?.permissions ?? "0");
    return (perms & PERM_ADMINISTRATOR) !== 0n ||
      (perms & PERM_MANAGE_CHANNELS) !== 0n;
  } catch {
    return false;
  }
}

async function handleLink(
  interaction: Interaction,
  code: string,
): Promise<Response> {
  const { guild_id: guildId, channel_id: channelId } = interaction;
  if (!guildId || !channelId) {
    return ephemeral("Run this in the server channel you want to link, not in DMs.");
  }
  if (!/^[0-9]{17,20}$/.test(guildId) || !/^[0-9]{17,20}$/.test(channelId)) {
    return ephemeral("Discord sent an unexpected channel id; nothing was linked.");
  }
  if (!canManageChannels(interaction)) {
    return ephemeral(
      "You need the Manage Channels permission to link this channel. " +
        "Ask a server admin, or pick a channel you manage.",
    );
  }
  const normalized = code.trim().toUpperCase();
  if (!/^[A-Z0-9]{6}$/.test(normalized)) {
    return ephemeral("That code does not look right: it is 6 letters/digits from the Savepoint app.");
  }

  // Consume the code atomically: delete-and-return only matches a
  // live (unexpired) code, and a second use finds nothing.
  const nowIso = new Date().toISOString();
  const consumeRes = await rest(
    `/rest/v1/discord_link_codes?code=eq.${normalized}` +
      `&expires_at=gt.${encodeURIComponent(nowIso)}`,
    { method: "DELETE", headers: { Prefer: "return=representation" } },
  );
  if (!consumeRes.ok) {
    console.error(`link code consume failed: ${consumeRes.status}`);
    return ephemeral("Savepoint could not check that code right now. Try again in a minute.");
  }
  const consumed = (await consumeRes.json().catch(() => [])) as Array<
    { owner?: string }
  >;
  const owner = consumed[0]?.owner;
  if (!owner) {
    return ephemeral(
      "That code is invalid or expired. Generate a fresh one in Savepoint " +
        "(Settings > Discord) and run the command again within 15 minutes.",
    );
  }

  // Upsert: re-linking the same channel just reactivates the row.
  // Guild/channel names are not in the interaction payload, so they
  // stay null; the app shows ids until it can fill names in.
  const upsertRes = await rest(
    `/rest/v1/discord_links?on_conflict=owner,guild_id,channel_id`,
    {
      method: "POST",
      headers: { Prefer: "resolution=merge-duplicates,return=representation" },
      body: JSON.stringify({
        owner,
        guild_id: guildId,
        channel_id: channelId,
        active: true,
        updated_at: nowIso,
      }),
    },
  );
  if (!upsertRes.ok) {
    console.error(`discord link upsert failed: ${upsertRes.status}`);
    return ephemeral(
      "The code was accepted but saving the link failed. Generate a new code and try again.",
    );
  }
  return ephemeral(
    "Linked. When you share an entry in Savepoint, it will also post here. " +
      "Run /savepoint unlink in this channel to stop.",
  );
}

async function handleUnlink(interaction: Interaction): Promise<Response> {
  const { guild_id: guildId, channel_id: channelId } = interaction;
  if (!guildId || !channelId) {
    return ephemeral("Run this in the server channel you want to unlink, not in DMs.");
  }
  if (!/^[0-9]{17,20}$/.test(guildId) || !/^[0-9]{17,20}$/.test(channelId)) {
    return ephemeral("Discord sent an unexpected channel id; nothing was unlinked.");
  }
  if (!canManageChannels(interaction)) {
    return ephemeral("You need the Manage Channels permission to unlink this channel.");
  }
  // Deactivates every Savepoint link pointing at this channel: a
  // mod decision about the channel, not about one account. Users
  // can also remove only their own link in the app.
  const patchRes = await rest(
    `/rest/v1/discord_links?guild_id=eq.${guildId}` +
      `&channel_id=eq.${channelId}&active=eq.true`,
    {
      method: "PATCH",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify({
        active: false,
        updated_at: new Date().toISOString(),
      }),
    },
  );
  if (!patchRes.ok) {
    console.error(`discord unlink failed: ${patchRes.status}`);
    return ephemeral("Unlinking failed on the Savepoint side. Try again in a minute.");
  }
  const rows = (await patchRes.json().catch(() => [])) as unknown[];
  return ephemeral(
    rows.length
      ? `Unlinked ${rows.length} Savepoint link(s) from this channel.`
      : "This channel was not linked to Savepoint.",
  );
}

Deno.serve(async (req) => {
  if (req.method !== "POST") {
    return Response.json({ error: "method not allowed" }, { status: 405 });
  }
  if (!SUPABASE_URL || !SERVICE_KEY || !PUBLIC_KEY_HEX) {
    return Response.json({ error: "bot not configured" }, { status: 501 });
  }

  const signature = req.headers.get("x-signature-ed25519") ?? "";
  const timestamp = req.headers.get("x-signature-timestamp") ?? "";
  const rawBody = await req.text();
  if (!signature || !timestamp) {
    return Response.json({ error: "missing signature" }, { status: 401 });
  }
  /* Replay window: a captured signed payload must not stay valid
     forever (link codes are single-use, unlink is idempotent, but
     freshness is cheap). Discord timestamps are seconds. */
  const tsSeconds = Number(timestamp);
  if (!Number.isFinite(tsSeconds) ||
      Math.abs(Date.now() / 1000 - tsSeconds) > 300) {
    return Response.json({ error: "stale signature" }, { status: 401 });
  }
  let valid = false;
  try {
    valid = await verifySignature(signature, timestamp, rawBody);
  } catch (err) {
    // WebCrypto Ed25519 unavailable in this runtime: fail closed.
    console.error(`signature verification unavailable: ${String(err)}`);
    return Response.json({ error: "verification unavailable" }, { status: 500 });
  }
  if (!valid) {
    return Response.json({ error: "invalid signature" }, { status: 401 });
  }

  const interaction = JSON.parse(rawBody) as Interaction;

  // PING: Discord validates the endpoint with this on save.
  if (interaction.type === 1) return Response.json({ type: 1 });

  if (interaction.type !== 2 || interaction.data?.name !== "savepoint") {
    return ephemeral("Unknown command.");
  }

  const sub = interaction.data.options?.[0];
  if (sub?.name === "link") {
    const codeOption = sub.options?.find((o) => o.name === "code");
    return handleLink(interaction, String(codeOption?.value ?? ""));
  }
  if (sub?.name === "unlink") return handleUnlink(interaction);
  return ephemeral("Usage: /savepoint link code:XXXXXX, or /savepoint unlink.");
});
