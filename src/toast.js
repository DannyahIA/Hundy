(() => {
  'use strict';

  const $ = (id) => document.getElementById(id);

  const els = {
    stage: $('toastStage'),
    backdrop: $('toastBackdrop'),
    card: $('toastCard'),
    cover: $('toastCover'),
    monogram: $('toastMonogram'),
    poster: $('toastPoster'),
    posterSolid: $('toastPosterSolid'),
    layer: $('toastLayer'),
    rails: $('toastRails'),
    edge: $('toastEdge'),
    eleven: $('toastEleven'),
    options: $('toastOptions'),
    optionsPanel: $('toastOptionsPanel'),
    optionsClose: $('toastOptionsClose'),
    gameHint: $('toastGameHint'),
    scoreUp: $('toastScoreUp'),
    scoreDown: $('toastScoreDown'),
    ghost: $('toastGhost'),
    game: $('toastGame'),
    status: $('toastStatus'),
    spinner: $('toastSpinner'),
    statusText: $('toastStatusText'),
    gameSelect: $('toastGameSelect'),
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
    previewPane: $('toastPreviewPane'),
    previewClose: $('toastPreviewClose'),
    previewTitle: $('toastPreviewTitle'),
    trimVideo: $('toastTrimVideo'),
    trimStart: $('toastTrimStart'),
    trimEnd: $('toastTrimEnd'),
    trimStartLabel: $('toastTrimStartLabel'),
    trimEndLabel: $('toastTrimEndLabel'),
    trimRange: $('toastTrimRange'),
    trimPreview: $('toastTrimPreview'),
    trimReset: $('toastTrimReset'),
    trimDone: $('toastTrimDone'),
    error: $('toastError'),
    preview: $('toastPreview'),
    trackGame: $('trackGame'),
    trackDiscord: $('trackDiscord'),
    trackMic: $('trackMic'),
    watermark: $('toastWatermark'),
    burnBand: $('toastBurnPreview'),
    burnTitle: $('burnTitle'),
    burnMeta: $('burnMeta'),
    burnBarcode: $('burnBarcode'),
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
    burnRaf: 0,        // seal preview rAF token while playing
    previewOpen: false, // preview pane expanded beside the form
    previewExtra: 0,    // current expansion width (animated)
    previewStacked: false, // work area too narrow: pane overlays
    previewAnim: 0,     // expansion animation token
    savedLocked: false, // entry saved but card kept open to show a warning
    settings: {
      watermark_enabled: false,
      watermark_duration_secs: 5,
      audio_tracks: { game: true, discord: true, mic: true },
      card_author: 'Player',
      accent_color: window.SPAccent ? window.SPAccent.current().id : 'ultraviolet',
      modal_position: 'left-middle',
      ui_scale_percent: 100,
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
    stageOpen: false,
    leaving: false,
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
      throw new Error('Hundy desktop app unavailable.');
    }
    const ms = SLOW_COMMANDS.has(command) ? 120000
      : MEDIUM_COMMANDS.has(command) ? 30000 : 15000;
    let timer;
    try {
      return await Promise.race([
        core.invoke(command, args),
        new Promise((_, reject) => {
          timer = window.setTimeout(() => reject(new Error(
            'Hundy took too long to answer (' + command + '). Try again.'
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

  /* 9 grid positions, prototype order. Legacy "bottom-right"
     migrates to "right-bottom"; left-middle/center keep names. */
  const MODAL_POSITIONS = [
    'left-top', 'center-top', 'right-top',
    'left-middle', 'center', 'right-middle',
    'left-bottom', 'center-bottom', 'right-bottom',
  ];
  function normalizeModalPosition(value) {
    if (value === 'bottom-right') return 'right-bottom';
    return MODAL_POSITIONS.includes(value) ? value : 'left-middle';
  }
  /* Options panel: in-flow row, explicit close. Closing it never
     closes the popup; Esc and card clicks route here first. */
  function setOptions(open) {
    els.optionsPanel.hidden = !open;
    els.options.setAttribute('aria-expanded', String(open));
    els.options.textContent = open ? 'OPTIONS ▾' : 'OPTIONS ▴';
    els.card.classList.toggle('options-open', open);
  }
  const pressed = (el) => el.getAttribute('aria-pressed') === 'true';
  function setPressed(el, on) { el.setAttribute('aria-pressed', String(Boolean(on))); }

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
        /* Missing/invalid in settings: keep the mirrored colour
           already on screen instead of snapping to the default. */
        : window.SPAccent.current().id,
      modal_position: normalizeModalPosition(raw.modal_position),
      ui_scale_percent: window.HundyScale
        ? window.HundyScale.normalize(raw.ui_scale_percent)
        : 100,
    };
    els.card.dataset.origin = state.settings.modal_position;
    els.stage.dataset.origin = state.settings.modal_position;
    window.SPAccent.apply(state.settings.accent_color);
    // Whole-app scale reaches the popup too (Dan, 2026-12-29);
    // placeHud below re-measures in the scaled viewport.
    if (window.HundyScale) {
      window.HundyScale.apply(state.settings.ui_scale_percent);
    }
    if (window.SPI18n && ['en', 'pt-BR'].includes(raw.language)) {
      window.SPI18n.set(raw.language);
    }
    placeHud();
    setPressed(els.watermark, state.settings.watermark_enabled);
    setPressed(els.trackGame, state.settings.audio_tracks.game);
    setPressed(els.trackDiscord, state.settings.audio_tracks.discord);
    setPressed(els.trackMic, state.settings.audio_tracks.mic);
    renderBurnPreview();
  }


  /* HUD geometry + motion: the approved prototype,
     identical (docs/DESIGN-SYSTEM.md, Quick-log popup),
     medium weight. Constants and formulas are the prototype's:
     R rail offset 8, D diagonal run 24, C chamfer 32, tab 160 long
     protruding 24 near the far end; side cards 392x536, wide
     (center, center-top, center-bottom) 640x404. Card in 380ms /
     out 190ms, rails in 1100ms / out 400ms; closing, the card
     waits for the rails to arrive at it. */
  const HUD_TIMES = [380, 190, 1100, 400]; // card in, card out, rails in, rails out
  let hudAnims = [];
  let hudFrom = '';
  let hudTo = '';
  let hudOpen = false;

  // hud-geometry:start (pure; extracted by the Node geometry check)
  function hudPlace(pos, W, H, extra = 0) {
    const R = 8, D = 24, C = 32, T = 160, O = 24;
    const col = pos % 3, row = Math.floor(pos / 3);
    const wide = pos === 4 || col === 1;
    const path = (pts) => 'M' + pts.map((q) => q.join(' ')).join('L');
    const tab = (u, m, M) => [[u, m - T / 2], [u + O, m - T / 2 + O],
      [u + O, m + T / 2 - O], [u, m + T / 2]].map((q) => M(...q));
    let x, y, w, h, clip, edge, rails, from, to;
    // Preview expansion (Dan, 2026-12-28): the card grows
    // horizontally by `extra` for the clip pane beside the form,
    // always into the work area. Closed geometry (extra 0) is the
    // prototype verbatim. Expansion is clamped to the work area;
    // the caller falls back to a stacked pane when too little fits.
    const colSide = col !== 1;
    const maxExtra = Math.max(0, W - (colSide ? 440 : 696));
    extra = Math.max(0, Math.min(extra, maxExtra));
    const mainW = colSide ? 392 : 640;
    if (pos === 4) {
      w = 640 + extra; h = 404; x = (W - w) / 2; y = (H - h) / 2;
      const t = tab(x + w, y + h - 8 - T / 2, (u, v) => [u, v]);
      const out = [[x, y], [x + w - C, y], [x + w, y + C], ...t, [x + w, y + h], [x, y + h]];
      // Filled silhouette (Dan, 2026-12-28): the whole shape the
      // lines draw is solid mass; only outside it stays
      // transparent. Fill sits behind the card, under tab+contour.
      edge = `<path fill="var(--s1)" stroke="none" d="${path(out)}Z"/>` +
        `<path fill="var(--a)" d="${path(t)}Z"/><path d="${path(out)}Z"/>`;
      rails = '';
      clip = 'polygon(' + out.filter((q) => q[0] <= x + w)
        .map((q) => (q[0] - x) + 'px ' + (q[1] - y) + 'px').join(',') + ')';
      from = `inset(${H / 2}px ${W / 2}px ${H / 2}px ${W / 2}px)`;
      to = `inset(${y - 4}px ${W - x - w - O - 4}px ${H - y - h - 4}px ${x - 4}px)`;
    } else {
      const wall = col === 0 ? 'left' : col === 2 ? 'right' : row === 0 ? 'top' : 'bottom';
      const side = col !== 1;
      const V = side ? 536 : 640 + extra, U = side ? 400 + extra : 412, L = side ? H : W;
      const a = !side ? (W - V) / 2 : row === 0 ? 48 : row === 2 ? H - V - 48 : (H - V) / 2 + 32;
      const b = a + V;
      const M = (u, v) => wall === 'left' ? [u, v] : wall === 'right' ? [W - u, v]
        : wall === 'top' ? [v, u] : [v, H - u];
      const P = (pts) => path(pts.map((q) => M(...q)));
      const tm = b - 8 - T / 2;
      // Filled silhouette (Dan, 2026-12-28): wall strip, diagonal
      // wedges and card backing are one solid mass, so no desktop
      // leaks inside the lines; rails beyond the wedges stay
      // accent lines to ceiling/floor, stage stays transparent.
      const fill = P([[0, a - D], [R, a - D], [R + D, a], [U - C, a], [U, a + C],
        ...tab(U, tm, (u, v) => [u, v]), [U, b], [R + D, b], [R, b + D], [0, b + D]]);
      // Wall strip (Dan, 2026-12-28): between the wall and the
      // rail line is solid black, same tone as the popup, the
      // whole length of the wall; transparency lives only
      // outside the lines. Mirrors with the position via M.
      const strip = P([[0, 0], [R, 0], [R, L], [0, L]]);
      edge = `<path fill="var(--s1)" stroke="none" d="${strip}Z"/>` +
        `<path fill="var(--s1)" stroke="none" d="${fill}Z"/>` +
        `<path fill="var(--a)" d="${path(tab(U, tm, M))}Z"/>` +
        `<path d="${path([M(R, a - D), M(R + D, a), M(U - C, a), M(U, a + C), ...tab(U, tm, M), M(U, b), M(R + D, b), M(R, b + D)])}"/>`;
      rails = `<path pathLength="1" d="${P([[R + D, a], [R, a - D], [R, 0]])}"/>` +
        `<path pathLength="1" d="${P([[R + D, b], [R, b + D], [R, L]])}"/>`;
      const c1 = M(R, a), c2 = M(U, b);
      x = Math.min(c1[0], c2[0]); y = Math.min(c1[1], c2[1]);
      w = Math.abs(c2[0] - c1[0]); h = Math.abs(c2[1] - c1[1]);
      clip = 'polygon(' + [[R, a], [U - C, a], [U, a + C], [U, b], [R, b]]
        .map((q) => M(...q)).map((q) => (q[0] - x) + 'px ' + (q[1] - y) + 'px').join(',') + ')';
      const i = { left: 1, right: 3, top: 2, bottom: 0 }[wall];
      const size = i % 2 ? W : H;
      const ins = (v) => { const q = [0, 0, 0, 0]; q[i] = v; return `inset(${q.map((n) => n + 'px').join(' ')})`; };
      from = ins(size - R); to = ins(size - U - O - 4);
    }
    return { x, y, w, h, clip, edge, rails, from, to, wide, extra, mainW };
  }
  // hud-geometry:end

  function renderHud(extra, syncLayer) {
    const pos = MODAL_POSITIONS.indexOf(state.settings.modal_position);
    const g = hudPlace(pos, window.innerWidth, window.innerHeight, extra);
    els.card.classList.toggle('mid', g.wide);
    Object.assign(els.card.style, {
      left: g.x + 'px', top: g.y + 'px',
      width: g.w + 'px', height: g.h + 'px', clipPath: g.clip,
    });
    els.card.style.setProperty('--main-w', g.mainW + 'px');
    els.edge.innerHTML = g.edge;
    els.rails.innerHTML = g.rails;
    hudFrom = g.from; hudTo = g.to;
    if (syncLayer) {
      els.layer.style.clipPath = hudTo;
      els.rails.querySelectorAll('path').forEach((pathEl) => {
        pathEl.style.strokeDasharray = '1';
        pathEl.style.strokeDashoffset = '0';
      });
    }
    return g;
  }
  function placeHud() {
    if (els.stage.classList.contains('is-notify')) return;
    setOptions(false);
    if (hudOpen) {
      hudAnims.forEach((a) => a.cancel());
      hudAnims = [];
    }
    renderHud(state.previewExtra, hudOpen);
    if (state.previewOpen) fitPreview();
  }
  function queueLayoutHud() { window.requestAnimationFrame(placeHud); }

  /* Prototype run(): layer clip + rail dash, medium weight.
     Closing reverses the frames and delays the card by the rail
     exit, so the lines retract into the card before it leaves. */
  function animateHud(show) {
    hudAnims.forEach((a) => a.cancel());
    hudAnims = [];
    hudOpen = show;
    if (els.stage.classList.contains('is-notify')) return;
    const [ci, co, li, lo] = HUD_TIMES;
    const center = state.settings.modal_position === 'center';
    const go = (el, frames, ms, delay = 0) => {
      const anim = el.animate(show ? frames : [...frames].reverse(), {
        duration: ms, delay, fill: 'both',
        easing: show ? 'cubic-bezier(.7,0,.15,1)' : 'cubic-bezier(.85,0,.3,1)',
      });
      hudAnims.push(anim);
    };
    els.card.style.pointerEvents = show ? 'auto' : 'none';
    if ((window.SPMotion ? window.SPMotion.reduced() : window.matchMedia('(prefers-reduced-motion: reduce)').matches)) {
      els.layer.style.clipPath = 'none';
      [els.layer, els.rails].forEach((el) => go(el, [{ opacity: 0 }, { opacity: 1 }], 120));
      return;
    }
    go(els.layer,
      center
        ? [{ clipPath: hudFrom, opacity: 0 }, { clipPath: hudTo, opacity: 1 }]
        : [{ clipPath: hudFrom }, { clipPath: hudTo }],
      show ? ci : co, show || center ? 0 : lo);
    els.rails.querySelectorAll('path').forEach((pathEl) => {
      pathEl.style.strokeDasharray = '1';
      go(pathEl, [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], show ? li : lo);
    });
  }

  function selectedTracks() {
    return {
      game: pressed(els.trackGame),
      discord: pressed(els.trackDiscord),
      mic: pressed(els.trackMic),
    };
  }

  /* Burn preview + preview player: HTML mirror of the score seal
     burned into the clip — same geometry, texts, barcode and
     timing as the prototype and the ffmpeg burn (core
     build_watermark_args); only font rendering is the browser's.
     The player is plain HTML5 video with this overlay synced to
     playback: no re-encode to preview, the real burn renders in
     the background on save. */

  /* Score as the seal prints it: "11"/"10" bare, else one
     decimal ("9.0"). Mirrors seal_score_text in the core. */
  function sealScoreText(rating) {
    if (rating === null) return '–';
    return rating >= 10 ? String(Math.round(rating)) : rating.toFixed(1);
  }

  /* Meta line: "Dec 27, 2026 · @signature" (CSS uppercases it).
     The quick log always finishes today, so the preview dates
     today; the burn prints the saved entry's finished date,
     which is the same day on this path. Signature is Settings'
     "Signed by", @-prefixed once. */
  function sealMetaText() {
    const now = new Date();
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
      'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    let meta = months[now.getMonth()] + ' ' + now.getDate() + ', ' +
      now.getFullYear();
    const signature = String(state.settings.card_author || '').trim();
    if (signature) {
      meta += ' · ' + (signature.startsWith('@') ? signature : '@' + signature);
    }
    const iso = now.getFullYear() + '-' +
      String(now.getMonth() + 1).padStart(2, '0') + '-' +
      String(now.getDate()).padStart(2, '0');
    return { meta, iso };
  }

  /* Contained barcode from the record code (title|score|date):
     the prototype's generator verbatim — FNV-1a over UTF-16
     units, xorshift32, irregular widths — with stops in percent
     so the bars scale with the preview. Same algorithm as
     seal_barcode_bars in the core, so preview bars are the bars
     the clip gets. */
  function sealBarcodeGradient(code) {
    let h = 2166136261;
    for (let i = 0; i < code.length; i += 1) {
      h ^= code.charCodeAt(i); h = Math.imul(h, 16777619);
    }
    let s = h >>> 0;
    const rnd = () => {
      s ^= s << 13; s ^= s >>> 17; s ^= s << 5; s >>>= 0;
      return s / 4294967296;
    };
    const stops = [];
    let x = 0;
    const bar = (w, g) => {
      stops.push('var(--accent) ' + (x / 128 * 100) + '% ' +
        ((x + w) / 128 * 100) + '%');
      x += w;
      if (g) {
        stops.push('transparent ' + (x / 128 * 100) + '% ' +
          ((x + g) / 128 * 100) + '%');
        x += g;
      }
    };
    bar(3, 2); bar(1, 4);
    const widths = [1, 1, 2, 2, 3, 3, 4, 5, 7];
    const gaps = [1, 2, 2, 3, 3, 4, 6];
    let i = 0;
    while (x < 128) {
      const c = code.charCodeAt(i % code.length);
      const w = widths[Math.floor(rnd() * widths.length)] +
        (c % 3 === 0 ? 1 : 0);
      let g = gaps[Math.floor(rnd() * gaps.length)];
      if (rnd() < 0.06) g += 9;
      bar(w, g);
      i += 1;
    }
    return 'linear-gradient(90deg,' + stops.join(',') + ')';
  }

  function renderBurnPreview() {
    const game = effectiveGame();
    const title = game.name || 'Unknown game';
    els.burnTitle.textContent = title;
    const rating = parseRating();
    const score = sealScoreText(rating);
    els.burnScore.textContent = score;
    els.burnScore.classList.toggle('eleven', rating === 11);
    const { meta, iso } = sealMetaText();
    els.burnMeta.textContent = meta;
    const code = title + '|' + score + '|' + iso;
    if (els.burnBarcode.dataset.code !== code) {
      els.burnBarcode.dataset.code = code;
      els.burnBarcode.style.backgroundImage = sealBarcodeGradient(code);
    }
    updateBurnBand();
    updatePlayerUI();
  }

  /* Seal timing, the prototype's: stamps in at 0.4s (scale
     1.5 -> 1 + fade, settled at 0.64s), holds, leaves over the
     last 0.8s of the card-duration window (fade + drop) so the
     last frame is only the game. Duration 8 reproduces the
     prototype's 0.4/7.2/8.0 exactly; the hold absorbs any other
     setting. Reduced motion: the seal simply holds. */
  function updateBurnBand() {
    if (!pressed(els.watermark) || !state.clipPath) {
      els.burnBand.hidden = true;
      return;
    }
    els.burnBand.hidden = false;
    // Burn time runs from the (trimmed) clip start.
    const t = els.trimVideo.currentTime - state.trim.start;
    const duration = Math.min(15, Math.max(2,
      state.settings.watermark_duration_secs || 5));
    const outAt = duration - 0.8;
    let opacity = 0;
    let scale = 1.5;
    let dy = 0;
    if (window.SPMotion && window.SPMotion.reduced()) {
      opacity = t >= 0.4 && t < duration ? 1 : 0;
      scale = 1;
    } else if (t < 0.4) {
      opacity = 0; scale = 1.5;
    } else if (t < 0.64) {
      const k = (t - 0.4) / 0.24;
      opacity = k; scale = 1.5 - 0.5 * k;
    } else if (t < outAt) {
      opacity = 1; scale = 1;
    } else if (t < duration) {
      const o = (t - outAt) / 0.8;
      opacity = 1 - o; scale = 1; dy = 1.667 * o;
    }
    els.burnBand.style.opacity = String(opacity);
    els.burnBand.style.transform =
      'translateY(' + dy + 'cqw) scale(' + scale + ')';
    els.burnBand.style.visibility = opacity <= 0 ? 'hidden' : 'visible';
    // timeupdate is too coarse for a 0.24s stamp: while the clip
    // plays through the seal window, follow it per frame.
    if (!els.trimVideo.paused && t < duration && !state.burnRaf) {
      state.burnRaf = window.requestAnimationFrame(() => {
        state.burnRaf = 0;
        updateBurnBand();
      });
    }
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
      const bannerSecs = state.settings.watermark_duration_secs; // seal window
      els.playerBannerWindow.hidden = !pressed(els.watermark);
      els.playerBannerWindow.style.left = pct(state.trim.start);
      els.playerBannerWindow.style.width = pct(bannerSecs);
      els.playerPlayhead.style.left = pct(current);
      els.playerScrub.max = String(duration);
      if (document.activeElement !== els.playerScrub) {
        els.playerScrub.value = String(current);
      }
    }
    els.chipGame.classList.toggle('is-on', pressed(els.trackGame));
    els.chipDiscord.classList.toggle('is-on', pressed(els.trackDiscord));
    els.chipMic.classList.toggle('is-on', pressed(els.trackMic));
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
    const initial = name.match(/\p{L}/u);
    els.monogram.textContent = initial ? initial[0].toUpperCase() : '?';

    const url = okCover(game.cover_url);
    // Idempotent: renderGame runs on paths that do not change the
    // game (closeSearch inside openPreview, options, search toggle).
    // Tearing the art down and reloading it there blinked the hero
    // on every PREVIEW/TRIM click (Dan, 2026-12-28). Same art stays
    // put; new art only swaps in once it has loaded, so there is
    // never a blank frame either.
    if (url && els.cover.dataset.src === url) {
      // already showing (or already failed): leave it alone
    } else if (url) {
      const probe = new Image();
      probe.onload = () => {
        if (okCover(effectiveGame().cover_url) !== url) return;
        els.cover.dataset.src = url;
        els.cover.src = url;
        els.cover.hidden = false;
        els.monogram.hidden = true;
      };
      probe.onerror = () => {
        if (okCover(effectiveGame().cover_url) !== url) return;
        els.cover.dataset.src = url;
        els.cover.hidden = true;
        els.cover.removeAttribute('src');
        els.monogram.hidden = false;
      };
      probe.src = url;
    } else {
      els.cover.dataset.src = '';
      els.cover.hidden = true;
      els.cover.removeAttribute('src');
      els.monogram.hidden = false;
    }
    renderPoster(game, name);
  }

  /* Poster art for the quick-log moment: wide banner first (Steam
     library_hero from the appid), portrait cover as fallback, accent
     mass + ghost initial when nothing loads. Same chain idea as the
     Diary hero, sized for this window. The dissolve layer carries a
     deterministic square mask (fixed seed, rows of varying length,
     squares running past the seam so no vertical line appears);
     the solid layer is clipped to the right half and never moves. */
  function renderPoster(game, name) {
    if (!els.poster) return;
    const initial = name.match(/\p{L}/u);
    els.ghost.textContent = initial ? initial[0].toUpperCase() : '?';
    const chain = [];
    const push = (u) => { const ok = okCover(u); if (ok && !chain.includes(ok)) chain.push(ok); };
    const appid = Number(game.appid);
    if (Number.isFinite(appid) && appid > 0) {
      for (const host of ['cdn.cloudflare.steamstatic.com', 'shared.akamai.steamstatic.com']) {
        push(`https://${host}/steam/apps/${appid}/library_hero_2x.jpg`);
        push(`https://${host}/steam/apps/${appid}/library_hero.jpg`);
        push(`https://${host}/steam/apps/${appid}/capsule_616x353.jpg`);
      }
    }
    push(game.cover_url);
    // Same no-blink rule as renderCover: if the banner already on
    // screen belongs to this chain, keep it exactly as is instead
    // of dropping has-art and reloading (that was the hero blink
    // on PREVIEW/TRIM). A different game's art swaps in only after
    // it loads; the fallback shapes return only when every
    // candidate fails.
    const key = chain.join('|');
    if (key && els.poster.dataset.chain === key &&
        els.poster.classList.contains('has-art')) return;
    if (!chain.length) {
      els.poster.dataset.chain = '';
      els.poster.classList.remove('has-art');
      els.posterSolid.hidden = true;
      els.posterSolid.removeAttribute('src');
      return;
    }
    let i = 0;
    const tryNext = () => {
      if (i >= chain.length) {
        if (els.poster.dataset.chain === key) {
          els.poster.classList.remove('has-art');
          els.posterSolid.hidden = true;
          els.posterSolid.removeAttribute('src');
        }
        return;
      }
      const src = chain[i]; i += 1;
      const probe = new Image();
      probe.onload = () => {
        if (els.poster.dataset.chain !== key) return; // superseded
        els.posterSolid.src = src;
        els.posterSolid.hidden = false;
        els.poster.classList.add('has-art');
      };
      probe.onerror = tryNext;
      probe.src = src;
    };
    els.poster.dataset.chain = key;
    tryNext();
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
    els.gameSelect.title = searching
      ? 'Click to keep this game'
      : effectiveGame().name
        ? 'Not this game? Click to search'
        : 'Click to search for your game';
    // Visible pick indicator: unidentified reads as an action,
    // identified keeps a discreet change hint.
    const known = Boolean(effectiveGame().name);
    els.gameHint.textContent = searching
      ? '▴ KEEP THIS GAME'
      : known ? '▾ CHANGE GAME' : '▾ CLICK TO PICK THE GAME';
    els.gameHint.classList.toggle('is-known', known && !searching);
    renderCover();
    renderBurnPreview();
  }

  function setStatus(text, kind) {
    els.statusText.textContent = text;
    els.spinner.hidden = kind !== 'saving';
  }

  function showError(message) {
    // While the game search is open the absolute error banner
    // would paint over the results (Dan's print, 2026-12-29):
    // the message goes to the search note, in flow, instead.
    if (message && !els.search.hidden) {
      setSearchNote(message);
      els.error.hidden = true;
      return;
    }
    els.error.textContent = message || '';
    els.error.title = message || '';
    els.error.hidden = !message;
  }

  function setSearchNote(message) {
    els.searchNote.textContent = message || '';
    els.searchNote.hidden = !message;
  }

  function resetCard(animate = true) {
    state.interacted = false;
    state.busy = false;
    state.phase = 'saving';
    state.clipDuration = null;
    state.clipError = null;
    state.trim = { open: false, start: 0, end: 0 };
    state.previewing = false;
    state.savedLocked = false;
    els.previewPane.hidden = true;
    state.previewOpen = false;
    state.previewExtra = 0;
    state.previewStacked = false;
    state.previewAnim += 1;
    els.card.classList.remove('is-trimming', 'is-notify', 'is-searching',
      'is-previewing', 'is-preview-stacked');
    els.stage.classList.remove('is-trimming', 'is-notify', 'is-searching');
    els.notify.hidden = true;
    els.trimVideo.pause();
    els.trimVideo.removeAttribute('src');
    els.trimVideo.dataset.path = '';
    els.trim.disabled = false;
    els.gameSelect.disabled = true;
    els.searchInput.disabled = false;
    updateTrimUI();
    state.selected = null;
    state.searching = false;
    state.searchSeq += 1;
    window.clearTimeout(state.searchTimer);
    clearAutoHide();
    state.leaving = false;
    els.card.classList.remove('is-leaving');
    els.stage.classList.remove('is-leaving');
    els.rating.value = '';
    els.rating.classList.remove('is-invalid');
    els.rating.disabled = false;
    els.review.value = '';
    els.review.disabled = false;
    els.save.disabled = false;
    els.save.textContent = 'SAVE TO DIARY';
    els.openLog.disabled = false;
    els.search.hidden = true;
    els.searchInput.value = '';
    els.searchResults.replaceChildren();
    setSearchNote('');
    showError('');
    setOptions(false);
    paintBar(null);
    placeHud();
    if (animate || !state.stageOpen) {
      els.stage.classList.remove('is-open');
      void els.stage.offsetWidth;
      els.stage.classList.add('is-open');
      state.stageOpen = true;
      animateHud(true);
    } else {
      hudOpen = true;
      els.layer.style.clipPath = hudTo;
    }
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
    if (els.screenshot) els.screenshot.textContent = 'SCREENSHOT';
    renderGame();
    setStatus('SAVING CLIP…', 'saving');
    els.form.hidden = false;
    els.save.disabled = true;
    els.openLog.disabled = true;
    updateTrimUI();
  }

  function showSaved(payload) {
    const continuing = state.phase === 'saving' && state.stageOpen;
    supersedeOverlay();
    if (!continuing) resetCard();
    else {
      state.leaving = false;
      els.card.classList.remove('is-leaving');
      els.stage.classList.remove('is-leaving');
      clearAutoHide();
    }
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
    els.save.disabled = false;
    els.openLog.disabled = false;
    renderGame();

    if (error) {
      setStatus('CLIP FAILED', 'error');
      showError(error);
    } else if (state.clipPath) {
      setStatus(
        state.clipDuration ? 'CLIP ' + formatTime(state.clipDuration).replace(/^0/, '') : 'CLIP SAVED',
        'saved'
      );
    } else {
      setStatus('NO CLIP', 'error');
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
    els.trim.disabled = !canTrim || state.trim.open || state.busy;
    els.preview.disabled = !canTrim || state.busy;
    els.preview.textContent =
      state.previewOpen && !state.trim.open ? '■ PREVIEW' : '▶ PREVIEW';
    els.preview.setAttribute('aria-expanded', String(state.previewOpen));
    els.previewTitle.textContent = state.trim.open ? 'Trim clip' : 'Preview';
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

  /* Preview pane: PREVIEW expands the card horizontally (medium
     weight: 380ms out, 190ms back, prototype easings) and the
     clip plays in a 16:9 area beside the form; the silhouette,
     tab, rails and fill redraw from the real rect every frame.
     TRIM opens the same pane with the cut controls. When the
     work area cannot fit a usable pane the card stays put and
     the pane stacks over the body instead. */
  const PREVIEW_EXTRA = { side: 600, wide: 500 };
  const PREVIEW_MIN_EXTRA = 280;

  function bezier(x1, y1, x2, y2) {
    const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx;
    const cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
    const sampleX = (t) => ((ax * t + bx) * t + cx) * t;
    const sampleY = (t) => ((ay * t + by) * t + cy) * t;
    return (x) => {
      let t = x;
      for (let i = 0; i < 5; i += 1) {
        const err = sampleX(t) - x;
        if (Math.abs(err) < 1e-4) break;
        const slope = (3 * ax * t + 2 * bx) * t + cx;
        if (Math.abs(slope) < 1e-4) break;
        t -= err / slope;
      }
      return sampleY(Math.min(1, Math.max(0, t)));
    };
  }
  const easePreviewIn = bezier(.7, 0, .15, 1);
  const easePreviewOut = bezier(.85, 0, .3, 1);

  /* Size the 16:9 video box to the pane's real free area so the
     burn overlay always sits on the picture, never on letterbox. */
  function fitPreview() {
    if (!state.previewOpen || els.previewPane.hidden) return;
    const pane = els.previewPane;
    const wrap = pane.querySelector('.toast-preview-wrap');
    if (!wrap) return;
    let used = 36; // pane vertical padding
    [...pane.children].forEach((child) => {
      if (child !== wrap && !child.hidden &&
          getComputedStyle(child).display !== 'none') {
        used += child.offsetHeight + 10; // row + gap
      }
    });
    const availW = Math.max(160, pane.clientWidth - 40);
    const availH = Math.max(90, pane.clientHeight - used);
    const w = Math.min(availW, availH * 16 / 9);
    wrap.style.width = w + 'px';
    wrap.style.height = (w * 9 / 16) + 'px';
  }

  function animatePreviewExtra(target, done) {
    const token = ++state.previewAnim;
    const from = state.previewExtra;
    const opening = target > from;
    const reduced = (window.SPMotion ? window.SPMotion.reduced() : window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    const ms = reduced ? 0 : opening ? HUD_TIMES[0] : HUD_TIMES[1];
    // Entry WAAPI would override the per-frame layer clip; the
    // rails simply complete when the preview takes over.
    hudAnims.forEach((a) => a.cancel());
    hudAnims = [];
    if (!ms || from === target) {
      state.previewExtra = target;
      renderHud(target, hudOpen);
      fitPreview();
      if (done) done();
      return;
    }
    const ease = opening ? easePreviewIn : easePreviewOut;
    const start = performance.now();
    const frame = (now) => {
      if (token !== state.previewAnim) return;
      const t = Math.min(1, (now - start) / ms);
      state.previewExtra = from + (target - from) * ease(t);
      renderHud(state.previewExtra, true);
      fitPreview();
      if (t < 1) window.requestAnimationFrame(frame);
      else if (done) done();
    };
    window.requestAnimationFrame(frame);
  }

  function openPreview(mode) {
    if (state.busy || state.savedLocked || !state.clipPath ||
        !state.clipDuration || state.leaving) return false;
    markInteracted();
    closeSearch();
    setOptions(false);
    const wasOpen = state.previewOpen;
    state.previewOpen = true;
    state.trim.open = mode === 'trim';
    els.previewPane.hidden = false;
    els.previewPane.classList.toggle('is-trimming', state.trim.open);
    els.card.classList.add('is-previewing');
    els.card.classList.toggle('is-trimming', state.trim.open);
    els.stage.classList.toggle('is-trimming', state.trim.open);
    if (els.trimVideo.dataset.path !== state.clipPath) {
      els.trimVideo.dataset.path = state.clipPath;
      els.trimVideo.src = fileSrc(state.clipPath);
    }
    els.trimVideo.muted = true;
    if (!wasOpen) {
      const pos = MODAL_POSITIONS.indexOf(state.settings.modal_position);
      const wide = pos === 4 || pos % 3 === 1;
      const desired = wide ? PREVIEW_EXTRA.wide : PREVIEW_EXTRA.side;
      const fits = hudPlace(pos, window.innerWidth, window.innerHeight,
        desired).extra;
      state.previewStacked = fits < PREVIEW_MIN_EXTRA;
      els.card.classList.toggle('is-preview-stacked', state.previewStacked);
      animatePreviewExtra(state.previewStacked ? 0 : fits);
    } else {
      fitPreview();
    }
    updateTrimUI();
    return true;
  }

  function closePreview() {
    if (!state.previewOpen || state.leaving) return;
    state.previewOpen = false;
    state.trim.open = false;
    state.previewing = false;
    els.trimVideo.pause();
    updateTrimUI();
    animatePreviewExtra(0, () => {
      if (state.previewOpen) return; // reopened mid-retract
      els.previewPane.hidden = true;
      els.previewPane.classList.remove('is-trimming');
      els.card.classList.remove('is-previewing', 'is-trimming',
        'is-preview-stacked');
      els.stage.classList.remove('is-trimming');
      state.previewStacked = false;
    });
  }

  async function openTrim() { openPreview('trim'); }

  async function closeTrim() { closePreview(); }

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
    // The stale "no game detected" banner is the thing the user
    // is fixing right now; it must not cover the results.
    els.error.hidden = true;
    els.card.classList.add('is-searching');
    els.stage.classList.add('is-searching');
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
    if (!effectiveGame().name && state.clipPath && !state.clipError) {
      showError('No game detected — click the game above to search for it.');
    }
    els.card.classList.remove('is-searching');
    els.stage.classList.remove('is-searching');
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
    if (state.interacted || state.phase !== 'saved' || state.previewOpen) return;
    state.hideRemaining = ms;
    state.hideDeadline = Date.now() + ms;
    state.hideTimer = window.setTimeout(() => {
      state.hideTimer = null;
      if (state.interacted || state.busy || state.previewOpen) return;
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
        !state.previewOpen) {
      scheduleAutoHide(state.hideRemaining || AUTO_HIDE_MS);
    }
  }

  function markInteracted() {
    state.interacted = true;
    clearAutoHide();
  }

  /* ---------------- Actions ---------------- */

  async function hideToast() {
    if (state.leaving) return; // exit already running: never stack hides
    state.leaving = true;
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
    els.stage.classList.add('is-leaving');
    els.stage.classList.remove('is-open');
    state.previewAnim += 1; // freeze expansion; exit uses its geometry
    animateHud(false);
    state.trim.open = false;
    const reduced = (window.SPMotion ? window.SPMotion.reduced() : window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    const exitMs = els.stage.classList.contains('is-notify') ? 150
      : reduced ? 120
      : state.settings.modal_position === 'center' ? HUD_TIMES[1]
      : HUD_TIMES[3] + HUD_TIMES[1];
    window.setTimeout(async () => {
      try {
        await invoke('hide_toast');
      } catch (err) {
        // Browser preview / bridge gone: the card already retracted.
      }
      state.stageOpen = false;
      els.stage.classList.remove('is-leaving');
      els.card.classList.remove('is-leaving');
    }, exitMs); // rails retract 400ms, then card leaves in 190ms (prototype)
  }

  function parseRating() {
    const raw = els.rating.value.trim().replace(',', '.');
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
    els.previewClose.disabled = busy;
    els.trackGame.disabled = busy;
    els.trackDiscord.disabled = busy;
    els.trackMic.disabled = busy;
    els.watermark.disabled = busy;
    els.eleven.disabled = busy;
    els.options.disabled = busy;
    els.screenshot.disabled = busy;
    els.save.textContent = busy ? 'SAVING…' : 'SAVE TO DIARY';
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
          watermark: Boolean(state.clipPath && pressed(els.watermark)),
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
    if (state.previewOpen) closePreview();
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
    els.card.classList.remove('is-trimming', 'is-searching', 'is-leaving',
      'is-previewing', 'is-preview-stacked');
    els.previewPane.hidden = true;
    state.previewOpen = false;
    state.previewExtra = 0;
    els.card.classList.add('is-notify');
    els.stage.classList.remove('is-trimming', 'is-searching', 'is-leaving', 'is-open');
    els.stage.classList.add('is-notify');
    state.stageOpen = true;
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
      await eventApi.listen('hundy://clip-saving', (event) => {
        const payload = payloadOf(event) || {};
        state.holding = isHolding();
        if (state.holding) {
          showError('New clip kept in the clips folder. Finish this log first.');
          return;
        }
        showSaving(payload.game || null);
      });
      await eventApi.listen('hundy://clip-saved', (event) => {
        if (state.holding && isHolding()) {
          state.holding = false;
          return;
        }
        showSaved(payloadOf(event) || {});
      });
      await eventApi.listen('hundy://settings-changed', (event) => {
        applySettings(payloadOf(event));
      });
      await eventApi.listen('hundy://notify', (event) => {
        showNotify(payloadOf(event) || {});
      });
    } catch (err) {
      setStatus('Clip failed', 'error');
      showError('Could not listen for clip events: ' + errorMessage(err));
    }
  }

  /* Score bar, prototype verbatim: 20 skewed equaliser segments,
     drag snaps to half points and stops at 10; 11 is its own
     button. paintBar(null) is the app's empty state. */
  function paintBar(value) {
    const v = Number(value);
    const has = value !== null && Number.isFinite(v);
    [...els.scoreScale.children].forEach((seg, i) => {
      seg.classList.toggle('on', has && (i + 1) / 2 <= v);
    });
    setPressed(els.eleven, has && v === 11);
    els.scoreScale.setAttribute('aria-valuenow', has ? String(Math.min(v, 10)) : '0');
  }
  function setScore(value) {
    const score = value === 11 ? 11 : Math.min(10, Math.max(0, value));
    els.rating.value = score >= 10 ? String(score) : score.toFixed(1);
    els.rating.classList.remove('is-invalid');
    paintBar(score);
    renderBurnPreview();
  }

  function bindEvents() {

    const stepScore = (delta) => {
      if (state.busy || state.savedLocked || state.phase !== 'saved') return;
      markInteracted();
      const current = parseRating();
      setScore(Math.min(current === null ? 0 : current, 10) + delta);
    };
    const bindStepper = (button, delta) => {
      let delay = null, repeat = null;
      const stop = () => { window.clearTimeout(delay); window.clearInterval(repeat); delay = repeat = null; };
      button.addEventListener('pointerdown', (event) => {
        if (event.button !== undefined && event.button !== 0) return;
        stepScore(delta);
        delay = window.setTimeout(() => { repeat = window.setInterval(() => stepScore(delta), 90); }, 350);
      });
      ['pointerup', 'pointerleave', 'pointercancel', 'blur'].forEach((name) => button.addEventListener(name, stop));
      button.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); stepScore(delta); }
      });
    };
    bindStepper(els.scoreUp, 0.5);
    bindStepper(els.scoreDown, -0.5);
    window.addEventListener('resize', queueLayoutHud);
    els.form.addEventListener('submit', quickSave);
    els.openLog.addEventListener('click', openFullLog);
    /* Click outside the card closes. The rail/notch are
       pointer-events:none, so a click on the line itself lands
       here too: the line is never an interactive element. */
    els.backdrop.addEventListener('pointerdown', () => {
      if (els.stage.classList.contains('is-notify')) return;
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
      if (state.previewOpen) closePreview();
      openSearch(true);
    });

    els.trim.addEventListener('click', openTrim);
    els.preview.addEventListener('click', () => {
      if (state.previewOpen && !state.trim.open) {
        closePreview();
        return;
      }
      if (openPreview('preview')) {
        renderBurnPreview();
        previewTrim();
      }
    });
    els.previewClose.addEventListener('click', () => {
      markInteracted();
      closePreview();
      els.preview.focus();
    });
    els.notifyClose.addEventListener('click', () => {
      markInteracted();
      hideToast();
    });
    [els.trackGame, els.trackDiscord, els.trackMic, els.watermark]
      .forEach((button) => {
        button.addEventListener('click', () => {
          markInteracted();
          setPressed(button, !pressed(button));
          renderBurnPreview();
          updatePlayerUI();
        });
      });
    els.options.addEventListener('click', () => {
      markInteracted();
      setOptions(els.optionsPanel.hidden);
    });
    els.optionsClose.addEventListener('click', () => {
      markInteracted();
      setOptions(false);
      els.options.focus();
    });
    // Clicking elsewhere in the card closes just the panel.
    els.card.addEventListener('click', (event) => {
      if (els.optionsPanel.hidden) return;
      if (els.optionsPanel.contains(event.target) ||
          els.options.contains(event.target)) return;
      setOptions(false);
    });
    els.eleven.addEventListener('click', () => {
      if (state.busy || state.savedLocked || state.phase !== 'saved') return;
      markInteracted();
      setScore(parseRating() === 11 ? 10 : 11);
    });
    els.trimDone.addEventListener('click', () => {
      markInteracted();
      closePreview();
      els.trim.focus();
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
    els.trimVideo.addEventListener('play', () => {
      updateBurnBand();
      updatePlayerUI();
    });
    els.trimVideo.addEventListener('pause', () => {
      updateBurnBand();
      updatePlayerUI();
    });
    els.trimVideo.addEventListener('loadedmetadata', () => {
      if (!state.clipDuration && els.trimVideo.duration) {
        state.clipDuration = els.trimVideo.duration;
        if (!state.trim.end) state.trim.end = state.clipDuration;
      }
      updateTrimUI();
    });
    els.playerPlay.addEventListener('click', togglePlayer);
    for (let i = 0; i < 20; i += 1) {
      els.scoreScale.appendChild(document.createElement('s'));
    }
    const snapBar = (event) => {
      if (state.busy || state.savedLocked || state.phase !== 'saved') return;
      markInteracted();
      const r = els.scoreScale.getBoundingClientRect();
      setScore(Math.round((event.clientX - r.left) / r.width * 20) / 2);
    };
    els.scoreScale.addEventListener('pointerdown', (event) => {
      try { els.scoreScale.setPointerCapture(event.pointerId); } catch { /* mouse still works */ }
      snapBar(event);
    });
    els.scoreScale.addEventListener('pointermove', (event) => {
      if (event.buttons) snapBar(event);
    });
    els.scoreScale.addEventListener('keydown', (event) => {
      const d = { ArrowRight: .5, ArrowUp: .5, ArrowLeft: -.5, ArrowDown: -.5 }[event.key];
      if (d && state.phase === 'saved' && !state.busy) {
        event.preventDefault();
        markInteracted();
        setScore(Math.min(parseRating() || 0, 10) + d);
      }
    });
    els.rating.addEventListener('input', () => {
      const v = parseFloat(els.rating.value.replace(',', '.'));
      paintBar(Number.isFinite(v) ? v : null);
    });
    els.rating.addEventListener('change', () => {
      const v = parseFloat(els.rating.value.replace(',', '.'));
      if (Number.isFinite(v)) setScore(v === 11 ? 11 : Math.round(v * 2) / 2);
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
        els.screenshot.textContent = 'RETAKE SCREENSHOT';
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
     [els.chipMic, els.trackMic]].forEach(([chip, button]) => {
      chip.addEventListener('click', () => {
        markInteracted();
        setPressed(button, !pressed(button));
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
    els.rating.addEventListener('focus', () => els.rating.select());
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

    window.__TAURI__?.event.listen('hundy://focus', () => {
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
        // First Escape closes options/preview, the next dismisses.
        if (!els.optionsPanel.hidden) setOptions(false);
        else if (state.previewOpen) closePreview();
        else hideToast();
      }
    });
  }

  bindEvents();
  setupListeners();
  loadSettings();
})();
