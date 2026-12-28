/* Savepoint catalog: find any game (not just Steam) via IGDB, or add it
   by hand. IGDB access uses the user's own free Twitch developer keys —
   there is deliberately no embedded key (see docs/CATALOG.md for why, and
   for the proxy upgrade path). Keys live only in this device's
   localStorage. Search text goes to IGDB only when the user searches;
   nothing from the diary/shelf is ever sent. Manual entry always works,
   keys or no keys. */
(() => {
  'use strict';
  const ID_KEY = 'savepoint.igdb.client_id';
  const SECRET_KEY = 'savepoint.igdb.client_secret';
  const TOKEN_KEY = 'savepoint.igdb.token'; // legacy: token now cached in Rust memory; still cleared on key change
  const RECENT_KEY = 'savepoint.catalog.recent'; // [{q, at, results}]
  const RECENT_MAX = 50;
  const RECENT_TTL_MS = 7 * 24 * 3600 * 1000;
  const COMMON_PLATFORMS = ['PC', 'PlayStation', 'Xbox', 'Nintendo Switch', 'Mobile', 'Other'];

  const store = {
    get(k) { try { return localStorage.getItem(k); } catch { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch { /* full/blocked: drop */ } },
    del(k) { try { localStorage.removeItem(k); } catch { /* ignore */ } },
  };
  const track = (event, props) => {
    try { window.SPAnalytics?.track(event, props); } catch { /* analytics never breaks UI */ }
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
      const err = new Error('Catalog search only works inside the Savepoint desktop app — a browser preview is blocked by IGDB CORS rules. Manual entry still works.');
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
    return {
      source: 'igdb',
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
        .map((p) => p && p.name).filter(Boolean))],
      genres: [...new Set(((game && game.genres) || [])
        .map((g) => g && g.name).filter(Boolean))],
    };
  }

  /* IGDB search. Resolves to normalized results; rejects with an Error
     carrying .code: 'no_creds' | 'auth' | 'network' | 'rate_limit' | 'http' | 'cors'. */
  async function search(query) {
    const q = normQuery(query).slice(0, 100);
    if (q.length < 2) return [];
    const cached = cachedResults(q);
    if (cached) return cached;
    const creds = getCreds();
    if (!creds) {
      const err = new Error('No IGDB keys configured.');
      err.code = 'no_creds';
      throw err;
    }
    const data = await igdbSearch(q);
    const results = (Array.isArray(data) ? data : []).map(normalize);
    rememberResults(q, results);
    return results;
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
        appid: g.appid ?? null,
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

  /* ---- UI ---- */
  const el = (tag, text, cls) => {
    const node = document.createElement(tag);
    if (text != null) node.textContent = text;
    if (cls) node.className = cls;
    if (tag === 'button') node.type = 'button';
    return node;
  };
  const resultBucket = (n) => (n === 0 ? '0' : n <= 5 ? '1_5' : n <= 20 ? '6_20' : '21_plus');

  function coverNode(game) {
    const wrap = el('div', null, 'cover');
    /* Cached/local results carry cover_url from storage: only the
       art CDNs the CSP allows may reach <img> (docs/SECURITY.md). */
    const coverUrl = (() => {
      try {
        const u = new URL(String(game.cover_url || ''));
        return u.protocol === 'https:' && ['images.igdb.com',
          'cdn.cloudflare.steamstatic.com',
          'shared.akamai.steamstatic.com'].includes(u.hostname)
          ? u.href : null;
      } catch { return null; }
    })();
    if (coverUrl) {
      const img = el('img');
      img.alt = game.name;
      img.loading = 'lazy';
      img.style.cssText = 'width:100%;height:100%;object-fit:cover;display:block';
      img.onerror = () => { img.remove(); wrap.append(monogram(game)); };
      img.src = coverUrl;
      // Swap in the disk-cached thumbnail when available (best-effort).
      window.SPCoverCache?.resolve(coverUrl)
        .then((url) => { if (url && img.isConnected) img.src = url; })
        .catch(() => {});
      wrap.append(img);
    } else {
      wrap.append(monogram(game));
    }
    return wrap;
  }
  function monogram(game) {
    const span = el('span', ((game.name || '').match(/\p{L}/u)?.[0] || '?').toUpperCase(), 'cover-monogram');
    return span;
  }

  /* mount(container, {onPick, onManual})
     onPick({...game, platform})    game = normalized IGDB/local result
     onManual({name, platform, cover_url:null, source:'manual'})
     Returns {destroy, refresh}. */
  function mount(container, options) {
    const opts = options || {};
    const onPick = typeof opts.onPick === 'function' ? opts.onPick : () => {};
    const onManual = typeof opts.onManual === 'function' ? opts.onManual : () => {};
    container.replaceChildren();
    let renderGen = 0;
    let destroyed = false;

    const root = el('div', null, 'catalog');
    const searchWrap = el('div', null, 'search-field');
    const input = el('input');
    input.type = 'search';
    input.placeholder = 'Search any game…';
    input.setAttribute('aria-label', 'Search the game catalog');
    searchWrap.append(input);
    const status = el('p', '', 'field-hint');
    status.setAttribute('role', 'status');
    const localBox = el('div');
    const grid = el('div', null, 'cover-grid');
    const picker = el('div');
    picker.hidden = true;
    const credsBox = el('div');
    const manualBox = el('div');
    root.append(searchWrap, status, localBox, grid, picker, credsBox, manualBox);
    container.append(root);

    /* -- platform picker: result platforms + common list + free text -- */
    function openPicker(game) {
      picker.replaceChildren();
      picker.hidden = false;
      const seen = new Set();
      const choices = [];
      for (const name of [...(game.platforms || []), ...COMMON_PLATFORMS]) {
        const key = String(name).toLowerCase();
        if (!seen.has(key)) { seen.add(key); choices.push(name); }
      }
      const title = el('p', 'Which platform did you play ' + game.name + ' on?', 'field-label');
      const row = el('div', null, 'field-row');
      const select = el('select');
      select.setAttribute('aria-label', 'Platform');
      const unspecified = el('option', 'Not specified');
      unspecified.value = '';
      select.append(unspecified);
      for (const name of choices) {
        const opt = el('option', name);
        opt.value = name;
        select.append(opt);
      }
      const freeOpt = el('option', 'Something else…');
      freeOpt.value = '__free__';
      select.append(freeOpt);
      if (game.platform && choices.includes(game.platform)) select.value = game.platform;
      else if (choices.length) select.value = choices[0];
      const free = el('input');
      free.type = 'text';
      free.placeholder = 'Platform name';
      free.hidden = true;
      select.onchange = () => { free.hidden = select.value !== '__free__'; if (!free.hidden) free.focus(); };
      const confirm = el('button', 'Confirm', 'btn btn-primary');
      const cancel = el('button', 'Cancel', 'btn btn-ghost');
      confirm.onclick = () => {
        const platform = select.value === '__free__'
          ? (free.value.trim() || null)
          : (select.value || null);
        picker.hidden = true;
        picker.replaceChildren();
        track('catalog_game_picked', { platform_marked: !!platform });
        onPick({ ...game, platform });
      };
      cancel.onclick = () => { picker.hidden = true; picker.replaceChildren(); };
      row.append(select, free, confirm, cancel);
      picker.append(title, row);
      picker.scrollIntoView({ block: 'nearest' });
    }

    function resultCard(game) {
      const card = el('button', null, 'card');
      card.style.cssText = 'text-align:left;cursor:pointer;background:none;border:0;padding:0';
      card.append(coverNode(game));
      card.append(el('span', game.name, 'card-name'));
      const meta = [game.year, (game.genres || []).slice(0, 2).join(', ')].filter(Boolean).join(' · ');
      if (meta) card.append(el('span', meta, 'card-meta'));
      if (game.platforms && game.platforms.length) {
        const chips = el('span');
        chips.style.cssText = 'display:flex;flex-wrap:wrap;gap:4px;margin-top:4px';
        for (const name of game.platforms.slice(0, 4)) {
          const chip = el('span', name);
          chip.style.cssText = 'font-size:11px;padding:1px 6px;border:1px solid var(--border,currentColor);border-radius:999px;opacity:.8';
          chips.append(chip);
        }
        if (game.platforms.length > 4) chips.append(el('span', '+' + (game.platforms.length - 4), 'card-meta'));
        card.append(chips);
      }
      card.onclick = () => openPicker(game);
      return card;
    }

    function renderLocal(query) {
      const hits = searchLocal(query);
      localBox.replaceChildren();
      if (!hits.length) return;
      localBox.append(el('p', 'Already in your library', 'field-label'));
      const list = el('div');
      list.style.cssText = 'display:flex;flex-direction:column;gap:4px;margin-bottom:12px';
      for (const game of hits.slice(0, 6)) {
        const row = el('button', game.name + (game.year ? ' (' + game.year + ')' : ''), 'btn btn-ghost');
        row.style.textAlign = 'left';
        row.onclick = () => openPicker(game);
        list.append(row);
      }
      localBox.append(list);
    }

    async function runSearch(query, immediate) {
      const gen = ++renderGen;
      renderLocal(query);
      if (normQuery(query).length < 2) {
        grid.replaceChildren();
        status.textContent = hasCreds() ? '' : 'Add IGDB keys below to search the full catalog — or add a game manually.';
        return;
      }
      if (!hasCreds()) {
        grid.replaceChildren();
        status.textContent = 'Catalog search needs your free IGDB keys (below). Manual entry works without them.';
        return;
      }
      status.textContent = 'Searching…';
      try {
        const results = await searchDebounced(query, immediate ? 0 : 350);
        if (destroyed || results === null || gen !== renderGen) return; // superseded
        track('catalog_search', { result_bucket: resultBucket(results.length) });
        grid.replaceChildren(...results.map(resultCard));
        status.textContent = results.length ? '' : 'No games found for that search. Try another title, or add it manually below.';
        window.SPCoverCache?.warm(results.map((r) => r.cover_url).filter(Boolean));
      } catch (err) {
        if (destroyed || gen !== renderGen) return;
        grid.replaceChildren();
        status.textContent = err && err.message ? err.message : 'Search failed. Try again.';
      }
    }
    input.addEventListener('input', () => runSearch(input.value));
    input.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') { event.preventDefault(); runSearch(input.value, true); }
    });

    /* -- credentials: honest empty state + paste fields -- */
    function renderCreds() {
      credsBox.replaceChildren();
      if (hasCreds()) {
        const row = el('div', null, 'field-row');
        row.append(el('span', 'IGDB keys saved on this device.', 'field-hint'));
        const remove = el('button', 'Remove keys', 'btn btn-ghost btn-small');
        remove.onclick = () => { clearCreds(); renderCreds(); runSearch(input.value); };
        row.append(remove);
        credsBox.append(row);
        return;
      }
      const box = el('div', null, 'field');
      box.append(el('p', 'Search the full catalog with free IGDB keys', 'field-label'));
      box.append(el('p',
        'Savepoint ships without a built-in key: a secret baked into a desktop app can be extracted by anyone, ' +
        'so each person uses their own free keys. Create a Twitch developer app (dev.twitch.tv/console/apps), ' +
        'copy its Client ID and Client Secret, and paste them here. They are stored only on this device. ' +
        'Full walkthrough: docs/CATALOG.md. No keys? Manual entry below still works.',
        'field-hint'));
      const idInput = el('input');
      idInput.type = 'text';
      idInput.placeholder = 'Twitch Client ID';
      idInput.autocomplete = 'off';
      const secretInput = el('input');
      secretInput.type = 'password';
      secretInput.placeholder = 'Twitch Client Secret';
      secretInput.autocomplete = 'off';
      const save = el('button', 'Save keys', 'btn btn-primary');
      const note = el('span', '', 'field-hint');
      save.onclick = () => {
        if (!idInput.value.trim() || !secretInput.value.trim()) {
          note.textContent = 'Paste both the Client ID and the Client Secret.';
          return;
        }
        setCreds(idInput.value, secretInput.value);
        secretInput.value = '';
        renderCreds();
        runSearch(input.value);
      };
      const row = el('div', null, 'field-row');
      row.append(idInput, secretInput, save, note);
      box.append(row);
      credsBox.append(box);
    }

    /* -- manual entry: always available -- */
    function renderManual() {
      manualBox.replaceChildren();
      const box = el('div', null, 'field');
      box.append(el('p', 'Add a game manually', 'field-label'));
      const title = el('input');
      title.type = 'text';
      title.placeholder = 'Game title';
      title.setAttribute('aria-label', 'Game title');
      const platform = el('input');
      platform.type = 'text';
      platform.placeholder = 'Platform (optional)';
      platform.setAttribute('aria-label', 'Platform');
      platform.setAttribute('list', 'sp-catalog-platforms');
      const datalist = el('datalist');
      datalist.id = 'sp-catalog-platforms';
      for (const name of COMMON_PLATFORMS) {
        const opt = el('option');
        opt.value = name;
        datalist.append(opt);
      }
      const add = el('button', 'Add game', 'btn btn-primary');
      const note = el('span', '', 'field-hint');
      const submit = () => {
        const name = title.value.trim();
        if (!name) { note.textContent = 'Give the game a title first.'; title.focus(); return; }
        note.textContent = '';
        track('catalog_manual_entry');
        onManual({ name, platform: platform.value.trim() || null, cover_url: null, source: 'manual' });
        title.value = '';
        platform.value = '';
      };
      add.onclick = submit;
      title.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); submit(); } });
      const row = el('div', null, 'field-row');
      row.append(title, platform, datalist, add, note);
      box.append(row);
      manualBox.append(box);
    }

    renderCreds();
    renderManual();
    runSearch('');
    input.focus();

    return {
      refresh() { renderCreds(); runSearch(input.value); },
      destroy() {
        destroyed = true;
        renderGen++;
        clearTimeout(debounceTimer);
        container.replaceChildren();
      },
    };
  }

  window.SPCatalog = {
    setCreds, clearCreds, hasCreds, // getCreds stays private
    search, searchDebounced,
    indexLocal, searchLocal,
    mount,
  };
})();
