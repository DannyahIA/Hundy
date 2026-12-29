// IGDB catalog search proxy. Signed-in app users search the game
// catalog without owning a Twitch developer key: the Twitch
// Client ID/Secret live only as server secrets here, the app
// sends its Supabase session JWT plus the search text, and this
// function forwards a fixed-shape Apicalypse query to IGDB.
//
// Deploy:  supabase functions deploy igdb-search
//          (keep JWT verification ON: the caller is the app)
// Secrets: TWITCH_CLIENT_ID, TWITCH_CLIENT_SECRET
//          (supabase secrets set TWITCH_CLIENT_ID=... etc.)
//          SUPABASE_URL / SUPABASE_ANON_KEY are injected.
//
// Request body:  { "query": "zelda" }
// Response:      the raw IGDB games array (same shape the app's
//                own-key Rust path returns), or
//                { "error": "...", "code": "..." } with status
//                400/401/429/501/502. 501 + code
//                "proxy_unconfigured" means the Twitch secrets
//                are not set yet; the app falls back to the
//                user's own keys when they exist.
//
// Abuse brakes: caller must be a real signed-in user, per-user
// rate limit, shared result cache (catalog data is public and
// queries repeat), and global spacing under IGDB's ~4 req/s per
// client. In-memory state is per isolate: a brake, not a
// guarantee, same as discord-notify. Nothing about the user or
// their diary is logged or forwarded; only the search text.

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY") ??
  Deno.env.get("SUPABASE_PUBLISHABLE_KEY") ?? "";
const TWITCH_CLIENT_ID = Deno.env.get("TWITCH_CLIENT_ID") ?? "";
const TWITCH_CLIENT_SECRET = Deno.env.get("TWITCH_CLIENT_SECRET") ?? "";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: CORS });
}

function fail(code: string, error: string, status: number): Response {
  return json({ error, code }, status);
}

/* Per-user brake: 60 searches/minute. Type-ahead is debounced
   client-side and repeat queries hit the cache below, so a real
   person never sees this. */
const RATE_LIMIT = 60;
const RATE_WINDOW_MS = 60_000;
const hitsByUser = new Map<string, number[]>();

function rateLimited(userId: string): boolean {
  const now = Date.now();
  const hits = (hitsByUser.get(userId) ?? [])
    .filter((at) => now - at < RATE_WINDOW_MS);
  if (hits.length >= RATE_LIMIT) {
    hitsByUser.set(userId, hits);
    return true;
  }
  hits.push(now);
  hitsByUser.set(userId, hits);
  return false;
}

/* Shared result cache: normalized query -> raw IGDB array.
   Catalog results are public data; 10 minutes is fresh enough
   for search and keeps repeat queries off the IGDB quota. */
const CACHE_TTL_MS = 10 * 60_000;
const CACHE_MAX = 200;
const resultCache = new Map<string, { at: number; data: unknown }>();

function cacheGet(key: string): unknown | null {
  const hit = resultCache.get(key);
  if (!hit || Date.now() - hit.at > CACHE_TTL_MS) return null;
  return hit.data;
}

function cacheSet(key: string, data: unknown): void {
  if (resultCache.size >= CACHE_MAX) {
    const oldest = resultCache.keys().next().value;
    if (oldest !== undefined) resultCache.delete(oldest);
  }
  resultCache.set(key, { at: Date.now(), data });
}

/* Twitch token, minted from the server secret and cached in
   memory until shortly before expiry (~60 days). Never leaves
   this function. */
let tokenCache: { token: string; expiresAt: number } | null = null;

async function twitchToken(forceRefresh: boolean): Promise<string | null> {
  if (
    !forceRefresh && tokenCache && tokenCache.expiresAt > Date.now()
  ) {
    return tokenCache.token;
  }
  const res = await fetch("https://id.twitch.tv/oauth2/token", {
    method: "POST",
    signal: AbortSignal.timeout(10_000),
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: TWITCH_CLIENT_ID,
      client_secret: TWITCH_CLIENT_SECRET,
      grant_type: "client_credentials",
    }),
  }).catch(() => null);
  if (!res || !res.ok) return null;
  const data = await res.json().catch(() => null) as
    | { access_token?: string; expires_in?: number }
    | null;
  if (!data?.access_token) return null;
  const ttlMs = Math.max(60, (data.expires_in ?? 3600) - 60) * 1000;
  tokenCache = { token: data.access_token, expiresAt: Date.now() + ttlMs };
  return tokenCache.token;
}

