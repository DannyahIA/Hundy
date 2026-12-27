/* Savepoint accent colours — Poster & Blueprint (docs/DESIGN-SYSTEM.md).
   One accent at a time, chosen by the user in Settings; Ultraviolet
   is the brand default. The accent means score / recording-live /
   selection, whatever hue carries it. Every colour here clears
   WCAG AA for normal text both ways: accent text on Night, and
   near-black text on an accent fill. Loaded by both windows (main
   and quick-log overlay) before app.js / toast.js. */
(() => {
  'use strict';

  const ACCENTS = [
    { id: 'ultraviolet', name: 'Ultraviolet', hex: '#b84bf0' },
    { id: 'imperial-red', name: 'Imperial Red', hex: '#fb3640' },
    { id: 'acid-lime', name: 'Acid Lime', hex: '#a3e635' },
    { id: 'signal-yellow', name: 'Signal Yellow', hex: '#ffd60a' },
    { id: 'electric-cyan', name: 'Electric Cyan', hex: '#22d3ee' },
    { id: 'hot-magenta', name: 'Hot Magenta', hex: '#ff2e88' },
    { id: 'bone', name: 'Bone', hex: '#f4f2ec' },
  ];
  const DEFAULT_ID = 'ultraviolet';
  let current = ACCENTS[0];

  const byId = (id) => ACCENTS.find((a) => a.id === id) || ACCENTS[0];

  function channels(hex) {
    return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  }
  function mix(hex, other, amount) {
    const a = channels(hex);
    const b = channels(other);
    const mixed = a.map((v, i) => Math.round(v + (b[i] - v) * amount));
    return '#' + mixed.map((v) => v.toString(16).padStart(2, '0')).join('');
  }
  function rgba(hex, alpha) {
    const [r, g, b] = channels(hex);
    return 'rgb(' + r + ' ' + g + ' ' + b + ' / ' + alpha + ')';
  }

  /* Apply one accent to this window: every surface reads the tokens,
     so swapping the variables swaps the whole app at once. */
  function apply(id) {
    current = byId(id);
    const root = document.documentElement;
    const style = root.style;
    style.setProperty('--accent', current.hex);
    style.setProperty('--accent-bright', mix(current.hex, '#ffffff', 0.28));
    style.setProperty('--accent-strong', mix(current.hex, '#ffffff', 0.28));
    style.setProperty('--accent-deep', mix(current.hex, '#000000', 0.32));
    style.setProperty('--accent-dim', rgba(current.hex, 0.16));
    style.setProperty('--accent-ink', '#0a0510');
    root.dataset.accent = current.id;
    return current;
  }

  window.SPAccent = {
    list: ACCENTS.slice(),
    ids: ACCENTS.map((a) => a.id),
    defaultId: DEFAULT_ID,
    byId,
    apply,
    current: () => current,
  };
})();
