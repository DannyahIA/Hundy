/* Friends, sharing and Discord. Others' text is only ever set with textContent.
   Every failure path lands in a calm, honest state: no raw server
   messages, no blank feed, no unhandled rejection. */
(() => {
  const cfg = window.SUPABASE || {}, api = window.__TAURI__;
  if (!api) return;
  const $ = (id) => document.getElementById(id);
  const el = (tag, text, cls) => Object.assign(document.createElement(tag), { textContent: text || '', className: cls || '' });
  const configured = () => Boolean(cfg.url && cfg.key);

  /* One friendly sentence per failure kind; details stay in console. */
  const friendly = (e) => {
    const m = String(e?.message || e || '');
    if (/sign in|session/i.test(m)) return 'Sign in with Discord in Settings to use Community and Friends. Your diary keeps working offline.';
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
      const s = JSON.parse(localStorage.getItem('savepoint.session'));
      return s && typeof s.access === 'string' && typeof s.refresh === 'string' ? s : null;
    } catch { return null; }
  };

  async function session(retried) {
    const s = load();
    if (!configured() || !s) throw new Error('Sign in with Discord in Settings first.');
    if (window.SPTerms && !(await window.SPTerms.ask())) {
      throw new Error('Community needs the Terms of Use. Your diary works without them.');
    }
    let claims;
    try {
      claims = JSON.parse(atob(s.access.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    } catch { throw new Error('Session is unreadable. Sign out and in again in Settings.'); }
    if (claims.exp * 1000 > Date.now() + 60000) return { ...s, id: claims.sub };
    if (retried) throw new Error('Session expired. Sign out and in again in Settings.');
    const res = await fetch(cfg.url + '/auth/v1/token?grant_type=refresh_token', {
      method: 'POST', headers: { apikey: cfg.key, 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh_token: s.refresh }),
      signal: AbortSignal.timeout(8000),
    }).catch(() => { throw new Error('Network unreachable while refreshing the session.'); });
    if (!res.ok) throw new Error('Session expired. Sign out and in again in Settings.');
    const d = await res.json().catch(() => null);
    if (!d?.access_token) throw new Error('Session expired. Sign out and in again in Settings.');
    localStorage.setItem('savepoint.session', JSON.stringify({ ...s, access: d.access_token, refresh: d.refresh_token || s.refresh }));
    return session(true);
  }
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
    setTimeout(() => toast.remove(), 12000);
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
     2. `visibility` column missing (003 not run): retry without
        it; the entry lands friends-only under the base RLS.
     3. `clip_path` column missing (002 not run): retry without it.
     4. Profile row missing (signed up before the trigger, or the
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
     the Savepoint signature; documented in DESIGN-SYSTEM.md).
     Broken/expired URL falls back to a monogram slab. */
  function avatarEl(profile, cls) {
    const wrap = el('span', '', 'avatar ' + (cls || ''));
    const label = String(profile?.display_name || profile?.username || 'player');
    const mono = el('span', (label.trim()[0] || 'P').toUpperCase(), 'avatar-mono');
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
    return new Date(t).toLocaleDateString();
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
    const body = { owner: s.id, id: entry.id, appid: entry.appid ?? null, game_name: entry.game_name,
      rating: entry.rating, review: (entry.review || '').slice(0, 280), spoiler,
      visibility: visibility || 'friends', clip_path: clipPath,
      screenshot_path: shotPath,
      platform: entry.platform ? String(entry.platform).slice(0, 60) : null,
      igdb_id: igdbId(entry.igdb_id),
      cover_url: okImage(entry.cover_url, COVER_HOSTS),
      external_media_url: external ? external.url : null,
      external_media_kind: external ? external.kind : null,
      updated_at: new Date().toISOString(), deleted_at: null };
    progress('Posting…');
    const post = (payload) => call('/rest/v1/entries?on_conflict=owner,id', {
      method: 'POST', headers: { Prefer: 'resolution=merge-duplicates' }, body: payload,
    });
    try {
      await post(body);
      renderRecentlyDeleted().catch(() => {});
      return { clip: Boolean(clipPath), screenshot: Boolean(shotPath), visibility: body.visibility, clipNote: clipNote || shotNote };
    } catch (e) {
      /* 012/013 columns missing: strip exactly the named ones and
         retry once. The share itself must not die on a migration
         the user has not run yet. */
      const newer = ['external_media_url', 'external_media_kind',
        'platform', 'igdb_id', 'cover_url'];
      const missing = newer.filter((col) => missingColumn(e, col) ||
        new RegExp(col).test(String(e.serverMessage || '')));
      if (missing.length &&
          (e.code === 'PGRST204' || e.code === '42703')) {
        const rest = { ...body };
        missing.forEach((col) => delete rest[col]);
        await post(rest);
        return { clip: Boolean(clipPath), screenshot: Boolean(shotPath), visibility: body.visibility,
          clipNote: 'shared without ' + missing.join('/') +
            ' (run supabase/012_discord_bot_media.sql and 013_game_page.sql)' };
      }
      if (missingColumn(e, 'visibility')) {
        const { visibility: _v, ...rest } = body;
        try {
          await post(rest);
          return { clip: Boolean(clipPath), screenshot: Boolean(shotPath), visibility: null, clipNote: clipNote || shotNote,
            note: 'public feed is not set up yet (supabase/003_public_feed.sql), so this went to friends only' };
        } catch (e2) { e = e2; }
      }
      if (missingColumn(e, 'screenshot_path')) {
        const { screenshot_path: _s, ...rest } = body;
        await post(rest);
        return { clip: Boolean(clipPath), screenshot: false, visibility: body.visibility,
          clipNote: 'the screenshot stayed local (supabase/006_screenshots.sql)' };
      }
      if (missingColumn(e, 'clip_path')) {
        const { clip_path: _c, ...rest } = body;
        await post(rest);
        return { clip: false, visibility: body.visibility,
          clipNote: 'clip storage is not set up yet (supabase/002_clips.sql)' };
      }
      if (e.code === '23503') {
        throw new Error('Your community profile is missing. Run migration 005_profile_favorites.sql in the Supabase SQL editor, then share again.');
      }
      if (e.status) throw clipStageError('post',
        'posting the entry was refused by the server (' + (e.code || e.status) + ')' +
        (e.serverMessage ? ': ' + e.serverMessage : ''), e);
      throw clipStageError('post', 'posting the entry did not reach the server: ' + e.message, e);
    }
  }
  async function toDiscord(entry) {
    const hook = localStorage.getItem('savepoint.webhook') || '';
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
  const gamePageButton = btn('Game page', async (b) => {
    const entry = await current();
    if (!igdbId(entry.igdb_id)) {
      b.textContent = 'No catalog match yet';
      setTimeout(() => { b.textContent = 'Game page'; }, 2400);
      return;
    }
    await openGamePage(entry);
  });
  bar.append(audience, shareButton, cancelButton, discordButton, gamePageButton, label);
  readonly.append(bar);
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
  const eventApi = api.event;
  if (eventApi?.listen) {
    eventApi.listen('savepoint://entry-saved', async (event) => {
      const entryId = event?.payload?.entry_id;
      if (!entryId || !configured() || !load()) return;
      const st = await readSettings();
      if (!st) return;
      defaultAudience = st.share_audience || 'friends';
      const entry = rows(await api.core.invoke('list_entries')).find((e) => e.id === entryId);
      if (!entry) return;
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
    eventApi.listen('savepoint://settings-changed', (event) => {
      const st = event?.payload;
      if (st?.share_audience) { defaultAudience = st.share_audience; applyDefaultAudience(); }
    }).catch(() => {});
  }

  /* Top 4 sync (005): app.js announces favorite changes; we mirror
     them so other people can inspect the profile. No migration or
     no session = silent no-op, local Top 4 keeps working. */
  async function syncFavorites(favorites) {
    if (!configured() || !load()) return;
    try {
      const s = await session();
      await ensureProfile(s);
      await call('/rest/v1/profile_favorites?owner=eq.' + encodeURIComponent(s.id), { method: 'DELETE' });
      if (favorites.length) {
        const favRows = favorites.slice(0, 4).map((e, i) => ({
          owner: s.id, entry_id: e.id, position: i,
          game_name: e.game_name, appid: e.appid ?? null,
          cover_url: okImage(e.cover_url, COVER_HOSTS), rating: e.rating,
          igdb_id: igdbId(e.igdb_id),
          updated_at: new Date().toISOString(),
        }));
        try {
          await call('/rest/v1/profile_favorites',
            { method: 'POST', body: favRows });
        } catch (e) {
          if (!missingColumn(e, 'igdb_id')) throw e;
          await call('/rest/v1/profile_favorites', {
            method: 'POST',
            body: favRows.map(({ igdb_id, ...rest }) => rest),
          });
        }
      }
    } catch (e) { console.warn('[community] favorites sync skipped (005 migration?)', e); }
  }
  document.addEventListener('savepoint:favorites-changed', (e) => {
    syncFavorites(Array.isArray(e.detail) ? e.detail : []);
  });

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
  const tabCommunity = el('button', 'Community', 'tab-button');
  const tabFriends = el('button', 'Friends', 'tab-button');
  [tabCommunity, tabFriends].forEach((t) => { t.type = 'button'; tabs.insertBefore(t, tabs.lastElementChild); });
  const open = (which) => {
    mode = which;
    window.SPAnalytics?.track('community_feed_viewed', { feed: which, configured: configured() });
    [...main.children].forEach((sec) => (sec.hidden = sec !== view));
    tabs.querySelectorAll('.tab-button').forEach((t) =>
      t.classList.toggle('is-active', t === (which === 'friends' ? tabFriends : tabCommunity)));
    show().catch((e) => console.warn('[community]', e));
  };
  tabCommunity.onclick = () => open('community');
  tabFriends.onclick = () => open('friends');
  tabs.addEventListener('click', (e) => {
    const picked = e.target.closest('.tab-button');
    if (picked && picked !== tabCommunity && picked !== tabFriends) {
      view.hidden = true;
      tabCommunity.classList.remove('is-active');
      tabFriends.classList.remove('is-active');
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

    const head = el('div', '', 'post-head');
    const authorRow = el('div', '', 'post-author');
    const who = btn(authorName, () => show(entry.owner), 'post-who');
    const meta = el('span', [author.username ? '@' + author.username : '',
      relativeTime(entry.updated_at)].filter(Boolean).join(' · '), 'post-meta');
    authorRow.append(avatarEl(author), who, meta);
    const audience = el('span',
      entry.owner === ctx?.me ? 'Your post'
        : entry.visibility === 'public' ? 'Community' : 'Friends only',
      'post-audience');
    head.append(authorRow, audience);
    card.append(head, el('h3', entry.game_name || 'Untitled game', 'post-game'));

    const media = el('div', '', 'post-media');
    const score = el('div', '', 'post-score');
    const value = Number(entry.rating);
    score.append(document.createTextNode(Number.isFinite(value) ? String(value) : '–'),
      el('small', '/10'));
    score.setAttribute('aria-label', 'Score ' + (Number.isFinite(value) ? value : 'unknown') + ' of 10');
    const mediaKind = entry.clip_path && entry.screenshot_path ? 'Clip + print'
      : entry.clip_path ? 'Ending clip'
      : entry.external_media_url ? 'Clip link'
      : entry.screenshot_path ? 'Print' : 'No media';
    const kind = el('span', mediaKind, 'post-media-kind');
    let revealed = !entry.spoiler;

    const loadMedia = () => {
      if (!revealed || media.dataset.loaded) return;
      media.dataset.loaded = '1';
      media.classList.add('is-loading');
      const fail = () => {
        media.classList.remove('is-loading');
        media.replaceChildren(el('p', 'Media could not load.', 'post-media-note'),
          btn('Retry', () => { delete media.dataset.loaded; loadMedia(); }, 'post-action'),
          score, kind);
      };
      if (entry.clip_path) {
        const video = el('video');
        video.preload = 'metadata';
        video.muted = true;
        video.playsInline = true;
        video.loop = true;
        video.setAttribute('aria-label', 'Ending clip of ' + (entry.game_name || 'this game'));
        media.replaceChildren(video, score, kind);
        Promise.all([
          signedMedia('clips', entry.clip_path),
          entry.screenshot_path
            ? signedMedia('screenshots', entry.screenshot_path).catch(() => null)
            : Promise.resolve(null),
        ]).then(([clipUrl, shotUrl]) => {
          if (shotUrl) video.poster = shotUrl;
          video.src = clipUrl;
          media.classList.remove('is-loading');
          const box = window.SPPlayer?.enhance(video, { scoreEl: score, source: 'community' }) || media;
          /* Muted hover preview; click is the sound-on play. While
             previewing, a click unmutes instead of pausing. */
          const finePointer = window.matchMedia?.('(hover: hover) and (pointer: fine)').matches;
          const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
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
        media.replaceChildren(box, score, kind);
      } else if (entry.screenshot_path) {
        const img = el('img', '', 'post-screenshot');
        img.alt = 'Screenshot of the ending of ' + (entry.game_name || 'this game');
        img.loading = 'lazy';
        img.onload = () => media.classList.remove('is-loading');
        img.onerror = fail;
        media.replaceChildren(img, score, kind);
        signedMedia('screenshots', entry.screenshot_path)
          .then((url) => { img.src = url; })
          .catch(fail);
      } else {
        media.classList.remove('is-loading');
        const slab = el('div', '', 'post-media-empty');
        slab.append(el('span', (entry.game_name || 'S').trim()[0]?.toUpperCase() || 'S',
          'post-media-monogram'),
          el('span', 'Shared without clip or print', 'post-media-note'));
        media.replaceChildren(slab, score, kind);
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
      media.append(el('div', '', 'post-media-slab'), veil, score, kind);
    } else {
      media.append(el('div', '', 'post-media-slab'), score, kind);
      whenNearViewport(media, loadMedia);
    }
    card.append(media);

    const review = entry.review ? el('p', entry.review, 'post-review') : null;
    if (review) {
      if (entry.spoiler) review.classList.add('spoiler-blur');
      card.append(review);
    }

    const actions = el('div', '', 'post-actions');
    if (igdbId(entry.igdb_id)) {
      actions.append(btn('Game page', () => openGamePage(entry), 'post-action'));
    }
    actions.append(btn('View profile', () => show(entry.owner), 'post-action'));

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
        kudosBtn.textContent = given ? 'Kudos given' : 'Give kudos';
        kudosBtn.classList.toggle('is-given', given);
        kudosBtn.setAttribute('aria-pressed', String(given));
        count.textContent = n ? n + (n === 1 ? ' kudo' : ' kudos') : '';
      };
      render();
      actions.append(kudosBtn, count);
    } else if (ctx?.available) {
      const n = ctx.counts.get(entry.owner + '/' + entry.id) || 0;
      if (n) actions.append(el('span', n + (n === 1 ? ' kudo' : ' kudos'), 'kudos-count'));
    }

    /* Delete your own shared post: soft delete with inline
       confirm. The diary entry on this PC is explicitly not
       part of this. */
    if (entry.owner === ctx?.me) {
      const confirm = el('div', '', 'post-delete-confirm');
      confirm.hidden = true;
      confirm.append(el('span',
        'Remove from Community/Friends? Restorable for 7 days in Profile. ' +
        'Your local diary entry stays.'));
      confirm.append(btn('Delete shared post', async () => {
        await setEntryDeleted(entry, new Date().toISOString());
        const parent = card.parentNode;
        const next = card.nextSibling;
        card.remove();
        undoToast(entry, () => {
          if (parent) parent.insertBefore(card, next);
          confirm.hidden = true;
        });
        renderRecentlyDeleted().catch(() => {});
      }, 'post-action post-delete-yes'),
      btn('Keep it', () => { confirm.hidden = true; }, 'post-action'));
      actions.append(btn('Delete shared post', () => {
        confirm.hidden = false;
        confirm.scrollIntoView?.({ block: 'nearest' });
      }, 'post-action post-delete'));
      card.append(actions, confirm);
    } else {
      card.append(actions);
      if (ctx?.me) card.append(safety(entry.owner, entry.id, false));
    }
    return card;
  }


  /* Game page (Letterboxd layer, slice 1 — Dan, 2026-12-27).
     Aggregates come from game_stats() (migration 013): PUBLIC
     shared entries only, latest rating per person, average null
     until 3 people rated. Friends' ratings sit on top, read
     through normal RLS (friends/public posts they chose to share
     with you). Want/playing counts come only from game_wants —
     the explicit public mark below; the private shelf is never
     read here. Reviews reuse the feed card, spoiler veil and all.
     Every other-user string still lands via textContent. */
  async function openGamePage(game) {
    const id = igdbId(game?.igdb_id);
    mode = 'community';
    [...main.children].forEach((sec) => (sec.hidden = sec !== view));
    tabs.querySelectorAll('.tab-button').forEach((t) =>
      t.classList.toggle('is-active', t === tabCommunity));
    const back = btn('Back to feed', () => show(), 'post-action community-back');
    if (!id) {
      view.replaceChildren(el('p', 'Game page', 'eyebrow'), back,
        note('This game has no catalog match yet.',
          'Game pages aggregate by IGDB id. Log it from Discover → Any platform and it gets one.'));
      return;
    }
    view.replaceChildren(el('p', 'Game page', 'eyebrow'), back,
      el('p', 'Loading…', 'community-loading'));
    if (!configured() || !load()) {
      view.replaceChildren(el('p', 'Game page', 'eyebrow'), back,
        note('You are not signed in.',
          'Sign in with Discord in Settings to see community ratings. Your diary keeps working offline.'));
      return;
    }
    try {
      const me = (await session()).id;
      const embed = 'profiles!entries_owner_fkey(username,display_name,avatar_url)';
      const entriesFor = (filter) => call('/rest/v1/entries?select=*,' + embed +
          '&igdb_id=eq.' + id + '&deleted_at=is.null' + filter +
          '&order=updated_at.desc&limit=50').then(rows)
        .catch((e) => {
          /* Pre-007 profiles have no display_name/avatar_url. */
          if (!/display_name|avatar_url/.test(String(e?.serverMessage || ''))) throw e;
          return call('/rest/v1/entries?select=*,profiles!entries_owner_fkey(username)' +
            '&igdb_id=eq.' + id + '&deleted_at=is.null' + filter +
            '&order=updated_at.desc&limit=50').then(rows);
        });
      const [stats, reviews, links] = await Promise.all([
        call('/rest/v1/rpc/game_stats', { method: 'POST', body: { p_igdb_id: id } }),
        entriesFor('&visibility=eq.public'),
        call('/rest/v1/friendships?select=requester,addressee,status').then(rows),
      ]);
      const friendIds = [...new Set(links
        .filter((l) => l.status === 'accepted')
        .map((l) => (l.requester === me ? l.addressee : l.requester)))];
      let friendRows = [];
      if (friendIds.length) {
        friendRows = await entriesFor(
          '&owner=in.(' + friendIds.map(encodeURIComponent).join(',') + ')')
          .catch(() => []);
        const seen = new Set();
        friendRows = friendRows.filter((e) =>
          !seen.has(e.owner) && seen.add(e.owner));
      }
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

      const title = stats?.game_name || game.game_name || game.name || 'Untitled game';
      const nodes = [el('p', 'Game page', 'eyebrow'), back];
      const head = el('div', '', 'game-page-head');
      const cover = okImage(game.cover_url, COVER_HOSTS) ||
        okImage(stats?.cover_url, COVER_HOSTS);
      if (cover) {
        const img = el('img', '', 'game-page-cover');
        img.src = cover; img.alt = ''; img.loading = 'lazy';
        img.referrerPolicy = 'no-referrer';
        img.onerror = () => img.remove();
        head.append(img);
      }
      const headCopy = el('div', '', 'game-page-head-copy');
      headCopy.append(el('h3', title, 'community-owner'));
      const ratings = Number(stats?.ratings_count) || 0;
      const counts = el('p', '', 'community-lede');
      const paintCounts = () => {
        counts.textContent =
          (Number(stats?.finished_people) || 0) + ' finished · ' +
          (Number(stats?.want_count) || 0) + ' want to play · ' +
          (Number(stats?.playing_count) || 0) + ' playing · ' +
          (Number(stats?.reviews_count) || 0) + ' reviews';
      };
      paintCounts();
      headCopy.append(counts);
      head.append(headCopy);
      nodes.push(head);

      /* Average + distribution, or the honest not-enough state. */
      const agg = el('section', '', 'game-page-agg');
      if (ratings >= 3 && stats?.average !== null && stats?.average !== undefined) {
        const avg = el('div', '', 'game-page-average');
        avg.append(el('span', Number(stats.average).toFixed(1), 'post-rating'),
          el('span', 'community average · ' + ratings + ' ratings', 'post-meta'));
        agg.append(avg);
        const dist = stats.distribution || {};
        const max = Math.max(1, ...Object.values(dist).map(Number));
        const hist = el('div', '', 'game-page-hist');
        hist.setAttribute('aria-label', 'Rating distribution');
        for (let bucket = 0; bucket <= 10; bucket += 1) {
          const n = Number(dist[String(bucket)]) || 0;
          const row = el('div', '', 'game-page-hist-row');
          const barWrap = el('span', '', 'game-page-hist-bar-wrap');
          const bar = el('span', '', 'game-page-hist-bar');
          bar.style.width = Math.round((n / max) * 100) + '%';
          barWrap.append(bar);
          row.append(el('span', String(bucket), 'game-page-hist-label'),
            barWrap, el('span', n ? String(n) : '', 'post-meta'));
          hist.append(row);
        }
        agg.append(hist);
      } else {
        agg.append(el('p',
          'Not enough ratings yet — ' + ratings + ' of 3 needed for a ' +
          'community average. Individual public reviews are below.',
          'community-lede'));
      }
      nodes.push(agg);

      /* Explicit public want/playing mark. This button is the
         consent: nothing about the private shelf is published. */
      const markRow = el('div', '', 'game-page-marks');
      markRow.append(el('span',
        'Count me publicly as:', 'post-meta'));
      const markButtons = {};
      const paintMarks = () => {
        Object.entries(markButtons).forEach(([mark, b]) => {
          const active = stats?.my_mark === mark;
          b.classList.toggle('is-given', active);
          b.setAttribute('aria-pressed', String(active));
        });
      };
      ['want', 'playing'].forEach((mark) => {
        const b = btn(mark === 'want' ? 'Want to play' : 'Playing', async () => {
          const prev = stats.my_mark || null;
          if (prev === mark) {
            await call('/rest/v1/game_wants?owner=eq.' + encodeURIComponent(me) +
              '&igdb_id=eq.' + id, { method: 'DELETE' });
            stats.my_mark = null;
            stats[mark + '_count'] = Math.max(0, (Number(stats[mark + '_count']) || 1) - 1);
          } else {
            await call('/rest/v1/game_wants?on_conflict=owner,igdb_id', {
              method: 'POST',
              headers: { Prefer: 'resolution=merge-duplicates' },
              body: { owner: me, igdb_id: id, mark,
                game_name: String(title).slice(0, 200),
                updated_at: new Date().toISOString() },
            });
            if (prev) stats[prev + '_count'] =
              Math.max(0, (Number(stats[prev + '_count']) || 1) - 1);
            stats[mark + '_count'] = (Number(stats[mark + '_count']) || 0) + 1;
            stats.my_mark = mark;
          }
          window.SPAnalytics?.track('game_want_marked',
            { mark: stats.my_mark || 'none' });
          paintMarks(); paintCounts();
        }, 'post-action');
        markButtons[mark] = b;
        markRow.append(b);
      });
      paintMarks();
      nodes.push(markRow);

      if (friendRows.length) {
        const sec = el('section', '', 'game-page-friends');
        sec.append(el('h3', 'From your friends', 'game-page-section'));
        friendRows.forEach((e) => {
          const author = e.profiles || {};
          const row = el('div', '', 'friend-invite');
          const who = btn('', () => show(e.owner), 'post-author friend-link');
          who.append(avatarEl(author),
            el('span', author.display_name || author.username || 'player'));
          row.append(who, el('span',
            Number(e.rating) + '/10 · ' + relativeTime(e.updated_at) +
            (e.visibility === 'public' ? ' · public' : ' · friends only'),
            'post-meta'));
          sec.append(row);
        });
        nodes.push(sec);
      }

      const reviewsSec = el('section', '', 'game-page-reviews');
      reviewsSec.append(el('h3', 'Community reviews', 'game-page-section'));
      if (reviews.length) {
        reviews.forEach((e) => reviewsSec.append(post(e, kudosCtx)));
      } else {
        reviewsSec.append(el('p',
          'No public reviews yet. Share an ending as Community (public) ' +
          'and it lands here.', 'community-lede'));
      }
      nodes.push(reviewsSec);
      view.replaceChildren(...nodes);
      window.SPAnalytics?.track('game_page_viewed', {
        ratings_bucket: ratings === 0 ? '0' : ratings < 3 ? '1-2'
          : ratings < 10 ? '3-9' : '10+',
        has_friends: friendRows.length > 0,
      });
    } catch (e) {
      console.warn('[community] game page', e);
      const missing = e?.code === 'PGRST202' || e?.code === 'PGRST204' ||
        /game_stats|igdb_id|game_wants/.test(String(e?.serverMessage || ''));
      view.replaceChildren(el('p', 'Game page', 'eyebrow'), back,
        note(missing
          ? 'The game page needs a database update first: run ' +
            'supabase/013_game_page.sql in the Supabase SQL editor, then try again.'
          : friendly(e),
          'Nothing was changed in your diary.'),
        btn('Try again', () => openGamePage(game)));
    }
  }
  document.addEventListener('savepoint:open-game-page', (e) => {
    openGamePage(e.detail || {}).catch((err) => console.warn('[community]', err));
  });

  /* Recently deleted: the 7-day restore window, in the local
     Profile tab (own posts only; nobody else can read the trash).
     Rendered by community.js because it needs the session; the
     local profile in app.js stays untouched. */
  const trashSection = el('section', '', 'recently-deleted');
  trashSection.id = 'recentlyDeleted';
  const profileView = document.getElementById('profileView');
  if (profileView) profileView.append(trashSection);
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
          'when you open Savepoint.', 'community-lede trash-note'));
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
  tabs.addEventListener('click', (e) => {
    if (e.target.closest('.tab-button')?.dataset.view === 'profile') {
      renderRecentlyDeleted().catch(() => {});
    }
  });
  renderRecentlyDeleted().catch(() => {});

  async function show(owner) {
    const title = mode === 'friends' ? 'Friends' : 'Community';
    const skeleton = el('div', '', 'feed-skeleton');
    skeleton.setAttribute('aria-busy', 'true');
    skeleton.setAttribute('aria-label', 'Loading feed');
    for (let i = 0; i < 3; i += 1) {
      const ghost = el('article', '', 'post post-skeleton');
      ghost.setAttribute('aria-hidden', 'true');
      ghost.append(el('div', '', 'skeleton-line skeleton-author'),
        el('div', '', 'skeleton-line skeleton-title'),
        el('div', '', 'skeleton-media'),
        el('div', '', 'skeleton-line skeleton-review'));
      skeleton.append(ghost);
    }
    view.replaceChildren(el('p', mode === 'friends' ? 'Endings from your friends' : 'Endings from everyone', 'eyebrow'),
      skeleton);
    const nodes = [el('p', mode === 'friends' ? 'Endings from your friends' : 'Endings from everyone', 'eyebrow')];

    if (!configured()) {
      nodes.push(
        el('p', 'Endings shared by other players will live here.', 'community-lede'),
        note('Community is not set up yet.',
          'It needs a Supabase project (supabase/README.md has the steps). Until then nothing is synced and your diary keeps working offline.'));
      view.replaceChildren(...nodes);
      return;
    }
    if (!load()) {
      nodes.push(
        el('p', mode === 'friends'
          ? 'Endings from people you actually know.'
          : 'Public endings from the whole community.', 'community-lede'),
        note('You are not signed in.',
          'Sign in with Discord in Settings to see this feed and share your own endings. Your diary keeps working offline either way.'));
      view.replaceChildren(...nodes);
      return;
    }

    try {
      await purgeExpiredMine();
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
      const fetchEntries = () => call('/rest/v1/entries?select=*,' + embed + '&deleted_at=is.null&order=updated_at.desc&limit=30' + feedFilter)
        .catch((e) => {
          if (missingColumn(e, 'display_name') || missingColumn(e, 'avatar_url') ||
              /display_name|avatar_url/.test(String(e.serverMessage || ''))) {
            return call('/rest/v1/entries?select=*,profiles!entries_owner_fkey(username)&deleted_at=is.null&order=updated_at.desc&limit=30' + feedFilter);
          }
          if (!feedFilter.includes('visibility')) throw e;
          console.warn('[community] public-feed migration missing, retrying unfiltered', e);
          return call('/rest/v1/entries?select=*,' + embed + '&deleted_at=is.null&order=updated_at.desc&limit=30');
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

      if (owner) {
        nodes.push(btn('Back to feed', () => show(), 'post-action community-back'));
        const profile = el('div', '', 'profile-head');
        profile.append(el('p', owner === me ? 'Your profile' : 'Player profile', 'eyebrow'));
        const profileTitle = el('div', '', 'post-author');
        profileTitle.append(avatarEl(profileOf(owner), 'avatar-lg'),
          el('h3', name(owner), 'community-owner'));
        profile.append(profileTitle,
          el('p', entries.length + (entries.length === 1 ? ' shared ending' : ' shared endings') +
            (entries.length ? ' · ' + (entries.reduce((a, e) => a + Number(e.rating || 0), 0) / entries.length).toFixed(1) + ' average' : ''),
            'community-lede'));
        nodes.push(profile);
        // Their Top 4 (005). Missing migration = honest note, feed below still works.
        try {
          const favs = rows(await call('/rest/v1/profile_favorites?select=*&owner=eq.' +
            encodeURIComponent(owner) + '&order=position.asc'));
          const top = el('div', '', 'profile-top4');
          top.append(el('h3', 'Top 4'));
          if (favs.length) {
            const grid = el('div', '', 'profile-top4-grid');
            favs.forEach((f) => {
              const cell = el('div', '', 'profile-top4-cell');
              const favCover = okImage(f.cover_url, COVER_HOSTS);
              if (favCover) {
                const img = el('img'); img.src = favCover; img.alt = ''; img.loading = 'lazy';
                img.referrerPolicy = 'no-referrer';
                img.onerror = () => img.remove();
                cell.append(img);
              }
              cell.append(el('span', f.game_name, 'profile-top4-name'),
                el('span', String(f.rating) + '/10', 'profile-top4-rating'));
              if (igdbId(f.igdb_id)) {
                cell.append(btn('Game page', () => openGamePage(f), 'post-action'));
              }
              grid.append(cell);
            });
            top.append(grid);
          } else {
            top.append(el('p', 'No favorites pinned yet.', 'community-lede'));
          }
          nodes.push(top);
        } catch (e) {
          console.warn('[community] profile favorites unavailable (005 migration?)', e);
          nodes.push(note('Favorites are not available yet.',
            'They need supabase/005_profile_favorites.sql run in the Supabase SQL editor. Shared endings below still work.'));
        }
      } else if (mode === 'friends') {
        nodes.push(el('p', 'Endings from people you actually know. Sharing defaults to friends; public is always a deliberate choice.', 'community-lede'));
        const tools = el('div', '', 'friends-tools');
        tools.append(el('h3', 'Your circle'));
        if (myCode) {
          const codeRow = el('div', '', 'friend-code-row friend-ticket');
          const codeEl = el('span', myCode, 'friend-code');
          const codeBarcode = barcodeEl(myCode);
          codeRow.append(el('span', 'Your friend code', 'kudos-count'), codeEl, codeBarcode,
            btn('Copy', async (b) => {
              await navigator.clipboard.writeText(codeEl.textContent);
              b.textContent = 'Copied';
              setTimeout(() => { b.textContent = 'Copy'; }, 1600);
            }, 'post-action'),
            btn('Rotate', async (b) => {
              const fresh = await call('/rest/v1/rpc/rotate_friend_code',
                { method: 'POST', body: {} });
              if (typeof fresh === 'string' && fresh) {
                codeEl.textContent = fresh;
                codeBarcode.replaceWith(barcodeEl(fresh));
                b.textContent = 'Rotated';
              }
            }, 'post-action'));
          tools.append(codeRow);
        }
        const input = el('input');
        input.type = 'text';
        input.placeholder = 'Friend code';
        input.setAttribute('aria-label', 'Friend code');
        const addRow = el('div', '', 'friend-add-row');
        addRow.append(input, btn('Add friend', async () => {
          if (!input.value.trim()) throw new Error('Paste a friend code first.');
          await call('/rest/v1/rpc/request_friend', { method: 'POST', body: { code: input.value.trim() } });
          window.SPAnalytics?.track('friend_invite_sent');
          await show();
        }));
        tools.append(addRow);
        /* Search by username (007 RPC, minimum identity only).
           Discord's own friend list needs the restricted
           relationships.read scope — not promised; code + search
           is the path (see TODO). */
        const searchInput = el('input');
        searchInput.type = 'text';
        searchInput.placeholder = 'Search username';
        searchInput.setAttribute('aria-label', 'Search username');
        const searchResults = el('div', '', 'friend-search-results');
        const searchRow = el('div', '', 'friend-add-row');
        searchRow.append(searchInput, btn('Search', async () => {
          const q = searchInput.value.trim();
          if (q.length < 2) throw new Error('Type at least 2 characters.');
          let found;
          try {
            found = rows(await call('/rest/v1/rpc/search_profiles', { method: 'POST', body: { query: q } }));
          } catch (e) {
            throw new Error('Username search needs supabase/007_identity_privacy.sql run first. Friend codes still work.');
          }
          searchResults.replaceChildren();
          if (!found.length) {
            searchResults.append(el('p', 'Nobody found with that username. Try their friend code instead.', 'community-lede'));
            return;
          }
          found.forEach((pr) => {
            const row = el('div', '', 'friend-invite');
            const who = el('span', '', 'post-author');
            who.append(avatarEl(pr), el('span',
              (pr.display_name || pr.username) + ' @' + pr.username));
            row.append(who, btn('Add', async (b) => {
              await call('/rest/v1/rpc/request_friend_by_id', { method: 'POST', body: { target: pr.id } });
              window.SPAnalytics?.track('friend_invite_sent');
              b.textContent = 'Requested';
            }, 'post-action'));
            searchResults.append(row);
          });
        }));
        tools.append(searchRow, searchResults);
        const pending = links.filter((l) => l.status === 'pending' && l.addressee === me);
        if (pending.length) {
          const invites = el('div', '', 'friend-invites');
          invites.append(el('h3', 'Invites'));
          pending.forEach((l) => {
            const row = el('div', '', 'friend-invite');
            const who = el('span', '', 'post-author');
            who.append(avatarEl(profileOf(l.requester)),
              el('span', name(l.requester) + ' wants to be friends'));
            row.append(who,
              btn('Accept', async () => {
                await call('/rest/v1/friendships?requester=eq.' + encodeURIComponent(l.requester) + '&addressee=eq.' + me,
                  { method: 'PATCH', body: { status: 'accepted' } });
                window.SPAnalytics?.track('friend_accepted');
                await show();
              }, 'post-action'),
              btn('Decline', async () => {
                await call('/rest/v1/friendships?requester=eq.' + encodeURIComponent(l.requester) + '&addressee=eq.' + me,
                  { method: 'DELETE' });
                await show();
              }, 'post-action'));
            invites.append(row);
          });
          tools.append(invites);
        }
        const outgoing = links.filter((l) => l.status === 'pending' && l.requester === me);
        if (outgoing.length) {
          tools.append(el('p', 'Waiting on: ' + outgoing.map((l) => name(l.addressee)).join(', '),
            'community-lede'));
        }
        nodes.push(tools);
        if (friendIds.size) {
          const list = el('div', '', 'friends-list');
          list.append(el('h3', friendIds.size + (friendIds.size === 1 ? ' friend' : ' friends')));
          [...friendIds].forEach((id) => {
            const recent = fetched.find((e) => e.owner === id);
            const row = el('div', '', 'friend-invite');
            const who = btn('', () => show(id), 'post-author friend-link');
            who.append(avatarEl(profileOf(id)), el('span', name(id)));
            row.append(who, el('span', recent
              ? 'finished ' + recent.game_name + ' · ' + recent.rating + '/10 · ' + relativeTime(recent.updated_at)
              : 'no shared endings yet', 'post-meta'));
            row.append(safety(id, '', true));
            list.append(row);
          });
          nodes.push(list);
        }
        // Missing before migration 010: then there is simply no list.
        const blocked = await call('/rest/v1/rpc/my_blocks', { method: 'POST', body: {} }).catch(() => null);
        if (Array.isArray(blocked) && blocked.length) {
          const list = el('div', '', 'friends-list');
          list.append(el('h3', 'Blocked'));
          blocked.forEach((p) => {
            const row = el('div', '', 'friend-invite');
            row.append(el('span', p.username), btn('Unblock', async () => {
              await call('/rest/v1/blocks?blocked=eq.' + encodeURIComponent(p.id), { method: 'DELETE' });
              await show();
            }, 'post-action'));
            list.append(row);
          });
          nodes.push(list);
        }
      } else {
        nodes.push(el('p', 'Public endings from the whole community. Yours only appear here if you share an entry as Community (public); friends-only shares stay in Friends.', 'community-lede'));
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

      if (owner && kudosCtx.available) {
        const received = [...kudosCtx.counts.entries()]
          .filter(([key]) => key.startsWith(owner + '/'))
          .reduce((a, [, n]) => a + n, 0);
        if (received) nodes.push(el('p', received + (received === 1 ? ' kudo' : ' kudos') + ' received', 'kudos-count'));
      }
      if (entries.length) nodes.push(...entries.map((e) => post(e, kudosCtx)));
      else nodes.push(note(mode === 'friends'
        ? 'Nothing from friends yet.'
        : 'Nothing public yet.',
        mode === 'friends'
          ? 'Add a friend with their code above, or share an entry from your diary.'
          : 'Share an entry as Community (public) from your diary to start the feed.'));
    } catch (e) {
      console.warn('[community]', e);
      nodes.push(note(friendly(e), 'Nothing was changed in your diary.'),
        btn('Try again', () => show(owner)));
    }

    if (mode === 'friends' && !owner) {
      const field = el('div', '', 'webhook-field');
      const hook = el('input');
      hook.type = 'password';
      hook.placeholder = 'https://discord.com/api/webhooks/…';
      hook.value = localStorage.getItem('savepoint.webhook') || '';
      hook.onchange = () => localStorage.setItem('savepoint.webhook', hook.value.trim());
      const hookLabel = el('label', 'Discord channel webhook');
      hookLabel.append(hook);
      field.append(hookLabel);
      nodes.push(field);
    }
    view.replaceChildren(...nodes);
  }
})();
