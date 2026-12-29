/* Hundy UI scale — the whole app, smaller or larger (Dan,
   2026-12-29). One percent in Settings (75–150, 100 = design
   size), applied as webview zoom in BOTH windows: main (panels,
   detail, log included) and the quick-log popup. Zoom, not a
   font-size token swap: every surface scales together and the
   layout sees a smaller/larger CSS viewport, so breakpoints and
   container queries (Top 10 grid, panels) reflow instead of
   clipping. Loaded before app.js / toast.js, like accent.js. */
(() => {
  'use strict';

  const MIN = 75;
  const MAX = 150;
  let current = 100;

  /* Clamp + snap to the 5-point steps the Settings slider uses.
     Mirrors Settings::sanitized in the core; either side alone
     keeps a hand-edited settings file sane. */
  function normalize(value) {
    const n = Math.round(Number(value));
    if (!Number.isFinite(n)) return 100;
    return Math.round(Math.min(MAX, Math.max(MIN, n)) / 5) * 5;
  }

  function apply(value) {
    current = normalize(value);
    const root = document.documentElement;
    root.style.zoom = current === 100 ? '' : String(current / 100);
    root.dataset.uiScale = String(current);
    window.dispatchEvent(new CustomEvent('hundy:ui-scale-changed', {
      detail: { percent: current },
    }));
    return current;
  }

  window.HundyScale = {
    min: MIN,
    max: MAX,
    normalize,
    apply,
    current: () => current,
  };
})();
