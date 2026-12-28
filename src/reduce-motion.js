/* Reduce motion preference (Settings > Appearance). Local to this
   PC, stored in localStorage, applied before first paint in both
   windows (main + quick-log overlay) so no stagger or celebration
   runs even once. The OS prefers-reduced-motion setting always
   wins too: either one on means reduced. The root class cuts CSS
   animation/transition app-wide (editorial.css); JS motion checks
   SPMotion.reduced() instead of reading the media query alone. */
(() => {
  'use strict';
  const KEY = 'savepoint.reduce_motion';
  const media = window.matchMedia
    ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  let chosen = false;
  try { chosen = localStorage.getItem(KEY) === 'on'; } catch { /* blocked */ }

  function apply() {
    document.documentElement.classList.toggle('sp-reduce-motion', chosen);
    return chosen;
  }
  function reduced() {
    return chosen || Boolean(media && media.matches);
  }
  /* Persist the choice. Returns true when it reached storage;
     false means the choice still applies for this session but
     could not be saved, and Settings says so instead of faking. */
  function set(on) {
    chosen = Boolean(on);
    apply();
    try {
      localStorage.setItem(KEY, chosen ? 'on' : 'off');
      return true;
    } catch { return false; }
  }
  /* The other window may flip it (Settings lives in main, the
     popup is its own window): storage events cross windows. */
  addEventListener('storage', (event) => {
    if (event.key !== KEY) return;
    chosen = event.newValue === 'on';
    apply();
  });
  apply();
  window.SPMotion = { reduced, chosen: () => chosen, set };
})();
