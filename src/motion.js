/* Presentation only: tab ink, stagger, cover tilt. The old
   "last ending" banner that lived here was removed 2026-12-27:
   the Diary hero in app.js carries that information now, and the
   banner only repeated it below the poster. */
(() => {
  const tabs = document.querySelector('.tabs');
  const ink = () => {
    const a = tabs?.querySelector('.is-active');
    if (!a) return;
    tabs.style.setProperty('--ink-w', a.offsetWidth + 'px');
    tabs.style.setProperty('--ink-x', a.offsetLeft + 'px');
  };
  if (tabs) {
    new MutationObserver(ink).observe(tabs, { subtree: true, childList: true, characterData: true, attributeFilter: ['class'] });
    addEventListener('resize', ink);
    document.fonts?.ready?.then(ink).catch(() => {});
  }

  document.querySelectorAll('.cover-grid').forEach((grid) => {
    const index = () => [...grid.children].forEach((c, i) => c.style.setProperty('--i', Math.min(i, 14)));
    new MutationObserver(index).observe(grid, { childList: true });
    index();
  });

  addEventListener('pointermove', (e) => {
    const card = e.target.closest?.('.card');
    const still = window.SPMotion
      ? window.SPMotion.reduced()
      : matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!card || still) return;
    const r = card.getBoundingClientRect();
    card.style.setProperty('--ry', ((e.clientX - r.left) / r.width - .5) * 10 + 'deg');
    card.style.setProperty('--rx', (.5 - (e.clientY - r.top) / r.height) * 8 + 'deg');
  });
  addEventListener('pointerout', (e) => {
    const card = e.target.closest?.('.card');
    if (!card || card.contains(e.relatedTarget)) return;
    card.style.removeProperty('--rx');
    card.style.removeProperty('--ry');
  });

})();
