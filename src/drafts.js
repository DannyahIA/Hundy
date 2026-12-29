/* Unrated endings survive a dismissed or ignored overlay. Local only. */
(() => {
  const KEY = 'hundy.drafts';
  const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; } };
  const write = (list) => { try { localStorage.setItem(KEY, JSON.stringify(list.slice(0, 20))); } catch {} };
  const remove = (clip) => write(read().filter((d) => d.clip_path !== clip));
  window.SPDrafts = {
    add(draft) { if (draft.clip_path) write([draft, ...read().filter((d) => d.clip_path !== draft.clip_path)]); },
    update(clip, values) { write(read().map((d) => (d.clip_path === clip ? { ...d, ...values } : d))); },
    remove,
  };

  const grid = document.getElementById('diaryGrid'), api = window.__TAURI__;
  if (!grid || !api) return; // overlay window: storage only
  const box = document.createElement('div');
  box.className = 'drafts';
  grid.before(box);
  const el = (tag, text, cls) => Object.assign(document.createElement(tag), { textContent: text, className: cls || '', type: tag === 'button' ? 'button' : undefined });
  // Pending endings collapse into one counted indicator (Dan,
  // 2026-12-28): a single slab with the number, never 15 stacked
  // rows. The queue only opens on click; nothing is discarded
  // without him deciding row by row.
  let queueOpen = false;
  async function render() {
    const used = new Set(((await api.core.invoke('list_entries')) || []).map((e) => e.clip_path));
    read().filter((d) => used.has(d.clip_path)).forEach((d) => {
      // Entry exists for this clip: the draft did its job. Re-check
      // presence so concurrent renders cannot count it twice.
      if (!read().some((x) => x.clip_path === d.clip_path)) return;
      remove(d.clip_path);
      window.SPAnalytics?.track('draft_completed');
    });
    const pending = read();
    if (!pending.length) { queueOpen = false; box.replaceChildren(); return; }
    const known = pending.filter((d) => d.game?.name).length;
    const unknown = pending.length - known;
    const parts = [];
    if (known) parts.push(known + (known === 1 ? ' identified' : ' identified'));
    if (unknown) parts.push(unknown + ' unknown');
    const head = el('button', '', 'drafts-head');
    head.setAttribute('aria-expanded', String(queueOpen));
    head.setAttribute('aria-controls', 'draftsQueue');
    head.append(
      el('b', String(pending.length), 'drafts-count'),
      el('span', '', 'drafts-label'),
      el('span', queueOpen ? '▴' : '▾', 'drafts-chevron'),
    );
    head.children[1].append(
      el('strong', pending.length === 1 ? 'PENDING ENDING' : 'PENDING ENDINGS'),
      el('small', 'not rated yet · ' + parts.join(' · ') + ' — finish logging when you are ready'),
    );
    head.onclick = () => { queueOpen = !queueOpen; render(); };
    const queue = el('div', '', 'drafts-queue');
    queue.id = 'draftsQueue';
    queue.hidden = !queueOpen;
    queue.append(...pending.map((d) => {
      const row = el('div', '', 'draft' + (d.game?.name ? '' : ' is-unknown'));
      const open = el('button', 'Finish logging', 'btn btn-primary');
      const drop = el('button', 'Discard', 'btn btn-ghost');
      open.onclick = () => {
        window.SPAnalytics?.track('draft_resumed');
        api.core.invoke('open_log_from_toast',
          { game: d.game || null, clip_path: d.clip_path, rating: d.rating ?? null, review: d.review || null });
      };
      drop.onclick = () => { // the video file stays on disk
        remove(d.clip_path);
        window.SPAnalytics?.track('draft_discarded');
        render();
      };
      row.append(el('span', (d.game?.name || 'Unknown game') + ' · ' + new Date(d.at).toLocaleDateString(window.SPI18n ? window.SPI18n.locale() : undefined) + ' · not rated yet'), open, drop);
      return row;
    }));
    box.replaceChildren(head, queue);
  }
  addEventListener('storage', (e) => e.key === KEY && render());
  addEventListener('focus', render);
  api.event.listen('hundy://diary-changed', render);
  render();
})();
