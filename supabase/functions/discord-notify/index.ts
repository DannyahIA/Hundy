// Post a shared entry as an embed into every Discord channel the
// caller linked (discord_links, migration 012). Called by the app
// after a share, with the user's JWT; the bot token never leaves
// the server.
//
// Deploy:  supabase functions deploy discord-notify
//          (keep JWT verification ON: the caller is the app)
// Secrets: DISCORD_BOT_TOKEN (see docs/DISCORD-BOT.md).
//          SUPABASE_URL / SUPABASE_ANON_KEY /
//          SUPABASE_SERVICE_ROLE_KEY are injected by Supabase.
//
// Request body, either form:
//   { "entry_id": "<entries.id>" }                -- read the row
//   { "title": "...", "rating": 9.5,              -- or send fields
//     "review_excerpt": "...", "cover_url": "https://...",
//     "external_media_url": "https://...",
//     "platform": "PC", "audience": "friends" }
// Fields sent in the body win over the stored row, so the app can
// notify for an entry it has not synced yet. audience "offline"
// is refused: offline means offline, even if the app asks.
//
// Response: { notified, results: [{ link_id, guild_id, channel_id,
// ok, status, deactivated? }] }. No active links is a 200 with
// notified 0, not an error. Missing bot token is an honest 501.

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY") ??
  Deno.env.get("SUPABASE_PUBLISHABLE_KEY") ?? "";
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const BOT_TOKEN = Deno.env.get("DISCORD_BOT_TOKEN") ?? "";

const DISCORD_API = "https://discord.com/api/v10";
const EMBED_COLOR = 0xb84bf0; // Savepoint ultraviolet
const MAX_LINKS = 10; // fan-out cap per notify
const RATE_LIMIT_MS = 30_000;

// One notify per user per 30s. In-memory, so it is per isolate:
// Supabase may run several isolates and restarts forget it. That
// makes this a spam brake, not a guarantee — good enough while the
// only caller is the app after a manual share. If abuse ever shows
// up, move the timestamp into a table and check it there.
const lastNotifyByUser = new Map<string, number>();

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: CORS });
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

type Link = { id: string; guild_id: string; channel_id: string };
type Result = {
  link_id: string;
  guild_id: string;
  channel_id: string;
  ok: boolean;
  status: number;
  deactivated?: boolean;
};

