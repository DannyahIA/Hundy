/* Presentation only: tab ink, stagger, cover tilt, "last ending" hero. */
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

  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  addEventListener('pointermove', (e) => {
    const card = e.target.closest?.('.card');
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

  const api = window.__TAURI__;
  const grid = document.getElementById('diaryGrid');
  let hero, shown, heroBusy = false;
  async function renderHero() {
    /* Decoration only: never reject unhandled, never stack
       concurrent list_entries calls behind grid mutations. */
    if (heroBusy) return;
    heroBusy = true;
    try {
      await renderHeroInner();
    } catch (err) {
      console.warn('[savepoint] hero skipped', err);
    } finally {
      heroBusy = false;
    }
  }
  async function renderHeroInner() {
    const [last] = (await api.core.invoke('list_entries')) || [];
    const key = JSON.stringify(last || null);
    if (key === shown) return;
    shown = key;
    hero?.remove();
    hero = null;
    if (!last) return;
    hero = document.createElement('button');
    hero.type = 'button';
    hero.className = 'hero';
    hero.innerHTML = '<div><h3></h3><p></p></div><b></b>';
    hero.querySelector('h3').textContent = last.game_name;
    hero.querySelector('p').textContent = last.review || 'Your latest ending.';
    if (/^\d+$/.test(String(last.appid || ''))) {
      const art = new Image();
      art.alt = '';
      art.onerror = () => art.remove();
      art.src = 'https://cdn.cloudflare.steamstatic.com/steam/apps/' + last.appid + '/library_hero.jpg';
      hero.prepend(art);
    }
    const score = hero.querySelector('b');
    const target = Number(last.rating);
    const start = performance.now();
    const count = (now) => {
      const t = still ? 1 : Math.max(0, Math.min(1, (now - start) / 900));
      const now10 = target * (1 - (1 - t) ** 3);
      score.textContent = t === 1 && target >= 10 ? String(target) : now10.toFixed(1);
      if (t < 1) requestAnimationFrame(count);
    };
    count(start);
    // Opens the same detail view as the matching card in the grid.
    hero.onclick = () => [...grid.children].find((c) =>
      c.getAttribute('aria-label')?.startsWith('View ' + last.game_name + ','))?.click();
    /* Diary top order: this banner first, then the quiet
       subtitle/stats line, then the grid. One banner only. */
    const head = document.querySelector('#diaryView .section-head-quiet');
    if (head) head.before(hero); else grid.before(hero);
  }
  if (api?.core?.invoke && grid) {
    api.event?.listen('savepoint://diary-changed', renderHero);
    new MutationObserver(renderHero).observe(grid, { childList: true });
    renderHero();
  }
})();
