/* Privacy controls (LGPD): what is local vs what uploads, export,
   delete account/server data, sign out. See docs/PRIVACY.md and
   docs/DATA-INVENTORY.md. Local diary is never touched by server
   deletion — that separation is the product. */
(() => {
  const api = window.__TAURI__, cfg = window.SUPABASE || {};
  const view = document.getElementById('settingsView');
  if (!api || !view) return;
  const el = (tag, text, cls) => Object.assign(document.createElement(tag),
    { textContent: text || '', className: cls || '' });
  const load = () => {
    try { return JSON.parse(localStorage.getItem('savepoint.session')); }
    catch { return null; }
  };
  const claims = (s) => {
    try { return JSON.parse(atob(s.access.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))); }
    catch { return null; }
  };
  async function call(path, { method = 'GET', body } = {}) {
    const s = load();
    if (!s || !cfg.url) throw new Error('not signed in');
    const res = await fetch(cfg.url + path, {
      method, signal: AbortSignal.timeout(30000),
      headers: { apikey: cfg.key, Authorization: 'Bearer ' + s.access, 'Content-Type': 'application/json' },
      body: body && JSON.stringify(body),
    });
    const text = await res.text();
    if (!res.ok) {
      let detail = {};
      try { detail = JSON.parse(text) || {}; } catch { /* status only */ }
      throw Object.assign(new Error(detail.message || ('server refused (' + res.status + ')')),
        { status: res.status, code: detail.code || '' });
    }
    try { return text ? JSON.parse(text) : null; } catch { return null; }
  }
  const rows = (v) => (Array.isArray(v) ? v : []);

  const card = el('section', '', 'account-card privacy-card');
  card.append(el('h3', 'Privacy — local vs server'));
  const summary = el('p',
    'Local on this PC: clips, screenshots, settings and the replay buffer. ' +
    'While signed in, private sync uploads your diary and shelf metadata ' +
    '(ratings and reviews included) to your account only — it publishes ' +
    'nothing. Uploaded when you share (or auto-share under your chosen ' +
    'default audience): the shared entry, a 30s prepared clip and/or screenshot, ' +
    'your Discord username/avatar, friends, kudos and Top 10. Usage statistics (random ID) are ' +
    'off unless you turn them on. Full policy: docs/PRIVACY.md in the repository.');
  card.append(summary);
  const status = el('p', '', 'settings-card-text');
  const row = el('div', '', 'privacy-actions');

  const button = (text, run) => {
    const b = el('button', text, 'btn btn-ghost');
    b.type = 'button';
    b.onclick = async () => {
      if (b.disabled) return;
      b.disabled = true;
      try { status.textContent = await run(b) || ''; }
      catch (e) {
        console.warn('[privacy]', e);
        status.textContent = 'That did not finish: ' + (e.message || e) +
          '. Nothing local was changed.';
      } finally { b.disabled = false; }
    };
    return b;
  };

  /* Export: local diary/shelf/settings + everything of yours on the
     server, one JSON download. Portability without a support ticket. */
  row.append(button('Export my data', async () => {
    const [entries, wishlist, settings] = await Promise.all([
      api.core.invoke('list_entries').catch(() => []),
      api.core.invoke('list_wishlist').catch(() => []),
      api.core.invoke('get_settings').catch(() => null),
    ]);
    const data = {
      exported_at: new Date().toISOString(),
      local: { entries, wishlist, settings },
      server: null,
    };
    const s = load(), me = s && claims(s)?.sub;
    if (me && cfg.url) {
      /* Paginated: PostgREST caps a page silently, an export that
         truncates is worse than one that says a table failed
         (null). Every table holding my rows is included; tables
         from migrations not run yet come back null, named by key. */
      const getAll = async (path) => {
        try {
          const out = [];
          for (let offset = 0; ; offset += 1000) {
            const page = rows(await call(path + '&limit=1000&offset=' + offset));
            out.push(...page);
            if (page.length < 1000) return out;
          }
        } catch { return null; }
      };
      const mine = encodeURIComponent(me);
      data.server = {
        profile: await getAll('/rest/v1/profiles?select=id,username,display_name,avatar_url&id=eq.' + mine),
        shared_entries: await getAll('/rest/v1/entries?select=*&owner=eq.' + mine),
        diary_sync: await getAll('/rest/v1/diary_entries?select=*&owner=eq.' + mine),
        shelf_sync: await getAll('/rest/v1/shelf_items?select=*&owner=eq.' + mine),
        friendships: await getAll('/rest/v1/friendships?select=*'),
        kudos_given: await getAll('/rest/v1/kudos?select=*&giver=eq.' + mine),
        kudos_received: await getAll('/rest/v1/kudos?select=*&entry_owner=eq.' + mine),
        favorites: await getAll('/rest/v1/profile_favorites?select=*&owner=eq.' + mine),
        blocks: await getAll('/rest/v1/blocks?select=*&blocker=eq.' + mine),
        reports_sent: await getAll('/rest/v1/reports?select=*&reporter=eq.' + mine),
        discord_links: await getAll('/rest/v1/discord_links?select=*&owner=eq.' + mine),
        game_wants: await getAll('/rest/v1/game_wants?select=*&owner=eq.' + mine),
      };
    }
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'savepoint-my-data.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    return 'Exported savepoint-my-data.json (local diary' +
      (data.server ? ' + server data' : '; not signed in, so local only') + ').';
  }));

  /* Delete account + server data. Storage objects first through the
     Storage API (SQL cannot remove files), then the
     delete_my_account RPC (007) cascades profile/entries/friends/
     kudos/favorites and the auth user. Local diary stays. */
  let armed = false;
  row.append(button('Delete account and server data', async (b) => {
    const s = load(), me = s && claims(s)?.sub;
    if (!me || !cfg.url) return 'You are not signed in; there is no server account to delete. Your local diary is untouched.';
    if (!armed) {
      armed = true;
      b.textContent = 'Click again to permanently delete';
      return 'This permanently deletes your community account, shared entries, ' +
        'uploaded clips/screenshots, friends, kudos and favorites. Your local ' +
        'diary and clips on this PC stay. Click again to confirm.';
    }
    /* Files first, paginated, and a cleanup failure ABORTS the
       account delete: deleting the account anyway would orphan
       clips with no owner row left to find them by. */
    for (const bucket of ['clips', 'screenshots']) {
      for (;;) {
        const objects = rows(await call('/storage/v1/object/list/' + bucket, {
          method: 'POST', body: { prefix: me, limit: 1000, offset: 0 },
        }));
        const names = objects.map((o) => me + '/' + o.name)
          .filter((n) => !n.endsWith('/'));
        if (!names.length) break;
        await call('/storage/v1/object/' + bucket,
          { method: 'DELETE', body: { prefixes: names } });
        if (objects.length < 1000) break;
      }
    }
    try {
      await call('/rest/v1/rpc/delete_my_account', { method: 'POST', body: {} });
    } catch (e) {
      armed = false;
      b.textContent = 'Delete account and server data';
      if (e.code === 'PGRST202' || /function|not found/i.test(e.message)) {
        return 'Uploaded files were removed, but account deletion needs ' +
          'supabase/007_identity_privacy.sql run in the Supabase SQL editor first. ' +
          'Then try again. Local diary untouched.';
      }
      throw e;
    }
    localStorage.removeItem('savepoint.session');
    armed = false;
    b.textContent = 'Delete account and server data';
    return 'Account and server data deleted. Your local diary and clips are still on this PC.';
  }));

  row.append(button('Sign out (erase local session)', async () => {
    const s = load();
    localStorage.removeItem('savepoint.session');
    if (s && cfg.url) {
      fetch(cfg.url + '/auth/v1/logout?scope=local', {
        method: 'POST', headers: { apikey: cfg.key, Authorization: 'Bearer ' + s.access },
      }).catch(() => {});
    }
    return 'Signed out. The session tokens were erased from this PC.';
  }));

  card.append(row, status);
  view.append(card);
})();
