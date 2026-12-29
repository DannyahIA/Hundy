/* Optional Discord sign-in (PKCE). The diary never depends on this
   file. Mounts into the Settings Account group slot: connected row
   while signed in, the approved signed-out slab otherwise. Login
   and logout announce hundy:session-changed so the audience
   row, Discord bot row, danger zone, status pill and sidebar card
   react without a reload. */
(() => {
  const cfg = window.SUPABASE, api = window.__TAURI__;
  const mount = document.getElementById('accountMount');
  if (!mount) return;
  const KEY = 'hundy.session', redirect = 'http://127.0.0.1:43821';
  const configured = Boolean(cfg?.url && cfg.key);
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } };
  const el = (tag, text, cls) => Object.assign(document.createElement(tag),
    { textContent: text || '', className: cls || '' });
  const announce = () =>
    document.dispatchEvent(new CustomEvent('hundy:session-changed'));

  let busy = false;
  let note = '';

  function avatarNode(session) {
    const box = el('span', '', 'set-account-avatar');
    box.setAttribute('aria-hidden', 'true');
    const name = session?.name || 'Player';
    const initial = (name.match(/\p{L}/u)?.[0] || 'P').toUpperCase();
    let url = null;
    try {
      const parsed = new URL(session?.avatar || '');
      if (['cdn.discordapp.com', 'media.discordapp.net'].includes(parsed.hostname) &&
          parsed.protocol === 'https:') url = parsed.href;
    } catch { /* monogram fallback */ }
    if (url) {
      const img = document.createElement('img');
      img.src = url; img.alt = ''; img.referrerPolicy = 'no-referrer';
      img.onerror = () => { img.remove(); box.textContent = initial; };
      box.append(img);
    } else box.textContent = initial;
    return box;
  }

  function render() {
    const session = load();
    mount.textContent = '';
    if (session) {
      const row = el('div', '', 'set-account-row');
      const left = el('div');
      const idRow = el('div', '', 'set-account-id');
      const copy = el('div');
      const label = el('p', 'Connected account', 'set-label');
      const chip = el('span', 'Connected', 'set-connected-chip');
      label.append(chip);
      const name = session.name || 'player';
      const handle = session.username || name;
      copy.append(label, el('p', name, 'set-account-meta'),
        el('p', 'Discord · @' + handle, 'set-account-meta'));
      idRow.append(avatarNode(session), copy);
      left.append(idRow,
        el('p', 'Signed in with Discord. Your local Diary syncs to your account and comes back on any PC.', 'set-desc'));
      if (note) left.append(el('p', note, 'set-account-note'));
      if (!configured) {
        left.append(el('p',
          'Community is not configured in this build (supabase-config.js is empty), so sync is off. Disconnect still erases the local session.',
          'set-account-note'));
      }
      const actions = el('div', '', 'set-account-actions');
      const disconnect = el('button', 'Disconnect', 'set-word-btn set-disconnect');
      disconnect.type = 'button';
      disconnect.disabled = busy;
      disconnect.onclick = () => act('out');
      actions.append(disconnect);
      row.append(left, actions);
      mount.append(row);
      return;
    }
    /* Signed out: the approved slab. Everything local below keeps
       working on this PC; the account is for sync, publishing and
       the circle. Create account is the same Discord flow, named
       as such -- there is no separate registration. */
    const slab = el('div', '', 'set-account-slab');
    slab.append(el('p', 'Account · signed out', 'set-kicker'));
    const title = el('h4', '', 'set-account-slab-title');
    title.append(el('span', 'Your endings,', 'is-outlined'),
      document.createTextNode(' synced'));
    slab.append(title);
    slab.append(el('p',
      'Without an account, everything below keeps working on this PC — accent, popup, capture, clips. The account is for syncing, publishing and your circle: default audience and account deletion live in there.',
      'set-account-slab-text'));
    if (!configured) {
      slab.append(el('p',
        'Community is not configured yet (supabase-config.js is empty). Your diary keeps working offline without it.',
        'set-account-note'));
    } else if (!api) {
      slab.append(el('p',
        'Sign-in needs the desktop app. Your diary keeps working offline without it.',
        'set-account-note'));
    }
    if (note) slab.append(el('p', note, 'set-account-note'));
    const actions = el('div', '', 'set-account-slab-actions');
    const signIn = el('button', 'Sign in with Discord', 'set-primary-btn');
    signIn.type = 'button';
    signIn.disabled = busy || !configured || !api;
    signIn.onclick = () => act('in');
    const create = el('button', 'Create account →', 'set-ghost-btn');
    create.type = 'button';
    create.disabled = busy || !configured || !api;
    create.title = 'Same Discord sign-in: the account is created on first login.';
    create.onclick = () => act('in');
    actions.append(signIn, create);
    slab.append(actions);
    if (configured && api) {
      slab.append(el('p',
        'Create account uses the same Discord sign-in: the account is created on first login, with no separate registration.',
        'set-account-note'));
    }
    mount.append(slab);
  }

  const b64 = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

  async function signIn() {
    const verifier = b64(crypto.getRandomValues(new Uint8Array(48)));
    const challenge = b64(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))));
    /* Minimization (LGPD): identify only — username/avatar, no
       email scope. The app never uses email, so it never asks. */
    const url = cfg.url + '/auth/v1/authorize?provider=discord&scopes=identify&redirect_to=' + encodeURIComponent(redirect) +
      '&code_challenge=' + challenge + '&code_challenge_method=s256';
    const code = await api.core.invoke('oauth_loopback', { url });
    const res = await fetch(cfg.url + '/auth/v1/token?grant_type=pkce', {
      method: 'POST',
      headers: { apikey: cfg.key, 'Content-Type': 'application/json' },
      body: JSON.stringify({ auth_code: code, code_verifier: verifier }),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) throw new Error('Sign-in was refused (' + res.status + ').');
    const data = await res.json();
    const meta = data.user?.user_metadata || {};
    localStorage.setItem(KEY, JSON.stringify({
      access: data.access_token, refresh: data.refresh_token,
      name: meta.full_name || meta.name || meta.user_name || 'player',
      username: meta.user_name || meta.name || meta.full_name || 'player',
      avatar: meta.avatar_url || meta.picture ||
        data.user?.identities?.[0]?.identity_data?.avatar_url ||
        data.user?.identities?.[0]?.identity_data?.picture || null,
    }));
  }

  async function act(kind) {
    if (busy) return;
    const session = load();
    let signinStarted = false;
    busy = true;
    note = '';
    try {
      if (kind === 'out' && session) {
        window.SPSettings?.saving();
        localStorage.removeItem(KEY); // local sign-out works offline
        /* hundy.sync-owner is kept on purpose: sync.js compares
           it against the next sign-in to gate account switches. */
        window.SPAnalytics?.track('account_signed_out');
        if (configured) {
          fetch(cfg.url + '/auth/v1/logout?scope=local', {
            method: 'POST', headers: { apikey: cfg.key, Authorization: 'Bearer ' + session.access },
          }).catch(() => {});
        }
        note = '';
        announce();
        window.SPSettings?.saved();
      } else if (kind === 'in' && !session) {
        /* Consent summary before anything uploads: signing in
           creates a community profile with Discord username/avatar
           and turns on private sync of diary/shelf metadata. */
        const consent = await window.SPDialog.openLegal({
          title: 'Sign in with Discord?',
          paragraphs: [
            'This creates your community profile (Discord username and avatar only — ' +
              'no email). Signing in also turns on private sync: your diary and ' +
              'shelf metadata (ratings and reviews included) upload to your ' +
              'account so your PCs match. Clip and screenshot files stay on this ' +
              'PC, and sync publishes nothing — entries reach other people only ' +
              'when you share them.',
            'The full Terms of Use and Privacy Policy are shown in this app: Terms next, and both anytime in Settings → About.',
          ],
          actions: [
            { label: 'Cancel', value: 'cancel' },
            { label: 'Continue', value: 'continue' },
          ],
        });
        if (consent !== 'continue') {
          note = 'Sign-in cancelled. Your diary keeps working offline.';
          window.SPSettings?.saved();
          return;
        }
        if (window.SPTerms && !(await window.SPTerms.ask(true))) {
          window.SPSettings?.saved();
          return;
        }
        /* Started only once the confirm + terms gates passed and the
           browser flow actually begins; cancelling either is not an
           attempt. */
        signinStarted = true;
        window.SPAnalytics?.track('account_signin_started', { provider: 'discord' });
        note = 'Finish signing in in your browser…';
        window.SPSettings?.saving();
        render();
        await signIn();
        window.SPAnalytics?.track('account_signin_completed', { provider: 'discord' });
        note = '';
        announce();
        window.SPSettings?.saved();
        /* Sync now rather than on the next focus/interval tick, so
           a different account over existing local data is asked
           before anything merges/uploads (gate lives in sync.js).
           Not awaited: the confirm, if any, follows the render. */
        window.SPSync?.run();
      }
    } catch (err) {
      console.warn('[account]', err);
      const msg = String(err?.message || err);
      /* Cancelling at Discord (the loopback's access_denied) is a
         choice, not a failure: no failed event, no error state --
         the same note as cancelling the confirm above. The return
         page sends every other error's code here, sanitized by the
         loopback to a bounded token, so the note below is where
         that code lives (the page itself never shows it). */
      const cancelled = /sign-in cancelled/i.test(msg);
      const code = msg.match(/sign-in failed \(([a-z0-9_.-]+)\)/i)?.[1];
      if (signinStarted && !cancelled) {
        window.SPAnalytics?.track('account_signin_failed', {
          provider: 'discord',
          reason_bucket: /refused/i.test(msg) ? 'refused'
            : err instanceof TypeError || err?.name === 'AbortError' ||
              err?.name === 'TimeoutError' || /fetch|network|timeout|abort/i.test(msg)
              ? 'network' : 'other',
        });
      }
      note = cancelled
        ? 'Sign-in cancelled. Your diary keeps working offline.'
        : /refused/i.test(msg)
          ? 'Discord sign-in was refused. Check the Supabase Discord provider setup and try again.'
          : 'Sign-in did not finish' + (code ? ' (' + code + ')' : '') +
            '. Your diary keeps working offline; try again when ready.';
      if (cancelled) window.SPSettings?.saved();
      else window.SPSettings?.error(note);
    } finally {
      busy = false;
      render();
    }
  }

  document.addEventListener('hundy:session-changed', render);
  let lastSignature = null;
  window.addEventListener('focus', () => {
    const session = load();
    const signature = session
      ? [session.name, session.username, session.avatar].join('|') : '';
    if (signature !== lastSignature) { lastSignature = signature; render(); }
  });
  render();
  const initial = load();
  lastSignature = initial
    ? [initial.name, initial.username, initial.avatar].join('|') : '';
})();
