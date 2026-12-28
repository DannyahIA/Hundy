/* Optional Discord sign-in (PKCE). The diary never depends on this file. */
(() => {
  const cfg = window.SUPABASE, api = window.__TAURI__;
  const view = document.getElementById('settingsView');
  if (!api || !view) return;
  if (!cfg?.url || !cfg.key) {
    const card = document.createElement('section');
    card.className = 'account-card';
    card.innerHTML = '<div><h3>Account</h3><p>Community is not configured yet (supabase-config.js is empty). Your diary keeps working offline without it.</p></div>';
    view.append(card);
    return;
  }
  const KEY = 'savepoint.session', redirect = 'http://127.0.0.1:43821';
  const card = document.createElement('section');
  card.className = 'account-card';
  card.innerHTML = '<div><h3>Account</h3><p></p></div><button class="btn btn-ghost" type="button"></button>';
  view.append(card);
  const text = card.querySelector('p'), button = card.querySelector('button');
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } };

  function render(note) {
    const session = load();
    text.textContent = note || (session ? 'Signed in as ' + (session.name || 'player') + '.' :
      'Optional. Your diary keeps working offline without it.');
    button.textContent = session ? 'Sign out' : 'Sign in with Discord';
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

  button.onclick = async () => {
    const session = load();
    let signinStarted = false;
    button.disabled = true;
    try {
      if (session) {
        localStorage.removeItem(KEY); // local sign-out works offline
        /* savepoint.sync-owner is kept on purpose: sync.js compares
           it against the next sign-in to gate account switches. */
        window.SPAnalytics?.track('account_signed_out');
        fetch(cfg.url + '/auth/v1/logout?scope=local', {
          method: 'POST', headers: { apikey: cfg.key, Authorization: 'Bearer ' + session.access },
        }).catch(() => {});
      } else {
        /* Consent summary before anything uploads: signing in
           creates a community profile with Discord username/avatar
           and turns on private sync of diary/shelf metadata. */
        if (!window.confirm(
          'Sign in with Discord?\n\n' +
          'This creates your community profile (Discord username and avatar only — ' +
          'no email). Signing in also turns on private sync: your diary and ' +
          'shelf metadata (ratings and reviews included) upload to your ' +
          'account so your PCs match. Clip and screenshot files stay on this ' +
          'PC, and sync publishes nothing — entries reach other people only ' +
          'when you share them.\n\n' +
          'Full policy: docs/PRIVACY.md')) {
          render('Sign-in cancelled. Your diary keeps working offline.');
          return;
        }
        if (window.SPTerms && !(await window.SPTerms.ask(true))) {
          render();
          return;
        }
        /* Started only once the confirm + terms gates passed and the
           browser flow actually begins; cancelling either is not an
           attempt. */
        signinStarted = true;
        window.SPAnalytics?.track('account_signin_started', { provider: 'discord' });
        render('Finish signing in in your browser…');
        await signIn();
        window.SPAnalytics?.track('account_signin_completed', { provider: 'discord' });
        /* Sync now rather than on the next focus/interval tick, so
           a different account over existing local data is asked
           before anything merges/uploads (gate lives in sync.js).
           Not awaited: the confirm, if any, follows the render. */
        window.SPSync?.run();
      }
      render();
    } catch (err) {
      console.warn('[account]', err);
      if (signinStarted) {
        const msg = String(err?.message || err);
        window.SPAnalytics?.track('account_signin_failed', {
          provider: 'discord',
          reason_bucket: /refused/i.test(msg) ? 'refused'
            : err instanceof TypeError || err?.name === 'AbortError' ||
              err?.name === 'TimeoutError' || /fetch|network|timeout|abort/i.test(msg)
              ? 'network' : 'other',
        });
      }
      render(/refused/i.test(String(err?.message || err))
        ? 'Discord sign-in was refused. Check the Supabase Discord provider setup and try again.'
        : 'Sign-in did not finish. Your diary keeps working offline; try again when ready.');
    } finally {
      button.disabled = false;
    }
  };
  render();
})();
