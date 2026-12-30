/* Systems without game recording (Linux, Steam Deck for now): hide the
   recording controls, say it is coming, and tell the person once. */
(() => {
  'use strict';
  const invoke = window.__TAURI__?.core?.invoke;
  if (!invoke) return;
  const KEY = 'hundy.platformNotice';
  const el = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  };

  const tellOnce = () => {
    try { if (localStorage.getItem(KEY)) return; } catch { /* show it */ }
    /* Not over the opening animation or another dialog. */
    if (document.querySelector('.logo-opening, dialog[open]')) { setTimeout(tellOnce, 400); return; }
    const dialog = el('dialog', 'platform-notice');
    const ok = el('button', 'btn btn-primary', 'Got it');
    ok.type = 'button';
    ok.addEventListener('click', () => dialog.close());
    dialog.addEventListener('close', () => {
      try { localStorage.setItem(KEY, '1'); } catch { /* asks again */ }
      dialog.remove();
    });
    dialog.append(
      el('h2', '', 'Recording is not here yet'),
      el('p', '', 'On Linux and Steam Deck, Hundy keeps your diary, shelf and community. Recording your endings is coming in a future version.'),
      ok,
    );
    document.body.appendChild(dialog);
    dialog.showModal();
  };

  invoke('platform_info').then((info) => {
    if (!info || info.capture !== false) return;
    document.body.classList.add('no-capture');
    const card = el('div', 'capture-soon');
    card.append(el('strong', '', 'Capture Game'), el('span', '', 'Coming soon on this system'));
    document.querySelector('.capture-panel')?.after(card);
    /* The empty diary must not ask for a hotkey that is not there. */
    const empty = document.querySelector('#diaryEmpty p');
    if (empty) empty.textContent = 'Finish a game, log it, and give it a score. Your covers and reviews will collect here.';
    tellOnce();
  }).catch(() => {});
})();