/* IGDB allows ~4 requests/second per client; space upstream
   calls at least 260ms apart across this isolate. */
let upstreamChain: Promise<unknown> = Promise.resolve();
let lastUpstreamAt = 0;

function spaced<T>(job: () => Promise<T>): Promise<T> {
  const run = upstreamChain.then(async () => {
    const wait = lastUpstreamAt + 260 - Date.now();
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    lastUpstreamAt = Date.now();
    return job();
  });
  upstreamChain = run.catch(() => {});
  return run;
}

async function queryIgdb(
  query: string,
): Promise<{ status: number; data: unknown }> {
  // Apicalypse string literal: strip control chars, escape
  // backslashes first, then quotes. Fields are fixed here,
  // never caller-supplied, so the proxy cannot be turned into
  // a general IGDB relay.
  const escaped = query
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .replace(/\\/g, "\\\\")
    .replace(/"/g, '\\"');
  const body =
    `search "${escaped}"; fields name,category,cover.image_id,` +
    `artworks.image_id,screenshots.image_id,first_release_date,` +
    `platforms.name,genres.name,external_games.category,` +
    `external_games.uid; limit 50;`;

  const attempt = async (forceRefresh: boolean) => {
    const token = await twitchToken(forceRefresh);
    if (!token) return { status: 502, data: null };
    const res = await fetch("https://api.igdb.com/v4/games", {
      method: "POST",
      signal: AbortSignal.timeout(10_000),
      headers: {
        "Client-ID": TWITCH_CLIENT_ID,
        "Authorization": `Bearer ${token}`,
        "Content-Type": "text/plain",
        "Accept": "application/json",
      },
      body,
    }).catch(() => null);
    if (!res) return { status: 502, data: null };
    const data = await res.json().catch(() => null);
    return { status: res.status, data };
  };

  const first = await spaced(() => attempt(false));
  if (first.status === 401) return spaced(() => attempt(true));
  return first;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  if (req.method !== "POST") return fail("http", "method not allowed", 405);
  if (!SUPABASE_URL || !ANON_KEY) {
    return fail("proxy_unconfigured", "catalog proxy is not configured", 501);
  }

  // Verify the caller: the JWT must belong to a real user. The
  // gateway already checked the signature (JWT verification is
  // on); getUser gives us the id we rate-limit by.
  const authHeader = req.headers.get("authorization") ?? "";
  if (!authHeader.toLowerCase().startsWith("bearer ")) {
    return fail("auth", "unauthorized", 401);
  }
  const userRes = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
    signal: AbortSignal.timeout(10_000),
    headers: { apikey: ANON_KEY, Authorization: authHeader },
  }).catch(() => null);
  if (!userRes || !userRes.ok) return fail("auth", "unauthorized", 401);
  const user = await userRes.json().catch(() => null) as
    | { id?: string }
    | null;
  if (!user?.id) return fail("auth", "unauthorized", 401);

  if (!TWITCH_CLIENT_ID || !TWITCH_CLIENT_SECRET) {
    return fail("proxy_unconfigured", "catalog proxy is not configured", 501);
  }

  const body = await req.json().catch(() => null) as
    | { query?: unknown }
    | null;
  const query = typeof body?.query === "string"
    ? body.query.trim().replace(/\s+/g, " ").slice(0, 100)
    : "";
  if (query.length < 2) return json([]);

  if (rateLimited(user.id)) {
    return fail("rate_limit", "too many catalog searches", 429);
  }

  const cacheKey = query.toLowerCase();
  const cached = cacheGet(cacheKey);
  if (cached !== null) return json(cached);

  const { status, data } = await queryIgdb(query);
  if (status === 429) {
    return fail("rate_limit", "catalog is busy", 429);
  }
  if (status !== 200 || !Array.isArray(data)) {
    return fail("http", "catalog search failed upstream", 502);
  }
  cacheSet(cacheKey, data);
  return json(data);
});
