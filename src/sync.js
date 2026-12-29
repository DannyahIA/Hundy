/* Account sync (Dan, 2026-12-27): diary metadata + shelf follow
   the signed-in account across devices. Before this, only shared
   posts, profile and Top 10 reached Supabase — everything added on
   the notebook was invisible on the desktop.

   Model: local-first, last-write-wins on updated_at, tombstones
   for deletes, private tables (supabase/011_sync.sql, owner-only
   RLS). Syncing never publishes: sharing is a separate explicit
   action in community.js. Clip/screenshot files and their local
   paths never leave the device; a synced entry simply has no
   clip on the other PC. Settings stay per-device on purpose
   (clips folder, capture, hotkey are machine facts).

   Tombstones carry no content: a deleted row pushes only its id
   and stamps, with every content field cleared to the emptiest
   value its column allows, so a review/title/rating does not
   linger on the server after the user deleted it. Account
   switches are gated: the last owner id is kept locally, and a
   different account signing in over existing local data must be
   confirmed before anything merges or uploads (see accountGate).

   Runs on boot, on window focus and every 5 minutes while signed
   in. Every failure is calm: offline or signed out is a no-op, a
   missing migration names the file once per session. */
(() => {
  const cfg = window.SUPABASE || {}, api = window.__TAURI__;
  if (!api) return;
  const configured = () => Boolean(cfg.url && cfg.key);
  const load = () => {
    try {
      const s = JSON.parse(localStorage.getItem('hundy.session'));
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
    if (!claims.sub) return null;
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
    localStorage.setItem('hundy.session', JSON.stringify(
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
  const bucket = (n) => (n === 0 ? '0' : n < 10 ? '1-9' : '10+');
  const stamp = (row, fallback) =>
    String(row.updated_at || row.deleted_at || row[fallback] || '');

  /* Timestamps compare as instants, never as text: the server
     returns '…+00:00' where local stamps end in 'Z', so a string
     compare called equal rows newer and resent everything on
     every run. Unparseable counts as no stamp at all. */
  const timeMs = (v) => {
    const t = typeof v === 'string' && v ? Date.parse(v) : NaN;
    return Number.isFinite(t) ? t : null;
  };
  const iso = (v) => {
    const t = timeMs(v);
    return t === null ? null : new Date(t).toISOString();
  };

  /* Field sanitizers shared by both directions. A value that
     cannot satisfy the column/core type becomes the empty value
     instead of failing the whole batch (one corrupt row must not
     block the rest); identity fields are validated by the
     mappers, which return null for a row that has to be skipped. */
  const igdbId = (v) => {
    const id = Number(v);
    return Number.isSafeInteger(id) && id > 0 ? id : null;
  };
  const appidOrNull = (v) => {
    const n = typeof v === 'string' && /^\d+$/.test(v) ? Number(v) : v;
    return Number.isInteger(n) && n >= 0 && n <= 4294967295 ? n : null;
  };
  const ratingOrNull = (v) => {
    if (v === null || v === undefined || v === '' || typeof v === 'boolean') return null;
    const n = Number(v);
    return Number.isFinite(n) && ((n >= 0 && n <= 10) || n === 11) ? n : null;
  };
  const hoursOrNull = (v) => {
    const n = typeof v === 'string' && v ? Number(v) : v;
    return typeof n === 'number' && Number.isFinite(n) && n > 0 && n <= 9999.9 ? n : null;
  };
  const textOrNull = (v, max) =>
    (typeof v === 'string' && v.trim() ? v.slice(0, max) : null);
  const listsOrEmpty = (v) => (Array.isArray(v)
    ? v.filter((x) => typeof x === 'string').slice(0, 12).map((x) => x.slice(0, 40))
    : []);
  const externalOrNull = (v) =>
    (typeof v === 'string' && v.length <= 500 && /^https:\/\//.test(v) ? v : null);
  const validId = (v) => typeof v === 'string' && Boolean(v.trim()) && v.length <= 64;

  /* Local row -> private sync row. No clip_path, no
     screenshot_path, no status: media is a local file. A deleted
     row pushes as a content-free tombstone: only owner/id and the
     stamps survive, everything else is the emptiest value the
     schema allows (''/0/false/[]/null — game_name, rating,
     review and finished_at are NOT NULL, so they cannot be null).
     Returns null for a row too broken to push; the caller skips
     it and syncs the rest. */
  const diaryOut = (owner, e) => {
    if (!validId(e.id)) return null;
    const updated = timeMs(stamp(e, 'finished_at')) !== null
      ? stamp(e, 'finished_at') : null;
    if (e.deleted_at) {
      const deleted = iso(e.deleted_at);
      if (!deleted) return null;
      return {
        owner, id: e.id, appid: null, game_name: '', cover_url: null,
        rating: 0, review: '', finished_at: '', replay: false,
        favorite: false, favorite_position: null, hours_played: null, lists: [], platform: null,
        igdb_id: null, external_media_url: null,
        updated_at: updated || deleted, deleted_at: deleted,
      };
    }
    const rating = ratingOrNull(e.rating);
    if (rating === null || typeof e.game_name !== 'string' || !e.game_name.trim()) return null;
    return {
      owner, id: e.id, appid: appidOrNull(e.appid),
      game_name: e.game_name.slice(0, 200),
      cover_url: textOrNull(e.cover_url, 1024),
      rating, review: typeof e.review === 'string' ? e.review.slice(0, 4000) : '',
      finished_at: typeof e.finished_at === 'string' ? e.finished_at.slice(0, 40) : '',
      replay: Boolean(e.replay), favorite: Boolean(e.favorite),
      favorite_position: Boolean(e.favorite) && Number.isInteger(e.favorite_position)
        && e.favorite_position >= 0 && e.favorite_position < 10
        ? e.favorite_position : null,
      hours_played: hoursOrNull(e.hours_played),
      lists: listsOrEmpty(e.lists),
      platform: textOrNull(e.platform, 60),
      igdb_id: igdbId(e.igdb_id),
      external_media_url: externalOrNull(e.external_media_url),
      updated_at: updated || new Date().toISOString(),
      deleted_at: null,
    };
  };
  const shelfOut = (owner, e) => {
    if (!validId(e.id)) return null;
    const updated = timeMs(stamp(e, 'added_at')) !== null
      ? stamp(e, 'added_at') : null;
    if (e.deleted_at) {
      const deleted = iso(e.deleted_at);
      if (!deleted) return null;
      return {
        owner, id: e.id, appid: null, game_name: '', cover_url: null,
        shelf_status: 'want', platform: null, igdb_id: null,
        /* added_at is timestamptz NOT NULL: the deletion stamp is
           the only date a tombstone still needs to carry. */
        added_at: deleted,
        updated_at: updated || deleted, deleted_at: deleted,
      };
    }
    if (typeof e.game_name !== 'string' || !e.game_name.trim()) return null;
    return {
      owner, id: e.id, appid: appidOrNull(e.appid),
      game_name: e.game_name.slice(0, 200),
      cover_url: textOrNull(e.cover_url, 1024),
      shelf_status: ['playing', 'abandoned'].includes(e.shelf_status)
        ? e.shelf_status : 'want',
      platform: textOrNull(e.platform, 60),
      igdb_id: igdbId(e.igdb_id),
      added_at: timeMs(e.added_at) !== null ? e.added_at
        : updated || new Date().toISOString(),
      updated_at: updated || new Date().toISOString(),
      deleted_at: null,
    };
  };

  /* Remote row -> local row, or null to skip it. Validation here
     matters beyond tidiness: apply_sync deserializes the whole
     Vec at once, so one row with a wrong-typed field (a shelf
     status outside the enum, a numeric list label, a missing
     finished_at) would refuse every row in the batch. Stamps are
     normalized to '…Z' so the core's text compare in
     merge_remote also sees equal instants as equal. */
  const diaryIn = (r) => {
    if (!r || typeof r !== 'object' || !validId(r.id)) return null;
    const updated = iso(r.updated_at);
    const deleted = r.deleted_at ? iso(r.deleted_at) : null;
    const rating = ratingOrNull(r.rating);
    if (!updated || (r.deleted_at && !deleted) || rating === null) return null;
    if (typeof r.game_name !== 'string' || (!deleted && !r.game_name.trim())) return null;
    if (!deleted && typeof r.finished_at !== 'string') return null;
    return {
      id: r.id, game_name: r.game_name, appid: appidOrNull(r.appid),
      cover_url: textOrNull(r.cover_url, 1024),
      /* Banner art is captured locally at log time and never
         uploaded; the core merge preserves the local copy. */
      banner_url: null, rating,
      review: typeof r.review === 'string' ? r.review : '',
      clip_path: null, screenshot_path: null,
      finished_at: typeof r.finished_at === 'string' ? r.finished_at : '',
      status: 'ready', status_message: null,
      replay: Boolean(r.replay), favorite: Boolean(r.favorite),
      favorite_position: Boolean(r.favorite) && Number.isInteger(r.favorite_position)
        && r.favorite_position >= 0 && r.favorite_position < 10
        ? r.favorite_position : null,
      hours_played: hoursOrNull(r.hours_played),
      lists: listsOrEmpty(r.lists),
      platform: textOrNull(r.platform, 60),
      igdb_id: igdbId(r.igdb_id),
      external_media_url: externalOrNull(r.external_media_url),
      updated_at: updated, deleted_at: deleted,
    };
  };
  const shelfIn = (r) => {
    if (!r || typeof r !== 'object' || !validId(r.id)) return null;
    const updated = iso(r.updated_at);
    const deleted = r.deleted_at ? iso(r.deleted_at) : null;
    if (!updated || (r.deleted_at && !deleted)) return null;
    if (typeof r.game_name !== 'string' || (!deleted && !r.game_name.trim())) return null;
    return {
      id: r.id,
      /* Scrubbed tombstones arrive with no title; the core merge
         skips empty titles, which would strand the deletion, so
         the hidden local tombstone gets a placeholder instead. */
      game_name: r.game_name.trim() ? r.game_name : '(deleted)',
      appid: appidOrNull(r.appid),
      cover_url: textOrNull(r.cover_url, 1024),
      added_at: iso(r.added_at) || updated,
      updated_at: updated, deleted_at: deleted,
      shelf_status: ['want', 'playing', 'abandoned'].includes(r.shelf_status)
        ? r.shelf_status : 'want',
      platform: textOrNull(r.platform, 60),
      igdb_id: igdbId(r.igdb_id),
    };
  };

  /* Does a remote tombstone still hold content (pushed before
     scrubbing existed)? Such a row is resent scrubbed once, even
     at an equal stamp, so the server copy is actually emptied. */
  const diaryTombstoneHasContent = (r) => Boolean(
    r.game_name || r.review || r.cover_url || r.appid != null ||
    r.rating == null || Number(r.rating) !== 0 || r.finished_at ||
    r.replay || r.favorite || r.hours_played != null ||
    (Array.isArray(r.lists) ? r.lists.length : r.lists) ||
    r.platform || r.igdb_id != null || r.external_media_url);
  const shelfTombstoneHasContent = (r) => Boolean(
    r.game_name || r.cover_url || r.appid != null || r.platform ||
    r.igdb_id != null || (r.shelf_status && r.shelf_status !== 'want') ||
    timeMs(r.added_at) !== timeMs(r.deleted_at));

  /* Account-switch gate. The diary/shelf on this PC belong to
     whoever synced last; without this, signing in as someone else
     (shared PC, second account) would silently merge the local
     diary into that account and upload it there. The last owner
     id survives sign-out on purpose — that is what makes the
     switch detectable. First-ever sync records the owner without
     asking; the same owner syncs normally; a different owner
     over existing local data is asked first, and declining
     pauses sync for this app session (no re-asking on every
     focus/interval, local data untouched, nothing uploaded).
     The stored owner is only replaced once the user approves
     (or there is no local data to protect), so a declined switch
     is asked again next launch. */
  const OWNER_KEY = 'hundy.sync-owner';
  let memoryOwner = null; // fallback if localStorage is blocked
  const declinedOwners = new Set();
  const lastOwner = () => {
    try { return localStorage.getItem(OWNER_KEY) || memoryOwner; }
    catch { return memoryOwner; }
  };
  const rememberOwner = (id) => {
    memoryOwner = id;
    try { localStorage.setItem(OWNER_KEY, id); } catch { /* memory only */ }
  };
  async function accountGate(s) {
    const prev = lastOwner();
    if (!prev || prev === s.id) { rememberOwner(s.id); return true; }
    if (declinedOwners.has(s.id)) return false;
    const snap = await api.core.invoke('sync_snapshot');
    const diary = rows(snap?.diary).length, shelf = rows(snap?.shelf).length;
    if (!diary && !shelf) { rememberOwner(s.id); return true; }
    const choice = await window.SPDialog.openLegal({
      title: 'Different account signed in',
      paragraphs: [
        'The diary and shelf on this PC were last synced with a different ' +
          'account (' + diary + ' diary ' + (diary === 1 ? 'entry' : 'entries') +
          ', ' + shelf + ' shelf ' + (shelf === 1 ? 'item' : 'items') + ').',
        'Syncing now will merge them with this account and upload the local ' +
          'entries to it. Choose Merge and upload, or Cancel to pause ' +
          'sync for this session — cancelling leaves the local diary ' +
          'untouched and uploads nothing.',
      ],
      actions: [
        { label: 'Cancel', value: 'cancel' },
        { label: 'Merge and upload', value: 'merge' },
      ],
    });
    const ok = choice === 'merge';
    if (!ok) { declinedOwners.add(s.id); return false; }
    rememberOwner(s.id);
    return true;
  }

  /* PostgREST caps a response at 1000 rows; page through with a
     stable order (id is unique per owner) until a short page. */
  async function fetchAll(s, table) {
    const pageSize = 1000, out = [];
    for (let offset = 0; ; offset += pageSize) {
      const page = rows(await call(s, '/rest/v1/' + table +
        '?owner=eq.' + encodeURIComponent(s.id) +
        '&select=*&order=id.asc&limit=' + pageSize + '&offset=' + offset));
      out.push(...page);
      if (page.length < pageSize) return out;
    }
  }
  const byId = (list) => {
    const map = new Map();
    for (const r of list) {
      if (!r || typeof r.id !== 'string') continue;
      const prev = map.get(r.id);
      if (!prev || (timeMs(r.updated_at) ?? -Infinity) >=
          (timeMs(prev.updated_at) ?? -Infinity)) map.set(r.id, r);
    }
    return map;
  };
  const mapValid = (list, fn, label) => {
    const out = [];
    let skipped = 0;
    for (const r of list) {
      const row = fn(r);
      if (row) out.push(row); else skipped += 1;
    }
    if (skipped) console.warn('[sync] skipped ' + skipped + ' invalid ' + label + ' row(s)');
    return out;
  };

  let running = null;
  let warnedMigration = false;
  const reportedFailures = new Set();

  async function run() {
    if (running) return running;
    let hadSession = false; // skipped runs (signed out/offline terms) emit nothing
    running = (async () => {
      const s = await session();
      if (!s) return { skipped: true };
      hadSession = true;
      if (!(await accountGate(s))) return { skipped: true, reason: 'account-switch' };
      const [remoteDiary, remoteShelf] = await Promise.all([
        fetchAll(s, 'diary_entries'),
        fetchAll(s, 'shelf_items'),
      ]);
      const remoteD = byId(remoteDiary);
      const remoteS = byId(remoteShelf);

      /* Pull: hand remote rows to the core merge (LWW there too,
         local media preserved). Invalid rows are skipped, never
         allowed to refuse the batch. */
      const applied = await api.core.invoke('apply_sync', {
        diary: mapValid(remoteDiary, diaryIn, 'remote diary'),
        shelf: mapValid(remoteShelf, shelfIn, 'remote shelf'),
      });

      /* Push: re-read the local snapshot after the merge and
         upsert rows the server lacks or holds older (instants
         compared, not text), plus a one-time scrub resend for
         tombstones the server still holds content for. Duplicate
         local ids keep only the newest — Postgres refuses an
         upsert that touches the same row twice. */
      const snap = await api.core.invoke('sync_snapshot');
      const buildPush = (list, remote, fallback, out, hasContent, label) => {
        const picked = new Map();
        let skipped = 0;
        for (const e of rows(list)) {
          if (!e || typeof e !== 'object' || !validId(e.id)) { skipped += 1; continue; }
          const r = remote.get(e.id);
          const localMs = timeMs(stamp(e, fallback));
          const remoteMs = r ? timeMs(r.updated_at) : null;
          const needed = !r ||
            (localMs !== null && (remoteMs === null || localMs > remoteMs)) ||
            (localMs !== null && remoteMs !== null && localMs >= remoteMs &&
              e.deleted_at && r.deleted_at && hasContent(r));
          if (!needed) continue;
          const row = out(s.id, e);
          if (!row) { skipped += 1; continue; }
          const prev = picked.get(e.id);
          if (!prev || (timeMs(row.updated_at) ?? -Infinity) >=
              (timeMs(prev.updated_at) ?? -Infinity)) picked.set(e.id, row);
        }
        if (skipped) console.warn('[sync] skipped ' + skipped + ' invalid local ' + label + ' row(s)');
        return [...picked.values()];
      };
      const pushDiary = buildPush(snap.diary, remoteD, 'finished_at',
        diaryOut, diaryTombstoneHasContent, 'diary');
      const pushShelf = buildPush(snap.shelf, remoteS, 'added_at',
        shelfOut, shelfTombstoneHasContent, 'shelf');

      /* Upsert with per-row isolation: a row-level refusal
         (constraint/validation) bisects the batch until the bad
         rows are alone and skipped, so one invalid row cannot
         block the rest. Auth/network/server errors still abort
         the run — retrying those row by row would only hammer. */
      const upsert = async (table, body) => {
        if (!body.length) return 0;
        const strip = (list) => list.map(
          ({ platform, external_media_url, igdb_id, favorite_position, ...rest }) => rest);
        const send = (list) => call(s, '/rest/v1/' + table + '?on_conflict=owner,id', {
          method: 'POST',
          headers: { Prefer: 'resolution=merge-duplicates' }, body: list,
        });
        const rowError = (e) => [400, 409, 422].includes(e?.status);
        let stripped = false, failed = 0;
        const sendChunk = async (list) => {
          try {
            await send(stripped ? strip(list) : list);
            return list.length;
          } catch (e) {
            /* 012/013/016 not run yet: newer columns missing. Sync must
               not break — retry without them (igdb_id returns on
               the next run after 013, rows are newer than the
               server). */
            if (!stripped && (e?.code === 'PGRST204' || e?.code === '42703' ||
                /platform|external_media|igdb_id|favorite_position/.test(String(e?.serverMessage || '')))) {
              stripped = true;
              return sendChunk(list);
            }
            if (!rowError(e)) throw e;
            if (list.length === 1) { failed += 1; return 0; }
            const mid = Math.ceil(list.length / 2);
            return (await sendChunk(list.slice(0, mid))) +
              (await sendChunk(list.slice(mid)));
          }
        };
        const sent = await sendChunk(body);
        if (failed) {
          console.warn('[sync] server refused ' + failed + ' ' + table +
            ' row(s); ' + sent + ' synced');
        }
        return sent;
      };
      const pushed = (await upsert('diary_entries', pushDiary)) +
        (await upsert('shelf_items', pushShelf));

      const changed = (applied?.diary_changed || 0) + (applied?.shelf_changed || 0);
      if (changed > 0) {
        document.dispatchEvent(new CustomEvent('hundy:sync-applied', {
          detail: { diary: applied.diary_changed, shelf: applied.shelf_changed },
        }));
      }
      /* Analytics only when data actually moved. Sync runs on
         boot, focus and every 5 minutes; tracking every run made
         an idle tray app emit ~12 events/hour forever and drowned
         real usage in PostHog (145 sync_completed, nothing else,
         2026-12-29). A no-change run is not a usage signal. */
      if (changed > 0 || pushed > 0) {
        window.SPAnalytics?.track('sync_completed', {
          applied_bucket: bucket(changed),
          pushed_bucket: bucket(pushed),
        });
      }
      return { pulled: changed, pushed };
    })().catch((e) => {
      const missing = e?.code === 'PGRST205' || e?.code === '42P01' ||
        /diary_entries|shelf_items/.test(String(e?.serverMessage || ''));
      if (hadSession) {
        /* Once per reason per session: a 5-minute retry loop
           offline must not emit 12 failures an hour either. */
        const reason = missing ? 'migration'
          : e?.status === 401 || e?.status === 403 ? 'auth'
          : e instanceof TypeError || /network unreachable/i.test(String(e?.message || ''))
            ? 'network' : 'other';
        if (!reportedFailures.has(reason)) {
          reportedFailures.add(reason);
          window.SPAnalytics?.track('sync_failed', { reason_bucket: reason });
        }
      }
      if (missing && !warnedMigration) {
        warnedMigration = true;
        document.dispatchEvent(new CustomEvent('hundy:sync-needs-migration'));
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
