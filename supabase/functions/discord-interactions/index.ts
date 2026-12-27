// Discord interactions endpoint: /savepoint link + /savepoint unlink.
//
// This is how a Discord channel gets attached to a Savepoint
// account without ever mapping Discord user ids: the app generates
// a 6-character code (discord_link_codes, migration 012), the user
// runs `/savepoint link code:XXXXXX` in the target channel. The
// bot first replies (ephemerally) naming the Savepoint account
// the code belongs to and asks for confirmation with buttons —
// a code pasted into the wrong channel, or someone else's code,
// must not silently attach this channel to that account. Only
// the Confirm button consumes the code and writes the
// discord_links row for that guild/channel. Presence in the
// channel + possession of the code is the proof; codes are
// single-use and expire in 15 minutes, which also makes request
// replay harmless. The code rides in the Confirm button's
// custom_id, which only the person who ran the command can see
// or click (the prompt is ephemeral).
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
function ephemeral(content: string, components: unknown[] = []): Response {
  return Response.json({
    type: 4,
    data: { content, flags: 64, components },
  });
}

// Component reply that edits the ephemeral prompt in place and
// drops its buttons, so a used Confirm/Cancel cannot be clicked
// twice.
function updatePrompt(content: string): Response {
  return Response.json({ type: 7, data: { content, components: [] } });
}

