/* Keyboard navigation. Everything here has a mouse equivalent. */
(() => {
  const $ = (id) => document.getElementById(id);
  const all = (s, root = document) => [...root.querySelectorAll(s)];
  /* Visible tabs only, read live: Friends leaves the sidebar
     while signed out (community.js), and the digits/arrows must
     follow the sidebar the user actually sees. */
  const tabs = () => all('.tab-button')
    .filter((t) => !t.hidden && t.getClientRects().length);
  const openLayer = () => all('.modal-overlay').find((o) => !o.hidden && o.id !== 'detailOverlay');
  const detail = $('detailOverlay');
  detail.querySelector('[aria-modal]')?.setAttribute('aria-modal', 'false');
  // Picking another game must not silently drop an edit in progress.
  addEventListener('click', (e) => {
    if (!detail.hidden && $('detailReadonly').hidden && e.target.closest('.cover-grid .card, .hero')) {
      e.stopPropagation();
      e.preventDefault();
      $('editRatingNumber').focus();
    }
  }, true);

  const help = document.createElement('dialog');
  help.className = 'keys';
  help.innerHTML = '<h3>Keyboard</h3><dl>' + [
    ['Ctrl/Cmd+K', 'Command palette'], ['N', 'Log a finished game'], ['/', 'Search'], ['1 to 7', 'Switch view'],
    ['Arrows', 'Move between covers'], ['Enter', 'Open'], ['Space or K', 'Play or pause clip'],
    ['J and L', 'Back or forward 5 s'], ['M, F', 'Mute, full screen'], ['Esc', 'Close'], ['?', 'This list'],
  ].map(([k, v]) => '<dt><kbd>' + k + '</kbd></dt><dd>' + v + '</dd>').join('') +
    '</dl><form method="dialog"><button class="btn btn-ghost">Close</button></form>';
  document.body.append(help);

  function moveInGrid(card, key) {
    const cards = all('.card', card.closest('.cover-grid'));
    const i = cards.indexOf(card);
    const columns = cards.filter((c) => c.offsetTop === cards[0].offsetTop).length;
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -columns, ArrowDown: columns }[key];
    cards[i + step]?.focus();
  }

  addEventListener('keydown', (e) => {
    if (help.open || e.ctrlKey || e.metaKey || e.altKey) return;
    const layer = openLayer();
    if (layer && e.key === 'Tab') { // keep focus inside the open panel
      const items = all('button, input, textarea, select, [tabindex="0"]', layer)
        .filter((el) => !el.disabled && el.getClientRects().length);
      const first = items[0], last = items[items.length - 1];
      const outside = !layer.contains(document.activeElement);
      if (e.shiftKey && (outside || document.activeElement === first)) { e.preventDefault(); last?.focus(); }
      else if (!e.shiftKey && (outside || document.activeElement === last)) { e.preventDefault(); first?.focus(); }
      return;
    }
    if (e.target.closest('input, textarea, select')) return;
    const key = e.key.toLowerCase();
    if (!layer && !detail.hidden && detail.contains(e.target)) {
      const layer = detail;
      const video = layer.querySelector('video');
      if (!video) return;
      const onButton = e.target.closest('button, .player-screen');
      if (key === 'k' || (key === ' ' && !onButton)) { e.preventDefault(); video.paused ? video.play() : video.pause(); }
      else if (key === 'j') video.currentTime -= 5;
      else if (key === 'l') video.currentTime += 5;
      else if (key === 'm') video.muted = !video.muted;
      else if (key === 'f') layer.querySelector('.player-screen')?.requestFullscreen();
      return;
    }
    if (e.key === '?') help.showModal();
    else if (key === 'n') { e.preventDefault(); $('logButton').click(); }
    else if (e.key === '/') {
      e.preventDefault();
      const here = () => all('main input[type="search"], main input[type="text"]')
        .find((el) => el.getClientRects().length);
      if (!here()) tabs()[2]?.click();
      here()?.focus();
    } else if (tabs()[Number(e.key) - 1]) {
      const tab = tabs()[Number(e.key) - 1];
      tab.click();
      tab.focus();
    } else if (e.key.startsWith('Arrow')) {
      const card = e.target.closest('.cover-grid .card');
      const tab = e.target.closest('.tab-button');
      const first = all('.cover-grid .card').find((c) => c.getClientRects().length);
      if (card) { e.preventDefault(); moveInGrid(card, e.key); }
      else if (tab && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
        e.preventDefault();
        const visible = tabs();
        visible[(visible.indexOf(tab) + (e.key === 'ArrowDown' ? 1 : -1) + visible.length) % visible.length]?.focus();
      } else if (first) { e.preventDefault(); first.focus(); }
    }
  });
})();
