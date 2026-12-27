// Purge soft-deleted shared entries after the 7-day restore window,
// and hard-delete expired sync tombstones (diary_entries/shelf_items,
// migration 014) after 90 days.
//
// Why an Edge Function and not SQL/pg_cron alone: storage files must
// be removed through the Storage API. Deleting storage.objects rows
// in SQL leaves the actual files behind (orphaned, still billed).
// So the scheduled job is: pg_cron -> this function -> Storage API
// remove -> delete the entries rows. The app also purges the signed-
// in user's own expired trash opportunistically, so this worker is
// the guarantee for users who never open the app again.
//
// Deploy:  supabase functions deploy purge-deleted-entries
// Secrets: PURGE_CRON_SECRET (any long random string; the cron job
//          sends it as x-cron-secret). SUPABASE_URL and
//          SUPABASE_SERVICE_ROLE_KEY are injected by Supabase.
// Schedule: see supabase/README.md (pg_cron + pg_net template).
//
// Sync tombstones need no storage step — their content columns are
// already stripped by the 014 trigger the moment deleted_at is
// set — so they are one RPC (purge_expired_sync_tombstones,
// service-role only, bounded batches) on the same schedule. The
// 90-day retention lives in that function; a device offline
// longer than that re-pushes its local live row and the entry
// resurrects, which is the accepted tradeoff for not keeping
// tombstones forever. If 014 has not run yet, the RPC is missing:
// the entries purge still succeeds and the response carries
// tombstone_error instead of failing the whole run.

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const CRON_SECRET = Deno.env.get("PURGE_CRON_SECRET") ?? "";
const RETENTION_MS = 7 * 24 * 60 * 60 * 1000;

type ExpiredEntry = {
  owner: string;
  id: string;
  clip_path: string | null;
  screenshot_path: string | null;
};

async function api(path: string, init: RequestInit = {}): Promise<Response> {
  return fetch(`${SUPABASE_URL}${path}`, {
    ...init,
    headers: {
      apikey: SERVICE_KEY,
      Authorization: `Bearer ${SERVICE_KEY}`,
      "Content-Type": "application/json",
      ...(init.headers ?? {}),
    },
  });
}

async function removeObjects(bucket: string, prefixes: string[]): Promise<boolean> {
  if (!prefixes.length) return true;
  const res = await api(`/storage/v1/object/${bucket}`, {
    method: "DELETE",
    body: JSON.stringify({ prefixes }),
  });
  if (!res.ok) {
    console.error(`storage remove failed for ${bucket}: ${res.status} ${await res.text()}`);
    return false;
  }
  return true;
}

function secretMatches(given: string): boolean {
  const a = new TextEncoder().encode(given);
  const b = new TextEncoder().encode(CRON_SECRET);
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a[i] ^ b[i];
  return diff === 0;
}

Deno.serve(async (req) => {
  if (req.method !== "POST") {
    return Response.json({ error: "method not allowed" }, { status: 405 });
  }
  if (!SUPABASE_URL || !SERVICE_KEY || !CRON_SECRET) {
    return Response.json({ error: "purge worker is not configured" }, { status: 500 });
  }
  if (!secretMatches(req.headers.get("x-cron-secret") ?? "")) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }

  const cutoff = new Date(Date.now() - RETENTION_MS).toISOString();
  const listRes = await api(
    `/rest/v1/entries?select=owner,id,clip_path,screenshot_path` +
      `&deleted_at=lt.${encodeURIComponent(cutoff)}&order=deleted_at.asc&limit=500`,
  );
  if (!listRes.ok) {
    return Response.json(
      { error: `listing expired entries failed: ${listRes.status}` },
      { status: 502 },
    );
  }
  const expired = (await listRes.json()) as ExpiredEntry[];

  // Files first, rows second: a row deleted before its files would
  // orphan them with no record of the paths. Only rows whose media
  // removal succeeded (or that have no media) are deleted; the rest
  // stay for the next run, which is idempotent.
  const clipsOk = await removeObjects(
    "clips",
    expired.map((e) => e.clip_path).filter((p): p is string => Boolean(p)),
  );
  const shotsOk = await removeObjects(
    "screenshots",
    expired.map((e) => e.screenshot_path).filter((p): p is string => Boolean(p)),
  );

  let purged = 0;
  const failed: string[] = [];
  for (const entry of expired) {
    if ((entry.clip_path && !clipsOk) || (entry.screenshot_path && !shotsOk)) {
      failed.push(`${entry.owner}/${entry.id}`);
      continue;
    }
    // The deleted_at condition guards the restore race: an entry
    // restored (or re-shared) after listing no longer matches.
    const delRes = await api(
      `/rest/v1/entries?owner=eq.${entry.owner}` +
        `&id=eq.${encodeURIComponent(entry.id)}` +
        `&deleted_at=lt.${encodeURIComponent(cutoff)}`,
      { method: "DELETE", headers: { Prefer: "return=representation" } },
    );
    if (!delRes.ok) {
      failed.push(`${entry.owner}/${entry.id}`);
      continue;
    }
    const deleted = (await delRes.json().catch(() => [])) as unknown[];
    if (Array.isArray(deleted) && deleted.length) purged += 1;
  }

  // Sync tombstones last and independently: a failure here (most
  // likely migration 014 not run yet) must not mask or undo the
  // entries purge above, and the next scheduled run retries.
  let diaryTombstones = 0;
  let shelfTombstones = 0;
  let tombstoneError: string | null = null;
  const tombRes = await api("/rest/v1/rpc/purge_expired_sync_tombstones", {
    method: "POST",
    body: JSON.stringify({}),
  }).catch(() => null);
  if (!tombRes?.ok) {
    tombstoneError =
      `sync tombstone purge failed: ${tombRes?.status ?? "network"}` +
      " (migration 014 run?)";
    console.error(tombstoneError);
  } else {
    const rows = (await tombRes.json().catch(() => [])) as Array<
      { diary_deleted?: number; shelf_deleted?: number }
    >;
    diaryTombstones = rows[0]?.diary_deleted ?? 0;
    shelfTombstones = rows[0]?.shelf_deleted ?? 0;
  }

  return Response.json({
    expired: expired.length,
    purged,
    failed,
    diary_tombstones_purged: diaryTombstones,
    shelf_tombstones_purged: shelfTombstones,
    ...(tombstoneError ? { tombstone_error: tombstoneError } : {}),
  });
});
