/* Friends, sharing and Discord. Others' text is only ever set with textContent.
   Every failure path lands in a calm, honest state: no raw server
   messages, no blank feed, no unhandled rejection. */
(() => {
  const cfg = window.SUPABASE || {}, api = window.__TAURI__;
  if (!api) return;
  const $ = (id) => document.getElementById(id);
  const el = (tag, text, cls) => Object.assign(document.createElement(tag), { textContent: text || '', className: cls || '' });
  const configured = () => Boolean(cfg.url && cfg.key);

  /* Profile meta (Dan, 2026-12-29): black-and-white platform
     symbol + date only, same as the own profile. No "clip
     saved". Rating text follows the language (8,2 in pt-BR). */
  const ratingText = (value) => {
    const v = Number(value);
    if (!Number.isFinite(v)) return '–';
    const text = v >= 11 ? '11' : v.toFixed(1).replace(/\.0$/, '');
    return (window.SPI18n && window.SPI18n.current() === 'pt-BR')
      ? text.replace('.', ',') : text;
  };
  /* Shared hours + finished date (018): the diary already had
     both, the shared copy never carried them, so the public
     profile summed a column that did not exist and showed 0.
     Validation mirrors the core (hours > 0 and <= 10000, one
     decimal; finished_at a real YYYY-MM-DD date with an optional
     THH:MM:SS(.fff)(Z|offset) time, <= 40 chars like the private
     sync column). Anything else becomes null instead of failing
     the share or tripping the database check. */
  const sharedHours = (value) => {
    const n = typeof value === 'number' ? value
      : typeof value === 'string' && value.trim()
        ? Number(value.trim().replace(',', '.')) : NaN;
    if (!Number.isFinite(n)) return null;
    const rounded = Math.round(n * 10) / 10;
    return rounded > 0 && rounded <= 10000 ? rounded : null;
  };
  const sharedFinishedAt = (value) => {
    if (typeof value !== 'string') return null;
    const text = value.trim();
    const m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}):(\d{2})(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})?)?$/
      .exec(text);
    if (!m || text.length > 40) return null;
    const [year, month, day] = [+m[1], +m[2], +m[3]];
    const probe = new Date(Date.UTC(year, month - 1, day));
    if (probe.getUTCFullYear() !== year ||
        probe.getUTCMonth() !== month - 1 ||
        probe.getUTCDate() !== day) return null;
    if (m[4] !== undefined &&
        (+m[4] > 23 || +m[5] > 59 || +m[6] > 60)) return null;
    return text;
  };
  /* A date-only finished_at is a calendar day, not an instant:
     new Date('2026-12-29') is UTC midnight and renders as the
     28th in pt-BR. Parse the day as local; datetimes keep their
     own offset semantics. */
  const finishedDate = (value) => {
    const text = sharedFinishedAt(value);
    if (!text) return null;
    if (text.length === 10) {
      const [year, month, day] = text.split('-').map(Number);
      return new Date(year, month - 1, day);
    }
    const parsed = new Date(text);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  };
  const localizedDecimal = (value) => {
    const rounded = Math.round(Number(value) * 10) / 10;
    const text = Number.isInteger(rounded)
      ? String(rounded) : rounded.toFixed(1);
    return (window.SPI18n && window.SPI18n.current() === 'pt-BR')
      ? text.replace('.', ',') : text;
  };
  const hoursText = (value) => {
    const hours = sharedHours(value);
    return hours === null ? '' : localizedDecimal(hours) + 'h';
  };
  const platformDateMeta = (entry, cls, includeHours) => {
    const meta = el('span', '', cls);
    if (window.SPPlatform) {
      meta.append(window.SPPlatform.mark(entry.platform, entry));
    }
    const parsed = finishedDate(entry.finished_at);
    if (parsed && !Number.isNaN(parsed.getTime())) {
      const locale = window.SPI18n ? window.SPI18n.locale() : undefined;
      const full = parsed.toLocaleDateString(locale,
        { month: 'short', day: 'numeric', year: 'numeric' });
      /* Top 10 columns are narrow: compact date, full in title,
         same as the own profile. */
      let text = full;
      if (cls.includes('top10-meta')) {
        const parts = new Intl.DateTimeFormat(locale,
          { month: 'short', day: 'numeric', year: 'numeric' })
          .formatToParts(parsed);
        const pick = (type) =>
          (parts.find((p) => p.type === type) || {}).value || '';
        const pt = window.SPI18n && window.SPI18n.current() === 'pt-BR';
        text = pt
          ? pick('day') + ' ' + pick('month').replace(/\.$/, '') +
            ' ' + pick('year')
          : pick('month') + ' ' + pick('day') + ', ' + pick('year');
      }
      const date = el('span', text, 'platform-date');
      date.title = full;
      meta.append(date);
    }
    /* Recent endings have room for the hours; the narrow Top 10
       meta stays platform + date only. */
    if (includeHours && hoursText(entry.hours_played)) {
      meta.append(el('span', '· ' + hoursText(entry.hours_played),
        'platform-hours'));
    }
    return meta;
  };

  /* One friendly sentence per failure kind; details stay in console. */
  const friendly = (e) => {
    const m = String(e?.message || e || '');
    if (/sign in|session/i.test(m)) return 'Sign in with Discord in Settings to use Community and Friends. Your diary keeps working offline.';
    if (/invalid code/i.test(m)) return 'That code does not match anyone.';
    if (/webhook/i.test(m)) return 'Add a Discord webhook in the Friends tab first.';
    if (/migration (\d{3}_[a-z_]+\.sql)/.test(m)) return 'That needs a database update first: run supabase/' + m.match(/migration (\d{3}_[a-z_]+\.sql)/)[1] + ' in the Supabase SQL editor, then try again.';
    /* A server answer is never a connection problem, whatever its
       status: PostgREST schema errors arrive as 300/400 with a code
       (PGRST201 ambiguous embed bit us on 2026-12-26, and the old
       message blamed the connection). Name it as schema/migration. */
    if (e?.status || /^PGRST|^\d{5}$/.test(e?.code || ''))
      return 'The community database answered with an error (' + (e.code || e.status) + '). A migration may be missing or out of date — see supabase/README.md. Your diary is untouched.';
    if (/network unreachable|timed? ?out|abort/i.test(m)) return 'Could not reach the community server. Check your connection and try again.';
    return 'Something went wrong there. Your diary is untouched; try again in a moment.';
  };

  /* Barcode ticket (B+C): small and contained inside a card,
     generated deterministically from the record text with
     irregular bar/gap widths. Never page-wide, never a repeated
     3-symbol texture. Returns a span whose background is the
     generated gradient; width capped by CSS (<=224px). */
  const barcodeEl = (recordText, cls) => {
    const node = el('span', '', 'barcode-ticket' + (cls ? ' ' + cls : ''));
    node.setAttribute('aria-hidden', 'true');
    let seed = 2166136261;
    for (const ch of String(recordText || '')) {
      seed ^= ch.charCodeAt(0); seed = Math.imul(seed, 16777619);
    }
    const stops = [];
    let x = 0;
    while (x < 224) {
      seed = Math.imul(seed ^ (seed >>> 13), 16777619);
      const w = 1 + ((seed >>> 8) % 6);
      stops.push('var(--accent) ' + x + 'px ' + Math.min(x + w, 224) + 'px');
      seed = Math.imul(seed ^ (seed >>> 11), 16777619);
      const gap = 1 + ((seed >>> 8) % 5);
      stops.push('transparent ' + (x + w) + 'px ' + Math.min(x + w + gap, 224) + 'px');
      x += w + gap;
    }
    node.style.background = 'linear-gradient(90deg,' + stops.join(',') + ')';
    return node;
  };

  const btn = (text, run, cls) => {
    const b = el('button', text, cls || 'btn btn-ghost');
    b.type = 'button';
    b.onclick = async () => {
      if (b.disabled) return;
      b.disabled = true;
      try { await run(b); }
      catch (e) { console.warn('[community]', e); b.textContent = friendly(e); }
      finally { b.disabled = false; }
    };
    return b;
  };
  const load = () => {
    try {
      const s = JSON.parse(localStorage.getItem('hundy.session'));
      return s && typeof s.access === 'string' && typeof s.refresh === 'string' ? s : null;
    } catch { return null; }
  };

  const SESSION_ERRORS = {
    'signed-out': 'Sign in with Discord in Settings first.',
    unreadable: 'Session is unreadable. Sign out and in again in Settings.',
    network: 'Network unreachable while refreshing the session.',
    expired: 'Session expired. Sign out and in again in Settings.',
  };
  async function session() {
    if (!configured() || !load()) throw new Error(SESSION_ERRORS['signed-out']);
    if (window.SPTerms && !(await window.SPTerms.ask())) {
      throw new Error('Community needs the Terms of Use. Your diary works without them.');
    }
    try { return await window.HundySession.fresh(); }
    catch (e) { throw new Error(SESSION_ERRORS[e.reason] || SESSION_ERRORS.expired); }
  }
  /* Last painted screen per feed: shown at once, then replaced only
     if the server answers differ. */
  const feedCache = new Map(); // key -> { nodes, sig, at }
  let showSeq = 0;
  let recording = null;
  document.addEventListener('hundy:session-changed', () => feedCache.clear());
  const still = (nodes) => nodes.forEach((n) => [n, ...n.querySelectorAll('.post')]
    .forEach((x) => { x.style.animation = 'none'; }));
  async function call(path, { method = 'GET', body, headers = {}, raw, signal } = {}) {
    const s = await session();
    const res = await fetch(cfg.url + path, {
      method, signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(raw ? 180000 : 8000)]) : AbortSignal.timeout(raw ? 180000 : 8000),
      headers: { apikey: cfg.key, Authorization: 'Bearer ' + s.access, 'Content-Type': 'application/json', ...headers },
      body: raw || (body && JSON.stringify(body)),
    }).catch((e) => { throw new Error('Network unreachable (' + (e?.name || 'fetch') + ')'); });
    const text = await res.text();
    if (!res.ok) {
      let detail = {};
      try { detail = JSON.parse(text) || {}; } catch { /* keep status only */ }
      const err = new Error('Server refused (' + res.status + ')');
      err.status = res.status;
      err.code = detail.code || '';
      err.serverMessage = detail.message || '';
      console.warn('[community] server error', res.status, err.code, err.serverMessage);
      throw err;
    }
    if (method === 'GET' && recording) recording.push(path + text);
    if (!text) return null;
    try { return JSON.parse(text); } catch { return null; }
  }
  const rows = (v) => (Array.isArray(v) ? v : []);
  /* Other people's image URLs are data, not origins we trust:
     only the CDNs the CSP allows may reach <img> (avatar =
     Discord CDN, covers = Steam/IGDB art). Anything else renders
     as the monogram/slab fallback. DB checks in 013 mirror this;
     the client check also covers pre-013 rows. */
  const okImage = (url, hosts) => {
    try {
      const u = new URL(String(url || ''));
      return u.protocol === 'https:' && hosts.includes(u.hostname)
        ? u.href : null;
    } catch { return null; }
  };
  const AVATAR_HOSTS = ['cdn.discordapp.com'];
  const COVER_HOSTS = ['cdn.cloudflare.steamstatic.com',
    'shared.akamai.steamstatic.com', 'images.igdb.com'];
  const igdbId = (v) => {
    const id = Number(v);
    return Number.isInteger(id) && id > 0 ? id : null;
  };
  /* Unified identity: Steam appid preferred, IGDB second. The
     legacy `appid` spelling is the same Steam id. */
  const steamId = (g) => igdbId(g?.steam_appid ?? g?.appid);
  /* Canonical title for catalog complement matching: trailing
     roman numerals read as digits, so Steam's "Path of Exile 2"
     matches IGDB's "Path of Exile II" (same rule as catalog.js). */
  const canonicalGameTitle = (name) => {
    const roman = { ii: '2', iii: '3', iv: '4', v: '5', vi: '6',
      vii: '7', viii: '8', ix: '9', x: '10' };
    return String(name || '').toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, ' ').trim().split(' ')
      .map((token, i) => (i > 0 && roman[token]) || token).join(' ');
  };


  /* Profile covers (Dan, 2026-12-29: "e as capas do perfil?").
     Recent endings and Top 10 hand-rolled an <img> from
     cover_url alone: a shared row whose cover_url is null (older
     share, local Steam art stripped on share, IGDB match added
     later) rendered an empty slab even when steam_appid could
     derive the whole Steam chain, and the fallback monogram had
     no designed plate behind it. Use app.js createCover -- same
     chain, cache and monogram as Diary/own Top 10. IGDB-only
     rows with no cover_url cannot derive art from igdb_id alone,
     so enrich from the catalog by identity-safe match (same
     igdb_id + title agrees, or exact canonical title with no
     conflicting id); failure keeps the designed monogram. */
  const profileCover = (entry, className) => {
    const name = entry?.game_name || entry?.name || 'Untitled game';
    let thumb;
    if (window.SPCover?.create) {
      thumb = window.SPCover.create(okImage(entry?.cover_url, COVER_HOSTS),
        name, className, steamId(entry));
    } else {
      thumb = el('span', '', className);
      const fallback = el('span', '', 'cover-fallback');
      fallback.append(el('span',
        ((name || '').match(/\p{L}/u)?.[0] || 'S').toUpperCase(),
        'cover-monogram'));
      thumb.append(fallback);
      thumb.classList.add('no-art');
    }
    if (!okImage(entry?.cover_url, COVER_HOSTS) && !steamId(entry) &&
        window.SPCatalog?.canSearch?.()) {
      const wanted = canonicalGameTitle(name);
      const id = igdbId(entry?.igdb_id);
      Promise.race([
        window.SPCatalog.search(name),
        new Promise((resolve) => setTimeout(() => resolve(null), 2500)),
      ]).then((results) => {
        if (!Array.isArray(results) || !thumb.isConnected) return;
        const titleAgrees = (g) => canonicalGameTitle(g?.name) === wanted;
        const match = results.find((g) => id && igdbId(g?.igdb_id) === id &&
            titleAgrees(g) && okImage(g.cover_url, COVER_HOSTS)) ||
          results.find((g) => titleAgrees(g) &&
            (!id || !igdbId(g?.igdb_id) || igdbId(g.igdb_id) === id) &&
            okImage(g.cover_url, COVER_HOSTS));
        if (!match || !window.SPCover?.create) return;
        const next = window.SPCover.create(
          okImage(match.cover_url, COVER_HOSTS), name, className,
          steamId(match));
        thumb.replaceWith(next);
      }).catch(() => { /* monogram stays, honestly */ });
    }
    return thumb;
  };

  /* Soft delete (Dan, 2026-12-26): deleting a shared post sets
     deleted_at on the server row. It leaves Community/Friends
     immediately (their policies require deleted_at is null), only
     the owner can still read it, and it stays restorable for
     7 days in Profile -> Recently deleted. After that it is
     purged for good: clip/screenshot objects first (Storage API),
     then the row. The local diary entry is never touched by any
     of this, and re-sharing the same entry upserts the same
     (owner, id) row with deleted_at null — restore, no duplicate.
     Unattended purge is the Edge Function in
     supabase/functions/purge-deleted-entries (migration 008);
     until that is deployed the app purges the signed-in user's
     own expired trash when the feed/profile opens or before a
     share. */
  const TRASH_RETENTION_MS = 7 * 24 * 60 * 60 * 1000;
  const trashCutoff = () => new Date(Date.now() - TRASH_RETENTION_MS).toISOString();
  const entryQuery = (entry) =>
    '/rest/v1/entries?owner=eq.' + encodeURIComponent(entry.owner) +
    '&id=eq.' + encodeURIComponent(entry.id);
  async function setEntryDeleted(entry, deletedAt) {
    const updated = rows(await call(entryQuery(entry), {
      method: 'PATCH',
      headers: { Prefer: 'return=representation' },
      body: { deleted_at: deletedAt },
    }));
    if (!updated.length) throw new Error('That shared entry is no longer on the server.');
    return updated[0];
  }
  async function removeStorageObjects(entry) {
    const jobs = [];
    if (entry.clip_path) jobs.push(['clips', entry.clip_path]);
    if (entry.screenshot_path) jobs.push(['screenshots', entry.screenshot_path]);
    for (const [bucket, path] of jobs) {
      await call('/storage/v1/object/' + bucket, {
        method: 'DELETE', body: { prefixes: [path] },
      });
    }
  }
  /* Permanent delete: files first, row second, so a failure never
     orphans media with no record of its path. The deleted_at
     condition is the restore race guard when purging expired. */
  async function permanentlyDelete(entry, onlyIfExpired) {
    await removeStorageObjects(entry);
    const guard = onlyIfExpired
      ? '&deleted_at=lt.' + encodeURIComponent(trashCutoff()) : '';
    await call(entryQuery(entry) + guard, { method: 'DELETE' });
  }
  /* Trash rows with pre-006/002 fallbacks: screenshot_path and
     clip_path may not exist yet on a half-migrated project. */
  async function fetchTrash(me, expiredOnly) {
    const filter = '&owner=eq.' + encodeURIComponent(me) +
      (expiredOnly
        ? '&deleted_at=lt.' + encodeURIComponent(trashCutoff())
        : '&deleted_at=not.is.null') +
      '&order=deleted_at.desc&limit=100';
    const selects = [
      'id,game_name,rating,visibility,clip_path,screenshot_path,deleted_at',
      'id,game_name,rating,visibility,clip_path,deleted_at',
      'id,game_name,rating,clip_path,deleted_at',
      'id,game_name,rating,deleted_at',
    ];
    let lastError = null;
    for (const select of selects) {
      try {
        return rows(await call('/rest/v1/entries?select=' + select + filter))
          .map((e) => ({ ...e, owner: me }));
      } catch (e) {
        lastError = e;
        if (!/PGRST204|42703/.test(e.code || '') &&
            !/column|visibility|clip_path|screenshot_path/.test(String(e.serverMessage || ''))) throw e;
      }
    }
    throw lastError;
  }
  let purgeInFlight = null;
  function purgeExpiredMine(excludeId) {
    if (!configured() || !load()) return Promise.resolve(0);
    if (purgeInFlight) return purgeInFlight;
    purgeInFlight = (async () => {
      const me = (await session()).id;
      const expired = await fetchTrash(me, true);
      let purged = 0;
      for (const entry of expired) {
        if (entry.id === excludeId) continue;
        try { await permanentlyDelete(entry, true); purged += 1; }
        catch (e) { console.warn('[community] expired trash purge deferred', entry.id, e); }
      }
      return purged;
    })().catch((e) => {
      console.warn('[community] trash purge skipped', e);
      return 0;
    }).finally(() => { purgeInFlight = null; });
    return purgeInFlight;
  }
  /* Is migration 008 in? Its purge function is service-role only,
     so an authenticated probe answers 42501 (exists, no grant)
     vs PGRST202 (missing). Only used to name the file in the
     Recently deleted note; soft delete itself works without it. */
  let migration008 = null;
  async function checkMigration008() {
    if (migration008 !== null || !configured() || !load()) return migration008;
    try {
      await call('/rest/v1/rpc/expired_deleted_entries', { method: 'POST', body: {} });
      migration008 = true;
    } catch (e) {
      migration008 = e.code === '42501' || e.status === 403;
      if (e.code !== 'PGRST202' && !migration008) migration008 = null;
    }
    return migration008;
  }
  /* One-time-per-session backfill (018): rows shared before the
     columns existed have null hours/finished_at. Fill ONLY those
     gaps, ONLY on rows that are already shared (owner = me,
     deleted_at null, visibility friends/public), from the local
     diary entry with the same id. The PATCH carries just the two
     fields and is guarded by the row's current visibility, so
     the audience never changes and a private entry is never
     published by this. A non-null shared value is never
     overwritten or cleared here — editing/re-sharing is the
     explicit path for that, and this PC's diary may be older
     than a share made elsewhere. Soft-deleted rows and deleted
     local entries are skipped. Any failure (018 not run yet,
     offline, terms declined) is a named console warning only:
     the feed and the diary never wait on an error from this. */
  let sharedHoursBackfill = null;
  let sharedHoursBackfillFor = null;
  const sessionSubject = () => {
    try {
      const claims = JSON.parse(atob(load().access.split('.')[1]
        .replace(/-/g, '+').replace(/_/g, '/')));
      return claims.sub || null;
    } catch { return null; }
  };
  function backfillSharedHours() {
    if (!configured() || !load()) return Promise.resolve(0);
    const subject = sessionSubject();
    if (sharedHoursBackfill && sharedHoursBackfillFor === subject) {
      return sharedHoursBackfill;
    }
    sharedHoursBackfillFor = subject;
    sharedHoursBackfill = (async () => {
      const me = (await session()).id;
      const shared = [];
      for (let offset = 0; ; offset += 1000) {
        const page = rows(await call(
          '/rest/v1/entries?select=id,visibility,hours_played,finished_at' +
          '&owner=eq.' + encodeURIComponent(me) +
          '&deleted_at=is.null&order=id.asc&limit=1000&offset=' + offset));
        shared.push(...page);
        if (page.length < 1000) break;
      }
      const localById = new Map(
        rows(await api.core.invoke('list_entries'))
          .filter((e) => e && typeof e.id === 'string' && !e.deleted_at)
          .map((e) => [e.id, e]));
      const patches = [];
      shared.forEach((row) => {
        if (row.visibility !== 'friends' && row.visibility !== 'public') return;
        const local = localById.get(row.id);
        if (!local) return;
        const patch = {};
        const hours = sharedHours(local.hours_played);
        if (hours !== null && sharedHours(row.hours_played) === null) {
          patch.hours_played = hours;
        }
        const finished = sharedFinishedAt(local.finished_at);
        if (finished && !sharedFinishedAt(row.finished_at)) {
          patch.finished_at = finished;
        }
        if (Object.keys(patch).length) patches.push({ row, patch });
      });
      let patched = 0;
      for (let i = 0; i < patches.length; i += 8) {
        const results = await Promise.allSettled(
          patches.slice(i, i + 8).map(({ row, patch }) => call(
            entryQuery({ owner: me, id: row.id }) +
            '&deleted_at=is.null&visibility=eq.' + row.visibility,
            { method: 'PATCH', body: patch })));
        results.forEach((result, j) => {
          if (result.status === 'fulfilled') patched += 1;
          else console.warn('[community] shared hours backfill row skipped',
            patches[i + j].row.id, result.reason);
        });
      }
      if (patched) {
        console.info('[community] shared hours backfill (018): filled',
          patched, 'already-shared entries');
      }
      return patched;
    })().catch((e) => {
      console.warn('[community] shared hours backfill skipped ' +
        '(run supabase/018_shared_hours.sql if the columns are missing)', e);
      return 0;
    });
    return sharedHoursBackfill;
  }
  /* Kick it at startup when the terms are already accepted, so
     other people see the hours even if this session never opens
     Community; show() awaits the same promise. Without accepted
     terms nothing asks here — opening Community is the moment
     that may ask, exactly like the rest of the feed. */
  if (configured() && load() &&
      (!window.SPTerms || window.SPTerms.accepted())) {
    backfillSharedHours();
  }
  /* Signed media URLs, cached for the session (they live 1h).
     Feed cards load media only near the viewport, so a long feed
     does not sign or download everything up front. */
  const signedCache = new Map();
  function signedMedia(bucket, path) {
    const key = bucket + '/' + path;
    if (!signedCache.has(key)) {
      signedCache.set(key, call('/storage/v1/object/sign/' + bucket + '/' +
        String(path).split('/').map(encodeURIComponent).join('/'),
        { method: 'POST', body: { expiresIn: 3600 } })
        .then((d) => {
          if (!d?.signedURL) throw new Error('Server refused (no signed URL)');
          return cfg.url + '/storage/v1' + d.signedURL;
        })
        .catch((e) => { signedCache.delete(key); throw e; }));
    }
    return signedCache.get(key);
  }
  const whenNearViewport = (node, run) => {
    if (!('IntersectionObserver' in window)) { run(); return; }
    const observer = new IntersectionObserver((hits) => {
      if (hits.some((h) => h.isIntersecting)) { observer.disconnect(); run(); }
    }, { rootMargin: '240px' });
    observer.observe(node);
  };
  /* Undo toast: the delete is already real on the server; Undo is
     a restore, and the 7-day window keeps working after the toast
     is gone (Profile -> Recently deleted). */
  function undoToast(entry, restore) {
    const region = document.getElementById('toastRegion');
    if (!region) return;
    const toast = el('div', '', 'toast toast-undo');
    toast.append(el('span', 'Removed', 'toast-kicker'));
    toast.append(el('span',
      'Removed “' + (entry.game_name || 'that ending') + '” from the community. ' +
      'Your local diary entry stays. Restorable for 7 days in Profile.'));
    const undo = btn('Undo', async () => {
      await setEntryDeleted(entry, null);
      toast.remove();
      restore();
      renderRecentlyDeleted().catch(() => {});
    }, 'post-action toast-undo-btn');
    toast.append(undo);
    region.append(toast);
    /* Exit is the inverse of the entrance, never a vanish. */
    setTimeout(() => {
      toast.classList.add('is-leaving');
      setTimeout(() => toast.remove(), 160);
    }, 12000);
  }

  /* Community clip rule (Dan, 2026-12-26): the FIRST 30 s, 720p,
     compressed to roughly 4 MB — prepared by ffmpeg (bundled with
     the installer; see docs/FFMPEG.md), never the raw local file
     when preparation is possible, so size, codec and game-only
     audio are guaranteed. The full clip stays local. Bucket limit
     is 6 MiB (002_clips.sql), mp4 only; anything over 5 MiB is
     refused here, before upload, instead of failing at the server.

     One exception, also Dan's call: a clip the user attached from
     the PC (filename prefix `attached-`, set by attach_clip_file)
     is their explicit choice. If ffmpeg is missing on this machine
     and that file is already an mp4 within the limit, it uploads
     as-is — whole, even past 30 s — instead of failing. A captured
     clip NEVER uploads raw: it carries Discord/microphone tracks
     that preparation strips, and publishing voices by fallback
     would be a privacy bug, not a convenience. */
  const CLIP_MAX_BYTES = 5 * 1024 * 1024;
  const SHOT_MAX_BYTES = 10 * 1024 * 1024;
  const clipStageError = (stage, message, extra) =>
    Object.assign(new Error(message), { stage, ...(extra || {}) });
  const isAttachedClip = (entry) =>
    /(^|[\\/])attached-/.test(String(entry.clip_path || ''));
  const clipExtension = (entry) =>
    (String(entry.clip_path || '').split('.').pop() || '').toLowerCase();
  async function localBlob(path) {
    const res = await fetch(api.core.convertFileSrc(path), { signal: AbortSignal.timeout(30000) });
    if (!res.ok) throw clipStageError('read', 'the clip file could not be read from disk');
    return res.blob();
  }
  /* Returns { blob, note } — note explains a fallback the user
     should see (uploaded whole because ffmpeg is missing). Throws
     a stage-tagged error naming exactly where it failed. */
  async function clipForShare(entry, progress) {
    progress?.('Preparing clip (first 30s)…');
    let prepareError = null;
    try {
      const path = await Promise.race([
        api.core.invoke('prepare_share_clip', { path: entry.clip_path }),
        new Promise((_, reject) => setTimeout(
          () => reject(clipStageError('prepare', 'clip preparation timed out')), 180000)),
      ]);
      const blob = await localBlob(path);
      if (!blob.size) throw clipStageError('prepare', 'ffmpeg produced an empty share clip');
      if (blob.size > CLIP_MAX_BYTES)
        throw clipStageError('size', 'the prepared clip is still too large (' +
          Math.round(blob.size / 1048576) + ' MB, limit 5 MB)');
      return { blob, note: null };
    } catch (e) {
      prepareError = e;
    }
    const message = String(prepareError?.message || prepareError || '');
    const ffmpegMissing = /could not start ffmpeg/i.test(message);
    if (!ffmpegMissing) {
      throw prepareError?.stage ? prepareError
        : clipStageError('prepare', 'ffmpeg could not compress the clip: ' + message);
    }
    /* ffmpeg absent: attached mp4 within the limit goes as-is. */
    if (!isAttachedClip(entry)) {
      throw clipStageError('prepare',
        'ffmpeg is missing on this PC, so the captured clip cannot be prepared ' +
        '(it is never uploaded raw: it carries Discord/microphone audio). ' +
        'Install ffmpeg (winget install Gyan.FFmpeg) or use the release build, which bundles it');
    }
    if (clipExtension(entry) !== 'mp4') {
      throw clipStageError('prepare',
        'ffmpeg is missing on this PC and this attached clip is .' + clipExtension(entry) +
        ', which the community bucket does not accept (mp4 only). ' +
        'Install ffmpeg (winget install Gyan.FFmpeg) so it can be converted');
    }
    const blob = await localBlob(entry.clip_path);
    if (!blob.size) throw clipStageError('read', 'the attached clip file is empty');
    if (blob.size > CLIP_MAX_BYTES) {
      throw clipStageError('size',
        'ffmpeg is missing on this PC and the attached clip is ' +
        Math.round(blob.size / 1048576) + ' MB, over the 5 MB community limit. ' +
        'Install ffmpeg (winget install Gyan.FFmpeg) so it can be cut to the first 30s and compressed');
    }
    return { blob, note: 'clip uploaded whole as attached (ffmpeg missing here, so no 30s cut)' };
  }
  /* Share, resilient to half-applied migrations (Dan hit an error
     here on 2026-12-26). Failure ladder, in order:
     1. Clip upload fails (bucket missing = 002 not run, ffmpeg
        prepare fails, file too big): share the entry without the
        clip and say so, instead of losing the whole share.
     2. A newer column missing (002/003/006/012/013/017/018 not
        run): strip exactly the named columns and retry, as many
        rounds as the server names them, noting each migration.
        Without `visibility` the entry lands friends-only under
        the base RLS; without hours_played/finished_at (018) it
        shares as before and the note names the file.
     3. Profile row missing (signed up before the trigger, or the
        trigger never landed): try to create it (005 grants this);
        if that is refused too, name the migration to run.
     Returns { clip: bool, visibility: string|null } for the label. */
  const missingColumn = (e, col) =>
    e && (e.code === 'PGRST204' || e.code === '42703') &&
    String(e.serverMessage || '').includes(col);
  /* Discord identity (identify scope only): username, display name
     and avatar URL sync into profiles at sign-in/share time, so an
     avatar change on Discord heals on next login. Degrades to
     username-only before 007_identity_privacy.sql. */
  async function ensureProfile(s) {
    const local = load() || {};
    const identity = {
      username: String(local.username || local.name || 'player').slice(0, 32) || 'player',
      display_name: String(local.name || local.username || 'player').slice(0, 64) || 'player',
      avatar_url: typeof local.avatar === 'string' ? local.avatar.slice(0, 512) : null,
    };
    const found = rows(await call('/rest/v1/profiles?select=id&id=eq.' + encodeURIComponent(s.id)));
    if (found.length) {
      try {
        await call('/rest/v1/profiles?id=eq.' + encodeURIComponent(s.id), { method: 'PATCH', body: identity });
      } catch (e) {
        if (missingColumn(e, 'display_name') || missingColumn(e, 'avatar_url')) {
          await call('/rest/v1/profiles?id=eq.' + encodeURIComponent(s.id),
            { method: 'PATCH', body: { username: identity.username } }).catch(() => {});
        }
      }
      return;
    }
    try {
      await call('/rest/v1/profiles', {
        method: 'POST',
        headers: { Prefer: 'resolution=ignore-duplicates' },
        body: { id: s.id, ...identity },
      });
    } catch (e) {
      if (missingColumn(e, 'display_name') || missingColumn(e, 'avatar_url')) {
        await call('/rest/v1/profiles', {
          method: 'POST',
          headers: { Prefer: 'resolution=ignore-duplicates' },
          body: { id: s.id, username: identity.username },
        }).catch(() => { throw new Error('Your community profile is missing. Run migration 005_profile_favorites.sql in the Supabase SQL editor, then share again.'); });
        return;
      }
      console.warn('[community] profile create refused', e);
      throw new Error('Your community profile is missing. Run migration 005_profile_favorites.sql in the Supabase SQL editor, then share again.');
    }
  }
  /* Avatar: Discord CDN image, square with the system notch (the
     design system allows circles for avatars, but square+notch is
     the Hundy signature; documented in DESIGN-SYSTEM.md).
     Broken/expired URL falls back to a monogram slab. */
  function avatarEl(profile, cls) {
    const wrap = el('span', '', 'avatar ' + (cls || ''));
    const label = String(profile?.display_name || profile?.username || 'player');
    const mono = el('span', (label.match(/\p{L}/u)?.[0] || 'P').toUpperCase(), 'avatar-mono');
    wrap.append(mono);
    const avatarUrl = okImage(profile?.avatar_url, AVATAR_HOSTS);
    if (avatarUrl) {
      const img = el('img', '', 'avatar-img');
      img.alt = '';
      img.loading = 'lazy';
      img.referrerPolicy = 'no-referrer';
      img.onerror = () => img.remove();
      img.src = avatarUrl;
      wrap.append(img);
    }
    return wrap;
  }
  const relativeTime = (iso) => {
    const t = Date.parse(iso || '');
    if (!Number.isFinite(t)) return '';
    const mins = Math.max(0, Math.round((Date.now() - t) / 60000));
    if (mins < 1) return 'just now';
    if (mins < 60) return mins + 'm ago';
    const hours = Math.round(mins / 60);
    if (hours < 24) return hours + 'h ago';
    const days = Math.round(hours / 24);
    if (days < 30) return days + 'd ago';
    return new Date(t).toLocaleDateString(window.SPI18n ? window.SPI18n.locale() : undefined);
  };
  async function share(entry, spoiler, visibility, onProgress, signal) {
    const progress = (t) => { try { onProgress?.(t); } catch { /* label only */ } };
    const s = await session();
    await purgeExpiredMine(entry.id);
    await ensureProfile(s);
    let clipPath = null, clipNote = null;
    if (entry.clip_path) {
      try {
        const { blob, note } = await clipForShare(entry, progress);
        if (signal?.aborted) throw new Error('share cancelled');
        progress('Uploading clip…');
        clipPath = s.id + '/' + entry.id.replace(/[^\w-]/g, '_') + '.mp4';
        try {
          await call('/storage/v1/object/clips/' + clipPath, {
            method: 'POST', raw: blob, signal, headers: { 'Content-Type': 'video/mp4', 'x-upsert': 'true' },
          });
        } catch (e) {
          /* Name the upload stage and the server's answer. A missing
             bucket (002 not run) and a policy refusal look different
             and need different fixes; neither is "something failed". */
          const server = String(e.serverMessage || '');
          if (/bucket not found/i.test(server) || e.status === 404)
            throw clipStageError('upload',
              'clip upload refused: the clips bucket does not exist yet (run supabase/002_clips.sql)', e);
          if (e.status === 403 || /row-level security|policy/i.test(server))
            throw clipStageError('upload',
              'clip upload refused by storage policy (403). Check the clips policies in supabase/002_clips.sql', e);
          if (e.status === 413 || /too large|payload/i.test(server))
            throw clipStageError('upload',
              'clip upload refused: file over the bucket size limit (6 MiB in supabase/002_clips.sql)', e);
          if (e.status)
            throw clipStageError('upload',
              'clip upload refused by the server (' + (e.code || e.status) + ')' +
              (server ? ': ' + server : ''), e);
          throw clipStageError('upload', 'clip upload did not reach the server: ' + e.message, e);
        }
        if (note) clipNote = note;
      } catch (e) {
        if (signal?.aborted) throw new Error('share cancelled');
        console.warn('[community] clip failed at stage', e.stage || '?', e);
        clipPath = null;
        clipNote = e.message || 'the clip could not be uploaded';
      }
    }
    let shotPath = null, shotNote = null;
    if (entry.screenshot_path) {
      try {
        const ext = (entry.screenshot_path.split('.').pop() || 'jpg').toLowerCase();
        const mime = ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg';
        shotPath = s.id + '/' + entry.id.replace(/[^\w-]/g, '_') + '.' + (ext === 'jpeg' ? 'jpg' : ext);
        progress('Uploading screenshot…');
        const blob = await (await fetch(api.core.convertFileSrc(entry.screenshot_path), { signal: AbortSignal.timeout(30000) })).blob();
        if (!blob.size || blob.size > SHOT_MAX_BYTES) throw new Error('screenshot too large to share');
        await call('/storage/v1/object/screenshots/' + shotPath, {
          method: 'POST', raw: blob, signal, headers: { 'Content-Type': mime, 'x-upsert': 'true' },
        });
      } catch (e) {
        if (signal?.aborted) throw new Error('share cancelled');
        console.warn('[community] screenshot upload failed, sharing without it', e);
        shotPath = null;
        shotNote = 'screenshot upload failed (' + (e.code || e.status || e.message) +
          '); it stayed local — check supabase/006_screenshots.sql';
      }
    }
    const external = window.SPMedia?.parse(entry.external_media_url);
    const body = { owner: s.id, id: entry.id, appid: steamId(entry),
      steam_appid: steamId(entry), game_name: entry.game_name,
      rating: entry.rating, review: (entry.review || '').slice(0, 280), spoiler,
      visibility: visibility || 'friends', clip_path: clipPath,
      screenshot_path: shotPath,
      platform: entry.platform ? String(entry.platform).slice(0, 60) : null,
      igdb_id: igdbId(entry.igdb_id),
      cover_url: okImage(entry.cover_url, COVER_HOSTS),
      external_media_url: external ? external.url : null,
      external_media_kind: external ? external.kind : null,
      /* Hours + finished date ride the same explicit share, under
         the same visibility/RLS as the rest of the row (018).
         Private entries never reach share() at all. */
      hours_played: sharedHours(entry.hours_played),
      finished_at: sharedFinishedAt(entry.finished_at),
      updated_at: new Date().toISOString(), deleted_at: null };
    progress('Posting…');
    const post = (payload) => call('/rest/v1/entries?on_conflict=owner,id', {
      method: 'POST', headers: { Prefer: 'resolution=merge-duplicates' }, body: payload,
    });
    /* Missing-column ladder: strip exactly the columns the server
       names and retry, round after round (PostgREST names one at
       a time, so 018 missing on top of 013 missing used to kill
       the retry). The share itself must not die on a migration
       the user has not run yet; each stripped group names its
       file in the note. */
    const columnMigration = {
      clip_path: '002_clips.sql',
      visibility: '003_public_feed.sql',
      screenshot_path: '006_screenshots.sql',
      external_media_url: '012_discord_bot_media.sql',
      external_media_kind: '012_discord_bot_media.sql',
      platform: '012_discord_bot_media.sql',
      igdb_id: '013_game_page.sql',
      cover_url: '013_game_page.sql',
      steam_appid: '017_unified_game_identity.sql',
      hours_played: '018_shared_hours.sql',
      finished_at: '018_shared_hours.sql',
    };
    const payload = { ...body };
    const stripped = [];
    for (;;) {
      try {
        await post(payload);
        break;
      } catch (e) {
        const missing = Object.keys(columnMigration).filter((col) =>
          col in payload && (missingColumn(e, col) ||
            ((e.code === 'PGRST204' || e.code === '42703') &&
              String(e.serverMessage || '').includes(col))));
        if (!missing.length) {
          if (e.code === '23503') {
            throw new Error('Your community profile is missing. Run migration 005_profile_favorites.sql in the Supabase SQL editor, then share again.');
          }
          if (e.status) throw clipStageError('post',
            'posting the entry was refused by the server (' + (e.code || e.status) + ')' +
            (e.serverMessage ? ': ' + e.serverMessage : ''), e);
          throw clipStageError('post', 'posting the entry did not reach the server: ' + e.message, e);
        }
        missing.forEach((col) => { delete payload[col]; stripped.push(col); });
      }
    }
    renderRecentlyDeleted().catch(() => {});
    const notes = [clipNote || shotNote];
    if (stripped.includes('clip_path')) {
      notes.push('clip storage is not set up yet (supabase/002_clips.sql)');
    }
    if (stripped.includes('screenshot_path')) {
      notes.push('the screenshot stayed local (supabase/006_screenshots.sql)');
    }
    const sharedWithout = (cols, files) => {
      const named = cols.filter((col) => stripped.includes(col));
      if (named.length) {
        notes.push('shared without ' + named.join('/') +
          ' (run ' + files + ')');
      }
    };
    sharedWithout(['external_media_url', 'external_media_kind', 'platform'],
      'supabase/012_discord_bot_media.sql');
    sharedWithout(['igdb_id', 'cover_url'],
      'supabase/013_game_page.sql');
    sharedWithout(['steam_appid'],
      'supabase/017_unified_game_identity.sql');
    sharedWithout(['hours_played', 'finished_at'],
      'supabase/018_shared_hours.sql');
    return {
      clip: Boolean(clipPath) && 'clip_path' in payload,
      screenshot: Boolean(shotPath) && 'screenshot_path' in payload,
      visibility: 'visibility' in payload ? body.visibility : null,
      clipNote: notes.filter(Boolean).join('; ') || null,
      ...('visibility' in payload ? {} : {
        note: 'public feed is not set up yet (supabase/003_public_feed.sql), so this went to friends only',
      }),
    };
  }
  async function toDiscord(entry) {
    const hook = localStorage.getItem('hundy.webhook') || '';
    if (!hook.startsWith('https://discord.com/api/webhooks/')) throw new Error('Add a webhook in Friends');
    const form = new FormData();
    form.append('payload_json', JSON.stringify({ content: entry.game_name + ': ' + entry.rating + '/10', allowed_mentions: { parse: [] } }));
    if (entry.clip_path) form.append('files[0]', (await clipForShare(entry)).blob, 'ending.mp4'); // same first-30s prepared clip (attached-mp4 fallback included)
    const res = await fetch(hook, { method: 'POST', body: form, signal: AbortSignal.timeout(30000) })
      .catch(() => { throw new Error('Network unreachable while sending to Discord.'); });
    if (!res.ok) throw new Error('Discord refused (' + res.status + ')');
  }

  /* actions inside the entry panel */
  const readonly = $('detailReadonly'), overlay = $('detailOverlay');
  const current = async () => {
    const entry = rows(await api.core.invoke('list_entries')).find((e) => e.id === overlay.dataset.entryId);
    if (!entry) throw new Error('That entry is no longer in the diary.');
    return entry;
  };
  const bar = el('div', '', 'share-bar'), spoiler = el('input'), label = el('label', ' Spoiler');
  spoiler.type = 'checkbox';
  spoiler.checked = true;
  label.prepend(spoiler);
  /* Two known audiences = visible options, not a select (design
     system status-picker rule). Radio semantics, checkbox face. */
  const audience = el('div', '', 'status-picker audience-picker');
  audience.setAttribute('role', 'radiogroup');
  audience.setAttribute('aria-label', 'Who can see this');
  [['friends', 'Friends'], ['public', 'Community']].forEach(([value, text]) => {
    const option = el('label', '', 'status-option');
    const input = el('input');
    input.type = 'radio'; input.name = 'shareAudience'; input.value = value;
    input.checked = value === 'friends';
    const box = el('span', '', 'status-box'); box.setAttribute('aria-hidden', 'true');
    option.append(input, box, el('span', text, 'status-name'));
    audience.append(option);
  });
  Object.defineProperty(audience, 'value', {
    get() {
      const checked = audience.querySelector('input:checked');
      return checked ? checked.value : 'friends';
    },
    set(value) {
      audience.querySelectorAll('input').forEach((input) => {
        input.checked = input.value === value;
      });
    },
  });
  const cancelButton = btn('Cancel', async () => { shareAbort?.abort(); }, 'btn btn-ghost share-cancel');
  cancelButton.hidden = true;
  let shareAbort = null;
  const shareButton = btn('Share', async (b) => {
    b.textContent = 'Sending…';
    shareAbort = new AbortController();
    cancelButton.hidden = false;
    try {
    const entry = await current();
    const result = await share(entry, spoiler.checked, audience.value,
      (t) => { b.textContent = t; }, shareAbort.signal);
    window.SPAnalytics?.track('clip_shared', { audience: audience.value, destination: 'community', has_clip: result.clip, has_screenshot: Boolean(result.screenshot) });
    window.SPDiscordBot?.notify({ entry_id: entry.id, title: entry.game_name,
      rating: entry.rating, review_excerpt: (entry.review || '').slice(0, 280),
      cover_url: entry.cover_url || null,
      external_media_url: entry.external_media_url || null,
      platform: entry.platform || null, audience: audience.value });
    b.textContent = result.note
      ? 'Shared — ' + result.note
      : (result.visibility === 'public' ? 'Shared publicly' : 'Shared with friends') +
        (entry.clip_path && !result.clip
          ? ' (without clip: ' + (result.clipNote || 'upload failed') + ')'
          : result.clipNote ? ' (' + result.clipNote + ')' : '');
    } catch (e) {
      if (shareAbort?.signal.aborted) { b.textContent = 'Share cancelled'; return; }
      throw e;
    } finally { cancelButton.hidden = true; shareAbort = null; }
  });
  const discordButton = btn('Send to Discord', async (b) => {
    b.textContent = 'Sending…';
    const entry = await current();
    await toDiscord(entry);
    window.SPAnalytics?.track('clip_shared', { audience: 'friends', destination: 'discord', has_clip: Boolean(entry.clip_path) });
    b.textContent = 'Sent';
  });
  const gamePageButton = btn('Game page', async () => {
    /* Always opens the page: without an IGDB match the page
       itself explains why there is no aggregate yet and how to
       get one, instead of a transient button label that reads
       as a dead click. */
    await openGamePage(await current());
  });
  bar.append(audience, shareButton, cancelButton, discordButton, gamePageButton, label);
  /* Fixed footer slot (Dan, 2026-12-29): actions reachable
     without scrolling to the end of a long review. */
  (document.getElementById('detailShareSlot') || readonly).append(bar);
  /* Default audience (Settings): community preselects Community,
     friends preselects Friends, offline preselects Friends for the
     manual override — the default governs auto-posting, it never
     forbids an explicit share. */
  let defaultAudience = 'friends';
  const applyDefaultAudience = () => {
    audience.value = defaultAudience === 'community' ? 'public' : 'friends';
  };
  const readSettings = async () => {
    try { return await api.core.invoke('get_settings'); } catch { return null; }
  };
  readSettings().then((st) => {
    if (st?.share_audience) { defaultAudience = st.share_audience; applyDefaultAudience(); }
  });
  new MutationObserver(() => {
    shareButton.textContent = 'Share'; applyDefaultAudience();
    discordButton.textContent = 'Send to Discord';
    spoiler.checked = true;
  }).observe(overlay, { attributeFilter: ['data-entry-id'] });

  /* One-time audience question + auto-share. Moment chosen: right
     after the first completed save while signed in — the user just
     finished a game, sharing is on their mind, and nothing blocks:
     a quiet bar with three visible options, dismissible by ignoring
     it (it asks again next save until answered, never mid-game).
     Until answered, nothing auto-posts. */
  let askBar = null;
  async function saveAudienceChoice(choice, entry) {
    const st = await readSettings();
    if (!st) return;
    await api.core.invoke('set_settings', {
      settings: { ...st, share_audience: choice, share_audience_asked: true },
    });
    defaultAudience = choice;
    applyDefaultAudience();
    window.SPAnalytics?.track('settings_changed', { setting: 'share_audience' });
    if (askBar) { askBar.remove(); askBar = null; }
    if (choice !== 'offline' && entry) {
      const result = await share(entry, true, choice === 'community' ? 'public' : 'friends');
      window.SPAnalytics?.track('clip_shared', {
        audience: choice === 'community' ? 'public' : 'friends',
        destination: 'community', has_clip: result.clip,
      });
      window.SPDiscordBot?.notify({ entry_id: entry.id, title: entry.game_name,
        rating: entry.rating, cover_url: entry.cover_url || null,
        external_media_url: entry.external_media_url || null,
        platform: entry.platform || null,
        audience: choice === 'community' ? 'public' : 'friends' });
    }
  }
  function askAudience(entry) {
    if (askBar) return;
    askBar = el('div', '', 'audience-ask');
    askBar.setAttribute('role', 'group');
    askBar.setAttribute('aria-label', 'Default sharing audience');
    askBar.append(el('p', 'Nice ending. By default, where should finished games post? You can change this in Settings, and override it per entry.'));
    const row = el('div', '', 'audience-ask-row');
    [['community', 'Community'], ['friends', 'Friends only'], ['offline', 'Offline only']].forEach(([value, text]) => {
      row.append(btn(text, async () => { await saveAudienceChoice(value, entry); }));
    });
    row.append(btn('Not now', () => { askBar.remove(); askBar = null; }, 'btn btn-ghost'));
    askBar.append(row);
    document.body.append(askBar);
  }
  /* Log/edit panel audience (Dan, 2026-12-29): the panel's
     Private/Friends/Community seg is real. Edit re-shares with
     the chosen audience + spoiler; Private unshares the row. */
  async function unshare(entry) {
    if (!configured() || !load()) return;
    const s = await session();
    await call('/rest/v1/entries?owner=eq.' + encodeURIComponent(s.id) +
      '&id=eq.' + encodeURIComponent(entry.id), { method: 'DELETE' });
  }
  window.SPCommunityShare = {
    share: async (entry, spoiler, audience) => {
      if (!configured() || !load()) return null;
      const result = await share(entry, spoiler,
        audience === 'public' ? 'public' : 'friends');
      window.SPAnalytics?.track('clip_shared', {
        audience: audience === 'public' ? 'public' : 'friends',
        destination: 'community', has_clip: result.clip,
      });
      window.SPDiscordBot?.notify({ entry_id: entry.id,
        title: entry.game_name, rating: entry.rating,
        review_excerpt: (entry.review || '').slice(0, 280),
        cover_url: entry.cover_url || null,
        external_media_url: entry.external_media_url || null,
        platform: entry.platform || null,
        audience: audience === 'public' ? 'public' : 'friends' });
      return result;
    },
    unshare,
  };
  const eventApi = api.event;
  if (eventApi?.listen) {
    eventApi.listen('hundy://entry-saved', async (event) => {
      const entryId = event?.payload?.entry_id;
      if (!entryId || !configured() || !load()) return;
      const st = await readSettings();
      if (!st) return;
      defaultAudience = st.share_audience || 'friends';
      const entry = rows(await api.core.invoke('list_entries')).find((e) => e.id === entryId);
      if (!entry) return;
      /* One-shot intent from the log panel (audience + spoiler
         chosen there) beats the settings default and the ask. */
      let pending = null;
      try {
        pending = JSON.parse(localStorage.getItem('hundy.pendingShare'));
        if (pending && (pending.game_name !== entry.game_name ||
            Date.now() - pending.at > 10 * 60000)) pending = null;
        if (pending) localStorage.removeItem('hundy.pendingShare');
      } catch { pending = null; }
      if (pending) {
        if (pending.audience === 'private') return;
        try {
          const result = await share(entry, pending.spoiler !== false,
            pending.audience === 'public' ? 'public' : 'friends');
          window.SPAnalytics?.track('clip_shared', {
            audience: pending.audience === 'public' ? 'public' : 'friends',
            destination: 'community', has_clip: result.clip,
          });
          window.SPDiscordBot?.notify({ entry_id: entry.id,
            title: entry.game_name, rating: entry.rating,
            review_excerpt: (entry.review || '').slice(0, 280),
            cover_url: entry.cover_url || null,
            external_media_url: entry.external_media_url || null,
            platform: entry.platform || null,
            audience: pending.audience === 'public' ? 'public' : 'friends' });
        } catch (e) { console.warn('[community] panel share failed (manual share still works)', e); }
        return;
      }
      if (!st.share_audience_asked) { askAudience(entry); return; }
      if (st.share_audience === 'offline') return;
      try {
        const result = await share(entry, true, st.share_audience === 'community' ? 'public' : 'friends');
        window.SPAnalytics?.track('clip_shared', {
          audience: st.share_audience === 'community' ? 'public' : 'friends',
          destination: 'community', has_clip: result.clip,
        });
        window.SPDiscordBot?.notify({ entry_id: entry.id, title: entry.game_name,
          rating: entry.rating, cover_url: entry.cover_url || null,
          external_media_url: entry.external_media_url || null,
          platform: entry.platform || null,
          audience: st.share_audience === 'community' ? 'public' : 'friends' });
        console.info('[community] auto-shared', entryId, result);
      } catch (e) { console.warn('[community] auto-share failed (manual share still works)', e); }
    }).catch(() => {});
    eventApi.listen('hundy://settings-changed', (event) => {
      const st = event?.payload;
      if (st?.share_audience) { defaultAudience = st.share_audience; applyDefaultAudience(); }
    }).catch(() => {});
  }

  /* Top 10 sync (005): app.js announces favorite changes; we mirror
     them so other people can inspect the profile. No migration or
     no session = silent no-op, local Top 10 keeps working. */
  async function syncFavorites(favorites) {
    if (!configured() || !load()) return;
    try {
      const s = await session();
      await ensureProfile(s);
      await call('/rest/v1/profile_favorites?owner=eq.' + encodeURIComponent(s.id), { method: 'DELETE' });
      if (favorites.length) {
        const favRows = favorites.slice(0, 10).map((e, i) => ({
          owner: s.id, entry_id: e.id, position: i,
          game_name: e.game_name, appid: steamId(e),
          steam_appid: steamId(e),
          cover_url: okImage(e.cover_url, COVER_HOSTS), rating: e.rating,
          igdb_id: igdbId(e.igdb_id),
          updated_at: new Date().toISOString(),
        }));
        const postRows = async (rowsToPost) => {
          try {
            await call('/rest/v1/profile_favorites',
              { method: 'POST', body: rowsToPost });
          } catch (e) {
            if (!missingColumn(e, 'igdb_id') &&
                !missingColumn(e, 'steam_appid')) throw e;
            await call('/rest/v1/profile_favorites', {
              method: 'POST',
              body: rowsToPost.map(
                ({ igdb_id, steam_appid, ...rest }) => rest),
            });
          }
        };
        try {
          await postRows(favRows);
        } catch (e) {
          /* 015_top_ten_favorites.sql not run yet: the position
             check still caps at 4. The delete above already
             cleared the synced set, so re-post the first four
             instead of losing the synced favorites; pins 5-10
             stay local until the migration runs. */
          if (favRows.length <= 4) throw e;
          console.warn('[community] Top 10 sync needs supabase/015_top_ten_favorites.sql; synced first 4', e);
          await postRows(favRows.slice(0, 4));
        }
      }
    } catch (e) { console.warn('[community] favorites sync skipped (005 migration?)', e); }
  }
  document.addEventListener('hundy:favorites-changed', (e) => {
    syncFavorites(Array.isArray(e.detail) ? e.detail : []);
  });

  /* Own-profile counters (prototype: Finished / On shelf / Kudos /
     Friends). Kudos received and accepted friends come from the
     server; any failure degrades that counter to an honest dash
     in app.js instead of inventing a number. Terms are never
     prompted from the Profile render -- unaccepted means nulls. */
  window.SPProfileCounts = async () => {
    if (!configured() || !load() || (window.SPTerms && !window.SPTerms.accepted())) {
      return { kudos: null, friends: null };
    }
    const me = (await session()).id;
    const [links, kudos] = await Promise.allSettled([
      call('/rest/v1/friendships?select=requester,addressee,status&status=eq.accepted')
        .then(rows),
      call('/rest/v1/kudos?select=entry_id&entry_owner=eq.' +
        encodeURIComponent(me) + '&limit=1000').then(rows),
    ]);
    return {
      friends: links.status === 'fulfilled'
        ? links.value.filter((l) => l.requester === me || l.addressee === me).length
        : null,
      kudos: kudos.status === 'fulfilled' ? kudos.value.length : null,
    };
  };

  /* Two surfaces (Dan, 2026-12-26): Community = public feed from
     everyone who chose to post publicly; Friends = accepted friends
     only, plus friend-code management. Sharing defaults to friends. */
  const tabs = document.querySelector('.tabs'), main = document.querySelector('main');
  if (!tabs || !main) return;
  const view = el('section', '', 'community');
  view.id = 'communityView';
  view.hidden = true;
  main.append(view);
  let mode = 'community'; // 'community' | 'friends'
  /* Navigation origin for the game page (Dan, 2026-12-29):
     Back returns to the tab/screen it was opened from -- Diary,
     Discover, Shelf, a profile, the feed -- with scroll, never
     always Community. communityScreen remembers which community
     surface is up; navOrigin snapshots the visible section. */
  let communityScreen = { kind: 'feed' };
  let navOrigin = null;
  let onGamePage = false;
  let gamePageState = null; // {steam, id, setShelf(status)}
  const captureOrigin = () => {
    const scroll = main.scrollTop;
    if (!view.hidden) {
      return { kind: 'community', mode, screen: communityScreen, scroll };
    }
    const section = [...main.children].find((sec) => !sec.hidden);
    const tab = tabs.querySelector('.tab-button.is-active');
    return { kind: 'app', sectionId: section?.id || null,
      view: tab?.dataset.view || null, scroll };
  };
  const goBack = async () => {
    const origin = navOrigin;
    navOrigin = null;
    onGamePage = false;
    view.classList.remove('is-game-page');
    gamePageState = null;
    if (!origin || origin.kind === 'community') {
      if (origin) mode = origin.mode;
      markTab(mode === 'friends' ? tabFriends : tabCommunity);
      await show(origin?.screen?.kind === 'profile'
        ? origin.screen.owner : undefined);
      main.scrollTo(0, origin?.scroll || 0);
      return;
    }
    view.hidden = true;
    if (origin.view) {
      document.dispatchEvent(new CustomEvent('hundy:return-to-view', {
        detail: { view: origin.view, scroll: origin.scroll },
      }));
    } else {
      [...main.children].forEach((sec) =>
        (sec.hidden = sec.id !== origin.sectionId));
      markTab(null);
      main.scrollTo(0, origin.scroll || 0);
    }
  };
  const tabCommunity = el('button', 'Community', 'tab-button');
  const tabFriends = el('button', 'Friends', 'tab-button');
  tabCommunity.dataset.view = 'community';
  tabFriends.dataset.view = 'friends';
  [tabCommunity, tabFriends].forEach((t) => {
    t.type = 'button';
    t.setAttribute('aria-selected', 'false');
    tabs.insertBefore(t, tabs.lastElementChild);
  });
  /* Friends is account-only (Dan, 2026-12-29): signed out the
     sidebar item does not exist; Community stays, it can be
     peeked without an account. Signed in, Friends carries a
     quiet "New" badge until its page is opened for the first
     time -- seen is remembered per account on this installation
     (JWT subject), so it never comes back for that account here,
     and a different account signing in gets its own first look. */
  const friendsNew = el('span', 'New', 'tab-new');
  friendsNew.hidden = true;
  tabFriends.append(friendsNew);
  const friendsSeenKey = () => {
    const s = load();
    if (!s) return null;
    let id = null;
    try {
      const claims = JSON.parse(atob(s.access.split('.')[1]
        .replace(/-/g, '+').replace(/_/g, '/')));
      if (claims.sub) id = String(claims.sub);
    } catch { /* fall back to the handle below */ }
    id = id || s.username || s.name || null;
    return id ? 'hundy.friends-seen.' + id : null;
  };
  const markFriendsSeen = () => {
    friendsNew.hidden = true;
    const key = friendsSeenKey();
    if (key) {
      try { localStorage.setItem(key, '1'); } catch { /* badge only */ }
    }
  };
  /* One selected sidebar item, ever: class and aria-selected are
     set together on every tab. Painting selection from a stale
     aria-selected was the double-highlight bug (Dan, 2026-12-28:
     Community + Settings both marked). */
  const markTab = (current) => {
    tabs.querySelectorAll('.tab-button').forEach((t) => {
      const active = t === current;
      t.classList.toggle('is-active', active);
      t.setAttribute('aria-selected', String(active));
    });
  };
  const open = (which) => {
    mode = which;
    view.classList.remove('is-game-page');
    communityScreen = { kind: 'feed' };
    onGamePage = false;
    gamePageState = null;
    if (which === 'friends' && load()) markFriendsSeen();
    /* Leaving Profile for the feed clears the user card's
       active state (Profile has no sidebar item; the card is
       its door and its indicator). */
    const userCard = document.getElementById('sidebarUser');
    userCard?.classList.remove('is-active');
    userCard?.removeAttribute('aria-current');
    window.SPAnalytics?.track('community_feed_viewed', { feed: which, configured: configured() });
    [...main.children].forEach((sec) => (sec.hidden = sec !== view));
    markTab(which === 'friends' ? tabFriends : tabCommunity);
    show().catch((e) => console.warn('[community]', e));
  };
  tabCommunity.onclick = () => open('community');
  tabFriends.onclick = () => open('friends');
  /* Login/logout repaint the sidebar in place, no restart.
     Logging out while Friends is up lands on Community, the
     surface that stays peekable signed out. */
  const syncFriendsTab = () => {
    const signedIn = Boolean(load());
    tabFriends.hidden = !signedIn;
    if (!signedIn) {
      friendsNew.hidden = true;
      if (mode === 'friends' && !view.hidden) open('community');
      return;
    }
    let seen = false;
    const key = friendsSeenKey();
    try { seen = Boolean(key && localStorage.getItem(key) === '1'); }
    catch { seen = false; }
    friendsNew.hidden = seen;
  };
  document.addEventListener('hundy:session-changed', syncFriendsTab);
  /* Shelf is the single status source: a Move on the Shelf or a
     Want toggle on Discover repaints the open game page marks. */
  document.addEventListener('hundy:shelf-changed', (event) => {
    if (!onGamePage || !gamePageState) return;
    const items = event.detail?.items || [];
    const item = items.find((x) =>
      (gamePageState.steam && Number(x.steam_appid ?? x.appid) ===
        gamePageState.steam) ||
      (gamePageState.id && Number(x.igdb_id) === gamePageState.id));
    gamePageState.setShelf(item ? item.shelf_status : null);
  });
  syncFriendsTab();
  tabs.addEventListener('click', (e) => {
    const picked = e.target.closest('.tab-button');
    if (picked && picked !== tabCommunity && picked !== tabFriends) {
      view.hidden = true;
      onGamePage = false;
      gamePageState = null;
      navOrigin = null;
      markTab(picked);
    }
  });

  const note = (...lines) => {
    const box = el('div', '', 'community-note');
    lines.forEach((line) => box.append(el('p', line)));
    return box;
  };

  /* Feed card, media first (Dan, 2026-12-26: "o clipe poderia
     aparecer de cara"). Author row with avatar, Anton title, then
     the media slab: screenshot straight in, clip with poster frame
     (the screenshot when both exist) in the shared player. No
     autoplay on load — media signs/loads near the viewport, and a
     muted hover preview runs only with a fine pointer and no
     reduced-motion preference; click plays with sound. Score is
     reactive over the media. Spoiler blurs media + review and
     does not even load the media until revealed. */
  /* Unfriend, block, report: every destructive step asks once more. */
  function confirmBtn(label, run, cls) {
    let armed = false;
    const b = btn(label, async () => {
      if (!armed) {
        armed = true;
        b.textContent = 'Confirm: ' + label.toLowerCase() + '?';
        setTimeout(() => { armed = false; b.textContent = label; }, 4000);
        return;
      }
      armed = false;
      await run(b);
    }, cls);
    return b;
  }
  function safety(userId, entryId, isFriend) {
    const box = el('div', '', 'safety'), form = el('div', '', 'safety');
    const reason = el('input');
    reason.placeholder = 'What is wrong? (3 to 500 characters)';
    reason.maxLength = 500;
    form.hidden = true;
    form.append(reason, btn('Send report', async (b) => {
      if (reason.value.trim().length < 3) return reason.focus();
      try {
        await call('/rest/v1/reports', { method: 'POST',
          body: { target: userId, entry_id: entryId || '', reason: reason.value.trim() } });
        b.textContent = 'Reported';
        if (!b.dataset.reported) {
          b.dataset.reported = '1';
          window.SPAnalytics?.track('user_reported');
        }
      } catch (e) {
        b.textContent = 'Not sent (already reported?)';
      }
    }, 'post-action'));
    if (isFriend) box.append(confirmBtn('Remove friend', async () => {
      const id = encodeURIComponent(userId);
      await call('/rest/v1/friendships?or=(requester.eq.' + id + ',addressee.eq.' + id + ')', { method: 'DELETE' });
      await show();
    }, 'post-action'));
    box.append(btn('Report', () => { form.hidden = !form.hidden; reason.focus(); }, 'post-action'),
      confirmBtn('Block', async () => {
        await call('/rest/v1/blocks', { method: 'POST', body: { blocked: userId } });
        window.SPAnalytics?.track('user_blocked');
        await show();
      }, 'post-action post-delete'), form);
    return box;
  }

  function post(entry, ctx) {
    const card = el('article', '', 'post');
    const author = entry.profiles || {};
    const authorName = author.display_name || author.username || 'player';

    card.dataset.kind = entry.clip_path || entry.external_media_url ? 'clips' : 'reviews';
    card.dataset.review = entry.review ? '1' : '';
    card.dataset.eleven = Number(entry.rating) >= 11 ? '1' : '';
    const head = el('div', '', 'post-head feed-who');
    const who = btn(authorName, () => show(entry.owner), 'post-who');
    const nameBlock = el('span', '', 'feed-name-block');
    nameBlock.append(who, el('span',
      (author.username ? '@' + author.username + ' · ' : '') +
      (entry.owner === ctx?.me ? 'you · finished' : 'finished') +
      (hoursText(entry.hours_played)
        ? ' · ' + hoursText(entry.hours_played) : ''), 'feed-sub'));
    const when = el('span', '', 'feed-when');
    if (Number(entry.rating) >= 11) when.append(el('span', '11', 'feed-eleven'));
    when.append(el('span', relativeTime(entry.updated_at)));
    head.append(avatarEl(author), nameBlock, when);
    card.append(head);

    const media = el('div', '', 'post-media');
    const score = el('div', '', 'post-score' + (Number(entry.rating) === 11 ? ' is-eleven' : ''));
    const value = Number(entry.rating);
    score.textContent = Number.isFinite(value) ? String(value) : '–';
    score.setAttribute('aria-label', 'Score ' + (Number.isFinite(value) ? value : 'unknown') + ' of 10');
    const mediaKind = entry.clip_path && entry.screenshot_path ? 'Clip + print'
      : entry.clip_path ? 'Ending clip'
      : entry.external_media_url ? 'Clip link'
      : entry.screenshot_path ? 'Print' : 'No media';
    const kind = el('span', mediaKind, 'post-media-kind');
    kind.hidden = true;
    /* Prototype card: art host under a fixed overlay -- ghost
       initial, scrim, 'You finished' + Anton title over the art,
       white score slab bottom-right, play chip top-left. */
    const art = el('div', '', 'post-media-art');
    art.append(el('div', '', 'post-media-slab'));
    const ghost = el('span',
      ((entry.game_name || '').match(/\p{L}/u)?.[0] || 'S').toUpperCase(),
      'post-media-ghost');
    ghost.setAttribute('aria-hidden', 'true');
    const copy = el('div', '', 'post-media-copy');
    copy.append(el('span', 'You finished', 'post-media-kicker'),
      el('h3', entry.game_name || 'Untitled game', 'post-game'));
    let chip = null;
    let pendingPlay = false;
    if (entry.clip_path) {
      chip = el('button', '', 'post-play-chip');
      chip.type = 'button';
      chip.append(el('span', '', 'post-play-tri'),
        el('span', 'Watch ending', 'post-play-label'));
      chip.onclick = () => {
        const video = art.querySelector('video');
        if (!video || !video.src) { pendingPlay = true; loadMedia(); return; }
        if (video.paused) { video.muted = false; video.loop = false; video.play(); }
        else video.pause();
      };
    }
    media.append(art, ghost, copy, score);
    if (chip) media.append(chip);
    let revealed = !entry.spoiler;

    const loadMedia = () => {
      if (!revealed || media.dataset.loaded) return;
      media.dataset.loaded = '1';
      media.classList.add('is-loading');
      const fail = () => {
        media.classList.remove('is-loading');
        art.replaceChildren(el('p', 'Media could not load.', 'post-media-note'),
          btn('Retry', () => { delete media.dataset.loaded; loadMedia(); }, 'post-action'));
      };
      if (entry.clip_path) {
        const video = el('video');
        video.preload = 'metadata';
        video.muted = true;
        video.playsInline = true;
        video.loop = true;
        video.setAttribute('aria-label', 'Ending clip of ' + (entry.game_name || 'this game'));
        art.replaceChildren(video);
        Promise.all([
          signedMedia('clips', entry.clip_path),
          entry.screenshot_path
            ? signedMedia('screenshots', entry.screenshot_path).catch(() => null)
            : Promise.resolve(null),
        ]).then(([clipUrl, shotUrl]) => {
          if (shotUrl) video.poster = shotUrl;
          video.src = clipUrl;
          video.addEventListener('loadedmetadata', () => {
            const label = chip?.querySelector('.post-play-label');
            if (label && Number.isFinite(video.duration)) {
              const m = Math.floor(video.duration / 60);
              const sec = String(Math.floor(video.duration % 60)).padStart(2, '0');
              label.textContent = 'Watch ending · ' + m + ':' + sec;
            }
            if (pendingPlay) { pendingPlay = false; video.muted = false; video.play(); }
          });
          media.classList.remove('is-loading');
          const box = window.SPPlayer?.enhance(video, { scoreEl: score, source: 'community' }) || media;
          /* Muted hover preview; click is the sound-on play. While
             previewing, a click unmutes instead of pausing. */
          const finePointer = window.matchMedia?.('(hover: hover) and (pointer: fine)').matches;
          const reduced = window.SPMotion ? window.SPMotion.reduced()
            : window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
          let previewing = false, userStarted = false;
          if (finePointer && !reduced) {
            box.addEventListener('mouseenter', () => {
              if (userStarted || !video.paused) return;
              video.muted = true;
              video.play().then(() => { previewing = true; }).catch(() => {});
            });
            box.addEventListener('mouseleave', () => {
              if (previewing && !userStarted) { video.pause(); previewing = false; }
            });
          }
          box.addEventListener('click', (event) => {
            if (previewing && !userStarted) {
              event.stopPropagation();
              event.preventDefault();
              userStarted = true;
              previewing = false;
              video.muted = false;
              video.loop = false;
              /* Unmuting a hover preview is the viewing; no 'play'
                 event fires, so count it here (flag shared with
                 player.js so a later replay does not recount). */
              if (!video.dataset.spPlayCounted) {
                video.dataset.spPlayCounted = '1';
                window.SPAnalytics?.track('clip_played', { source: 'community' });
              }
              return;
            }
            userStarted = true;
            video.loop = false;
            if (video.paused) video.muted = false;
          }, true);
        }).catch(fail);
      } else if (entry.external_media_url && window.SPMedia?.parse(entry.external_media_url)) {
        media.classList.remove('is-loading');
        const box = el('div', '', 'post-external-media');
        window.SPMedia.renderEmbed(box, entry.external_media_url);
        art.replaceChildren(box);
      } else if (entry.screenshot_path) {
        const img = el('img', '', 'post-screenshot');
        img.alt = 'Screenshot of the ending of ' + (entry.game_name || 'this game');
        img.loading = 'lazy';
        img.onload = () => media.classList.remove('is-loading');
        img.onerror = fail;
        art.replaceChildren(img);
        signedMedia('screenshots', entry.screenshot_path)
          .then((url) => { img.src = url; })
          .catch(fail);
      } else {
        media.classList.remove('is-loading');
        /* No clip/print: same 16:9, cover art fills it when the
           entry carries one, flat mass + ghost otherwise. */
        const cover = okImage(entry.cover_url, COVER_HOSTS);
        const steam = steamId(entry);
        const candidates = cover ? [cover] : steam ? [
          'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/' + steam + '/header.jpg',
          'https://cdn.cloudflare.steamstatic.com/steam/apps/' + steam + '/header.jpg',
          'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/' + steam + '/capsule_616x353.jpg',
          'https://cdn.cloudflare.steamstatic.com/steam/apps/' + steam + '/capsule_616x353.jpg',
        ] : [];
        if (candidates.length) {
          const img = el('img', '', 'post-screenshot');
          img.alt = ''; img.loading = 'lazy'; img.referrerPolicy = 'no-referrer';
          let at = 0;
          img.onerror = () => {
            at += 1;
            if (at < candidates.length) img.src = candidates[at];
            else art.replaceChildren(el('div', '', 'post-media-empty'));
          };
          img.src = candidates[0];
          art.replaceChildren(img);
        } else {
          art.replaceChildren(el('div', '', 'post-media-empty'));
        }
      }
    };

    if (entry.spoiler) {
      media.classList.add('is-spoiler');
      const veil = el('div', '', 'post-spoiler-veil');
      veil.append(el('span', 'Spoiler', 'post-spoiler-word'),
        btn('Reveal', (b) => {
          revealed = true;
          media.classList.remove('is-spoiler');
          veil.remove();
          review?.classList.remove('spoiler-blur');
          b.remove();
          loadMedia();
        }, 'post-action post-reveal'));
      media.append(veil);
    } else {
      whenNearViewport(media, loadMedia);
    }
    card.append(media);

    const review = entry.review ? el('p', '', 'post-review') : null;
    if (review) {
      const cut = entry.review.search(/\.\s/);
      if (cut > 0) {
        review.append(el('strong', entry.review.slice(0, cut + 1)),
          document.createTextNode(entry.review.slice(cut + 1)));
      } else review.textContent = entry.review;
    }
    if (review) {
      if (entry.spoiler) review.classList.add('spoiler-blur');
      card.append(review);
    }

    const actions = el('div', '', 'post-actions');
    actions.append(btn('Game page', () => openGamePage(entry), 'post-action'));

    // Kudos (Strava): one tap, no comment obligation. Hidden on
    // your own posts and when the 004 migration has not run yet.
    if (ctx?.available && entry.owner !== ctx.me) {
      const key = entry.owner + '/' + entry.id;
      const count = el('span', '', 'kudos-count');
      const kudosBtn = btn('Give kudos', async () => {
        if (ctx.given.has(key)) {
          await call('/rest/v1/kudos?entry_owner=eq.' + encodeURIComponent(entry.owner) +
            '&entry_id=eq.' + encodeURIComponent(entry.id) +
            '&giver=eq.' + encodeURIComponent(ctx.me), { method: 'DELETE' });
          ctx.given.delete(key);
          ctx.counts.set(key, Math.max(0, (ctx.counts.get(key) || 1) - 1));
        } else {
          await call('/rest/v1/kudos', {
            method: 'POST',
            body: { entry_owner: entry.owner, entry_id: entry.id, giver: ctx.me },
          });
          ctx.given.add(key);
          ctx.counts.set(key, (ctx.counts.get(key) || 0) + 1);
          window.SPAnalytics?.track('kudos_given');
        }
        render();
      }, 'post-action');
      const render = () => {
        const given = ctx.given.has(key);
        const n = ctx.counts.get(key) || 0;
        kudosBtn.textContent = 'Kudos · ' + n;
        kudosBtn.classList.toggle('is-given', given);
        kudosBtn.setAttribute('aria-pressed', String(given));
        count.textContent = '';
      };
      render();
      actions.append(kudosBtn, count);
    } else if (ctx?.available) {
      const n = ctx.counts.get(entry.owner + '/' + entry.id) || 0;
      actions.append(el('span', 'Kudos · ' + n, 'kudos-count feed-kudos-own'));
    }

    /* Delete your own shared post (Community): soft delete,
       tombstone in place with Undo, no confirm -- the prototype
       gesture. The diary entry is never part of this. */
    if (entry.owner === ctx?.me && mode === 'community') {
      const spacer = el('span', '', 'feed-actions-spacer');
      actions.append(spacer, btn('Delete post', async () => {
        await setEntryDeleted(entry, new Date().toISOString());
        const tomb = el('div', '', 'tombstone');
        tomb.append(el('span', 'Post removed', 'tombstone-kicker'),
          el('span', 'Soft delete: out of the feed, still in your Diary. You can undo.', 'tombstone-text'),
          btn('Undo', async () => {
            await setEntryDeleted(entry, null);
            tomb.replaceWith(card);
            renderRecentlyDeleted().catch(() => {});
          }, 'post-action tombstone-undo'));
        card.replaceWith(tomb);
        renderRecentlyDeleted().catch(() => {});
      }, 'post-action post-delete'));
      card.append(actions);
    } else {
      card.append(actions);
      if (ctx?.me && entry.owner !== ctx.me) card.append(safety(entry.owner, entry.id, false));
    }
    return card;
  }


  /* Game page (Dan, 2026-12-29): implemented identical to the
     approved prototype (hundy-game-page-prototype.html) -- hero
     poster, your record, score distribution, compact reviews,
     ending clip, finished-by -- fed by real data only. Identity
     is full Steam (Dan, 2026-12-29): the Steam appid is the
     identity whenever it exists; IGDB only complements platforms
     and games outside Steam. Meta shows platforms (Steam reads
     as a platform), never technical origin. Aggregates come from
     game_stats_v2() (017), PUBLIC entries only, latest rating
     per person, average null until 3 people rated. */
  async function openGamePage(game) {
    showSeq += 1; // a late feed must not paint over the game page
    /* Mutable: the catalog complement below can fill the IGDB id,
       Steam appid, banner and platforms a Steam-only or shelf row
       did not carry (Dan, 2026-12-29: meta showed Steam alone). */
    let id = igdbId(game?.igdb_id);
    let steam = steamId(game);
    [['detailOverlay', 'detailClose'], ['logOverlay', 'logClose']]
      .forEach(([overlayId, closeId]) => {
        const overlay = document.getElementById(overlayId);
        if (overlay && !overlay.hidden) {
          document.getElementById(closeId)?.click();
        }
      });
    if (!onGamePage) navOrigin = captureOrigin();
    onGamePage = true;
    view.classList.add('is-game-page');
    [...main.children].forEach((sec) => (sec.hidden = sec !== view));
    if (navOrigin?.kind === 'app' && navOrigin.view) {
      markTab(tabs.querySelector(
        '.tab-button[data-view="' + navOrigin.view + '"]'));
    } else {
      markTab(mode === 'friends' ? tabFriends : tabCommunity);
    }
    const title = game?.game_name || game?.name || 'Untitled game';
    let cover = okImage(game?.cover_url, COVER_HOSTS);
    const own = game?.own || null;
    let shelfStatus = ['want', 'playing', 'abandoned']
      .includes(game?.shelf_status) ? game.shelf_status : null;
    let myMark = null;
    let paintWant = () => {};
    gamePageState = { steam, id, setShelf: (status) => {
      shelfStatus = status; paintWant();
    } };

    const backLabel = navOrigin?.kind === 'community' &&
      navOrigin.screen?.kind === 'feed' ? '← Back to feed' : '← Back';
    const platforms = [];
    const addPlatforms = (list) => {
      (Array.isArray(list) ? list : []).forEach((p) => {
        /* Steam reads as the platform; PC is the same fact in
           catalog spelling and never duplicates it. */
        if (p && p !== 'PC' && p !== 'Steam' && !platforms.includes(p)) {
          platforms.push(p);
        }
      });
    };
    if (steam) platforms.push('Steam');
    addPlatforms(game?.platforms);
    if (!steam && game?.platform && !platforms.includes(game.platform)) {
      platforms.push(game.platform);
    }

    /* Catalog complement: a Steam popular/shelf/feed row knows
       only Steam, while IGDB knows PlayStation/Xbox, the wide
       artwork and the second id. Search the catalog by title and
       fold in ONLY an identity-safe match (same Steam appid, same
       IGDB id, or exact canonical title with no conflicting id).
       Failure or timeout changes nothing: the page still opens
       with what it had, it just does not invent platforms. */
    const enrichFromCatalog = async () => {
      if ((!steam && !id) || !window.SPCatalog?.canSearch?.()) return;
      if (id && game?.banner_url && platforms.length > 1) return;
      let results;
      try {
        results = await Promise.race([
          window.SPCatalog.search(title),
          new Promise((resolve) => setTimeout(() => resolve(null), 2500)),
        ]);
      } catch { return; }
      if (!Array.isArray(results) || !results.length) return;
      const wanted = canonicalGameTitle(title);
      /* An id match with a completely different title is a
         poisoned mapping, not a complement: Dan's Breath of
         the Wild rating (8.2, Switch) surfaced on another
         game's page because one identity spelling pointed at
         Zelda while the other pointed elsewhere. Identity
         must agree on ids AND title before anything folds. */
      const titleAgrees = (g) => canonicalGameTitle(g?.name) === wanted;
      const noConflict = (g) =>
        (!steam || !steamId(g) || steamId(g) === steam) &&
        (!id || !igdbId(g?.igdb_id) || igdbId(g.igdb_id) === id);
      const match = results.find((g) => steam && steamId(g) === steam &&
          noConflict(g) && titleAgrees(g)) ||
        results.find((g) => id && igdbId(g?.igdb_id) === id &&
          noConflict(g) && titleAgrees(g)) ||
        results.find((g) => titleAgrees(g) && noConflict(g));
      if (!match) return;
      if (!steam && steamId(match)) {
        steam = steamId(match);
        platforms.unshift('Steam');
      }
      if (!id && igdbId(match.igdb_id)) id = igdbId(match.igdb_id);
      if (game && typeof game === 'object') {
        if (!game.banner_url && match.banner_url) {
          game.banner_url = match.banner_url;
        }
        if (!game.year && match.year) game.year = match.year;
        game.platforms = [...new Set([
          ...(Array.isArray(game.platforms) ? game.platforms : []),
          ...(Array.isArray(match.platforms) ? match.platforms : []),
        ])];
      }
      addPlatforms(match.platforms);
      if (!cover) cover = okImage(match.cover_url, COVER_HOSTS);
      gamePageState.steam = steam;
      gamePageState.id = id;
    };

    const logGame = () => document.dispatchEvent(
      new CustomEvent('hundy:log-game', { detail: { game: {
        name: title, appid: steam, steam_appid: steam,
        cover_url: cover, banner_url: game?.banner_url || null,
        platforms: Array.isArray(game?.platforms) ? game.platforms : [],
        platform: game?.platform || null, igdb_id: id,
        source: 'game-page',
      } } }));
    const editLog = () => document.dispatchEvent(
      new CustomEvent('hundy:edit-entry', { detail: { id: own?.id } }));

    /* Want = shelf status (single source) + explicit public mark
       when signed in with an identity. Changing the shelf
       elsewhere never auto-publishes; this click is the consent. */
    let setMark = async () => {
      const next = shelfStatus === 'want' ? null : 'want';
      shelfStatus = next;
      document.dispatchEvent(new CustomEvent('hundy:shelf-set', {
        detail: { game: { name: title, appid: steam,
          steam_appid: steam, igdb_id: id, cover_url: cover },
          status: next },
      }));
      paintWant();
    };

    const hero = (stats) => {
      const sec = el('section', '', 'gp-hero');
      /* Diary recipe, literally (Dan, 2026-12-29: "mesmo estilo
         do diary, com o fade"): the shared poster mass from
         app.js -- wide banner chain (IGDB artwork, Steam
         library_hero/hero_capsule/main capsule/header on both
         CDNs, exact payload art ranked), dissolving into
         breathing squares toward the title, cut initial
         inverting over it, portrait contained only when no
         banner exists. The old page-local chain tried one
         guessed library_hero.jpg on one host, then stretched
         the portrait cover into a dark slab: that was the
         missing banner in the screenshot. */
      const posterEntry = {
        banner_url: okImage(game?.banner_url, COVER_HOSTS),
        artwork_url: okImage(game?.artwork_url, COVER_HOSTS),
        hero_url: okImage(game?.hero_url, COVER_HOSTS),
        cover_url: cover,
        cover_urls: Array.isArray(game?.cover_urls)
          ? game.cover_urls : null,
        appid: steam, steam_appid: steam,
      };
      let mass;
      if (window.SPPoster) {
        mass = window.SPPoster.buildHeroMass(title,
          window.SPPoster.heroArtChain(posterEntry),
          window.SPPoster.heroPortraitChain(posterEntry),
          { ...posterEntry, game_name: title, igdb_id: game?.igdb_id });
      } else {
        mass = el('div', '', 'hero-mass');
        mass.setAttribute('aria-hidden', 'true');
        const initial = el('span',
          (title.match(/\p{L}/u)?.[0] || 'H').toUpperCase(),
          'hero-initial');
        initial.setAttribute('aria-hidden', 'true');
        mass.append(initial);
      }
      const back = btn(backLabel, () => goBack(), 'gp-back');
      const kicker = el('p', 'Game page', 'gp-kicker');
      const h = el('h2', title, 'gp-title');
      h.setAttribute('data-i18n-skip', '');
      const meta = el('div', '', 'gp-meta');
      if (game?.year) {
        const year = el('span', String(game.year));
        year.setAttribute('data-i18n-skip', '');
        meta.append(year);
      }
      /* Logos alone (Dan, 2026-12-30), name only as fallback. */
      platforms.forEach((name) => {
        if (window.SPPlatform) {
          meta.append(window.SPPlatform.mark(name, game, { logoOnly: true }));
        } else {
          const s = el('span', name);
          s.setAttribute('data-i18n-skip', '');
          meta.append(s);
        }
      });
      if (game?.developer) {
        const dev = el('span', String(game.developer));
        dev.setAttribute('data-i18n-skip', '');
        meta.append(dev);
      }
      const actions = el('div', '', 'gp-actions');
      const want = btn('', () => setMark(), 'gp-secondary');
      paintWant = () => {
        const active = shelfStatus ? shelfStatus !== null
          : myMark !== null;
        const label = shelfStatus || myMark;
        want.textContent = label
          ? 'On your shelf · ' +
            label[0].toUpperCase() + label.slice(1)
          : '+ Want';
        want.setAttribute('aria-pressed', String(Boolean(active)));
      };
      paintWant();
      const share = btn('Share', async (b) => {
        try { await navigator.clipboard.writeText(title + ' — Hundy'); }
        catch { return; }
        b.textContent = 'Copied';
        setTimeout(() => { b.textContent = 'Share'; }, 2000);
      }, 'gp-ghost-btn');
      actions.append(btn('Log game', logGame, 'gp-primary'), want, share);
      sec.append(mass, back, kicker, h, meta, actions);
      const ratings = Number(stats?.ratings_count) || 0;
      if (stats && ratings >= 3 && stats.average !== null &&
          stats.average !== undefined) {
        const avg = el('div', '', 'gp-avg');
        const n = el('div', Number(stats.average).toFixed(1), 'gp-avg-n');
        avg.append(n, el('div',
          'Community average · ' + ratings + ' ratings', 'gp-avg-l'));
        sec.append(avg);
      }
      return sec;
    };

    const record = () => {
      if (!own) return null;
      const box = el('div', '', 'gp-record');
      const rating = Number(own.rating);
      const score = el('div',
        Number.isFinite(rating) ? String(rating) : '–',
        'gp-record-score' + (rating >= 11 ? ' is-eleven' : ''));
      const copy = el('div');
      copy.append(el('p', 'Your ending', 'gp-record-kicker'));
      const line = el('p', '', 'gp-record-line');
      const finished = finishedDate(own.finished_at);
      const when = finished
        ? 'Finished ' + finished.toLocaleDateString(
            window.SPI18n ? window.SPI18n.locale() : undefined,
            { day: 'numeric', month: 'short', year: 'numeric' })
        : 'Finished';
      const bits = [when];
      if (hoursText(own.hours_played)) bits.push(hoursText(own.hours_played));
      const head = el('b', bits.join(' · '));
      if (own.platform && window.SPPlatform) {
        head.append(document.createTextNode(' · '),
          window.SPPlatform.mark(own.platform, own, { logoOnly: true }));
      } else if (own.platform) {
        head.append(document.createTextNode(' · ' + own.platform));
      }
      line.append(head);
      if (own.review) {
        line.append(document.createElement('br'),
          document.createTextNode('“' + own.review + '”'));
      }
      copy.append(line);
      box.append(score, copy, btn('Edit log', editLog, 'gp-ghost-btn'));
      return box;
    };

    const rule = (label, right) => {
      const r = el('div', '', 'gp-rule');
      r.append(el('h3', label));
      if (right) r.append(el('span', right, 'gp-rule-right'));
      return r;
    };
    const empty = (head, lines, actions) => {
      const box = el('div', '', 'gp-empty');
      const plus = (pos) => {
        const p = el('span', '+', 'gp-plus');
        p.style.cssText = pos;
        return p;
      };
      box.append(plus('top:12px;left:16px'),
        plus('bottom:12px;right:16px'));
      const h = el('h3', '', 'gp-empty-head');
      head.split('\n').forEach((part, i) => {
        if (i) h.append(document.createElement('br'));
        h.append(document.createTextNode(part));
      });
      box.append(h);
      lines.forEach((line) => box.append(el('p', line)));
      if (actions?.length) {
        const row = el('div', '', 'gp-actions');
        row.append(...actions);
        box.append(row);
      }
      return box;
    };

    const clipSection = (myShared) => {
      const localPath = own?.clip_path || null;
      const sharedPath = myShared?.clip_path || null;
      /* No clip, no section (Dan, 2026-12-29): an empty accent
         slab with "no clip attached" was noise in the side
         column. Finished-by simply moves up. */
      if (!localPath && !sharedPath) return null;
      const wrap = el('div');
      wrap.append(rule('Ending clip', 'Yours'));
      const clip = el('div', '', 'gp-clip');
      {
        const video = el('video', '', 'gp-clip-video');
        video.preload = 'metadata';
        video.playsInline = true;
        video.setAttribute('aria-label', 'Play ending clip');
        const play = btn('▶', async () => {
          if (!video.src) {
            video.src = localPath
              ? api.core.convertFileSrc(localPath)
              : await signedMedia('clips', sharedPath);
          }
          play.hidden = true;
          video.controls = true;
          video.play().catch(() => {});
        }, 'gp-play');
        play.setAttribute('aria-label', 'Play ending clip');
        const dur = el('span', '', 'gp-clip-dur');
        video.addEventListener('loadedmetadata', () => {
          if (Number.isFinite(video.duration)) {
            dur.textContent = Math.floor(video.duration / 60) + ':' +
              String(Math.floor(video.duration % 60)).padStart(2, '0');
          }
        });
        clip.append(video, play,
          el('span', '● Rec · clip saved', 'gp-clip-tag'), dur);
      }
      wrap.append(clip, el('p',
        "Only your clip here. Other players' clips live in their " +
        'reviews, behind the spoiler veil.', 'gp-note'));
      return wrap;
    };

    const page = (left, right, stats) => {
      const body = el('div', '', 'gp-body');
      const rec = record();
      if (rec) body.append(rec);
      const cols = el('div', '', 'gp-cols');
      cols.append(left, right);
      body.append(cols);
      view.replaceChildren(hero(stats), body);
      main.scrollTo(0, 0);
    };
    const side = (finishedRows, stats, myShared, dim) => {
      const col = el('div');
      const clip = clipSection(myShared);
      if (clip) col.append(clip);
      const count = Number(stats?.finished_people) || 0;
      col.append(rule('Finished by',
        stats ? count + (count === 1 ? ' player' : ' players') : '—'));
      const list = el('div', '', 'gp-fin');
      if (dim) list.style.opacity = '.25';
      let shown = 8;
      const paint = () => {
        list.replaceChildren(...finishedRows.slice(0, shown).map((e) => {
          const author = e.profiles || {};
          const row = el('div', '', 'gp-fin-row');
          const who = el('div');
          const name = el('span',
            author.display_name || author.username || 'player');
          name.setAttribute('data-i18n-skip', '');
          const finished = finishedDate(e.finished_at);
          const sub = [e.platform,
            finished ? finished.toLocaleDateString(
              window.SPI18n ? window.SPI18n.locale() : undefined,
              { day: 'numeric', month: 'short' }) : null,
            hoursText(e.hours_played) || null,
            e.owner === stats?.me ? 'you' : null]
            .filter(Boolean).join(' · ');
          who.append(name, el('small', sub));
          const s = el('span', String(Number(e.rating) || '–'), 'gp-fin-s');
          row.append(avatarEl(author, 'gp-avatar-sm'), who, s);
          return row;
        }));
      };
      paint();
      col.append(list);
      if (finishedRows.length > shown) {
        const more = btn('Load more', (b) => {
          shown += 8; paint();
          if (shown >= finishedRows.length) b.remove();
        }, 'gp-ghost-btn');
        col.append(more);
      }
      return col;
    };

    if (!id && !steam) {
      const left = el('div');
      left.append(rule('Scores', '—'),
        empty('No catalog\nmatch yet', [
          'This entry is not on Steam and has no catalog match, so ' +
          'there is no community average or reviews to aggregate. ' +
          'Your log stays exactly as it is.',
          'Give it an identity: Discover → search the catalog → ' +
          'open this game there. From then on this page fills itself.',
        ], [
          btn('Find in Discover', () => {
            document.dispatchEvent(new CustomEvent(
              'hundy:find-in-discover', { detail: { query: title } }));
          }, 'gp-primary'),
          btn('Keep it local', () => goBack(), 'gp-ghost-btn'),
        ]));
      page(left, side([], null, null, true), null);
      return;
    }
    page(el('div', '', 'gp-loading'), el('div'), null);
    view.querySelector('.gp-loading').textContent = 'Loading…';
    /* Complement before aggregates: a filled IGDB id joins the
       same game_stats_v2 call, and the final hero/meta render
       already carries banner + PlayStation/Xbox platforms. */
    await enrichFromCatalog();
    if (!configured() || !load()) {
      const left = el('div');
      left.append(rule('Scores', '—'),
        empty('Community\nlives in the account', [
          'Average, reviews and who finished need sign-in. Your ' +
          'own log above is local and stays yours either way.',
        ], [
          btn('Sign in with Discord', () => {
            document.dispatchEvent(new CustomEvent(
              'hundy:return-to-view', { detail: { view: 'settings' } }));
          }, 'gp-primary'),
        ]));
      page(left, side([], null, null, true), null);
      return;
    }
    try {
      const me = (await session()).id;
      const embed = 'profiles!entries_owner_fkey(username,display_name,avatar_url)';
      const identityFilter = (steamColumn) => {
        const parts = [];
        if (steam) parts.push(steamColumn + '.eq.' + steam);
        if (id) parts.push('igdb_id.eq.' + id);
        return parts.length > 1
          ? '&or=(' + parts.join(',') + ')'
          : '&' + parts[0];
      };
      const entriesFor = (filter) => {
        const query = (steamColumn, profileCols) =>
          call('/rest/v1/entries?select=*,' + profileCols +
            identityFilter(steamColumn) +
            '&deleted_at=is.null' + filter +
            '&order=updated_at.desc&limit=50').then(rows);
        return query('steam_appid', embed).catch(async (e) => {
          if (missingColumn(e, 'steam_appid') ||
              /steam_appid/.test(String(e?.serverMessage || ''))) {
            return query('appid', embed);
          }
          if (!/display_name|avatar_url/.test(String(e?.serverMessage || ''))) throw e;
          return query('steam_appid',
            'profiles!entries_owner_fkey(username)').catch((e2) => {
            if (missingColumn(e2, 'steam_appid')) {
              return query('appid', 'profiles!entries_owner_fkey(username)');
            }
            throw e2;
          });
        });
      };
      let needs017 = false;
      const fetchStats = async () => {
        try {
          return await call('/rest/v1/rpc/game_stats_v2', {
            method: 'POST',
            body: { p_steam_appid: steam, p_igdb_id: id },
          });
        } catch (e) {
          const missingFn = e?.code === 'PGRST202' ||
            /game_stats_v2/.test(String(e?.serverMessage || ''));
          if (!missingFn) throw e;
          needs017 = true;
          if (id) {
            return call('/rest/v1/rpc/game_stats', {
              method: 'POST', body: { p_igdb_id: id },
            }).catch(() => null);
          }
          return null;
        }
      };
      const [statsRaw, publicRows] = await Promise.all([
        fetchStats(),
        entriesFor('&visibility=eq.public'),
      ]);
      const stats = statsRaw || {
        finished_people: 0, ratings_count: 0, average: null,
        distribution: {}, reviews_count: 0, want_count: 0,
        playing_count: 0, my_mark: null,
      };
      stats.me = me;
      myMark = stats.my_mark || null;
      /* Identity guard on every row the OR filter returned: a
         row carrying BOTH ids where one conflicts with this
         page is another game (the Breath of the Wild 8.2 leak:
         steam spelling matched this page, igdb spelling was
         Zelda). A steam-only match whose catalog identity and
         title both say a different game is dropped too. */
      const wantedTitle = canonicalGameTitle(title);
      const rowBelongs = (e) => {
        const es = steamId(e), ei = igdbId(e?.igdb_id);
        if (steam && es && es !== steam) return false;
        if (id && ei && ei !== id) return false;
        if (steam && es === steam && id && ei === id) return true;
        if (id && ei === id) return true;
        if (steam && es === steam) {
          return !ei || canonicalGameTitle(e?.game_name) === wantedTitle;
        }
        return false;
      };
      const validRows = publicRows.filter(rowBelongs);
      /* Latest public entry per person, both identities merged. */
      const seen = new Set();
      const finishedRows = validRows.filter((e) =>
        !seen.has(e.owner) && seen.add(e.owner));
      /* One source of truth for counts: the header, distribution,
         finished-by and reviews must never disagree (print:
         0 public ratings over a distribution of 1). When the
         aggregate is missing/stale (017 not applied, old RPC by
         igdb only) it can undercount the rows actually shown;
         rows win then. A larger aggregate (rows capped at 50)
         still wins. */
      if (finishedRows.length > (Number(stats.ratings_count) || 0)) {
        stats.ratings_count = finishedRows.length;
        stats.finished_people = finishedRows.length;
        stats.reviews_count = finishedRows.filter((e) =>
          String(e.review || '').trim()).length;
        if (finishedRows.length >= 3 && stats.average == null) {
          const vals = finishedRows.map((e) =>
            Math.min(10, Number(e.rating))).filter(Number.isFinite);
          if (vals.length >= 3) {
            stats.average = Math.round(
              vals.reduce((a, b) => a + b, 0) / vals.length * 10) / 10;
          }
        }
      }
      const reviewRows = finishedRows.filter((e) =>
        String(e.review || '').trim());
      const myShared = finishedRows.find((e) => e.owner === me) || null;
      let kudosCtx = { available: false, me, given: new Set(), counts: new Map() };
      try {
        const kudos = rows(await call('/rest/v1/kudos?select=entry_owner,entry_id,giver&limit=1000'));
        kudosCtx.available = true;
        kudos.forEach((r) => {
          const key = r.entry_owner + '/' + r.entry_id;
          kudosCtx.counts.set(key, (kudosCtx.counts.get(key) || 0) + 1);
          if (r.giver === me) kudosCtx.given.add(key);
        });
      } catch (e) { console.warn('[community] kudos unavailable (004 migration?)', e); }

      setMark = async () => {
        const prev = stats.my_mark || null;
        const next = prev === 'want' || shelfStatus === 'want'
          ? null : 'want';
        if (next === null && prev) {
          const parts = [];
          if (steam) parts.push('steam_appid.eq.' + steam);
          if (id) parts.push('igdb_id.eq.' + id);
          const q = parts.length > 1
            ? '&or=(' + parts.join(',') + ')'
            : '&' + parts[0].replace('.eq.', '=eq.');
          await call('/rest/v1/game_wants?owner=eq.' +
            encodeURIComponent(me) + q, { method: 'DELETE' })
            .catch(async (e) => {
              if (!id || !/steam_appid/.test(
                  String(e?.serverMessage || ''))) throw e;
              await call('/rest/v1/game_wants?owner=eq.' +
                encodeURIComponent(me) + '&igdb_id=eq.' + id,
                { method: 'DELETE' });
            });
        } else if (next) {
          const postMark = (body, onConflict) =>
            call('/rest/v1/game_wants?on_conflict=' + onConflict, {
              method: 'POST',
              headers: { Prefer: 'resolution=merge-duplicates' },
              body,
            });
          try {
            await postMark({ owner: me, steam_appid: steam,
              igdb_id: id, mark: 'want',
              game_name: String(title).slice(0, 200),
              updated_at: new Date().toISOString() },
              steam ? 'owner,steam_appid' : 'owner,igdb_id');
          } catch (e) {
            if (!id || !/steam_appid/.test(
                String(e?.serverMessage || ''))) throw e;
            await postMark({ owner: me, igdb_id: id, mark: 'want',
              game_name: String(title).slice(0, 200),
              updated_at: new Date().toISOString() },
              'owner,igdb_id');
          }
        }
        if (prev && prev !== next) {
          stats[prev + '_count'] =
            Math.max(0, (Number(stats[prev + '_count']) || 1) - 1);
        }
        if (next && prev !== next) {
          stats[next + '_count'] =
            (Number(stats[next + '_count']) || 0) + 1;
        }
        stats.my_mark = next;
        myMark = next;
        shelfStatus = next;
        window.SPAnalytics?.track('game_want_marked',
          { mark: next || 'none' });
        document.dispatchEvent(new CustomEvent('hundy:shelf-set', {
          detail: { game: { name: title, appid: steam,
            steam_appid: steam, igdb_id: id, cover_url: cover },
            status: next },
        }));
        paintWant();
      };
      paintWant();

      const left = el('div');
      const ratings = Number(stats.ratings_count) || 0;
      left.append(rule('Scores',
        ratings + (ratings === 1 ? ' public rating' : ' public ratings')));
      if (needs017 && !statsRaw) {
        left.append(el('p',
          'The game page needs a database update first: run ' +
          'supabase/017_unified_game_identity.sql in the Supabase ' +
          'SQL editor, then try again.', 'gp-note'));
      } else if (finishedRows.length) {
        const counts = {};
        finishedRows.forEach((e) => {
          const r = Number(e.rating);
          if (!Number.isFinite(r)) return;
          const bucket = r >= 10.5 ? 11 : Math.floor(r);
          counts[bucket] = (counts[bucket] || 0) + 1;
        });
        const max = Math.max(1, ...Object.values(counts));
        const dist = el('div', '', 'gp-dist');
        dist.setAttribute('aria-label', 'Rating distribution');
        for (let bucket = 11; bucket >= 1; bucket -= 1) {
          const n = counts[bucket] || 0;
          const row = el('div', '',
            'gp-dist-row' + (n === max && n > 0 ? ' is-top' : ''));
          const bar = el('div', '', 'gp-dist-bar');
          const fill = el('div', '', 'gp-dist-fill');
          fill.style.width = (n / max) * 100 + '%';
          bar.append(fill);
          row.append(el('span', String(bucket)), bar,
            el('span', String(n), 'gp-dist-v'));
          dist.append(row);
        }
        if (counts[0]) {
          const row = el('div', '', 'gp-dist-row');
          const bar = el('div', '', 'gp-dist-bar');
          const fill = el('div', '', 'gp-dist-fill');
          fill.style.width = (counts[0] / max) * 100 + '%';
          bar.append(fill);
          row.append(el('span', '0'), bar,
            el('span', String(counts[0]), 'gp-dist-v'));
          dist.append(row);
        }
        left.append(dist, el('p',
          'Average shows from 3 public ratings up. Below that the ' +
          'page says so instead of inventing a number.', 'gp-note'));
      } else {
        left.append(el('p',
          'Not enough ratings yet — ' + ratings +
          ' of 3 needed for a community average.', 'gp-note'));
      }

      left.append(rule('Reviews',
        reviewRows.length + ' public'));
      if (!reviewRows.length) {
        left.append(empty('No public\nreviews yet', [
          'Nobody has shared an ending for this game. Log yours ' +
          'and share it to the Community, and this page starts here.',
        ], [btn('Log game', logGame, 'gp-primary')]));
      } else {
        reviewRows.forEach((entry) => {
          const author = entry.profiles || {};
          const art = el('article', '', 'gp-review');
          const who = el('div', '', 'gp-review-who');
          const nameBox = el('div');
          const name = el('span',
            author.display_name || author.username || 'player');
          name.setAttribute('data-i18n-skip', '');
          const sub = el('small',
            (author.username ? '@' + author.username + ' · ' : '') +
            'finished' + (entry.platform ? ' · ' + entry.platform : '') +
            (hoursText(entry.hours_played)
              ? ' · ' + hoursText(entry.hours_played) : ''));
          nameBox.append(name, sub);
          const rating = Number(entry.rating);
          const rs = el('div',
            Number.isFinite(rating) ? String(rating) : '–',
            'gp-review-score' + (rating >= 11 ? ' is-eleven' : ''));
          who.append(avatarEl(author, 'gp-avatar'), nameBox, rs);
          art.append(who);
          const text = el('p', '', 'gp-review-text');
          const cut = entry.review.search(/\.\s/);
          if (cut > 0) {
            text.append(el('b', entry.review.slice(0, cut + 1)),
              document.createTextNode(entry.review.slice(cut + 1)));
          } else text.textContent = entry.review;
          if (entry.spoiler) {
            text.hidden = true;
            const veil = el('div', '', 'gp-veil');
            veil.append(document.createTextNode(
              'Spoiler review hidden. '),
              btn('Reveal', (b) => {
                veil.remove(); text.hidden = false; b.remove();
              }, 'gp-ghost-btn'));
            art.append(veil, text);
          } else art.append(text);
          const acts = el('div', '', 'gp-review-acts');
          if (kudosCtx.available && entry.owner !== me) {
            const key = entry.owner + '/' + entry.id;
            const kb = btn('', async () => {
              if (kudosCtx.given.has(key)) {
                await call('/rest/v1/kudos?entry_owner=eq.' +
                  encodeURIComponent(entry.owner) + '&entry_id=eq.' +
                  encodeURIComponent(entry.id) + '&giver=eq.' +
                  encodeURIComponent(me), { method: 'DELETE' });
                kudosCtx.given.delete(key);
                kudosCtx.counts.set(key,
                  Math.max(0, (kudosCtx.counts.get(key) || 1) - 1));
              } else {
                await call('/rest/v1/kudos', { method: 'POST',
                  body: { entry_owner: entry.owner,
                    entry_id: entry.id, giver: me } });
                kudosCtx.given.add(key);
                kudosCtx.counts.set(key,
                  (kudosCtx.counts.get(key) || 0) + 1);
                window.SPAnalytics?.track('kudos_given');
              }
              paintKudos();
            }, 'gp-ghost-btn');
            const paintKudos = () => {
              const given = kudosCtx.given.has(key);
              kb.textContent = 'Give kudos · ' +
                (kudosCtx.counts.get(key) || 0);
              kb.setAttribute('aria-pressed', String(given));
              kb.classList.toggle('is-given', given);
            };
            paintKudos();
            acts.append(kb);
          } else if (kudosCtx.available) {
            acts.append(el('span', 'Kudos · ' +
              (kudosCtx.counts.get(entry.owner + '/' + entry.id) || 0),
              'gp-ghost-btn'));
          }
          acts.append(btn('View profile', () => show(entry.owner),
            'gp-ghost-btn'));
          art.append(acts);
          left.append(art);
        });
      }
      page(left, side(finishedRows, stats, myShared, false), stats);
      paintWant();
      window.SPAnalytics?.track('game_page_viewed', {
        ratings_bucket: ratings === 0 ? '0' : ratings < 3 ? '1-2'
          : ratings < 10 ? '3-9' : '10+',
        has_friends: finishedRows.some((e) => e.owner !== me),
      });
    } catch (e) {
      console.warn('[community] game page', e);
      const missing = e?.code === 'PGRST202' || e?.code === 'PGRST204' ||
        /game_stats|igdb_id|steam_appid|game_wants/.test(String(e?.serverMessage || ''));
      const left = el('div');
      left.append(empty('Something\nwent wrong', [
        missing
          ? 'The game page needs a database update first: run ' +
            'supabase/017_unified_game_identity.sql in the Supabase ' +
            'SQL editor, then try again.'
          : friendly(e),
        'Nothing was changed in your diary.',
      ], [btn('Try again', () => openGamePage(game), 'gp-primary')]));
      page(left, side([], null, null, true), null);
    }
  }
  document.addEventListener('hundy:open-game-page', (e) => {
    openGamePage(e.detail || {}).catch((err) => console.warn('[community]', err));
  });

  /* Recently deleted: the 7-day restore window, in the local
     Profile tab (own posts only; nobody else can read the trash).
     Rendered by community.js because it needs the session; the
     local profile in app.js stays untouched. */
  const trashSection = el('section', '', 'recently-deleted');
  trashSection.id = 'recentlyDeleted';
  const profileView = document.getElementById('profileView');
  const deletedPanel = document.getElementById('profileDeletedPanel');
  if (deletedPanel) deletedPanel.append(trashSection);
  else if (profileView) profileView.append(trashSection);
  let trashRenderToken = 0;
  async function renderRecentlyDeleted() {
    if (!profileView) return;
    const token = ++trashRenderToken;
    const head = el('div', '', 'feature-head');
    head.append(el('h3', 'Recently deleted'),
      el('p', 'Shared posts you removed from Community/Friends. ' +
        'Restore within 7 days; after that the post and its clip/print ' +
        'are permanently deleted from the server. Your local diary is never affected.'));
    if (!configured() || !load()) {
      trashSection.replaceChildren(head,
        el('p', 'Sign in with Discord in Settings to see deleted shared posts.',
          'community-lede'));
      return;
    }
    trashSection.replaceChildren(head, el('p', 'Loading…', 'community-loading'));
    try {
      await purgeExpiredMine();
      const me = (await session()).id;
      const [trash, has008] = await Promise.all([fetchTrash(me, false), checkMigration008()]);
      if (token !== trashRenderToken) return;
      const nodes = [head];
      if (!trash.length) {
        nodes.push(el('p', 'Nothing here. Deleted shared posts wait here for 7 days.',
          'community-lede'));
      }
      trash.forEach((entry) => {
        const row = el('div', '', 'trash-row');
        const deletedAt = Date.parse(entry.deleted_at || '');
        const msLeft = Number.isFinite(deletedAt)
          ? deletedAt + TRASH_RETENTION_MS - Date.now() : 0;
        const daysLeft = Math.max(0, Math.ceil(msLeft / 86400000));
        const copy = el('div', '', 'trash-copy');
        copy.append(el('span', entry.game_name || 'Untitled game', 'trash-game'),
          el('span',
            (Number.isFinite(Number(entry.rating)) ? entry.rating + '/10 · ' : '') +
            'deleted ' + relativeTime(entry.deleted_at) + ' · ' +
            (daysLeft > 1 ? daysLeft + ' days left to restore'
              : daysLeft === 1 ? 'last day to restore' : 'restore window ended'),
            'post-meta'));
        const rowActions = el('div', '', 'trash-actions');
        if (daysLeft > 0) {
          rowActions.append(btn('Restore', async () => {
            await setEntryDeleted(entry, null);
            await renderRecentlyDeleted();
          }, 'post-action'));
        }
        let armed = false;
        rowActions.append(btn('Delete forever', async (b) => {
          if (!armed) {
            armed = true;
            b.textContent = 'Click again to delete forever';
            return;
          }
          await permanentlyDelete(entry, false);
          await renderRecentlyDeleted();
        }, 'post-action post-delete'));
        row.append(copy, rowActions);
        nodes.push(row);
      });
      if (has008 === false) {
        nodes.push(el('p',
          'Server-side cleanup while the app is closed needs ' +
          'supabase/008_soft_delete.sql plus the purge Edge Function ' +
          '(supabase/README.md). Until then, expired posts are purged ' +
          'when you open Hundy.', 'community-lede trash-note'));
      }
      trashSection.replaceChildren(...nodes);
    } catch (e) {
      if (token !== trashRenderToken) return;
      console.warn('[community] recently deleted', e);
      trashSection.replaceChildren(head, note(friendly(e),
        'Deleted shared posts could not be loaded. Your diary is untouched.'),
        btn('Try again', () => renderRecentlyDeleted()));
    }
  }
  /* Profile's only door is the sidebar user card (Dan,
     2026-12-28): refresh the trash as it opens. */
  document.getElementById('sidebarUser')?.addEventListener('click', () => {
    renderRecentlyDeleted().catch(() => {});
  });
  renderRecentlyDeleted().catch(() => {});

  /* Screen head (approved prototype, 2026-12-28): quiet tool
     moment, text straight on the Night -- mono kicker, Anton
     36 title, muted subtitle, CTA only on Community. No slab,
     no outlined title, no long lede. */
  function screenHead(which, subtitle) {
    const head = el('div', '', 'community-head scr-head');
    const copy = el('div', '', 'scr-head-copy');
    copy.append(
      el('p', which === 'friends' ? 'Your circle' : 'Public feed', 'eyebrow scr-kicker'),
      el('h2', which === 'friends' ? 'Friends' : 'Community', 'community-title'),
      el('p', subtitle || (which === 'friends'
        ? 'Endings from people you actually know.'
        : 'Endings from everyone, media first. Score over the clip, review after.'),
        'community-lede scr-sub'));
    head.append(copy);
    if (which === 'community') {
      const cta = el('button', '+ Log a finished game', 'scr-cta');
      cta.type = 'button';
      cta.onclick = () => document.getElementById('logButton')?.click();
      head.append(cta);
    }
    return head;
  }

  /* Full-screen states (prototype): empty / signed-out replace
     the whole content, headline outlined, one CTA. */
  function stateBlock(kind, which, extra) {
    const box = el('div', '', 'feed-state is-' + kind);
    const goSettings = () =>
      document.querySelector('.tab-button[data-view="settings"]')?.click();
    if (kind === 'empty' && which === 'community') {
      box.append(el('p', 'Community · empty', 'feed-state-kicker'),
        el('h2', 'Silence\nin the square', 'feed-state-head is-outlined'),
        el('p', 'No public endings yet. The first one can be yours: finish a game, keep the clip and share it — the community starts from one ending.', 'feed-state-text'));
      const cta = el('button', '+ Log a finished game', 'scr-cta');
      cta.type = 'button';
      cta.onclick = () => document.getElementById('logButton')?.click();
      box.append(cta);
    } else if (kind === 'empty') {
      box.append(el('p', 'Friends · empty', 'feed-state-kicker'),
        el('h2', 'Empty\ncircle', 'feed-state-head is-outlined'),
        el('p', 'No friends yet. Pass your friend code along or search a username — this feed is only people you invited.', 'feed-state-text'));
      if (extra) {
        const cta = el('button', 'Copy my friend code', 'scr-cta');
        cta.type = 'button';
        cta.onclick = async () => {
          await navigator.clipboard.writeText(extra);
          cta.textContent = 'Copied \u2713';
          setTimeout(() => { cta.textContent = 'Copy my friend code'; }, 1800);
        };
        box.append(cta);
      }
    } else if (which === 'community') {
      const head = el('h2', '', 'feed-state-head');
      head.append(el('span', 'Watch the', 'is-outlined-line'),
        el('span', 'endings', 'is-solid-line'));
      box.append(el('p', 'Community · signed out', 'feed-state-kicker'), head,
        el('p', 'Kudos and sharing your own endings need an account. Sign in and your local diary comes with you.', 'feed-state-text'));
      const row = el('div', '', 'feed-state-actions');
      const signIn = el('button', 'Sign in', 'scr-cta');
      signIn.type = 'button'; signIn.onclick = goSettings;
      row.append(signIn);
      box.append(row);
    } else {
      const head = el('h2', '', 'feed-state-head');
      head.append(el('span', 'Your circle', 'is-outlined-line'),
        el('span', 'waits', 'is-solid-line'));
      box.append(el('p', 'Friends · signed out', 'feed-state-kicker'), head,
        el('p', 'Friends, invites and your friend code live on the account. Sign in to see who finished what — and for your code to work outside this PC.', 'feed-state-text'));
      const row = el('div', '', 'feed-state-actions');
      const signIn = el('button', 'Sign in', 'scr-cta');
      signIn.type = 'button'; signIn.onclick = goSettings;
      const create = el('button', 'Create account \u2192', 'feed-state-ghost');
      create.type = 'button'; create.onclick = goSettings;
      row.append(signIn, create);
      box.append(row);
    }
    return box;
  }

  /* Hang row: white rule, meta left, filter tabs hanging below
     it at right, active inverted white (prototype). */
  function hangRow(which, feed, onCount) {
    const row = el('div', '', 'hang-row');
    const meta = el('span', which === 'friends' ? 'From your circle' : '', 'hang-meta');
    const tabsWrap = el('div', '', 'hang-tabs');
    const defs = which === 'friends'
      ? [['all', 'All'], ['clips', 'Clips'], ['11s', '11s']]
      : [['all', 'All'], ['clips', 'Clips'], ['reviews', 'Reviews'], ['11s', '11s']];
    const apply = (key) => {
      let shown = 0;
      [...feed.children].forEach((card) => {
        const ok = key === 'all' || (key === 'clips' && card.dataset.kind === 'clips')
          || (key === 'reviews' && card.dataset.review === '1')
          || (key === '11s' && card.dataset.eleven === '1');
        card.hidden = !ok;
        if (ok) shown += 1;
      });
      let empty = feed.querySelector('.feed-filter-empty');
      if (!shown && feed.children.length) {
        if (!empty) {
          empty = el('p', 'No endings in this filter right now.', 'feed-filter-empty');
          feed.append(empty);
        }
        empty.hidden = false;
      } else if (empty) empty.hidden = true;
      if (which === 'community') {
        meta.textContent = shown + (shown === 1 ? ' recent ending' : ' recent endings');
      }
      if (onCount) onCount(shown);
    };
    defs.forEach(([key, label], i) => {
      const tab = el('button', label, 'hang-tab' + (i === 0 ? ' is-active' : ''));
      tab.type = 'button';
      tab.setAttribute('aria-pressed', i === 0 ? 'true' : 'false');
      tab.onclick = () => {
        tabsWrap.querySelectorAll('.hang-tab').forEach((t) => {
          t.classList.toggle('is-active', t === tab);
          t.setAttribute('aria-pressed', t === tab ? 'true' : 'false');
        });
        apply(key);
      };
      tabsWrap.append(tab);
    });
    row.append(meta, tabsWrap);
    row._apply = () => apply('all');
    return row;
  }

  async function show(owner, limit) {
    limit = limit || 30;
    communityScreen = owner
      ? { kind: 'profile', owner } : { kind: 'feed' };
    onGamePage = false;
    gamePageState = null;
    const title = mode === 'friends' ? 'Friends' : 'Community';
    const skeleton = el('div', '', 'feed-skeleton');
    skeleton.setAttribute('aria-busy', 'true');
    skeleton.setAttribute('aria-label', 'Loading feed');
    if (!owner) {
      skeleton.append(el('div', '', 'skeleton-head'));
      if (mode === 'friends') {
        const top = el('div', '', 'skeleton-friends-top');
        top.append(el('div', '', 'skeleton-block'), el('div', '', 'skeleton-block'));
        skeleton.append(top);
      }
    }
    for (let i = 0; i < 2; i += 1) {
      const ghost = el('article', '', 'post post-skeleton');
      ghost.setAttribute('aria-hidden', 'true');
      ghost.append(el('div', '', 'skeleton-line skeleton-author'),
        el('div', '', 'skeleton-media'),
        el('div', '', 'skeleton-line skeleton-review'));
      skeleton.append(ghost);
    }
    skeleton.append(el('p', mode === 'friends' ? 'Loading circle…' : 'Loading feed…',
      'skeleton-caption'));
    const seq = ++showSeq;
    const key = mode + '|' + (owner || '');
    const cached = load() ? feedCache.get(key) : null;
    if (!cached) view.replaceChildren(skeleton);
    else if (view.firstChild !== cached.nodes[0]) {
      still(cached.nodes);
      view.replaceChildren(...cached.nodes);
    }
    const seen = (recording = []);
    let failed = false;
    const nodes = [];
    let emptyState = null;
    let ownerCounters = null;
    let ownerDiaryPanel = null;

    if (!configured()) {
      view.replaceChildren(
        note('Community is not set up yet.',
          'It needs a Supabase project (supabase/README.md has the steps). Until then nothing is synced and your diary keeps working offline.'));
      return;
    }
    if (!load()) {
      view.replaceChildren(stateBlock('signed-out', mode));
      return;
    }

    try {
      await purgeExpiredMine();
      /* Once per session (018): fill hours/finished_at on rows
         shared before the columns existed, before this view
         reads them. Silent on failure by design. */
      await backfillSharedHours();
      const me = (await session()).id;
      const feedFilter = owner
        ? '&owner=eq.' + encodeURIComponent(owner)
        : mode === 'community' ? '&visibility=eq.public' : '';
      /* The profiles embed needs its FK hint: since 004_kudos,
         entries reaches profiles two ways (owner, and many-to-many
         through kudos) and PostgREST refuses the ambiguous embed
         with PGRST201. Entries are fetched on their own: if the
         003 public-feed
         migration has not run, the visibility filter is refused
         and we retry without it instead of breaking the feed. */
      const embed = 'profiles!entries_owner_fkey(username,display_name,avatar_url)';
      const fetchEntries = () => call('/rest/v1/entries?select=*,' + embed + '&deleted_at=is.null&order=updated_at.desc&limit=' + limit + feedFilter)
        .catch((e) => {
          if (missingColumn(e, 'display_name') || missingColumn(e, 'avatar_url') ||
              /display_name|avatar_url/.test(String(e.serverMessage || ''))) {
            return call('/rest/v1/entries?select=*,profiles!entries_owner_fkey(username)&deleted_at=is.null&order=updated_at.desc&limit=' + limit + feedFilter);
          }
          if (!feedFilter.includes('visibility')) throw e;
          console.warn('[community] public-feed migration missing, retrying unfiltered', e);
          return call('/rest/v1/entries?select=*,' + embed + '&deleted_at=is.null&order=updated_at.desc&limit=' + limit);
        });
      const [profiles, links, fetched, myCode] = await Promise.all([
        call('/rest/v1/profiles?select=id,username,display_name,avatar_url').then(rows)
          .catch(() => call('/rest/v1/profiles?select=id,username').then(rows)),
        call('/rest/v1/friendships?select=requester,addressee,status').then(rows),
        fetchEntries().then(rows),
        /* friend_code is owner-only since 013 (column grant); the
           RPC returns mine, nobody else's. Pre-013, read the column
           for my own row only. */
        call('/rest/v1/rpc/my_friend_code', { method: 'POST', body: {} })
          .then((v) => (typeof v === 'string' ? v : ''))
          .catch(() => call('/rest/v1/profiles?select=friend_code&id=eq.' +
            encodeURIComponent(me)).then((r) => rows(r)[0]?.friend_code || '')
            .catch(() => '')),
      ]);
      const profileOf = (id) => profiles.find((pr) => pr.id === id) || {};
      const name = (id) => profileOf(id).display_name || profileOf(id).username || 'player';
      const friendIds = new Set(links.filter((l) => l.status === 'accepted')
        .map((l) => (l.requester === me ? l.addressee : l.requester)));
      // Friends surface: only accepted friends and yourself, even if a
      // public entry from a stranger is readable under RLS.
      const entries = (!owner && mode === 'friends')
        ? fetched.filter((e) => e.owner === me || friendIds.has(e.owner))
        : fetched;

      /* Prefetch before the scroll (Dan, 2026-12-29): post covers
         and hero banners for the first screenful, avatars behind
         them -- same bounded queue as Diary/Discover. */
      window.SPPrefetchArt?.(entries,
        { limit: 18, priority: 2, banners: true, bannerLimit: 6 });
      window.SPCoverCache?.prefetch?.(
        profiles.slice(0, 24)
          .map((pr) => pr.avatar_url)
          .filter((u) => typeof u === 'string' && u.startsWith('https://'))
          .map((url) => ({ url, kind: 'banner', priority: 1 })));

      if (owner) {
        const who = profileOf(owner);
        const ownerName = name(owner);
        const initial = (ownerName.match(/\p{L}/u)?.[0] || 'P').toUpperCase();
        const rated = entries.map((e) => Number(e.rating))
          .filter((r) => Number.isFinite(r));
        const avg = rated.length
          ? (rated.reduce((a, b) => a + b, 0) / rated.length).toFixed(1)
          : '—';
        const elevens = rated.filter((r) => r >= 11).length;
        const clips = entries.filter((e) => e.clip_path).length;
        const topEntry = [...entries]
          .sort((a, b) => Number(b.rating || 0) - Number(a.rating || 0))[0];
        const isSelf = owner === me;
        const link = links.find((l) =>
          (l.requester === me && l.addressee === owner) ||
          (l.requester === owner && l.addressee === me)) || null;

        /* Their Top 10 first: the #1 favorite is also the hero
           banner, exactly like the own Profile (Dan,
           2026-12-29: public profile 1:1 with the profile you
           get clicking your own user -- same bleed hero, stats,
           Top 10 and shared endings; only owner permissions go
           away and visitor actions take the Shelf box's place).
           005; capacity 10 via 015, order via
           profile_favorites.position. Five slots show until a
           sixth is pinned, then ten. */
        let favs = [];
        let favsError = null;
        try {
          favs = rows(await call('/rest/v1/profile_favorites?select=*&owner=eq.' +
            encodeURIComponent(owner) + '&order=position.asc')).slice(0, 10);
        } catch (e) {
          console.warn('[community] profile favorites unavailable (005 migration?)', e);
          favsError = e;
        }

        const poster = el('div', '',
          'profile-hero profile-bleed-hero community-profile-hero');
        const heroEntry = favs[0] || entries[0] || null;
        const mass = window.SPPoster
          ? window.SPPoster.buildHeroMass(ownerName,
              heroEntry ? window.SPPoster.heroArtChain(heroEntry) : [],
              heroEntry ? window.SPPoster.heroPortraitChain(heroEntry) : [],
              heroEntry)
          : el('div', '', 'hero-mass');

        const head = el('div', '', 'hero-head profile-hero-head');
        const headCopy = el('div', '', 'profile-head-copy');
        headCopy.append(
          el('p', 'Profile · public identity', 'hero-eyebrow'),
          el('p', 'Every ending, kept.', 'hero-subtitle'));

        /* Visitor actions ride where the Shelf summary sits on
           your own profile: same box geometry, honest friendship
           state, no owner permissions (no edit, no drag, no
           private data). */
        const identity = el('div', '', 'profile-identity-cluster');
        const visitor = el('div', '', 'profile-visitor-hero');
        const visitorWord = el('span',
          isSelf ? 'Your profile'
            : link?.status === 'accepted' ? 'Friends'
            : link?.status === 'pending' && link.addressee === me
              ? 'Friend request'
              : link?.status === 'pending' ? 'Invite sent'
              : 'Not friends yet',
          'profile-shelf-word');
        visitor.append(visitorWord);
        const visitorActs = el('span', '', 'profile-visitor-acts');
        const rerender = async () => { await show(owner); };
        if (isSelf) {
          visitorActs.append(el('span',
            'This is how others see you.', 'profile-visitor-note'));
        } else if (link?.status === 'accepted') {
          visitorActs.append(confirmBtn('Remove friend', async () => {
            const id = encodeURIComponent(owner);
            await call('/rest/v1/friendships?or=(requester.eq.' + id +
              ',addressee.eq.' + id + ')', { method: 'DELETE' });
            await rerender();
          }, 'btn btn-ghost btn-small'));
        } else if (link?.status === 'pending' && link.addressee === me) {
          visitorActs.append(
            btn('Accept', async () => {
              await call('/rest/v1/friendships?requester=eq.' +
                encodeURIComponent(owner) + '&addressee=eq.' + me,
                { method: 'PATCH', body: { status: 'accepted' } });
              window.SPAnalytics?.track('friend_accepted');
              await rerender();
            }, 'btn btn-primary btn-small'),
            btn('Decline', async () => {
              await call('/rest/v1/friendships?requester=eq.' +
                encodeURIComponent(owner) + '&addressee=eq.' + me,
                { method: 'DELETE' });
              await rerender();
            }, 'btn btn-ghost btn-small'));
        } else if (link?.status === 'pending') {
          visitorActs.append(
            el('span', 'Waiting for their answer.', 'profile-visitor-note'),
            btn('Cancel invite', async () => {
              await call('/rest/v1/friendships?requester=eq.' + me +
                '&addressee=eq.' + encodeURIComponent(owner),
                { method: 'DELETE' });
              await rerender();
            }, 'btn btn-ghost btn-small'));
        } else {
          visitorActs.append(btn('Add friend', async () => {
            await call('/rest/v1/rpc/request_friend_by_id',
              { method: 'POST', body: { target: owner } });
            window.SPAnalytics?.track('friend_invite_sent');
            await rerender();
          }, 'btn btn-primary btn-small'));
        }
        visitor.append(visitorActs);
        if (!isSelf) visitor.append(safety(owner, null, false));

        const avatarWrap = el('span', initial, 'ph-avatar profile-hero-avatar');
        const avatarUrl = okImage(who.avatar_url,
          ['cdn.discordapp.com', 'media.discordapp.net']);
        if (avatarUrl) {
          const img = el('img');
          img.src = avatarUrl; img.alt = ''; img.referrerPolicy = 'no-referrer';
          img.draggable = false;
          img.onerror = () => { img.remove(); avatarWrap.textContent = initial; };
          avatarWrap.textContent = '';
          avatarWrap.append(img);
        }
        identity.append(visitor, avatarWrap);
        head.append(headCopy, identity);

        const body = el('div', '', 'hero-body profile-hero-body');
        const meta = el('p',
          (who.username ? '@' + who.username + ' · ' : '') +
            (isSelf ? 'signed in with Discord' : 'public profile'),
          'hero-meta');
        const outlined = el('p', 'Profile', 'hero-finished profile-hero-outlined');
        outlined.setAttribute('aria-hidden', 'true');
        const title = el('h3', ownerName, 'hero-title profile-hero-name');
        title.setAttribute('data-i18n-skip', '');
        const bio = el('p', '', 'hero-review profile-hero-bio');
        const bioLead = el('strong',
          entries.length + (entries.length === 1 ? ' shared ending' : ' shared endings'));
        bio.append(bioLead, document.createTextNode(
          ' — ' + clips + (clips === 1 ? ' ending clip' : ' ending clips') + ' shared.' +
          (topEntry && Number(topEntry.rating) >= 11
            ? ' ' + (topEntry.game_name || 'One game') + ' is the 11.' : '')));
        const counters = el('div', '', 'ph-counters profile-hero-counters');
        const counter = (value, label) => {
          const box = el('div', '', 'ph-counter');
          const b = el('b', value);
          box.append(b, el('span', label));
          return box;
        };
        const kudosCounter = counter('—', 'Kudos');
        ownerCounters = kudosCounter.querySelector('b');
        counters.append(
          counter(String(entries.length), 'Shared'),
          counter(String(clips), 'Ending clips'),
          kudosCounter,
          counter(String(elevens), elevens === 1 ? 'Eleven' : 'Elevens'));
        body.append(meta, outlined, title, bio, counters);

        const scoreBox = el('div', '', 'hero-scorebox profile-average-box');
        const avgSub = el('p',
          rated.length + (rated.length === 1 ? ' score' : ' scores') +
            (elevens ? ' · ' + elevens + (elevens === 1 ? ' eleven' : ' elevens') : ''),
          'hero-rec');
        const avgEl = el('p', avg, 'hero-score profile-average');
        avgEl.setAttribute('aria-label', 'Average score ' + avg + ' of 10');
        scoreBox.append(el('p', 'Average score', 'hero-yourscore'), avgSub, avgEl);

        /* Tabs hang below the white rule like the own profile:
           Overview / Diary, never Deleted (that one is private).
           Back to feed rides at the end of the same row. */
        const overviewPanel = el('div', '', 'profile-panel community-profile-panel');
        const diaryPanel = el('div', '', 'profile-panel community-profile-panel');
        diaryPanel.hidden = true;
        ownerDiaryPanel = diaryPanel;
        const hang = el('div', '', 'ph-hang');
        const tabs = el('div', '', 'ph-tabs');
        tabs.setAttribute('role', 'tablist');
        tabs.setAttribute('aria-label', 'Profile sections');
        [['overview', 'Overview', overviewPanel],
         ['diary', 'Diary', diaryPanel]].forEach(([key, label, panel], i) => {
          const tab = el('button', label, 'ph-tab' + (i === 0 ? ' is-active' : ''));
          tab.type = 'button';
          tab.setAttribute('role', 'tab');
          tab.setAttribute('aria-selected', String(i === 0));
          tab.onclick = () => {
            const scroller = document.querySelector('.app-shell > main');
            const scrollTop = scroller ? scroller.scrollTop : 0;
            tabs.querySelectorAll('.ph-tab').forEach((t) => {
              const active = t === tab;
              t.classList.toggle('is-active', active);
              t.setAttribute('aria-selected', String(active));
            });
            overviewPanel.hidden = key !== 'overview';
            diaryPanel.hidden = key !== 'diary';
            if (scroller && scroller.scrollTop !== scrollTop) {
              scroller.scrollTop = scrollTop;
            }
          };
          tabs.append(tab);
        });
        hang.append(
          el('p', (who.username ? '@' + who.username + ' · ' : '') +
            'Top 10 · ' + favs.length + ' pinned', 'ph-hang-meta'),
          tabs,
          btn('Back to feed', () => show(), 'btn btn-ghost community-back'));
        poster.append(mass, head, body, scoreBox, hang);
        nodes.push(poster, overviewPanel, diaryPanel);

        /* Overview: Top 10, stats faixa, recent endings -- the
           own profile's order, read-only. Cover click opens the
           game page; nothing drags, nothing edits. */
        if (favsError) {
          overviewPanel.append(note('Favorites are not available yet.',
            'They need supabase/005_profile_favorites.sql run in the Supabase SQL editor. Shared endings below still work.'));
        } else {
          const top = el('div', '', 'top-four community-top10');
          const topHead = el('div', '', 'profile-sec-head');
          topHead.append(el('h3', 'Top 10'),
            el('p', 'In ' + ownerName + '’s order'));
          top.append(topHead);
          const grid = el('div', '', 'top-four-grid' + (favs.length > 5 ? ' is-expanded' : ''));
          favs.forEach((f, rank) => {
            const cell = el('article', '', 'top10-cell');
            const coverBtn = el('button', '', 'top10-cover-btn');
            coverBtn.type = 'button';
            coverBtn.setAttribute('aria-label',
              'Position ' + (rank + 1) + ': ' + (f.game_name || 'Untitled game'));
            const wrap = el('span', '', 'cover-wrap top10-wrap');
            wrap.append(profileCover(f, 'cover'));
            const overlay = el('span', '', 'card-overlay');
            overlay.setAttribute('aria-hidden', 'true');
            wrap.append(el('span', '#' + (rank + 1), 'top10-rank'),
              el('span', ratingText(f.rating),
                'rating-badge' + (Number(f.rating) >= 11 ? ' is-eleven' : '')),
              overlay);
            coverBtn.append(wrap);
            coverBtn.onclick = () => openGamePage(f);
            const label = el('span', f.game_name, 'top10-name');
            label.setAttribute('data-i18n-skip', '');
            /* Favorites rows carry no platform/date; the shared
               entry for the same game does. Match by entry id,
               else by identity with no conflicting id. */
            const twin = entries.find((e) => e.id && f.entry_id &&
              e.id === f.entry_id) || entries.find((e) => {
              const steam = e.steam_appid ?? e.appid;
              const favSteam = f.steam_appid ?? f.appid;
              if (steam && favSteam) return Number(steam) === Number(favSteam);
              if (e.igdb_id && f.igdb_id) {
                return Number(e.igdb_id) === Number(f.igdb_id);
              }
              return false;
            });
            cell.append(coverBtn, label,
              platformDateMeta(twin || f, 'top10-meta'));
            grid.append(cell);
          });
          const slots = favs.length > 5 ? 10 : 5;
          for (let i = favs.length; i < slots; i += 1) {
            /* Empty slot = same cell geometry as a filled one. */
            const cell = el('article', '', 'top10-cell top10-cell-empty');
            cell.setAttribute('aria-hidden', 'true');
            const slot = el('div', favs.length ? '—' : 'No favorites pinned yet',
              'top-four-slot');
            const name = el('span', ' ', 'top10-name');
            const meta = el('span', ' ', 'top10-meta');
            cell.append(slot, name, meta);
            grid.append(cell);
          }
          top.append(grid);
          overviewPanel.append(top);
        }

        const hoursKnown = entries
          .filter((e) => sharedHours(e.hours_played) !== null);
        const hours = hoursKnown
          .reduce((sum, e) => sum + sharedHours(e.hours_played), 0);
        const byYear = new Map();
        entries.forEach((e) => {
          const d = finishedDate(e.finished_at);
          if (d) {
            byYear.set(d.getFullYear(), (byYear.get(d.getFullYear()) || 0) + 1);
          }
        });
        const bestYear = [...byYear.entries()].sort((a, b) => b[1] - a[1])[0];
        const stats = el('div', '', 'profile-stats');
        [[hoursKnown.length ? localizedDecimal(hours) : '—',
            'hours in finished games'],
         [String(clips), clips === 1 ? 'ending clip' : 'ending clips'],
         [String(elevens), elevens === 1 ? 'eleven given' : 'elevens given'],
         [bestYear ? String(bestYear[0]) : '—', 'year with the most endings'],
        ].forEach(([value, label]) => {
          const box = el('div', '', 'profile-stat');
          box.append(el('b', value), el('span', label));
          stats.append(box);
        });
        stats.hidden = entries.length === 0;
        overviewPanel.append(stats);

        const recentHead = el('div', '', 'profile-sec-head');
        recentHead.append(el('h3', 'Recent endings'),
          el('p', 'Shared endings'));
        overviewPanel.append(recentHead);
        const recent = el('div', '', 'profile-recent');
        entries.slice(0, 4).forEach((entry) => {
          const row = el('button', '', 'profile-recent-row');
          row.type = 'button';
          const thumb = profileCover(entry, 'cover profile-recent-thumb');
          const copy = el('span', '', 'profile-recent-copy');
          const rowName = el('span', entry.game_name || 'Untitled game',
            'profile-recent-name');
          rowName.setAttribute('data-i18n-skip', '');
          copy.append(rowName,
            platformDateMeta(entry, 'profile-recent-meta', true));
          const value = Number(entry.rating);
          const score = el('span', ratingText(value),
            'profile-recent-score' + (value >= 11 ? ' is-eleven' : ''));
          row.append(thumb, copy, score);
          row.onclick = () => openGamePage(entry);
          recent.append(row);
        });
        recent.hidden = entries.length === 0;
        overviewPanel.append(recent);
        if (!entries.length) {
          const empty = el('div', '', 'empty-state');
          empty.append(el('div', '', 'empty-mark'),
            el('h3', 'Nothing shared yet'),
            el('p', 'Shared endings will land here.'));
          overviewPanel.append(empty);
        }
      } else if (mode === 'friends') {
        const pending = links.filter((l) => l.status === 'pending' && l.addressee === me);
        const outgoing = links.filter((l) => l.status === 'pending' && l.requester === me);
        nodes.push(screenHead('friends',
          friendIds.size + (friendIds.size === 1 ? ' friend' : ' friends') +
          ' · ' + pending.length +
          (pending.length === 1 ? ' invite waiting' : ' invites waiting')));
        /* Circle before feed (prototype): ticket + find box in
           full content width, invites, presence strip, feed. */
        const top = el('div', '', 'friends-top');
        const ticket = el('div', '', 'code-ticket');
        if (myCode) {
          const codeEl = el('p', myCode, 'friend-code');
          let codeBarcode = barcodeEl(myCode);
          const copyBtn = btn('Copy code', async (b) => {
            await navigator.clipboard.writeText(codeEl.textContent);
            b.textContent = 'Copied \u2713';
            setTimeout(() => { b.textContent = 'Copy code'; }, 1800);
          }, 'invite-btn');
          const rotateBtn = btn('Rotate', async (b) => {
            const fresh = await call('/rest/v1/rpc/rotate_friend_code',
              { method: 'POST', body: {} });
            if (typeof fresh === 'string' && fresh) {
              codeEl.textContent = fresh;
              const next = barcodeEl(fresh);
              codeBarcode.replaceWith(next);
              codeBarcode = next;
              b.textContent = 'Rotated';
              setTimeout(() => { b.textContent = 'Rotate'; }, 1800);
            }
          }, 'post-action ticket-rotate');
          const ticketActions = el('div', '', 'ticket-actions');
          ticketActions.append(copyBtn, rotateBtn);
          ticket.append(el('p', 'Your friend code', 'ticket-caption'), codeEl, codeBarcode,
            el('p', 'Pass the code to whoever you want in your circle. The barcode lives only here, inside the ticket — small, contained, never across the screen.', 'ticket-text'),
            ticketActions);
        } else {
          ticket.append(el('p', 'Your friend code', 'ticket-caption'),
            el('p', 'Your code could not be loaded. Reopen Friends in a moment.', 'ticket-text'));
        }
        /* One find box for username or code (prototype). A code
           shape sends the request; anything else searches
           usernames as you type (007 RPC, minimum identity). */
        const findBox = el('div', '', 'find-box');
        const findInput = el('input');
        findInput.type = 'text';
        findInput.placeholder = '@username or friend code';
        findInput.setAttribute('aria-label', 'Find by username or code');
        const findResults = el('div', '', 'friend-search-results');
        let findTimer = 0;
        const personRow = (pr, sub, action) => {
          const row = el('div', '', 'person-row');
          const block = el('span', '', 'feed-name-block');
          block.append(el('span', pr.display_name || pr.username, 'person-name'),
            el('span', sub, 'feed-sub'));
          row.append(avatarEl(pr), block, action);
          return row;
        };
        const runFind = async () => {
          const q = findInput.value.trim().replace(/^@/, '');
          findResults.replaceChildren();
          if (q.length < 2) return;
          /* Codes are 12 hex characters (schema.sql default and
             rotate_friend_code). */
          if (/^[0-9a-f]{12}$/i.test(q)) {
            const invite = btn('Invite', async (b) => {
              await call('/rest/v1/rpc/request_friend', { method: 'POST', body: { code: q.toLowerCase() } });
              window.SPAnalytics?.track('friend_invite_sent');
              b.textContent = 'Invite sent \u2713';
              b.classList.add('is-sent');
            }, 'invite-btn');
            findResults.append(personRow({ username: q }, 'friend code', invite));
            return;
          }
          let found;
          try {
            found = rows(await call('/rest/v1/rpc/search_profiles', { method: 'POST', body: { query: q } }));
          } catch (e) {
            findResults.append(el('p',
              'Username search needs supabase/007_identity_privacy.sql run first. Friend codes still work.',
              'find-empty'));
            return;
          }
          if (!found.length) {
            findResults.append(el('p',
              'Nobody with that username. Check the spelling or ask for their friend code.',
              'find-empty'));
            return;
          }
          found.forEach((pr) => {
            findResults.append(personRow(pr, '@' + pr.username,
              btn('Invite', async (b) => {
                await call('/rest/v1/rpc/request_friend_by_id', { method: 'POST', body: { target: pr.id } });
                window.SPAnalytics?.track('friend_invite_sent');
                b.textContent = 'Invite sent \u2713';
                b.classList.add('is-sent');
              }, 'invite-btn')));
          });
        };
        findInput.addEventListener('input', () => {
          clearTimeout(findTimer);
          findTimer = setTimeout(() => runFind().catch(() => {}), 400);
        });
        findBox.append(el('label', 'Find by username or code', 'find-label'),
          findInput, findResults);
        top.append(ticket, findBox);
        nodes.push(top);

        const invitesHead = el('div', '', 'scr-sec');
        invitesHead.append(el('h3', 'Invites'),
          el('span', pending.length
            ? pending.length + (pending.length === 1
              ? ' waiting for your answer' : ' waiting for your answer')
            : 'none waiting', 'scr-sec-sub'));
        nodes.push(invitesHead);
        if (pending.length) {
          const list = el('div', '', 'invites-list');
          pending.forEach((l) => {
            const pr = profileOf(l.requester);
            const actions = el('span', '', 'person-actions');
            actions.append(
              btn('Accept', async () => {
                await call('/rest/v1/friendships?requester=eq.' + encodeURIComponent(l.requester) + '&addressee=eq.' + me,
                  { method: 'PATCH', body: { status: 'accepted' } });
                window.SPAnalytics?.track('friend_accepted');
                await show();
              }, 'invite-btn'),
              btn('Decline', async () => {
                await call('/rest/v1/friendships?requester=eq.' + encodeURIComponent(l.requester) + '&addressee=eq.' + me,
                  { method: 'DELETE' });
                await show();
              }, 'post-action decline-action'));
            list.append(personRow(pr,
              '@' + (pr.username || name(l.requester)) + ' · wants into your circle',
              actions));
          });
          nodes.push(list);
        } else {
          nodes.push(el('p',
            'No invites waiting. Your code is up there whenever you want to call someone in.',
            'invites-empty'));
        }
        if (outgoing.length) {
          nodes.push(el('p', 'Waiting on: ' + outgoing.map((l) => name(l.addressee)).join(', '),
            'invites-empty'));
        }
        if (friendIds.size) {
          const strip = el('div', '', 'friends-strip');
          [...friendIds].forEach((id) => {
            const chip = btn('', () => show(id), 'friend-chip');
            chip.append(avatarEl(profileOf(id), 'avatar-sm'),
              el('span', name(id), 'friend-chip-name'),
              el('span', '', 'presence-dot'));
            strip.append(chip);
          });
          nodes.push(strip);
        }
        // Missing before migration 010: then there is simply no list.
        const blocked = await call('/rest/v1/rpc/my_blocks', { method: 'POST', body: {} }).catch(() => null);
        if (Array.isArray(blocked) && blocked.length) {
          const list = el('div', '', 'friends-list');
          list.append(el('h3', 'Blocked'));
          blocked.forEach((pr) => {
            const row = el('div', '', 'person-row');
            row.append(el('span', pr.username), btn('Unblock', async () => {
              await call('/rest/v1/blocks?blocked=eq.' + encodeURIComponent(pr.id), { method: 'DELETE' });
              await show();
            }, 'post-action'));
            list.append(row);
          });
          nodes.push(list);
        }
      } else if (!owner) {
        nodes.push(screenHead('community'));
        if (!entries.length) emptyState = stateBlock('empty', 'community');
      }

      // Kudos are optional until 004_kudos.sql runs: a failed
      // query hides the button instead of breaking the feed.
      let kudosCtx = { available: false, me, given: new Set(), counts: new Map() };
      try {
        const kudos = rows(await call('/rest/v1/kudos?select=entry_owner,entry_id,giver&limit=1000'));
        kudosCtx.available = true;
        kudos.forEach((r) => {
          const key = r.entry_owner + '/' + r.entry_id;
          kudosCtx.counts.set(key, (kudosCtx.counts.get(key) || 0) + 1);
          if (r.giver === me) kudosCtx.given.add(key);
        });
      } catch (e) { console.warn('[community] kudos unavailable (004 migration?)', e); }

      if (owner && kudosCtx.available && ownerCounters) {
        const received = [...kudosCtx.counts.entries()]
          .filter(([key]) => key.startsWith(owner + '/'))
          .reduce((a, [, n]) => a + n, 0);
        ownerCounters.textContent = String(received);
      }
      if (emptyState && !owner) {
        /* Prototype empty state replaces the whole content. */
        nodes.length = 0;
        nodes.push(emptyState);
      } else {
        const feed = el('div', '', 'feed');
        entries.forEach((e, i) => {
          const card = post(e, kudosCtx);
          card.style.animationDelay = Math.min(i, 8) * 40 + 'ms';
          feed.append(card);
        });
        if (owner && ownerDiaryPanel) {
          ownerDiaryPanel.append(
            el('h3', 'Shared endings', 'feed-heading'), feed);
        } else if (owner) {
          nodes.push(el('h3', 'Shared endings', 'feed-heading'), feed);
        } else {
          const hang = hangRow(mode, feed);
          nodes.push(hang, feed);
          hang._apply();
          if (mode === 'community') {
            const foot = el('div', '', 'grid-foot');
            foot.append(el('span', 'Public feed · ordered by recency', 'grid-foot-meta'));
            const more = el('button',
              entries.length >= limit ? 'Load more' : 'You reached the end of the feed',
              'grid-foot-btn');
            more.type = 'button';
            more.disabled = entries.length < limit;
            more.onclick = () => show(null, limit + 30);
            foot.append(more);
            nodes.push(foot);
          }
        }
        if (!entries.length && owner) {
          (ownerDiaryPanel || { append: (...n) => nodes.push(...n) })
            .append(note('Nothing shared yet.', 'Shared endings will land here.'));
        }
      }
    } catch (e) {
      console.warn('[community]', e);
      failed = true;
      nodes.push(note(friendly(e), 'Nothing was changed in your diary.'),
        btn('Try again', () => show(owner)));
    }

    if (mode === 'friends' && !owner) {
      const field = el('div', '', 'webhook-field');
      const hook = el('input');
      hook.type = 'password';
      hook.placeholder = 'https://discord.com/api/webhooks/…';
      hook.value = localStorage.getItem('hundy.webhook') || '';
      hook.onchange = () => localStorage.setItem('hundy.webhook', hook.value.trim());
      const hookLabel = el('label', 'Discord channel webhook');
      hookLabel.append(hook);
      field.append(hookLabel);
      nodes.push(field);
    }
    if (seq !== showSeq) return; // the person moved on
    const sig = JSON.stringify(seen.sort());
    /* 30 min cap: signed media links expire. */
    if (cached && (failed ||
        (cached.sig === sig && Date.now() - cached.at < 1800000))) return;
    if (cached) still(nodes);
    view.replaceChildren(...nodes);
    if (!failed) feedCache.set(key, { nodes, sig, at: Date.now() });
  }

  /* Build Community and Friends before the first click. Never
     prompts: only with a session and Terms already accepted. */
  setTimeout(async () => {
    for (const which of ['community', 'friends']) {
      if (!view.hidden || !load() || !window.SPTerms?.accepted()) return;
      mode = which;
      await show().catch((e) => console.warn('[community]', e));
    }
  }, 4000);
})();
