'use strict';

/* Hundy player (Poster & Blueprint).
   One component for the detail panel and the community feed.
   The whole container goes fullscreen — never the bare <video>
   (that was the old bug: native controls, no bar, no score).
   Keyboard shortcuts live on the focused player (click it or tab
   to it) and in fullscreen; they stopPropagation so global app
   shortcuts (keyboard.js / palette) never see them. */
(function () {
  const fmt = (s) => {
    if (!Number.isFinite(s) || s < 0) s = 0;
    const m = Math.floor(s / 60);
    return m + ':' + String(Math.floor(s % 60)).padStart(2, '0');
  };
  const SPEEDS = [1, 1.25, 1.5, 2, 0.5];

  function button(label, aria) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'player-btn';
    b.textContent = label;
    b.setAttribute('aria-label', aria || label);
    return b;
  }

  function enhance(video, opts) {
    if (!video || video.dataset.spPlayer) return null;
    video.dataset.spPlayer = '1';
    video.controls = false;
    video.removeAttribute('controls');

    const box = document.createElement('div');
    box.className = 'player';
    box.tabIndex = 0;
    box.setAttribute('role', 'group');
    box.setAttribute('aria-label', 'Video player. Space or K plays and pauses, arrows seek.');

    const screen = document.createElement('div');
    screen.className = 'player-screen';
    const bigPlay = document.createElement('span');
    bigPlay.className = 'player-bigplay';
    bigPlay.setAttribute('aria-hidden', 'true');
    video.replaceWith(box);
    screen.append(video, bigPlay);
    box.appendChild(screen);

    /* Reactive score sits inside the player so fullscreen keeps
       it, above the bar, difference-blended against the frame. */
    if (opts && opts.scoreEl) {
      opts.scoreEl.classList.add('player-score');
      box.appendChild(opts.scoreEl);
    }

    const bar = document.createElement('div');
    bar.className = 'player-bar';
    const seek = document.createElement('div');
    seek.className = 'player-seek';
    seek.tabIndex = 0;
    seek.setAttribute('role', 'slider');
    seek.setAttribute('aria-label', 'Seek');
    seek.setAttribute('aria-valuemin', '0');
    seek.setAttribute('aria-valuemax', '100');
    seek.innerHTML =
      '<span class="player-buffered"></span>' +
      '<span class="player-played"></span>' +
      '<span class="player-thumb"></span>' +
      '<span class="player-seek-tip" hidden></span>';
    const row = document.createElement('div');
    row.className = 'player-row';
    const play = button('PLAY', 'Play or pause (Space)');
    const clock = document.createElement('time');
    clock.className = 'player-clock';
    clock.textContent = '0:00 / 0:00';
    const mute = button('MUTE', 'Mute or unmute (M)');
    const volume = document.createElement('input');
    volume.type = 'range';
    volume.className = 'player-volume';
    volume.min = '0'; volume.max = '1'; volume.step = '0.05'; volume.value = '1';
    volume.setAttribute('aria-label', 'Volume');
    const speed = button('1×', 'Playback speed');
    const loop = button('LOOP', 'Loop playback');
    loop.setAttribute('aria-pressed', 'false');
    const pip = button('PIP', 'Picture in picture');
    const full = button('FULL', 'Fullscreen (F)');
    if (!document.pictureInPictureEnabled || !video.requestPictureInPicture) {
      pip.hidden = true;
    }
    row.append(play, clock, mute, volume, speed, loop, pip, full);
    bar.append(seek, row);
    box.appendChild(bar);

    const bufferedEl = seek.querySelector('.player-buffered');
    const playedEl = seek.querySelector('.player-played');
    const thumbEl = seek.querySelector('.player-thumb');
    const tipEl = seek.querySelector('.player-seek-tip');

    const toggle = () => (video.paused ? video.play() : video.pause());
    function paint() {
      const d = video.duration || 0;
      const part = d ? video.currentTime / d : 0;
      playedEl.style.width = part * 100 + '%';
      thumbEl.style.left = part * 100 + '%';
      let buffered = 0;
      try {
        if (video.buffered.length) buffered = video.buffered.end(video.buffered.length - 1) / (d || 1);
      } catch (_) { /* buffered can throw before metadata */ }
      bufferedEl.style.width = Math.min(1, buffered) * 100 + '%';
      clock.textContent = fmt(video.currentTime) + ' / ' + fmt(d);
      seek.setAttribute('aria-valuenow', String(Math.round(part * 100)));
      seek.setAttribute('aria-valuetext', fmt(video.currentTime) + ' of ' + fmt(d));
      play.textContent = video.paused ? 'PLAY' : 'PAUSE';
      mute.textContent = video.muted || video.volume === 0 ? 'UNMUTE' : 'MUTE';
    }

    /* Idle: controls + cursor fade while playing (always in
       fullscreen, after 2.5s elsewhere too — mouse brings back). */
    let idleTimer = null;
    function wake() {
      box.classList.remove('is-idle');
      clearTimeout(idleTimer);
      idleTimer = setTimeout(() => {
        if (!video.paused) box.classList.add('is-idle');
      }, 2500);
    }
    box.addEventListener('pointermove', wake);
    box.addEventListener('pointerdown', wake);

    screen.addEventListener('click', () => { toggle(); box.focus({ preventScroll: true }); });
    screen.addEventListener('dblclick', (e) => { e.preventDefault(); toggleFullscreen(); });
    play.addEventListener('click', toggle);
    mute.addEventListener('click', () => { video.muted = !video.muted; paint(); });
    volume.addEventListener('input', () => {
      video.volume = Number(volume.value);
      video.muted = video.volume === 0;
      paint();
    });
    speed.addEventListener('click', () => {
      const next = SPEEDS[(SPEEDS.indexOf(video.playbackRate) + 1) % SPEEDS.length];
      video.playbackRate = next;
      speed.textContent = next + '×';
    });
    loop.addEventListener('click', () => {
      video.loop = !video.loop;
      loop.setAttribute('aria-pressed', String(video.loop));
      loop.classList.toggle('is-on', video.loop);
    });
    pip.addEventListener('click', async () => {
      try {
        if (document.pictureInPictureElement) await document.exitPictureInPicture();
        else await video.requestPictureInPicture();
      } catch (_) { pip.hidden = true; }
    });
    function toggleFullscreen() {
      if (document.fullscreenElement) document.exitFullscreen();
      else if (box.requestFullscreen) box.requestFullscreen().catch(() => {});
    }
    full.addEventListener('click', toggleFullscreen);
    document.addEventListener('fullscreenchange', () => {
      box.classList.toggle('is-fullscreen', document.fullscreenElement === box);
      wake();
    });

    /* Seek: click + drag, hover shows the target time. */
    let scrubbing = false;
    const seekTime = (event) => {
      const rect = seek.getBoundingClientRect();
      const part = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
      return part * (video.duration || 0);
    };
    seek.addEventListener('pointerdown', (event) => {
      scrubbing = true;
      seek.setPointerCapture(event.pointerId);
      if (video.duration) video.currentTime = seekTime(event);
      paint();
    });
    seek.addEventListener('pointermove', (event) => {
      const t = seekTime(event);
      tipEl.hidden = false;
      tipEl.textContent = fmt(t);
      const rect = seek.getBoundingClientRect();
      tipEl.style.left = Math.max(0, Math.min(rect.width, event.clientX - rect.left)) + 'px';
      if (scrubbing && video.duration) { video.currentTime = t; paint(); }
    });
    seek.addEventListener('pointerup', () => { scrubbing = false; });
    seek.addEventListener('pointerleave', () => { tipEl.hidden = true; });

    box.addEventListener('keydown', (event) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const key = event.key.toLowerCase();
      let handled = true;
      if (key === ' ' || key === 'k') toggle();
      else if (key === 'arrowright') video.currentTime += 5;
      else if (key === 'arrowleft') video.currentTime -= 5;
      else if (key === 'l') video.currentTime += 10;
      else if (key === 'j') video.currentTime -= 10;
      else if (key === 'm') { video.muted = !video.muted; paint(); }
      else if (key === 'f') toggleFullscreen();
      else if (key === 'arrowup') { video.volume = Math.min(1, video.volume + 0.1); volume.value = video.volume; paint(); }
      else if (key === 'arrowdown') { video.volume = Math.max(0, video.volume - 0.1); volume.value = video.volume; paint(); }
      else handled = false;
      if (handled) { event.preventDefault(); event.stopPropagation(); wake(); }
    });

    video.addEventListener('play', () => {
      box.classList.add('is-playing'); paint(); wake();
      /* Once per clip, sound-on only: the muted hover preview in the
         community feed is not a viewing (its unmute click counts in
         community.js, sharing this flag). */
      if (!video.dataset.spPlayCounted && !video.muted &&
          (opts?.source === 'detail' || opts?.source === 'community')) {
        video.dataset.spPlayCounted = '1';
        window.SPAnalytics?.track('clip_played', { source: opts.source });
      }
    });
    video.addEventListener('pause', () => { box.classList.remove('is-playing', 'is-idle'); paint(); });
    video.addEventListener('timeupdate', paint);
    video.addEventListener('loadedmetadata', paint);
    video.addEventListener('progress', paint);
    video.addEventListener('volumechange', paint);
    paint();
    return box;
  }

  window.SPPlayer = { enhance };

  /* Detail panel: arrange video-first and enhance whatever clip
     lands in #detailClip, moving the reactive score inside. */
  const clip = document.getElementById('detailClip');
  if (clip) {
    const panel = clip.closest('.modal-detail');
    const ratingRow = panel && panel.querySelector('.detail-rating-row');
    /* Hero owns cover + rating now (Dan, 2026-12-29): the player
       gets a clone of the score, the hero keeps the original. */
    new MutationObserver(() => {
      const video = clip.querySelector(':scope > video');
      if (!video) return;
      let scoreEl = null;
      if (ratingRow) {
        scoreEl = ratingRow.cloneNode(true);
        scoreEl.removeAttribute('id');
        scoreEl.querySelectorAll('[id]').forEach((n) => n.removeAttribute('id'));
      }
      enhance(video, { scoreEl, source: 'detail' });
    }).observe(clip, { childList: true });
  }
})();
