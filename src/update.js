/* Hundy auto-update — quiet card + Settings > About home
   (docs/DESIGN-SYSTEM.md, Auto-update).

   Checks are automatic: on launch, every 6 hours, and when the
   window regains focus after an hour. Downloading and restarting
   only ever happen from an explicit click — here or in About,
   which renders the same state and the same actions, synced.

   The corner card never interrupts: it queues while Capture Game
   is recording, while the quick-log is open, while a log/detail
   panel or modal dialog is up, and while the main window is hidden
   or unfocused. It surfaces when the window is idle and focused
   again. Once the user engages (Download / Restart / Try again /
   a manual check), that notice may stay visible despite the queue
   — they asked for it. About is exempt from the queue entirely:
   going to Settings is a deliberate act, and it is also where a
   postponed or dismissed update remains reachable.

   Postponed (7 days, per version) and dismissed (per version)
   persist in localStorage; a newer version is never suppressed by
   an older version's postponement. "Next launch" defers the ready
   card for this session only — the downloaded installer persists
   on disk (Rust side), so the next launch comes back ready. */
(() => {
  'use strict';

  const corner = document.getElementById('updateCorner');
  const about = document.getElementById('updateAbout');
  const checkButton = document.getElementById('checkUpdates');
  const statusReadout = document.getElementById('updateStatus');
  if (!corner || !about) return;

  const core = () => (window.__TAURI__ && window.__TAURI__.core) || null;
  const isTauri = Boolean(core() && typeof core().invoke === 'function');
  /* No timeout race here (unlike app.js): a download legitimately
     takes as long as it takes, and install ends in a restart. */
  const invoke = (command, args) => core().invoke(command, args);

  const KEYS = {
    postponed: 'hundy.update.postponed', // {version, until}
    dismissed: 'hundy.update.dismissedVersion',
    lastCheck: 'hundy.update.lastCheckAt',
  };
  const DEFER_KEY = 'hundy.update.deferReadyVersion';
  const POSTPONE_MS = 7 * 24 * 3600 * 1000;
  const PERIODIC_MS = 6 * 3600 * 1000;
  const FOCUS_RECHECK_MS = 3600 * 1000;
  const TRANSIENT_MS = 6000;

  const store = {
    get(k) { try { return localStorage.getItem(k); } catch { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch { /* session only */ } },
    del(k) { try { localStorage.removeItem(k); } catch { /* ignore */ } },
  };
  const session = {
    get(k) { try { return sessionStorage.getItem(k); } catch { return null; } },
    set(k, v) { try { sessionStorage.setItem(k, v); } catch { /* ignore */ } },
    del(k) { try { sessionStorage.removeItem(k); } catch { /* ignore */ } },
  };

  function loadPostponed() {
    try {
      const parsed = JSON.parse(store.get(KEYS.postponed) || 'null');
      if (parsed && typeof parsed.version === 'string' &&
          Number.isFinite(parsed.until)) return parsed;
    } catch { /* corrupted: no postponement */ }
    return null;
  }

  const state = {
    /* idle | checking | available | downloading | ready |
       installing | error | postponed | up-to-date | unavailable */
    phase: isTauri ? 'idle' : 'unavailable',
    version: null,
    currentVersion: null,
    notes: null,
    persisted: false,
    progress: { downloaded: 0, total: null },
    error: null, // {stage: 'check'|'download'|'install', message}
    engaged: false,
    manual: false,
    notesOpen: false,
    cornerHiddenForError: false,
    lastCheckAt: Number(store.get(KEYS.lastCheck)) || null,
    postponed: loadPostponed(),
    dismissedVersion: store.get(KEYS.dismissed) || null,
    offeredVersion: null,
  };
  const hold = { captureRunning: null, quickLogOpen: false };
  let transientTimer = null;

  const track = (event) => {
    try { window.SPAnalytics?.track(event); } catch { /* opt-in only */ }
  };
  const errorMessage = (err) => {
    if (!err) return 'Something went wrong.';
    if (typeof err === 'string') return err;
    if (err instanceof Error && err.message) return err.message;
    if (typeof err.message === 'string' && err.message) return err.message;
    return 'Something went wrong.';
  };
  const formatDate = (ms) => new Date(ms).toLocaleDateString(window.SPI18n ? window.SPI18n.locale() : 'en-US', {
    month: 'short', day: 'numeric', year: 'numeric',
  });
  const formatTime = (ms) => new Date(ms).toLocaleTimeString(window.SPI18n ? window.SPI18n.locale() : 'en-US', {
    hour: 'numeric', minute: '2-digit',
  });
  const formatMB = (bytes) => (bytes / 1048576).toFixed(1) + ' MB';
  const percent = () => {
    const { downloaded, total } = state.progress;
    if (!total) return null;
    return Math.min(100, Math.floor((downloaded / total) * 100));
  };

  /* ---------------- queue / suppression ---------------- */

  function panelOpen() {
    const log = document.getElementById('logOverlay');
    const detail = document.getElementById('detailOverlay');
    return Boolean(
      (log && !log.hidden) || (detail && !detail.hidden) ||
      document.querySelector('dialog[open]'));
  }
  function held() {
    /* Capture is armed whenever the app runs, so it must not count:
       it silenced the card for good. While a game is on screen the
       window is unfocused, which already holds it. */
    return hold.quickLogOpen ||
      panelOpen() || document.hidden || !document.hasFocus();
  }
  function holdReason() {
    if (hold.quickLogOpen) return 'the quick-log is open';
    if (panelOpen()) return 'a panel is open';
    return 'the main window is in the background';
  }
  function settingsVisible() {
    const view = document.getElementById('settingsView');
    return Boolean(view && !view.hidden);
  }
  function suppressed() {
    if (!state.version) return false;
    if (state.dismissedVersion === state.version) return true;
    if (state.postponed && state.postponed.version === state.version &&
        state.postponed.until > Date.now()) return true;
    if (state.phase === 'ready' &&
        session.get(DEFER_KEY) === state.version) return true;
    return false;
  }
  function cornerVisible() {
    if (settingsVisible()) return false; // About is the home there
    if (!['available', 'downloading', 'ready', 'error',
           'postponed', 'up-to-date'].includes(state.phase)) return false;
    /* An automatic check that fails (offline is normal) or finds
       nothing never pops the corner; About carries both honestly. */
    if (state.phase === 'error' && state.error?.stage === 'check' &&
        !state.manual) return false;
    if (state.phase === 'up-to-date' && !state.manual) return false;
    if (state.phase === 'error' && state.cornerHiddenForError) return false;
    if (suppressed() && !state.engaged) return false;
    if (held() && !state.engaged) return false;
    return true;
  }

  /* ---------------- actions ---------------- */

  function applyInfo(info, manual) {
    const previousVersion = state.version;
    state.version = info?.version || null;
    state.currentVersion = info?.current_version || state.currentVersion;
    state.notes = typeof info?.notes === 'string' ? info.notes : null;
    state.persisted = Boolean(info?.persisted);
    state.phase = info?.state || 'idle';
    state.error = null;
    state.cornerHiddenForError = false;
    state.manual = manual;
    if (manual) state.engaged = true;
    else if (state.version !== previousVersion || suppressed()) {
      state.engaged = false;
    }
    if (state.phase === 'downloading') {
      /* A check during a download reports the download; progress
         keeps coming from the progress event. */
    } else {
      state.progress = { downloaded: 0, total: null };
    }
  }

  async function check(manual) {
    if (!isTauri) {
      state.phase = 'unavailable';
      state.manual = manual;
      render();
      return;
    }
    if (['checking', 'downloading', 'installing'].includes(state.phase)) return;
    const before = state.phase;
    state.phase = 'checking';
    render();
    try {
      const info = await invoke('check_for_updates');
      state.lastCheckAt = Date.now();
      store.set(KEYS.lastCheck, String(state.lastCheckAt));
      applyInfo(info, manual);
      if (manual && state.phase === 'up-to-date') {
        window.clearTimeout(transientTimer);
        transientTimer = window.setTimeout(() => {
          if (state.phase === 'up-to-date') {
            state.manual = false;
            state.engaged = false;
            render();
          }
        }, TRANSIENT_MS);
      }
    } catch (err) {
      state.lastCheckAt = Date.now();
      store.set(KEYS.lastCheck, String(state.lastCheckAt));
      state.phase = 'error';
      state.error = { stage: 'check', message: errorMessage(err) };
      state.manual = manual;
      state.engaged = manual;
      state.cornerHiddenForError = false;
      void before;
    }
    render();
  }

  async function download() {
    if (!['available', 'error', 'postponed'].includes(state.phase)) return;
    window.clearTimeout(transientTimer);
    state.engaged = true;
    state.phase = 'downloading';
    state.error = null;
    state.progress = { downloaded: 0, total: null };
    track('update_accepted');
    render();
    try {
      const info = await invoke('download_update');
      /* Accepted: this version's postponement/dismissal is spent. */
      if (state.postponed?.version === state.version) {
        state.postponed = null;
        store.del(KEYS.postponed);
      }
      if (state.dismissedVersion === state.version) {
        state.dismissedVersion = null;
        store.del(KEYS.dismissed);
      }
      session.del(DEFER_KEY);
      applyInfo(info, true);
    } catch (err) {
      state.phase = 'error';
      state.error = { stage: 'download', message: errorMessage(err) };
      state.cornerHiddenForError = false;
    }
    render();
  }

  async function install() {
    if (state.phase !== 'ready' && state.phase !== 'error') return;
    state.engaged = true;
    state.phase = 'installing';
    state.error = null;
    render();
    try {
      await invoke('install_update');
      /* Success restarts the app; if we are still here, the
         installer handed over and this window is about to go. */
    } catch (err) {
      state.phase = 'error';
      state.error = { stage: 'install', message: errorMessage(err) };
      state.cornerHiddenForError = false;
      render();
    }
  }

  function retry() {
    const stage = state.error?.stage;
    if (stage === 'download') download();
    else if (stage === 'install') install();
    else check(true);
  }

  function postpone() {
    if (!state.version) return;
    state.postponed = { version: state.version, until: Date.now() + POSTPONE_MS };
    store.set(KEYS.postponed, JSON.stringify(state.postponed));
    track('update_postponed');
    state.phase = 'postponed';
    state.engaged = true; // the confirmation itself may show
    render();
    window.clearTimeout(transientTimer);
    transientTimer = window.setTimeout(() => {
      if (state.phase === 'postponed') {
        state.phase = 'available';
        state.engaged = false;
        render();
      }
    }, TRANSIENT_MS);
  }

  function dismissCorner() {
    if (state.phase === 'available' && state.version) {
      state.dismissedVersion = state.version;
      store.set(KEYS.dismissed, state.version);
      state.engaged = false;
    } else if (state.phase === 'ready') {
      nextLaunch();
      return;
    } else if (state.phase === 'error') {
      state.cornerHiddenForError = true;
      state.engaged = false;
    } else if (state.phase === 'postponed' || state.phase === 'up-to-date') {
      window.clearTimeout(transientTimer);
      state.phase = state.version ? 'available' : 'idle';
      if (state.phase === 'idle') state.manual = false;
      state.engaged = false;
    }
    render();
  }

  function nextLaunch() {
    if (state.version) session.set(DEFER_KEY, state.version);
    track('update_postponed');
    state.engaged = false;
    render();
  }

  /* ---------------- rendering ---------------- */

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }
  function button(label, className, action, onClick) {
    const btn = el('button', className, label);
    btn.type = 'button';
    btn.dataset.updateAction = action;
    btn.addEventListener('click', onClick);
    return btn;
  }

  function squares() {
    const pct = percent();
    const wrap = el('div', 'update-squares' + (pct == null ? ' is-unknown' : ''));
    wrap.setAttribute('aria-hidden', 'true');
    const lit = pct == null ? 0 : Math.round(pct / 10);
    for (let i = 0; i < 10; i += 1) {
      wrap.append(el('span', 'update-square' + (i < lit ? ' is-lit' : '')));
    }
    return wrap;
  }

  /* One builder, two homes: corner (dismissable) and About
     (always present, never dismissable). Same state, same actions. */
  function buildCard(surface) {
    const card = el('section', 'update-card' +
      (state.phase === 'error' ? ' is-error' : ''));
    card.setAttribute('aria-label', 'Hundy update');
    const head = el('div', 'update-head');
    const kickers = {
      idle: 'Update', checking: 'Update', unavailable: 'Update',
      available: 'Update available', downloading: 'Downloading',
      ready: 'Update ready', installing: 'Installing',
      error: 'Update problem', postponed: 'Update postponed',
      'up-to-date': 'Update',
    };
    head.append(el('p', 'update-kicker', kickers[state.phase] || 'Update'));
    if (surface === 'corner' &&
        ['available', 'ready', 'error', 'postponed', 'up-to-date']
          .includes(state.phase)) {
      const dismiss = button('×', 'update-dismiss', 'dismiss', dismissCorner);
      dismiss.setAttribute('aria-label',
        state.phase === 'available'
          ? 'Dismiss this version'
          : state.phase === 'ready'
            ? 'Install on next launch instead'
            : 'Hide this notice');
      head.append(dismiss);
    }
    card.append(head);

    const title = (parts) => {
      const h = el('h3', 'update-title');
      parts.forEach(([text, isVersion]) => {
        h.append(isVersion ? el('span', 'update-version', text) : text);
      });
      card.append(h);
    };
    const body = (text) => card.append(el('p', 'update-body', text));
    const detail = (text) => card.append(el('p', 'update-detail', text));
    const actions = () => {
      const row = el('div', 'update-actions');
      card.append(row);
      return row;
    };
    const notesBlock = (row) => {
      const toggle = button(
        state.notesOpen ? 'Hide release notes' : "What's new",
        'update-word', 'notes', () => {
          state.notesOpen = !state.notesOpen;
          render();
        });
      toggle.setAttribute('aria-expanded', String(state.notesOpen));
      row.append(toggle);
      if (state.notesOpen) {
        const notes = el('div', 'update-notes',
          state.notes && state.notes.trim()
            ? state.notes.trim()
            : 'No release notes were included with this update.');
        card.append(notes);
      }
    };
    const queuedNote = () => {
      if (surface === 'about' && held() && !state.engaged &&
          ['available', 'ready', 'error'].includes(state.phase) &&
          !suppressed()) {
        detail('The update card is waiting until ' + holdReason() +
          ' no longer applies — nothing will interrupt you.');
      }
    };

    switch (state.phase) {
      case 'unavailable':
        body(isTauri
          ? 'Updates are not configured in this build, so there is ' +
            'nothing to check against.'
          : 'Updates need the desktop app; this browser view cannot check.');
        break;
      case 'checking':
        body('Checking for updates…');
        break;
      case 'idle':
        body('Hundy checks on launch and every 6 hours. Nothing ' +
          'downloads or restarts until you choose it.');
        detail(state.lastCheckAt
          ? 'Last checked ' + formatTime(state.lastCheckAt) + '.'
          : 'Not checked yet this launch.');
        break;
      case 'up-to-date':
        title([["You're up to date", false]]);
        body('Hundy ' + (state.currentVersion || '') +
          ' is the latest version.');
        if (state.lastCheckAt) {
          detail('Checked ' + formatTime(state.lastCheckAt) + '.');
        }
        break;
      case 'available': {
        title([['Hundy ', false], [state.version || '', true],
               [' is ready to download', false]]);
        body("You're on " + (state.currentVersion || 'this version') +
          '. Nothing downloads or restarts until you say so.');
        if (surface === 'about' && state.dismissedVersion === state.version) {
          detail('Dismissed for this version — it will not pop up ' +
            'again. You can still download it here.');
        } else if (surface === 'about' && state.postponed &&
                   state.postponed.version === state.version &&
                   state.postponed.until > Date.now()) {
          detail('Postponed until ' + formatDate(state.postponed.until) +
            '. You can still download it here any time.');
        }
        queuedNote();
        const row = actions();
        row.append(button('Download update', 'update-primary',
          'download', download));
        notesBlock(row);
        if (!(state.postponed?.version === state.version &&
              state.postponed.until > Date.now())) {
          row.append(button('Remind me in 7 days', 'update-word',
            'postpone', postpone));
        }
        break;
      }
      case 'downloading': {
        title([['Downloading Hundy ', false],
               [state.version || '', true]]);
        body('Keep using Hundy. We will tell you when it is ' +
          'ready to restart.');
        card.append(squares());
        const pct = percent();
        const readout = el('p', 'update-progress-readout');
        readout.setAttribute('role', 'status');
        if (pct != null) {
          readout.append(el('strong', null, pct + '%'),
            ' · ' + formatMB(state.progress.downloaded) + ' of ' +
            formatMB(state.progress.total));
        } else {
          readout.append(el('strong', null,
            formatMB(state.progress.downloaded)), ' downloaded');
        }
        card.append(readout);
        break;
      }
      case 'ready': {
        title([['Hundy ', false], [state.version || '', true],
               [' is downloaded', false]]);
        body(state.persisted
          ? 'Restart now to finish, or keep going — it will be ' +
            'waiting next launch.'
          : 'Restart now to finish, or keep going — the download ' +
            'could not be kept on disk, so you would download it ' +
            'again next launch.');
        if (surface === 'about' &&
            session.get(DEFER_KEY) === state.version) {
          detail('Waiting for next launch — or restart now.');
        }
        queuedNote();
        const row = actions();
        row.append(button('Restart now', 'update-primary',
          'install', install));
        row.append(button(state.persisted ? 'Next launch' : 'Later',
          'update-word', 'next-launch', nextLaunch));
        notesBlock(row);
        break;
      }
      case 'installing':
        title([['Installing Hundy ', false],
               [state.version || '', true]]);
        body('Capture Game is paused for the install. Hundy ' +
          'will restart on its own — your diary and clips are untouched.');
        break;
      case 'postponed':
        title([['Postponed for 7 days', false]]);
        body('Hundy ' + (state.version || '') + ' will wait. You ' +
          'can still get it any time in Settings → About.');
        if (state.postponed) {
          detail('We will ask again after ' +
            formatDate(state.postponed.until) + '.');
        }
        if (surface === 'about') {
          const row = actions();
          row.append(button('Download update', 'update-primary',
            'download', download));
        }
        break;
      case 'error': {
        title([["The update didn't go through", false]]);
        const stage = state.error?.stage;
        body(stage === 'download'
          ? 'The download did not finish. Nothing was installed, ' +
            'and the update is still there to retry.'
          : stage === 'install'
            ? "The install did not finish. You're still on " +
              (state.currentVersion || 'this version') +
              ', and Capture Game is back as it was.'
            : 'Hundy could not check for updates. Check your ' +
              'connection and try again.');
        if (state.error?.message) detail(state.error.message);
        queuedNote();
        const row = actions();
        row.append(button('Try again', 'update-primary', 'retry', retry));
        if (stage !== 'check' && state.version) notesBlock(row);
        break;
      }
      default:
        body('Hundy checks on launch and every 6 hours. Nothing ' +
          'downloads or restarts until you choose it.');
    }
    return card;
  }

  function statusText() {
    switch (state.phase) {
      case 'checking': return 'Checking…';
      case 'available': return 'Update ' + state.version + ' available.';
      case 'downloading': {
        const pct = percent();
        return 'Downloading update' + (pct != null ? ' — ' + pct + '%' : '…');
      }
      case 'ready': return 'Update ' + state.version + ' ready to restart.';
      case 'installing': return 'Installing the update…';
      case 'postponed':
        return state.postponed
          ? 'Update postponed until ' + formatDate(state.postponed.until) + '.'
          : 'Update postponed.';
      case 'up-to-date': return 'You are up to date.';
      case 'error': return 'The update did not go through — see below.';
      case 'unavailable':
        return isTauri
          ? 'Updates are not configured in this build.'
          : 'Updates need the desktop app.';
      default:
        return state.lastCheckAt
          ? 'Last checked ' + formatTime(state.lastCheckAt) + '.'
          : '';
    }
  }

  let lastSignature = '';
  function render() {
    const visible = cornerVisible();
    if (visible && state.phase === 'available' &&
        state.offeredVersion !== state.version) {
      state.offeredVersion = state.version;
      track('update_offered');
    }
    const signature = JSON.stringify([
      state.phase, state.version, state.currentVersion, state.notes,
      state.persisted, percent(), state.progress.downloaded,
      state.error, state.notesOpen, state.engaged, state.manual,
      visible, settingsVisible(), held(), suppressed(),
      state.postponed, state.dismissedVersion, state.lastCheckAt,
      session.get(DEFER_KEY),
    ]);
    if (signature === lastSignature) return;
    lastSignature = signature;

    /* Rebuilding must not eat keyboard focus: remember which
       action had it, restore it in the same surface. */
    const active = document.activeElement;
    const activeAction = active?.dataset?.updateAction || null;
    const activeSurface = active && corner.contains(active) ? 'corner'
      : active && about.contains(active) ? 'about' : null;

    corner.hidden = !visible;
    corner.replaceChildren(...(visible ? [buildCard('corner')] : []));
    about.replaceChildren(buildCard('about'));
    if (statusReadout) statusReadout.textContent = statusText();
    if (checkButton) {
      checkButton.disabled =
        ['checking', 'downloading', 'installing'].includes(state.phase);
    }
    if (activeAction && activeSurface) {
      const host = activeSurface === 'corner' ? corner : about;
      host.querySelector('[data-update-action="' + activeAction + '"]')
        ?.focus({ preventScroll: true });
    }
  }

  /* ---------------- wiring ---------------- */

  checkButton?.addEventListener('click', () => check(true));

  const listen = window.__TAURI__?.event?.listen;
  if (isTauri && typeof listen === 'function') {
    listen('hundy://update-progress', (event) => {
      const payload = (event && event.payload) || {};
      if (typeof payload.downloaded === 'number') {
        state.progress = {
          downloaded: payload.downloaded,
          total: typeof payload.total === 'number' ? payload.total : null,
        };
        if (state.phase === 'available') state.phase = 'downloading';
        render();
      }
    }).catch(() => {});
    listen('hundy://capture-changed', (event) => {
      const payload = (event && event.payload) || {};
      if (typeof payload.running === 'boolean') {
        hold.captureRunning = payload.running;
        render();
      }
    }).catch(() => {});
    listen('hundy://quick-log', (event) => {
      hold.quickLogOpen = Boolean(event?.payload?.open);
      render();
    }).catch(() => {});
  }

  if (isTauri) {
    invoke('capture_status')
      .then((status) => {
        hold.captureRunning = Boolean(status?.running);
        render();
      })
      .catch(() => { hold.captureRunning = false; render(); });
  } else {
    hold.captureRunning = false;
  }

  /* Surface the queued card the moment the window is idle again:
     focus/visibility events plus a slow poll for panel and capture
     changes that arrive without an event we listen to. The poll
     only re-renders when the signature actually changed. */
  window.addEventListener('focus', () => {
    render();
    if (state.lastCheckAt &&
        Date.now() - state.lastCheckAt > FOCUS_RECHECK_MS &&
        !['checking', 'downloading', 'installing', 'ready']
          .includes(state.phase)) {
      check(false);
    }
  });
  window.addEventListener('blur', render);
  document.addEventListener('visibilitychange', render);
  window.setInterval(render, 1000);

  render();
  if (isTauri) {
    /* Launch check, after the diary's own loading has the stage. */
    window.setTimeout(() => check(false), 3500);
    window.setInterval(() => {
      if (!['downloading', 'installing', 'ready'].includes(state.phase)) {
        check(false);
      }
    }, PERIODIC_MS);
  }

  window.SPUpdate = { check: () => check(true) };
})();
