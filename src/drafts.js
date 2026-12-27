/* Unrated endings survive a dismissed or ignored overlay. Local only. */
(() => {
  const KEY = 'savepoint.drafts';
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
  async function render() {
    const used = new Set(((await api.core.invoke('list_entries')) || []).map((e) => e.clip_path));
    read().filter((d) => used.has(d.clip_path)).forEach((d) => {
      // Entry exists for this clip: the draft did its job. Re-check
      // presence so concurrent renders cannot count it twice.
      if (!read().some((x) => x.clip_path === d.clip_path)) return;
      remove(d.clip_path);
      window.SPAnalytics?.track('draft_completed');
    });
    box.replaceChildren(...read().map((d) => {
      const row = el('div', '', 'draft');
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
      row.append(el('span', (d.game?.name || 'Unknown game') + ' · ' + new Date(d.at).toLocaleDateString() + ' · not rated yet'), open, drop);
      return row;
    }));
  }
  addEventListener('storage', (e) => e.key === KEY && render());
  addEventListener('focus', render);
  api.event.listen('savepoint://diary-changed', render);
  render();
})();
