/* Command palette (Ctrl/Cmd+K), Linear-style: keyboard first, dense,
   every command also exists as a visible button/tab. */
(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const clickTab = (label) => () => {
    const t = [...document.querySelectorAll('.tab-button')]
      .find((b) => b.textContent.trim().toLowerCase().startsWith(label));
    t?.click(); t?.focus();
  };
  const COMMANDS = [
    { id: 'log_game', label: 'Log a finished game', hint: 'N', run: () => $('logButton')?.click() },
    { id: 'go_diary', label: 'Go to Diary', view: 'diary', run: clickTab('diary') },
    { id: 'go_library', label: 'Go to Library', view: 'library', run: clickTab('library') },
    { id: 'go_discover', label: 'Go to Discover', view: 'discover', run: clickTab('discover') },
    { id: 'go_wishlist', label: 'Go to Shelf', view: 'wishlist', run: clickTab('shelf') },
    { id: 'go_community', label: 'Go to Community feed', view: 'community', run: clickTab('community') },
    { id: 'go_friends', label: 'Go to Friends', view: 'friends', run: clickTab('friends') },
    { id: 'go_settings', label: 'Go to Settings', view: 'settings', run: clickTab('settings') },
    /* Profile has no sidebar item (Dan, 2026-12-28): the palette
       goes through the same door as the mouse -- the user card
       at the foot of the sidebar (signed out it lands in
       Settings, where sign-in lives). No number hint: the
       digits follow the sidebar order. */
    { id: 'go_profile', label: 'Go to Profile', hint: '', run: () => $('sidebarUser')?.click() },
    { id: 'search_discover', label: 'Search games in Discover', hint: '/', run: () => { clickTab('discover')(); $('discoverSearch')?.focus(); } },
    { id: 'search_library', label: 'Search installed games', hint: '', run: () => { clickTab('library')(); $('librarySearch')?.focus(); } },
    { id: 'toggle_capture', label: 'Start or stop recording', hint: '', run: () => $('captureToggle')?.click() },
    { id: 'shortcuts', label: 'Keyboard shortcuts', hint: '?', run: () => document.querySelector('dialog.keys')?.showModal() },
  ];

  const dlg = document.createElement('dialog');
  dlg.className = 'palette';
  dlg.setAttribute('aria-label', 'Command palette');
  dlg.innerHTML = '<input type="text" placeholder="Type a command…" aria-label="Type a command" autocomplete="off">' +
    '<ul role="listbox" aria-label="Commands"></ul>' +
    '<p class="palette-foot"><kbd>↑↓</kbd> move · <kbd>Enter</kbd> run · <kbd>Esc</kbd> close</p>';
  document.body.append(dlg);
  const input = dlg.querySelector('input'), list = dlg.querySelector('ul');
  let shown = COMMANDS, active = 0, lastFocus = null;

  function render() {
    const q = input.value.trim().toLowerCase();
    /* Friends is not a door while signed out (its sidebar item
       is gone), and digit hints follow the visible sidebar. */
    const visibleTabs = [...document.querySelectorAll('.tab-button')]
      .filter((t) => !t.hidden && t.getClientRects().length);
    const hintFor = (c) => {
      if (!c.view) return c.hint;
      const at = visibleTabs.findIndex((t) => t.dataset.view === c.view);
      return at >= 0 ? String(at + 1) : '';
    };
    shown = COMMANDS
      .filter((c) => c.label.toLowerCase().includes(q))
      .filter((c) => !c.view || hintFor(c))
      .map((c) => ({ ...c, hint: hintFor(c) }));
    active = Math.min(active, Math.max(shown.length - 1, 0));
    list.replaceChildren(...shown.map((c, i) => {
      const li = document.createElement('li');
      li.setAttribute('role', 'option');
      li.setAttribute('aria-selected', String(i === active));
      li.className = i === active ? 'is-active' : '';
      const label = document.createElement('span'); label.textContent = c.label;
      li.append(label);
      if (c.hint) { const k = document.createElement('kbd'); k.textContent = c.hint; li.append(k); }
      li.addEventListener('mouseenter', () => { active = i; render(); });
      li.addEventListener('click', () => run(c));
      return li;
    }));
    if (!shown.length) {
      const li = document.createElement('li');
      li.className = 'palette-empty'; li.textContent = 'No command matches. Try “log”, “discover” or “settings”.';
      list.append(li);
    }
  }
  function run(c) {
    dlg.close();
    window.SPAnalytics?.track('command_palette_used', { command: c.id });
    c.run();
  }
  function open() {
    lastFocus = document.activeElement;
    input.value = ''; active = 0; render();
    dlg.showModal(); input.focus();
  }
  dlg.addEventListener('close', () => lastFocus?.focus?.());
  input.addEventListener('input', () => { active = 0; render(); });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      active = (active + (e.key === 'ArrowDown' ? 1 : -1) + shown.length) % Math.max(shown.length, 1);
      render();
    } else if (e.key === 'Enter' && shown[active]) { e.preventDefault(); run(shown[active]); }
  });
  addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      dlg.open ? dlg.close() : open();
    }
  });
})();