// Usernames/display names are user input rendered as Discord
// markdown in the replies below; escape them so they show
// literally instead of formatting (or linking) the bot's text.
function escapeMarkdown(text: string): string {
  return text.replace(/([\\`*_~|<>\[\]#])/g, "\\$1");
}

// "display name (@username)", or just "@username". Null when the
// profile cannot be read; callers fall back to generic wording
// rather than failing the link over a name lookup.
async function accountLabel(owner: string): Promise<string | null> {
  const res = await rest(
    `/rest/v1/profiles?select=username,display_name&id=eq.${owner}&limit=1`,
  ).catch(() => null);
  if (!res?.ok) return null;
  const rows = (await res.json().catch(() => [])) as Array<
    Record<string, unknown>
  >;
  const username = typeof rows[0]?.username === "string"
    ? rows[0].username.trim().slice(0, 32)
    : "";
  if (!username) return null;
  const display = typeof rows[0]?.display_name === "string"
    ? rows[0].display_name.trim().slice(0, 64)
    : "";
  const handle = `@${escapeMarkdown(username)}`;
  return display && display !== username
    ? `${escapeMarkdown(display)} (${handle})`
    : handle;
}

type Interaction = {
  type?: number;
  guild_id?: string;
  channel_id?: string;
  member?: { permissions?: string };
  data?: {
    name?: string;
    custom_id?: string;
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

// Shared gate for link/unlink and for the Confirm button: the
// command (or click) must happen in a real guild channel by
// someone who manages it. Returns an error reply, or null.
function channelGate(
  interaction: Interaction,
  verb: string,
): Response | null {
  const { guild_id: guildId, channel_id: channelId } = interaction;
  if (!guildId || !channelId) {
    return ephemeral(
      `Run this in the server channel you want to ${verb}, not in DMs.`,
    );
  }
  if (!/^[0-9]{17,20}$/.test(guildId) || !/^[0-9]{17,20}$/.test(channelId)) {
    return ephemeral(
      `Discord sent an unexpected channel id; nothing was ${verb}ed.`,
    );
  }
  if (!canManageChannels(interaction)) {
    return ephemeral(
      `You need the Manage Channels permission to ${verb} this channel. ` +
        "Ask a server admin, or pick a channel you manage.",
    );
  }
  return null;
}

const INVALID_CODE =
  "That code is invalid or expired. Generate a fresh one in Savepoint " +
  "(Settings > Discord) and run the command again within 15 minutes.";

// Step 1: look the code up WITHOUT consuming it, name the account
// it belongs to, and ask. Nothing is linked until Confirm.
async function handleLink(
  interaction: Interaction,
  code: string,
): Promise<Response> {
  const gate = channelGate(interaction, "link");
  if (gate) return gate;
  const normalized = code.trim().toUpperCase();
  if (!/^[A-Z0-9]{6}$/.test(normalized)) {
    return ephemeral("That code does not look right: it is 6 letters/digits from the Savepoint app.");
  }

  const nowIso = new Date().toISOString();
  const lookupRes = await rest(
    `/rest/v1/discord_link_codes?select=owner&code=eq.${normalized}` +
      `&expires_at=gt.${encodeURIComponent(nowIso)}&limit=1`,
  );
  if (!lookupRes.ok) {
    console.error(`link code lookup failed: ${lookupRes.status}`);
    return ephemeral("Savepoint could not check that code right now. Try again in a minute.");
  }
  const found = (await lookupRes.json().catch(() => [])) as Array<
    { owner?: string }
  >;
  const owner = found[0]?.owner;
  if (!owner) return ephemeral(INVALID_CODE);

  const label = await accountLabel(owner);
  const who = label ? `the Savepoint account **${label}**` : "a Savepoint account";
  return ephemeral(
    `Link this channel to ${who}? When that account shares an entry ` +
      "in Savepoint, it will also post here. " +
      "Confirm within 15 minutes, before the code expires.",
    [{
      type: 1, // action row
      components: [
        {
          type: 2, // button
          style: 3, // success
          label: "Confirm link",
          custom_id: `savepoint:link-confirm:${normalized}`,
        },
        {
          type: 2,
          style: 2, // secondary
          label: "Cancel",
          custom_id: "savepoint:link-cancel",
        },
      ],
    }],
  );
}

// Step 2: the Confirm button. Re-checks the channel gate (the
// clicker, not just the original command, must manage the
// channel), then consumes the code atomically: delete-and-return
// only matches a live (unexpired) code, and a second use — a
// double click, a replay, the same code confirmed elsewhere —
// finds nothing.
async function handleLinkConfirm(
  interaction: Interaction,
  code: string,
): Promise<Response> {
  const gate = channelGate(interaction, "link");
  if (gate) return gate;
  const { guild_id: guildId, channel_id: channelId } = interaction;
  const normalized = code.trim().toUpperCase();
  if (!/^[A-Z0-9]{6}$/.test(normalized)) return updatePrompt(INVALID_CODE);

  const nowIso = new Date().toISOString();
  const consumeRes = await rest(
    `/rest/v1/discord_link_codes?code=eq.${normalized}` +
      `&expires_at=gt.${encodeURIComponent(nowIso)}`,
    { method: "DELETE", headers: { Prefer: "return=representation" } },
  );
  if (!consumeRes.ok) {
    console.error(`link code consume failed: ${consumeRes.status}`);
    return updatePrompt(
      "Savepoint could not check that code right now. Generate a new code and try again.",
    );
  }
  const consumed = (await consumeRes.json().catch(() => [])) as Array<
    { owner?: string }
  >;
  const owner = consumed[0]?.owner;
  if (!owner) return updatePrompt(INVALID_CODE);

  // Upsert: re-linking the same channel just reactivates the row
  // (the owner may have toggled it off in the app). Guild/channel
  // names are not in the interaction payload, so they stay null;
  // the app shows ids until it can fill names in.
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
    return updatePrompt(
      "The code was accepted but saving the link failed. Generate a new code and try again.",
    );
  }
  const label = await accountLabel(owner);
  return updatePrompt(
    (label
      ? `Linked this channel to **${label}**. `
      : "Linked. ") +
      "When that account shares an entry in Savepoint, it will also " +
      "post here. Run /savepoint unlink in this channel to stop.",
  );
}

async function handleUnlink(interaction: Interaction): Promise<Response> {
  const gate = channelGate(interaction, "unlink");
  if (gate) return gate;
  const { guild_id: guildId, channel_id: channelId } = interaction;
  // Deletes every Savepoint link pointing at this channel, active
  // or not: a mod decision about the channel, not about one
  // account. Deleting (not active=false) is the point — an
  // inactive row could be switched back on from the app, quietly
  // undoing the mod. Re-linking needs a fresh code and a fresh
  // confirmation in the channel. Users can still toggle only
  // their own link in the app.
  const deleteRes = await rest(
    `/rest/v1/discord_links?guild_id=eq.${guildId}` +
      `&channel_id=eq.${channelId}`,
    {
      method: "DELETE",
      headers: { Prefer: "return=representation" },
    },
  );
  if (!deleteRes.ok) {
    console.error(`discord unlink failed: ${deleteRes.status}`);
    return ephemeral("Unlinking failed on the Savepoint side. Try again in a minute.");
  }
  const rows = (await deleteRes.json().catch(() => [])) as unknown[];
  return ephemeral(
    rows.length
      ? `Unlinked ${rows.length} Savepoint link(s) from this channel and removed them. ` +
        "Linking again needs a new code from the app."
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

  // Button clicks from the link confirmation prompt.
  if (interaction.type === 3) {
    const customId = interaction.data?.custom_id ?? "";
    if (customId === "savepoint:link-cancel") {
      return updatePrompt(
        "Cancelled; nothing was linked. The code stays valid until " +
          "it expires, so you can run the command again.",
      );
    }
    const confirm = customId.match(/^savepoint:link-confirm:([A-Z0-9]{6})$/);
    if (confirm) return handleLinkConfirm(interaction, confirm[1]);
    return ephemeral("Unknown action.");
  }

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
