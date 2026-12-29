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
      const s = JSON.parse(localStorage.getItem('hundy.session'));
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
    localStorage.setItem('hundy.session', JSON.stringify({ ...s, access: d.access_token, refresh: d.refresh_token || s.refresh }));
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
    eventApi.listen('hundy://entry-saved', async (event) => {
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
          game_name: e.game_name, appid: e.appid ?? null,
          cover_url: okImage(e.cover_url, COVER_HOSTS), rating: e.rating,
          igdb_id: igdbId(e.igdb_id),
          updated_at: new Date().toISOString(),
        }));
        const postRows = async (rowsToPost) => {
          try {
            await call('/rest/v1/profile_favorites',
              { method: 'POST', body: rowsToPost });
          } catch (e) {
            if (!missingColumn(e, 'igdb_id')) throw e;
            await call('/rest/v1/profile_favorites', {
              method: 'POST',
              body: rowsToPost.map(({ igdb_id, ...rest }) => rest),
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
  const tabCommunity = el('button', 'Community', 'tab-button');
  const tabFriends = el('button', 'Friends', 'tab-button');
  tabCommunity.dataset.view = 'community';
  tabFriends.dataset.view = 'friends';
  [tabCommunity, tabFriends].forEach((t) => {
    t.type = 'button';
    t.setAttribute('aria-selected', 'false');
    tabs.insertBefore(t, tabs.lastElementChild);
  });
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
  tabs.addEventListener('click', (e) => {
    const picked = e.target.closest('.tab-button');
    if (picked && picked !== tabCommunity && picked !== tabFriends) {
      view.hidden = true;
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
      (entry.owner === ctx?.me ? 'you · finished' : 'finished'), 'feed-sub'));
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
        if (cover) {
          const img = el('img', '', 'post-screenshot');
          img.alt = ''; img.loading = 'lazy'; img.referrerPolicy = 'no-referrer';
          img.onerror = () => img.remove();
          img.src = cover;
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
    if (igdbId(entry.igdb_id)) {
      actions.append(btn('Game page', () => openGamePage(entry), 'post-action'));
    }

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
    markTab(tabCommunity);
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
    view.replaceChildren(skeleton);
    const nodes = [];
    let emptyState = null;
    let ownerCounters = null;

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

        /* Same identity poster as the own Profile, faithful to
           the approved prototype: dark left column, flat accent
           mass right with the avatar inside it and the average
           anchored bottom-right, counters above the white rule,
           hang meta below it. No game art, no competing header;
           Back to feed rides quietly in the hang row. Their
           shelf and friend count are not public data, so those
           counters name what is actually visible instead. */
        const poster = el('div', '', 'profile-hero community-profile-hero');
        const mainCol = el('div', '', 'ph-main');
        const ghost = el('span', initial, 'ph-ghost');
        ghost.setAttribute('aria-hidden', 'true');
        const outlined = el('p', 'Every ending, kept', 'ph-outlined');
        outlined.setAttribute('aria-hidden', 'true');
        const bio = el('p', '', 'ph-bio');
        const bioLead = el('strong',
          entries.length + (entries.length === 1 ? ' shared ending' : ' shared endings'));
        bio.append(bioLead, document.createTextNode(
          ' — ' + clips + (clips === 1 ? ' ending clip' : ' ending clips') + ' shared.' +
          (topEntry && Number(topEntry.rating) >= 11
            ? ' ' + (topEntry.game_name || 'One game') + ' is the 11.' : '')));
        const counters = el('div', '', 'ph-counters');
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
        const dissolve = el('div', '', 'ph-dissolve');
        dissolve.setAttribute('aria-hidden', 'true');
        for (let i = 0; i < 56; i += 1) {
          const sq = el('span');
          sq.style.opacity = String(Math.max(0, 1 - (i % 28) / 28 - (i >= 28 ? .35 : 0)));
          dissolve.append(sq);
        }
        mainCol.append(ghost,
          el('p', 'Profile · public identity', 'ph-kicker'),
          outlined, el('h3', ownerName, 'ph-name'), bio, counters, dissolve);

        const mass = el('div', '', 'ph-mass');
        const massGhost = el('span', initial, 'ph-mass-ghost');
        massGhost.setAttribute('aria-hidden', 'true');
        const avatarWrap = el('span', initial, 'ph-avatar');
        const avatarUrl = okImage(who.avatar_url,
          ['cdn.discordapp.com', 'media.discordapp.net']);
        if (avatarUrl) {
          const img = el('img');
          img.src = avatarUrl; img.alt = ''; img.referrerPolicy = 'no-referrer';
          img.onerror = () => { img.remove(); avatarWrap.textContent = initial; };
          avatarWrap.textContent = '';
          avatarWrap.append(img);
        }
        const avgLabel = el('div', '', 'ph-average-label');
        avgLabel.append(el('p', 'Average score'),
          el('p', rated.length + (rated.length === 1 ? ' score' : ' scores') +
            (elevens ? ' · ' + elevens + (elevens === 1 ? ' eleven' : ' elevens') : '')));
        const avgEl = el('p', avg, 'ph-average');
        avgEl.setAttribute('aria-label', 'Average score ' + avg + ' of 10');
        mass.append(massGhost, avatarWrap, avgLabel, avgEl);

        const hang = el('div', '', 'ph-hang');
        hang.append(
          el('p', (who.username ? '@' + who.username + ' · ' : '') +
            'Top 10 · shared endings', 'ph-hang-meta'),
          btn('Back to feed', () => show(), 'btn btn-ghost community-back'));
        poster.append(mainCol, mass, hang);
        nodes.push(poster);

        // Their Top 10 in their saved order (005; capacity 10 via
        // 015, order via profile_favorites.position). Five slots
        // show until a sixth is pinned, then ten. Every card
        // shows its position, never a generic badge.
        try {
          const favs = rows(await call('/rest/v1/profile_favorites?select=*&owner=eq.' +
            encodeURIComponent(owner) + '&order=position.asc')).slice(0, 10);
          const top = el('div', '', 'top-four community-top10');
          const topHead = el('div', '', 'profile-sec-head');
          topHead.append(el('h3', 'Top 10'),
            el('p', 'In ' + ownerName + '’s order'));
          top.append(topHead);
          const grid = el('div', '', 'top-four-grid' + (favs.length > 5 ? ' is-expanded' : ''));
          favs.forEach((f, rank) => {
            const cell = el('article', '', 'top10-cell');
            const wrap = el('span', '', 'cover-wrap top10-wrap');
            const favCover = okImage(f.cover_url, COVER_HOSTS);
            if (favCover) {
              const img = el('img'); img.src = favCover; img.alt = ''; img.loading = 'lazy';
              img.referrerPolicy = 'no-referrer';
              img.onerror = () => img.remove();
              wrap.append(img);
            } else {
              wrap.append(el('span', ((f.game_name || '').match(/\p{L}/u)?.[0] || 'S').toUpperCase(),
                'post-media-monogram'));
            }
            const overlay = el('span', '', 'card-overlay');
            overlay.setAttribute('aria-hidden', 'true');
            wrap.append(el('span', '#' + (rank + 1), 'top10-rank'),
              el('span', String(f.rating),
                'rating-badge' + (Number(f.rating) >= 11 ? ' is-eleven' : '')),
              overlay);
            cell.append(wrap, el('span', f.game_name, 'top10-name'));
            if (igdbId(f.igdb_id)) {
              cell.append(btn('Game page', () => openGamePage(f), 'post-action'));
            }
            grid.append(cell);
          });
          const slots = favs.length > 5 ? 10 : 5;
          for (let i = favs.length; i < slots; i += 1) {
            const slot = el('div', '', 'top-four-slot');
            slot.textContent = favs.length ? '—' : 'No favorites pinned yet';
            grid.append(slot);
          }
          top.append(grid);
          nodes.push(top);
        } catch (e) {
          console.warn('[community] profile favorites unavailable (005 migration?)', e);
          nodes.push(note('Favorites are not available yet.',
            'They need supabase/005_profile_favorites.sql run in the Supabase SQL editor. Shared endings below still work.'));
        }
      } else if (mode === 'friends') {
        const pending = links.filter((l) => l.status === 'pending' && l.addressee === me);
        const outgoing = links.filter((l) => l.status === 'pending' && l.requester === me);
        nodes.push(screenHead('friends',
          friendIds.size + (friendIds.size === 1 ? ' friend' : ' friends') +
          ' · ' + pending.length +
          (pending.length === 1 ? ' invite waiting' : ' invites waiting')));
        if (!friendIds.size && !pending.length) {
          emptyState = stateBlock('empty', 'friends', myCode);
        }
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
        findInput.placeholder = '@username or SP-0000-X';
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
          if (/^SP-[A-Za-z0-9-]+$/i.test(q)) {
            const invite = btn('Invite', async (b) => {
              await call('/rest/v1/rpc/request_friend', { method: 'POST', body: { code: q } });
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
        if (owner) {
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
          nodes.push(note('Nothing shared yet.', 'Shared endings will land here.'));
        }
      }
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
      hook.value = localStorage.getItem('hundy.webhook') || '';
      hook.onchange = () => localStorage.setItem('hundy.webhook', hook.value.trim());
      const hookLabel = el('label', 'Discord channel webhook');
      hookLabel.append(hook);
      field.append(hookLabel);
      nodes.push(field);
    }
    view.replaceChildren(...nodes);
  }
})();
