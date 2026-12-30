/* Hundy catalog search: find any game (not just Steam) via IGDB.
   No UI of its own -- unified Discover search is the surface;
   manual entry lives in the log panel. Signed in, search runs through the Hundy proxy (Supabase
   Edge Function `igdb-search`), which holds the Twitch secret
   server-side — no key needed and no key banner. The user's own
   free Twitch keys remain as a signed-out fallback, stored only in
   this device's localStorage; there is deliberately no embedded
   key (see docs/CATALOG.md). Search text goes out only when the
   user searches, plus the title of a game shown in a hero with no
   banner (findBanner); ratings, notes and dates are never sent.
   Manual entry always works, account or no account. */
(() => {
  'use strict';
  const ID_KEY = 'hundy.igdb.client_id';
  const SECRET_KEY = 'hundy.igdb.client_secret';
  const TOKEN_KEY = 'hundy.igdb.token'; // legacy: token now cached in Rust memory; still cleared on key change
  const RECENT_KEY = 'hundy.catalog.recent.v4'; // [{q, at, results}] v4: never caches empty
  const RECENT_MAX = 50;
  const RECENT_TTL_MS = 7 * 24 * 3600 * 1000;

  const store = {
    get(k) { try { return localStorage.getItem(k); } catch { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch { /* full/blocked: drop */ } },
    del(k) { try { localStorage.removeItem(k); } catch { /* ignore */ } },
  };
  /* ---- credentials (user-provided, this device only) ---- */
  function getCreds() {
    const clientId = (store.get(ID_KEY) || '').trim();
    const clientSecret = (store.get(SECRET_KEY) || '').trim();
    return clientId && clientSecret ? { clientId, clientSecret } : null;
  }
  function setCreds(clientId, clientSecret) {
    store.set(ID_KEY, String(clientId || '').trim());
    store.set(SECRET_KEY, String(clientSecret || '').trim());
    store.del(TOKEN_KEY); // new keys -> new token
  }
  function clearCreds() {
    store.del(ID_KEY); store.del(SECRET_KEY); store.del(TOKEN_KEY);
  }
  const hasCreds = () => !!getCreds();

  /* ---- signed-in proxy: the normal path, no user key ---- */
  const session = () => {
    try {
      const s = JSON.parse(localStorage.getItem('hundy.session'));
      return s && typeof s.access === 'string' ? s : null;
    } catch { return null; }
  };
  const proxyConfigured = () => {
    const cfg = window.SUPABASE || {};
    return Boolean(cfg.url && cfg.key);
  };
  const canSearch = () => Boolean(session() && proxyConfigured()) || hasCreds();

  const refreshSession = () =>
    window.HundySession.fresh({ force: true }).catch(() => null);

  /* POST {query} to the Edge Function with the session JWT; it
     verifies the user, rate-limits, caches, and forwards to IGDB
     with the server-side Twitch secret. Resolves to the raw IGDB
     games array, same shape the Rust own-key path returns. */
  async function proxySearch(query, retried) {
    const cfg = window.SUPABASE || {};
    const s = session();
    if (!s || !proxyConfigured()) {
      const err = new Error('Catalog search needs sign-in or your own IGDB keys.');
      err.code = 'no_creds';
      throw err;
    }
    let res;
    try {
      res = await fetch(cfg.url + '/functions/v1/igdb-search', {
        method: 'POST',
        headers: {
          apikey: cfg.key,
          Authorization: 'Bearer ' + s.access,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ query }),
        signal: AbortSignal.timeout(15000),
      });
    } catch {
      const err = new Error('Could not reach the catalog server. Check your connection and try again.');
      err.code = 'network';
      throw err;
    }
    if (res.status === 401 && !retried) {
      const next = await refreshSession();
      if (next) return proxySearch(query, true);
      const err = new Error('Your session expired. Sign in again to search the catalog, or add the game manually.');
      err.code = 'auth';
      err.status = 401;
      throw err;
    }
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      const code = data && data.code ? data.code
        : res.status === 429 ? 'rate_limit'
        /* 501 = function deployed, secrets missing. 404 = function
           not deployed at all (gateway answer). Both mean "proxy
           not set up yet" and fall back to own keys. */
        : res.status === 501 || res.status === 404
          ? 'proxy_unconfigured' : 'http';
      const err = new Error(
        code === 'proxy_unconfigured'
          ? 'Catalog search is not set up on the server yet. Add your own free IGDB keys in Settings, or add the game manually.'
          : code === 'rate_limit'
            ? 'Catalog search is busy. Wait a few seconds and try again.'
            : 'Catalog search failed. Try again in a moment.');
      err.code = code;
      err.status = res.status;
      throw err;
    }
    return Array.isArray(data) ? data : [];
  }

  /* IGDB/Twitch send no CORS headers, so the webview cannot fetch
     them directly (opaque network error from the Tauri origin). All
     catalog traffic goes through the Rust `igdb_search` command,
     which mints/caches the Twitch token in memory. Keys stay in this
     device's localStorage and are passed per search. */
  async function igdbSearch(query) {
    const creds = getCreds();
    if (!creds) {
      const err = new Error('No IGDB keys configured.');
      err.code = 'no_creds';
      throw err;
    }
    const invoke = window.__TAURI__ && window.__TAURI__.core && window.__TAURI__.core.invoke;
    if (!invoke) {
      const err = new Error('Catalog search only works inside the Hundy desktop app — a browser preview is blocked by IGDB CORS rules. Manual entry still works.');
      err.code = 'cors';
      throw err;
    }
    try {
      return await invoke('igdb_search', {
        clientId: creds.clientId,
        clientSecret: creds.clientSecret,
        query,
      });
    } catch (raw) {
      // Rust rejects with {code, message, status}: auth vs network vs
      // rate limit stay distinguishable in the UI.
      const err = new Error(raw && raw.message ? raw.message
        : 'Catalog search failed. Try again.');
      err.code = raw && raw.code ? raw.code : 'network';
      err.status = raw && raw.status ? raw.status : null;
      throw err;
    }
  }

  /* ---- result cache: memory + localStorage recent searches ---- */
  const memCache = new Map(); // normalized query -> results
  const normQuery = (q) => String(q || '').trim().toLowerCase().replace(/\s+/g, ' ');

  function loadRecent() {
    try {
      const list = JSON.parse(store.get(RECENT_KEY) || '[]');
      if (!Array.isArray(list)) return [];
      const cutoff = Date.now() - RECENT_TTL_MS;
      return list.filter((e) => e && e.q && Array.isArray(e.results) && e.at > cutoff);
    } catch { return []; }
  }
  function cachedResults(q) {
    if (memCache.has(q)) return memCache.get(q);
    const hit = loadRecent().find((e) => e.q === q);
    if (hit) memCache.set(q, hit.results);
    return hit ? hit.results : null;
  }
  function rememberResults(q, results) {
    memCache.set(q, results);
    const list = [{ q, at: Date.now(), results },
      ...loadRecent().filter((e) => e.q !== q)].slice(0, RECENT_MAX);
    store.set(RECENT_KEY, JSON.stringify(list));
  }

  function normalize(game) {
    const rawImageId = game && game.cover && game.cover.image_id;
    const imageId = typeof rawImageId === 'string' &&
      /^[A-Za-z0-9_-]+$/.test(rawImageId) ? rawImageId : null;
    /* Wide banner art for the Diary hero background: artwork
       first, then screenshot, both at t_1080p. Stored with the
       entry when the game is logged from the catalog; entries
       logged before this (or without artwork) fall back to the
       portrait cover in the hero chain. */
    const wideId = (list) => {
      const first = Array.isArray(list) ? list[0] : null;
      const id = first && first.image_id;
      return typeof id === 'string' && /^[A-Za-z0-9_-]+$/.test(id) ? id : null;
    };
    const bannerId = wideId(game && game.artworks) ||
      wideId(game && game.screenshots);
    const released = Number(game && game.first_release_date);
    /* IGDB external_games category 1 is Steam; uid is the appid.
       Carrying it is what unifies identity: an IGDB pick of a
       Steam game joins the Steam game page instead of splitting
       the community across two pages (Dan, 2026-12-29). */
    const steamExternal = ((game && game.external_games) || [])
      .find((x) => x && Number(x.category) === 1 &&
        /^\d+$/.test(String(x.uid || '')));
    const steamAppid = steamExternal ? Number(steamExternal.uid) : null;
    /* IGDB category: 0 main game, 1 DLC/add-on, 2 expansion,
       3 bundle, 4 standalone expansion, 5 mod, 6 episode,
       7 season, 8 remake, 9 remaster, 10 expanded game, 11 port.
       Search is for games (Dan, 2026-12-29): DLC, expansions,
       bundles and software-like rows are filtered in search(),
       surviving only an exact-title search, labelled by kind. */
    const category = Number.isInteger(Number(game && game.category))
      ? Number(game.category) : null;
    const kind = { 1: 'DLC', 2: 'Expansion', 3: 'Bundle',
      4: 'Standalone expansion', 5: 'Mod', 6: 'Episode',
      7: 'Season' }[category] || null;
    return {
      source: 'igdb',
      category,
      kind,
      appid: steamAppid,
      steam_appid: steamAppid,
      igdb_id: Number.isInteger(Number(game && game.id)) &&
        Number(game && game.id) > 0 ? Number(game.id) : null,
      name: String((game && game.name) || 'Unknown game'),
      year: released > 0 ? new Date(released * 1000).getUTCFullYear() : null,
      cover_url: imageId
        ? 'https://images.igdb.com/igdb/image/upload/t_cover_big/' + imageId + '.jpg'
        : null,
      banner_url: bannerId
        ? 'https://images.igdb.com/igdb/image/upload/t_1080p/' + bannerId + '.jpg'
        : null,
      platforms: [...new Set(((game && game.platforms) || [])
        .map((p) => p && p.name)
        .map((name) => name === 'PC (Microsoft Windows)' ? 'PC' : name)
        .filter(Boolean))],
      genres: [...new Set(((game && game.genres) || [])
        .map((g) => g && g.name).filter(Boolean))],
    };
  }

  /* Canonical title for dedupe: punctuation and case aside,
     trailing roman numerals read as digits, so IGDB's
     "Path of Exile II" and Steam's "Path of Exile 2" are one
     game, not two cards (Dan, 2026-12-29). */
  const ROMAN = { ii: '2', iii: '3', iv: '4', v: '5', vi: '6',
    vii: '7', viii: '8', ix: '9', x: '10' };
  const canonicalTitle = (name) => String(name || '')
    .toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
    .split(' ')
    .map((token, i) => (i > 0 && ROMAN[token]) || token)
    .join(' ');

  /* Games only: base games, remakes, remasters, expanded games
     and ports stay; DLC/expansion/bundle/mod/episode/season
     rows drop unless the search names them exactly, in which
     case they stay labelled (kind) so the user who typed the
     full DLC title still finds it. Duplicates inside the IGDB
     answer itself (same id, or same canonical title + year)
     collapse to the first, merging platforms. */
  const BASE_CATEGORIES = new Set([0, 8, 9, 10, 11]);
  function filterGames(results, query) {
    const exact = canonicalTitle(query);
    const kept = [];
    const byKey = new Map();
    for (const game of results) {
      const base = game.category === null ||
        BASE_CATEGORIES.has(game.category);
      if (!base && canonicalTitle(game.name) !== exact) continue;
      const key = game.igdb_id ? 'i' + game.igdb_id
        : canonicalTitle(game.name) + '|' + (game.year || '');
      const twin = byKey.get(key) ||
        kept.find((g) => canonicalTitle(g.name) ===
          canonicalTitle(game.name) &&
          (!g.year || !game.year || g.year === game.year) &&
          Boolean(g.kind) === Boolean(game.kind) &&
          /* Conflicting ids are different games, whatever the
             title says: never fold platforms/steam across. */
          (!g.igdb_id || !game.igdb_id || g.igdb_id === game.igdb_id) &&
          (!g.steam_appid || !game.steam_appid ||
            g.steam_appid === game.steam_appid));
      if (twin) {
        twin.platforms = [...new Set(
          [...(twin.platforms || []), ...(game.platforms || [])])];
        if (!twin.steam_appid && game.steam_appid) {
          twin.steam_appid = game.steam_appid;
          twin.appid = game.steam_appid;
        }
        continue;
      }
      byKey.set(key, game);
      kept.push(game);
    }
    return kept;
  }

  /* IGDB search. Resolves to normalized results; rejects with an Error
     carrying .code: 'no_creds' | 'auth' | 'network' | 'rate_limit' | 'http' | 'cors'. */
  async function search(query, options) {
    const q = normQuery(query).slice(0, 100);
    if (q.length < 2) return [];
    const cached = cachedResults(q);
    if (cached) return cached;
    let data;
    if (session() && proxyConfigured()) {
      try {
        data = await proxySearch(q);
      } catch (err) {
        /* Proxy not deployed/configured yet and the user has
           their own keys: fall back instead of dead-ending.
           Anything else (rate limit, expired session) is the
           honest answer and surfaces as-is. */
        if (err && err.code === 'proxy_unconfigured' && hasCreds()) {
          data = await igdbSearch(q);
        } else throw err;
      }
    } else if (hasCreds()) {
      data = await igdbSearch(q);
    } else {
      const err = new Error('Sign in with Discord to search the full catalog, add your own free IGDB keys below, or add a game manually.');
      err.code = 'no_creds';
      throw err;
    }
    const results = filterGames(
      (Array.isArray(data) ? data : []).map(normalize), q);
    /* Empty answers are not cached: a proxy hiccup or a
       not-yet-deployed function must not hide a game for
       seven days (Dan, 2026-12-29). */
    if (results.length && options?.remember !== false) rememberResults(q, results);
    return results;
  }

  /* Banner for a game that has none stored (PS exclusives, synced
     or manual entries). Sends only the game title to the search
     above. Hits persist on this device; misses and errors are
     remembered for this run only. */
  const BANNER_KEY = 'hundy.catalog.banners.v1';
  const bannerLookups = new Map(); // game key -> Promise<url|null>
  function cachedBanner(game) {
    const id = Number(game && game.igdb_id) || null;
    const key = id ? 'i' + id : canonicalTitle(game && (game.game_name || game.name));
    try { return JSON.parse(store.get(BANNER_KEY))?.[key] || null; } catch { return null; }
  }
  function findBanner(game) {
    const name = String((game && (game.game_name || game.name)) || '').trim();
    const title = canonicalTitle(name);
    if (!title || !canSearch()) return Promise.resolve(null);
    const id = Number(game.igdb_id) || null;
    const key = id ? 'i' + id : title;
    let saved = {};
    try { saved = JSON.parse(store.get(BANNER_KEY)) || {}; } catch { /* corrupt: refetch */ }
    if (saved[key]) return Promise.resolve(saved[key]);
    if (!bannerLookups.has(key)) {
      bannerLookups.set(key, search(name, { remember: false }).then((results) => {
        const hit = (id && results.find((g) => g.igdb_id === id && g.banner_url)) ||
          results.find((g) => canonicalTitle(g.name) === title && g.banner_url);
        if (!hit) return null;
        let latest = {};
        try { latest = JSON.parse(store.get(BANNER_KEY)) || {}; } catch { /* reset */ }
        latest[key] = hit.banner_url;
        store.set(BANNER_KEY, JSON.stringify(latest));
        return hit.banner_url;
      }).catch(() => null));
    }
    return bannerLookups.get(key);
  }

  /* Trailing debounce for type-ahead. Superseded calls resolve null so the
     UI can ignore stale renders; only the latest query hits the network. */
  let debounceTimer = null, debounceGen = 0, debouncePending = null;
  function searchDebounced(query, ms) {
    const gen = ++debounceGen;
    if (debouncePending) debouncePending.resolve(null);
    return new Promise((resolve, reject) => {
      debouncePending = { resolve, reject };
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        if (gen !== debounceGen) return;
        debouncePending = null;
        search(query).then(resolve, reject);
      }, typeof ms === 'number' ? ms : 350);
    });
  }

  /* ---- local index: instant hits from games the user already has ---- */
  let localGames = [];
  function indexLocal(games) {
    localGames = (Array.isArray(games) ? games : [])
      .filter((g) => g && (g.name || g.game_name))
      .map((g) => ({
        source: g.source || 'local',
        igdb_id: g.igdb_id ?? null,
        appid: g.appid ?? g.steam_appid ?? null,
        steam_appid: g.steam_appid ?? g.appid ?? null,
        name: String(g.name || g.game_name),
        year: g.year ?? null,
        cover_url: g.cover_url || null,
        banner_url: g.banner_url || null,
        platforms: Array.isArray(g.platforms) ? g.platforms : (g.platform ? [g.platform] : []),
        genres: Array.isArray(g.genres) ? g.genres : [],
        platform: g.platform || null,
      }));
  }
  function searchLocal(query) {
    const q = normQuery(query);
    if (q.length < 2) return [];
    return localGames.filter((g) => g.name.toLowerCase().includes(q)).slice(0, 24);
  }

  /* Platform mark (Dan, 2026-12-29): black-and-white symbol.
     PlayStation, Xbox, Nintendo and Steam marks use Dan's supplied
     art, recolored white on transparency (no background) and
     cropped to the generation glyph/wordmark (assets/platforms/);
     other platforms keep the glyphs drawn in the system. Every
     Nintendo console has its own mark (Switch 2 separate from
     Switch; Game Boy Advance/Color fall back to the Game Boy mark,
     DSi to DS, New 3DS to 3DS; Virtual Boy and unnumbered Nintendo
     keep the generic oval). Steam reads as a platform beside
     PlayStation/Xbox/Switch; PC and manual/other get quiet generic
     glyphs. The platform name rides in title + aria-label, so the
     symbol never has to carry meaning alone. */
  const PLATFORM_GLYPHS = {
    steam: '<circle cx="9" cy="15" r="5"/><path d="M12.5 11.5 19 5"/><circle cx="19" cy="5" r="2.4"/>',
    playstation: '<path d="M6 3.5 9 9H3z"/><circle cx="17.5" cy="6.5" r="3"/><path d="M3.5 14.5l5 5M8.5 14.5l-5 5"/><rect x="14.5" y="14" width="6" height="6"/>',
    xbox: '<circle cx="12" cy="12" r="9"/><path d="M7.5 7.5l9 9M16.5 7.5l-9 9"/>',
    switch: '<rect x="4" y="5" width="6" height="14" rx="3"/><rect x="14" y="5" width="6" height="14" rx="3"/><circle cx="7" cy="9" r="1" fill="currentColor"/><circle cx="17" cy="15" r="1" fill="currentColor"/>',
    pc: '<rect x="3" y="4.5" width="18" height="12"/><path d="M9 20.5h6M12 16.5v4"/>',
    other: '<path d="M12 3.5 20.5 12 12 20.5 3.5 12z"/>',
  };
  const PLATFORM_MARKS = {
    ps1: 'assets/platforms/ps1.png', ps2: 'assets/platforms/ps2.png',
    ps3: 'assets/platforms/ps3.png', ps4: 'assets/platforms/ps4.png',
    ps5: 'assets/platforms/ps5.png',
    'xbox-original': 'assets/platforms/xbox-original.png',
    'xbox-360': 'assets/platforms/xbox-360.png',
    'xbox-one': 'assets/platforms/xbox-one.png',
    'xbox-series': 'assets/platforms/xbox-series.png',
    xbox: 'assets/platforms/xbox.png',
    switch: 'assets/platforms/switch.png',
    switch2: 'assets/platforms/switch2.png',
    wiiu: 'assets/platforms/wiiu.png',
    wii: 'assets/platforms/wii.png',
    gamecube: 'assets/platforms/gamecube.png',
    n64: 'assets/platforms/n64.png',
    snes: 'assets/platforms/snes.png',
    nes: 'assets/platforms/nes.png',
    gameboy: 'assets/platforms/gameboy.png',
    ds: 'assets/platforms/ds.png',
    '3ds': 'assets/platforms/3ds.png',
    nintendo: 'assets/platforms/nintendo.png',
    steam: 'assets/platforms/steam.png',
  };
  function platformKind(platform, entry) {
    const name = String(platform || '').toLowerCase();
    const ps = name.match(/playstation\s*([1-5])\b/) ||
      name.match(/\bps\s?([1-5])\b/) || name.match(/\bpsx\b/);
    if (ps) return 'ps' + (ps[1] || '1');
    if (/playstation|ps vita|psp/.test(name)) return 'playstation';
    if (/xbox/.test(name)) {
      if (/series/.test(name)) return 'xbox-series';
      if (/\bone\b/.test(name)) return 'xbox-one';
      if (/360/.test(name)) return 'xbox-360';
      if (/original|classic/.test(name)) return 'xbox-original';
      return name.trim() === 'xbox' ? 'xbox-original' : 'xbox';
    }
    if (/switch\s*2/.test(name)) return 'switch2';
    if (/switch/.test(name)) return 'switch';
    if (/wii\s*u/.test(name)) return 'wiiu';
    if (/\bwii\b/.test(name)) return 'wii';
    if (/gamecube|game cube/.test(name)) return 'gamecube';
    if (/nintendo\s*64|\bn64\b/.test(name)) return 'n64';
    if (/\bsnes\b|super nintendo|super famicom/.test(name)) return 'snes';
    if (/\bnes\b|nintendo entertainment|famicom/.test(name)) return 'nes';
    if (/game ?boy/.test(name)) return 'gameboy';
    if (/3ds/.test(name)) return '3ds';
    if (/\bdsi?\b|nintendo ds/.test(name)) return 'ds';
    if (/nintendo|virtual boy/.test(name)) return 'nintendo';
    if (/steam/.test(name)) return 'steam';
    if (/\bpc\b|windows|linux|mac/.test(name)) {
      return entry && (entry.steam_appid ?? entry.appid) ? 'steam' : 'pc';
    }
    if (!name && entry && (entry.steam_appid ?? entry.appid)) return 'steam';
    return 'other';
  }
  function platformMark(platform, entry, options) {
    const label = platform ||
      (entry && (entry.steam_appid ?? entry.appid) ? 'Steam' : '');
    const span = document.createElement('span');
    span.className = 'platform-mark' +
      (options?.logoOnly ? ' is-logo-only' : '');
    span.title = label;
    span.setAttribute('role', 'img');
    span.setAttribute('aria-label', label);
    span.setAttribute('data-i18n-skip', '');
    const kind = platformKind(platform, entry);
    span.dataset.kind = kind;
    /* Logo-only surfaces (Dan, 2026-12-30): supplied mark alone,
       platform name only as fallback when there is no mark art
       or the image fails to load. */
    const fallback = () => {
      span.classList.add('is-fallback');
      span.textContent = label;
    };
    if (PLATFORM_MARKS[kind]) {
      const img = document.createElement('img');
      img.src = PLATFORM_MARKS[kind];
      img.alt = '';
      img.draggable = false;
      img.setAttribute('aria-hidden', 'true');
      if (options?.logoOnly) img.addEventListener('error', fallback);
      span.appendChild(img);
    } else if (options?.logoOnly) {
      fallback();
    } else {
      span.innerHTML = '<svg viewBox="0 0 24 24" fill="none" ' +
        'stroke="currentColor" stroke-width="1.8" aria-hidden="true">' +
        PLATFORM_GLYPHS[kind] + '</svg>';
    }
    return span;
  }

  window.SPPlatform = { kind: platformKind, mark: platformMark };

  window.SPCatalog = {
    setCreds, clearCreds, hasCreds, canSearch, // getCreds stays private
    search, searchDebounced, findBanner, cachedBanner,
    indexLocal, searchLocal,
  };
})();
