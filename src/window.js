/* Savepoint custom window chrome (main window only).
   The main window is undecorated (tauri.conf.json), so this
   titlebar is the window frame: drag to move, double-click to
   maximize/restore, minimize / maximize-restore / close on the
   right. Close calls the window's own close(), which Rust
   intercepts (on_window_event in lib.rs): with a tray present
   it hides to the tray exactly like the native close button
   did; without a tray the close goes through. Nothing here
   changes that behaviour.
   Drag uses startDragging() rather than data-tauri-drag-region
   so the double-click toggle and the button exclusion stay in
   one deterministic place; startDragging hands the move to
   Windows as a caption drag, so Aero Snap (drag to an edge or
   the top) and Win+arrow keep working. The Win11 snap-layouts
   hover flyout on the maximize button cannot be reproduced
   from HTML and is the one native behaviour given up.
   Permissions: src-tauri/capabilities/main-window.json.
   In a plain browser (no Tauri) the bar hides itself and the
   shell takes the full height. */
(() => {
  'use strict';

  const bar = document.getElementById('titlebar');
  if (!bar) return;

  const api = window.__TAURI__;
  const getCurrentWindow = api && api.window && api.window.getCurrentWindow;
  if (typeof getCurrentWindow !== 'function') {
    bar.hidden = true;
    document.body.classList.add('no-titlebar');
    return;
  }
  const win = getCurrentWindow();

  const minimizeBtn = document.getElementById('windowMinimize');
  const maximizeBtn = document.getElementById('windowMaximize');
  const closeBtn = document.getElementById('windowClose');

  /* The maximize glyph and label follow the real window state:
     button, double-click, Aero Snap and Win+arrow all land in
     the resize listener, so the icon never lies. */
  async function syncMaximized() {
    try {
      const maximized = !!(await win.isMaximized());
      document.body.classList.toggle('is-maximized', maximized);
      if (maximizeBtn) {
        const label = maximized ? 'Restore' : 'Maximize';
        maximizeBtn.setAttribute('aria-label', label);
        maximizeBtn.title = label;
      }
    } catch {
      /* State unknown: keep the maximize glyph. */
    }
  }

  function run(action) {
    try {
      const result = action();
      if (result && typeof result.catch === 'function') {
        result.catch(() => {});
      }
    } catch {
      /* A failed window call leaves the window as it was. */
    }
  }

  if (minimizeBtn) {
    minimizeBtn.addEventListener('click', () => run(() => win.minimize()));
  }
  if (maximizeBtn) {
    maximizeBtn.addEventListener('click', () =>
      run(() => win.toggleMaximize().then(syncMaximized)));
  }
  if (closeBtn) {
    closeBtn.addEventListener('click', () => run(() => win.close()));
  }

  bar.addEventListener('mousedown', (event) => {
    if (event.button !== 0) return;
    if (event.target.closest('button')) return;
    if (event.detail === 2) {
      run(() => win.toggleMaximize().then(syncMaximized));
    } else {
      run(() => win.startDragging());
    }
  });

  if (typeof win.onResized === 'function') {
    run(() => win.onResized(syncMaximized));
  }
  if (typeof win.onFocusChanged === 'function') {
    run(() => win.onFocusChanged(({ payload }) => {
      document.body.classList.toggle('is-window-blurred', !payload);
    }));
  }
  syncMaximized();
})();
