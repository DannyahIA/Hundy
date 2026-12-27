'use strict';

/* Score scale (Poster & Blueprint): 21 square segments, 0–10 in
   half points, plus 11 as a separate outlined state beyond the
   scale. No slider, no round thumb. Typing stays possible in the
   number input beside it (0.1 precision); arrow keys on the scale
   step 0.5 (Shift: 0.1). Shared by the main window and the overlay. */
(function () {
  function buildScoreScale(el, onPick) {
    if (!el || el.dataset.built) return;
    el.dataset.built = '1';
    for (let i = 0; i <= 20; i += 1) {
      const value = i / 2;
      const seg = document.createElement('button');
      seg.type = 'button';
      seg.className = 'score-seg' + (i % 2 === 0 ? ' is-whole' : '');
      seg.dataset.value = String(value);
      seg.tabIndex = -1;
      seg.setAttribute('aria-label', 'Score ' + value.toFixed(1));
      seg.addEventListener('click', () => onPick(value));
      el.appendChild(seg);
    }
    const eleven = document.createElement('button');
    eleven.type = 'button';
    eleven.className = 'score-eleven';
    eleven.dataset.value = '11';
    eleven.tabIndex = -1;
    eleven.textContent = '11';
    eleven.setAttribute('aria-label', 'Score 11, beyond the scale');
    eleven.addEventListener('click', () => onPick(11));
    el.appendChild(eleven);
  }

  function paintScoreScale(el, value) {
    if (!el) return;
    const v = Number(value);
    el.setAttribute('aria-valuenow', Number.isFinite(v) ? String(v) : '0');
    el.setAttribute('aria-valuetext', v >= 11 ? '11, beyond the scale' : v.toFixed(1) + ' of 10');
    el.classList.toggle('is-eleven', v >= 11);
    el.querySelectorAll('.score-seg').forEach((seg) => {
      seg.classList.toggle('is-filled', Number(seg.dataset.value) <= v && v > 0 || (v === 0 && seg.dataset.value === '0'));
      seg.classList.toggle('is-current', Math.abs(Number(seg.dataset.value) - v) < 0.001);
    });
    const eleven = el.querySelector('.score-eleven');
    if (eleven) eleven.classList.toggle('is-current', v >= 11);
  }

  /* Arrow/Home/End keys on the scale container. getValue reads the
     current score; onPick receives the next one. */
  function scoreScaleKeys(el, getValue, onPick) {
    if (!el) return;
    el.addEventListener('keydown', (event) => {
      const step = event.shiftKey ? 0.1 : 0.5;
      let next = null;
      const current = Number(getValue()) || 0;
      if (event.key === 'ArrowRight' || event.key === 'ArrowUp') next = current + step;
      else if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') next = current - step;
      else if (event.key === 'Home') next = 0;
      else if (event.key === 'End') next = 11;
      else if (event.key === 'PageUp') next = current + 1;
      else if (event.key === 'PageDown') next = current - 1;
      if (next === null) return;
      event.preventDefault();
      onPick(Math.max(0, Math.min(11, Math.round(next * 10) / 10)));
    });
  }

  window.SPScore = { buildScoreScale, paintScoreScale, scoreScaleKeys };
})();
