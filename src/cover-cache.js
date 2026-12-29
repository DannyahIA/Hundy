/* Hundy cover cache: disk cache for cover art (Steam CDN, IGDB, ...).
   Cache Storage API when available, in-memory Map otherwise. Covers are
   downscaled to max 300px wide WebP thumbnails before storing. Everything
   here is best-effort: no function throws to the caller, and any failure
   (CORS, tainted canvas, quota, no Cache Storage) silently falls back to
   the original URL so <img> rendering keeps working exactly as before.
   No analytics, no content leaves the device. See docs/CATALOG.md. */
(() => {
  'use strict';
  const CACHE_NAME = 'hundy-covers-v1';
  const INDEX_KEY = 'hundy.covers.index'; // {url: {at, bytes}} sidecar
  const TTL_MS = 90 * 24 * 3600 * 1000;
  const MAX_WIDTH = 300;
  const QUALITY = 0.85;

  const hasCacheStorage = typeof caches !== 'undefined' && !!caches.open;
  const memory = new Map();      // url -> Blob (fallback store)
  const objectUrls = new Map();  // url -> objectURL handed out (revoked on clear/prune)
  const inflight = new Map();    // url -> Promise, dedupes concurrent puts
  let cachePromise = null;

  const store = {
    get(k) { try { return localStorage.getItem(k); } catch { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch { /* full/blocked: drop */ } },
    del(k) { try { localStorage.removeItem(k); } catch { /* ignore */ } },
  };

  function loadIndex() {
    if (indexCache) return indexCache;
    try {
      const raw = JSON.parse(store.get(INDEX_KEY) || '{}');
      indexCache = raw && typeof raw === 'object' ? raw : {};
      return indexCache;
    } catch { indexCache = {}; return indexCache; }
  }
  /* Index writes are debounced: writing 40 covers used to parse +
     stringify the whole sidecar 40 times on the render path. */
  let indexCache = null, indexTimer = null;
  function saveIndex(index) {
    indexCache = index;
    clearTimeout(indexTimer);
    indexTimer = setTimeout(() => {
      store.set(INDEX_KEY, JSON.stringify(indexCache || {}));
    }, 400);
  }

  function openCache() {
    if (!hasCacheStorage) return Promise.resolve(null);
    if (!cachePromise) cachePromise = caches.open(CACHE_NAME).catch(() => null);
    return cachePromise;
  }

  const cacheable = (url) => typeof url === 'string' && /^https?:\/\//i.test(url);

  function handOut(url, blob) {
    let objectUrl = objectUrls.get(url);
    if (!objectUrl) {
      objectUrl = URL.createObjectURL(blob);
      objectUrls.set(url, objectUrl);
    }
    return objectUrl;
  }
  function revoke(url) {
    const objectUrl = objectUrls.get(url);
    if (objectUrl) { try { URL.revokeObjectURL(objectUrl); } catch { /* ignore */ } }
    objectUrls.delete(url);
  }

  /* Downscale to a WebP (or JPEG) thumbnail. Returns the original blob
     untouched when it is already narrow enough, undecodable, animated, or
     when canvas export is blocked (tainted canvas / no WebP encoder). */
  async function toThumbnail(blob) {
    try {
      if (!/^image\//.test(blob.type) || blob.type === 'image/gif' || blob.type === 'image/svg+xml') return blob;
      let bitmap = null, img = null, tmpUrl = null;
      if (typeof createImageBitmap === 'function') {
        bitmap = await createImageBitmap(blob).catch(() => null);
      }
      if (!bitmap) {
        tmpUrl = URL.createObjectURL(blob);
        img = new Image();
        await new Promise((resolve, reject) => {
          img.onload = resolve; img.onerror = reject; img.src = tmpUrl;
        });
      }
      const srcW = (bitmap || img).width, srcH = (bitmap || img).height;
      try {
        if (!srcW || srcW <= MAX_WIDTH) return blob;
        const canvas = document.createElement('canvas');
        canvas.width = MAX_WIDTH;
        canvas.height = Math.max(1, Math.round(srcH * MAX_WIDTH / srcW));
        canvas.getContext('2d').drawImage(bitmap || img, 0, 0, canvas.width, canvas.height);
        const encode = (type) => new Promise((resolve) => {
          try { canvas.toBlob(resolve, type, QUALITY); } catch { resolve(null); }
        });
        let out = await encode('image/webp');
        if (!out || out.type !== 'image/webp') out = await encode('image/jpeg');
        // Only keep the conversion when it actually saved bytes.
        return out && out.size < blob.size ? out : blob;
      } finally {
        if (bitmap && bitmap.close) bitmap.close();
        if (tmpUrl) URL.revokeObjectURL(tmpUrl);
      }
    } catch { return blob; }
  }

  async function readBlob(url) {
    try {
      if (memory.has(url)) return memory.get(url);
      const cache = await openCache();
      if (!cache) return null;
      const res = await cache.match(url);
      return res ? await res.blob() : null;
    } catch { return null; }
  }

  async function writeBlob(url, blob) {
    const cache = await openCache();
    if (cache) {
      await cache.put(url, new Response(blob, {
        headers: { 'Content-Type': blob.type || 'application/octet-stream' },
      }));
    } else {
      memory.set(url, blob);
    }
    const index = loadIndex();
    index[url] = { at: Date.now(), bytes: blob.size };
    saveIndex(index);
  }

  async function drop(url) {
    revoke(url);
    memory.delete(url);
    try {
      const cache = await openCache();
      if (cache) await cache.delete(url);
    } catch { /* ignore */ }
    const index = loadIndex();
    if (url in index) { delete index[url]; saveIndex(index); }
  }

  /* Cached copy only, no network. -> objectURL or null. */
  async function get(url) {
    if (!cacheable(url)) return null;
    try {
      const blob = await readBlob(url);
      return blob ? handOut(url, blob) : null;
    } catch { return null; }
  }

  /* Fetch + thumbnail + store. -> objectURL on success, the original URL
     on any failure (CORS refusal included: Steam/IGDB CDNs normally send
     CORS headers, but a refusal must never break cover rendering). */
  function put(url) {
    if (!cacheable(url)) return Promise.resolve(url || null);
    if (inflight.has(url)) return inflight.get(url);
    const job = (async () => {
      try {
        const existing = await get(url);
        if (existing) return existing;
        const res = await fetch(url, { mode: 'cors', credentials: 'omit' });
        if (!res.ok) return url;
        const blob = await toThumbnail(await res.blob());
        await writeBlob(url, blob);
        return handOut(url, blob);
      } catch { return url; }
      finally { inflight.delete(url); }
    })();
    inflight.set(url, job);
    return job;
  }

  /* What renderers should call: cached blob URL when we have one,
     otherwise fetch-and-cache, otherwise the original URL. Non-http(s)
     values (data:, blob:, asset:, empty) pass straight through. */
  async function resolve(url) {
    if (!cacheable(url)) return url || null;
    try { return (await get(url)) || (await put(url)); }
    catch { return url; }
  }

  /* Intelligent prefetch (Dan, 2026-12-29): art loads before the
     click, never at the cost of the click. One shared priority
     queue for every surface -- visible first, probable next
     (hover/focus intent, search results, the next grid rows),
     background last -- with hard bounds so it cannot download
     forever: 3 concurrent, a capped queue, a per-session budget,
     idle-time starts, and a full stop on save-data / 2g for
     anything but explicit intent. Covers go through put() (the
     300px WebP thumbnail cache); banners preload the original
     into the HTTP cache and decode it, because hero art must
     never be the thumbnail. Everything dedupes by URL across
     calls; re-queueing at a higher priority promotes the job. */
  const PREFETCH = {
    queue: [],          // {url, kind, priority, seq}
    queued: new Map(),  // url -> job (promotion + dedupe)
    seen: new Set(),    // urls already fetched this session
    active: 0,
    seq: 0,
    budget: 420,        // fetches per session, all surfaces
    scheduled: false,
  };
  const CONCURRENCY = 3;
  const QUEUE_CAP = 240;

  function connectionFrugal() {
    try {
      const c = navigator.connection;
      return Boolean(c && (c.saveData || /(^|-)2g$/.test(c.effectiveType || '')));
    } catch { return false; }
  }

  function prefetchOne(job) {
    if (job.kind === 'banner') {
      return new Promise((resolve) => {
        const img = new Image();
        img.decoding = 'async';
        img.onload = () => {
          if (img.decode) img.decode().catch(() => {}).finally(resolve);
          else resolve();
        };
        img.onerror = () => resolve();
        img.src = job.url;
      });
    }
    return put(job.url).catch(() => {});
  }

  function pumpPrefetch() {
    PREFETCH.scheduled = false;
    while (PREFETCH.active < CONCURRENCY && PREFETCH.queue.length) {
      /* Background work never competes with a hidden window or a
         frugal connection; intent (priority >= 3) still runs. */
      const head = PREFETCH.queue[0];
      if ((document.hidden || connectionFrugal()) && head.priority < 3) {
        schedulePrefetch(1200);
        return;
      }
      const job = PREFETCH.queue.shift();
      PREFETCH.queued.delete(job.url);
      if (PREFETCH.seen.has(job.url) || PREFETCH.budget <= 0) continue;
      PREFETCH.seen.add(job.url);
      PREFETCH.budget -= 1;
      PREFETCH.active += 1;
      prefetchOne(job).finally(() => {
        PREFETCH.active -= 1;
        pumpPrefetch();
      });
    }
  }

  function schedulePrefetch(delay) {
    if (PREFETCH.scheduled) return;
    PREFETCH.scheduled = true;
    const run = () => pumpPrefetch();
    if (delay) setTimeout(run, delay);
    else if (typeof requestIdleCallback === 'function') {
      requestIdleCallback(run, { timeout: 1500 });
    } else setTimeout(run, 60);
  }

  /* items: [{url, kind: 'cover'|'banner', priority}] or plain
     URLs. Priorities: 3 intent (hover/focus), 2 visible/next,
     1 probable (other screens), 0 background. Fire-and-forget;
     returns how many jobs were accepted. */
  function prefetch(items, defaults) {
    const list = Array.isArray(items) ? items : [];
    const kind0 = (defaults && defaults.kind) || 'cover';
    const prio0 = Number(defaults && defaults.priority) || 0;
    let accepted = 0;
    for (const item of list) {
      const url = typeof item === 'string' ? item : item && item.url;
      if (!cacheable(url) || PREFETCH.seen.has(url)) continue;
      const kind = (item && item.kind) || kind0;
      const priority = Math.max(0, Math.min(3,
        Number(item && item.priority !== undefined ? item.priority : prio0) || 0));
      const existing = PREFETCH.queued.get(url);
      if (existing) {
        if (priority > existing.priority) {
          existing.priority = priority;
          existing.kind = kind;
          PREFETCH.queue.sort((a, b) =>
            b.priority - a.priority || a.seq - b.seq);
        }
        continue;
      }
      if (PREFETCH.queue.length >= QUEUE_CAP && priority < 2) continue;
      const job = { url, kind, priority, seq: PREFETCH.seq++ };
      PREFETCH.queued.set(url, job);
      PREFETCH.queue.push(job);
      accepted += 1;
    }
    if (accepted) {
      PREFETCH.queue.sort((a, b) => b.priority - a.priority || a.seq - b.seq);
      /* Intent starts now; the rest waits for idle. */
      if (PREFETCH.queue[0] && PREFETCH.queue[0].priority >= 3) pumpPrefetch();
      else schedulePrefetch();
    }
    return accepted;
  }

  /* Back-compat: warm(urls) is a low-priority cover prefetch. */
  function warm(urls) {
    prefetch(urls, { kind: 'cover', priority: 1 });
    return Promise.resolve();
  }

  /* -> {count, bytes} (bytes approximate, from the index sidecar). */
  async function stats() {
    try {
      const index = loadIndex();
      const bytes = Object.values(index).reduce((sum, e) => sum + (e && e.bytes || 0), 0);
      let count = Object.keys(index).length;
      const cache = await openCache();
      if (cache) count = (await cache.keys()).length;
      else if (memory.size) count = memory.size;
      return { count, bytes };
    } catch { return { count: 0, bytes: 0 }; }
  }

  async function clear() {
    try {
      for (const url of [...objectUrls.keys()]) revoke(url);
      memory.clear();
      cachePromise = null;
      if (hasCacheStorage) await caches.delete(CACHE_NAME).catch(() => {});
      indexCache = null;
    clearTimeout(indexTimer);
    store.del(INDEX_KEY);
    } catch { /* ignore */ }
  }

  /* Prune entries older than the TTL once per load, off the critical path. */
  async function pruneExpired() {
    try {
      const index = loadIndex();
      const cutoff = Date.now() - TTL_MS;
      const expired = Object.keys(index).filter((url) => !(index[url] && index[url].at > cutoff));
      for (const url of expired) await drop(url);
    } catch { /* ignore */ }
  }
  if (typeof requestIdleCallback === 'function') requestIdleCallback(pruneExpired, { timeout: 5000 });
  else setTimeout(pruneExpired, 1000);

  window.SPCoverCache = { get, put, resolve, warm, prefetch, stats, clear };
})();
