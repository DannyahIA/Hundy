/* Account sync (Dan, 2026-12-27): diary metadata + shelf follow
   the signed-in account across devices. Before this, only shared
   posts, profile and Top 4 reached Supabase — everything added on
   the notebook was invisible on the desktop.

   Model: local-first, last-write-wins on updated_at, tombstones
   for deletes, private tables (supabase/011_sync.sql, owner-only
   RLS). Syncing never publishes: sharing is a separate explicit
   action in community.js. Clip/screenshot files and their local
   paths never leave the device; a synced entry simply has no
   clip on the other PC. Settings stay per-device on purpose
   (clips folder, capture, hotkey are machine facts).

   Runs on boot, on window focus and every 5 minutes while signed
   in. Every failure is calm: offline or signed out is a no-op, a
   missing migration names the file once per session. */
(() => {
  const cfg = window.SUPABASE || {}, api = window.__TAURI__;
  if (!api) return;
  const configured = () => Boolean(cfg.url && cfg.key);
  const load = () => {
    try {
      const s = JSON.parse(localStorage.getItem('savepoint.session'));
      return s && typeof s.access === 'string' && typeof s.refresh === 'string' ? s : null;
    } catch { return null; }
  };

  /* Same session contract as community.js (kept separate so sync
     works even if the community UI fails to boot). */
  async function session(retried) {
    const s = load();
    if (!configured() || !s) return null;
    if (window.SPTerms && !(await window.SPTerms.ask())) return null;
    let claims;
    try {
      claims = JSON.parse(atob(s.access.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    } catch { return null; }
    if (claims.exp * 1000 > Date.now() + 60000) return { ...s, id: claims.sub };
    if (retried) return null;
    const res = await fetch(cfg.url + '/auth/v1/token?grant_type=refresh_token', {
      method: 'POST', headers: { apikey: cfg.key, 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh_token: s.refresh }),
      signal: AbortSignal.timeout(8000),
    }).catch(() => null);
    if (!res?.ok) return null;
    const d = await res.json().catch(() => null);
    if (!d?.access_token) return null;
    localStorage.setItem('savepoint.session', JSON.stringify(
      { ...s, access: d.access_token, refresh: d.refresh_token || s.refresh }));
    return session(true);
  }

  async function call(s, path, { method = 'GET', body, headers = {} } = {}) {
    const res = await fetch(cfg.url + path, {
      method, signal: AbortSignal.timeout(15000),
      headers: { apikey: cfg.key, Authorization: 'Bearer ' + s.access,
        'Content-Type': 'application/json', ...headers },
      body: body && JSON.stringify(body),
    }).catch((e) => { throw new Error('Network unreachable (' + (e?.name || 'fetch') + ')'); });
    const text = await res.text();
    if (!res.ok) {
      let detail = {};
      try { detail = JSON.parse(text) || {}; } catch { /* status only */ }
      const err = new Error('Server refused (' + res.status + ')');
      err.status = res.status;
      err.code = detail.code || '';
      err.serverMessage = detail.message || '';
      throw err;
    }
    if (!text) return null;
    try { return JSON.parse(text); } catch { return null; }
  }
  const rows = (v) => (Array.isArray(v) ? v : []);
  const igdbId = (v) => {
    const id = Number(v);
    return Number.isInteger(id) && id > 0 ? id : null;
  };
  const bucket = (n) => (n === 0 ? '0' : n < 10 ? '1-9' : '10+');
  const stamp = (row, fallback) =>
    String(row.updated_at || row[fallback] || '');

  /* Local row -> private sync row. No clip_path, no
     screenshot_path, no status: media is a local file. */
  const diaryOut = (owner, e) => ({
    owner, id: e.id, appid: e.appid ?? null,
    game_name: String(e.game_name || '').slice(0, 200),
    cover_url: e.cover_url ? String(e.cover_url).slice(0, 1024) : null,
    rating: e.rating, review: String(e.review || '').slice(0, 4000),
    finished_at: String(e.finished_at || '').slice(0, 40),
    replay: Boolean(e.replay), favorite: Boolean(e.favorite),
    hours_played: e.hours_played ?? null,
    lists: Array.isArray(e.lists) ? e.lists : [],
    platform: e.platform ? String(e.platform).slice(0, 60) : null,
    igdb_id: igdbId(e.igdb_id),
    external_media_url: e.external_media_url || null,
    updated_at: stamp(e, 'finished_at') || new Date().toISOString(),
    deleted_at: e.deleted_at || null,
  });
  const diaryIn = (r) => ({
    id: r.id, game_name: r.game_name, appid: r.appid ?? null,
    cover_url: r.cover_url || null, rating: Number(r.rating),
    review: r.review || '', clip_path: null, screenshot_path: null,
    finished_at: r.finished_at, status: 'ready', status_message: null,
    replay: Boolean(r.replay), favorite: Boolean(r.favorite),
    hours_played: r.hours_played ?? null,
    lists: Array.isArray(r.lists) ? r.lists : [],
    platform: r.platform || null,
    igdb_id: igdbId(r.igdb_id),
    external_media_url: r.external_media_url || null,
    updated_at: r.updated_at || '', deleted_at: r.deleted_at || null,
  });
  const shelfOut = (owner, e) => ({
    owner, id: e.id, appid: e.appid ?? null,
    game_name: String(e.game_name || '').slice(0, 200),
    cover_url: e.cover_url ? String(e.cover_url).slice(0, 1024) : null,
    shelf_status: ['playing', 'abandoned'].includes(e.shelf_status)
      ? e.shelf_status : 'want',
    platform: e.platform ? String(e.platform).slice(0, 60) : null,
    igdb_id: igdbId(e.igdb_id),
    added_at: e.added_at || new Date().toISOString(),
    updated_at: stamp(e, 'added_at') || new Date().toISOString(),
    deleted_at: e.deleted_at || null,
  });
  const shelfIn = (r) => ({
    id: r.id, game_name: r.game_name, appid: r.appid ?? null,
    cover_url: r.cover_url || null, added_at: r.added_at || '',
    updated_at: r.updated_at || '', deleted_at: r.deleted_at || null,
    shelf_status: r.shelf_status || 'want',
    platform: r.platform || null,
    igdb_id: igdbId(r.igdb_id),
  });

  let running = null;
  let warnedMigration = false;

  async function run() {
    if (running) return running;
    let hadSession = false; // skipped runs (signed out/offline terms) emit nothing
    running = (async () => {
      const s = await session();
      if (!s) return { skipped: true };
      hadSession = true;
      const [remoteDiary, remoteShelf] = await Promise.all([
        call(s, '/rest/v1/diary_entries?owner=eq.' + encodeURIComponent(s.id) + '&select=*&limit=2000'),
        call(s, '/rest/v1/shelf_items?owner=eq.' + encodeURIComponent(s.id) + '&select=*&limit=2000'),
      ]);
      const remoteD = new Map(rows(remoteDiary).map((r) => [r.id, r]));
      const remoteS = new Map(rows(remoteShelf).map((r) => [r.id, r]));

      /* Pull: hand remote rows to the core merge (LWW there too,
         local media preserved). */
      const applied = await api.core.invoke('apply_sync', {
        diary: rows(remoteDiary).map(diaryIn),
        shelf: rows(remoteShelf).map(shelfIn),
      });

      /* Push: re-read the local snapshot after the merge and
         upsert rows the server lacks or holds older. */
      const snap = await api.core.invoke('sync_snapshot');
      const pushDiary = (snap.diary || [])
        .filter((e) => {
          const r = remoteD.get(e.id);
          return !r || stamp(e, 'finished_at') > String(r.updated_at || '');
        })
        .map((e) => diaryOut(s.id, e));
      const pushShelf = (snap.shelf || [])
        .filter((e) => {
          const r = remoteS.get(e.id);
          return !r || stamp(e, 'added_at') > String(r.updated_at || '');
        })
        .map((e) => shelfOut(s.id, e));
      const upsert = async (table, body) => {
        if (!body.length) return null;
        const send = (rows) => call(s, '/rest/v1/' + table + '?on_conflict=owner,id', {
          method: 'POST',
          headers: { Prefer: 'resolution=merge-duplicates' }, body: rows,
        });
        try { return await send(body); } catch (e) {
          /* 012/013 not run yet: newer columns missing. Sync must
             not break — retry without them (igdb_id returns on the
             next run after 013, rows are newer than the server). */
          if (e?.code === 'PGRST204' || e?.code === '42703' ||
              /platform|external_media|igdb_id/.test(String(e?.serverMessage || ''))) {
            return send(body.map(
              ({ platform, external_media_url, igdb_id, ...rest }) => rest));
          }
          throw e;
        }
      };
      await upsert('diary_entries', pushDiary);
      await upsert('shelf_items', pushShelf);

      const changed = (applied?.diary_changed || 0) + (applied?.shelf_changed || 0);
      if (changed > 0) {
        document.dispatchEvent(new CustomEvent('savepoint:sync-applied', {
          detail: { diary: applied.diary_changed, shelf: applied.shelf_changed },
        }));
      }
      window.SPAnalytics?.track('sync_completed', {
        applied_bucket: bucket(changed),
        pushed_bucket: bucket(pushDiary.length + pushShelf.length),
      });
      return { pulled: changed, pushed: pushDiary.length + pushShelf.length };
    })().catch((e) => {
      const missing = e?.code === 'PGRST205' || e?.code === '42P01' ||
        /diary_entries|shelf_items/.test(String(e?.serverMessage || ''));
      if (hadSession) {
        window.SPAnalytics?.track('sync_failed', {
          reason_bucket: missing ? 'migration'
            : e?.status === 401 || e?.status === 403 ? 'auth'
            : e instanceof TypeError || /network unreachable/i.test(String(e?.message || ''))
              ? 'network' : 'other',
        });
      }
      if (missing && !warnedMigration) {
        warnedMigration = true;
        document.dispatchEvent(new CustomEvent('savepoint:sync-needs-migration'));
      }
      console.warn('[sync]', e);
      return { error: e?.message || String(e) };
    }).finally(() => { running = null; });
    return running;
  }

  window.SPSync = { run };
  /* Boot after the first paint/data load, then focus + interval.
     Signed out or unconfigured: run() is a cheap no-op. */
  setTimeout(run, 2500);
  window.addEventListener('focus', () => run());
  setInterval(run, 5 * 60 * 1000);
})();
