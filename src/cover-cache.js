/* Savepoint cover cache: disk cache for cover art (Steam CDN, IGDB, ...).
   Cache Storage API when available, in-memory Map otherwise. Covers are
   downscaled to max 300px wide WebP thumbnails before storing. Everything
   here is best-effort: no function throws to the caller, and any failure
   (CORS, tainted canvas, quota, no Cache Storage) silently falls back to
   the original URL so <img> rendering keeps working exactly as before.
   No analytics, no content leaves the device. See docs/CATALOG.md. */
(() => {
  'use strict';
  const CACHE_NAME = 'savepoint-covers-v1';
  const INDEX_KEY = 'savepoint.covers.index'; // {url: {at, bytes}} sidecar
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
    try {
      const raw = JSON.parse(store.get(INDEX_KEY) || '{}');
      return raw && typeof raw === 'object' ? raw : {};
    } catch { return {}; }
  }
  function saveIndex(index) { store.set(INDEX_KEY, JSON.stringify(index)); }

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

  /* Idle-time prefetch with bounded concurrency. Fire-and-forget friendly:
     the returned promise always resolves, never rejects. */
  function warm(urls) {
    const queue = [...new Set((Array.isArray(urls) ? urls : []).filter(cacheable))];
    if (!queue.length) return Promise.resolve();
    return new Promise((done) => {
      const start = () => {
        let next = 0, active = 0;
        const step = () => {
          if (next >= queue.length && active === 0) return done();
          while (active < 4 && next < queue.length) {
            active++;
            put(queue[next++]).catch(() => {}).finally(() => { active--; step(); });
          }
        };
        step();
      };
      if (typeof requestIdleCallback === 'function') requestIdleCallback(start, { timeout: 2000 });
      else setTimeout(start, 50);
    });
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

  window.SPCoverCache = { get, put, resolve, warm, stats, clear };
})();
