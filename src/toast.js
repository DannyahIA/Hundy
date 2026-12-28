(() => {
  'use strict';

  const $ = (id) => document.getElementById(id);

  const els = {
    card: $('toastCard'),
    cover: $('toastCover'),
    monogram: $('toastMonogram'),
    game: $('toastGame'),
    status: $('toastStatus'),
    spinner: $('toastSpinner'),
    statusText: $('toastStatusText'),
    gameSelect: $('toastGameSelect'),
    changeHint: $('toastChangeHint'),
    search: $('toastSearch'),
    searchInput: $('toastSearchInput'),
    searchResults: $('toastSearchResults'),
    searchNote: $('toastSearchNote'),
    form: $('toastForm'),
    rating: $('toastRating'),
    review: $('toastReview'),
    save: $('toastSave'),
    openLog: $('toastOpenLog'),
    trim: $('toastTrim'),
    trimSummary: $('toastTrimSummary'),
    trimPanel: $('toastTrimPanel'),
    trimVideo: $('toastTrimVideo'),
    trimStart: $('toastTrimStart'),
    trimEnd: $('toastTrimEnd'),
    trimStartLabel: $('toastTrimStartLabel'),
    trimEndLabel: $('toastTrimEndLabel'),
    trimRange: $('toastTrimRange'),
    trimPreview: $('toastTrimPreview'),
    trimReset: $('toastTrimReset'),
    trimDone: $('toastTrimDone'),
    close: $('toastClose'),
    error: $('toastError'),
    preview: $('toastPreview'),
    trackGame: $('trackGame'),
    trackDiscord: $('trackDiscord'),
    trackMic: $('trackMic'),
    watermark: $('toastWatermark'),
    burnBand: $('toastBurnPreview'),
    burnCover: $('burnCover'),
    burnTitle: $('burnTitle'),
    burnReview: $('burnReview'),
    burnCursor: $('burnCursor'),
    burnAuthor: $('burnAuthor'),
    burnScore: $('burnScore'),
    screenshot: $('toastScreenshot'),
    screenshotPreview: $('toastScreenshotPreview'),
    screenshotNote: $('toastScreenshotNote'),
    scoreScale: $('toastScoreScale'),
    playerPlay: $('playerPlay'),
    playerMute: $('playerMute'),
    playerTime: $('playerTime'),
    playerScrub: $('playerScrub'),
    playerTrimRegion: $('playerTrimRegion'),
    playerBannerWindow: $('playerBannerWindow'),
    playerPlayhead: $('playerPlayhead'),
    chipGame: $('chipGame'),
    chipDiscord: $('chipDiscord'),
    chipMic: $('chipMic'),
    notify: $('toastNotify'),
    notifyIcon: $('toastNotifyIcon'),
    notifyTitle: $('toastNotifyTitle'),
    notifyBody: $('toastNotifyBody'),
    notifyClose: $('toastNotifyClose'),
  };

  const AUTO_HIDE_MS = 12000;
  const SEARCH_DEBOUNCE_MS = 300;
  const SEARCH_RESULTS_SHOWN = 5;

  const state = {
    game: null,        // detected {title, process_name, matched_name, matched_appid, cover_url} | null
    selected: null,    // picked from inline search {name, appid, cover_url} | null
    clipPath: null,
    screenshotPath: null,
    clipDuration: null, // seconds, from clip-saved payload; may be null
    clipError: null,
    trim: { open: false, start: 0, end: 0 }, // pending cut, applied on save
    previewing: false,
    expanded: false,   // window currently at trim size (560x660)
    savedLocked: false, // entry saved but card kept open to show a warning
    settings: {
      watermark_enabled: false,
      watermark_duration_secs: 5,
      audio_tracks: { game: true, discord: true, mic: true },
      card_author: 'Player',
      accent_color: 'ultraviolet',
    },
    phase: 'saving',   // 'saving' | 'saved'
    overlayCounted: false, // overlay_opened emitted for the current card
    overlayResolved: false, // saved / handed to full log: not a dismissal
    interacted: false, // typed / searched / picked: never auto-hide
    busy: false,
    searching: false,
    searchSeq: 0,
    searchTimer: null,
    hideTimer: null,
    hideDeadline: 0,
    hideRemaining: AUTO_HIDE_MS,
  };

  const tauri = () => window.__TAURI__ || null;

  /* Same rule as the main window: a hung command must surface as
     an error, never as an overlay stuck on "saving" forever. */
  const SLOW_COMMANDS = new Set([
    'save_clip', 'trim_clip', 'apply_watermark', 'save_entry_background',
    'attach_clip_file', 'attach_screenshot_file', 'capture_screenshot',
    'start_capture', 'stop_capture',
  ]);
  const MEDIUM_COMMANDS = new Set([
    'search_store_games', 'list_installed_games',
  ]);

  async function invoke(command, args) {
    const core = tauri() && tauri().core;
    if (!core || typeof core.invoke !== 'function') {
      throw new Error('Savepoint desktop app unavailable.');
    }
    const ms = SLOW_COMMANDS.has(command) ? 120000
      : MEDIUM_COMMANDS.has(command) ? 30000 : 15000;
    let timer;
    try {
      return await Promise.race([
        core.invoke(command, args),
        new Promise((_, reject) => {
          timer = window.setTimeout(() => reject(new Error(
            'Savepoint took too long to answer (' + command + '). Try again.'
          )), ms);
        }),
      ]);
    } finally {
      window.clearTimeout(timer);
    }
  }

  function errorMessage(err) {
    if (!err) return 'Something went wrong.';
    if (typeof err === 'string') return err;
    if (err instanceof Error && err.message) return err.message;
    if (typeof err.message === 'string' && err.message) return err.message;
    return 'Something went wrong.';
  }

  function fileSrc(path) {
    const core = tauri() && tauri().core;
    if (core && typeof core.convertFileSrc === 'function') {
      try {
        return core.convertFileSrc(path);
      } catch (err) {
        return '';
      }
    }
    return '';
  }

  /* Cover art only from the CDNs the CSP allows (docs/SECURITY.md):
     a cover_url is data, never a free choice of <img> origin. */
  function okCover(url) {
    try {
      const u = new URL(String(url || '').trim());
      return u.protocol === 'https:' && ['cdn.cloudflare.steamstatic.com',
        'shared.akamai.steamstatic.com', 'images.igdb.com']
        .includes(u.hostname) ? u.href : '';
    } catch { return ''; }
  }

  function formatTime(secs) {
    const total = Math.max(0, Math.round(Number(secs) || 0));
    const mm = String(Math.floor(total / 60)).padStart(2, '0');
    const ss = String(total % 60).padStart(2, '0');
    return mm + ':' + ss;
  }

  /* Settings mirror: watermark flag/duration and the default audio
     track selection. Loaded at boot and on every clip-saved, kept
     fresh by settings-changed. If it cannot be read, watermark
     stays off — never burn a card the user did not ask for. The
     modal checkboxes start from these defaults and can override
     per clip. */
  function applySettings(data) {
    const raw = data && typeof data === 'object'
      ? (data.settings && typeof data.settings === 'object' ? data.settings : data)
      : {};
    const tracks = raw.audio_tracks && typeof raw.audio_tracks === 'object'
      ? raw.audio_tracks : {};
    const duration = Number(raw.watermark_duration_secs);
    state.settings = {
      watermark_enabled: Boolean(raw.watermark_enabled),
      watermark_duration_secs:
        Number.isFinite(duration) && duration > 0 ? duration : 5,
      audio_tracks: {
        game: tracks.game !== false,
        discord: tracks.discord !== false,
        mic: tracks.mic !== false,
      },
      card_author: typeof raw.card_author === 'string' && raw.card_author.trim()
        ? raw.card_author.trim()
        : 'Player',
      accent_color: window.SPAccent.ids.includes(raw.accent_color)
        ? raw.accent_color
        : window.SPAccent.defaultId,
    };
    window.SPAccent.apply(state.settings.accent_color);
    els.watermark.checked = state.settings.watermark_enabled;
    els.trackGame.checked = state.settings.audio_tracks.game;
    els.trackDiscord.checked = state.settings.audio_tracks.discord;
    els.trackMic.checked = state.settings.audio_tracks.mic;
    renderBurnPreview();
  }

  function selectedTracks() {
    return {
      game: els.trackGame.checked,
      discord: els.trackDiscord.checked,
      mic: els.trackMic.checked,
    };
  }

  /* Burn preview + preview player: HTML mirror of the acrylic arc
     card burned into the clip — same polygon, layout, typewriter
     timing and flat 2D cover; font rendering and blur are the
     browser's approximation. The player is plain HTML5 video with
     this overlay synced on timeupdate: no re-encode to preview,
     the real burn renders in the background on save. */

  /* Mirrors wrap_card_review in the core: 3 lines of 44, then "…". */
  function wrapReviewLines(text) {
    let rest = String(text || '').split(/\s+/).filter(Boolean).join(' ');
    const lines = [];
    while (rest && lines.length < 3) {
      let cut = rest.length;
      if (cut > 44) {
        cut = rest.lastIndexOf(' ', 44);
        if (cut <= 0) cut = 44;
      }
      lines.push(rest.slice(0, cut));
      rest = rest.slice(cut).trimStart();
    }
    if (rest) lines[2] = lines[2].slice(0, 43).trimEnd() + '…';
    return lines;
  }

  /* Same plan as the core: typing starts at 0.55s, lines sequential,
     pace fits the card duration with a beat to spare. */
  function typewriterVisible(lines, cardDuration, t) {
    const total = lines.reduce((sum, line) => sum + line.length, 0);
    if (!total) return { text: '', typing: false };
    const cps = Math.max(16, total / Math.max(0.6, cardDuration - 1.35));
    let start = 0.55;
    const shown = [];
    let typing = false;
    for (const line of lines) {
      const duration = line.length / cps;
      const visible = t <= start
        ? 0
        : Math.min(line.length, Math.floor((t - start) * cps));
      if (t > start && t < start + duration) typing = true;
      shown.push(line.slice(0, visible));
      start += duration;
    }
    return { text: shown.join('\n'), typing };
  }

  function renderBurnPreview() {
    const game = effectiveGame();
    els.burnTitle.textContent = game.name || 'Unknown game';
    const rating = parseRating();
    els.burnScore.textContent = rating === null ? '–' : rating.toFixed(1);
    els.burnAuthor.textContent = '— ' + state.settings.card_author;
    const url = okCover(game.cover_url);
    if (url && els.burnCover.dataset.url !== url) {
      els.burnCover.dataset.url = url;
      els.burnCover.onload = () => { els.burnCover.hidden = false; };
      els.burnCover.onerror = () => { els.burnCover.hidden = true; };
      els.burnCover.src = url;
    } else if (!url) {
      els.burnCover.hidden = true;
      els.burnCover.dataset.url = '';
      els.burnCover.removeAttribute('src');
    }
    updateBurnBand();
    updatePlayerUI();
  }

  function updateBurnBand() {
    if (!els.watermark.checked || !state.clipPath) {
      els.burnBand.hidden = true;
      return;
    }
    els.burnBand.hidden = false;
    // Burn time runs from the (trimmed) clip start.
    const t = els.trimVideo.currentTime - state.trim.start;
    const duration = state.settings.watermark_duration_secs;
    const visible = t >= 0 && t < duration;
    els.burnBand.classList.toggle('is-in', visible && t < duration - 0.45);
    els.burnBand.classList.toggle('is-out', !visible || t >= duration - 0.45);
    const lines = wrapReviewLines(els.review.value.trim());
    const typed = typewriterVisible(lines, duration, Math.max(0, t));
    els.burnReview.textContent = typed.text;
    els.burnCursor.hidden = !(visible && typed.typing);
  }

  /* Player chrome: play/pause, scrub timeline showing the trim
     region, the banner window and the playhead, audio-layer chips
     synced with the track checkboxes. */
  function updatePlayerUI() {
    const duration = state.clipDuration || els.trimVideo.duration || 0;
    const current = els.trimVideo.currentTime || 0;
    els.playerTime.textContent =
      formatTime(current) + ' / ' + formatTime(duration);
    els.playerPlay.textContent = els.trimVideo.paused ? '▶' : '❚❚';
    els.playerMute.textContent = els.trimVideo.muted ? '🔇' : '🔊';
    if (duration > 0) {
      const pct = (value) => Math.min(100, Math.max(0, (value / duration) * 100)) + '%';
      els.playerTrimRegion.style.left = pct(state.trim.start);
      els.playerTrimRegion.style.width =
        pct(state.trim.end - state.trim.start);
      const bannerSecs = state.settings.watermark_duration_secs;
      els.playerBannerWindow.hidden = !els.watermark.checked;
      els.playerBannerWindow.style.left = pct(state.trim.start);
      els.playerBannerWindow.style.width = pct(bannerSecs);
      els.playerPlayhead.style.left = pct(current);
      els.playerScrub.max = String(duration);
      if (document.activeElement !== els.playerScrub) {
        els.playerScrub.value = String(current);
      }
    }
    els.chipGame.classList.toggle('is-on', els.trackGame.checked);
    els.chipDiscord.classList.toggle('is-on', els.trackDiscord.checked);
    els.chipMic.classList.toggle('is-on', els.trackMic.checked);
  }

  function togglePlayer() {
    markInteracted();
    if (els.trimVideo.paused) {
      if (els.trimVideo.currentTime >= state.trim.end - 0.05 ||
          els.trimVideo.currentTime < state.trim.start) {
        els.trimVideo.currentTime = state.trim.start;
      }
      state.previewing = true;
      const played = els.trimVideo.play();
      if (played && typeof played.catch === 'function') {
        played.catch(() => { state.previewing = false; updatePlayerUI(); });
      }
    } else {
      state.previewing = false;
      els.trimVideo.pause();
    }
    updatePlayerUI();
  }

  async function loadSettings() {
    try {
      applySettings(await invoke('get_settings'));
    } catch (err) {
      // Browser preview / backend not ready: keep the safe default.
    }
  }

  /* The game that will be logged: the inline-search pick wins over the
     detected game; a detected-but-unmatched window title still counts
     as a name (manual entry, no cover). */
  function effectiveGame() {
    if (state.selected) {
      return {
        name: state.selected.name,
        appid: state.selected.appid ?? null,
        cover_url: state.selected.cover_url ?? null,
      };
    }
    const game = state.game;
    if (!game) return { name: '', appid: null, cover_url: null };
    return {
      name: game.matched_name || game.title || '',
      appid: game.matched_appid ?? null,
      cover_url: game.cover_url ?? null,
    };
  }

  function gameName() {
    return effectiveGame().name || 'Unknown game';
  }

  /* ---------------- Rendering ---------------- */

  function renderCover() {
    const game = effectiveGame();
    const name = game.name || 'Unknown game';
    const initial = name.match(/[A-Za-z0-9]/);
    els.monogram.textContent = initial ? initial[0].toUpperCase() : '?';
    els.monogram.hidden = false;
    els.cover.hidden = true;
    els.cover.removeAttribute('src');

    const url = okCover(game.cover_url);
    if (!url) return;
    els.cover.onload = () => {
      els.cover.hidden = false;
      els.monogram.hidden = true;
    };
    els.cover.onerror = () => {
      els.cover.hidden = true;
      els.monogram.hidden = false;
    };
    els.cover.src = url;
  }

  function renderGame() {
    els.game.textContent = gameName();
    els.game.title = els.game.textContent;
    const searching = !els.search.hidden;
    els.gameSelect.setAttribute('aria-expanded', String(searching));
    els.gameSelect.setAttribute('aria-label', searching
      ? 'Keep ' + gameName() + ' and close the search'
      : effectiveGame().name
        ? 'Change game, currently ' + gameName()
        : 'Pick the game you finished');
    els.changeHint.hidden = state.phase !== 'saved';
    els.changeHint.textContent = searching
      ? 'Click to keep this game'
      : effectiveGame().name
        ? 'Not this game? Click to search'
        : 'Click to search for your game';
    renderCover();
    renderBurnPreview();
  }

  function setStatus(text, kind) {
    els.statusText.textContent = text;
    els.status.className = 'toast-status' + (kind ? ' is-' + kind : '');
    els.spinner.hidden = kind !== 'saving';
  }

  function showError(message) {
    els.error.textContent = message || '';
    els.error.title = message || '';
    els.error.hidden = !message;
  }

  function setSearchNote(message) {
    els.searchNote.textContent = message || '';
    els.searchNote.hidden = !message;
  }

  function resetCard() {
    state.interacted = false;
    state.busy = false;
    state.phase = 'saving';
    state.clipDuration = null;
    state.clipError = null;
    state.trim = { open: false, start: 0, end: 0 };
    state.previewing = false;
    state.savedLocked = false;
    els.trimPanel.hidden = true;
    els.card.classList.remove('is-trimming');
    els.card.classList.remove('is-notify');
    els.notify.hidden = true;
    els.trimVideo.pause();
    els.trimVideo.removeAttribute('src');
    els.trimVideo.dataset.path = '';
    els.trim.disabled = false;
    els.gameSelect.disabled = true;
    els.searchInput.disabled = false;
    if (state.expanded) {
      state.expanded = false;
      invoke('resize_toast', { expanded: false }).catch(() => {});
    }
    updateTrimUI();
    state.selected = null;
    state.searching = false;
    state.searchSeq += 1;
    window.clearTimeout(state.searchTimer);
    clearAutoHide();
    els.card.classList.remove('is-leaving');
    els.rating.value = '';
    els.rating.classList.remove('is-invalid');
    els.rating.disabled = false;
    els.review.value = '';
    els.review.disabled = false;
    els.save.disabled = false;
    els.save.textContent = 'Save to diary';
    els.openLog.disabled = false;
    els.search.hidden = true;
    els.card.classList.remove('is-searching');
    els.searchInput.value = '';
    els.searchResults.replaceChildren();
    setSearchNote('');
    showError('');
    // Restart the slide-in even if the window was reused.
    els.card.style.animation = 'none';
    void els.card.offsetWidth;
    els.card.style.animation = '';
  }

  /* Overlay funnel: opened once per card; dismissed only when it
     closes without saving or handing off to the full log. The
     notify card reuses phase 'saved' but is not the overlay. */
  function overlayOpened() {
    if (state.overlayCounted) return;
    state.overlayCounted = true;
    state.overlayResolved = false;
    window.SPAnalytics?.track('overlay_opened');
  }
  function overlayDismissed() {
    if (!state.overlayCounted || state.overlayResolved) return;
    state.overlayResolved = true;
    window.SPAnalytics?.track('overlay_dismissed', { had_clip: Boolean(state.clipPath) });
    /* The provisional draft added at clip-saved becomes the rescue
       draft only now, when the overlay goes away unsaved. */
    if (state.clipPath) window.SPAnalytics?.track('draft_created');
  }
  function supersedeOverlay() {
    if (state.phase === 'saving') return; // same overlay, clip still saving
    if (state.phase === 'saved' && !els.card.classList.contains('is-notify')) {
      overlayDismissed(); // a new hotkey replaced a still-open unsaved card
    }
    state.overlayCounted = false;
    state.overlayResolved = false;
  }

  function showSaving(game) {
    supersedeOverlay();
    resetCard();
    overlayOpened();
    state.phase = 'saving';
    state.game = game || null;
    state.clipPath = null;
    state.screenshotPath = null;
    if (els.screenshotPreview) { els.screenshotPreview.hidden = true; els.screenshotPreview.removeAttribute('src'); }
    if (els.screenshotNote) els.screenshotNote.textContent = '';
    if (els.screenshot) els.screenshot.textContent = 'Capture screenshot instead';
    renderGame();
    setStatus('Saving clip…', 'saving');
    els.form.hidden = true;
  }

  function showSaved(payload) {
    supersedeOverlay();
    resetCard();
    overlayOpened();
    state.phase = 'saved';
    state.game = (payload && payload.game) || state.game;
    state.clipPath = (payload && payload.clip_path) || null;
    window.SPDrafts?.add({ clip_path: state.clipPath, game: (payload && payload.game) || null, at: Date.now() });
    const duration = payload ? Number(payload.duration_secs) : NaN;
    state.clipDuration =
      Number.isFinite(duration) && duration > 0 ? duration : null;
    state.trim = { open: false, start: 0, end: state.clipDuration || 0 };
    const error = payload && payload.error ? String(payload.error) : null;
    state.clipError = error;
    loadSettings();

    els.form.hidden = false;
    els.gameSelect.disabled = false;
    renderGame();

    if (error) {
      setStatus('Clip failed', 'error');
      showError(error);
    } else if (state.clipPath) {
      setStatus(
        state.clipDuration
          ? 'Clip saved · ' + formatTime(state.clipDuration)
          : 'Clip saved',
        'saved'
      );
    } else {
      setStatus('No clip saved', 'error');
      showError('Capture Game may not be recording. You can still log the game.');
    }

    /* Nothing detected: the list still does not open by itself.
       The closed selection says what to do; one click on it opens
       the search. An ignored modal still auto-hides, and nothing
       here grabs keyboard focus from the game. */
    if (!effectiveGame().name && !error && state.clipPath) {
      showError('No game detected — click the game above to search for it.');
    }

    updateTrimUI();
    scheduleAutoHide(AUTO_HIDE_MS);
  }

  /* ---------------- Trim editor ----------------
     Optional cut of the saved clip before logging. Opening expands
     the window; the pending selection is only applied inside
     quickSave (trim_clip), so saving without ever opening this
     stays one touch. Auto-hide never fires while it is open. */

  function pendingTrim() {
    return Boolean(
      state.clipPath && state.clipDuration &&
      (state.trim.start > 0.01 || state.trim.end < state.clipDuration - 0.01)
    );
  }

  function updateTrimUI() {
    const duration = state.clipDuration || 0;
    const canTrim =
      state.phase === 'saved' && Boolean(state.clipPath) &&
      !state.clipError && duration > 5;
    els.trim.hidden = !canTrim || state.trim.open;
    els.preview.hidden = !canTrim || state.trim.open;
    els.trimSummary.textContent = pendingTrim()
      ? ' · ' + formatTime(state.trim.start) + '–' + formatTime(state.trim.end)
      : '';
    // Sliders step by 0.5s; the untouched end stays the exact duration.
    const sliderMax = Math.floor(duration * 2) / 2;
    [els.trimStart, els.trimEnd].forEach((slider) => {
      slider.min = '0';
      slider.max = String(sliderMax);
      slider.step = '0.5';
    });
    els.trimStart.value = String(Math.min(state.trim.start, sliderMax));
    els.trimEnd.value = String(Math.min(state.trim.end, sliderMax));
    els.trimStartLabel.textContent = formatTime(state.trim.start);
    els.trimEndLabel.textContent = formatTime(state.trim.end);
    els.trimRange.textContent = duration
      ? formatTime(state.trim.start) + ' – ' + formatTime(state.trim.end) +
        ' · ' + formatTime(state.trim.end - state.trim.start) +
        ' of ' + formatTime(duration)
      : '';
    updatePlayerUI();
    updateBurnBand();
  }

  async function openTrim() {
    if (state.busy || state.savedLocked || !state.clipPath || !state.clipDuration) return;
    markInteracted();
    closeSearch();
    state.trim.open = true;
    try {
      await invoke('resize_toast', { expanded: true });
      state.expanded = true;
    } catch (err) {
      state.trim.open = false;
      showError('Could not open the trim editor: ' + errorMessage(err));
      updateTrimUI();
      return;
    }
    els.trimPanel.hidden = false;
    els.card.classList.add('is-trimming');
    if (els.trimVideo.dataset.path !== state.clipPath) {
      els.trimVideo.dataset.path = state.clipPath;
      els.trimVideo.src = fileSrc(state.clipPath);
    }
    els.trimVideo.muted = true;
    updateTrimUI();
  }

  async function closeTrim() {
    if (!state.trim.open) return;
    state.trim.open = false;
    state.previewing = false;
    els.trimVideo.pause();
    els.trimPanel.hidden = true;
    els.card.classList.remove('is-trimming');
    els.card.classList.remove('is-notify');
    els.notify.hidden = true;
    updateTrimUI();
    try {
      await invoke('resize_toast', { expanded: false });
      state.expanded = false;
    } catch (err) {
      showError('Could not shrink the modal back: ' + errorMessage(err));
    }
  }

  function onTrimSlider(which) {
    markInteracted();
    state.previewing = false;
    els.trimVideo.pause();
    if (which === 'start') {
      let value = Number(els.trimStart.value);
      if (value > state.trim.end - 1) value = state.trim.end - 1;
      state.trim.start = Math.max(0, value);
      els.trimVideo.currentTime = state.trim.start;
    } else {
      let value = Number(els.trimEnd.value);
      if (value < state.trim.start + 1) value = state.trim.start + 1;
      state.trim.end = Math.min(state.clipDuration || value, value);
      els.trimVideo.currentTime = state.trim.end;
    }
    updateTrimUI();
  }

  function previewTrim() {
    markInteracted();
    state.previewing = true;
    els.trimVideo.currentTime = state.trim.start;
    const played = els.trimVideo.play();
    if (played && typeof played.catch === 'function') {
      played.catch(() => { state.previewing = false; });
    }
  }

  function resetTrim() {
    markInteracted();
    state.previewing = false;
    els.trimVideo.pause();
    state.trim.start = 0;
    state.trim.end = state.clipDuration || 0;
    els.trimVideo.currentTime = 0;
    updateTrimUI();
  }

  /* ---------------- Inline Steam search ----------------
     Reuses the Discover tab's search_store_games command. Picking a
     result swaps the game (name/appid/cover) and lands focus on the
     score, so the whole correction is: click, type score, Enter. */

  function openSearch(focusInput) {
    // One decision at a time: the search replaces the score form until
    // a game is picked (or Escape brings the form back).
    els.search.hidden = false;
    els.form.hidden = true;
    els.card.classList.add('is-searching');
    renderGame();
    const term = els.searchInput.value.trim();
    if (term.length >= 2 && !els.searchResults.childElementCount) {
      runSearch();
    }
    if (focusInput) {
      els.searchInput.focus();
      els.searchInput.select();
    }
  }

  function closeSearch() {
    els.search.hidden = true;
    els.card.classList.remove('is-searching');
    if (state.phase === 'saved') {
      els.form.hidden = false;
    }
    renderGame();
  }

  function queueSearch() {
    window.clearTimeout(state.searchTimer);
    state.searchTimer = window.setTimeout(runSearch, SEARCH_DEBOUNCE_MS);
  }

  async function runSearch() {
    const term = els.searchInput.value.trim();
    const seq = ++state.searchSeq;
    if (term.length < 2) {
      state.searching = false;
      els.searchResults.replaceChildren();
      setSearchNote(term ? 'Keep typing…' : '');
      return;
    }
    state.searching = true;
    setSearchNote('Searching Steam…');
    try {
      const data = await invoke('search_store_games', { term });
      if (seq !== state.searchSeq) return; // a newer search superseded this one
      renderSearchResults(Array.isArray(data) ? data : []);
    } catch (err) {
      if (seq !== state.searchSeq) return;
      els.searchResults.replaceChildren();
      setSearchNote('Search failed: ' + errorMessage(err));
    } finally {
      if (seq === state.searchSeq) state.searching = false;
    }
  }

  function renderSearchResults(results) {
    els.searchResults.replaceChildren();
    if (!results.length) {
      setSearchNote(
        effectiveGame().name
          ? 'No matches. You can still save with the name above.'
          : 'No matches. Try another title.'
      );
      return;
    }
    setSearchNote('');
    results.slice(0, SEARCH_RESULTS_SHOWN).forEach((result) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'toast-result';
      button.setAttribute('role', 'option');

      const cover = document.createElement('span');
      cover.className = 'toast-result-cover';
      const url = okCover(result.cover_url);
      if (url) {
        const img = document.createElement('img');
        img.alt = '';
        img.loading = 'lazy';
        img.onerror = () => img.remove();
        img.src = url;
        cover.appendChild(img);
      }

      const copy = document.createElement('span');
      copy.className = 'toast-result-copy';
      const name = document.createElement('span');
      name.className = 'toast-result-name';
      name.textContent = result.name || 'Unknown game';
      copy.appendChild(name);

      const badges = [];
      if (result.installed) badges.push('Installed');
      if (result.in_diary) badges.push('In diary');
      if (badges.length) {
        const meta = document.createElement('span');
        meta.className = 'toast-result-meta';
        meta.textContent = badges.join(' · ');
        copy.appendChild(meta);
      }

      button.append(cover, copy);
      button.addEventListener('click', () => pickGame(result));
      els.searchResults.appendChild(button);
    });
  }

  function pickGame(result) {
    markInteracted();
    state.selected = {
      name: result.name || '',
      appid: result.appid ?? null,
      cover_url: result.cover_url ?? null,
    };
    renderGame();
    closeSearch();
    showError('');
    els.rating.focus();
    els.rating.select();
  }

  /* ---------------- Auto-hide ----------------
     12s after clip-saved, unless the user interacted. Typing, searching
     or picking cancels it for good; merely focusing a field (or a
     search still in flight) only pauses the countdown. */

  function clearAutoHide() {
    if (state.hideTimer) window.clearTimeout(state.hideTimer);
    state.hideTimer = null;
  }

  function scheduleAutoHide(ms) {
    clearAutoHide();
    if (state.interacted || state.phase !== 'saved' || state.trim.open) return;
    state.hideRemaining = ms;
    state.hideDeadline = Date.now() + ms;
    state.hideTimer = window.setTimeout(() => {
      state.hideTimer = null;
      if (state.interacted || state.busy || state.trim.open) return;
      const active = document.activeElement;
      const typing = active === els.rating || active === els.review ||
        active === els.searchInput;
      if (typing || state.searching) {
        scheduleAutoHide(2000);
        return;
      }
      hideToast();
    }, ms);
  }

  function pauseAutoHide() {
    if (!state.hideTimer) return;
    state.hideRemaining = Math.max(2000, state.hideDeadline - Date.now());
    clearAutoHide();
  }

  function resumeAutoHide() {
    if (state.phase === 'saved' && !state.interacted && !state.hideTimer &&
        !state.trim.open) {
      scheduleAutoHide(state.hideRemaining || AUTO_HIDE_MS);
    }
  }

  function markInteracted() {
    state.interacted = true;
    clearAutoHide();
  }

  /* ---------------- Actions ---------------- */

  async function hideToast() {
    if (state.phase !== 'hidden' && !els.card.classList.contains('is-notify')) {
      overlayDismissed();
    }
    state.overlayCounted = false;
    state.overlayResolved = false;
    window.SPDrafts?.update(state.clipPath, { rating: parseRating(), review: els.review.value.trim() });
    state.phase = 'hidden';
    clearAutoHide();
    state.previewing = false;
    els.trimVideo.pause();
    els.card.classList.add('is-leaving');
    const wasExpanded = state.expanded;
    state.expanded = false;
    state.trim.open = false;
    window.setTimeout(async () => {
      try {
        await invoke('hide_toast');
        if (wasExpanded) await invoke('resize_toast', { expanded: false });
      } catch (err) {
        // Browser preview / bridge gone: the card is already faded out.
      }
    }, 170);
  }

  function parseRating() {
    const raw = els.rating.value.trim();
    if (!raw) return null;
    const value = Number(raw);
    if (!Number.isFinite(value) || value < 0 || (value > 10 && value !== 11)) return null;
    // One decimal place only (8, 8.0, 8.5 ok; 8.55 is not).
    if (Math.abs(value * 10 - Math.round(value * 10)) > 1e-9) return null;
    return Math.round(value * 10) / 10;
  }

  function setBusy(busy) {
    state.busy = busy;
    els.save.disabled = busy;
    els.openLog.disabled = busy;
    els.rating.disabled = busy;
    els.review.disabled = busy;
    els.trim.disabled = busy;
    els.gameSelect.disabled = busy || state.phase !== 'saved';
    els.searchInput.disabled = busy;
    els.trimStart.disabled = busy;
    els.trimEnd.disabled = busy;
    els.trimPreview.disabled = busy;
    els.trimReset.disabled = busy;
    els.trimDone.disabled = busy;
    els.preview.disabled = busy;
    els.trackGame.disabled = busy;
    els.trackDiscord.disabled = busy;
    els.trackMic.disabled = busy;
    els.watermark.disabled = busy;
    els.save.textContent = busy ? 'Saving…' : 'Save to diary';
  }

  async function quickSave(event) {
    event.preventDefault();
    if (state.busy || state.savedLocked) return;

    const game = effectiveGame();
    if (!game.name) {
      markInteracted();
      showError('Pick the game first — click the game above to search, then save.');
      els.gameSelect.focus();
      return;
    }

    const rating = parseRating();
    if (rating === null) {
      markInteracted();
      els.rating.classList.add('is-invalid');
      showError('Score must be 0–10 with one decimal, e.g. 8.5.');
      els.rating.focus();
      els.rating.select();
      return;
    }
    els.rating.classList.remove('is-invalid');
    showError('');

    markInteracted();
    state.previewing = false;
    els.trimVideo.pause();
    setBusy(true);
    try {
      // Queue the whole pipeline (trim → audio tracks → score-card
      // burn) in the background and close immediately. The diary
      // entry appears right away in the processing state and
      // flips to ready when the job finishes; a discrete
      // notification reports the outcome — no waiting on a
      // re-encode with the modal open.
      await invoke('save_entry_background', {
        job: {
          entry: {
            game_name: game.name,
            appid: game.appid,
            cover_url: game.cover_url,
            rating,
            review: els.review.value.trim(),
            clip_path: state.clipPath,
            screenshot_path: state.screenshotPath,
          },
          trim: pendingTrim()
            ? {
                start_secs: state.trim.start,
                end_secs: state.trim.end,
                duration_secs: state.clipDuration,
              }
            : null,
          watermark: Boolean(state.clipPath && els.watermark.checked),
          audio_tracks: selectedTracks(),
        },
      });
      window.SPDrafts?.remove(state.clipPath);
      window.SPAnalytics?.track('overlay_saved', { has_clip: Boolean(state.clipPath), has_screenshot: Boolean(state.screenshotPath), rating_bucket: rating >= 11 ? '11' : rating >= 9 ? '9-10' : rating >= 7 ? '7-8' : '0-6' });
      if (state.clipPath) window.SPAnalytics?.track('clip_saved', { source: 'overlay' });
      state.overlayResolved = true; // saved: closing is not a dismissal
      await hideToast();
    } catch (err) {
      setBusy(false);
      setStatus('Save failed', 'error');
      showError('Could not save: ' + errorMessage(err));
    }
  }

  async function openFullLog() {
    if (state.busy || state.savedLocked) return;
    markInteracted();
    if (pendingTrim()) {
      // The full log has no trim step; never drop the cut silently.
      showError(
        'Your trim is only applied when saving from this modal. ' +
        'Save here, or Reset the trim before opening the full log.'
      );
      return;
    }
    if (state.trim.open) await closeTrim();
    state.busy = true;
    els.openLog.disabled = true;
    const game = effectiveGame();
    try {
      await invoke('open_log_from_toast', {
        game: game.name
          ? {
              title: game.name,
              process_name: (state.game && state.game.process_name) || '',
              matched_name: game.name,
              matched_appid: game.appid,
              cover_url: game.cover_url,
            }
          : state.game,
        clip_path: state.clipPath,
        rating: parseRating(),
        review: els.review.value.trim(),
      });
      state.overlayResolved = true; // handed to the full log, not dismissed
    } catch (err) {
      state.busy = false;
      els.openLog.disabled = false;
      showError('Could not open the log: ' + errorMessage(err));
    }
  }

  /* ---------------- Events ---------------- */

  function payloadOf(event) {
    return event && typeof event === 'object' && 'payload' in event
      ? event.payload
      : event;
  }

  /* Discrete completion card for a background save. The Rust side
     resized the window small and bottom-right; auto-hides in 5s,
     click × to dismiss sooner. Never steals focus. */
  function showNotify(payload) {
    clearAutoHide();
    state.phase = 'saved';
    els.card.classList.remove('is-trimming', 'is-searching', 'is-leaving');
    els.card.classList.add('is-notify');
    els.gameSelect.disabled = true;
    els.notify.hidden = false;
    els.notify.classList.toggle('is-warning', Boolean(payload.warning));
    els.notifyIcon.textContent = payload.warning ? '!' : '✓';
    els.notifyTitle.textContent = payload.title || 'Saved to diary';
    els.notifyBody.textContent = payload.body || '';
    state.hideTimer = window.setTimeout(() => {
      state.hideTimer = null;
      hideToast();
    }, 5000);
  }

  /* A log the user already touched must survive another hotkey press. */
  function isHolding() {
    return state.phase === 'saved' && state.interacted &&
      !els.card.classList.contains('is-notify');
  }

  async function setupListeners() {
    const eventApi = tauri() && tauri().event;
    if (!eventApi || typeof eventApi.listen !== 'function') return;
    try {
      await eventApi.listen('savepoint://clip-saving', (event) => {
        const payload = payloadOf(event) || {};
        state.holding = isHolding();
        if (state.holding) {
          showError('New clip kept in the clips folder. Finish this log first.');
          return;
        }
        showSaving(payload.game || null);
      });
      await eventApi.listen('savepoint://clip-saved', (event) => {
        if (state.holding && isHolding()) {
          state.holding = false;
          if (state.expanded) invoke('resize_toast', { expanded: true }).catch(() => {});
          return;
        }
        showSaved(payloadOf(event) || {});
      });
      await eventApi.listen('savepoint://settings-changed', (event) => {
        applySettings(payloadOf(event));
      });
      await eventApi.listen('savepoint://notify', (event) => {
        showNotify(payloadOf(event) || {});
      });
    } catch (err) {
      setStatus('Clip failed', 'error');
      showError('Could not listen for clip events: ' + errorMessage(err));
    }
  }

  function bindEvents() {
    els.form.addEventListener('submit', quickSave);
    els.openLog.addEventListener('click', openFullLog);
    els.close.addEventListener('click', () => {
      markInteracted();
      hideToast();
    });
    els.gameSelect.addEventListener('click', async () => {
      if (state.busy || state.savedLocked || state.phase !== 'saved') return;
      markInteracted();
      if (!els.search.hidden) {
        closeSearch();
        return;
      }
      if (state.trim.open) await closeTrim();
      openSearch(true);
    });

    els.trim.addEventListener('click', openTrim);
    els.preview.addEventListener('click', async () => {
      await openTrim();
      if (state.trim.open) {
        renderBurnPreview();
        previewTrim();
      }
    });
    els.notifyClose.addEventListener('click', () => {
      markInteracted();
      hideToast();
    });
    [els.trackGame, els.trackDiscord, els.trackMic, els.watermark]
      .forEach((input) => {
        input.addEventListener('change', () => {
          markInteracted();
          renderBurnPreview();
        });
      });
    els.trimDone.addEventListener('click', () => {
      markInteracted();
      closeTrim();
    });
    els.trimReset.addEventListener('click', resetTrim);
    els.trimPreview.addEventListener('click', previewTrim);
    els.trimStart.addEventListener('input', () => onTrimSlider('start'));
    els.trimEnd.addEventListener('input', () => onTrimSlider('end'));
    els.trimVideo.addEventListener('timeupdate', () => {
      updateBurnBand();
      updatePlayerUI();
      if (state.previewing && els.trimVideo.currentTime >= state.trim.end) {
        state.previewing = false;
        els.trimVideo.pause();
        updatePlayerUI();
      }
    });
    els.trimVideo.addEventListener('play', updatePlayerUI);
    els.trimVideo.addEventListener('pause', updatePlayerUI);
    els.trimVideo.addEventListener('loadedmetadata', () => {
      if (!state.clipDuration && els.trimVideo.duration) {
        state.clipDuration = els.trimVideo.duration;
        if (!state.trim.end) state.trim.end = state.clipDuration;
      }
      updateTrimUI();
    });
    els.playerPlay.addEventListener('click', togglePlayer);
    window.SPScore?.buildScoreScale(els.scoreScale, (v) => {
      els.rating.value = v >= 11 ? '11' : v.toFixed(1);
      window.SPScore.paintScoreScale(els.scoreScale, v);
      markInteracted();
      renderBurnPreview();
    });
    window.SPScore?.scoreScaleKeys(els.scoreScale, () => els.rating.value, (v) => {
      els.rating.value = v >= 11 ? '11' : v.toFixed(1);
      window.SPScore.paintScoreScale(els.scoreScale, v);
      markInteracted();
      renderBurnPreview();
    });
    els.rating.addEventListener('input', () => {
      const v = parseFloat(els.rating.value);
      if (Number.isFinite(v)) window.SPScore?.paintScoreScale(els.scoreScale, v);
    });
    els.screenshot?.addEventListener('click', async () => {
      markInteracted();
      try {
        const path = await invoke('capture_screenshot');
        if (!path) {
          els.screenshotNote.textContent = 'Buffer off or empty.';
          return;
        }
        state.screenshotPath = path;
        els.screenshotPreview.src = fileSrc(path);
        els.screenshotPreview.hidden = false;
        els.screenshotNote.textContent = 'Screenshot attached.';
        els.screenshot.textContent = 'Retake screenshot';
      } catch (err) {
        els.screenshotNote.textContent = 'Screenshot failed.';
      }
    });
    els.trimVideo.addEventListener('click', togglePlayer);
    els.playerMute.addEventListener('click', () => {
      markInteracted();
      els.trimVideo.muted = !els.trimVideo.muted;
      updatePlayerUI();
    });
    els.playerScrub.addEventListener('input', () => {
      markInteracted();
      els.trimVideo.currentTime = Number(els.playerScrub.value) || 0;
      updateBurnBand();
      updatePlayerUI();
    });
    [[els.chipGame, els.trackGame], [els.chipDiscord, els.trackDiscord],
     [els.chipMic, els.trackMic]].forEach(([chip, box]) => {
      chip.addEventListener('click', () => {
        markInteracted();
        box.checked = !box.checked;
        updatePlayerUI();
      });
    });

    els.searchInput.addEventListener('input', () => {
      markInteracted();
      queueSearch();
    });
    els.searchInput.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        // Close just the search; a second Escape dismisses the modal.
        event.stopPropagation();
        closeSearch();
      } else if (event.key === 'Enter') {
        event.preventDefault();
        window.clearTimeout(state.searchTimer);
        runSearch();
      }
    });

    // Typing = interacting: the modal stays until Save/close.
    [els.rating, els.review].forEach((input) => {
      input.addEventListener('input', () => {
        markInteracted();
        els.rating.classList.remove('is-invalid');
        showError('');
        renderBurnPreview();
      });
    });
    // Focus alone only pauses the countdown.
    [els.rating, els.review, els.searchInput].forEach((input) => {
      input.addEventListener('focus', pauseAutoHide);
      input.addEventListener('blur', resumeAutoHide);
    });

    window.__TAURI__?.event.listen('savepoint://focus', () => {
      markInteracted();
      els.rating.focus();
      els.rating.select();
    });
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' && (event.ctrlKey || event.target === els.rating)) {
        event.preventDefault();
        els.form.requestSubmit();
        return;
      }
      if (event.key === 'Escape') {
        markInteracted();
        // First Escape closes the trim editor, the next dismisses.
        if (state.trim.open) closeTrim();
        else hideToast();
      }
    });
  }

  bindEvents();
  setupListeners();
  loadSettings();
})();
