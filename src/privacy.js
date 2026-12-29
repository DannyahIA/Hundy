/* Privacy controls (LGPD): export, delete account/server data.
   Mounts into the Settings Privacy & data slots: Export in its
   row, the orange danger zone (type DELETE to confirm) only while
   signed in, and the signed-out note otherwise. The local-vs-
   server summary lives in index.html above these rows. Local
   diary is never touched by server deletion — that separation is
   the product. See docs/PRIVACY.md and docs/DATA-INVENTORY.md. */
(() => {
  const api = window.__TAURI__, cfg = window.SUPABASE || {};
  const exportMount = document.getElementById('privacyExportMount');
  const dangerMount = document.getElementById('privacyDangerMount');
  const signedOutNote = document.getElementById('privacySignedOutNote');
  if (!exportMount || !dangerMount) return;
  const el = (tag, text, cls) => Object.assign(document.createElement(tag),
    { textContent: text || '', className: cls || '' });
  const load = () => {
    try { return JSON.parse(localStorage.getItem('hundy.session')); }
    catch { return null; }
  };
  const claims = (s) => {
    try { return JSON.parse(atob(s.access.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))); }
    catch { return null; }
  };
  async function call(path, { method = 'GET', body } = {}) {
    if (!load() || !cfg.url) throw new Error('not signed in');
    const s = await window.HundySession.fresh();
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

  const status = el('p', '', 'set-readout set-privacy-status');
  status.setAttribute('role', 'status');
  status.setAttribute('aria-live', 'polite');

  /* Export: local diary/shelf/settings + everything of yours on the
     server, one JSON download. Portability without a support ticket.
     Works signed out too (local only), because it is this PC's data. */
  async function exportData() {
    if (!api) throw new Error('Export needs the desktop app.');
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
    a.download = 'hundy-my-data.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    return 'Exported hundy-my-data.json (local diary' +
      (data.server ? ' + server data' : '; not signed in, so local only') + ').';
  }

  /* Delete account + server data. Storage objects first through the
     Storage API (SQL cannot remove files), then the
     delete_my_account RPC (007) cascades profile/entries/friends/
     kudos/favorites and the auth user. Local diary stays. */
  async function deleteAccount() {
    const s = load(), me = s && claims(s)?.sub;
    if (!me || !cfg.url) {
      return 'You are not signed in; there is no server account to delete. Your local diary is untouched.';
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
      if (e.code === 'PGRST202' || /function|not found/i.test(e.message)) {
        return 'Uploaded files were removed, but account deletion needs ' +
          'supabase/007_identity_privacy.sql run in the Supabase SQL editor first. ' +
          'Then try again. Local diary untouched.';
      }
      throw e;
    }
    localStorage.removeItem('hundy.session');
    document.dispatchEvent(new CustomEvent('hundy:session-changed'));
    return 'Account and server data deleted. Your local diary and clips are still on this PC.';
  }

  let lastSignedIn = null;
  function render(force) {
    const signedIn = Boolean(load());
    /* Focus re-renders only on a real login/logout flip, so a
       typed DELETE confirmation survives an alt-tab. */
    if (!force && signedIn === lastSignedIn) return;
    lastSignedIn = signedIn;
    exportMount.textContent = '';
    dangerMount.textContent = '';
    if (signedOutNote) signedOutNote.hidden = signedIn;

    const exportBtn = el('button', 'Export data', 'set-outline-btn');
    exportBtn.type = 'button';
    exportBtn.onclick = async () => {
      if (exportBtn.disabled) return;
      exportBtn.disabled = true;
      status.textContent = 'Exporting…';
      try { status.textContent = await exportData(); }
      catch (e) {
        console.warn('[privacy]', e);
        status.textContent = 'That did not finish: ' + (e.message || e) +
          '. Nothing local was changed.';
      } finally { exportBtn.disabled = false; }
    };
    exportMount.append(exportBtn, status);

    if (!signedIn) return;

    const zone = el('div', '', 'set-danger');
    zone.append(el('h4', 'Danger zone · delete account', 'set-danger-title'));
    zone.append(el('p',
      'Permanently deletes your community account, shared entries, uploaded clips and screenshots, friends, kudos and favorites. Your Diary and clips on this PC stay. There is no undo.',
      'set-danger-text'));
    const openBtn = el('button', 'Delete account', 'set-danger-btn');
    openBtn.type = 'button';
    const confirm = el('div', '', 'set-danger-confirm');
    confirm.hidden = true;
    const label = el('label', 'Type DELETE to confirm');
    label.htmlFor = 'deleteConfirmInput';
    const input = document.createElement('input');
    input.id = 'deleteConfirmInput';
    input.type = 'text';
    input.autocomplete = 'off';
    input.spellcheck = false;
    input.setAttribute('aria-label', 'Type DELETE to confirm account deletion');
    const actions = el('div', '', 'set-danger-actions');
    const foreverBtn = el('button', 'Delete forever', 'set-danger-btn');
    foreverBtn.type = 'button';
    foreverBtn.disabled = true;
    const cancelBtn = el('button', 'Cancel', 'set-word-btn');
    cancelBtn.type = 'button';
    actions.append(foreverBtn, cancelBtn);
    confirm.append(label, input, actions);
    zone.append(openBtn, confirm);
    dangerMount.append(zone);

    openBtn.onclick = () => {
      confirm.hidden = false;
      openBtn.hidden = true;
      input.value = '';
      foreverBtn.disabled = true;
      input.focus();
    };
    cancelBtn.onclick = () => {
      confirm.hidden = true;
      openBtn.hidden = false;
      input.value = '';
      foreverBtn.disabled = true;
      openBtn.focus();
    };
    input.addEventListener('input', () => {
      foreverBtn.disabled = input.value !== 'DELETE';
    });
    foreverBtn.onclick = async () => {
      if (input.value !== 'DELETE' || foreverBtn.disabled) return;
      foreverBtn.disabled = true;
      cancelBtn.disabled = true;
      input.disabled = true;
      window.SPSettings?.saving();
      status.textContent = 'Deleting account…';
      try {
        const message = await deleteAccount();
        status.textContent = message;
        /* deleteAccount announced the session change, which
           re-rendered this zone away when it succeeded; the status
           line lives in the export row and survives. When the
           account still exists (migration missing), reset the
           confirmation so the user can retry deliberately. */
        if (load()) {
          confirm.hidden = true;
          openBtn.hidden = false;
          input.value = '';
          window.SPSettings?.error(message);
        } else {
          window.SPSettings?.saved();
        }
      } catch (e) {
        console.warn('[privacy]', e);
        const message = 'That did not finish: ' + (e.message || e) +
          '. Nothing local was changed.';
        status.textContent = message;
        window.SPSettings?.error(message);
        confirm.hidden = true;
        openBtn.hidden = false;
        input.value = '';
      } finally {
        cancelBtn.disabled = false;
        input.disabled = false;
        foreverBtn.disabled = input.value !== 'DELETE';
      }
    };
  }

  document.addEventListener('hundy:session-changed', () => render(true));
  window.addEventListener('focus', () => render(false));
  render(true);
})();
