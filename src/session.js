/* The one place that reads and refreshes the Supabase session.
   Refresh is single-flight: Supabase rotates refresh tokens, so two
   modules refreshing at once could invalidate each other. */
(() => {
  'use strict';
  const KEY = 'hundy.session';
  let inflight = null;

  const load = () => {
    try {
      const s = JSON.parse(localStorage.getItem(KEY));
      return s && typeof s.access === 'string' ? s : null;
    } catch { return null; }
  };
  const claims = (s) => {
    try {
      return JSON.parse(atob(s.access.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    } catch { return null; }
  };
  const fail = (reason) => Object.assign(new Error('session ' + reason), { reason });

  async function refresh(s) {
    const cfg = window.SUPABASE || {};
    if (typeof s.refresh !== 'string') throw fail('expired');
    const res = await fetch(cfg.url + '/auth/v1/token?grant_type=refresh_token', {
      method: 'POST',
      headers: { apikey: cfg.key, 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh_token: s.refresh }),
      signal: AbortSignal.timeout(8000),
    }).catch(() => { throw fail('network'); });
    const d = res.ok ? await res.json().catch(() => null) : null;
    if (!d?.access_token) throw fail('expired');
    /* Signed out or switched account while we waited: don't write back. */
    if (load()?.refresh !== s.refresh) throw fail('signed-out');
    const next = { ...s, access: d.access_token, refresh: d.refresh_token || s.refresh };
    localStorage.setItem(KEY, JSON.stringify(next));
    return next;
  }

  /* A usable session plus `id`. Throws with `.reason`:
     signed-out | unreadable | network | expired. */
  async function fresh({ force = false } = {}) {
    let s = load();
    if (!s) throw fail('signed-out');
    const c = claims(s);
    if (!c?.sub) throw fail('unreadable');
    if (force || !(c.exp * 1000 > Date.now() + 60000)) {
      inflight ??= refresh(s).finally(() => { inflight = null; });
      s = await inflight;
    }
    return { ...s, id: claims(s)?.sub };
  }

  window.HundySession = { load, claims, fresh };
})();
