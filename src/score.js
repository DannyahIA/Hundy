'use strict';

/* Score scale (Poster & Blueprint): 21 square segments, 0–10 in
   half points, plus 11 as a separate outlined state beyond the
   scale. The segmented bar is also a drag surface: press and drag
   continuously, snapping to half points; a plain click picks the
   same value. 11 is a separate gesture (click/keyboard only) so a
   drag to the end of the bar can never overshoot into it. Typing
   stays possible in the number beside it (0.1 precision); arrow
   keys on the scale step 0.5 (Shift: 0.1). Shared by the main
   window and the overlay. */
(function () {
  /* Pointer x -> snapped score. The drag track runs from the first
     segment's left edge to the last segment's right edge; each
     segment owns its half-point cell, so the value under the
     pointer is the segment it is over. Pure, so it is testable. */
  function valueFromPointer(clientX, trackLeft, trackWidth) {
    if (!Number.isFinite(clientX) || !(trackWidth > 0)) return 0;
    const ratio = Math.max(0, Math.min(1, (clientX - trackLeft) / trackWidth));
    const cell = Math.min(20, Math.floor(ratio * 21));
    return cell / 2;
  }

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
      seg.setAttribute('aria-hidden', 'true');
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

    /* Drag surface. Segments take no pointer events of their own
       (CSS), so the container sees the whole gesture; the 11 button
       keeps its own click and is excluded from the drag track. */
    let dragging = false;
    let lastValue = null;
    const pickAt = (event) => {
      const segs = el.querySelectorAll('.score-seg');
      if (!segs.length) return;
      const first = segs[0].getBoundingClientRect();
      const last = segs[segs.length - 1].getBoundingClientRect();
      const value = valueFromPointer(event.clientX, first.left, last.right - first.left);
      if (value !== lastValue) {
        lastValue = value;
        onPick(value);
      }
    };
    el.addEventListener('pointerdown', (event) => {
      if (event.button !== undefined && event.button !== 0) return;
      if (event.target.closest && event.target.closest('.score-eleven')) return;
      dragging = true;
      lastValue = null;
      try { el.setPointerCapture(event.pointerId); } catch { /* mouse still works */ }
      pickAt(event);
      event.preventDefault();
    });
    el.addEventListener('pointermove', (event) => {
      if (dragging) pickAt(event);
    });
    const endDrag = () => { dragging = false; lastValue = null; };
    el.addEventListener('pointerup', endDrag);
    el.addEventListener('pointercancel', endDrag);
  }

  function paintScoreScale(el, value) {
    if (!el) return;
    const v = Number(value);
    el.setAttribute('aria-valuenow', Number.isFinite(v) ? String(v) : '0');
    el.setAttribute('aria-valuetext', Number.isFinite(v)
      ? (v >= 11 ? '11, beyond the scale' : v.toFixed(1) + ' of 10')
      : 'no score yet');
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

  window.SPScore = { buildScoreScale, paintScoreScale, scoreScaleKeys, valueFromPointer };
})();