function cleanText(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

/* User text (game title, review, platform) is rendered by Discord
   as markdown in the embed. Escape every markdown-significant
   character so it shows literally: no masked [text](url) links
   (escaping the brackets is enough), no ||spoiler|| of the user's
   own making, no bold/italic/code/quote/strikethrough, no
   headings, no <t:...> timestamps or channel mentions. The
   backslash itself goes first in the class so existing escapes
   cannot smuggle formatting past this. Mentions are separately
   neutralized by allowed_mentions below. Apply AFTER cleanText
   caps and re-cap where Discord has a hard limit (title 256):
   escaping can double the length. */
function escapeMarkdown(text: string): string {
  return text.replace(/([\\`*_~|<>\[\]#])/g, "\\$1");
}

/* Host-allowlisted https only: the embed thumbnail/link is
   rendered in someone else's server, so an arbitrary https host
   in a body field is a phishing/tracker vector. Cover hosts =
   Steam/IGDB art CDNs; media hosts = the providers src/media.js
   allows. */
const COVER_HOSTS = [
  "cdn.cloudflare.steamstatic.com",
  "shared.akamai.steamstatic.com",
  "images.igdb.com",
];
const MEDIA_HOSTS = [
  "www.youtube.com", "m.youtube.com", "youtu.be",
  "streamable.com", "vimeo.com", "player.vimeo.com",
];
function cleanHttpsUrl(value: unknown, hosts: string[]): string | null {
  if (typeof value !== "string" || value.length > 500) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && hosts.includes(url.hostname)
      ? url.toString()
      : null;
  } catch {
    return null;
  }
}

async function postToChannel(
  channelId: string,
  payload: unknown,
): Promise<Response> {
  return fetch(`${DISCORD_API}/channels/${channelId}/messages`, {
    method: "POST",
    signal: AbortSignal.timeout(10_000),
    headers: {
      // The token goes in this header and nowhere else: never log
      // headers, never echo them in errors or results.
      Authorization: `Bot ${BOT_TOKEN}`,
      "Content-Type": "application/json",
      "User-Agent": "DiscordBot (savepoint, 0.1)",
    },
    body: JSON.stringify(payload),
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  if (req.method !== "POST") return json({ error: "method not allowed" }, 405);
  if (!SUPABASE_URL || !ANON_KEY || !SERVICE_KEY) {
    return json({ error: "notify worker is not configured" }, 500);
  }

  // Verify the caller: the JWT must belong to a real user. The
  // gateway already checked the signature (JWT verification is on);
  // getUser gives us the id we scope everything to.
  const authHeader = req.headers.get("authorization") ?? "";
  if (!authHeader.toLowerCase().startsWith("bearer ")) {
    return json({ error: "unauthorized" }, 401);
  }
  const userRes = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
    signal: AbortSignal.timeout(10_000),
    headers: { apikey: ANON_KEY, Authorization: authHeader },
  }).catch(() => null);
  if (!userRes || !userRes.ok) return json({ error: "unauthorized" }, 401);
  const user = (await userRes.json().catch(() => null)) as { id?: string } | null;
  if (!user?.id) return json({ error: "unauthorized" }, 401);
  const owner = user.id;

  if (!BOT_TOKEN) return json({ error: "bot not configured" }, 501);

  const body = (await req.json().catch(() => null)) as
    | Record<string, unknown>
    | null;
  if (!body) return json({ error: "invalid json body" }, 400);

  const audienceRaw = cleanText(body.audience, 20);
  const audience = ["friends", "public", "offline"].includes(audienceRaw)
    ? audienceRaw
    : "";
  if (audience === "offline") {
    return json({ notified: 0, results: [], skipped: "offline" });
  }

  const now = Date.now();
  const last = lastNotifyByUser.get(owner) ?? 0;
  if (now - last < RATE_LIMIT_MS) {
    return json(
      {
        error: "rate limited",
        retry_after_seconds: Math.ceil((RATE_LIMIT_MS - (now - last)) / 1000),
      },
      429,
    );
  }
  lastNotifyByUser.set(owner, now);

  // Resolve the entry fields: stored row first, body overrides.
  let title = "";
  let rating: number | null = null;
  let excerpt = "";
  let spoiler = false;
  let platform = "";
  let externalMediaUrl: string | null = null;
  let coverUrl: string | null = null;

  const entryId = cleanText(body.entry_id, 64);
  if (entryId) {
    const entryRes = await rest(
      `/rest/v1/entries?select=game_name,rating,review,spoiler,platform,` +
        `external_media_url,deleted_at` +
        `&owner=eq.${owner}&id=eq.${encodeURIComponent(entryId)}&limit=1`,
    );
    if (!entryRes.ok) {
      return json({ error: `entry lookup failed: ${entryRes.status}` }, 502);
    }
    const rows = (await entryRes.json().catch(() => [])) as Array<
      Record<string, unknown>
    >;
    const entry = rows[0];
    if (!entry || entry.deleted_at) {
      return json({ error: "entry not found" }, 404);
    }
    title = cleanText(entry.game_name, 200);
    rating = typeof entry.rating === "number" ? entry.rating : null;
    excerpt = cleanText(entry.review, 500);
    spoiler = entry.spoiler === true;
    platform = cleanText(entry.platform, 60);
    externalMediaUrl = cleanHttpsUrl(entry.external_media_url, MEDIA_HOSTS);

    // entries has no cover; the synced diary row does.
    const diaryRes = await rest(
      `/rest/v1/diary_entries?select=cover_url` +
        `&owner=eq.${owner}&id=eq.${encodeURIComponent(entryId)}&limit=1`,
    );
    if (diaryRes.ok) {
      const diary = (await diaryRes.json().catch(() => [])) as Array<
        Record<string, unknown>
      >;
      coverUrl = cleanHttpsUrl(diary[0]?.cover_url, COVER_HOSTS);
    }
  }

  /* Body fields only fill gaps when no stored entry was named.
     With an entry_id, the row is the truth — a crafted body must
     not turn the bot into a free-form embed poster. */
  if (!entryId) {
    title = cleanText(body.title, 200) || title;
    if (typeof body.rating === "number" && body.rating >= 0 && body.rating <= 11) {
      rating = body.rating;
    }
    excerpt = cleanText(body.review_excerpt, 500) || excerpt;
    platform = cleanText(body.platform, 60) || platform;
    externalMediaUrl =
      cleanHttpsUrl(body.external_media_url, MEDIA_HOSTS) ?? externalMediaUrl;
    coverUrl = cleanHttpsUrl(body.cover_url, COVER_HOSTS) ?? coverUrl;
  } else {
    coverUrl = cleanHttpsUrl(body.cover_url, COVER_HOSTS) ?? coverUrl;
  }
  if (!title) return json({ error: "title or entry_id is required" }, 400);

  // Author line from the profile; a failure here only costs the name.
  let authorName = "";
  const profileRes = await rest(
    `/rest/v1/profiles?select=username,display_name&id=eq.${owner}&limit=1`,
  );
  if (profileRes.ok) {
    const profiles = (await profileRes.json().catch(() => [])) as Array<
      Record<string, unknown>
    >;
    authorName = cleanText(profiles[0]?.display_name, 64) ||
      cleanText(profiles[0]?.username, 64);
  }

  const linksRes = await rest(
    `/rest/v1/discord_links?select=id,guild_id,channel_id` +
      `&owner=eq.${owner}&active=eq.true&order=created_at.asc&limit=${MAX_LINKS}`,
  );
  if (!linksRes.ok) {
    return json({ error: `link lookup failed: ${linksRes.status}` }, 502);
  }
  const links = (await linksRes.json().catch(() => [])) as Link[];
  if (!links.length) {
    return json({ notified: 0, results: [], reason: "no active discord links" });
  }

  const fields: Array<{ name: string; value: string; inline: boolean }> = [];
  if (rating !== null) {
    fields.push({
      name: "Rating",
      value: rating === 11 ? "11/10" : `${rating}/10`,
      inline: true,
    });
  }
  if (platform) {
    fields.push({ name: "Platform", value: escapeMarkdown(platform), inline: true });
  }
  if (externalMediaUrl) {
    fields.push({ name: "Watch", value: externalMediaUrl, inline: false });
  }

  const embed: Record<string, unknown> = {
    // Escaped, then re-capped at Discord's 256-char title limit.
    title: escapeMarkdown(title).slice(0, 256),
    color: EMBED_COLOR,
    timestamp: new Date().toISOString(),
    footer: { text: audience ? `Savepoint · ${audience}` : "Savepoint" },
  };
  // Author/footer names are plain text in Discord (no markdown),
  // so they are not escaped — backslashes would show literally.
  if (authorName) embed.author = { name: authorName };
  if (excerpt) {
    // Escape first, then wrap: the user's own || renders literally
    // inside the spoiler the app actually asked for.
    const safe = escapeMarkdown(excerpt);
    embed.description = spoiler ? `||${safe}||` : safe;
  }
  if (fields.length) embed.fields = fields;
  if (coverUrl) embed.thumbnail = { url: coverUrl };
  if (externalMediaUrl) embed.url = externalMediaUrl;

  const payload = {
    embeds: [embed],
    // Review text is user input: it must never ping @everyone,
    // roles or users in someone else's server.
    allowed_mentions: { parse: [] },
  };

  const results: Result[] = [];
  for (const link of links) {
    // DB check already guarantees this; re-check before putting the
    // id in a URL so a bad row can never bend the request path.
    if (!/^[0-9]{17,20}$/.test(link.channel_id)) {
      results.push({ ...linkFields(link), ok: false, status: 0 });
      continue;
    }

    let res = await postToChannel(link.channel_id, payload).catch(() => null);

    // One retry on 429, honoring Discord's retry_after (capped).
    if (res && res.status === 429) {
      const wait = (await res.json().catch(() => null)) as
        | { retry_after?: number }
        | null;
      const seconds = Math.min(Math.max(wait?.retry_after ?? 1, 0), 5);
      await new Promise((resolve) => setTimeout(resolve, seconds * 1000));
      res = await postToChannel(link.channel_id, payload).catch(() => null);
    }

    const status = res?.status ?? 0;
    const result: Result = { ...linkFields(link), ok: status >= 200 && status < 300, status };

    // 403/404 means the bot was kicked, lost channel access or the
    // channel is gone. Deactivate instead of failing every share
    // forever; the user re-links with a fresh code if they want it
    // back. Transient errors (5xx, network) keep the link active.
    if (status === 403 || status === 404) {
      const patch = await rest(`/rest/v1/discord_links?id=eq.${link.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          active: false,
          updated_at: new Date().toISOString(),
        }),
      }).catch(() => null);
      result.deactivated = Boolean(patch?.ok);
    }
    if (!result.ok) {
      console.error(`discord post failed for link ${link.id}: ${status}`);
    }
    results.push(result);
  }

  return json({
    notified: results.filter((r) => r.ok).length,
    results,
  });
});

function linkFields(link: Link): Omit<Result, "ok" | "status"> {
  return { link_id: link.id, guild_id: link.guild_id, channel_id: link.channel_id };
}
