/* Savepoint analytics: named events only, opt-in, local-first.
   No autocapture, no content. See docs/ANALYTICS.md for the contract.
   Empty posthog-config.js = total no-op (no banner, no queue). */
(() => {
  'use strict';
  const cfg = window.POSTHOG || {};
  const configured = typeof cfg.key === 'string' && cfg.key.trim() !== '';
  const host = (typeof cfg.host === 'string' && /^https:\/\//.test(cfg.host)
    ? cfg.host : 'https://us.i.posthog.com').replace(/\/+$/, '');
  const CHOICE = 'savepoint.analytics_choice'; // 'on' | 'off' | absent
  const ID = 'savepoint.analytics_id';
  const QUEUE = 'savepoint.analytics_queue';
  const MAX_QUEUE = 100, MAX_AGE_MS = 7 * 24 * 3600 * 1000;

  /* Closed taxonomy: event -> allowed property keys. Anything else is
     dropped here, so a future call site cannot leak content by accident.
     Values must be booleans, finite numbers, or short enum strings. */
  const EVENTS = {
    app_opened: ['surface'],
    tab_viewed: ['tab'],
    panel_opened: ['panel'],
    game_logged: ['has_clip', 'has_screenshot', 'rating_bucket', 'source'],
    overlay_saved: ['has_clip', 'has_screenshot', 'rating_bucket'],
    clip_saved: ['source'],
    clip_shared: ['audience', 'destination', 'has_clip', 'has_screenshot'],
    discover_search: ['result_bucket'],
    want_added: [], want_removed: [],
    settings_changed: ['setting'],
    community_feed_viewed: ['feed', 'configured'],
    friend_invite_sent: [],
    capture_toggled: ['running'],
    command_palette_used: ['command'],
    shelf_status_changed: ['status'],
    favorite_pinned: [],
    year_card_downloaded: [],
    kudos_given: [],
    analytics_opted_in: [],
    account_signin_started: ['provider'],
    account_signin_completed: ['provider'],
    account_signin_failed: ['provider', 'reason_bucket'],
    account_signed_out: [],
    sync_completed: ['applied_bucket', 'pushed_bucket'],
    sync_failed: ['reason_bucket'],
    draft_created: [], draft_resumed: [], draft_completed: [], draft_discarded: [],
    entry_edited: ['fields_bucket'],
    entry_deleted: [],
    clip_played: ['source'],
    overlay_opened: [],
    overlay_dismissed: ['had_clip'],
    library_imported: ['games_bucket'],
    friend_accepted: [],
    user_blocked: [], user_reported: [],
    terms_accepted: [],
    update_offered: [], update_accepted: [], update_postponed: [],
    catalog_search: ['result_bucket'],
    catalog_game_picked: ['platform_marked'],
    catalog_manual_entry: [],
    discord_bot_linked: [], discord_bot_unlinked: [],
    game_page_viewed: ['ratings_bucket', 'has_friends'],
    game_want_marked: ['mark'],
  };
  /* Enum values only: lowercase, no spaces or punctuation beyond
     _ + -, max 40 chars. The + and - exist for count/rating buckets
     ('1-9', '10+', '50-199', '200+', '0-6'); free text (game names,
     reviews, paths, queries) still cannot pass. */
  const ENUM = /^[a-z0-9][a-z0-9_+-]{0,39}$/;

  const store = {
    get(k) { try { return localStorage.getItem(k); } catch { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch { /* full/blocked: drop */ } },
    del(k) { try { localStorage.removeItem(k); } catch { /* ignore */ } },
  };
  const choice = () => store.get(CHOICE);
  const enabled = () => configured && choice() === 'on';

  function distinctId() {
    let id = store.get(ID);
    if (!id) {
      id = (crypto.randomUUID ? crypto.randomUUID()
        : 'sp-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10));
      store.set(ID, id);
    }
    return id;
  }
  function loadQueue() {
    try {
      const q = JSON.parse(store.get(QUEUE) || '[]');
      return Array.isArray(q) ? q.filter((e) => e && Date.now() - e.t < MAX_AGE_MS) : [];
    } catch { return []; }
  }
  function saveQueue(q) { store.set(QUEUE, JSON.stringify(q.slice(-MAX_QUEUE))); }

  let flushing = false, retryMs = 5000, timer = null;
  async function flush() {
    if (!enabled() || flushing) return;
    const q = loadQueue();
    if (!q.length) return;
    flushing = true;
    const batch = q.slice(0, 50);
    try {
      const res = await fetch(host + '/batch/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(8000),
        body: JSON.stringify({
          api_key: cfg.key.trim(),
          batch: batch.map((e) => ({
            event: e.event, distinct_id: distinctId(),
            properties: { ...e.props, $lib: 'savepoint', $geoip_disable: true },
            timestamp: new Date(e.t).toISOString(),
          })),
        }),
      });
      if (!res.ok) throw new Error('posthog ' + res.status);
      saveQueue(loadQueue().slice(batch.length));
      retryMs = 5000;
      if (loadQueue().length) timer = setTimeout(flush, 1000);
    } catch {
      /* Offline is normal for a desktop app: keep the queue, back off,
         drop events that fail 3 times or age out. Never block the UI. */
      const rest = loadQueue().map((e, i) =>
        i < batch.length ? { ...e, tries: (e.tries || 0) + 1 } : e)
        .filter((e) => (e.tries || 0) < 3);
      saveQueue(rest);
      retryMs = Math.min(retryMs * 2, 5 * 60 * 1000);
      if (rest.length) timer = setTimeout(flush, retryMs);
    } finally { flushing = false; }
  }

  function track(event, props) {
    if (!enabled() || !(event in EVENTS)) return;
    const clean = {};
    for (const key of EVENTS[event]) {
      const v = props && props[key];
      /* Booleans and enum strings only: a numeric prop is how an
         exact rating/count would leak under a *_bucket key. */
      if (typeof v === 'boolean') clean[key] = v;
      else if (typeof v === 'string' && ENUM.test(v)) clean[key] = v;
    }
    const q = loadQueue();
    q.push({ event, props: clean, t: Date.now(), tries: 0 });
    saveQueue(q);
    clearTimeout(timer);
    timer = setTimeout(flush, 1500); // batch a burst into one request
  }

  function setOptIn(on) {
    store.set(CHOICE, on ? 'on' : 'off');
    if (on) { distinctId(); track('analytics_opted_in'); flush(); }
    else { // opt-out is immediate: stop, wipe queue and the anonymous id
      clearTimeout(timer);
      store.del(QUEUE); store.del(ID);
    }
    syncToggle();
  }

  /* --- Settings toggle + one-time ask (main window only) --- */
  function syncToggle() {
    const t = document.getElementById('analyticsToggle');
    if (!t) return;
    t.checked = choice() === 'on';
    t.disabled = !configured;
    const note = document.getElementById('analyticsNote');
    if (note) note.hidden = configured;
  }
  function askOnce() {
    if (!configured || choice() !== null || !document.querySelector('main')) return;
    const d = document.createElement('dialog');
    d.className = 'legal';
    const add = (tag, text) => d.appendChild(Object.assign(document.createElement(tag), { textContent: text }));
    add('h2', 'Share usage statistics?');
    add('p', 'If you allow it, Savepoint sends which screens and actions get used, tied to a random ID, ' +
      'to PostHog servers in ' + (host.includes('eu.') ? 'Germany' : 'the United States') + '. It helps decide what to improve.');
    add('p', 'Never game names, reviews, clips or files; ratings only as a range. No cookies; the choice and a small queue stay in local storage.');
    add('p', 'Off unless you allow it. The app works the same either way, and you can change this in Settings.');
    const form = add('form', '');
    form.method = 'dialog';
    form.innerHTML = '<button class="btn btn-ghost" value="off">Don\u2019t share</button><button class="btn btn-ghost" value="on">Share statistics</button>';
    // Escape closes without deciding: stays off and asks again next launch.
    d.onclose = () => { if (d.returnValue) setOptIn(d.returnValue === 'on'); d.remove(); };
    document.body.append(d);
    d.showModal();
  }

  window.SPAnalytics = { track, setOptIn, enabled, configured };
  addEventListener('DOMContentLoaded', () => {
    const t = document.getElementById('analyticsToggle');
    if (t) t.addEventListener('change', () => {
      window.SPSettings?.saving();
      setOptIn(t.checked);
      window.SPSettings?.saved();
    });
    syncToggle();
    askOnce();
    track('app_opened', { surface: document.getElementById('toastRoot') || location.pathname.endsWith('toast.html') ? 'overlay' : 'main' });
    flush();
  });
  addEventListener('online', flush);
})();
