(() => {
  'use strict';

  const $ = (id) => document.getElementById(id);

  const els = {
    captureDot: $('captureDot'),
    captureTitle: $('captureTitle'),
    captureMessage: $('captureMessage'),
    captureToggle: $('captureToggle'),
    captureSymbol: $('captureSymbol'),
    logButton: $('logButton'),
    appWarning: $('appWarning'),
    errorBanner: $('errorBanner'),
    errorText: $('errorText'),
    retryButton: $('retryButton'),
    dismissError: $('dismissError'),
    nowPlaying: $('nowPlaying'),
    nowPlayingText: $('nowPlayingText'),
    nowPlayingLog: $('nowPlayingLog'),
    diaryCount: $('diaryCount'),
    libraryCount: $('libraryCount'),
    wishlistCount: $('wishlistCount'),
    diaryView: $('diaryView'),
    libraryView: $('libraryView'),
    diaryStats: $('diaryStats'),
    diaryHero: $('diaryHero'),
    diaryLoading: $('diaryLoading'),
    diaryGrid: $('diaryGrid'),
    diaryEmpty: $('diaryEmpty'),
    diaryEmptyLog: $('diaryEmptyLog'),
    topFour: $('topFour'),
    topFourGrid: $('topFourGrid'),
    profileInsights: $('profileInsights'),
    insightsYear: $('insightsYear'),
    insightsBody: $('insightsBody'),
    downloadYearCard: $('downloadYearCard'),
    listFilters: $('listFilters'),
    diaryGrouping: $('diaryGrouping'),
    diaryGroupingButtons: Array.from(document.querySelectorAll('[data-diary-grouping]')),
    librarySubtitle: $('librarySubtitle'),
    librarySearch: $('librarySearch'),
    libraryLoading: $('libraryLoading'),
    libraryGrid: $('libraryGrid'),
    libraryEmpty: $('libraryEmpty'),
    libraryEmptyTitle: $('libraryEmptyTitle'),
    libraryEmptyText: $('libraryEmptyText'),
    libraryEmptyLog: $('libraryEmptyLog'),
    discoverView: $('discoverView'),
    discoverPoster: $('discoverPoster'),
    discoverSearch: $('discoverSearch'),
    discoverSuggest: $('discoverSuggest'),
    discoverHint: $('discoverHint'),
    discoverLoading: $('discoverLoading'),
    discoverGrid: $('discoverGrid'),
    discoverEmpty: $('discoverEmpty'),
    discoverEmptyTitle: $('discoverEmptyTitle'),
    discoverEmptyText: $('discoverEmptyText'),
    discoverRetry: $('discoverRetry'),
    discoverManual: $('discoverManual'),
    discoverManualQuiet: $('discoverManualQuiet'),
    discoverCatalogNote: $('discoverCatalogNote'),
    wishlistView: $('wishlistView'),
    wishlistSubtitle: $('wishlistSubtitle'),
    wishlistLoading: $('wishlistLoading'),
    wishlistGrid: $('wishlistGrid'),
    wishlistEmpty: $('wishlistEmpty'),
    wishlistEmptyDiscover: $('wishlistEmptyDiscover'),
    shelfFilters: $('shelfFilters'),
    libraryFilters: $('libraryFilters'),
    librarySort: $('librarySort'),
    discoverFeatured: $('discoverFeatured'),
    sidebarUser: $('sidebarUser'),
    sidebarUserAvatar: $('sidebarUserAvatar'),
    sidebarUserName: $('sidebarUserName'),
    sidebarUserMeta: $('sidebarUserMeta'),
    detailOverlay: $('detailOverlay'),
    detailClose: $('detailClose'),
    detailCover: $('detailCover'),
    detailHeroMass: $('detailHeroMass'),
    detailTitle: $('detailTitle'),
    detailMeta: $('detailMeta'),
    detailRating: $('detailRating'),
    detailReview: $('detailReview'),
    detailFacts: $('detailFacts'),
    favoriteEntry: $('favoriteEntry'),
    detailClip: $('detailClip'),
    detailError: $('detailError'),
    detailReadonly: $('detailReadonly'),
    editEntry: $('editEntry'),
    detailEditForm: $('detailEditForm'),
    editRatingDisplay: $('editRatingDisplay'),
    editScoreScale: $('editScoreScale'),
    editRatingNumber: $('editRatingNumber'),
    editFinishedDate: $('editFinishedDate'),
    editReplay: $('editReplay'),
    editHours: $('editHours'),
    editLists: $('editLists'),
    editReview: $('editReview'),
    editClipBox: $('editClipBox'),
    editClipStatus: $('editClipStatus'),
    editClipPath: $('editClipPath'),
    editAttachClipFromPc: $('editAttachClipFromPc'),
    editRemoveClip: $('editRemoveClip'),
    editError: $('editError'),
    cancelEdit: $('cancelEdit'),
    saveEdit: $('saveEdit'),
    deleteEntry: $('deleteEntry'),
    deleteConfirm: $('deleteConfirm'),
    confirmDelete: $('confirmDelete'),
    cancelDelete: $('cancelDelete'),
    logOverlay: $('logOverlay'),
    logForm: $('logForm'),
    logClose: $('logClose'),
    logSubtitle: $('logSubtitle'),
    logKick: $('logKick'),
    logHero: $('logHero'),
    logHeroMass: $('logHeroMass'),
    logHeroTitle: $('logHeading'),
    logHeroMeta: $('logHeroMeta'),
    logSearchNote: $('logSearchNote'),
    logWarn: $('logWarn'),
    logUndo: $('logUndo'),
    logTicks: $('logTicks'),
    ratingUp: $('ratingUp'),
    ratingDown: $('ratingDown'),
    logEleven: $('logEleven'),
    logScoreSec: $('logScoreSec'),
    logDiaryFields: $('logDiaryFields'),
    dateInput: $('dateInput'),
    dateCalendarBtn: $('dateCalendarBtn'),
    datePreview: $('datePreview'),
    statusWarn: $('statusWarn'),
    statusWarnText: $('statusWarnText'),
    statusUndo: $('statusUndo'),
    hoursHint: $('hoursHint'),
    spoilerToggle: $('spoilerToggle'),
    replayToggle: $('replayToggle'),
    logClipPreview: $('logClipPreview'),
    logClipVideo: $('logClipVideo'),
    logClipPlay: $('logClipPlay'),
    logClipTag: $('logClipTag'),
    logClipNone: $('logClipNone'),
    gamePickerToggle: $('gamePickerToggle'),
    gamePickerPanel: $('gamePickerPanel'),
    gameSearch: $('gameSearch'),
    gameResults: $('gameResults'),
    gameTitle: $('gameTitle'),
    platformInput: $('platformInput'),
    platformChoices: $('platformChoices'),
    externalMediaInput: $('externalMediaInput'),
    selectedGameHint: $('selectedGameHint'),
    ratingNumber: $('ratingNumber'),
    finishedDate: $('finishedDate'),
    replayInput: $('replayInput'),
    hoursInput: $('hoursInput'),
    listsInput: $('listsInput'),
    reviewInput: $('reviewInput'),
    clipStatus: $('clipStatus'),
    clipPath: $('clipPath'),
    attachClip: $('attachClip'),
    attachClipFromPc: $('attachClipFromPc'),
    screenshotStatus: $('screenshotStatus'),
    screenshotPath: $('screenshotPath'),
    screenshotPreview: $('screenshotPreview'),
    captureScreenshot: $('captureScreenshot'),
    attachScreenshotFromPc: $('attachScreenshotFromPc'),
    removeScreenshot: $('removeScreenshot'),
    editScreenshotStatus: $('editScreenshotStatus'),
    editScreenshotPath: $('editScreenshotPath'),
    editScreenshotPreview: $('editScreenshotPreview'),
    editCaptureScreenshot: $('editCaptureScreenshot'),
    editAttachScreenshotFromPc: $('editAttachScreenshotFromPc'),
    editRemoveScreenshot: $('editRemoveScreenshot'),
    detailScreenshotWrap: $('detailScreenshotWrap'),
    detailScreenshot: $('detailScreenshot'),
    removeClip: $('removeClip'),
    clipHint: $('clipHint'),
    formError: $('formError'),
    cancelLog: $('cancelLog'),
    saveEntry: $('saveEntry'),
    toastRegion: $('toastRegion'),
    autostartToggle: $('autostartToggle'),
    settingsView: $('settingsView'),
    settingsStatus: $('settingsStatus'),
    settingsNote: $('settingsNote'),
    modalPositionInputs: Array.from(
      document.querySelectorAll('input[name="modalPosition"]')
    ),
    watermarkToggle: $('watermarkToggle'),
    watermarkDuration: $('watermarkDuration'),
    cardAuthor: $('cardAuthor'),
    bufferMinutes: $('bufferMinutes'),
    bufferEstimate: $('bufferEstimate'),
    bufferMinutesText: $('bufferMinutesText'),
    trackGameToggle: $('trackGameToggle'),
    trackDiscordToggle: $('trackDiscordToggle'),
    trackMicToggle: $('trackMicToggle'),
    gameAudioModeInputs: Array.from(
      document.querySelectorAll('input[name="gameAudioMode"]')
    ),
    accentOptions: $('accentOptions'),
    uiScale: $('uiScale'),
    uiScaleValue: $('uiScaleValue'),
    profileView: $('profileView'),
    profileHead: $('profileHead'),
    profileStats: $('profileStats'),
    profileYearEmpty: $('profileYearEmpty'),
    profileRecent: $('profileRecent'),
    profileDiaryGrid: $('profileDiaryGrid'),
    profileDiaryEmpty: $('profileDiaryEmpty'),
    profileEmpty: $('profileEmpty'),
    shareAudienceInputs: Array.from(
      document.querySelectorAll('input[name="shareAudience"]')
    ),
    logStatusInputs: Array.from(
      document.querySelectorAll('input[name="logStatus"]')
    ),
    logAudienceInputs: Array.from(
      document.querySelectorAll('input[name="logAudience"]')
    ),
    statusHint: $('statusHint'),
    clipsDirInput: $('clipsDirInput'),
    clipsDirBrowse: $('clipsDirBrowse'),
    clipsDirDefault: $('clipsDirDefault'),
    settingsStatusText: $('settingsStatusText'),
    audienceRow: $('audienceRow'),
    discordBotRow: $('discordBotRow'),
    accentPreviewName: $('accentPreviewName'),
    hotkeyKeys: $('hotkeyKeys'),
    hotkeyChange: $('hotkeyChange'),
    hotkeyReset: $('hotkeyReset'),
    hotkeyStatus: $('hotkeyStatus'),
    reduceMotionToggle: $('reduceMotionToggle'),
    captureGameToggle: $('captureGameToggle'),
    bufferSegmentInputs: Array.from(
      document.querySelectorAll('input[name="bufferSegment"]')
    ),
    bufferCustomSegment: $('bufferCustomSegment'),
    bufferCustomSegmentText: $('bufferCustomSegmentText'),
    clipsDirOpen: $('clipsDirOpen'),
    clipsStorageUsed: $('clipsStorageUsed'),
    clipsStorageRefresh: $('clipsStorageRefresh'),
    appVersion: $('appVersion'),
    checkUpdates: $('checkUpdates'),
    updateStatus: $('updateStatus'),
    openTerms: $('openTerms'),
    openPrivacy: $('openPrivacy'),
    tabButtons: Array.from(document.querySelectorAll('.tab-button')),
  };

  const tauriCore = () => (window.__TAURI__ && window.__TAURI__.core) || null;
  const isTauri = Boolean(tauriCore() && typeof tauriCore().invoke === 'function');

  const state = {
    view: 'diary',
    entries: [],
    games: [],
    wishlist: [],
    loadingWishlist: false,
    wishlistBusy: new Set(),
    shelfFilter: 'all',
    libraryFilter: 'all',
    librarySort: 'name',
    listFilter: (() => {
      try {
        return localStorage.getItem('hundy.diaryListFilter') || null;
      } catch { return null; }
    })(),
    /* Grouping default is All (Dan, 2026-12-28): no separators
       until the user picks Months/Years. The saved key is only
       ever written on an actual click, so a saved value is a
       real choice and keeps winning over the default. */
    diaryGrouping: (() => {
      try {
        const saved = localStorage.getItem('hundy.diaryGrouping');
        return ['months', 'years', 'all'].includes(saved) ? saved : 'all';
      } catch { return 'all'; }
    })(),
    insightsYear: null,
    profileTab: 'overview',
    loadingEntries: false,
    loadingGames: false,
    capture: { running: false, message: '' },
    captureKnown: false,
    captureLoading: false,
    captureBusy: false,
    autostart: { known: false, enabled: false, busy: false },
    settings: {
      modal_position: 'center',
      watermark_enabled: false,
      watermark_duration_secs: 5,
      clips_dir: null,
      audio_tracks: { game: true, discord: true, mic: true },
      game_audio_mode: 'isolated',
      card_author: 'Player',
      buffer_minutes: 5,
      /* Boot placeholder only: seed from the mirrored accent
         accent.js already painted, never the brand default.
         renderSettings() runs before get_settings lands; a
         hard-coded ultraviolet here repainted the whole app
         (and the opening splash, which reads the accent every
         frame) purple until settings arrived -- the mid-splash
         flash Dan saw on cold start (2026-12-29). */
      accent_color: window.SPAccent ? window.SPAccent.current().id : 'ultraviolet',
      share_audience: 'friends',
      share_audience_asked: false,
      hotkey: 'ctrl+alt+f9',
      ui_scale_percent: 100,
    },
    // Resolved clips folder (picked folder or Videos\Hundy),
    // shown in Settings; settings.clips_dir stays null for default.
    resolvedClipsDir: '',
    settingsKnown: false,
    settingsSeq: 0,
    settingsStatusKind: 'saved',
    runningGame: null,
    selectedGame: null,
    gamePickerOpen: false,
    logMode: 'log',
    editEntryId: null,
    prevGame: null,
    logSearchSeq: 0,
    logSearchTimer: null,
    spoiler: true,
    attachedClip: null,
    attachingClip: false,
    saving: false,
    activeEntry: null,
    deleting: false,
    editingEntry: false,
    editClipPath: null,
    attachedScreenshot: null,
    editScreenshotPath: null,
    editClipLocked: false,
    editAttachingClip: false,
    editSaving: false,
    discover: {
      query: '',
      results: [],
      loading: false,
      error: null,
      catalogError: null,
      searched: false,
      seq: 0,
      timer: null,
      // Popular-now resting state (Steam-style): loaded lazily on the
      // first Discover opening, kept for the session so clearing a
      // search returns to it with no new call. popularStale means the
      // shell served its expired cache because Steam was unreachable.
      popular: [],
      popularLoaded: false,
      popularLoading: false,
      popularError: null,
      popularStale: false,
    },
    lastFocused: null,
  };

  /* ---------------- Tauri bridge ---------------- */

  /* A hung Rust command must never leave a section in "loading"
     forever (2026-12-26). Reads get 15 s; commands that legitimately
     take a while (ffmpeg, file copies, capture start) get 2 min.
     The timeout only abandons the wait — the error surfaces in the
     section that asked, with the existing retry paths. */
  const SLOW_COMMANDS = new Set([
    'save_clip', 'prepare_share_clip', 'trim_clip', 'apply_watermark',
    'save_entry_background', 'attach_clip_file', 'attach_screenshot_file',
    'capture_screenshot', 'start_capture', 'stop_capture',
  ]);
  const MEDIUM_COMMANDS = new Set([
    'search_store_games', 'popular_store_games', 'store_page',
    'list_installed_games',
  ]);

  async function invoke(command, args) {
    const core = tauriCore();
    if (!core || typeof core.invoke !== 'function') {
      throw new Error(
        'Hundy needs the desktop app for this. Open Hundy on your PC instead of the browser.'
      );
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

  function fileSrc(path) {
    const core = tauriCore();
    if (core && typeof core.convertFileSrc === 'function') {
      try {
        return core.convertFileSrc(path);
      } catch (err) {
        return '';
      }
    }
    return '';
  }

  function errorMessage(err) {
    if (!err) return 'Something went wrong.';
    if (typeof err === 'string') return err;
    if (err instanceof Error && err.message) return err.message;
    if (typeof err.message === 'string' && err.message) return err.message;
    return 'Something went wrong.';
  }

  /* ---------------- Small helpers ---------------- */

  function showError(message) {
    els.errorText.textContent = message;
    els.errorBanner.hidden = false;
  }

  function clearError() {
    els.errorBanner.hidden = true;
    els.errorText.textContent = '';
  }

  function showToast(message, kind) {
    const toast = document.createElement('div');
    toast.className = 'toast' + (kind ? ' is-' + kind : '');
    /* Mono kicker + message (design system, Toast): the kicker
       names the kind in words, so state never rides on the bar
       colour alone. */
    const kicker = document.createElement('span');
    kicker.className = 'toast-kicker';
    kicker.textContent = kind === 'celebrate' ? 'Kept'
      : kind === 'warning' ? 'Heads up'
      : kind === 'error' ? 'Error' : 'Hundy';
    const body = document.createElement('span');
    body.textContent = message;
    toast.append(kicker, body);
    els.toastRegion.appendChild(toast);
    // Exit is the inverse of the entrance (140ms in editorial.css),
    // never a one-frame vanish.
    window.setTimeout(() => {
      toast.classList.add('is-leaving');
      window.setTimeout(() => toast.remove(), 160);
    }, 4600);
  }

  function clampRating(value) {
    const num = Number(value);
    if (!Number.isFinite(num)) return null;
    // Above 10 there is only 11: nothing in between.
    if (num > 10) return num >= 10.5 ? 11 : 10;
    return Math.round(Math.max(0, num) * 10) / 10;
  }

  function formatRating(value) {
    const rating = clampRating(value);
    return rating === null ? '—' : rating >= 10 ? String(rating) : rating.toFixed(1);
  }

  function ratingTierClass(value) {
    const rating = clampRating(value);
    if (rating === null) return '';
    if (rating < 5) return 'tier-low';
    if (rating < 7) return 'tier-mid';
    return '';
  }

  function parseDate(value) {
    if (value === null || value === undefined || value === '') return null;
    if (typeof value === 'number' || /^\d+(\.\d+)?$/.test(String(value).trim())) {
      const num = Number(value);
      if (!Number.isFinite(num)) return null;
      const ms = num < 1e12 ? num * 1000 : num;
      const date = new Date(ms);
      return Number.isNaN(date.getTime()) ? null : date;
    }
    let text = String(value).trim();
    // SQLite-style "YYYY-MM-DD HH:MM:SS" -> ISO-ish so every webview parses it.
    if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}/.test(text)) text = text.replace(' ', 'T');
    const date = new Date(text);
    return Number.isNaN(date.getTime()) ? null : date;
  }

  function formatDate(value) {
    const date = parseDate(value);
    if (!date) {
      return typeof value === 'string' && value.trim() ? value.trim() : 'Date unknown';
    }
    return new Intl.DateTimeFormat(window.SPI18n ? window.SPI18n.locale() : 'en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }).format(date);
  }

  /* Profile meta (Dan, 2026-12-29): platform symbol (black and
     white) + date only. No "clip saved" -- the clip speaks for
     itself where it plays. */
  function platformDateMeta(entry, className) {
    const meta = document.createElement('span');
    meta.className = className;
    if (window.SPPlatform) {
      meta.appendChild(window.SPPlatform.mark(entry.platform, entry));
    }
    const date = document.createElement('span');
    date.className = 'platform-date';
    /* Top 10 columns are narrow: "28 jan 2024" fits the column,
       "28 de jan. de 2024" painted over the neighbour (Dan's
       print, 2026-12-29). Recent rows keep the full date. */
    const parsed = parseDate(entry.finished_at);
    if (parsed && className.includes('top10-meta')) {
      const parts = new Intl.DateTimeFormat(
        window.SPI18n ? window.SPI18n.locale() : 'en-US',
        { month: 'short', day: 'numeric', year: 'numeric' }
      ).formatToParts(parsed);
      const pick = (type) =>
        (parts.find((p) => p.type === type) || {}).value || '';
      const pt = window.SPI18n && window.SPI18n.current() === 'pt-BR';
      date.textContent = pt
        ? pick('day') + ' ' + pick('month').replace(/\.$/, '') +
          ' ' + pick('year')
        : pick('month') + ' ' + pick('day') + ', ' + pick('year');
      date.title = formatDate(entry.finished_at);
    } else {
      date.textContent = formatDate(entry.finished_at);
    }
    meta.appendChild(date);
    return meta;
  }

  function fileName(path) {
    if (!path) return '';
    const parts = String(path).split(/[\\/]/);
    return parts[parts.length - 1] || String(path);
  }

  function bufferMinutes() {
    const value = Math.round(Number(state.settings.buffer_minutes));
    return Number.isFinite(value) ? Math.min(30, Math.max(1, value)) : 5;
  }

  function bufferLabel(minutes) {
    const value = minutes === undefined ? bufferMinutes() : minutes;
    return value + (value === 1 ? ' minute' : ' minutes');
  }

  // Disk estimate for the ring buffer. Mirrors the core's encoder
  // assumptions: typical ~10 Mbit/s video + ~0.45 Mbit/s for the
  // three audio layers, hard cap 16 Mbit/s video. An estimate for
  // the Settings copy, not a promise about a given scene.
  function bufferDiskEstimate(minutes) {
    const format = (bytes) => {
      const mb = bytes / 1e6;
      if (mb >= 1000) return (mb / 1000).toFixed(1) + ' GB';
      return Math.round(mb / 10) * 10 + ' MB';
    };
    const secs = minutes * 60;
    return {
      typical: format((10_448_000 * secs) / 8),
      max: format((16_448_000 * secs) / 8),
    };
  }

  // Native video picker via tauri-plugin-dialog (dialog:allow-open
  // is already in the capabilities), then the shell copies the file
  // into the clips folder via attach_clip_file and returns the
  // final path. Resolves null when the user cancels the picker.
  async function pickClipFromPc() {
    const dialog = window.__TAURI__ && window.__TAURI__.dialog;
    if (!dialog || typeof dialog.open !== 'function') {
      throw new Error(
        'Attaching a clip from this PC needs the desktop app.'
      );
    }
    const picked = await dialog.open({
      title: 'Attach a clip',
      multiple: false,
      directory: false,
      filters: [{
        name: 'Video',
        extensions: ['mp4', 'mkv', 'mov', 'webm', 'avi', 'm4v'],
      }],
    });
    const sourcePath = Array.isArray(picked) ? picked[0] : picked;
    if (!sourcePath || typeof sourcePath !== 'string') return null;
    const finalPath = await invoke('attach_clip_file', { sourcePath });
    if (typeof finalPath !== 'string' || !finalPath.trim()) {
      throw new Error('The clip file could not be attached.');
    }
    return finalPath;
  }

  async function pickScreenshotFromPc() {
    const dialog = window.__TAURI__ && window.__TAURI__.dialog;
    if (!dialog || typeof dialog.open !== 'function') {
      throw new Error('Attaching an image from this PC needs the desktop app.');
    }
    const picked = await dialog.open({
      title: 'Attach a screenshot',
      multiple: false,
      directory: false,
      filters: [{ name: 'Image', extensions: ['png', 'jpg', 'jpeg', 'webp'] }],
    });
    const sourcePath = Array.isArray(picked) ? picked[0] : picked;
    if (!sourcePath || typeof sourcePath !== 'string') return null;
    const finalPath = await invoke('attach_screenshot_file', { sourcePath });
    if (typeof finalPath !== 'string' || !finalPath.trim()) {
      throw new Error('The image could not be attached.');
    }
    return finalPath;
  }

  /* Screenshot UI shared by log + edit: status line, file name,
     preview, remove. Capture reads the replay buffer's last
     frame; attach copies an image from the PC. */
  function paintScreenshot(kind) {
    const isEdit = kind === 'edit';
    const path = isEdit ? state.editScreenshotPath : state.attachedScreenshot;
    const status = isEdit ? els.editScreenshotStatus : els.screenshotStatus;
    const name = isEdit ? els.editScreenshotPath : els.screenshotPath;
    const preview = isEdit ? els.editScreenshotPreview : els.screenshotPreview;
    const remove = isEdit ? els.editRemoveScreenshot : els.removeScreenshot;
    if (!status) return;
    status.textContent = path ? 'Screenshot attached.' : 'No screenshot.';
    name.textContent = path ? fileName(path) : '';
    name.title = path || '';
    if (path) { preview.src = fileSrc(path); preview.hidden = false; }
    else { preview.removeAttribute('src'); preview.hidden = true; }
    remove.hidden = !path;
  }

  async function captureScreenshotInto(kind) {
    try {
      const path = await invoke('capture_screenshot');
      if (!path) {
        showToast('No screenshot yet — Capture Game is not recording, or nothing has been recorded yet. Start recording or attach an image.');
        return;
      }
      if (kind === 'edit') state.editScreenshotPath = path;
      else state.attachedScreenshot = path;
      paintScreenshot(kind);
    } catch (err) {
      showToast('Screenshot failed: ' + errorMessage(err));
    }
  }

  async function attachScreenshotInto(kind) {
    try {
      const path = await pickScreenshotFromPc();
      if (!path) return;
      if (kind === 'edit') state.editScreenshotPath = path;
      else state.attachedScreenshot = path;
      paintScreenshot(kind);
    } catch (err) {
      showToast('Could not attach the image: ' + errorMessage(err));
    }
  }

  /* Remote art only from the CDNs the CSP already allows. A
     cover_url is user/sync/catalog data: without this, a poisoned
     row could point <img> at an arbitrary tracker (browser
     preview has no CSP) or at asset:/data: local-image tricks.
     Local paths stay allowed only in the Steam librarycache
     shape the backend itself produces — a synced row naming
     C:\\Users\\...\\photo.jpg must never render. */
  const COVER_HOSTS = ['cdn.cloudflare.steamstatic.com',
    'shared.akamai.steamstatic.com', 'images.igdb.com', 'i.ytimg.com'];
  function okRemoteImage(url, hosts) {
    try {
      const parsed = new URL(String(url));
      return parsed.protocol === 'https:' && hosts.includes(parsed.hostname)
        ? parsed.href : null;
    } catch { return null; }
  }
  function coverSrc(url) {
    if (!url) return null;
    const text = String(url).trim();
    if (!text) return null;
    if (/^[a-zA-Z]:[\\/]/.test(text) || text.startsWith('\\\\') || text.startsWith('/')) {
      return /[\\/]appcache[\\/]librarycache[\\/]/i.test(text)
        ? fileSrc(text) : null;
    }
    return okRemoteImage(text, COVER_HOSTS);
  }

  // Cover-art fallback chain, best first. Mirrors cover_urls() in
  // hundy-core: not every game has the portrait library capsule, so
  // the UI walks down to landscape art before giving up to the designed
  // placeholder. A cover is never a broken-image square.
  const COVER_FILES = [
    'library_600x900_2x.jpg',
    'library_600x900.jpg',
    'header.jpg',
    'capsule_616x353.jpg',
    'capsule_231x87.jpg',
  ];

  /* Wide banner art for hero backgrounds (Dan, 2026-12-28):
     the hero mass is a poster background, so it wants the
     game's landscape banner, never the portrait card stretched
     or zoom-cropped to fill it ("tentar pegar banner e n card
     do jogo em hero"). Guessed canonical files, best first;
     exact payload art is ranked into the same order below. */
  const BANNER_FILES = [
    'library_hero_2x.jpg',
    'library_hero.jpg',
    'hero_capsule_2x.jpg',
    'hero_capsule.jpg',
    'capsule_616x353.jpg',
    'header.jpg',
  ];

  /* Rank a Steam asset URL as hero banner art, or null when it
     is not banner-shaped. The filename decides, never a loose
     /capsule/ match: library_capsule* is the PORTRAIT card and
     classifying it as landscape is what stretched the Discover
     hero (Dan, 2026-12-28). Tiny capsules (231x87) are wide
     but far too small to fill a poster, so they rank null too
     and the hero degrades to the contained portrait / solid
     mass instead of a blurry blow-up. */
  function bannerRank(url) {
    const file = String(url || '').split(/[?#]/)[0].split('/').pop().toLowerCase();
    if (/library_hero_2x/.test(file)) return 0;
    if (/library_hero/.test(file)) return 1;
    if (/hero_capsule_2x/.test(file)) return 2;
    if (/hero_capsule/.test(file)) return 3;
    if (/main_capsule_2x|capsule_1232x706/.test(file)) return 4;
    if (/main_capsule|capsule_616x353/.test(file)) return 5;
    if (/header_2x|capsule_920x430/.test(file)) return 6;
    if (/^header\.|capsule_460x215/.test(file)) return 7;
    return null;
  }

  function steamAppId(url, appid) {
    let id = appid === null || appid === undefined ? null : String(appid);
    if (!id && url) {
      const match = String(url).match(/steam\/apps\/(\d+)\//);
      if (match) id = match[1];
    }
    return id && /^\d+$/.test(id) ? id : null;
  }

  function steamArtBases(url, id) {
    const bases = [
      'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/' + id + '/',
      'https://cdn.cloudflare.steamstatic.com/steam/apps/' + id + '/',
    ];
    const payloadBase = url
      ? String(url).match(new RegExp(
          '^(https://(?:cdn\\.cloudflare\\.steamstatic\\.com|' +
          'shared\\.akamai\\.steamstatic\\.com)[^?#]*/steam/apps/' + id + '/)'))
      : null;
    if (payloadBase && !bases.includes(payloadBase[1])) bases.unshift(payloadBase[1]);
    return bases;
  }

  /* Ordered hero BANNER candidates for an entry, best first:
     explicit wide art stored with the entry (IGDB artwork /
     screenshot at t_1080p), then exact payload banner art and
     guessed canonical banner files interleaved by rank (exact
     before guessed at the same rank -- for hash-folder games
     only the exact URLs resolve; for older games the guessed
     library_hero outranks an exact small capsule). Portrait
     art NEVER enters this chain: it lives in heroPortraitChain
     and is shown contained, not stretched. Empty chain (or
     every candidate 404ing) degrades in buildHeroMass. */
  function heroArtChain(entry) {
    const ranked = [];
    const push = (candidate, rank, exact) => {
      const src = candidate ? coverSrc(candidate) : null;
      if (src && rank !== null && !ranked.some((r) => r.src === src)) {
        ranked.push({ src, rank, exact: exact ? 0 : 1, order: ranked.length });
      }
    };
    const wide = [entry.banner_url, entry.artwork_url, entry.hero_url];
    wide.forEach((candidate, i) => {
      if (candidate && /images\.igdb\.com/.test(candidate)) {
        push(String(candidate).replace(/\/t_[^/]+\//, '/t_1080p/'), -10 + i, true);
      }
      push(candidate, -10 + i, true);
    });
    const artUrl = entry.cover_url || entry.screenshot_path;
    const exact = Array.isArray(entry.cover_urls) ? entry.cover_urls : [];
    exact.forEach((u) => push(u, bannerRank(u), true));
    push(artUrl, bannerRank(artUrl), true);
    const id = steamAppId(artUrl, entry.appid);
    if (id) {
      const bases = steamArtBases(artUrl, id);
      BANNER_FILES.forEach((file, rank) => {
        /* Guessed ranks mirror bannerRank's scale: the two
           hero files, the two hero capsules, then the wide
           capsule and header at their exact-art ranks. */
        const fileRank = [0, 1, 2, 3, 5, 7][rank];
        for (const base of bases) push(base + file, fileRank, false);
      });
    }
    return ranked
      .sort((a, b) => a.rank - b.rank || a.exact - b.exact || a.order - b.order)
      .map((r) => r.src);
  }

  /* Portrait fallback for heroes with no banner art: the card
     itself, shown CONTAINED on the mass (never stretched to
     fill it), then the solid accent mass + cut initial. */
  function heroPortraitChain(entry) {
    const chain = [];
    const push = (candidate) => {
      const src = candidate ? coverSrc(candidate) : null;
      /* Tiny wide capsules are neither banner nor card: too
         small to show at poster scale in any fit. */
      if (src && bannerRank(candidate) === null &&
          !/capsule_231x87|small_capsule/.test(String(candidate)) &&
          !chain.includes(src)) {
        chain.push(src);
      }
    };
    const artUrl = entry.cover_url || entry.screenshot_path;
    const exact = Array.isArray(entry.cover_urls) ? entry.cover_urls : [];
    exact.forEach(push);
    const igdbUpgrade = artUrl && /images\.igdb\.com/.test(artUrl)
      ? [String(artUrl).replace(/\/t_[^/]+\//, '/t_1080p/')]
      : undefined;
    coverChain(artUrl, entry.appid, igdbUpgrade).forEach(push);
    return chain;
  }

  function coverChain(url, appid, coverUrls) {
    let id = appid === null || appid === undefined ? null : String(appid);
    if (!id && url) {
      const match = String(url).match(/steam\/apps\/(\d+)\//);
      if (match) id = match[1];
    }
    if (id && /^\d+$/.test(id)) {
      // Newer games only have art on the store_item_assets host (the
      // tiny_image host); older ones only on the legacy CDN. Interleave
      // per file so portrait art on either host beats landscape on the
      // other. Mirrors cover_urls() in hundy-core.
      const bases = [
        'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/' + id + '/',
        'https://cdn.cloudflare.steamstatic.com/steam/apps/' + id + '/',
      ];
      // If the payload URL itself carries an asset base for this appid,
      // trust it first — it survives future host migrations.
      const payloadBase = url
        ? String(url).match(new RegExp(
            '^(https://(?:cdn\\.cloudflare\\.steamstatic\\.com|' +
            'shared\\.akamai\\.steamstatic\\.com)[^?#]*/steam/apps/' + id + '/)'))
        : null;
      if (payloadBase && !bases.includes(payloadBase[1])) bases.unshift(payloadBase[1]);
      const chain = [];
      const push = (candidate) => {
        const src = coverSrc(candidate);
        if (src && !chain.includes(src)) chain.push(src);
      };
      // Backend candidates come first: they carry exact art — the
      // local Steam cache file and the GetItems library_capsule URLs
      // (hash folders included) — while every path guessed below
      // 404s for newer games. Guesses stay as fallback for entries
      // persisted before exact covers existed.
      if (Array.isArray(coverUrls)) coverUrls.forEach(push);
      for (const file of COVER_FILES) {
        for (const base of bases) push(base + file);
      }
      push(url);
      return chain;
    }
    // No appid: explicit candidates first (e.g. the hero's IGDB
    // t_1080p upgrade), then the payload URL as fallback.
    const chain = [];
    if (Array.isArray(coverUrls)) {
      for (const candidate of coverUrls) {
        const src = coverSrc(candidate);
        if (src && !chain.includes(src)) chain.push(src);
      }
    }
    const src = coverSrc(url);
    if (src && !chain.includes(src)) chain.push(src);
    return chain;
  }

  /* options.fullRes: background art (the Diary hero mass) must
     never be swapped for the 300px WebP thumbnail the cover cache
     hands out -- stretched over the whole mass that reads as blur
     (Dan, 2026-12-27). Full-res covers load eager and keep the
     chain's best URL (banner art first for the hero). */
  function createCover(url, name, className, appid, coverUrls, options) {
    const fullRes = !!(options && options.fullRes);
    const cover = document.createElement('span');
    cover.className = className || 'cover';

    const label = (name || 'Untitled game').trim() || 'Untitled game';
    let hash = 0;
    for (let i = 0; i < label.length; i += 1) {
      hash = (hash * 31 + label.charCodeAt(i)) >>> 0;
    }
    cover.style.setProperty('--cover-hue', String(hash % 360));

    // Designed placeholder underneath: monogram + full title on a
    // per-game gradient. It is what shows while art loads and what
    // remains when Steam has no art at any size.
    const fallback = document.createElement('span');
    fallback.className = 'cover-fallback';
    fallback.setAttribute('aria-hidden', 'true');
    const monogram = document.createElement('span');
    monogram.className = 'cover-monogram';
    const initial = label.match(/\p{L}/u);
    monogram.textContent = initial ? initial[0].toUpperCase() : '?';
    const fallbackTitle = document.createElement('span');
    fallbackTitle.className = 'cover-fallback-title';
    fallbackTitle.textContent = label;
    fallback.appendChild(monogram);
    fallback.appendChild(fallbackTitle);
    cover.appendChild(fallback);

    /* options.chain: caller-ordered candidates (the hero's
       banner-first chain). Sanitized and deduped here so no
       caller can smuggle an off-allowlist URL into <img>. */
    const chain = Array.isArray(options && options.chain)
      ? [...new Set(options.chain.map((c) => coverSrc(c)).filter(Boolean))]
      : coverChain(url, appid, coverUrls);
    if (chain.length) {
      const img = document.createElement('img');
      img.alt = '';
      img.loading = fullRes ? 'eager' : 'lazy';
      if (fullRes) img.fetchPriority = 'high';
      img.decoding = 'async';
      let index = 0;
      img.addEventListener('load', () => {
        cover.classList.add('has-art');
        // Best-effort WebP thumbnail cache for next launch (offline,
        // fast shelf/diary). Remote http(s) art only; never blocks.
        if (/^https:\/\//.test(chain[index])) {
          window.SPCoverCache?.put?.(chain[index]);
        }
      });
      img.addEventListener('error', () => {
        index += 1;
        if (index < chain.length) {
          img.src = chain[index];
        } else {
          img.remove();
          cover.classList.add('no-art');
        }
      });
      img.src = chain[0];
      // Swap in the cached WebP thumbnail when we already have one.
      // get() is cache-only: resolve() fetched + downscaled every
      // cover on render, defeating loading=lazy and making grids
      // (Discover above all) pay 40 network jobs up front. The
      // load handler above puts() what actually displayed.
      // Never for full-res background art: the thumbnail is 300px.
      if (!fullRes && /^https:\/\//.test(chain[0])) {
        window.SPCoverCache?.get?.(chain[0]).then((cached) => {
          if (cached && cached !== chain[0] && img.isConnected) img.src = cached;
        }).catch(() => {});
      }
      cover.appendChild(img);
    } else {
      cover.classList.add('no-art');
    }
    return cover;
  }

  /* Prefetch before the click (Dan, 2026-12-29): covers and
     banners for what is visible, then what is probable -- the
     next grid rows, the other screens, search results, and on
     hover/focus the exact game about to open. One candidate per
     game (the chain head, exact art first), never the whole
     fallback chain: guessing URLs in bulk is 404 spam. The
     queue, bounds and idle scheduling live in cover-cache.js. */
  function prefetchArt(games, options) {
    const cache = window.SPCoverCache;
    if (!cache?.prefetch || !Array.isArray(games)) return;
    const opts = options || {};
    const limit = opts.limit || 24;
    const priority = opts.priority ?? 1;
    const items = [];
    games.slice(0, limit).forEach((game, i) => {
      if (!game) return;
      const appid = game.steam_appid ?? game.appid ?? null;
      const cover = coverSrc(game.cover_url) ||
        coverChain(game.cover_url, appid, game.cover_urls)[0];
      if (cover) items.push({ url: cover, kind: 'cover', priority });
      if (opts.banners && i < (opts.bannerLimit || 6)) {
        const banner = heroArtChain({ ...game, appid })[0];
        if (banner && banner !== cover) {
          items.push({ url: banner, kind: 'banner', priority });
        }
      }
    });
    if (items.length) cache.prefetch(items);
  }
  window.SPPrefetchArt = prefetchArt;

  function isSameGame(a, b) {
    if (!a || !b) return false;
    /* Unified identity, Steam preferred (Dan, 2026-12-29): a
       Steam appid match wins, then IGDB, then name+cover. */
    const as = a.steam_appid ?? a.appid, bs = b.steam_appid ?? b.appid;
    if (as !== null && as !== undefined &&
        bs !== null && bs !== undefined) {
      return String(as) === String(bs);
    }
    const ai = Number(a.igdb_id), bi = Number(b.igdb_id);
    if (Number.isInteger(ai) && ai > 0 && Number.isInteger(bi) && bi > 0) {
      return ai === bi;
    }
    return (a.name || '') === (b.name || '') &&
      (a.cover_url || null) === (b.cover_url || null);
  }

  /* ---------------- Diary ---------------- */

  function sortEntries() {
    state.entries = state.entries
      .map((entry, index) => ({ entry, index, time: (parseDate(entry.finished_at) || new Date(0)).getTime() }))
      .sort((a, b) => (b.time - a.time) || (a.index - b.index))
      .map((item) => item.entry);
  }

  // Clip lifecycle from the core: 'processing' while the
  // background job adjusts the clip, 'failed' when a step failed
  // or was interrupted (best clip kept), 'ready' otherwise.
  // Entries saved before the field existed read as ready.
  function entryStatus(entry) {
    return entry && (entry.status === 'processing' || entry.status === 'failed')
      ? entry.status
      : 'ready';
  }

  // Custom lists are labels on entries (Letterboxd shelves-lite):
  // typed comma-separated, stored sanitized by the core.
  function parseListsInput(value) {
    return String(value || '').split(',').map((x) => x.trim()).filter(Boolean);
  }
  function entryLists(entry) {
    return Array.isArray(entry.lists) ? entry.lists : [];
  }
  function parseHoursInput(value) {
    const text = String(value ?? '').trim();
    if (!text) return null;
    const hours = Number(text);
    return Number.isFinite(hours) && hours > 0 ? hours : NaN;
  }
  function formatHours(hours) {
    const h = Number(hours);
    if (!Number.isFinite(h) || h <= 0) return '';
    return (Number.isInteger(h) ? String(h) : h.toFixed(1)) + 'h';
  }

  function createEntryCard(entry, options) {
    const name = entry.game_name || 'Untitled game';
    const status = entryStatus(entry);
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'card' + (status !== 'ready' ? ' is-' + status : '');
    card.setAttribute(
      'aria-label',
      'View ' + name + ', rated ' + formatRating(entry.rating) + ' out of 10' +
        (status === 'processing' ? ', clip processing' : '') +
        (status === 'failed' ? ', clip processing failed' : '')
    );

    const wrap = document.createElement('span');
    wrap.className = 'cover-wrap';
    wrap.appendChild(createCover(entry.cover_url || entry.screenshot_path, name, undefined, entry.appid));

    const badge = document.createElement('span');
    badge.className = 'rating-badge ' + ratingTierClass(entry.rating);
    badge.textContent = formatRating(entry.rating);
    wrap.appendChild(badge);

    if (status !== 'ready') {
      const chip = document.createElement('span');
      chip.className = 'status-chip is-' + status;
      if (status === 'processing') {
        const spinner = document.createElement('span');
        spinner.className = 'status-spinner';
        spinner.setAttribute('aria-hidden', 'true');
        chip.appendChild(spinner);
        chip.appendChild(document.createTextNode('Processing'));
      } else {
        chip.textContent = 'Clip issue';
      }
      wrap.appendChild(chip);
    }

    if (entry.favorite && !(options && options.hideFavoriteChip)) {
      const chip = document.createElement('span');
      chip.className = 'favorite-chip';
      const rank = favoriteEntries().findIndex((e) => e.id === entry.id);
      chip.textContent = rank >= 0 ? '#' + (rank + 1) : 'Top 10';
      chip.setAttribute('aria-label', rank >= 0
        ? 'Top 10 position ' + (rank + 1) : 'Pinned to Top 10');
      wrap.appendChild(chip);
    }
    if (entry.replay) {
      const chip = document.createElement('span');
      chip.className = 'replay-chip';
      chip.textContent = 'Replay';
      wrap.appendChild(chip);
    }

    const overlay = document.createElement('span');
    overlay.className = 'card-overlay';
    overlay.setAttribute('aria-hidden', 'true');
    /* One score only: the notch badge (signature, works without
       a mouse). Hover carries what the card cannot fit: full
       title, date, hours, and the action. */
    const overlayTitle = document.createElement('span');
    overlayTitle.className = 'card-overlay-title';
    overlayTitle.textContent = name;
    const overlayMeta = document.createElement('span');
    overlayMeta.className = 'card-overlay-meta';
    overlayMeta.textContent = formatDate(entry.finished_at) +
      (formatHours(entry.hours_played) ? ' · ' + formatHours(entry.hours_played) : '');
    const overlayAction = document.createElement('span');
    overlayAction.className = 'card-overlay-action';
    overlayAction.textContent = status === 'processing'
      ? 'View entry · processing'
      : entry.clip_path ? 'View entry · clip' : entry.screenshot_path ? 'View entry · screenshot' : 'View entry';
    overlay.appendChild(overlayTitle);
    overlay.appendChild(overlayMeta);
    overlay.appendChild(overlayAction);
    wrap.appendChild(overlay);
    card.appendChild(wrap);

    const title = document.createElement('span');
    title.className = 'card-name';
    title.textContent = name;
    card.appendChild(title);

    const meta = document.createElement('span');
    meta.className = 'card-meta';
    meta.textContent = formatDate(entry.finished_at) +
      (formatHours(entry.hours_played) ? ' · ' + formatHours(entry.hours_played) : '') +
      (status === 'processing'
        ? ' · processing clip…'
        : status === 'failed'
          ? ' · clip processing failed'
          : entry.clip_path ? ' · clip attached' : entry.screenshot_path ? ' · screenshot' : '');
    card.appendChild(meta);

    card.addEventListener('click', () => openDetail(entry));
    /* Intent: the detail hero banner loads while the pointer is
       still travelling to the click. */
    const intent = () => prefetchArt([entry],
      { priority: 3, banners: true, bannerLimit: 1 });
    card.addEventListener('pointerenter', intent);
    card.addEventListener('focus', intent);
    return card;
  }

  /* Year insights (Letterboxd Year in Review + Wrapped, computed
     locally from entries the user already logged — no new data). */
  function diaryYears() {
    const years = new Set();
    state.entries.forEach((e) => {
      const d = parseDate(e.finished_at);
      if (d) years.add(d.getFullYear());
    });
    return [...years].sort((a, b) => b - a);
  }

  function yearStats(year) {
    const entries = state.entries.filter((e) => {
      const d = parseDate(e.finished_at);
      return d && d.getFullYear() === year;
    });
    const ratings = entries.map((e) => clampRating(e.rating)).filter((r) => r !== null);
    const months = Array(12).fill(0);
    const monthEntries = Array.from({ length: 12 }, () => []);
    entries.forEach((e) => { const m = parseDate(e.finished_at).getMonth(); months[m] += 1; monthEntries[m].push(e); });
    const busiest = months.indexOf(Math.max(...months));
    const distribution = Array(12).fill(0); // buckets 0..10 + 11
    ratings.forEach((r) => { distribution[r >= 11 ? 11 : Math.floor(r)] += 1; });
    const top = [...entries].sort((a, b) => b.rating - a.rating)[0] || null;
    return {
      year,
      entries,
      count: entries.length,
      average: ratings.length ? ratings.reduce((a, b) => a + b, 0) / ratings.length : null,
      clips: entries.filter((e) => e.clip_path).length,
      replays: entries.filter((e) => e.replay).length,
      hours: entries.reduce((sum, e) => sum + (Number(e.hours_played) || 0), 0),
      hoursKnown: entries.filter((e) => Number(e.hours_played) > 0).length,
      busiestMonth: entries.length ? busiest : null,
      busiestCount: entries.length ? months[busiest] : 0,
      distribution,
      months,
      monthEntries,
      top,
    };
  }

  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const monthLabel = (i) => window.SPI18n ? window.SPI18n.monthName(i) : MONTHS[i];

  function renderInsights() {
    const years = diaryYears();
    if (!years.length || !els.profileInsights) {
      if (els.profileInsights) els.profileInsights.hidden = true;
      return;
    }
    if (!years.includes(state.insightsYear)) state.insightsYear = years[0];
    els.insightsYear.textContent = '';
    years.forEach((y) => {
      const opt = document.createElement('option');
      opt.value = String(y); opt.textContent = String(y);
      opt.selected = y === state.insightsYear;
      els.insightsYear.appendChild(opt);
    });
    const st = yearStats(state.insightsYear);
    els.profileInsights.hidden = false;
    els.insightsBody.textContent = '';
    const title = $('insightsTitle');
    if (title) title.textContent = st.year + ' in endings';

    /* Endings per month as stacked squares, faithful to the
       approved prototype: one square per finished game, bone
       for a finish, accent for a 9-or-better, surface tick for
       an empty month. Legend under the columns, count and
       average at the right. No y-axis, no gridlines. */
    const months = st.months;
    const peak = Math.max(...months, 0);
    const chart = document.createElement('div');
    chart.className = 'insight-chart';
    chart.setAttribute('role', 'img');
    chart.setAttribute('aria-label', st.count + ' endings in ' + st.year +
      (peak ? ', peak of ' + peak + ' in ' + monthLabel(st.busiestMonth) : ''));
    const cols = document.createElement('div');
    cols.className = 'chart-cols';
    months.forEach((n, i) => {
      const col = document.createElement('div');
      col.className = 'chart-col' + (n === 0 ? ' is-empty' : '');
      const stack = document.createElement('div');
      stack.className = 'chart-stack';
      if (n) {
        [...st.monthEntries[i]]
          .sort((a, b) => Number(a.rating || 0) - Number(b.rating || 0))
          .forEach((e) => {
            const sq = document.createElement('span');
            sq.className = 'chart-square' +
              (Number(e.rating) >= 9 ? ' is-nine' : '');
            stack.appendChild(sq);
          });
      } else {
        const tick = document.createElement('span');
        tick.className = 'chart-square is-empty';
        stack.appendChild(tick);
      }
      const label = document.createElement('span');
      label.className = 'chart-month';
      label.textContent = monthLabel(i).slice(0, 3);
      col.append(stack, label);
      cols.appendChild(col);
    });
    chart.appendChild(cols);
    const legend = document.createElement('div');
    legend.className = 'chart-legend';
    const legendItem = (cls, text) => {
      const item = document.createElement('span');
      const sw = document.createElement('span');
      sw.className = 'chart-swatch ' + cls;
      item.append(sw, document.createTextNode(text));
      return item;
    };
    const legendMeta = document.createElement('span');
    legendMeta.className = 'chart-legend-meta';
    legendMeta.textContent = st.count + (st.count === 1 ? ' ending' : ' endings') +
      ' · average ' + (st.average === null ? '—' : st.average.toFixed(1));
    legend.append(legendItem('', 'Finished'),
      legendItem('is-nine', 'Score 9 or more'), legendMeta);
    chart.appendChild(legend);
    els.insightsBody.appendChild(chart);
  }

  /* Shareable year card (Wrapped-style): drawn on a local canvas,
     saved as PNG by the user. Nothing is uploaded. */
  async function downloadYearCard() {
    const st = yearStats(state.insightsYear || new Date().getFullYear());
    /* Canvas does not wait for webfonts: without this the card
       could bake the fallback face if Anton had not loaded yet
       (it only loads when a display face first paints). */
    try {
      await Promise.all([
        document.fonts.load('400 92px Anton'),
        document.fonts.load('400 40px Inter'),
      ]);
    } catch (_) { /* fallback faces still draw a valid card */ }
    const canvas = document.createElement('canvas');
    canvas.width = 1080; canvas.height = 1350;
    const ctx = canvas.getContext('2d');
    /* Editorial year card: outlined wordmark over a poster year
       in the chosen accent, mono annotations, blueprint grid as
       seasoning, small barcode ticket at the foot. */
    ctx.fillStyle = '#050807'; ctx.fillRect(0, 0, 1080, 1350);
    ctx.strokeStyle = 'rgb(244 242 236 / .035)'; ctx.lineWidth = 1;
    ctx.beginPath();
    for (let gx = 54; gx < 1080; gx += 54) { ctx.moveTo(gx + .5, 0); ctx.lineTo(gx + .5, 1350); }
    for (let gy = 54; gy < 1350; gy += 54) { ctx.moveTo(0, gy + .5); ctx.lineTo(1080, gy + .5); }
    ctx.stroke();
    ctx.fillStyle = '#7e877f';
    ctx.font = '400 36px ui-monospace, Consolas, monospace';
    ctx.fillText('+', 36, 60);
    ctx.fillText('+', 1012, 60);
    ctx.fillText('+', 36, 1326);
    ctx.fillText('+', 1012, 1326);
    ctx.fillStyle = window.SPAccent.current().hex; ctx.fillRect(0, 0, 1080, 14);
    ctx.strokeStyle = '#f4f2ec'; ctx.lineWidth = 2;
    ctx.font = '400 92px Anton, Inter, sans-serif';
    ctx.strokeText('HUNDY', 72, 150);
    ctx.fillStyle = window.SPAccent.current().hex;
    ctx.font = '400 210px Anton, Inter, sans-serif';
    ctx.fillText(String(st.year), 68, 340);
    ctx.font = '600 34px ui-monospace, Consolas, monospace';
    ctx.fillStyle = '#a8b0a9';
    ctx.fillText(window.SPI18n ? window.SPI18n.t('MY YEAR IN ENDINGS') : 'MY YEAR IN ENDINGS', 72, 405);
    const lines = [
      [String(st.count), st.count === 1 ? 'game finished' : 'games finished'],
      [st.average === null ? '—' : (window.SPI18n ? window.SPI18n.formatNumber(st.average,{minimumFractionDigits:1,maximumFractionDigits:1}) : st.average.toFixed(1)), 'average score'],
      [String(st.clips), 'ending clips kept'],
      [String(st.replays), st.replays === 1 ? 'replay' : 'replays'],
    ];
    if (st.hoursKnown) lines.push([formatHours(Math.round(st.hours * 10) / 10), 'hours logged']);
    if (st.busiestMonth !== null) lines.push([monthLabel(st.busiestMonth), 'busiest month']);
    let y = 545;
    lines.forEach(([value, label]) => {
      ctx.fillStyle = window.SPAccent.current().hex;
      ctx.font = '400 84px Anton, Inter, sans-serif';
      ctx.fillText(value, 72, y);
      ctx.fillStyle = '#f4f2ec';
      ctx.font = '400 40px Inter, sans-serif';
      ctx.fillText(window.SPI18n ? window.SPI18n.t(label) : label, 72 + Math.max(220, ctx.measureText(value).width + 60), y - 8);
      y += 130;
    });
    if (st.top) {
      ctx.fillStyle = '#a8b0a9'; ctx.font = '400 36px Inter, sans-serif';
      ctx.fillText(window.SPI18n ? window.SPI18n.t('Highest rated') : 'Highest rated', 72, y + 30);
      ctx.fillStyle = '#f4f2ec'; ctx.font = '700 48px Inter, sans-serif';
      const name = String(st.top.game_name || 'Untitled game');
      ctx.fillText(name.length > 34 ? name.slice(0, 33) + '…' : name, 72, y + 95);
      ctx.fillStyle = window.SPAccent.current().hex; ctx.font = '400 64px Anton, Inter, sans-serif';
      ctx.fillText(formatRating(st.top.rating) + '/10', 72, y + 175);
    }
    ctx.fillStyle = '#a8b0a9';
    ctx.font = '600 30px ui-monospace, Consolas, monospace';
    ctx.fillText(window.SPI18n ? window.SPI18n.t('EVERY ENDING, KEPT.') : 'EVERY ENDING, KEPT.', 72, 1245);
    /* Barcode ticket: small, contained, generated from the
       record itself (year|count|average) with irregular widths --
       never a repeated 3-symbol texture, never page-wide. */
    ctx.fillStyle = window.SPAccent.current().hex;
    let bx = 72;
    const seedText = st.year + '|' + st.count + '|' +
      (st.average === null ? '-' : st.average.toFixed(1));
    let seed = 2166136261;
    for (const ch of seedText) { seed ^= ch.charCodeAt(0); seed = Math.imul(seed, 16777619); }
    while (bx < 72 + 224) {
      seed = Math.imul(seed ^ (seed >>> 13), 16777619);
      const w = 2 + ((seed >>> 8) % 11);
      ctx.fillRect(bx, 1270, Math.min(w, 72 + 224 - bx), 44);
      seed = Math.imul(seed ^ (seed >>> 11), 16777619);
      bx += w + 2 + ((seed >>> 8) % 7);
    }
    canvas.toBlob((blob) => {
      if (!blob) { showToast('Could not draw the year card.', 'warning'); return; }
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'hundy-' + st.year + '.png';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      window.SPAnalytics?.track('year_card_downloaded');
      showToast('Year card saved as PNG — post it wherever you like.');
    }, 'image/png');
  }

  /* Profile (Dan, 2026-12-26; bleed hero 2026-12-28): Top 10
     lives here, inspectable by others from the feed -- not as a
     strip inside the Diary. The hero is the shared Diary/
     Discover recipe: the #1 favorite's (or latest ending's)
     wide banner dissolves into breathing squares behind the
     player's name, cut initial inverting over the art, avatar
     with the Shelf summary beside it, average where the Diary
     score sits, counters above the white rule, tabs hanging
     below it. Favorites capacity is 10 (Dan, 2026-12-28):
     five slots show while there are five or fewer, expanding
     to ten slots once a sixth is pinned. */
  /* Pinned favorites in rank order (Dan, 2026-12-28): the user
     reorganizes the Top 10 and every card shows its position,
     never a repeated generic badge. Rank persists in the core
     (favorite_position) and syncs via profile_favorites.position
     plus the private diary sync (migration 016). */
  function favoriteEntries() {
    return state.entries.filter((e) => e.favorite)
      .sort((a, b) =>
        (a.favorite_position ?? Number.MAX_SAFE_INTEGER) -
        (b.favorite_position ?? Number.MAX_SAFE_INTEGER))
      .slice(0, 10);
  }

  function announceFavorites() {
    warmHero(favoriteEntries()[0]);
    document.dispatchEvent(new CustomEvent('hundy:favorites-changed', {
      detail: favoriteEntries(),
    }));
  }

  async function reorderFavorites(ids) {
    const previous = favoriteEntries();
    const byId = new Map(state.entries.map((e) => [e.id, e]));
    ids.forEach((id, rank) => {
      const entry = byId.get(id);
      if (entry) entry.favorite_position = rank;
    });
    renderTopFour();
    renderProfileHangMeta();
    try {
      if (isTauri) {
        const saved = await invoke('reorder_favorites', { ids });
        if (Array.isArray(saved)) {
          saved.forEach((row) => {
            const entry = byId.get(row.id);
            if (entry) Object.assign(entry, row);
          });
        }
      }
      announceFavorites();
      renderTopFour();
    } catch (err) {
      previous.forEach((entry, rank) => { entry.favorite_position = rank; });
      renderTopFour();
      showToast('Could not save the new Top 10 order.', 'warning');
      console.error('[hundy] reorder favorites', err);
    }
  }

  function renderProfileHangMeta() {
    const meta = $('profileHangMeta');
    if (!meta) return;
    let session = null;
    try { session = JSON.parse(localStorage.getItem('hundy.session')); } catch { /* offline */ }
    const pinned = favoriteEntries().length;
    meta.textContent = (session?.username ? '@' + session.username + ' · ' : '') +
      'Top 10 · ' + pinned + ' pinned';
  }

  function renderProfile() {
    if (!els.profileHead) return;
    if (state.profileTab === 'shelf') state.profileTab = 'overview';
    let session = null;
    try { session = JSON.parse(localStorage.getItem('hundy.session')); } catch { /* offline */ }
    const count = state.entries.length;
    const rated = state.entries.map((e) => clampRating(e.rating)).filter((r) => r !== null);
    const average = rated.length
      ? (rated.reduce((a, b) => a + b, 0) / rated.length).toFixed(1) : '—';
    const clips = state.entries.filter((e) => e.clip_path).length;
    const name = session?.name || 'Player';
    const username = session?.username || null;
    const initial = (name.match(/\p{L}/u)?.[0] || 'P').toUpperCase();
    const shelfCount = state.wishlist.length;
    const playing = state.wishlist.filter((x) => x.shelf_status === 'playing').length;

    /* Bleed hero, same shared recipe as Diary/Discover (Dan,
       2026-12-28): banner from the #1 favorite, or the latest
       ending when nothing is pinned, dissolving into breathing
       squares behind the name; cut initial (first letter --
       ".dannyah" ghosts a D) inverting over the art; average
       where the Diary score sits. buildHeroMass owns the art
       chains, so portrait-only art stays contained on the mass
       and no art falls back to solid accent + initial. The
       player, not the game, is the protagonist: avatar and
       Shelf summary ride the head strip, name and counters
       own the body. */
    const host = els.profileHead;
    host.textContent = '';
    host.className = 'profile-hero profile-bleed-hero';
    const heroEntry = favoriteEntries()[0] || state.entries[0] || null;
    const mass = keptHeroMass('profile', name, heroEntry);

    const head = document.createElement('div');
    head.className = 'hero-head profile-hero-head';
    const headCopy = document.createElement('div');
    headCopy.className = 'profile-head-copy';
    const kicker = document.createElement('p');
    kicker.className = 'hero-eyebrow';
    kicker.textContent = session ? 'Profile · public identity' : 'Profile · this PC';
    const subtitle = document.createElement('p');
    subtitle.className = 'hero-subtitle';
    subtitle.textContent = 'Every ending, kept.';
    headCopy.append(kicker, subtitle);

    /* Shelf lives in the hero beside the avatar (Dan,
       2026-12-28), replacing the Shelf tab: summary counts as
       one quiet button into the full Shelf screen. */
    const identity = document.createElement('div');
    identity.className = 'profile-identity-cluster';
    const want = state.wishlist.filter((x) =>
      !['playing', 'abandoned'].includes(x.shelf_status)).length;
    const abandoned = state.wishlist.filter((x) =>
      x.shelf_status === 'abandoned').length;
    const shelfBtn = document.createElement('button');
    shelfBtn.type = 'button';
    shelfBtn.className = 'profile-shelf-hero';
    shelfBtn.setAttribute('aria-label',
      'Open your Shelf: ' + shelfCount + ' games, ' + playing +
      ' playing, ' + want + ' want, ' + abandoned + ' abandoned');
    const shelfWord = document.createElement('span');
    shelfWord.className = 'profile-shelf-word';
    shelfWord.textContent = 'Shelf';
    const shelfTotal = document.createElement('span');
    shelfTotal.className = 'profile-shelf-total';
    shelfTotal.textContent = String(shelfCount);
    const shelfMeta = document.createElement('span');
    shelfMeta.className = 'profile-shelf-meta';
    shelfMeta.textContent = playing + ' playing · ' + want + ' want · ' +
      abandoned + ' abandoned';
    shelfBtn.append(shelfWord, shelfTotal, shelfMeta);
    shelfBtn.addEventListener('click', () => switchView('wishlist'));
    const avatarWrap = document.createElement('span');
    avatarWrap.className = 'ph-avatar profile-hero-avatar';
    avatarWrap.textContent = initial;
    const avatarUrl = session?.avatar
      ? okRemoteImage(session.avatar, ['cdn.discordapp.com', 'media.discordapp.net']) : null;
    if (avatarUrl) {
      const img = document.createElement('img');
      img.src = avatarUrl; img.alt = ''; img.referrerPolicy = 'no-referrer';
      img.draggable = false;
      img.onerror = () => { img.remove(); avatarWrap.textContent = initial; };
      avatarWrap.textContent = '';
      avatarWrap.appendChild(img);
    }
    identity.append(shelfBtn, avatarWrap);
    head.append(headCopy, identity);

    const body = document.createElement('div');
    body.className = 'hero-body profile-hero-body';
    const meta = document.createElement('p');
    meta.className = 'hero-meta';
    meta.textContent = username ? '@' + username + ' · signed in with Discord'
      : 'Your endings on this PC';
    const outlined = document.createElement('p');
    outlined.className = 'hero-finished profile-hero-outlined';
    outlined.textContent = 'Profile';
    outlined.setAttribute('aria-hidden', 'true');
    const title = document.createElement('h3');
    title.className = 'hero-title profile-hero-name';
    title.textContent = name;
    const bio = document.createElement('p');
    bio.className = 'hero-review profile-hero-bio';
    const topEntry = [...state.entries]
      .sort((a, b) => Number(b.rating || 0) - Number(a.rating || 0))[0];
    const bioLead = document.createElement('strong');
    bioLead.textContent = count + (count === 1 ? ' ending kept' : ' endings kept');
    bio.append(bioLead, document.createTextNode(
      ' — ' + clips + (clips === 1 ? ' ending clip' : ' ending clips') + ' saved.' +
      (topEntry && Number(topEntry.rating) >= 11
        ? ' ' + (topEntry.game_name || 'One game') + ' is the 11.' : '')));
    const counters = document.createElement('div');
    counters.className = 'ph-counters profile-hero-counters';
    const counter = (value, label, id) => {
      const box = document.createElement('div');
      box.className = 'ph-counter';
      const b = document.createElement('b');
      b.textContent = value;
      if (id) b.id = id;
      const span = document.createElement('span');
      span.textContent = label;
      box.append(b, span);
      return box;
    };
    counters.append(
      counter(String(count), 'Finished'),
      counter(String(shelfCount), 'On shelf'),
      counter(session ? '—' : String(clips), session ? 'Kudos' : 'Ending clips',
        session ? 'profileKudosCount' : null),
      counter(session ? '—' : String(playing), session ? 'Friends' : 'Playing now',
        session ? 'profileFriendsCount' : null));
    body.append(meta, outlined, title, bio, counters);
    if (!session) {
      const actions = document.createElement('div');
      actions.className = 'hero-actions';
      const signIn = document.createElement('button');
      signIn.type = 'button';
      signIn.className = 'btn btn-primary';
      signIn.textContent = 'Sign in with Discord';
      signIn.addEventListener('click', () => switchView('settings'));
      actions.appendChild(signIn);
      body.insertBefore(actions, counters);
    }

    const scoreBox = document.createElement('div');
    scoreBox.className = 'hero-scorebox profile-average-box';
    const avgWord = document.createElement('p');
    avgWord.className = 'hero-yourscore';
    avgWord.textContent = 'Average score';
    const elevens = rated.filter((r) => r >= 11).length;
    const avgSub = document.createElement('p');
    avgSub.className = 'hero-rec';
    avgSub.textContent = rated.length + (rated.length === 1 ? ' score' : ' scores') +
      (elevens ? ' · ' + elevens + (elevens === 1 ? ' eleven' : ' elevens') : '');
    const avg = document.createElement('p');
    avg.className = 'hero-score profile-average';
    avg.textContent = average;
    avg.setAttribute('aria-label', 'Average score ' + average + ' of 10');
    scoreBox.append(avgWord, avgSub, avg);

    const hang = document.createElement('div');
    hang.className = 'ph-hang';
    const hangMeta = document.createElement('p');
    hangMeta.className = 'ph-hang-meta';
    hangMeta.id = 'profileHangMeta';
    const tabs = document.createElement('div');
    tabs.className = 'ph-tabs';
    tabs.setAttribute('role', 'tablist');
    tabs.setAttribute('aria-label', 'Profile sections');
    [['overview', 'Overview'], ['diary', 'Diary'],
     ['deleted', 'Deleted']].forEach(([key, label]) => {
      const tab = document.createElement('button');
      tab.type = 'button';
      tab.className = 'ph-tab' + (key === state.profileTab ? ' is-active' : '');
      tab.setAttribute('role', 'tab');
      tab.setAttribute('aria-selected', String(key === state.profileTab));
      tab.dataset.profileTab = key;
      tab.textContent = label;
      tabs.appendChild(tab);
    });
    hang.append(hangMeta, tabs);
    host.append(mass, head, body, scoreBox, hang);
    host.querySelectorAll('[data-profile-tab]').forEach((tab) => {
      tab.addEventListener('click', () => {
        /* No visual jump on tab switch (Dan, 2026-12-28): the
           panels differ wildly in height, so the swap used to
           clamp/anchor the scroll and the hero hopped. Pin the
           content scroll across the swap; the panel min-height
           in editorial.css guarantees the position stays
           reachable in every tab. */
        const scroller = document.querySelector('.app-shell > main');
        const scrollTop = scroller ? scroller.scrollTop : 0;
        state.profileTab = tab.dataset.profileTab;
        host.querySelectorAll('[data-profile-tab]').forEach((t) => {
          const active = t === tab;
          t.classList.toggle('is-active', active);
          t.setAttribute('aria-selected', String(active));
        });
        const panels = {
          overview: $('profileOverviewPanel'),
          diary: $('profileDiaryPanel'),
          deleted: $('profileDeletedPanel'),
        };
        Object.entries(panels).forEach(([key, panel]) => {
          if (panel) panel.hidden = key !== tab.dataset.profileTab;
        });
        if (scroller && scroller.scrollTop !== scrollTop) {
          scroller.scrollTop = scrollTop;
        }
      });
    });
    ['overview', 'diary', 'deleted'].forEach((key) => {
      const panel = $('profile' + key[0].toUpperCase() + key.slice(1) + 'Panel');
      if (panel) panel.hidden = key !== state.profileTab;
    });
    renderProfileHangMeta();
    if (session && window.SPProfileCounts) {
      window.SPProfileCounts().then((counts) => {
        const k = $('profileKudosCount');
        const f = $('profileFriendsCount');
        if (k && counts && counts.kudos !== null) k.textContent = String(counts.kudos);
        if (f && counts && counts.friends !== null) f.textContent = String(counts.friends);
      }).catch(() => { /* counters stay honest dashes */ });
    }

    /* Stats faixa under the 4px rule, prototype values from
       real data only: hours logged, ending clips, playing now,
       year with the most endings. */
    if (els.profileStats) {
      els.profileStats.textContent = '';
      const hoursKnown = state.entries.filter((e) => Number(e.hours_played) > 0);
      const hours = hoursKnown.reduce((sum, e) => sum + Number(e.hours_played), 0);
      const byYear = new Map();
      state.entries.forEach((e) => {
        const d = parseDate(e.finished_at);
        if (d) byYear.set(d.getFullYear(), (byYear.get(d.getFullYear()) || 0) + 1);
      });
      const bestYear = [...byYear.entries()].sort((a, b) => b[1] - a[1])[0];
      const stats = [
        [hoursKnown.length ? formatHours(Math.round(hours * 10) / 10) : '—',
          'hours in finished games'],
        [String(clips), clips === 1 ? 'ending clip' : 'ending clips'],
        [String(playing), playing === 1 ? 'game in progress' : 'games in progress'],
        [bestYear ? String(bestYear[0]) : '—', 'year with the most endings'],
      ];
      stats.forEach(([value, label]) => {
        const box = document.createElement('div');
        box.className = 'profile-stat';
        const b = document.createElement('b'); b.textContent = value;
        const span = document.createElement('span'); span.textContent = label;
        box.append(b, span);
        els.profileStats.appendChild(box);
      });
      els.profileStats.hidden = count === 0;
    }
    renderTopFour();
    try { renderInsights(); } catch (err) { console.error('[hundy] insights', err); }
    if (els.profileYearEmpty) {
      els.profileYearEmpty.hidden = !(els.profileInsights?.hidden);
    }
    /* Recent endings as prototype rows, not a cover grid. */
    els.profileRecent.textContent = '';
    state.entries.slice(0, 4).forEach((entry) => {
      const row = document.createElement('button');
      row.type = 'button';
      row.className = 'profile-recent-row';
      const thumb = createCover(entry.cover_url || entry.screenshot_path,
        entry.game_name || 'Untitled game', 'cover profile-recent-thumb',
        entry.steam_appid ?? entry.appid);
      const copy = document.createElement('span');
      copy.className = 'profile-recent-copy';
      const rowName = document.createElement('span');
      rowName.className = 'profile-recent-name';
      rowName.textContent = entry.game_name || 'Untitled game';
      const rowMeta = platformDateMeta(entry, 'profile-recent-meta');
      copy.append(rowName, rowMeta);
      const score = document.createElement('span');
      score.className = 'profile-recent-score' +
        (Number(entry.rating) >= 11 ? ' is-eleven' : '');
      score.textContent = formatRating(entry.rating);
      row.append(thumb, copy, score);
      row.addEventListener('click', () => openDetail(entry));
      els.profileRecent.appendChild(row);
    });
    els.profileEmpty.hidden = count > 0;
    els.profileRecent.hidden = count === 0;
    /* Diary and Shelf tabs: the approved grids, summarized. */
    if (els.profileDiaryGrid) {
      els.profileDiaryGrid.textContent = '';
      state.entries.forEach((entry) =>
        els.profileDiaryGrid.appendChild(
          createEntryCard(entry, { hideFavoriteChip: true })));
      els.profileDiaryGrid.hidden = count === 0;
      if (els.profileDiaryEmpty) els.profileDiaryEmpty.hidden = count > 0;
    }
  }

  /* Top 10 reorder is drag-only (Dan, 2026-12-28: no arrows).
     Pointer Events, not HTML5 drag-and-drop: Tauri/WebView2
     intercepts native drags for file drops, which is why the
     old draggable cards never moved on his machine. A press
     that travels past a small threshold becomes a drag -- a
     floating ghost follows the pointer, the origin cell stays
     as the placeholder, and an insertion bar marks where the
     card will land. A press that does not travel is a click
     and opens the entry, exactly as before. */
  function renderTopFour() {
    if (!els.topFour) return;
    const favorites = favoriteEntries();
    const slots = favorites.length > 5 ? 10 : 5;
    els.topFour.hidden = false;
    const grid = els.topFourGrid;
    grid.textContent = '';
    grid.classList.toggle('is-expanded', slots === 10);
    let suppressClickUntil = 0;

    const startDrag = (event, entry, cell, coverBtn) => {
      if (event.button !== undefined && event.button !== 0) return;
      if (favorites.length < 2) return;
      const startX = event.clientX;
      const startY = event.clientY;
      const pointerId = event.pointerId;
      let dragging = false;
      let ghost = null;
      let insertAt = favorites.findIndex((e) => e.id === entry.id);
      const wrapRect = coverBtn.getBoundingClientRect();

      const cells = () => Array.from(grid.querySelectorAll('.top10-cell'));
      const clearMarks = () => cells().forEach((c) =>
        c.classList.remove('is-drop-before', 'is-drop-after'));
      const markTarget = (clientX, clientY) => {
        clearMarks();
        const others = cells().filter((c) => c !== cell);
        let best = null;
        let bestDist = Infinity;
        others.forEach((c) => {
          const r = c.getBoundingClientRect();
          const cx = r.left + r.width / 2;
          const cy = r.top + r.height / 2;
          const dist = (clientX - cx) ** 2 + (clientY - cy) ** 2;
          if (dist < bestDist) { bestDist = dist; best = { cell: c, rect: r }; }
        });
        if (!best) { insertAt = favorites.length - 1; return; }
        const targetIndex = Number(best.cell.dataset.rank);
        const after = clientY > best.rect.top + best.rect.height * 0.72
          ? true
          : clientY < best.rect.top + best.rect.height * 0.28
            ? false
            : clientX > best.rect.left + best.rect.width / 2;
        best.cell.classList.add(after ? 'is-drop-after' : 'is-drop-before');
        insertAt = targetIndex + (after ? 1 : 0);
      };
      const onMove = (moveEvent) => {
        if (moveEvent.pointerId !== pointerId) return;
        const dx = moveEvent.clientX - startX;
        const dy = moveEvent.clientY - startY;
        if (!dragging) {
          if (Math.hypot(dx, dy) < 7) return;
          dragging = true;
          cell.classList.add('is-dragging');
          grid.classList.add('is-reordering');
          ghost = coverBtn.cloneNode(true);
          ghost.classList.add('top10-drag-ghost');
          ghost.removeAttribute('id');
          ghost.setAttribute('aria-hidden', 'true');
          ghost.tabIndex = -1;
          ghost.style.width = wrapRect.width + 'px';
          ghost.style.height = wrapRect.height + 'px';
          document.body.appendChild(ghost);
        }
        moveEvent.preventDefault();
        ghost.style.transform = 'translate(' +
          (wrapRect.left + dx) + 'px,' + (wrapRect.top + dy) + 'px) rotate(-2deg)';
        markTarget(moveEvent.clientX, moveEvent.clientY);
      };
      const finish = (upEvent, commit) => {
        coverBtn.removeEventListener('pointermove', onMove);
        coverBtn.removeEventListener('pointerup', onUp);
        coverBtn.removeEventListener('pointercancel', onCancel);
        try { coverBtn.releasePointerCapture(pointerId); } catch { /* already released */ }
        if (!dragging) return;
        suppressClickUntil = Date.now() + 350;
        ghost?.remove();
        cell.classList.remove('is-dragging');
        grid.classList.remove('is-reordering');
        clearMarks();
        if (!commit) return;
        const ids = favorites.map((e) => e.id);
        const from = ids.indexOf(entry.id);
        let to = Math.max(0, Math.min(ids.length, insertAt));
        if (from < 0 || to === from || to === from + 1) return;
        ids.splice(from, 1);
        if (to > from) to -= 1;
        ids.splice(to, 0, entry.id);
        reorderFavorites(ids);
      };
      const onUp = (upEvent) => {
        if (upEvent.pointerId === pointerId) finish(upEvent, true);
      };
      const onCancel = (cancelEvent) => {
        if (cancelEvent.pointerId === pointerId) finish(cancelEvent, false);
      };
      try { coverBtn.setPointerCapture(pointerId); } catch { /* mouse still works */ }
      coverBtn.addEventListener('pointermove', onMove);
      coverBtn.addEventListener('pointerup', onUp);
      coverBtn.addEventListener('pointercancel', onCancel);
    };

    favorites.forEach((entry, rank) => {
      const name = entry.game_name || 'Untitled game';
      const cell = document.createElement('article');
      cell.className = 'top10-cell';
      cell.dataset.entryId = entry.id;
      cell.dataset.rank = String(rank);
      const coverBtn = document.createElement('button');
      coverBtn.type = 'button';
      coverBtn.className = 'top10-cover-btn';
      coverBtn.setAttribute('aria-label',
        'Position ' + (rank + 1) + ': ' + name + ', rated ' +
        formatRating(entry.rating) + ' of 10. Drag to reorder.');
      const wrap = document.createElement('span');
      wrap.className = 'cover-wrap top10-wrap';
      wrap.appendChild(createCover(entry.cover_url || entry.screenshot_path,
        name, undefined, entry.steam_appid ?? entry.appid));
      wrap.querySelectorAll('img').forEach((img) => { img.draggable = false; });
      const rankTag = document.createElement('span');
      rankTag.className = 'top10-rank';
      rankTag.textContent = '#' + (rank + 1);
      const badge = document.createElement('span');
      badge.className = 'rating-badge ' + ratingTierClass(entry.rating) +
        (Number(entry.rating) >= 11 ? ' is-eleven' : '');
      badge.textContent = formatRating(entry.rating);
      const overlay = document.createElement('span');
      overlay.className = 'card-overlay';
      overlay.setAttribute('aria-hidden', 'true');
      wrap.append(rankTag, badge, overlay);
      coverBtn.appendChild(wrap);
      coverBtn.addEventListener('click', (event) => {
        if (Date.now() < suppressClickUntil) {
          event.preventDefault();
          event.stopPropagation();
          return;
        }
        openDetail(entry);
      });
      coverBtn.addEventListener('pointerdown', (event) =>
        startDrag(event, entry, cell, coverBtn));
      coverBtn.addEventListener('dragstart', (event) => event.preventDefault());
      const label = document.createElement('span');
      label.className = 'top10-name';
      label.textContent = name;
      const meta = platformDateMeta(entry, 'top10-meta');
      cell.append(coverBtn, label, meta);
      grid.appendChild(cell);
    });
    for (let i = favorites.length; i < slots; i += 1) {
      /* Empty slot = same cell geometry as a filled one: cover
         box plus reserved title/meta lines, so rows align. */
      const cell = document.createElement('article');
      cell.className = 'top10-cell top10-cell-empty';
      cell.setAttribute('aria-hidden', 'true');
      const slot = document.createElement('div');
      slot.className = 'top-four-slot';
      slot.textContent = 'Pin a favorite';
      const name = document.createElement('span');
      name.className = 'top10-name';
      name.textContent = ' ';
      const meta = document.createElement('span');
      meta.className = 'top10-meta';
      meta.textContent = ' ';
      cell.append(slot, name, meta);
      grid.appendChild(cell);
    }
  }

  function renderListFilters() {
    if (!els.listFilters) return;
    const lists = [...new Set(state.entries.flatMap(entryLists))]
      .sort((a, b) => a.localeCompare(b));
    if (state.listFilter && !lists.includes(state.listFilter)) {
      /* Saved filter whose list no longer exists: drop it and
         forget it, so a stale choice cannot empty the grid. */
      state.listFilter = null;
      try { localStorage.removeItem('hundy.diaryListFilter'); } catch { /* session only */ }
    }
    els.listFilters.hidden = lists.length === 0;
    els.listFilters.textContent = '';
    const chip = (label, value) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'list-chip' + (state.listFilter === value ? ' is-active' : '');
      b.textContent = label;
      b.setAttribute('aria-pressed', String(state.listFilter === value));
      b.addEventListener('click', () => {
        state.listFilter = value;
        try {
          if (value) localStorage.setItem('hundy.diaryListFilter', value);
          else localStorage.removeItem('hundy.diaryListFilter');
        } catch { /* blocked storage: choice lasts the session */ }
        renderDiary();
      });
      els.listFilters.appendChild(b);
    };
    chip('All endings', null);
    lists.forEach((list) => chip(list, list));
  }


  /* Diary hero (B+C, 2026-12-27): the one poster moment on this
     screen. Layered full-bleed inside the content area only --
     poster background (z0), screen header over it inverted (z1),
     dominant title (z2), score mass (z2), meta/actions last (z3).
     Overflow is cut by the banner's own edges; sidebar, buttons
     and functional text are never overwritten. No barcode here:
     barcodes live small inside tickets/cards only. */
  /* Pixel-dissolve mask for the hero banner (Dan, 2026-12-28):
     the art reaches left toward the text and breaks into
     squares -- rows of varying lengths, some longer, some
     shorter -- instead of a smooth gradient fade. Deterministic
     (fixed seed, same dissolve every render, no shimmer on
     re-render) and irregular (no repeated texture): each row
     starts at a different depth, precursor squares scatter
     ahead of it, and opacity climbs toward the seam. Grid is
     240x96 units with 6-unit cells, which lands near-square in
     the widened mass; solid from x=120 (the seam) rightward.
     Returns one mask per breathing group (Dan, 2026-12-28:
     the squares "breathe" -- a very slight opacity variation,
     subtle is the word): rows are dealt round-robin into
     groups so neighbouring rows never pulse together, and each
     group layer animates opacity only, on its own slow cycle.
     The solid half is a separate unmasked layer and never
     animates. One hero at a time, so the cost is three masked
     layers on one screen, not per game in the grid. */
  function heroDissolveMasks(groups = 3) {
    let seed = 20261228;
    const rand = () => {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      return seed / 0x7fffffff;
    };
    const cell = 6, seam = 120, height = 96;
    const grouped = Array.from({ length: groups }, () => []);
    let row = 0;
    for (let y = 0; y < height; y += cell, row += 1) {
      const rects = grouped[row % groups];
      /* Row start depth: most rows begin mid-dissolve, a few
         reach far left (long rows), a few barely leave the
         seam (short rows). */
      const reach = rand();
      const start = Math.round((reach < 0.18
        ? 12 + rand() * 30
        : reach > 0.82
          ? 84 + rand() * 30
          : 42 + rand() * 48) / cell) * cell;
      /* Precursor squares ahead of the row, sparser and fainter
         the further they sit from it. */
      for (let x = Math.max(0, start - 42); x < start; x += cell) {
        const near = 1 - (start - x) / 48;
        if (rand() < near * 0.75) {
          rects.push(`<rect x="${x}" y="${y}" width="${cell}" height="${cell}" fill="#fff" opacity="${(0.12 + near * 0.38).toFixed(2)}"/>`);
        }
      }
      /* The row itself: squares from its start PAST the seam
         (seam + 3 cells at full opacity, overlapping the solid
         layer's identical art), opacity climbing, occasional
         holes near the start so the edge reads as
         disintegration, not a staircase. Ending rows exactly
         at the seam left a residual vertical line where the
         dissolve met the solid art (Dan, 2026-12-28): the
         transition must be image -> squares only, no seam. */
      for (let x = start; x < seam + cell * 3; x += cell) {
        const t = Math.min(1, (x - start) / Math.max(cell, seam - start));
        if (t < 0.25 && rand() < 0.3) continue;
        rects.push(`<rect x="${x}" y="${y}" width="${cell}" height="${cell}" fill="#fff" opacity="${(0.4 + t * 0.6).toFixed(2)}"/>`);
      }
    }
    return grouped.map((rects) => {
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 ${height}" preserveAspectRatio="none">${rects.join('')}</svg>`;
      return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
    });
  }

  /* Vertical dissolve for the detail/log panels (Dan,
     2026-12-30, corrected same day): ONLY the vertical fade
     here -- the banner stays solid through the hero, then
     breaks into breathing squares falling to where Review
     starts. The first cut read as a grey strip in Dan's
     print for three reasons, all fixed in the geometry:
     the band was only the short bleed under the hero
     (~64px), the cells were 28 wide rectangles stretched
     across the panel, and a legibility floor painted over
     the squares washing them grey. Now the band is a full
     192px ending at Review (CSS --hero-dissolve-h, starting
     inside the hero when the bleed is short), the grid is
     40 columns of near-square cells at panel width, column
     ends spread over the whole band instead of stopping
     halfway, and no floor paints over the dissolve (CSS).
     Mask geometry: viewBox 360x216, seam at y=108; CSS
     sizes the mask to twice the band and pins it to the
     bottom, so the band is the mask's lower half.
     Dan, same day, on the corrected print: "ficou legal,
     mas manter mais escuros do que transparentes" and the
     dissolve starts at HALF the big score number. So the
     squares stay near-opaque (opacity floor .8, holes only
     at the very end of a column, precursors solid) and a
     near-black veil darkens them toward Review (CSS) --
     the art goes dark, it does not go see-through. The
     band height is measured from the score's midpoint to
     Review in paintDetailHeroBleed/paintLogHeroBleed;
     192px in CSS is only the pre-measure fallback. */
  function heroDissolveMasksVertical(groups = 3) {
    let seed = 20261230;
    const rand = () => {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      return seed / 0x7fffffff;
    };
    const cell = 9, seam = 108, width = 360, height = 216;
    const grouped = Array.from({ length: groups }, () => []);
    let col = 0;
    for (let x = 0; x < width; x += cell, col += 1) {
      const rects = grouped[col % groups];
      /* Column end depth spread over the WHOLE band: a few
         columns barely leave the seam, most end through the
         middle, a few reach almost to Review -- the Diary
         row-reach recipe rotated, stretched so the art
         disintegrates gradually instead of stopping at a
         visible shelf halfway down. */
      const reach = rand();
      const end = Math.round((reach < 0.12
        ? 207 + rand() * 9
        : reach > 0.88
          ? 144 + rand() * 27
          : 162 + rand() * 45) / cell) * cell;
      /* The column itself: squares from above the seam
         (overlap with the solid layer's identical art, so
         no seam line) down to its end. Darker, not more
         transparent (Dan, 2026-12-30): opacity only falls
         1 -> .8 and holes open just at the column's tail,
         so squares read as darkening art; the CSS veil
         does the darkening toward Review. */
      for (let y = seam - cell * 3; y < end; y += cell) {
        const t = Math.min(1, Math.max(0,
          (y - seam) / Math.max(cell, end - seam)));
        if (t > 0.85 && rand() < (t - 0.85) * 1.6) continue;
        rects.push(`<rect x="${x}" y="${y}" width="${cell}" height="${cell}" fill="#fff" opacity="${(1 - t * 0.2).toFixed(2)}"/>`);
      }
      /* Precursor squares below the column end, sparser the
         further they sit from it but still solid-dark,
         reaching up to a quarter of the band past the end. */
      for (let y = end; y < Math.min(height, end + 27); y += cell) {
        const near = 1 - (y - end) / 36;
        if (rand() < near * 0.9) {
          rects.push(`<rect x="${x}" y="${y}" width="${cell}" height="${cell}" fill="#fff" opacity="${(0.3 + near * 0.35).toFixed(2)}"/>`);
        }
      }
    }
    return grouped.map((rects) => {
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" preserveAspectRatio="none">${rects.join('')}</svg>`;
      return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
    });
  }

  /* Shared poster-hero mass (Diary + Discover featured): with
     banner art it fills the widened mass, solid right of the
     seam, dissolving into breathing squares left of it,
     initial inverting over the art. With only portrait art
     the card sits CONTAINED on the solid mass -- degraded,
     never stretched (Dan, 2026-12-28). With neither, solid
     accent + cut initial. One recipe, both heroes. */
  /* Hero art loaded ahead of the click. Holding the Image keeps it
     warm; the URL that worked goes first next time. */
  const warmArt = new Map(); // src -> Image
  const loadArt = (src) => new Promise((resolve) => {
    const img = new Image();
    img.onload = () => { warmArt.set(src, img); resolve(true); };
    img.onerror = () => resolve(false);
    img.src = src;
  });
  async function warmHero(entry) {
    if (!entry) return;
    for (const src of heroArtChain(entry)) {
      if (warmArt.has(src) || await loadArt(src)) return;
    }
    const url = await window.SPCatalog?.findBanner?.(entry);
    const src = url ? coverSrc(url) : null;
    if (src && !warmArt.has(src)) await loadArt(src);
  }

  /* Screens repaint many times (sync, counts, favorites). Hand back
     the same painted node while the art inputs are unchanged, so a
     repaint never reloads the banner. */
  const keptMasses = new Map(); // slot -> { key, mass }
  function keptHeroMass(slot, name, entry) {
    const heroChain = entry ? heroArtChain(entry) : [];
    const portraitChain = entry ? heroPortraitChain(entry) : [];
    const key = JSON.stringify([name, heroChain, portraitChain,
      entry?.game_name, entry?.igdb_id, !!window.SPCatalog?.canSearch?.()]);
    let kept = keptMasses.get(slot);
    if (kept?.key !== key) {
      kept = { key, mass: buildHeroMass(name, heroChain, portraitChain, entry) };
      keptMasses.set(slot, kept);
    }
    return kept.mass;
  }

  function buildHeroMass(name, heroChain, portraitChain, game, options) {
    const mass = document.createElement('div');
    mass.className = 'hero-mass';
    /* Vertical dissolve (detail/log panels): solid through the
       hero, breathing squares falling to Review. Diary/game
       page keep the horizontal recipe untouched. */
    const vertical = Boolean(options?.verticalDissolve);
    if (vertical) mass.classList.add('is-vertical-dissolve');
    mass.setAttribute('aria-hidden', 'true');
    const initial = document.createElement('span');
    initial.className = 'hero-initial';
    initial.textContent = (name.match(/\p{L}/u)?.[0] || 'S').toUpperCase();

    /* The initial is appended last, so it may not be there yet. */
    const placeArt = (art) =>
      mass.insertBefore(art, initial.parentNode === mass ? initial : null);

    /* is-loading keeps the accent slab off until we know the outcome. */
    const loading = (on) => mass.classList.toggle('is-loading', on);

    const showContained = () => {
      if (!portraitChain || !portraitChain.length) { loading(false); return; }
      loading(true);
      const art = document.createElement('figure');
      art.className = 'hero-contained-art';
      art.setAttribute('aria-hidden', 'true');
      const cover = createCover(portraitChain[0], name,
        'cover hero-contained-cover', null, undefined,
        { fullRes: true, chain: portraitChain });
      art.appendChild(cover);
      placeArt(art);
      mass.classList.add('has-contained-art');
      new MutationObserver((_, observer) => {
        if (cover.classList.contains('no-art')) {
          art.remove();
          mass.classList.remove('has-contained-art');
          loading(false);
          observer.disconnect();
        } else if (cover.classList.contains('has-art')) {
          loading(false);
          observer.disconnect();
        }
      }).observe(cover, { attributes: true, attributeFilter: ['class'] });
    };

    const showArt = (chain, onFail) => {
      loading(true);
      const art = document.createElement('figure');
      art.className = 'hero-art';
      art.setAttribute('aria-hidden', 'true');
      const solid = document.createElement('div');
      solid.className = 'hero-art-layer hero-art-solid' +
        (vertical ? ' hero-art-solid-vertical' : '');
      const cover = createCover(chain[0], name, 'cover hero-art-cover',
        null, undefined, { fullRes: true, chain: chain });
      solid.appendChild(cover);
      art.appendChild(solid);
      (vertical ? heroDissolveMasksVertical() : heroDissolveMasks())
        .forEach((mask, i) => {
        const layer = document.createElement('div');
        layer.className = `hero-art-layer hero-art-dissolve hero-breathe-${i}` +
          (vertical ? ' hero-art-dissolve-vertical' : '');
        layer.style.webkitMaskImage = mask;
        layer.style.maskImage = mask;
        layer.appendChild(createCover(chain[0], name, 'cover hero-art-cover',
          null, undefined, { fullRes: true, chain: chain }));
        art.appendChild(layer);
      });
      placeArt(art);
      mass.classList.add('has-art');
      new MutationObserver((_, observer) => {
        if (cover.classList.contains('no-art')) {
          /* Every banner candidate 404ed: degrade to the
             contained portrait card, never stretch it. */
          art.remove();
          mass.classList.remove('has-art');
          observer.disconnect();
          onFail();
        } else if (cover.classList.contains('has-art')) {
          loading(false);
          observer.disconnect();
        }
      }).observe(cover, { attributes: true, attributeFilter: ['class'] });
    };

    /* No stored banner (or all of them 404): ask IGDB. The mass stays
       dark meanwhile; a slow answer falls back to the contained card. */
    const degrade = () => {
      const lookup = game && window.SPCatalog?.findBanner?.(game);
      if (!lookup) { showContained(); return; }
      loading(true);
      let settled = false;
      const fallback = () => {
        if (settled) return;
        settled = true;
        showContained();
      };
      const timer = setTimeout(fallback, 2500);
      lookup.then(async (url) => {
        const src = url ? coverSrc(url) : null;
        const ok = !!src && (warmArt.has(src) || await loadArt(src));
        clearTimeout(timer);
        if (!ok) { fallback(); return; }
        settled = true;
        mass.querySelector('.hero-contained-art')?.remove();
        mass.classList.remove('has-contained-art');
        showArt([src], showContained);
      });
    };

    const stored = game && window.SPCatalog?.cachedBanner?.(game);
    const chain = [...heroChain, stored ? coverSrc(stored) : null].filter(Boolean);
    const warm = chain.findIndex((src) => warmArt.has(src));
    if (warm > 0) chain.unshift(...chain.splice(warm, 1));
    if (chain.length) showArt(chain, degrade);
    else degrade();
    /* Initial last: graphic layer over the art background,
       under the score/rank box (sibling, higher z). */
    mass.appendChild(initial);
    return mass;
  }

  /* Shared poster construction for community.js (other-user
     profile): same mass, same art chains, one recipe. */
  window.SPPoster = { buildHeroMass, heroArtChain, heroPortraitChain };
  /* Shared cover construction for community.js (public profile):
     same Steam fallback chain, cache and designed monogram as
     Diary/Top 10, instead of a hand-rolled <img> that only knew
     cover_url and left empty slabs (Dan, 2026-12-29). */
  window.SPCover = { create: createCover, chain: coverChain };

  function renderDiaryHero() {
    const host = els.diaryHero;
    if (!host) return;
    /* The Log button is portaled to <body> (see below): drop the
       previous render's copy before deciding whether this one
       earns a button at all. */
    document.querySelectorAll('.hero-log').forEach((n) => n.remove());
    const entry = state.entries[0];
    if (!entry || state.loadingEntries) { host.hidden = true; host.textContent = ''; return; }
    const name = entry.game_name || 'Untitled game';
    const rating = formatRating(entry.rating);
    const metaBits = ['Finished'];
    if (entry.platform) metaBits.push(entry.platform);
    if (formatHours(entry.hours_played)) metaBits.push(formatHours(entry.hours_played));
    metaBits.push(formatDate(entry.finished_at));
    const review = typeof entry.review === 'string' ? entry.review.trim() : '';

    host.textContent = '';
    const mass = keptHeroMass('diary', name, entry);

    const head = document.createElement('div');
    head.className = 'hero-head';
    const headCopy = document.createElement('div');
    const eyebrow = document.createElement('p');
    eyebrow.className = 'hero-eyebrow';
    eyebrow.textContent = 'Diary · Latest ending';
    const subtitle = document.createElement('p');
    subtitle.className = 'hero-subtitle';
    subtitle.textContent = 'Your endings, in the order they happened.';
    headCopy.append(eyebrow, subtitle);
    head.append(headCopy);
    /* Top layer (Dan, 2026-12-29): the Log button must paint
       above hero, stats strip, controls and grid for the whole
       Diary scroll. Inside the hero it was capped by the hero's
       stacking context (z30), so the stats strip (z31) painted
       over its middle as it scrolled past. Portaled to <body>
       it competes globally at z49 -- the highest content layer,
       below only panels (z50), toasts (z60), titlebar (z70) and
       modal dialogs (browser top layer). CSS shows it only
       while Diary + hero are visible; panels hide it. */
    const logBtn = document.createElement('button');
    logBtn.type = 'button';
    logBtn.className = 'btn btn-primary hero-log';
    logBtn.textContent = '+ Log a finished game';
    logBtn.addEventListener('click', () => els.logButton && els.logButton.click());
    document.body.appendChild(logBtn);

    const body = document.createElement('div');
    body.className = 'hero-body';
    const meta = document.createElement('p');
    meta.className = 'hero-meta';
    meta.textContent = metaBits.join(' · ');
    const finished = document.createElement('p');
    finished.className = 'hero-finished';
    finished.textContent = 'You finished';
    finished.setAttribute('aria-hidden', 'true');
    const title = document.createElement('h3');
    title.className = 'hero-title';
    title.textContent = name;
    body.append(meta, finished, title);
    if (review) {
      const rev = document.createElement('p');
      rev.className = 'hero-review';
      rev.textContent = review;
      body.appendChild(rev);
    }
    const actions = document.createElement('div');
    actions.className = 'hero-actions';
    const watch = document.createElement('button');
    watch.type = 'button';
    watch.className = 'btn btn-primary';
    watch.textContent = entry.clip_path ? 'Watch ending' : 'View entry';
    watch.addEventListener('click', () => openDetail(entry));
    actions.appendChild(watch);
    body.appendChild(actions);

    const scoreBox = document.createElement('div');
    scoreBox.className = 'hero-scorebox';
    const yourScore = document.createElement('p');
    yourScore.className = 'hero-yourscore';
    yourScore.textContent = 'Your score';
    const rec = document.createElement('p');
    rec.className = 'hero-rec';
    rec.textContent = entry.clip_path ? '● Rec · clip saved'
      : entry.screenshot_path ? '● Screenshot saved' : '○ No clip attached';
    const score = document.createElement('p');
    score.className = 'hero-score';
    score.textContent = rating;
    score.setAttribute('aria-label', 'Rated ' + rating + ' out of 10');
    scoreBox.append(yourScore, rec, score);

    host.append(mass, head, body, scoreBox);
    host.hidden = false;
  }

  function renderDiary() {
    const count = state.entries.length;
    els.diaryCount.textContent = String(count);

    if (els.diaryStats) {
      if (count) {
        const rated = state.entries
          .map((e) => clampRating(e.rating))
          .filter((r) => r !== null);
        const average = rated.length
          ? (rated.reduce((a, b) => a + b, 0) / rated.length).toFixed(1)
          : '—';
        const clips = state.entries.filter((e) => e.clip_path).length;
        els.diaryStats.textContent =
          count + ' finished · ' + average + ' average · ' +
          clips + (clips === 1 ? ' ending clip' : ' ending clips');
        els.diaryStats.hidden = false;
      } else {
        els.diaryStats.textContent = 'Games you finish will live here.';
        els.diaryStats.hidden = false;
      }
    }

    /* Settle the loading/empty/grid visibility before the
       decorative sections, and isolate those: a throw in
       filters/profile must never strand the diary on
       "Loading your diary…" (2026-12-26). */
    /* Filters first: renderListFilters validates the restored
       saved filter against the lists that still exist, so the
       visible set below never uses a stale choice. */
    try { renderListFilters(); } catch (err) { console.error('[hundy] list filters', err); }
    const visible = state.listFilter
      ? state.entries.filter((e) => entryLists(e).includes(state.listFilter))
      : state.entries;
    prefetchArt(visible, { limit: 30, priority: 2, banners: true, bannerLimit: 8 });
    els.diaryLoading.hidden = !state.loadingEntries;
    els.diaryEmpty.hidden = state.loadingEntries || count > 0;
    els.diaryGrid.hidden = state.loadingEntries || visible.length === 0;
    if (state.view === 'profile') {
      try { renderProfile(); } catch (err) { console.error('[hundy] profile', err); }
    }

    if (els.diaryGrouping) els.diaryGrouping.hidden = count === 0;
    els.diaryGroupingButtons.forEach((button) => {
      const active = button.dataset.diaryGrouping === state.diaryGrouping;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', String(active));
    });

    els.diaryGrid.textContent = '';
    /* Group separators (Dan, 2026-12-28): all together with no
       separators by default, as the grid was before; months
       ("Nov 2025") or years ("2025") when picked. The grid is already
       newest-first, so a header drops in whenever the group
       changes. Built from the VISIBLE list, so a filter can
       never leave an orphan header. Undated entries keep their
       place and group under "Date unknown" in months/years. */
    const groupOf = (entry) => {
      if (state.diaryGrouping === 'all') return null;
      const date = parseDate(entry.finished_at);
      if (!date) return { key: 'undated', label: 'Date unknown' };
      return state.diaryGrouping === 'years'
        ? { key: String(date.getFullYear()), label: String(date.getFullYear()) }
        : {
            key: date.getFullYear() + '-' + date.getMonth(),
            label: monthLabel(date.getMonth()) + ' ' + date.getFullYear(),
          };
    };
    let currentGroup = null;
    visible.forEach((entry) => {
      const group = groupOf(entry);
      if (group && group.key !== currentGroup) {
        currentGroup = group.key;
        const inGroup = visible.filter((e) => groupOf(e)?.key === group.key).length;
        const sep = document.createElement('h3');
        sep.className = 'diary-month';
        const label = document.createElement('span');
        label.className = 'diary-month-label';
        label.textContent = group.label;
        const count = document.createElement('span');
        count.className = 'diary-month-count';
        count.textContent = inGroup + (inGroup === 1 ? ' ending' : ' endings');
        sep.append(label, count);
        els.diaryGrid.appendChild(sep);
      }
      els.diaryGrid.appendChild(createEntryCard(entry));
    });
    try { renderDiaryHero(); } catch (err) { console.error('[hundy] diary hero', err); }
  }

  /* ---------------- Shelf (want / playing / abandoned) ---------------- */

  // Unified identity (Dan, 2026-12-29): Steam appid preferred,
  // IGDB id second, normalized title last. A game carries both
  // ids when known; either match means the same game, so a
  // Steam row and its IGDB twin never duplicate.
  const igdbIdOf = (g) => {
    const id = Number(g?.igdb_id);
    return Number.isInteger(id) && id > 0 ? id : null;
  };
  const steamIdOf = (g) => {
    const id = Number(g?.steam_appid ?? g?.appid);
    return Number.isInteger(id) && id > 0 ? id : null;
  };
  /* Canonical title: trailing roman numerals read as digits, so
     Steam's "Path of Exile 2" and IGDB's "Path of Exile II" are
     one game in dedupe, shelf matching and search merge. */
  const ROMAN_NUMERALS = { ii: '2', iii: '3', iv: '4', v: '5',
    vi: '6', vii: '7', viii: '8', ix: '9', x: '10' };
  const normTitle = (g) => (g?.name || g?.game_name || '')
    .trim().toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
    .split(' ')
    .map((token, i) => (i > 0 && ROMAN_NUMERALS[token]) || token)
    .join(' ');
  function sameGameIdentity(a, b) {
    const as = steamIdOf(a), bs = steamIdOf(b);
    const ai = igdbIdOf(a), bi = igdbIdOf(b);
    /* Conflicting ids veto any match: a row whose steam id is
       this game but whose igdb id is another (Breath of the
       Wild's 8.2 on a foreign page) is not a twin. */
    if (as !== null && bs !== null && as !== bs) return false;
    if (ai !== null && bi !== null && ai !== bi) return false;
    if (as !== null && as === bs) {
      /* Steam match alone is not enough when the other side
         carries a catalog identity under a different title. */
      const at = normTitle(a), bt = normTitle(b);
      return !(ai !== null && bi === null && at && bt && at !== bt) &&
        !(bi !== null && ai === null && at && bt && at !== bt);
    }
    if (ai !== null && ai === bi) return true;
    /* One side Steam-only, the other IGDB-only: they can still
       be the same game (the IGDB row may simply not know its
       Steam mapping), so fall through to the title. */
    const at = normTitle(a), bt = normTitle(b);
    return Boolean(at) && at === bt;
  }
  function wishlistItemFor(game) {
    if (!game) return null;
    return state.wishlist.find((item) => sameGameIdentity(item, game)) || null;
  }

  function inDiary(game) {
    if (!game) return false;
    if (game.in_diary) return true;
    return state.entries.some((entry) => sameGameIdentity(entry, game));
  }

  /* Shelf status, single source: state.wishlist. Every surface
     (Shelf, Discover, Library, catalog, game page, Profile)
     reads it from here and repaints on hundy:shelf-changed, so
     Want/Playing/Abandoned can never disagree between screens
     (Dan, 2026-12-29). */
  const shelfStatusOf = (item) =>
    ['playing', 'abandoned'].includes(item?.shelf_status)
      ? item.shelf_status : item ? 'want' : null;
  const shelfStatusLabel = (status) =>
    status === 'playing' ? 'Playing'
      : status === 'abandoned' ? 'Abandoned' : 'Want';

  function renderWishlistSurfaces() {
    renderWishlist();
    renderLibrary();
    renderDiscover();
    if (els.profileView && !els.profileView.hidden) renderProfile();
    document.dispatchEvent(new CustomEvent('hundy:shelf-changed', {
      detail: { items: state.wishlist.map((item) => ({
        name: item.game_name, appid: item.appid ?? null,
        steam_appid: steamIdOf(item), igdb_id: igdbIdOf(item),
        shelf_status: shelfStatusOf(item),
      })) },
    }));
  }

  // Add/remove from a Library or Discover card. Already-logged
  // games are refused here with a toast (the shell refuses too):
  // the list is for endings still ahead.
  async function toggleWishlist(game) {
    const name = game.name || game.game_name || 'Untitled game';
    const key = String(steamIdOf(game) ?? igdbIdOf(game) ?? name);
    if (state.wishlistBusy.has(key)) return;
    const existing = wishlistItemFor(game);
    if (!existing && inDiary(game)) {
      showToast('“' + name + '” is already in your diary — it does not need a spot on the shelf.', 'warning');
      return;
    }
    state.wishlistBusy.add(key);
    try {
      if (existing) {
        await invoke('remove_from_wishlist', { id: existing.id });
        state.wishlist = state.wishlist.filter((item) => item.id !== existing.id);
        window.SPAnalytics?.track('want_removed');
        showToast('Removed “' + name + '” from your shelf.');
      } else {
        const added = await invoke('add_to_wishlist', {
          entry: {
            game_name: name,
            appid: steamIdOf(game),
            cover_url: game.cover_url || null,
            platform: game.platform || null,
            igdb_id: igdbIdOf(game),
          },
        });
        if (added && added.entry && !wishlistItemFor(added.entry)) {
          state.wishlist.unshift(added.entry);
        }
        if (added && (added.created || added.revived)) window.SPAnalytics?.track('want_added');
        showToast(added && (added.created || added.revived)
          ? '“' + name + '” is on your shelf.'
          : '“' + name + '” is already on your shelf.');
      }
    } catch (err) {
      showToast(errorMessage(err), 'warning');
    } finally {
      state.wishlistBusy.delete(key);
      renderWishlistSurfaces();
    }
  }

  // The "+ Want" pill on Library/Discover cards. It sits beside
  // the card button (never nested inside it) and stays visible
  // once the game is listed; before that it reveals on hover or
  // keyboard focus, like the card overlay.
  function diaryEntryFor(game) {
    return state.entries.find((entry) => sameGameIdentity(entry, game)) || null;
  }

  /* Family signature (Dan, 2026-12-28): your score as a solid
     white badge at the cover's top right; only the 11 wears the
     accent. Games without a diary entry carry no badge -- the
     badge is a score, never decoration. */
  function appendScoreBadge(wrap, game, knownEntry) {
    const entry = knownEntry !== undefined ? knownEntry : diaryEntryFor(game);
    if (!entry || clampRating(entry.rating) === null) return false;
    const badge = document.createElement('span');
    badge.className = 'rating-badge family-score' +
      (clampRating(entry.rating) >= 11 ? ' is-eleven' : '');
    badge.textContent = formatRating(entry.rating);
    badge.setAttribute('aria-label', 'Your score ' + formatRating(entry.rating));
    wrap.appendChild(badge);
    return true;
  }

  function createWishlistToggle(game) {
    const name = game.name || game.game_name || 'Untitled game';
    const item = wishlistItemFor(game);
    const status = shelfStatusOf(item);
    const listed = Boolean(item) || Boolean(game.in_wishlist);
    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'wishlist-toggle' + (listed ? ' is-listed' : '');
    toggle.textContent = listed
      ? '✓ ' + shelfStatusLabel(status) : '+ Want';
    toggle.setAttribute('aria-pressed', String(listed));
    toggle.setAttribute('aria-label', listed
      ? 'Remove ' + name + ' from your shelf'
      : 'Add ' + name + ' to Want to play');
    toggle.title = listed
      ? 'On your shelf as ' + shelfStatusLabel(status)
      : 'Want to play this someday';
    toggle.addEventListener('click', (event) => {
      event.stopPropagation();
      toggleWishlist(game);
    });
    return toggle;
  }

  /* Game page door: card click on Discover/catalog, link on
     Library. The page lives in community.js; app.js announces
     the unified identity -- Steam appid preferred, IGDB second,
     borrowed from a diary/shelf twin when the row itself lacks
     one. Neither id: the page opens in its honest manual state. */
  function openGamePageFor(game) {
    const entry = diaryEntryFor(game);
    const item = wishlistItemFor(game);
    document.dispatchEvent(new CustomEvent('hundy:open-game-page', {
      detail: {
        game_name: game.name || game.game_name || 'Untitled game',
        cover_url: game.cover_url || entry?.cover_url ||
          item?.cover_url || null,
        appid: steamIdOf(game) ?? steamIdOf(entry) ?? steamIdOf(item),
        steam_appid: steamIdOf(game) ?? steamIdOf(entry) ??
          steamIdOf(item),
        igdb_id: igdbIdOf(game) ?? igdbIdOf(entry) ?? igdbIdOf(item),
        /* Merge, never first-non-empty: a Steam-only row carries
           platforms: [] (truthy) while its diary/shelf twin may
           hold the PlayStation/Xbox complement. */
        platforms: [...new Set([
          ...(Array.isArray(game.platforms) ? game.platforms : []),
          ...(Array.isArray(entry?.platforms) ? entry.platforms : []),
          ...(Array.isArray(item?.platforms) ? item.platforms : []),
        ])],
        platform: game.platform || entry?.platform || item?.platform || null,
        banner_url: game.banner_url || entry?.banner_url ||
          item?.banner_url || null,
        cover_urls: game.cover_urls || entry?.cover_urls ||
          item?.cover_urls || null,
        year: game.year || entry?.year || item?.year || null,
        developer: game.developer || entry?.developer ||
          item?.developer || null,
        shelf_status: shelfStatusOf(item),
        own: entry ? {
          id: entry.id, rating: entry.rating,
          finished_at: entry.finished_at,
          hours_played: entry.hours_played,
          review: entry.review || '', platform: entry.platform || null,
          clip_path: entry.clip_path || null,
        } : null,
      },
    }));
  }
  /* Small Log game action, same weight as Want (Dan,
     2026-12-29): the card click belongs to the game page now,
     so logging gets its own quiet button under the card. */
  function createLogAction(game, open) {
    const name = game.name || game.game_name || 'Untitled game';
    const log = document.createElement('button');
    log.type = 'button';
    log.className = 'card-action';
    log.textContent = 'Log game';
    log.setAttribute('aria-label', 'Log ' + name + ' as finished');
    log.addEventListener('click', (event) => {
      event.stopPropagation();
      open();
    });
    return log;
  }
  function createCardActions(game, openLogFlow) {
    const actions = document.createElement('div');
    actions.className = 'card-actions';
    const want = createWishlistToggle(game);
    want.classList.add('card-action');
    actions.append(createLogAction(game, openLogFlow), want);
    return actions;
  }
  function createGamePageLink(game) {
    const name = game.name || game.game_name || 'Untitled game';
    const link = document.createElement('button');
    link.type = 'button';
    link.className = 'game-page-link';
    link.textContent = 'Game page';
    link.setAttribute('aria-label', 'Open the game page for ' + name);
    link.addEventListener('click', (event) => {
      event.stopPropagation();
      openGamePageFor(game);
    });
    return link;
  }

  function wrapCardWithToggle(card, game, openLogFlow) {
    const shell = document.createElement('div');
    shell.className = 'card-shell';
    shell.appendChild(card);
    if (openLogFlow) {
      /* Discover: card click = game page, Log/Want small below. */
      shell.appendChild(createCardActions(game, openLogFlow));
    } else {
      shell.appendChild(createWishlistToggle(game));
      shell.appendChild(createGamePageLink(game));
    }
    return shell;
  }

  function createWishlistCard(item) {
    const name = item.game_name || 'Untitled game';
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'card';
    card.setAttribute('aria-label', 'Log ' + name + ' as finished');

    const wrap = document.createElement('span');
    wrap.className = 'cover-wrap';
    wrap.appendChild(createCover(item.cover_url, name, undefined, item.appid));

    const shelfStatus = ['playing', 'abandoned'].includes(item.shelf_status)
      ? item.shelf_status : 'want';
    /* No status chip on the cover and no status repeat in the
       meta: status lives in the filter counts and the Move menu
       (prototype, Dan 2026-12-28). */

    const overlay = document.createElement('span');
    overlay.className = 'card-overlay';
    overlay.setAttribute('aria-hidden', 'true');
    const overlayAction = document.createElement('span');
    overlayAction.className = 'card-overlay-action is-cta';
    overlayAction.textContent = '+ Log as finished';
    overlay.appendChild(overlayAction);
    wrap.appendChild(overlay);
    card.appendChild(wrap);

    const title = document.createElement('span');
    title.className = 'card-name';
    title.textContent = name;
    card.appendChild(title);

    const meta = document.createElement('span');
    meta.className = 'card-meta';
    meta.textContent = 'Added ' + formatDate(item.added_at);
    card.appendChild(meta);

    card.addEventListener('click', () => {
      openLog({
        game: {
          name,
          appid: item.appid === undefined ? null : item.appid,
          cover_url: item.cover_url || null,
          platform: item.platform || null,
          igdb_id: igdbIdOf(item),
          source: 'wishlist',
        },
        subtitle: 'You wanted to play ' + name + '. Score the ending — saving moves it to your diary.',
      });
    });

    const shell = document.createElement('div');
    shell.className = 'card-shell';
    shell.appendChild(card);

    /* Move menu (prototype): one quiet word-action under the
       card opens the sections; current section marked, Remove
       lives in the same menu. No chip + three buttons repeating
       the status three times. */
    const moveWrap = document.createElement('div');
    moveWrap.className = 'shelf-move-wrap';
    const move = document.createElement('button');
    move.type = 'button';
    move.className = 'shelf-move';
    move.textContent = 'Move \u25be';
    move.setAttribute('aria-haspopup', 'menu');
    move.setAttribute('aria-expanded', 'false');
    move.setAttribute('aria-label', 'Move ' + name + ' to another shelf section');
    const menu = document.createElement('div');
    menu.className = 'shelf-move-menu';
    menu.setAttribute('role', 'menu');
    menu.hidden = true;
    const closeMenu = () => {
      menu.hidden = true;
      move.setAttribute('aria-expanded', 'false');
      document.removeEventListener('pointerdown', onOutside, true);
      document.removeEventListener('scroll', onScroll, true);
    };
    const onOutside = (event) => {
      if (!moveWrap.contains(event.target)) closeMenu();
    };
    /* Scrolling the page or switching screens dismisses the menu
       instead of leaving it floating over other cards. */
    const onScroll = (event) => {
      if (!menu.contains(event.target)) closeMenu();
    };
    [['want', 'Want'], ['playing', 'Playing'], ['abandoned', 'Abandoned']]
      .forEach(([status, label]) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.setAttribute('role', 'menuitemradio');
        b.setAttribute('aria-checked', String(status === shelfStatus));
        b.className = 'shelf-move-item' + (status === shelfStatus ? ' is-current' : '');
        b.textContent = (status === shelfStatus ? '\u2713 ' : '') + label;
        b.addEventListener('click', () => { closeMenu(); setShelfStatus(item, status); });
        menu.appendChild(b);
      });
    const pageItem = document.createElement('button');
    pageItem.type = 'button';
    pageItem.setAttribute('role', 'menuitem');
    pageItem.className = 'shelf-move-item';
    pageItem.textContent = 'Game page';
    pageItem.addEventListener('click', () => {
      closeMenu();
      openGamePageFor({ name, appid: item.appid,
        cover_url: item.cover_url, igdb_id: igdbIdOf(item) });
    });
    menu.appendChild(pageItem);
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.setAttribute('role', 'menuitem');
    remove.className = 'shelf-move-item is-remove';
    remove.textContent = 'Remove from shelf';
    remove.addEventListener('click', () => {
      closeMenu();
      toggleWishlist({ name, appid: item.appid, cover_url: item.cover_url, igdb_id: igdbIdOf(item) });
    });
    menu.appendChild(remove);
    move.addEventListener('click', (event) => {
      event.stopPropagation();
      const opening = menu.hidden;
      document.querySelectorAll('.shelf-move-menu:not([hidden])')
        .forEach((m) => {
          m.hidden = true;
          m.parentElement?.querySelector('.shelf-move')
            ?.setAttribute('aria-expanded', 'false');
        });
      menu.hidden = !opening;
      move.setAttribute('aria-expanded', String(opening));
      if (opening) {
        document.addEventListener('pointerdown', onOutside, true);
        document.addEventListener('scroll', onScroll, true);
        menu.querySelector('.is-current')?.focus({ preventScroll: true });
      } else {
        closeMenu();
      }
    });
    menu.addEventListener('keydown', (event) => {
      const items = [...menu.querySelectorAll('button')];
      const i = items.indexOf(document.activeElement);
      if (event.key === 'Escape') { closeMenu(); move.focus(); }
      if (event.key === 'ArrowDown') { event.preventDefault(); items[(i + 1) % items.length].focus(); }
      if (event.key === 'ArrowUp') { event.preventDefault(); items[(i - 1 + items.length) % items.length].focus(); }
    });
    moveWrap.append(move, menu);
    shell.appendChild(moveWrap);
    return shell;
  }

  async function setShelfStatus(item, status) {
    const current = ['playing', 'abandoned'].includes(item.shelf_status)
      ? item.shelf_status : 'want';
    if (status === current) return;
    try {
      const saved = await invoke('set_wishlist_status', { id: item.id, status });
      const index = state.wishlist.findIndex((x) => x.id === item.id);
      if (index >= 0 && saved) state.wishlist[index] = saved;
      window.SPAnalytics?.track('shelf_status_changed', { status });
      showToast('“' + (item.game_name || 'Game') + '” → ' +
        (status === 'playing' ? 'Playing' : status === 'abandoned' ? 'Abandoned' : 'Want') + '.');
    } catch (err) {
      showToast(errorMessage(err), 'warning');
    } finally {
      renderWishlistSurfaces();
    }
  }

  function renderWishlist() {
    const count = state.wishlist.length;
    els.wishlistCount.textContent = String(count);
    const playing = state.wishlist.filter((x) => x.shelf_status === 'playing').length;
    els.wishlistSubtitle.textContent = count
      ? count + (count === 1 ? ' game' : ' games') + ' on the shelf' +
        (playing ? ' · ' + playing + ' being played now' : '') +
        '. Click a cover when you beat it.'
      : 'Games waiting for their ending.';
    if (els.shelfFilters) {
      els.shelfFilters.querySelectorAll('[data-shelf-count]').forEach((span) => {
        const key = span.dataset.shelfCount;
        const n = key === 'all' ? count : state.wishlist.filter((x) =>
          (['playing', 'abandoned'].includes(x.shelf_status) ? x.shelf_status : 'want') === key).length;
        span.textContent = String(n);
      });
      els.shelfFilters.querySelectorAll('[data-shelf]').forEach((b) => {
        const active = b.dataset.shelf === state.shelfFilter;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-selected', String(active));
      });
    }
    const visible = state.shelfFilter === 'all'
      ? state.wishlist
      : state.wishlist.filter((x) =>
          (['playing', 'abandoned'].includes(x.shelf_status) ? x.shelf_status : 'want')
            === state.shelfFilter);
    els.wishlistLoading.hidden = !state.loadingWishlist;
    els.wishlistEmpty.hidden = state.loadingWishlist || count > 0;
    els.wishlistGrid.hidden = state.loadingWishlist || visible.length === 0;
    els.wishlistGrid.textContent = '';
    visible.forEach((item, index) => {
      const card = createWishlistCard(item);
      card.style.setProperty('--i', String(Math.min(index, 18)));
      els.wishlistGrid.appendChild(card);
    });
  }

  async function loadWishlist() {
    state.loadingWishlist = true;
    renderWishlist();
    try {
      const data = await invoke('list_wishlist');
      state.wishlist = Array.isArray(data) ? data : [];
      return null;
    } catch (err) {
      state.wishlist = [];
      return 'want-to-play list (' + errorMessage(err) + ')';
    } finally {
      state.loadingWishlist = false;
      // The pill on Library/Discover cards is the want indicator,
      // and those grids may have rendered before this list landed.
      renderWishlistSurfaces();
    }
  }

  /* ---------------- Library ---------------- */

  function createLibraryCard(game) {
    const name = game.name || 'Untitled game';
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'card';
    card.setAttribute('aria-label', 'Log ' + name + ' as finished');
    if (game.install_dir) card.title = game.install_dir;

    const wrap = document.createElement('span');
    wrap.className = 'cover-wrap';
    wrap.appendChild(createCover(game.cover_url, name, undefined, game.appid, game.cover_urls));

    const badges = document.createElement('span');
    badges.className = 'card-badges';
    if (inDiary(game) && !appendScoreBadge(wrap, game)) {
      const badge = document.createElement('span');
      badge.className = 'card-badge is-logged';
      badge.textContent = 'In diary';
      badges.appendChild(badge);
    }
    // No "Want to play" badge: the ✓ Want pill in the opposite
    // corner is the single indicator (and the control). A second
    // label only crowded the top of the cover.
    if (badges.childNodes.length) wrap.appendChild(badges);

    const overlay = document.createElement('span');
    overlay.className = 'card-overlay';
    overlay.setAttribute('aria-hidden', 'true');
    const overlayAction = document.createElement('span');
    overlayAction.className = 'card-overlay-action is-cta';
    overlayAction.textContent = '+ Log as finished';
    overlay.appendChild(overlayAction);
    wrap.appendChild(overlay);
    card.appendChild(wrap);

    const title = document.createElement('span');
    title.className = 'card-name';
    title.textContent = name;
    card.appendChild(title);

    const meta = document.createElement('span');
    meta.className = 'card-meta';
    meta.textContent = 'Steam library';
    card.appendChild(meta);

    card.addEventListener('click', () => {
      openLog({ game, subtitle: 'Logging ' + name + ' from your library.' });
    });
    return wrapCardWithToggle(card, game);
  }

  /* Steam tools installed beside games (Dan, 2026-12-30):
     hidden from Library only -- state.games keeps them, no
     data is deleted and other surfaces are untouched. */
  function isSteamTool(game) {
    const appid = String(game?.steam_appid ?? game?.appid ?? '');
    if (appid === '250820' || appid === '228980') return true;
    const name = String(game?.name || '').trim().toLowerCase();
    return name === 'steamvr' ||
      name === 'steamworks common redistributables';
  }

  function libraryGames() {
    return state.games.filter((game) => !isSteamTool(game));
  }

  function filteredGames(query) {
    const needle = (query || '').trim().toLowerCase();
    if (!needle) return libraryGames();
    return libraryGames().filter((game) => {
      const name = (game.name || '').toLowerCase();
      const appid = game.appid === null || game.appid === undefined ? '' : String(game.appid);
      return name.includes(needle) || appid.includes(needle);
    });
  }

  function renderLibrary() {
    const total = libraryGames().length;
    let games = filteredGames(els.librarySearch.value);
    if (state.libraryFilter === 'in-diary') games = games.filter((g) => inDiary(g));
    if (state.libraryFilter === 'not-logged') games = games.filter((g) => !inDiary(g));
    if (state.libraryFilter === 'on-shelf') games = games.filter((g) => wishlistItemFor(g));
    const byName = (a, b) => (a.name || '').localeCompare(b.name || '');
    if (state.librarySort === 'name') games.sort(byName);
    if (state.librarySort === 'name-desc') games.sort((a, b) => byName(b, a));
    if (state.librarySort === 'score') {
      const score = (g) => {
        const e = diaryEntryFor(g);
        const r = e ? clampRating(e.rating) : null;
        return r === null ? -1 : r;
      };
      games.sort((a, b) => score(b) - score(a) || byName(a, b));
    }
    if (els.libraryFilters) {
      els.libraryFilters.querySelectorAll('[data-library-filter]').forEach((b) => {
        const active = b.dataset.libraryFilter === state.libraryFilter;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-pressed', String(active));
      });
    }
    if (els.librarySort) {
      els.librarySort.querySelectorAll('[data-library-sort]').forEach((b) => {
        const active = b.dataset.librarySort === state.librarySort;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-pressed', String(active));
      });
    }
    els.libraryCount.textContent = String(total);
    els.librarySubtitle.textContent = total
      ? total + ' installed ' + (total === 1 ? 'game' : 'games') +
        ' detected. Click a cover to log it.'
      : 'Installed Steam games detected on this PC.';

    els.libraryLoading.hidden = !state.loadingGames;
    els.libraryGrid.hidden = state.loadingGames || games.length === 0;
    els.libraryEmpty.hidden = state.loadingGames || games.length > 0;

    if (total === 0) {
      els.libraryEmptyTitle.textContent = 'Steam library not found';
      els.libraryEmptyText.textContent = isTauri
        ? 'No installed Steam games were detected. You can still log a finished game by entering its title manually.'
        : 'Open the Hundy desktop app so it can look for your Steam library. You can still preview the log form here.';
      els.libraryEmptyLog.hidden = false;
    } else if (games.length === 0) {
      els.libraryEmptyTitle.textContent = state.libraryFilter === 'all' ? 'No games match your search' : 'Nothing in this filter';
      els.libraryEmptyText.textContent = 'Try a different title, or clear the search to see your whole library.';
      els.libraryEmptyLog.hidden = true;
    }

    els.libraryGrid.textContent = '';
    games.forEach((game, index) => {
      const card = createLibraryCard(game);
      card.style.setProperty('--i', String(Math.min(index, 18)));
      els.libraryGrid.appendChild(card);
    });
  }

  /* ---------------- Discover (Steam + IGDB, one grid) ----------------
     Popular is Steam top sellers; search queries Steam AND the
     IGDB catalog in parallel and merges: Steam row preferred
     (cover, installed state), IGDB twin folds its id in, IGDB-
     only games (console, retro) append. Card click opens the
     game page; Log game / Want are small actions below it. */

  /* Per-render identity indexes: card creation used to scan
     games/entries/wishlist for every one of 40 cards. */
  function discoverContext() {
    const bySteam = (list) => new Set(list.map(steamIdOf).filter(Boolean));
    const diaryByKey = new Map();
    state.entries.forEach((e) => {
      const s = steamIdOf(e), i = igdbIdOf(e);
      if (s) diaryByKey.set('s' + s, e);
      if (i) diaryByKey.set('i' + i, e);
    });
    return {
      installedSteam: bySteam(state.games),
      diaryByKey,
      diaryEntry: (game) => {
        const s = steamIdOf(game), i = igdbIdOf(game);
        return (s && diaryByKey.get('s' + s)) ||
          (i && diaryByKey.get('i' + i)) || diaryEntryFor(game);
      },
    };
  }

  /* Card/suggestion meta is platforms only (Dan, 2026-12-29):
     no technical origin ("Steam + IGDB catalog"). Steam reads
     as a platform like PlayStation/Xbox and replaces PC when
     the game has a Steam identity, never duplicating it; an
     IGDB-only game shows its own platforms as they are. */
  function platformNames(game, limit) {
    const plats = [];
    const push = (name) => {
      if (name && !plats.includes(name)) plats.push(name);
    };
    const onSteam = steamIdOf(game) !== null;
    if (onSteam) push('Steam');
    (game.platforms || []).forEach((name) => {
      if (onSteam && (name === 'PC' || name === 'Steam')) return;
      push(name);
    });
    if (!plats.length && game.platform) push(game.platform);
    const cap = limit || 4;
    return { shown: plats.slice(0, cap), extra: Math.max(0, plats.length - cap) };
  }

  function platformMeta(game, limit) {
    const { shown, extra } = platformNames(game, limit);
    return shown.join(' \u00b7 ') + (extra ? ' +' + extra : '');
  }

  /* Logo-only platform row (Dan, 2026-12-30): marks at one
     height, no text beside them; the name appears only when a
     platform has no mark art or its image fails. */
  function appendPlatformLogos(container, game, limit) {
    const { shown, extra } = platformNames(game, limit);
    shown.forEach((name) => {
      if (window.SPPlatform) {
        container.appendChild(
          window.SPPlatform.mark(name, game, { logoOnly: true }));
      } else {
        const text = document.createElement('span');
        text.textContent = name;
        text.setAttribute('data-i18n-skip', '');
        container.appendChild(text);
      }
    });
    if (extra) {
      const more = document.createElement('span');
      more.className = 'platform-more';
      more.textContent = '+' + extra;
      container.appendChild(more);
    }
    return shown.length;
  }

  function createDiscoverCard(game, ctx) {
    const name = game.name || 'Untitled game';
    const steamId = steamIdOf(game);
    const installed = Boolean(game.installed) ||
      (steamId !== null && ctx.installedSteam.has(steamId));
    const diaryEntry = ctx.diaryEntry(game);
    const logged = Boolean(game.in_diary) || Boolean(diaryEntry);
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'card';
    card.setAttribute('aria-label', 'Open the game page for ' + name);

    const wrap = document.createElement('span');
    wrap.className = 'cover-wrap';
    wrap.appendChild(createCover(game.cover_url, name, undefined, steamId, game.cover_urls));

    // Want state lives on the small action below the card;
    // badges here are for diary/installed, so nothing overlaps it.
    if (installed || logged) {
      const badges = document.createElement('span');
      badges.className = 'card-badges';
      if (logged && !appendScoreBadge(wrap, game, diaryEntry)) {
        const badge = document.createElement('span');
        badge.className = 'card-badge is-logged';
        badge.textContent = 'In diary';
        badges.appendChild(badge);
      }
      if (installed) {
        const badge = document.createElement('span');
        badge.className = 'card-badge';
        badge.textContent = 'Installed';
        badges.appendChild(badge);
      }
      wrap.appendChild(badges);
    }

    const overlay = document.createElement('span');
    overlay.className = 'card-overlay';
    overlay.setAttribute('aria-hidden', 'true');
    const overlayAction = document.createElement('span');
    overlayAction.className = 'card-overlay-action is-cta';
    overlayAction.textContent = 'Game page';
    overlay.appendChild(overlayAction);
    wrap.appendChild(overlay);
    card.appendChild(wrap);

    const title = document.createElement('span');
    title.className = 'card-name';
    title.textContent = name;
    card.appendChild(title);

    /* One meta line: platforms merged from both catalogs, so a
       Steam game that also lives on PlayStation/Xbox says so
       here and the log panel can offer the choice. Platform
       names are content, never translated. */
    const metaText = platformMeta(game);
    if (metaText) {
      const meta = document.createElement('span');
      meta.className = 'card-meta card-platforms';
      meta.setAttribute('data-i18n-skip', '');
      meta.textContent = metaText;
      card.appendChild(meta);
    }

    card.addEventListener('click', () => openGamePageFor(game));
    const intent = () => prefetchArt([game],
      { priority: 3, banners: true, bannerLimit: 1 });
    card.addEventListener('pointerenter', intent);
    card.addEventListener('focus', intent);
    const openLogFlow = () => openLog({
      game: {
        name,
        appid: steamId,
        steam_appid: steamId,
        cover_url: game.cover_url || null,
        banner_url: game.banner_url || null,
        platform: game.platform || null,
        platforms: game.platforms || [],
        igdb_id: igdbIdOf(game),
        source: 'catalog',
      },
      subtitle: 'Logging ' + name + ' from the catalog.',
    });
    return wrapCardWithToggle(card, game, openLogFlow);
  }

  /* Relevance of a title to the typed query. Steam search is
     fuzzy and happily returns a full page with no title token
     in common ("Zelda Breath" -> unrelated Steam rows); IGDB
     knows the actual game. Ranking the merged list by title
     relevance -- Steam preferred on ties, full Steam identity
     kept on dedupe -- is what puts the real match on top
     instead of burying IGDB-only games under 40 Steam rows
     (Dan, 2026-12-29). */
  function searchRelevance(query, game) {
    const qTokens = normTitle({ name: query }).split(' ').filter(Boolean);
    const title = normTitle(game);
    if (!qTokens.length || !title) return 0;
    const tTokens = title.split(' ');
    let score = 0;
    qTokens.forEach((token) => {
      if (tTokens.includes(token)) score += 10;
      else if (tTokens.some((t) => t.startsWith(token) ||
        token.startsWith(t))) score += 5;
      else if (title.includes(token)) score += 3;
    });
    if (title === qTokens.join(' ')) score += 50;
    else if (title.startsWith(qTokens.join(' '))) score += 20;
    /* All query tokens present beats a longer partial title. */
    if (qTokens.every((token) => tTokens.includes(token))) {
      score += 15 - Math.min(10, tTokens.length);
    }
    return score;
  }

  /* Merge Steam + IGDB search results without obvious
     duplicates. An IGDB row whose external Steam id (or exact
     normalized title) matches a Steam row folds its
     igdb_id/platforms into that row and disappears; the rest
     join the list and everything is ranked by relevance to
     the query, Steam winning ties. */
  function mergeDiscoverResults(steamGames, igdbGames, query) {
    const merged = (steamGames || []).map((g) => ({
      ...g,
      platforms: [...new Set([
        ...(g.platforms || []),
        ...(steamIdOf(g) ? ['PC'] : []),
      ])],
    }));
    const bySteam = new Map(), byTitle = new Map();
    merged.forEach((g) => {
      const s = steamIdOf(g);
      if (s) bySteam.set(s, g);
      const t = normTitle(g);
      if (t && !byTitle.has(t)) byTitle.set(t, g);
    });
    (igdbGames || []).forEach((g) => {
      const s = steamIdOf(g);
      const titleTwin = byTitle.get(normTitle(g));
      const twin = (s && bySteam.get(s)) ||
        (titleTwin && (!s || !steamIdOf(titleTwin) ||
          steamIdOf(titleTwin) === s) &&
          (!igdbIdOf(titleTwin) || !igdbIdOf(g) ||
            igdbIdOf(titleTwin) === igdbIdOf(g)) ? titleTwin : null);
      if (twin) {
        if (!igdbIdOf(twin) && igdbIdOf(g)) twin.igdb_id = igdbIdOf(g);
        if (!twin.banner_url && g.banner_url) twin.banner_url = g.banner_url;
        /* Platforms merge, never replace: Steam says PC, IGDB
           adds PlayStation/Xbox, the log panel offers all. */
        twin.platforms = [...new Set([
          ...(twin.platforms || []), ...(g.platforms || [])])];
        if (!twin.year && g.year) twin.year = g.year;
        return;
      }
      /* An exact-search DLC/expansion that matches a Steam base
         game by title was folded above only when it is the same
         identity; a distinct exact hit keeps its kind label. */
      merged.push({ ...g, source: 'igdb' });
    });
    if (query) {
      merged.forEach((g, i) => {
        g._rank = searchRelevance(query, g) +
          (steamIdOf(g) ? 1 : 0);
        g._order = i;
      });
      merged.sort((a, b) => b._rank - a._rank || a._order - b._order);
      merged.forEach((g) => { delete g._rank; delete g._order; });
    }
    return merged;
  }

  // Two modes, one grid: no query (or under 2 chars) shows the
  // popular-now list; a real query shows search results. Clearing the
  // search falls back to popular, which stays loaded for the session.
  /* Discover's single poster moment: the top popular game,
     full-bleed inside the content area, banner art as ground,
     rank labelled on the accent mass. Community average needs
     an IGDB match plus sign-in (game page), which a Steam
     popular row does not carry -- the mass labels what is
     true here instead of inventing a number. */
  let featuredKey = null;
  function renderDiscoverFeatured(hasQuery, loading, games) {
    const host = els.discoverFeatured;
    const poster = els.discoverPoster;
    if (!host || !poster) return;
    const game = !hasQuery && !loading ? games[0] : null;
    /* Rebuilding the hero mass (art chain, canvas squares) on
       every renderDiscover was a visible stall; same featured
       game + same diary/want state keeps the existing DOM. */
    const key = game
      ? String(steamIdOf(game) ?? igdbIdOf(game) ?? game.name) + '|' +
        inDiary(game) + '|' + Boolean(wishlistItemFor(game))
      : null;
    if (key !== null && key === featuredKey && host.childNodes.length) {
      host.hidden = false;
      return;
    }
    featuredKey = key;
    host.hidden = !game;
    host.textContent = '';
    /* The art mass and the hit button live on the poster, not
       in the featured slot: the bleed runs behind the whole
       page head, search included (Dan, 2026-12-28). Clear the
       previous pair before deciding -- no featured game, no
       bleed, the head goes back to plain ground. */
    poster.querySelectorAll(':scope > .hero-mass, :scope > .discover-featured-hit')
      .forEach((node) => node.remove());
    poster.classList.toggle('has-featured', Boolean(game));
    if (!game) return;
    const name = game.name || 'Untitled game';
    /* Same poster recipe as the Diary hero (Dan, 2026-12-28):
       banner fills the right mass and dissolves into breathing
       squares toward the title, cut initial inverting over the
       art, rank where the Diary score sits. No flat accent slab
       with a smooth fade. */
    const mass = buildHeroMass(name, heroArtChain(game), heroPortraitChain(game), game);
    const copy = document.createElement('div');
    copy.className = 'discover-featured-copy';
    const eyebrow = document.createElement('p');
    eyebrow.className = 'hero-meta discover-featured-eyebrow';
    eyebrow.textContent = 'Popular now on Steam';
    const outlined = document.createElement('p');
    outlined.className = 'hero-finished discover-featured-outlined';
    outlined.textContent = 'Discover';
    outlined.setAttribute('aria-hidden', 'true');
    const title = document.createElement('h3');
    title.className = 'hero-title discover-featured-title';
    title.textContent = name;
    const actions = document.createElement('div');
    actions.className = 'hero-actions discover-featured-actions';
    const log = document.createElement('button');
    log.type = 'button';
    log.className = 'btn btn-primary';
    log.textContent = inDiary(game) ? 'Log again' : 'Log as finished';
    const openFeaturedLog = () => openLog({
      game: { name, appid: steamIdOf(game), steam_appid: steamIdOf(game),
        igdb_id: igdbIdOf(game), cover_url: game.cover_url || null,
        platforms: game.platforms || [],
        source: 'catalog' },
      subtitle: 'Logging ' + name + ' from the catalog.',
    });
    log.addEventListener('click', openFeaturedLog);
    const featuredPage = document.createElement('button');
    featuredPage.type = 'button';
    featuredPage.className = 'btn btn-ghost';
    featuredPage.textContent = 'Game page';
    featuredPage.addEventListener('click', () => openGamePageFor(game));
    actions.append(log, featuredPage, createWishlistToggle(game));
    copy.append(eyebrow, outlined, title, actions);
    const rankBox = document.createElement('div');
    rankBox.className = 'hero-scorebox discover-featured-rankbox';
    const cap = document.createElement('p');
    cap.className = 'hero-yourscore';
    cap.textContent = 'Top seller';
    const sub = document.createElement('p');
    sub.className = 'hero-rec';
    sub.textContent = 'Right now';
    const rank = document.createElement('p');
    rank.className = 'hero-score discover-featured-rank';
    rank.textContent = '#1';
    rank.setAttribute('aria-label', 'Number 1 top seller right now');
    rankBox.append(cap, sub, rank);
    /* The whole hero is clickable (Dan, 2026-12-28): a stretched
       hit button over the poster, under the head and the copy
       (pointer-events off there, search and actions keep their
       own clicks -- clicking the search, its label or the
       suggestion dropdown never opens the log). */
    const hit = document.createElement('button');
    hit.type = 'button';
    hit.className = 'discover-featured-hit';
    hit.setAttribute('aria-label', 'Open the game page for ' + name);
    hit.addEventListener('click', () => openGamePageFor(game));
    poster.prepend(mass, hit);
    host.append(copy, rankBox);
  }
  function renderDiscover() {
    const d = state.discover;
    const hasQuery = d.query.trim().length >= 2;
    const games = hasQuery ? d.results : d.popular;
    const loading = hasQuery ? d.loading : d.popularLoading;
    const error = hasQuery ? d.error : d.popularError;

    els.discoverLoading.textContent = hasQuery
      ? 'Searching Steam and IGDB…'
      : 'Loading popular games…';
    // The hint is only the pre-first-open placeholder; once popular
    // loading starts, loading/grid/empty states own the tab.
    els.discoverHint.hidden =
      hasQuery || loading || d.popularLoaded || Boolean(error);
    els.discoverLoading.hidden = !loading;
    els.discoverGrid.hidden = loading || games.length === 0;
    const showEmpty = !loading && games.length === 0 &&
      (hasQuery ? Boolean(error) || d.searched : Boolean(error) || d.popularLoaded);
    els.discoverEmpty.hidden = !showEmpty;

    if (showEmpty) {
      if (hasQuery && error) {
        els.discoverEmptyTitle.textContent = 'Search unavailable';
        els.discoverEmptyText.textContent = error +
          ' Your diary and library keep working offline.';
        els.discoverRetry.hidden = false;
      } else if (hasQuery) {
        els.discoverEmptyTitle.textContent = 'No games found';
        els.discoverEmptyText.textContent =
          'No match in the Steam or IGDB catalogs for “' + d.query.trim() +
          '”. Try a shorter title, or log it manually.';
        els.discoverRetry.hidden = true;
      } else if (error) {
        els.discoverEmptyTitle.textContent = 'Popular games unavailable';
        els.discoverEmptyText.textContent = error +
          ' Your diary and library keep working offline.';
        els.discoverRetry.hidden = false;
      } else {
        els.discoverEmptyTitle.textContent = 'No popular games right now';
        els.discoverEmptyText.textContent =
          'Steam returned an empty popular list. Try again in a ' +
          'moment, or search for a game above.';
        els.discoverRetry.hidden = false;
      }
    }

    if (els.discoverManual) {
      els.discoverManual.hidden = !(showEmpty && hasQuery);
    }
    /* IGDB failure is named, never swallowed: Steam-only
       results must not pretend the full catalog was searched
       (Dan, 2026-12-29). */
    if (els.discoverCatalogNote) {
      const note = hasQuery && !loading ? d.catalogError : null;
      els.discoverCatalogNote.hidden = !note;
      els.discoverCatalogNote.textContent = note || '';
    }
    renderDiscoverFeatured(hasQuery, loading, games);
    renderDiscoverGrid(games, hasQuery);
  }

  /* Lazy grid pages: first batch paints immediately, the rest
     appends near the viewport. 40 cards + covers up front (and
     a full rebuild on every wishlist toggle) was the Discover
     stall; offscreen cards now cost nothing. */
  let discoverBatchObserver = null;
  let discoverRenderSeq = 0;
  function renderDiscoverGrid(games, hasQuery) {
    const seq = ++discoverRenderSeq;
    if (discoverBatchObserver) {
      discoverBatchObserver.disconnect();
      discoverBatchObserver = null;
    }
    const ctx = discoverContext();
    prefetchArt(games, { limit: 36, priority: 2, banners: true, bannerLimit: 6 });
    const BATCH = 18;
    let shown = 0;
    els.discoverGrid.textContent = '';
    const appendBatch = () => {
      if (seq !== discoverRenderSeq) return;
      const slice = games.slice(shown, shown + BATCH);
      const frag = document.createDocumentFragment();
      slice.forEach((game, i) => {
        const card = createDiscoverCard(game, ctx);
        card.style.setProperty('--i', String(Math.min(shown + i, 18)));
        frag.appendChild(card);
      });
      shown += slice.length;
      els.discoverGrid.appendChild(frag);
      if (shown < games.length && 'IntersectionObserver' in window) {
        const sentinel = document.createElement('div');
        sentinel.className = 'grid-sentinel';
        sentinel.setAttribute('aria-hidden', 'true');
        els.discoverGrid.appendChild(sentinel);
        discoverBatchObserver = new IntersectionObserver((entries) => {
          if (!entries.some((e) => e.isIntersecting)) return;
          discoverBatchObserver.disconnect();
          discoverBatchObserver = null;
          sentinel.remove();
          appendBatch();
        }, { rootMargin: '700px' });
        discoverBatchObserver.observe(sentinel);
      } else if (shown < games.length) {
        appendBatch();
      }
    };
    appendBatch();
  }

  // Lazy, once per session: the first Discover opening (or the first
  // return to an empty search) fetches popular; later openings and
  // search clears reuse the loaded list with no new call. A failed
  // load stays unloaded, so retry / reopening tries again.
  async function loadDiscoverPopular() {
    const d = state.discover;
    if (d.popularLoaded || d.popularLoading) return;
    d.popularLoading = true;
    d.popularError = null;
    renderDiscover();
    try {
      const data = await fetchStorePage('', d.page || 0);
      const games = Array.isArray(data)
        ? data
        : (data && Array.isArray(data.games) ? data.games : []);
      d.popular = games;
      d.popularStale = Boolean(data && !Array.isArray(data) && data.stale);
      d.popularLoaded = games.length > 0;
      if (!d.popularLoaded) {
        d.popularError = 'Steam returned no popular games right now.';
      }
    } catch (err) {
      d.popularError = isTauri
        ? errorMessage(err)
        : 'Popular games load in the desktop app.';
    } finally {
      d.popularLoading = false;
      renderDiscover();
    }
  }

  /* 40 per page, cached for 30 minutes so going back is instant. */
  const storePages = new Map();
  async function fetchStorePage(term, page) {
    const key = term + '|' + page;
    let hit = storePages.get(key);
    if (!hit || Date.now() - hit.at > 30 * 60000) {
      const data = await invoke('store_page', { term, page });
      hit = { at: Date.now(), games: data.games, hasMore: data.has_more };
      storePages.set(key, hit);
    }
    state.discover.hasMore = hit.hasMore;
    return hit;
  }

  function goToStorePage(step) {
    const d = state.discover;
    d.page = Math.max(0, (d.page || 0) + step);
    d.popularLoaded = false;
    retryDiscover();
    document.getElementById('discoverView')?.scrollIntoView({ behavior: 'smooth' });
  }
  const pager = document.createElement('nav');
  pager.className = 'pager';
  pager.innerHTML = '<button class="btn btn-ghost" type="button">Previous</button><span></span>' +
    '<button class="btn btn-ghost" type="button">Next</button>';
  els.discoverSearch.ownerDocument.getElementById('discoverGrid').after(pager);
  const [prev, next] = pager.querySelectorAll('button');
  prev.onclick = () => goToStorePage(-1);
  next.onclick = () => goToStorePage(1);
  function updatePager() {
    const d = state.discover;
    const page = d.page || 0;
    const busy = d.loading || d.popularLoading;
    pager.hidden = !page && !d.hasMore;
    pager.querySelector('span').textContent = 'Page ' + (page + 1);
    prev.disabled = busy || !page;
    next.disabled = busy || !d.hasMore;
  }
  new MutationObserver(updatePager).observe(document.getElementById('discoverGrid'),
    { childList: true, attributes: true });

  async function runDiscoverSearch() {
    const d = state.discover;
    const query = els.discoverSearch.value.trim();
    d.query = query;
    if (query.length < 2) {
      d.seq++; // an in-flight search must not overwrite popular
      d.results = [];
      d.loading = false;
      d.error = null;
      d.searched = false;
      renderDiscover();
      loadDiscoverPopular();
      return;
    }
    const seq = ++d.seq;
    d.loading = true;
    d.error = null;
    d.catalogError = null;
    renderDiscover();
    try {
      /* Unified search: Steam page + IGDB catalog in parallel,
         merged without duplicates. IGDB only joins page 1 (it
         has no paging here) and its failure never kills Steam
         results -- signed out with no keys it simply abstains,
         the Any-platform section below explains why. Steam
         failure with IGDB results still shows those. */
      const page = d.page || 0;
      const [steam, igdb] = await Promise.allSettled([
        fetchStorePage(query, page),
        page === 0 && window.SPCatalog?.canSearch?.()
          ? window.SPCatalog.search(query)
          : Promise.resolve([]),
      ]);
      if (seq !== d.seq) return; // a newer search superseded this one
      const steamGames = steam.status === 'fulfilled'
        ? steam.value.games : [];
      const igdbGames = igdb.status === 'fulfilled' ? igdb.value : [];
      if (igdb.status === 'rejected') {
        d.catalogError = 'IGDB catalog search failed: ' +
          errorMessage(igdb.reason) +
          ' Showing Steam results only.';
      } else if (page === 0 && !window.SPCatalog?.canSearch?.()) {
        d.catalogError = 'Showing Steam results only. Sign in ' +
          'with Discord to search the full IGDB catalog too.';
      }
      if (steam.status === 'rejected' && !igdbGames.length) {
        throw steam.reason;
      }
      d.results = mergeDiscoverResults(steamGames, igdbGames, query);
      d.searched = true;
      window.SPAnalytics?.track('discover_search', { result_bucket: d.results.length === 0 ? '0' : d.results.length < 10 ? '1-9' : '10+' });
    } catch (err) {
      if (seq !== d.seq) return;
      d.results = [];
      d.searched = true;
      d.error = isTauri
        ? errorMessage(err)
        : 'Catalog search runs in the desktop app.';
    } finally {
      if (seq === d.seq) {
        d.loading = false;
        renderDiscover();
      }
    }
  }

  /* Steam-style search (Dan, 2026-12-28): typing only opens a
     suggestion dropdown; the page itself updates on Enter.
     Clicking a suggestion opens the game page, same as a card. */
  let suggestSeq = 0;
  let suggestItems = [];
  let suggestActive = -1;
  function closeSuggestions() {
    suggestSeq++;
    suggestItems = [];
    suggestActive = -1;
    if (els.discoverSuggest) {
      els.discoverSuggest.hidden = true;
      els.discoverSuggest.textContent = '';
    }
    els.discoverSearch.setAttribute('aria-expanded', 'false');
    els.discoverSearch.removeAttribute('aria-activedescendant');
  }
  function paintSuggestActive() {
    if (!els.discoverSuggest) return;
    [...els.discoverSuggest.children].forEach((row, i) => {
      row.classList.toggle('is-active', i === suggestActive);
      row.setAttribute('aria-selected', String(i === suggestActive));
    });
    if (suggestActive >= 0) {
      els.discoverSearch.setAttribute('aria-activedescendant',
        'discoverSuggest-' + suggestActive);
      els.discoverSuggest.children[suggestActive]
        ?.scrollIntoView({ block: 'nearest' });
    } else {
      els.discoverSearch.removeAttribute('aria-activedescendant');
    }
  }
  function openSuggestGame(game) {
    closeSuggestions();
    openGamePageFor(game);
  }
  async function runSuggestions() {
    const query = els.discoverSearch.value.trim();
    if (query.length < 2 || !els.discoverSuggest) return;
    const seq = ++suggestSeq;
    try {
      /* Suggestions search both catalogs and dedupe like the
         grid: one Path of Exile 2, Steam row carrying the IGDB
         platforms, never three rows for one game. */
      const [steam, igdb] = await Promise.allSettled([
        fetchStorePage(query, 0),
        window.SPCatalog?.canSearch?.()
          ? window.SPCatalog.search(query)
          : Promise.resolve([]),
      ]);
      if (seq !== suggestSeq) return;
      const steamGames = steam.status === 'fulfilled'
        ? steam.value.games || [] : [];
      const igdbGames = igdb.status === 'fulfilled' ? igdb.value : [];
      if (steam.status === 'rejected' && !igdbGames.length) {
        throw steam.reason;
      }
      suggestItems = mergeDiscoverResults(steamGames, igdbGames, query)
        .slice(0, 8);
      const catalogNote = igdb.status === 'rejected'
        ? 'IGDB catalog search failed: ' + errorMessage(igdb.reason)
        : !window.SPCatalog?.canSearch?.()
          ? 'Steam only — sign in to search the full IGDB catalog.'
          : null;
      suggestActive = -1;
      const host = els.discoverSuggest;
      host.textContent = '';
      if (!suggestItems.length) {
        const empty = document.createElement('p');
        empty.className = 'discover-suggest-empty';
        empty.textContent = 'No matches — press Enter to search anyway.';
        host.appendChild(empty);
      }
      suggestItems.forEach((game, i) => {
        const row = document.createElement('button');
        row.type = 'button';
        row.id = 'discoverSuggest-' + i;
        row.className = 'discover-suggest-item';
        row.setAttribute('role', 'option');
        row.setAttribute('aria-selected', 'false');
        row.appendChild(createCover(game.cover_url, game.name || 'Game',
          'cover discover-suggest-cover', game.appid, game.cover_urls));
        const copy = document.createElement('span');
        copy.className = 'discover-suggest-copy';
        const title = document.createElement('strong');
        title.textContent = game.name || 'Untitled game';
        const meta = document.createElement('span');
        /* Platforms only, same rule as the card. Status is the
           fallback only when a game carries no platform at all,
           so the row never shows technical catalog origin. */
        const plats = platformMeta(game, 3);
        meta.textContent = plats ||
          (inDiary(game) ? 'In your diary'
            : state.games.some((g) => String(g.appid) === String(game.appid))
              ? 'Installed' : '');
        if (plats) meta.setAttribute('data-i18n-skip', '');
        meta.hidden = !meta.textContent;
        copy.append(title, meta);
        row.appendChild(copy);
        row.addEventListener('click', () => openSuggestGame(game));
        row.addEventListener('pointerenter', () => {
          suggestActive = i; paintSuggestActive();
        });
        host.appendChild(row);
      });
      if (catalogNote) {
        const note = document.createElement('p');
        note.className = 'discover-suggest-empty';
        note.textContent = catalogNote;
        host.appendChild(note);
      }
      host.hidden = false;
      els.discoverSearch.setAttribute('aria-expanded', 'true');
    } catch {
      if (seq === suggestSeq) closeSuggestions();
    }
  }
  function queueDiscoverSearch() {
    const d = state.discover;
    window.clearTimeout(d.timer);
    if (els.discoverSearch.value.trim().length < 2) {
      closeSuggestions();
      d.page = 0;
      runDiscoverSearch();
      return;
    }
    d.timer = window.setTimeout(runSuggestions, 300);
  }
  function commitDiscoverSearch() {
    const d = state.discover;
    window.clearTimeout(d.timer);
    closeSuggestions();
    d.page = 0;
    d.popularLoaded = false;
    runDiscoverSearch();
  }

  function retryDiscover() {
    if (els.discoverSearch.value.trim().length >= 2) {
      runDiscoverSearch();
    } else {
      loadDiscoverPopular();
    }
  }

  /* ---------------- Capture ---------------- */

  function updateCaptureUI() {
    const running = state.capture.running;
    els.captureDot.className = 'capture-dot ' + (
      running ? 'is-running' : state.captureKnown ? 'is-stopped' : 'is-unknown'
    );
    // Sidebar copy stays plain: the feature name on top, one simple
    // recording state underneath. The backend's technical status
    // message (fps / encoder / buffer) never reaches this panel.
    els.captureTitle.textContent = 'Capture Game';
    els.captureMessage.textContent = state.captureBusy
      ? (running ? 'Stopping…' : 'Starting…')
      : state.captureLoading
        ? 'Checking…'
        : running
          ? 'Recording'
          : state.captureKnown
            ? 'Not recording'
            : isTauri
              ? 'Status unknown'
              : 'Desktop app only';
    els.captureMessage.removeAttribute('title');

    els.captureToggle.disabled = !isTauri || state.captureLoading || state.captureBusy;
    /* The block is the control (Dan, 2026-12-28): triangle to
       start, square to stop, beside the label -- no big button
       underneath. Words live in the status line and in the
       accessible name/tooltip. */
    const action = running ? 'Stop recording' : 'Start recording';
    els.captureToggle.setAttribute('aria-label', action);
    els.captureToggle.title = action;
    els.captureToggle.setAttribute('aria-pressed', String(running));
    // Settings > Capture game is the same real state, mirrored.
    if (els.captureGameToggle) {
      els.captureGameToggle.checked = running;
      els.captureGameToggle.disabled =
        !isTauri || state.captureLoading || state.captureBusy;
    }
    els.captureToggle.classList.toggle('is-running', running);
    if (els.captureSymbol) {
      els.captureSymbol.className =
        'capture-symbol ' + (running ? 'is-stop' : 'is-play');
    }
  }

  async function loadCapture() {
    state.captureLoading = true;
    updateCaptureUI();
    try {
      const data = await invoke('capture_status');
      if (data && typeof data === 'object') {
        state.capture = {
          running: Boolean(data.running),
          message: typeof data.message === 'string' ? data.message : '',
        };
        state.captureKnown = true;
      }
      return null;
    } catch (err) {
      state.captureKnown = false;
      state.capture = { running: false, message: '' };
      return 'recording status (' + errorMessage(err) + ')';
    } finally {
      state.captureLoading = false;
      updateCaptureUI();
    }
  }

  async function toggleCapture() {
    if (!isTauri || state.captureBusy) return;
    const command = state.capture.running ? 'stop_capture' : 'start_capture';
    state.captureBusy = true;
    updateCaptureUI();
    setSettingsStatus('Saving…', 'saving');
    try {
      const data = await invoke(command);
      if (data && typeof data === 'object' && 'running' in data) {
        state.capture = {
          running: Boolean(data.running),
          message: typeof data.message === 'string' ? data.message : '',
        };
        state.captureKnown = true;
      } else {
        const loadError = await loadCapture();
        if (loadError) showError('Recording changed, but its status could not be refreshed: ' + loadError);
      }
      window.SPAnalytics?.track('capture_toggled', { running: state.capture.running });
      setSettingsStatus('', 'saved');
      showToast(
        state.capture.running
          ? 'Capture Game is recording.'
          : 'Capture Game is not recording.'
      );
    } catch (err) {
      setSettingsStatus(
        'Could not ' + (command === 'start_capture' ? 'start' : 'stop') +
          ' recording: ' + errorMessage(err), 'error');
      showToast(
        'Could not ' + (command === 'start_capture' ? 'start' : 'stop') +
          ' recording: ' + errorMessage(err),
        'error'
      );
      state.captureKnown = false;
      state.capture = { running: state.capture.running, message: '' };
    } finally {
      state.captureBusy = false;
      updateCaptureUI();
    }
  }

  /* ---------------- Start with Windows ----------------
     The autostart plugin's registration is the source of truth; this
     checkbox and the tray check item both mirror it, and Rust emits
     hundy://autostart-changed when either side flips it. */

  function updateAutostartUI() {
    els.autostartToggle.checked = state.autostart.enabled;
    els.autostartToggle.disabled =
      !isTauri || !state.autostart.known || state.autostart.busy;
  }

  async function loadAutostart() {
    if (!isTauri) {
      updateAutostartUI();
      return;
    }
    try {
      state.autostart.enabled = Boolean(await invoke('get_autostart'));
      state.autostart.known = true;
    } catch (err) {
      state.autostart.known = false;
    }
    updateAutostartUI();
  }

  async function toggleAutostart() {
    if (!isTauri || state.autostart.busy) return;
    const want = els.autostartToggle.checked;
    state.autostart.busy = true;
    updateAutostartUI();
    setSettingsStatus('Saving…', 'saving');
    try {
      // Trust the state Rust reports back, not the requested one.
      state.autostart.enabled = Boolean(
        await invoke('set_autostart', { enabled: want })
      );
      state.autostart.known = true;
      setSettingsStatus('', 'saved');
      showToast(
        state.autostart.enabled
          ? 'Hundy will start with Windows, minimized to the tray.'
          : 'Hundy will no longer start with Windows.'
      );
    } catch (err) {
      setSettingsStatus('Could not change autostart: ' + errorMessage(err), 'error');
      showToast('Could not change autostart: ' + errorMessage(err), 'error');
    } finally {
      state.autostart.busy = false;
      updateAutostartUI();
    }
  }

  /* ---------------- Settings ----------------
     Rust owns the persisted settings; this view mirrors them. Every
     change saves immediately via set_settings, and the
     hundy://settings-changed event (also fired by our own save)
     keeps this window and the toast in sync. */

  const MODAL_POSITIONS = [
    'left-top', 'center-top', 'right-top',
    'left-middle', 'center', 'right-middle',
    'left-bottom', 'center-bottom', 'right-bottom',
  ];
  const MODAL_POSITION_NAMES = {
    'left-top': 'Left top', 'center-top': 'Center top', 'right-top': 'Right top',
    'left-middle': 'Left middle', center: 'Center', 'right-middle': 'Right middle',
    'left-bottom': 'Left bottom', 'center-bottom': 'Center bottom',
    'right-bottom': 'Right bottom',
  };


  /* Hotkey canonical form mirrors core `canonical_hotkey`:
     "ctrl+alt+f9". Ctrl/Alt/Win plus a key, or a function key
     (alone or with Shift). Anything else would fire while typing
     or cannot be registered globally. */
  const HOTKEY_DEFAULT = 'ctrl+alt+f9';
  const HOTKEY_KEYS = new Set([
    'space', 'enter', 'tab', 'backspace', 'delete', 'insert',
    'home', 'end', 'pageup', 'pagedown', 'arrowup', 'arrowdown',
    'arrowleft', 'arrowright', 'minus', 'equal', 'bracketleft',
    'bracketright', 'semicolon', 'quote', 'comma', 'period',
    'slash', 'backslash', 'backquote',
  ]);
  function canonicalHotkey(raw) {
    if (typeof raw !== 'string') return null;
    const flags = { ctrl: false, alt: false, shift: false, meta: false };
    let key = null;
    for (const part of raw.split('+')) {
      const token = part.trim().toLowerCase().replace(/[\s_-]/g, '');
      if (!token) return null;
      const alias = { control: 'ctrl', option: 'alt', win: 'meta',
        windows: 'meta', cmd: 'meta', command: 'meta', super: 'meta' }[token];
      const flag = flags[token] !== undefined ? token : alias;
      if (flag) {
        if (flags[flag]) return null;
        flags[flag] = true;
        continue;
      }
      const isKey = /^[a-z0-9]$/.test(token) || HOTKEY_KEYS.has(token) ||
        (/^f([1-9]|1\d|2[0-4])$/.test(token));
      if (!isKey || key) return null;
      key = token;
    }
    if (!key) return null;
    const functionKey = /^f\d+$/.test(key);
    if (!flags.ctrl && !flags.alt && !flags.meta && !functionKey) return null;
    return ['ctrl', 'alt', 'shift', 'meta'].filter((f) => flags[f])
      .concat(key).join('+');
  }
  const HOTKEY_LABELS = {
    ctrl: 'Ctrl', alt: 'Alt', shift: 'Shift', meta: 'Win',
    pageup: 'PageUp', pagedown: 'PageDown', arrowup: 'Up',
    arrowdown: 'Down', arrowleft: 'Left', arrowright: 'Right',
    bracketleft: '[', bracketright: ']', semicolon: ';',
    quote: "'", comma: ',', period: '.', slash: '/',
    backslash: '\\', backquote: '`', minus: '-', equal: '=',
  };
  function hotkeyParts(canonical) {
    return String(canonical || HOTKEY_DEFAULT).split('+').map((part) =>
      HOTKEY_LABELS[part] ||
      (part.length === 1 ? part.toUpperCase()
        : part.charAt(0).toUpperCase() + part.slice(1)));
  }
  function hotkeyLabel(canonical) {
    return hotkeyParts(canonical).join('+');
  }

  function normalizeSettings(data) {
    const raw = data && typeof data === 'object'
      ? (data.settings && typeof data.settings === 'object' ? data.settings : data)
      : {};
    const duration = Math.round(Number(raw.watermark_duration_secs));
    const buffer = Math.round(Number(raw.buffer_minutes));
    return {
      modal_position: raw.modal_position === 'bottom-right'
        ? 'right-bottom'
        : MODAL_POSITIONS.includes(raw.modal_position)
          ? raw.modal_position
          : 'left-middle',
      watermark_enabled: Boolean(raw.watermark_enabled),
      watermark_duration_secs: Number.isFinite(duration)
        ? Math.min(15, Math.max(2, duration))
        : 5,
      clips_dir: typeof raw.clips_dir === 'string' && raw.clips_dir.trim()
        ? raw.clips_dir.trim()
        : null,
      audio_tracks: {
        game: !raw.audio_tracks || raw.audio_tracks.game !== false,
        discord: !raw.audio_tracks || raw.audio_tracks.discord !== false,
        mic: !raw.audio_tracks || raw.audio_tracks.mic !== false,
      },
      game_audio_mode: raw.game_audio_mode === 'system' ? 'system' : 'isolated',
      card_author: typeof raw.card_author === 'string' && raw.card_author.trim()
        ? raw.card_author.trim()
        : 'Player',
      buffer_minutes: Number.isFinite(buffer)
        ? Math.min(30, Math.max(1, buffer))
        : 5,
      accent_color: window.SPAccent.ids.includes(raw.accent_color)
        ? raw.accent_color
        /* Missing/invalid in settings: keep the mirrored colour
           already on screen instead of snapping to the default. */
        : window.SPAccent.current().id,
      share_audience: ['community', 'friends', 'offline'].includes(raw.share_audience)
        ? raw.share_audience
        : 'friends',
      share_audience_asked: Boolean(raw.share_audience_asked),
      hotkey: canonicalHotkey(raw.hotkey) || HOTKEY_DEFAULT,
      language: ['en', 'pt-BR'].includes(raw.language)
        ? raw.language
        : (window.SPI18n ? window.SPI18n.current() : 'en'),
      ui_scale_percent: window.HundyScale
        ? window.HundyScale.normalize(raw.ui_scale_percent)
        : 100,
    };
  }

  /* Session truth for Settings: signed in, account rows exist and
     the status pill reads "All changes saved"; signed out, only
     this PC is saved and the pill says so. account.js/privacy.js
     announce login/logout/delete with hundy:session-changed
     so every Settings surface reacts without a reload. */
  function settingsSession() {
    try {
      const session = JSON.parse(localStorage.getItem('hundy.session'));
      return session && typeof session.access === 'string' ? session : null;
    } catch { return null; }
  }

  function setSettingsStatus(text, kind) {
    state.settingsStatusKind = kind || 'saved';
    const label = text || (settingsSession()
      ? 'All changes saved' : 'Saved on this PC');
    if (els.settingsStatusText) els.settingsStatusText.textContent = label;
    else if (els.settingsStatus) els.settingsStatus.textContent = label;
    if (els.settingsStatus) {
      els.settingsStatus.className =
        'set-status' + (kind && kind !== 'saved' ? ' is-' + kind : '');
    }
  }

  /* Shared with account.js, privacy.js, analytics.js and
     discord-bot.js: every real change passes through Saving… and
     lands back on the saved text that matches persistence. */
  window.SPSettings = {
    saving: () => setSettingsStatus('Saving…', 'saving'),
    saved: () => setSettingsStatus('', 'saved'),
    error: (message) => setSettingsStatus(message, 'error'),
    refresh: () => {
      if (state.settingsStatusKind === 'saved') setSettingsStatus('', 'saved');
    },
  };

  function renderSettingsSession() {
    const signedIn = Boolean(settingsSession());
    if (els.audienceRow) els.audienceRow.hidden = !signedIn;
    if (els.discordBotRow) els.discordBotRow.hidden = !signedIn;
    window.SPSettings.refresh();
  }


  /* Hotkey recorder (Settings). Change suspends the global hotkey
     in the shell, captures the next combination, validates it with
     the same rules as core, then saves through set_settings --
     which registers the new combination before persisting and
     keeps the previous one on conflict. Esc, clicking elsewhere
     or losing window focus cancels and resumes the old hotkey. */
  let hotkeyRecording = false;
  let hotkeyBusy = false;

  function paintHotkey(parts, recording) {
    if (!els.hotkeyKeys) return;
    els.hotkeyKeys.textContent = '';
    parts.forEach((part, index) => {
      if (index) {
        const plus = document.createElement('span');
        plus.setAttribute('aria-hidden', 'true');
        plus.textContent = '+';
        els.hotkeyKeys.appendChild(plus);
      }
      const kbd = document.createElement('kbd');
      kbd.textContent = part;
      els.hotkeyKeys.appendChild(kbd);
    });
    els.hotkeyKeys.classList.toggle('is-recording', Boolean(recording));
    els.hotkeyKeys.setAttribute('aria-label', parts.join(' plus '));
  }

  function setHotkeyStatus(text, isError) {
    if (!els.hotkeyStatus) return;
    els.hotkeyStatus.textContent = text || '';
    els.hotkeyStatus.classList.toggle('is-error', Boolean(isError));
  }

  function renderHotkey(editable) {
    if (!hotkeyRecording) paintHotkey(hotkeyParts(state.settings.hotkey), false);
    if (els.hotkeyChange) {
      els.hotkeyChange.disabled = !editable || hotkeyBusy;
      els.hotkeyChange.textContent = hotkeyRecording ? 'Press a combination…' : 'Change';
    }
    if (els.hotkeyReset) {
      els.hotkeyReset.disabled = !editable || hotkeyBusy || hotkeyRecording ||
        state.settings.hotkey === HOTKEY_DEFAULT;
    }
  }

  async function resumeHotkey() {
    if (!isTauri) return true;
    try { await invoke('resume_hotkey'); return true; }
    catch (err) { setHotkeyStatus(errorMessage(err), true); return false; }
  }

  async function cancelHotkeyRecording(message) {
    if (!hotkeyRecording) return;
    hotkeyRecording = false;
    paintHotkey(hotkeyParts(state.settings.hotkey), false);
    setHotkeyStatus(message || '');
    renderSettings();
    await resumeHotkey();
  }

  async function startHotkeyRecording() {
    if (!isTauri || !state.settingsKnown || hotkeyRecording || hotkeyBusy) return;
    hotkeyRecording = true;
    setHotkeyStatus('Press the new combination. Esc cancels.');
    renderSettings();
    try { await invoke('suspend_hotkey'); }
    catch { /* recording still works; the old hotkey may fire */ }
  }

  const HOTKEY_CODE_KEYS = {
    Space: 'space', Enter: 'enter', NumpadEnter: 'enter', Tab: 'tab',
    Backspace: 'backspace', Delete: 'delete', Insert: 'insert',
    Home: 'home', End: 'end', PageUp: 'pageup', PageDown: 'pagedown',
    ArrowUp: 'arrowup', ArrowDown: 'arrowdown',
    ArrowLeft: 'arrowleft', ArrowRight: 'arrowright',
    Minus: 'minus', Equal: 'equal', BracketLeft: 'bracketleft',
    BracketRight: 'bracketright', Semicolon: 'semicolon',
    Quote: 'quote', Comma: 'comma', Period: 'period', Slash: 'slash',
    Backslash: 'backslash', Backquote: 'backquote',
  };
  function hotkeyKeyFromEvent(event) {
    const code = event.code || '';
    if (/^Key[A-Z]$/.test(code)) return code.slice(3).toLowerCase();
    if (/^Digit[0-9]$/.test(code)) return code.slice(5);
    if (/^F([1-9]|1\d|2[0-4])$/.test(code)) return code.toLowerCase();
    return HOTKEY_CODE_KEYS[code] || null;
  }

  async function onHotkeyRecordKey(event) {
    if (!hotkeyRecording) return;
    event.preventDefault();
    event.stopPropagation();
    if (event.repeat) return;
    if (event.code === 'Escape') {
      await cancelHotkeyRecording('Cancelled — ' +
        hotkeyLabel(state.settings.hotkey) + ' is still your hotkey.');
      return;
    }
    const modifiers = [];
    if (event.ctrlKey) modifiers.push('ctrl');
    if (event.altKey) modifiers.push('alt');
    if (event.shiftKey) modifiers.push('shift');
    if (event.metaKey) modifiers.push('meta');
    const key = hotkeyKeyFromEvent(event);
    if (!key) {
      const modifierOnly = ['ControlLeft', 'ControlRight', 'AltLeft',
        'AltRight', 'ShiftLeft', 'ShiftRight', 'MetaLeft', 'MetaRight']
        .includes(event.code);
      if (modifierOnly) {
        paintHotkey(hotkeyParts(modifiers.join('+') + '+…'), true);
        setHotkeyStatus('Press the new combination. Esc cancels.');
      } else {
        setHotkeyStatus('That key cannot be part of a global hotkey. ' +
          'Try a letter, number, function or navigation key. Esc cancels.', true);
      }
      return;
    }
    const candidate = modifiers.concat(key).join('+');
    const canonical = canonicalHotkey(candidate);
    if (!canonical) {
      setHotkeyStatus(hotkeyLabel(candidate) + ' would fire while typing. ' +
        'Add Ctrl, Alt or Win — or use a function key. Esc cancels.', true);
      paintHotkey(hotkeyParts(candidate), true);
      return;
    }
    hotkeyRecording = false;
    hotkeyBusy = true;
    paintHotkey(hotkeyParts(canonical), false);
    setHotkeyStatus('Registering ' + hotkeyLabel(canonical) + '…');
    renderSettings();
    const saved = await saveSettings({ ...state.settings, hotkey: canonical });
    hotkeyBusy = false;
    if (saved) {
      /* Re-recording the same combination never re-registered it
         (it was suspended); resume covers that, and is a no-op
         when the shell already registered the new one. */
      if (await resumeHotkey()) {
        setHotkeyStatus(hotkeyLabel(state.settings.hotkey) + ' is your hotkey now.');
      }
    } else {
      await resumeHotkey();
      setHotkeyStatus('That hotkey could not be registered — another app ' +
        'may already use it. ' + hotkeyLabel(state.settings.hotkey) +
        ' is still your hotkey.', true);
    }
    renderSettings();
  }

  function renderSettings() {
    const editable = isTauri && state.settingsKnown;
    /* Only settings truth may repaint the accent. Before
       get_settings lands (and if it fails) state.settings is a
       placeholder; applying it overwrote the mirrored accent
       with the default and fired hundy:accent-changed, which
       also released the opening splash early in purple. The
       mirror accent.js painted in <head> stands until real
       settings arrive. Save flows render with settingsKnown
       true, so live accent changes still apply at once. */
    if (state.settingsKnown) {
      window.SPAccent.apply(state.settings.accent_color);
    }
    if (window.HundyScale) {
      window.HundyScale.apply(state.settings.ui_scale_percent);
    }
    if (els.uiScale) {
      if (document.activeElement !== els.uiScale) {
        els.uiScale.value = String(state.settings.ui_scale_percent);
      }
      els.uiScale.disabled = !editable;
    }
    if (els.uiScaleValue) {
      els.uiScaleValue.textContent = state.settings.ui_scale_percent + '%';
    }
    els.accentOptions.querySelectorAll('input[name="accentColor"]')
      .forEach((input) => {
        input.checked = input.value === state.settings.accent_color;
        input.disabled = !editable;
      });
    document.querySelectorAll('input[name="language"]').forEach((input) => {
      input.checked = input.value === state.settings.language;
      input.disabled = !editable;
    });
    if (window.SPI18n && state.settingsKnown) {
      window.SPI18n.set(state.settings.language);
    }
    els.shareAudienceInputs.forEach((input) => {
      input.checked = input.value === state.settings.share_audience;
      input.disabled = !editable;
    });
    els.modalPositionInputs.forEach((input) => {
      input.checked = input.value === state.settings.modal_position;
      input.disabled = !editable;
    });
    const positionName = document.getElementById('modalPositionName');
    if (positionName) {
      const name = MODAL_POSITION_NAMES[state.settings.modal_position] || '';
      const parts = name.split(' ');
      positionName.textContent = 'Selected · ' + parts[0] +
        (parts.length > 1 ? ' · ' + parts.slice(1).join(' ').toLowerCase() : '');
    }
    if (els.accentPreviewName) {
      const accent = window.SPAccent.byId(state.settings.accent_color);
      els.accentPreviewName.textContent =
        accent.name + ' · ' + accent.hex.toUpperCase();
    }
    if (els.reduceMotionToggle) {
      els.reduceMotionToggle.checked = Boolean(window.SPMotion?.chosen());
    }
    // Recording length: segmented presets, with a custom value
    // outside the set kept as its own checked segment, never
    // silently rounded to a preset.
    const bufferValue = state.settings.buffer_minutes;
    const isPreset = [1, 5, 10, 15].includes(bufferValue);
    if (els.bufferCustomSegment) {
      els.bufferCustomSegment.hidden = isPreset;
      if (!isPreset && els.bufferCustomSegmentText) {
        els.bufferCustomSegmentText.textContent = bufferValue + ' min';
      }
    }
    els.bufferSegmentInputs.forEach((input) => {
      input.checked = isPreset
        ? Number(input.value) === bufferValue
        : input.value === 'custom';
      input.disabled = !editable || input.value === 'custom';
    });
    els.watermarkToggle.checked = state.settings.watermark_enabled;
    els.watermarkToggle.disabled = !editable;
    els.watermarkDuration.value = String(state.settings.watermark_duration_secs);
    els.watermarkDuration.disabled = !editable;
    if (document.activeElement !== els.cardAuthor) {
      els.cardAuthor.value = state.settings.card_author;
    }
    els.cardAuthor.disabled = !editable;
    if (document.activeElement !== els.bufferMinutes) {
      els.bufferMinutes.value = String(state.settings.buffer_minutes);
    }
    els.bufferMinutes.disabled = !editable;
    renderBufferEstimate(state.settings.buffer_minutes);
    els.bufferMinutesText.textContent = bufferLabel();
    els.trackGameToggle.checked = state.settings.audio_tracks.game;
    els.trackDiscordToggle.checked = state.settings.audio_tracks.discord;
    els.trackMicToggle.checked = state.settings.audio_tracks.mic;
    [els.trackGameToggle, els.trackDiscordToggle, els.trackMicToggle]
      .forEach((input) => { input.disabled = !editable; });
    els.gameAudioModeInputs.forEach((input) => {
      input.checked = input.value === state.settings.game_audio_mode;
      input.disabled = !editable;
    });
    // Show the resolved folder; do not clobber text being typed.
    if (document.activeElement !== els.clipsDirInput) {
      els.clipsDirInput.value =
        state.settings.clips_dir || state.resolvedClipsDir || '';
    }
    els.clipsDirInput.disabled = !editable;
    els.clipsDirBrowse.disabled = !editable;
    els.clipsDirDefault.disabled = !editable || !state.settings.clips_dir;
    if (els.clipsDirOpen) els.clipsDirOpen.disabled = !editable;
    if (els.clipsStorageRefresh) els.clipsStorageRefresh.disabled = !editable;
    renderHotkey(editable);
    els.settingsNote.hidden = isTauri;
    renderSettingsSession();
    // Buffer length shows up in the capture panel and the log
    // form's clip copy too; keep every surface in step.
    updateCaptureUI();
    updateClipUI();
  }

  function renderBufferEstimate(minutes) {
    const value = Math.round(Number(minutes));
    if (!Number.isFinite(value)) return;
    const clamped = Math.min(30, Math.max(1, value));
    const estimate = bufferDiskEstimate(clamped);
    els.bufferEstimate.textContent =
      'About ' + estimate.typical + ' of disk for a typical 1080p60 ' +
      'recording, up to about ' + estimate.max + ' at the encoder ' +
      'bitrate cap. Hundy holds roughly that much on disk ' +
      'while Capture Game is recording.';
  }

  async function loadSettings() {
    if (!isTauri) {
      renderSettings();
      return;
    }
    try {
      state.settings = normalizeSettings(await invoke('get_settings'));
      state.resolvedClipsDir = String(await invoke('get_clips_dir') || '');
      state.settingsKnown = true;
      setSettingsStatus('', 'saved');
      loadClipsStorage();
    } catch (err) {
      state.settingsKnown = false;
      setSettingsStatus('Could not load settings: ' + errorMessage(err), 'error');
    }
    renderSettings();
  }

  async function saveSettings(next) {
    if (!isTauri || !state.settingsKnown) return false;
    const previous = state.settings;
    const seq = ++state.settingsSeq;
    state.settings = normalizeSettings(next);
    renderSettings();
    setSettingsStatus('Saving…');
    try {
      const saved = await invoke('set_settings', { settings: state.settings });
      if (seq !== state.settingsSeq) return false; // a newer change superseded this one
      const changed = Object.keys(state.settings).filter((k) =>
        JSON.stringify(state.settings[k]) !== JSON.stringify(previous[k]));
      state.settings = normalizeSettings(saved);
      changed.forEach((k) => window.SPAnalytics?.track('settings_changed', { setting: k }));
      try {
        state.resolvedClipsDir = String(await invoke('get_clips_dir') || '');
      } catch (ignored) { /* display refresh only */ }
      renderSettings();
      setSettingsStatus('', 'saved');
      if (changed.includes('clips_dir')) loadClipsStorage();
      return true;
    } catch (err) {
      if (seq !== state.settingsSeq) return false;
      state.settings = previous;
      renderSettings();
      setSettingsStatus('Could not save: ' + errorMessage(err), 'error');
      return false;
    }
  }

  /* Storage used: real count + bytes of the clips folder from
     Rust. There is no storage limit in the app, so this stays an
     honest readout -- no bar against an invented cap. */
  function formatBytes(bytes) {
    const value = Number(bytes);
    if (!Number.isFinite(value) || value <= 0) return '0 B';
    const units = ['B', 'KB', 'MB', 'GB', 'TB'];
    let size = value, unit = 0;
    while (size >= 1024 && unit < units.length - 1) { size /= 1024; unit += 1; }
    return (unit === 0 ? String(Math.round(size)) : size.toFixed(1)) + ' ' + units[unit];
  }

  let clipsStorageSeq = 0;
  async function loadClipsStorage() {
    if (!els.clipsStorageUsed) return;
    if (!isTauri) {
      els.clipsStorageUsed.textContent = 'Desktop app only.';
      return;
    }
    const seq = ++clipsStorageSeq;
    els.clipsStorageUsed.textContent = 'Counting…';
    try {
      const usage = await invoke('clips_storage_usage');
      if (seq !== clipsStorageSeq) return;
      const files = Number(usage?.files) || 0;
      els.clipsStorageUsed.textContent =
        formatBytes(usage?.bytes) + ' · ' + files +
        (files === 1 ? ' file' : ' files');
      if (usage?.path) els.clipsStorageUsed.title = String(usage.path);
    } catch (err) {
      if (seq !== clipsStorageSeq) return;
      els.clipsStorageUsed.textContent =
        'Could not count the clips folder: ' + errorMessage(err);
    }
  }

  /* About: real version, real update check, real legal texts.
     Terms and Privacy show their complete texts in-app, generated
     from docs/TERMS.md and docs/PRIVACY.md into src/legal-text.js
     by scripts/generate-legal-text.py -- never summaries. */
  function showLegalDialog(title, blocks) {
    window.SPDialog.openLegal({
      title,
      blocks,
      actions: [{ label: 'Close', value: 'close' }],
    });
  }


  function setupAbout() {
    (async () => {
      let version = '';
      try {
        version = String(await window.__TAURI__?.app?.getVersion?.() || '');
      } catch { /* fall through to the Rust command */ }
      if (!version && isTauri) {
        try { version = String(await invoke('app_version') || ''); }
        catch { /* honest dash below */ }
      }
      if (els.appVersion) els.appVersion.textContent = version || '—';
    })();
    /* Check for updates + the quiet update card live in
       src/update.js (same state in the corner and in About). */
    els.openTerms?.addEventListener('click', () => {
      if (window.SPTerms?.show) window.SPTerms.show();
    });
    els.openPrivacy?.addEventListener('click', () =>
      showLegalDialog('Privacy Policy', window.SPLegal?.privacy || []));
  }

  /* ---------------- Now playing ---------------- */

  function updateNowPlaying(running) {
    state.runningGame = running && typeof running === 'object' ? running : null;
    const name = state.runningGame
      ? state.runningGame.matched_name || state.runningGame.title
      : null;
    if (!name) {
      els.nowPlaying.hidden = true;
      els.nowPlayingText.textContent = '';
      return;
    }
    let text = 'Now playing: ' + name;
    if (state.runningGame.process_name &&
        state.runningGame.process_name !== name) {
      text += ' (' + state.runningGame.process_name + ')';
    }
    els.nowPlayingText.textContent = text;
    els.nowPlayingText.title = text;
    els.nowPlaying.hidden = false;
  }

  async function loadRunningGame() {
    if (!isTauri) return;
    try {
      updateNowPlaying(await invoke('get_running_game'));
    } catch (err) {
      // Detection is a bonus; never block the diary on it.
      updateNowPlaying(null);
    }
  }

  /* ---------------- Data loading ---------------- */

  async function loadEntries() {
    state.loadingEntries = true;
    renderDiary();
    try {
      const data = await invoke('list_entries');
      state.entries = Array.isArray(data) ? data : [];
      sortEntries();
      return null;
    } catch (err) {
      state.entries = [];
      return 'diary (' + errorMessage(err) + ')';
    } finally {
      state.loadingEntries = false;
      renderDiary();
    }
  }

  async function loadGames() {
    state.loadingGames = true;
    renderLibrary();
    renderGameResults();
    try {
      const data = await invoke('list_installed_games');
      state.games = Array.isArray(data) ? data : [];
      if (!state.libraryCounted) {
        state.libraryCounted = true;
        const n = state.games.length;
        window.SPAnalytics?.track('library_imported', {
          games_bucket: n === 0 ? '0' : n < 50 ? '1-49' : n < 200 ? '50-199' : '200+',
        });
        window.SPCatalog?.indexLocal?.(state.games);
      }
      return null;
    } catch (err) {
      state.games = [];
      return 'Steam library (' + errorMessage(err) + ')';
    } finally {
      state.loadingGames = false;
      renderLibrary();
      renderGameResults();
    }
  }

  async function loadAll() {
    clearError();
    if (!isTauri) {
      state.entries = [];
      state.games = [];
      state.wishlist = [];
      state.captureKnown = false;
      state.capture = { running: false, message: '' };
      renderDiary();
      renderLibrary();
      renderWishlist();
      renderGameResults();
      updateCaptureUI();
      updateNowPlaying(null);
      return;
    }
    const errors = (await Promise.all([
      loadEntries(),
      loadGames(),
      loadWishlist(),
      loadCapture(),
      loadRunningGame().then(() => null),
    ])).filter(Boolean);
    if (errors.length) {
      showError('Some Hundy data could not be loaded: ' + errors.join('; ') + '.');
    }
    /* Probable next screens, background priority: Shelf and
       Library art is ready before the first tab switch, Diary
       already queued its visible rows at higher priority. */
    prefetchArt(state.wishlist, { limit: 24, priority: 1, banners: true, bannerLimit: 4 });
    prefetchArt(state.games, { limit: 36, priority: 0 });
    prefetchArt(state.entries.slice(30), { limit: 60, priority: 0 });
    /* Profile and Diary heroes, plus the Top 10, before any click. */
    prefetchArt(favoriteEntries(), { limit: 10, priority: 2 });
    warmHero(favoriteEntries()[0] || state.entries[0]);
    warmHero(state.entries[0]);
    loadDiscoverPopular().then(() => { painted.discover = paintKey(); });
  }

  /* ---------------- Views & side panels ---------------- */

  /* Sidebar user (Dan, 2026-12-28): identity anchored at the
     foot of the fixed sidebar, always visible. Signed in it
     opens Profile; signed out it is a quiet door to Settings,
     where sign-in lives. Session is read fresh each render --
     account.js owns sign-in/out and writes the same key. */
  /* Sessions saved before the avatar was captured (or with a
     metadata shape account.js did not read) carry no avatar:
     the rodapé showed an accent block with a dot (Dan,
     2026-12-28). Heal once from the auth user endpoint and
     persist, so the real Discord avatar lands without a
     re-login. */
  let avatarHealTried = false;
  async function healSidebarAvatar(session) {
    if (avatarHealTried || !session?.access || !window.SUPABASE?.url) return;
    avatarHealTried = true;
    try {
      const res = await fetch(window.SUPABASE.url + '/auth/v1/user', {
        headers: { apikey: window.SUPABASE.key,
          Authorization: 'Bearer ' + session.access },
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) return;
      const user = await res.json();
      const meta = user?.user_metadata || {};
      const identity = user?.identities?.[0]?.identity_data || {};
      const avatar = meta.avatar_url || meta.picture ||
        identity.avatar_url || identity.picture || null;
      if (!avatar) return;
      const current = JSON.parse(localStorage.getItem('hundy.session'));
      if (!current) return;
      current.avatar = avatar;
      localStorage.setItem('hundy.session', JSON.stringify(current));
      renderSidebarUser();
    } catch { /* offline: monogram stays */ }
  }
  function renderSidebarUser() {
    if (!els.sidebarUser) return;
    let session = null;
    try { session = JSON.parse(localStorage.getItem('hundy.session')); } catch { /* offline */ }
    const name = session?.name || 'Player';
    els.sidebarUserName.textContent = name;
    els.sidebarUserMeta.textContent = session
      ? '@' + (session.username || name) : 'Sign in with Discord';
    els.sidebarUser.setAttribute('aria-label', session
      ? 'Open your profile, ' + name : 'Sign in with Discord in Settings');
    els.sidebarUser.title = session
      ? 'Open your profile' : 'Sign in with Discord in Settings';
    /* Profile has no sidebar item (Dan, 2026-12-28): the user
       card is the only door, so it carries the active state
       while the Profile screen is up. */
    /* Visible truth, not stale state: Community/Friends navigate
       outside switchView, so state.view can still say 'profile'
       while the feed is up; the focus re-render must not revive
       the card's active state next to the feed tab. */
    const communityView = document.getElementById('communityView');
    const onProfile = state.view === 'profile' &&
      !(els.profileView && els.profileView.hidden) &&
      !(communityView && !communityView.hidden);
    els.sidebarUser.classList.toggle('is-active', onProfile);
    if (onProfile) els.sidebarUser.setAttribute('aria-current', 'page');
    else els.sidebarUser.removeAttribute('aria-current');
    const AVATAR_HOSTS = ['cdn.discordapp.com', 'media.discordapp.net'];
    const avatarUrl = session?.avatar
      ? okRemoteImage(session.avatar, AVATAR_HOSTS) : null;
    const initial = (name.match(/\p{L}/u)?.[0] || 'P').toUpperCase();
    els.sidebarUserAvatar.textContent = '';
    if (avatarUrl) {
      const img = document.createElement('img');
      img.src = avatarUrl; img.alt = ''; img.referrerPolicy = 'no-referrer';
      img.onerror = () => { img.remove(); els.sidebarUserAvatar.textContent = initial; healSidebarAvatar(session); };
      els.sidebarUserAvatar.appendChild(img);
    } else {
      els.sidebarUserAvatar.textContent = initial;
      if (session) healSidebarAvatar(session);
    }
    els.sidebarUser.onclick = () => {
      let current = null;
      try { current = JSON.parse(localStorage.getItem('hundy.session')); } catch { /* offline */ }
      switchView(current ? 'profile' : 'settings');
    };
  }

  /* A tab click only repaints when its data changed since the last
     paint. The 5 min bucket lets profile counts refresh. */
  const painted = {};
  const paintKey = () => JSON.stringify([Math.floor(Date.now() / 300000),
    state.entries, state.wishlist, state.games, state.discover,
    state.profileTab, state.loadingEntries, state.loadingGames,
    localStorage.getItem('hundy.session')]);
  function renderIfChanged(view, render) {
    if (painted[view] === paintKey()) return;
    render();
    painted[view] = paintKey();
  }

  function switchView(view) {
    state.view = view;
    /* No popover survives a screen switch. */
    document.querySelectorAll('.shelf-move-menu:not([hidden])')
      .forEach((m) => {
        m.hidden = true;
        m.parentElement?.querySelector('.shelf-move')
          ?.setAttribute('aria-expanded', 'false');
      });
    window.SPAnalytics?.track('tab_viewed', { tab: view });
    // Each tab starts at its heading; keeping the old scroll offset
    // slid the new heading under the sticky topbar (clipped title).
    /* Only the content column scrolls now; the sidebar is
       structure apart from the pages (Dan, 2026-12-28). */
    document.querySelector('.app-shell > main')?.scrollTo(0, 0);
    /* Live query, never the boot snapshot: Community/Friends tabs
       are inserted by community.js after app.js loads, and routes
       that call switchView directly (user card -> Profile/Settings,
       Shelf summary, sign-in CTA) bypass the tabs click listener.
       Class and aria-selected move together on every tab, so
       exactly one item can read as selected (Dan, 2026-12-28). */
    document.querySelectorAll('.tab-button').forEach((button) => {
      const active = button.dataset.view === view;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-selected', String(active));
    });
    els.diaryView.hidden = view !== 'diary';
    els.libraryView.hidden = view !== 'library';
    els.discoverView.hidden = view !== 'discover';
    els.wishlistView.hidden = view !== 'wishlist';
    if (els.profileView) els.profileView.hidden = view !== 'profile';
    els.settingsView.hidden = view !== 'settings';
    /* Community/Friends live in their own section (community.js);
       direct switchView routes must hide it too, or the feed stays
       stacked under the new screen with its tab still marked. */
    const communityView = document.getElementById('communityView');
    if (communityView) communityView.hidden = true;
    renderSidebarUser();
    if (view === 'settings') {
      renderSettingsSession();
      if (state.settingsKnown) loadClipsStorage();
    }
    if (view === 'wishlist') renderIfChanged(view, renderWishlist);
    if (view === 'profile') renderIfChanged(view, renderProfile);
    if (view === 'discover') {
      // Re-render so badges reflect anything logged since last time,
      // and lazy-load popular on the first opening (no-op after).
      renderIfChanged(view, renderDiscover);
      loadDiscoverPopular();
      els.discoverSearch.focus({ preventScroll: true });
    }
  }

  function rememberFocus() {
    if (els.logOverlay.hidden && els.detailOverlay.hidden) {
      state.lastFocused = document.activeElement;
    }
  }

  function restoreFocus() {
    if (els.logOverlay.hidden && els.detailOverlay.hidden &&
        state.lastFocused && typeof state.lastFocused.focus === 'function') {
      state.lastFocused.focus();
    }
  }

  /* Detail and log are side panels, not modals: the page beside
     them stays visible and clickable, so there is no scroll lock.
     The body classes only tell the shell how much room to make. */
  function syncModalOpenClass(closing) {
    const detailOpen = !els.detailOverlay.hidden &&
      !(closing && els.detailOverlay.classList.contains('is-closing'));
    const logOpen = !els.logOverlay.hidden &&
      !(closing && els.logOverlay.classList.contains('is-closing'));
    document.body.classList.toggle('panel-detail-open', detailOpen);
    document.body.classList.toggle('panel-log-open', logOpen);
  }

  /* ---------------- Entry detail ---------------- */

  // Render (or re-render) the detail view for an entry. Split
  // from openDetail so a background job finishing while the
  // detail is open can swap processing → player in place,
  // without stealing focus or making the user reopen it.
  /* Detail banner dissolve (Dan, 2026-12-30): the hero art
     bleeds past the hero bottom and breaks into the vertical
     breathing squares, gone where the Review heading starts.
     Measured like the log bleed -- facts/hours change the
     distance, so a ResizeObserver keeps it honest. */
  function paintDetailHeroBleed() {
    const hero = document.querySelector('.detail-hero');
    const heading = els.detailReview?.previousElementSibling;
    if (!hero || !heading) return;
    if (!hero.dataset.bleedObserved && window.ResizeObserver) {
      hero.dataset.bleedObserved = '1';
      const observer = new ResizeObserver(() => paintDetailHeroBleed());
      observer.observe(hero);
      const body = document.querySelector('.detail-body');
      if (body) observer.observe(body);
    }
    if (els.detailOverlay?.hidden) return;
    requestAnimationFrame(() => {
      const headingTop = heading.getBoundingClientRect().top;
      const bleed = Math.max(0, Math.round(
        headingTop - hero.getBoundingClientRect().bottom));
      hero.style.setProperty('--detail-hero-bleed', bleed + 'px');
      /* Band anchored at half the big score number (Dan,
         2026-12-30): dissolve starts at the rating's
         midpoint, ends at Review. Measured, so scale and
         title length keep it honest; CSS 192px is only
         the fallback before this lands. */
      const score = els.detailRating?.getBoundingClientRect();
      if (score && score.height > 0) {
        const band = Math.round(
          headingTop - (score.top + score.height / 2));
        if (band > 48) {
          hero.style.setProperty('--hero-dissolve-h', band + 'px');
        }
      }
    });
  }

  function renderDetail(entry) {
    state.activeEntry = entry;
    const name = entry.game_name || 'Untitled game';

    /* Hero bleed (Dan, 2026-12-29): banner mass behind, portrait
       portrait cover left of the rating, title over the
       art -- same recipe as Diary/game page/log panel. */
    if (els.detailHeroMass) {
      els.detailHeroMass.textContent = '';
      els.detailHeroMass.appendChild(
        buildHeroMass(name, heroArtChain(entry), heroPortraitChain(entry),
          entry, { verticalDissolve: true }));
    }
    els.detailCover.textContent = '';
    els.detailCover.appendChild(createCover(entry.cover_url, name,
      undefined, entry.steam_appid ?? entry.appid));
    els.detailTitle.textContent = name;
    els.detailMeta.textContent = '';
    const metaDate = document.createElement('span');
    metaDate.className = 'detail-meta-date';
    metaDate.textContent = 'Finished ' + formatDate(entry.finished_at);
    els.detailMeta.appendChild(metaDate);
    if (entry.platform && window.SPPlatform) {
      /* Logo alone (Dan, 2026-12-30): no "STEAM Steam" repeat;
         the name is only the mark's fallback. Date stays left,
         logo fixed at the right end of the row (Dan,
         2026-12-30) -- less clutter beside the date. */
      const metaLogo = document.createElement('span');
      metaLogo.className = 'detail-meta-logo';
      metaLogo.appendChild(window.SPPlatform.mark(
        entry.platform, entry, { logoOnly: true }));
      els.detailMeta.appendChild(metaLogo);
    } else if (entry.platform) {
      const metaPlatform = document.createElement('span');
      metaPlatform.className = 'detail-meta-logo is-fallback';
      metaPlatform.textContent = entry.platform;
      metaPlatform.setAttribute('data-i18n-skip', '');
      els.detailMeta.appendChild(metaPlatform);
    }

    const facts = [];
    if (entry.replay) facts.push('Replay');
    if (formatHours(entry.hours_played)) facts.push(formatHours(entry.hours_played) + ' played');
    if (entryLists(entry).length) facts.push('Lists: ' + entryLists(entry).join(', '));
    if (els.detailFacts) els.detailFacts.textContent = facts.join(' · ');
    if (els.favoriteEntry) {
      els.favoriteEntry.textContent = entry.favorite ? 'Unpin from Top 10' : 'Pin to Top 10';
      els.favoriteEntry.setAttribute('aria-pressed', String(Boolean(entry.favorite)));
    }

    els.detailRating.textContent = formatRating(entry.rating);
    els.detailRating.className = 'detail-rating ' + ratingTierClass(entry.rating);

    const review = typeof entry.review === 'string' ? entry.review.trim() : '';
    els.detailReview.textContent = review || 'No review written.';
    els.detailReview.classList.toggle('is-empty', !review);
    paintDetailHeroBleed();

    const status = entryStatus(entry);
    /* The player adopts the rating row as its reactive score;
       rescue it before wiping the clip area or it dies with the
       old player. */
    const ratingRow = els.detailRating.closest('.detail-rating-row');
    const heroCopy = document.querySelector('.detail-hero-copy');
    if (ratingRow && heroCopy && !heroCopy.contains(ratingRow)) {
      heroCopy.appendChild(ratingRow);
    }
    els.detailClip.textContent = '';
    if (status === 'processing') {
      // The entry is already in the diary; the clip is still
      // being adjusted in the background. Show the processing
      // state instead of the not-yet-final clip — this view
      // swaps to the player by itself when the job lands.
      const panel = document.createElement('div');
      panel.className = 'detail-processing';
      panel.setAttribute('role', 'status');
      const spinner = document.createElement('span');
      spinner.className = 'status-spinner is-large';
      spinner.setAttribute('aria-hidden', 'true');
      panel.appendChild(spinner);
      const title = document.createElement('p');
      title.className = 'detail-processing-title';
      title.textContent = 'Processing clip…';
      panel.appendChild(title);
      const hint = document.createElement('p');
      hint.className = 'detail-processing-hint';
      hint.textContent =
        'Trim, audio tracks and the score card are being applied in ' +
        'the background. This view turns into the player when it is ready.';
      panel.appendChild(hint);
      els.detailClip.appendChild(panel);
    } else {
      if (status === 'failed') {
        const warning = document.createElement('p');
        warning.className = 'detail-clip-warning';
        warning.setAttribute('role', 'alert');
        warning.textContent =
          (typeof entry.status_message === 'string' && entry.status_message) ||
          'Clip processing failed. The best available clip was kept.';
        els.detailClip.appendChild(warning);
      }
      if (entry.clip_path) {
        const video = document.createElement('video');
        video.controls = true;
        video.preload = 'metadata';
        video.playsInline = true;
        video.src = fileSrc(entry.clip_path);
        els.detailClip.appendChild(video);

        const clipName = document.createElement('p');
        clipName.className = 'detail-clip-name';
        clipName.textContent = fileName(entry.clip_path);
        clipName.title = entry.clip_path;
        els.detailClip.appendChild(clipName);
      } else if (entry.external_media_url &&
          window.SPMedia?.renderEmbed(els.detailClip, entry.external_media_url)) {
        // External clip link: embed, nothing uploaded.
      } else {
        const empty = document.createElement('p');
        empty.className = 'detail-clip-empty';
        empty.textContent = entry.screenshot_path
          ? 'No clip — this ending is a screenshot.'
          : 'No clip attached to this entry.';
        els.detailClip.appendChild(empty);
      }
    }
    if (els.detailScreenshotWrap) {
      const shot = entry.screenshot_path || null;
      els.detailScreenshotWrap.hidden = !shot;
      if (shot) els.detailScreenshot.src = fileSrc(shot);
      else els.detailScreenshot.removeAttribute('src');
    }
  }

  /* Diary edit: the detail panel swaps its read-only body for a
     form (score, review, date, clip) in place. Saving goes through
     update_entry and re-renders list + detail from the result, so
     the panel never has to close and reopen. */
  function setDetailEditing(editing) {
    state.editingEntry = editing;
    els.detailReadonly.hidden = editing;
    els.detailEditForm.hidden = !editing;
  }

  function setEditRating(value) {
    const rating = clampRating(value);
    const shown = rating === null ? 0 : rating;
    window.SPScore?.paintScoreScale(els.editScoreScale, shown);
    els.editRatingNumber.value = shown.toFixed(1);
    els.editRatingDisplay.textContent = shown.toFixed(1);
    els.editRatingDisplay.className =
      'rating-display ' + ratingTierClass(shown);
  }

  function dateInputValue(value) {
    if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}/.test(value)) {
      return value.slice(0, 10);
    }
    const date = parseDate(value);
    if (!date) return '';
    const pad = (n) => String(n).padStart(2, '0');
    return date.getFullYear() + '-' + pad(date.getMonth() + 1) +
      '-' + pad(date.getDate());
  }

  function updateEditClipUI(statusMessage) {
    if (statusMessage) els.editClipStatus.textContent = statusMessage;
    els.editClipPath.textContent = state.editClipPath
      ? fileName(state.editClipPath)
      : '';
    els.editClipPath.title = state.editClipPath || '';
    els.editRemoveClip.hidden = !state.editClipPath;
    const busy = state.editAttachingClip || state.editSaving;
    els.editAttachClipFromPc.disabled = busy || state.editClipLocked;
    els.editAttachClipFromPc.textContent = state.editAttachingClip
      ? 'Attaching…'
      : state.editClipPath
        ? 'Replace clip from PC'
        : 'Attach clip from PC';
    els.editRemoveClip.disabled = busy || state.editClipLocked;
    els.saveEdit.disabled = busy;
    els.cancelEdit.disabled = busy;
    els.editClipBox.classList.toggle('has-clip', Boolean(state.editClipPath));
  }

  function showEditError(message) {
    els.editError.textContent = message || '';
    els.editError.hidden = !message;
  }

  function startEdit() {
    const entry = state.activeEntry;
    if (!entry || state.saving) return;
    const video = els.detailClip.querySelector('video');
    if (video) video.pause();
    openEdit(entry);
  }

  function cancelEdit() {
    if (state.editSaving || state.editAttachingClip) return;
    setDetailEditing(false);
    showEditError('');
    // The entry may have flipped processing -> ready while the
    // form was open; repaint the read-only body from the latest.
    if (state.activeEntry) renderDetail(state.activeEntry);
    els.editEntry.focus();
  }

  async function attachEditClipFromPc() {
    if (state.editAttachingClip || state.editSaving || state.editClipLocked) return;
    state.editAttachingClip = true;
    updateEditClipUI('Attaching clip…');
    showEditError('');
    try {
      const finalPath = await pickClipFromPc();
      if (finalPath) {
        state.editClipPath = finalPath;
        updateEditClipUI('Clip attached — ' + fileName(finalPath));
      } else {
        updateEditClipUI(state.editClipPath
          ? 'Clip attached — ' + fileName(state.editClipPath)
          : 'No clip attached.');
      }
    } catch (err) {
      updateEditClipUI(state.editClipPath
        ? 'Clip attached — ' + fileName(state.editClipPath)
        : 'No clip attached.');
      showEditError('Could not attach that clip: ' + errorMessage(err));
    } finally {
      state.editAttachingClip = false;
      updateEditClipUI();
    }
  }

  async function handleEditSave(event) {
    event.preventDefault();
    const entry = state.activeEntry;
    if (!entry || state.editSaving || state.editAttachingClip) return;

    const rating = clampRating(els.editRatingNumber.value);
    if (rating === null || els.editRatingNumber.value.trim() === '') {
      showEditError('Your score needs to be a number between 0 and 10.');
      els.editRatingNumber.focus();
      return;
    }
    const finishedOn = els.editFinishedDate.value;
    if (!finishedOn) {
      showEditError('Pick the date you finished this game.');
      els.editFinishedDate.focus();
      return;
    }
    const review = els.editReview.value.trim();
    const clipPath = state.editClipPath || null;
    const hoursPlayed = parseHoursInput(els.editHours.value);
    if (Number.isNaN(hoursPlayed)) {
      showEditError('Hours played needs to be a positive number, or empty.');
      els.editHours.focus();
      return;
    }
    const replay = els.editReplay.checked;
    const lists = parseListsInput(els.editLists.value);

    state.editSaving = true;
    els.saveEdit.textContent = 'Saving…';
    updateEditClipUI();
    showEditError('');
    try {
      const result = await invoke('update_entry', {
        id: entry.id,
        rating,
        review,
        finishedOn,
        clipPath,
        screenshotPath: state.editScreenshotPath || null,
        replay,
        hoursPlayed,
        lists,
      });
      // The shell may return the updated entry; otherwise merge
      // what was just saved over the copy we already hold.
      const updated = result && typeof result === 'object' &&
          (result.id !== undefined || result.game_name)
        ? { ...entry, ...result }
        : {
            ...entry,
            rating,
            review,
            finished_at: finishedOn,
            clip_path: clipPath,
            screenshot_path: state.editScreenshotPath || null,
            replay,
            hours_played: hoursPlayed,
            lists,
          };
      const changed = [
        rating !== entry.rating ? 'rating' : null,
        review !== (entry.review || '') ? 'review' : null,
        (clipPath || null) !== (entry.clip_path || null) ||
          (state.editScreenshotPath || null) !== (entry.screenshot_path || null)
          ? 'media' : null,
      ].filter(Boolean);
      window.SPAnalytics?.track('entry_edited', {
        fields_bucket: changed.length > 1 ? 'multiple' : (changed[0] || 'multiple'),
      });
      const index = state.entries.findIndex((item) => item.id === entry.id);
      if (index >= 0) state.entries[index] = updated;
      sortEntries();
      renderDiary();
      renderDiscover();
      setDetailEditing(false);
      els.deleteConfirm.hidden = true;
      els.deleteEntry.hidden = false;
      renderDetail(updated);
      showToast(
        'Updated “' + (updated.game_name || 'entry') + '” in your diary.'
      );
      els.editEntry.focus();
    } catch (err) {
      showEditError('Could not save these changes: ' + errorMessage(err));
    } finally {
      state.editSaving = false;
      els.saveEdit.textContent = 'Save changes';
      updateEditClipUI();
    }
  }

  // Origin awareness: the panel's motion starts at the height of
  // the card that was clicked, not from nowhere.
  let lastClickY = null;
  document.addEventListener('click', (e) => { lastClickY = e.clientY; }, true);
  function setPanelOrigin(overlay) {
    const panel = overlay.querySelector('.modal');
    if (panel && lastClickY !== null) panel.style.transformOrigin = 'right ' + lastClickY + 'px';
  }

  /* One panel at a time, swapped directly: clicking any card with
     a panel open replaces its content instead of stacking panels
     (the old behaviour left the log panel covering the detail, so
     the click looked dead until the first panel was closed).
     Unsaved typing asks once; cancelling keeps the panel. */
  function logFormDirty() {
    if (state.logMode === 'edit' && state.activeEntry) {
      const entry = state.activeEntry;
      return els.reviewInput.value !== (entry.review || '') ||
        parseRatingInput(els.ratingNumber.value) !== Number(entry.rating) ||
        (state.attachedClip || null) !== (entry.clip_path || null) ||
        (state.attachedScreenshot || null) !== (entry.screenshot_path || null) ||
        !sameGameIdentity(state.selectedGame, entry) ||
        els.finishedDate.value !== dateInputValue(entry.finished_at);
    }
    return Boolean(
      els.gameTitle.value.trim() || els.reviewInput.value.trim() ||
      state.attachedClip || state.attachedScreenshot ||
      (els.ratingNumber.value &&
        parseRatingInput(els.ratingNumber.value) !== 8)
    );
  }
  function editFormDirty() {
    return logFormDirty();
  }
  function closePanelNow(which) {
    if (which === 'detail') {
      const video = els.detailClip.querySelector('video');
      if (video) { video.pause(); video.removeAttribute('src'); video.load(); }
      setDetailEditing(false);
      state.activeEntry = null;
      els.detailOverlay.hidden = true;
      els.detailOverlay.classList.remove('is-closing');
    } else {
      els.logOverlay.hidden = true;
      els.logOverlay.classList.remove('is-closing');
    }
  }
  /* Returns false when the user keeps unsaved work. */
  function swapPanelTo(target) {
    const other = target === 'detail' ? 'log' : 'detail';
    const otherOverlay = other === 'detail' ? els.detailOverlay : els.logOverlay;
    if (otherOverlay.hidden) return true;
    const dirty = other === 'log' ? logFormDirty() : editFormDirty();
    if (dirty && !window.confirm(
      'Discard the unsaved ' + (other === 'log' ? 'log' : 'edit') +
      ' and open this instead?')) {
      return false;
    }
    closePanelNow(other);
    return true;
  }

  function openDetail(entry) {
    if (!swapPanelTo('detail')) return;
    rememberFocus();
    setDetailEditing(false);
    showEditError('');
    renderDetail(entry);

    els.detailError.hidden = true;
    els.detailError.textContent = '';
    els.deleteConfirm.hidden = true;
    els.deleteEntry.hidden = false;
    els.deleteEntry.disabled = false;
    els.confirmDelete.disabled = false;
    els.confirmDelete.textContent = 'Yes, delete';
    state.deleting = false;
    document.getElementById('detailShareSlot')?.removeAttribute('hidden');

    els.detailOverlay.classList.remove('is-closing');
    els.detailOverlay.dataset.entryId = entry.id;
    setPanelOrigin(els.detailOverlay);
    els.detailOverlay.hidden = false;
    window.SPAnalytics?.track('panel_opened', { panel: 'detail' });
    syncModalOpenClass();
    els.detailClose.focus();
  }

  // After a diary reload, if the detail view is open on an entry
  // whose clip state changed (processing → ready/failed), swap
  // its contents in place. Focus and scroll stay where they are.
  function syncOpenDetail() {
    if (els.detailOverlay.hidden || !state.activeEntry) return;
    const updated = state.entries.find((item) => item.id === state.activeEntry.id);
    if (!updated) return;
    if (state.editingEntry) {
      // Keep the form exactly as typed; cancel/save repaint from
      // this fresher copy.
      state.activeEntry = updated;
      return;
    }
    if (entryStatus(updated) !== entryStatus(state.activeEntry) ||
        updated.clip_path !== state.activeEntry.clip_path ||
        updated.status_message !== state.activeEntry.status_message) {
      renderDetail(updated);
    } else {
      state.activeEntry = updated;
    }
  }

  /* Closing slides out on the same 220ms curve the shell reflows
     on, then hides. Reduced motion hides at once. */
  function hidePanel(overlay, done) {
    const reduced = window.SPMotion
      ? window.SPMotion.reduced()
      : window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced || overlay.hidden) { overlay.hidden = true; done(); return; }
    overlay.classList.add('is-closing');
    syncModalOpenClass(true);
    setTimeout(() => {
      overlay.classList.remove('is-closing');
      overlay.hidden = true;
      done();
    }, 220);
  }

  function closeDetail() {
    const video = els.detailClip.querySelector('video');
    if (video) {
      video.pause();
      video.removeAttribute('src');
      video.load();
    }
    setDetailEditing(false);
    state.editClipPath = null;
    state.activeEntry = null;
    hidePanel(els.detailOverlay, () => { syncModalOpenClass(); restoreFocus(); });
  }

  async function toggleFavorite() {
    const entry = state.activeEntry;
    if (!entry || !els.favoriteEntry) return;
    els.favoriteEntry.disabled = true;
    try {
      const saved = await invoke('set_favorite', {
        id: entry.id,
        favorite: !entry.favorite,
      });
      const updated = saved && saved.id ? { ...entry, ...saved }
        : { ...entry, favorite: !entry.favorite };
      const index = state.entries.findIndex((item) => item.id === entry.id);
      if (index >= 0) state.entries[index] = updated;
      if (updated.favorite) window.SPAnalytics?.track('favorite_pinned');
      renderDiary();
      renderProfile();
      document.dispatchEvent(new CustomEvent('hundy:favorites-changed', {
        detail: favoriteEntries(),
      }));
      renderDetail(updated);
      showToast(updated.favorite
        ? '“' + (updated.game_name || 'Game') + '” pinned to your Top 10.'
        : 'Removed from your Top 10.');
    } catch (err) {
      // Core refuses an eleventh pin with a clear message.
      showToast(errorMessage(err), 'warning');
    } finally {
      els.favoriteEntry.disabled = false;
    }
  }

  async function deleteActiveEntry() {
    if (!state.activeEntry || state.deleting) return;
    const entry = state.activeEntry;
    state.deleting = true;
    els.confirmDelete.disabled = true;
    els.confirmDelete.textContent = 'Deleting…';
    els.detailError.hidden = true;
    try {
      /* The shared post goes first (Dan, 2026-12-29: deleting
         only the local row left the entry alive in Community /
         Profile, so it read as "cannot delete"). Unshare failure
         never blocks the local delete; sync tombstones carry
         the deletion to the other devices. */
      try { await window.SPCommunityShare?.unshare?.(entry); } catch { /* local delete still runs */ }
      const result = await invoke('delete_entry', { id: entry.id });
      /* false = already tombstoned (deleted on another device or
         a double confirm): that is the state the user asked for,
         not an error to strand them on. */
      window.SPAnalytics?.track('entry_deleted');
      state.entries = state.entries.filter((item) => item.id !== entry.id);
      renderDiary();
      renderDiscover();
      try { renderProfile(); } catch { /* profile repaints on open */ }
      document.dispatchEvent(new CustomEvent('hundy:favorites-changed', {
        detail: favoriteEntries(),
      }));
      document.dispatchEvent(new CustomEvent('hundy:shelf-changed'));
      closeDetail();
      showToast(result === false
        ? '“' + (entry.game_name || 'Untitled game') + '” was already deleted.'
        : 'Deleted “' + (entry.game_name || 'Untitled game') + '” from your diary.');
    } catch (err) {
      els.detailError.textContent = 'Could not delete this entry: ' + errorMessage(err);
      els.detailError.hidden = false;
      /* The error line lives in the scroll body, possibly far
         above the footer the user just clicked: toast it too. */
      showToast('Could not delete this entry: ' + errorMessage(err), 'warning');
    } finally {
      state.deleting = false;
      els.confirmDelete.disabled = false;
      els.confirmDelete.textContent = 'Yes, delete';
    }
  }

  /* ---------------- Log / edit panel ----------------
     Approved prototype (Dan, 2026-12-29): hero bleed, change
     game with unified Steam + IGDB search, giant score + tick
     ruler, platform chips, status, localized date, review +
     spoiler, audience, clip, save fixed in the footer. Edit
     reuses this panel and design; changing the game there
     keeps score/date/review/clip, with a warning and undo. */

  const isPt = () => (window.SPI18n ? window.SPI18n.current() : 'en') === 'pt-BR';
  const parseRatingInput = (value) =>
    clampRating(String(value ?? '').replace(',', '.'));

  /* Popup score system (Dan, 2026-12-29): 20 skewed equaliser
     segments, drag snaps to half points and stops at 10; 11 is
     its own outlined box. Typing keeps 0.1 precision. */
  function paintTicks(value) {
    if (!els.logTicks) return;
    const v = Number(value) || 0;
    [...els.logTicks.children].forEach((seg, i) => {
      seg.classList.toggle('on', (i + 1) / 2 <= v);
    });
    els.logTicks.setAttribute('aria-valuenow', String(Math.min(v, 10)));
    els.logEleven?.setAttribute('aria-pressed', String(v >= 11));
  }

  function setRating(value) {
    const rating = clampRating(
      typeof value === 'string' ? value.replace(',', '.') : value);
    const shown = rating === null ? 0 : rating;
    els.ratingNumber.value = isPt()
      ? formatRating(shown).replace('.', ',')
      : formatRating(shown);
    paintTicks(shown);
  }

  function logAudience() {
    const checked = els.logAudienceInputs.find((input) => input.checked);
    return checked ? checked.value : 'friends';
  }

  function setLogAudience(value) {
    els.logAudienceInputs.forEach((input) => {
      input.checked = input.value === value;
    });
  }

  function paintSwitch(el, on) {
    if (el) el.setAttribute('aria-checked', String(Boolean(on)));
  }

  /* Hero bleed fade (Dan, 2026-12-30): the log hero art keeps
     bleeding down behind score/platform/status/date and fades
     out exactly where the Review section starts. Measured, not
     guessed -- the distance changes with status, scale and
     window size, so a ResizeObserver on the form repaints it.
     The CSS mask + dark floor keep the form legible over it. */
  function paintLogHeroBleed() {
    const hero = els.logHero;
    const review = els.reviewInput?.closest('section');
    if (!hero || !review) return;
    if (!hero.dataset.bleedObserved && window.ResizeObserver && els.logForm) {
      hero.dataset.bleedObserved = '1';
      const observer = new ResizeObserver(() => paintLogHeroBleed());
      observer.observe(els.logForm);
      observer.observe(review);
      observer.observe(hero);
    }
    if (els.logOverlay?.hidden) return;
    requestAnimationFrame(() => {
      const reviewTop = review.getBoundingClientRect().top;
      const bleed = Math.max(0, Math.round(
        reviewTop - hero.getBoundingClientRect().bottom));
      hero.style.setProperty('--log-hero-bleed', bleed + 'px');
      /* Same anchor as the detail panel (Dan, 2026-12-30):
         dissolve starts at half the big score number and
         ends where Review starts. The form ResizeObserver
         above re-measures on status/scale/window changes. */
      const score = els.logScoreSec
        ?.querySelector('.log-score-box input, .log-score input')
        ?.getBoundingClientRect();
      if (score && score.height > 0) {
        const band = Math.round(
          reviewTop - (score.top + score.height / 2));
        if (band > 48) {
          hero.style.setProperty('--hero-dissolve-h', band + 'px');
        }
      }
    });
  }

  /* Hero: same Diary/game-page mass recipe at panel scale.
     Full Steam identity: Steam reads as a platform beside
     PlayStation/Xbox; no technical origin in the meta. */
  function renderLogHero() {
    const game = state.selectedGame;
    const name = game?.name || els.gameTitle.value.trim() || 'Pick a game';
    if (els.logKick) {
      els.logKick.textContent = state.logMode === 'edit'
        ? 'Edit record' : 'Log a game';
    }
    if (els.logHeroTitle) {
      els.logHeroTitle.textContent = name;
      els.logHeroTitle.setAttribute('data-i18n-skip', '');
    }
    if (els.logHeroMeta) {
      els.logHeroMeta.textContent = '';
      let hasMeta = false;
      if (game?.year) {
        const year = document.createElement('span');
        year.textContent = String(game.year);
        year.setAttribute('data-i18n-skip', '');
        els.logHeroMeta.appendChild(year);
        hasMeta = true;
      }
      /* Logos grouped at the right end of the hero's bottom
         row (Dan, 2026-12-30); year, when present, stays left. */
      const logos = document.createElement('span');
      logos.className = 'log-hero-logos';
      if (game && appendPlatformLogos(logos, game, 4)) {
        els.logHeroMeta.appendChild(logos);
        hasMeta = true;
      }
      els.logHeroMeta.hidden = !hasMeta;
    }
    if (els.gamePickerToggle) {
      els.gamePickerToggle.textContent = game ? 'Change game' : 'Pick a game';
      els.gamePickerToggle.setAttribute(
        'aria-expanded', String(state.gamePickerOpen));
    }
    if (els.logHeroMass) {
      const like = game
        ? { ...game, game_name: game.name }
        : { name, game_name: name };
      els.logHeroMass.textContent = '';
      els.logHeroMass.appendChild(
        buildHeroMass(name, heroArtChain(like), heroPortraitChain(like),
          like, { verticalDissolve: true }));
    }
    paintLogHeroBleed();
  }

  function updateSelectedHint() {
    /* Identity stays out of sight (full Steam, no appid/IGDB
       labels); the hint node is screen-reader only now. */
    els.selectedGameHint.textContent = state.selectedGame
      ? state.selectedGame.name
      : 'Manual entry — no catalog match.';
  }

  function renderGamePicker() {
    els.gamePickerPanel.hidden = !state.gamePickerOpen;
    renderLogHero();
    paintSearchNote();
  }

  function paintSearchNote(error) {
    if (!els.logSearchNote) return;
    if (error) {
      els.logSearchNote.textContent = error;
      return;
    }
    const signedIn = Boolean(settingsSession());
    const bold = document.createElement('b');
    bold.textContent = signedIn || window.SPCatalog?.canSearch?.()
      ? 'Steam + IGDB' : 'Steam only';
    els.logSearchNote.textContent = '';
    els.logSearchNote.append(
      document.createTextNode('Search '), bold,
      document.createTextNode(signedIn
        ? ' · signed in, no key'
        : window.SPCatalog?.canSearch?.()
          ? ' · own key'
          : ' · sign in with Discord to search IGDB too'));
  }

  function setGamePickerOpen(open, focusSearch) {
    state.gamePickerOpen = open;
    renderGamePicker();
    if (open) {
      renderGameResults();
      if (focusSearch) {
        els.gameSearch.focus();
        els.gameSearch.select();
      }
    }
  }

  function normalizePlatforms(game) {
    const steam = steamIdOf(game) !== null;
    const plats = [];
    const push = (name) => {
      if (!name) return;
      const label = steam && name === 'PC' ? 'Steam' : name;
      if (!plats.includes(label)) plats.push(label);
    };
    if (steam) push('Steam');
    (Array.isArray(game.platforms) ? game.platforms : []).forEach(push);
    if (game.platform) push(game.platform);
    return plats;
  }

  /* A saved entry (or a running game) only knows one platform.
     Ask the catalog for the rest, so editing still offers every
     option. Offline or signed out: the chips stay as they are. */
  async function completePlatforms(game) {
    if (!game || game.source === 'manual' || !window.SPCatalog?.canSearch?.()) return;
    let found;
    try { found = await window.SPCatalog.search(game.name); } catch { return; }
    if (state.selectedGame !== game) return; /* changed meanwhile */
    const id = igdbIdOf(game), title = normTitle(game);
    const match = (found || []).find((g) => id && igdbIdOf(g) === id) ||
      /* Title alone only when ids do not conflict (identity veto). */
      (found || []).find((g) => normTitle(g) === title &&
        (!id || !igdbIdOf(g) || igdbIdOf(g) === id));
    if (!match) return;
    const merged = normalizePlatforms({
      ...game, platforms: [...game.platforms, ...(match.platforms || [])],
    });
    if (merged.length === game.platforms.length) return;
    game.platforms = merged;
    /* A new log with nothing picked yet takes the first option;
       otherwise the current choice stays. */
    renderPlatformChoices(
      state.logMode === 'edit' || Boolean(els.platformInput?.value));
  }

  function selectGame(game, options) {
    const opts = options || {};
    const previous = state.selectedGame
      ? { game: state.selectedGame, platform: els.platformInput?.value || '' }
      : null;
    state.selectedGame = {
      name: game.name || game.game_name || '',
      appid: steamIdOf(game),
      steam_appid: steamIdOf(game),
      cover_url: game.cover_url || null,
      banner_url: game.banner_url || null,
      cover_urls: game.cover_urls || null,
      year: game.year || null,
      source: game.source || 'library',
      platform: game.platform || null,
      platforms: normalizePlatforms(game),
      igdb_id: igdbIdOf(game),
    };
    els.gameTitle.value = state.selectedGame.name;
    renderPlatformChoices();
    completePlatforms(state.selectedGame);
    updateSelectedHint();
    state.gamePickerOpen = false;
    renderGamePicker();
    /* Edit + a different game: warn, keep everything else,
       offer undo back to the previous identity + platform. */
    const changed = previous && !sameGameIdentity(previous.game, state.selectedGame);
    if (state.logMode === 'edit' && changed && !opts.silent) {
      state.prevGame = previous;
      if (els.logWarn) els.logWarn.hidden = false;
    } else if (!opts.keepWarn) {
      state.prevGame = null;
      if (els.logWarn) els.logWarn.hidden = true;
    }
    if (state.logMode !== 'edit') {
      applyStash(state.selectedGame);
      maybeSteamHours(state.selectedGame);
    }
  }

  /* Steam playtime prefill (Dan, 2026-12-29): honest path only.
     The shell reads the local SteamID from loginusers.vdf and
     asks the public profile (no API key); private profile or
     offline = nothing prefilled, never invented. Editable. */
  async function maybeSteamHours(game) {
    if (els.hoursHint) els.hoursHint.hidden = true;
    const appid = game ? steamIdOf(game) : null;
    if (!appid || els.hoursInput.value) return;
    try {
      const hours = await invoke('steam_playtime_hours', { appid });
      if (hours === null || hours === undefined) return;
      if (state.selectedGame !== game || els.hoursInput.value) return;
      els.hoursInput.value = String(Math.round(Number(hours) * 10) / 10);
      if (els.hoursHint) {
        els.hoursHint.hidden = false;
        els.hoursHint.textContent = 'From your public Steam profile — edit if needed.';
      }
    } catch { /* private profile/offline: field stays manual */ }
  }

  function undoGameChange() {
    if (!state.prevGame) return;
    const { game, platform } = state.prevGame;
    state.prevGame = null;
    if (els.logWarn) els.logWarn.hidden = true;
    selectGame(game, { silent: true, keepWarn: true });
    if (els.platformInput && platform) {
      els.platformInput.value = platform;
      if (state.selectedGame) state.selectedGame.platform = platform;
      renderPlatformChoices(true);
    }
  }

  /* Platform chips from the merged catalogs (Steam preferred,
     IGDB complements PlayStation/Xbox/...). First chip starts
     selected as in the prototype; free text only when there
     are no options (manual game). */
  function renderPlatformChoices(keepInput) {
    const game = state.selectedGame;
    const platforms = game?.platforms || [];
    /* Chips already choose (Dan, 2026-12-29): no redundant
       select/text beside them. Free text only for manual games
       with no platform options. */
    if (els.platformInput) els.platformInput.hidden = platforms.length > 0;
    if (els.platformInput && !keepInput) {
      els.platformInput.value = game?.platform || platforms[0] || '';
      if (state.selectedGame) {
        state.selectedGame.platform = els.platformInput.value || null;
      }
    }
    if (!els.platformChoices) return;
    els.platformChoices.textContent = '';
    platforms.forEach((name) => {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'platform-chip';
      chip.setAttribute('data-i18n-skip', '');
      chip.setAttribute('aria-label', name);
      chip.title = name;
      if (window.SPPlatform) {
        chip.appendChild(window.SPPlatform.mark(
          name, state.selectedGame, { logoOnly: true }));
      } else {
        chip.textContent = name;
      }
      const active = els.platformInput.value === name;
      chip.classList.toggle('is-active', active);
      chip.setAttribute('aria-pressed', String(active));
      chip.addEventListener('click', () => {
        els.platformInput.value = name;
        if (state.selectedGame) state.selectedGame.platform = name;
        renderPlatformChoices(true);
      });
      els.platformChoices.appendChild(chip);
    });
  }

  function logResultRow(game, metaFallback) {
    const row = document.createElement('button');
    row.type = 'button';
    row.className = 'game-result' +
      (isSameGame(state.selectedGame, game) ? ' is-selected' : '');
    row.setAttribute('role', 'option');
    row.setAttribute('aria-selected',
      String(isSameGame(state.selectedGame, game)));
    row.appendChild(createCover(game.cover_url, game.name || 'Untitled game',
      undefined, steamIdOf(game), game.cover_urls));
    const copy = document.createElement('span');
    copy.className = 'game-result-copy';
    const name = document.createElement('span');
    name.className = 'game-result-name';
    name.setAttribute('data-i18n-skip', '');
    name.textContent = game.name || 'Untitled game';
    copy.appendChild(name);
    const meta = document.createElement('span');
    meta.className = 'game-result-meta';
    let hasMeta = false;
    if (game.year) {
      const year = document.createElement('span');
      year.textContent = String(game.year);
      year.setAttribute('data-i18n-skip', '');
      meta.appendChild(year);
      hasMeta = true;
    }
    if (appendPlatformLogos(meta, game, 4)) hasMeta = true;
    if (!hasMeta && metaFallback) {
      meta.textContent = metaFallback;
      hasMeta = true;
    }
    meta.hidden = !hasMeta;
    copy.appendChild(meta);
    row.appendChild(copy);
    if (isSameGame(state.selectedGame, game)) {
      const tag = document.createElement('span');
      tag.className = 'game-result-selected';
      tag.textContent = 'Selected';
      row.appendChild(tag);
    }
    row.addEventListener('click', () => {
      selectGame(game);
      els.ratingNumber.focus();
      els.ratingNumber.select();
    });
    return row;
  }

  function manualRow(query, hasResults) {
    const row = document.createElement('button');
    row.type = 'button';
    row.className = 'log-manual';
    const signedIn = Boolean(settingsSession());
    const lead = hasResults
      ? "Can't find it? "
      : signedIn || window.SPCatalog?.canSearch?.()
        ? 'Nothing on Steam or IGDB. '
        : 'Nothing on Steam. ';
    row.innerHTML = '';
    row.append(document.createTextNode(lead));
    const bold = document.createElement('b');
    bold.textContent = 'Log manually';
    row.appendChild(bold);
    row.addEventListener('click', () => {
      window.SPAnalytics?.track('catalog_manual_entry');
      selectGame({
        name: query || 'Untitled game',
        appid: null, steam_appid: null, igdb_id: null,
        cover_url: null, platforms: [], source: 'manual',
      });
      els.ratingNumber.focus();
      els.ratingNumber.select();
    });
    return row;
  }

  /* Unified search in the panel, same merge as Discover:
     installed + Steam store + IGDB (signed in via proxy, own
     key as fallback), one row per game, relevance ranked,
     Steam identity preferred, conflicting ids never fold. */
  async function renderGameResults() {
    const container = els.gameResults;
    const query = els.gameSearch.value.trim();
    const seq = ++state.logSearchSeq;
    container.textContent = '';
    paintSearchNote();

    const installed = filteredGames(query);
    if (query.length < 2) {
      if (state.loadingGames) {
        container.innerHTML =
          '<div class="log-results-message">Loading installed games…</div>';
      }
      prefetchArt(installed, { limit: 12, priority: 1, banners: true, bannerLimit: 4 });
      installed.slice(0, 30).forEach((game) => {
        container.appendChild(logResultRow(
          { ...game, source: 'library' }, 'Installed'));
      });
      container.appendChild(manualRow(query, installed.length > 0));
      return;
    }

    container.innerHTML =
      '<div class="log-results-message">Searching…</div>';
    const [steam, igdb] = await Promise.allSettled([
      fetchStorePage(query, 0),
      window.SPCatalog?.canSearch?.()
        ? window.SPCatalog.search(query)
        : Promise.resolve([]),
    ]);
    if (seq !== state.logSearchSeq || !state.gamePickerOpen) return;
    const steamGames = steam.status === 'fulfilled'
      ? steam.value.games || [] : [];
    const igdbGames = igdb.status === 'fulfilled' ? igdb.value : [];
    if (igdb.status === 'rejected') {
      paintSearchNote('IGDB catalog search failed: ' +
        errorMessage(igdb.reason) + ' Showing Steam results only.');
    }
    let merged = mergeDiscoverResults(steamGames, igdbGames, query);
    /* Installed twins fold into the merged row (identity veto
       inside sameGameIdentity); installed-only games join. */
    const installedIds = new Set(
      installed.map((g) => steamIdOf(g)).filter(Boolean));
    merged.forEach((game) => {
      if (installedIds.has(steamIdOf(game))) game.installed = true;
    });
    installed.forEach((game) => {
      if (!merged.some((g) => sameGameIdentity(g, game))) {
        merged.push({ ...game, source: 'library', installed: true });
      }
    });
    merged = merged
      .map((g, i) => ({ g, i, rank: searchRelevance(query, g) }))
      .sort((a, b) => b.rank - a.rank || a.i - b.i)
      .map((x) => x.g)
      .slice(0, 12);

    container.textContent = '';
    prefetchArt(merged, { limit: 12, priority: 2, banners: true, bannerLimit: 12 });
    merged.forEach((game) => {
      container.appendChild(logResultRow(game,
        game.installed ? 'Installed' : null));
    });
    container.appendChild(manualRow(query, merged.length > 0));
  }

  function queueLogSearch() {
    window.clearTimeout(state.logSearchTimer);
    state.logSearchTimer = window.setTimeout(renderGameResults, 300);
  }

  /* Localized date entry (Dan, 2026-12-29): one input in the
     selected language's format (pt-BR DD/MM/YYYY, en
     MM/DD/YYYY) plus a calendar modal in the system, accent
     icon. Typing and picking write the same hidden ISO value. */
  function parseDateInput() {
    const raw = (els.dateInput?.value || '').trim();
    const parts = raw.split(/[^0-9]+/).filter(Boolean).map(Number);
    if (parts.length !== 3) return null;
    const [a, b, y] = parts;
    const d = isPt() ? a : b;
    const m = isPt() ? b : a;
    const dt = new Date(y, m - 1, d);
    const ok = y > 1900 && dt.getFullYear() === y &&
      dt.getMonth() === m - 1 && dt.getDate() === d;
    return ok ? dt : null;
  }
  function paintDatePreview() {
    const dt = parseDateInput();
    if (!dt) {
      els.finishedDate.value = '';
      els.datePreview.textContent =
        els.dateInput?.value.trim() ? 'Invalid date' : '';
      return false;
    }
    const pad = (n) => String(n).padStart(2, '0');
    els.finishedDate.value = dt.getFullYear() + '-' +
      pad(dt.getMonth() + 1) + '-' + pad(dt.getDate());
    els.datePreview.textContent = new Intl.DateTimeFormat(
      isPt() ? 'pt-BR' : 'en-US',
      { day: 'numeric', month: 'long', year: 'numeric' }).format(dt);
    return true;
  }
  function setDateFields(iso) {
    const value = dateInputValue(iso);
    if (!value) { els.dateInput.value = ''; paintDatePreview(); return; }
    const [y, m, d] = value.split('-');
    els.dateInput.value = isPt()
      ? d + '/' + m + '/' + y : m + '/' + d + '/' + y;
    paintDatePreview();
  }
  function layoutDateFields() {
    els.dateInput.placeholder = isPt() ? 'DD/MM/AAAA' : 'MM/DD/YYYY';
    const iso = els.finishedDate.value;
    if (iso) setDateFields(iso); else paintDatePreview();
  }

  /* Calendar modal: month grid in the selected language, accent
     on the chosen day and today, arrows move months. */
  let calCursor = null;
  function paintCalendar() {
    const dlg = document.getElementById('logCalendar');
    if (!dlg || !calCursor) return;
    const locale = isPt() ? 'pt-BR' : 'en-US';
    const title = document.getElementById('calTitle');
    title.textContent = new Intl.DateTimeFormat(locale,
      { month: 'long', year: 'numeric' }).format(calCursor);
    const weekdays = document.getElementById('calWeekdays');
    weekdays.textContent = '';
    const firstDow = isPt() ? 0 : 0; // Sunday first, both locales here
    for (let i = 0; i < 7; i += 1) {
      const day = new Date(2026, 10, 1 + ((firstDow + i) % 7)); // 2026-11-01 = Sunday
      const span = document.createElement('span');
      span.textContent = new Intl.DateTimeFormat(locale,
        { weekday: 'narrow' }).format(day);
      weekdays.appendChild(span);
    }
    const grid = document.getElementById('calGrid');
    grid.textContent = '';
    const year = calCursor.getFullYear();
    const month = calCursor.getMonth();
    const lead = new Date(year, month, 1).getDay();
    const days = new Date(year, month + 1, 0).getDate();
    const selected = els.finishedDate.value;
    const todayIso = dateInputValue(new Date());
    for (let i = 0; i < lead; i += 1) {
      grid.appendChild(document.createElement('span'));
    }
    for (let d = 1; d <= days; d += 1) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'log-cal-day';
      btn.textContent = String(d);
      const iso = year + '-' + String(month + 1).padStart(2, '0') +
        '-' + String(d).padStart(2, '0');
      btn.classList.toggle('is-selected', iso === selected);
      btn.classList.toggle('is-today', iso === todayIso);
      btn.setAttribute('aria-label',
        new Intl.DateTimeFormat(locale,
          { day: 'numeric', month: 'long', year: 'numeric' })
          .format(new Date(year, month, d)));
      btn.addEventListener('click', () => {
        setDateFields(iso);
        dlg.close();
        els.dateInput.focus();
      });
      grid.appendChild(btn);
    }
  }
  function openCalendar() {
    const dlg = document.getElementById('logCalendar');
    if (!dlg) return;
    const base = parseDateInput() || new Date();
    calCursor = new Date(base.getFullYear(), base.getMonth(), 1);
    paintCalendar();
    if (typeof dlg.showModal === 'function') dlg.showModal();
    else dlg.setAttribute('open', '');
  }

  function updateClipUI(statusMessage) {
    if (statusMessage) els.clipStatus.textContent = statusMessage;
    els.clipPath.textContent = state.attachedClip
      ? fileName(state.attachedClip)
      : '';
    els.clipPath.title = state.attachedClip || '';
    els.removeClip.hidden = !state.attachedClip;
    const busy = state.attachingClip || state.saving;
    els.attachClip.disabled = busy;
    els.attachClip.textContent = state.attachingClip
      ? 'Attaching clip…'
      : state.attachedClip
        ? 'Replace with last ' + bufferLabel()
        : 'Attach last ' + bufferLabel();
    els.attachClipFromPc.disabled = busy;
    els.attachClipFromPc.textContent = state.attachedClip
      ? 'Replace clip from PC'
      : 'Attach clip from PC';
    els.removeClip.disabled = busy;
    els.clipHint.textContent =
      'Capture Game must be recording to save the last ~' + bufferLabel() +
      ', or attach a video file from this PC.';
    els.saveEntry.disabled = busy;
    /* Prototype clip block: 16:9 preview with play when a clip
       exists, quiet dashed line when it does not. */
    const hasClip = Boolean(state.attachedClip);
    if (els.logClipPreview) els.logClipPreview.hidden = !hasClip;
    if (els.logClipNone) els.logClipNone.hidden = hasClip;
    if (els.logClipVideo) {
      const src = hasClip ? fileSrc(state.attachedClip) : '';
      if (src && els.logClipVideo.getAttribute('src') !== src) {
        els.logClipVideo.src = src;
      } else if (!src) {
        els.logClipVideo.pause();
        els.logClipVideo.removeAttribute('src');
        els.logClipVideo.load();
      }
      els.logClipPreview?.classList.toggle(
        'is-playing', hasClip && !els.logClipVideo.paused);
    }
    if (els.logClipTag) {
      els.logClipTag.textContent = '● Rec · Clip saved';
    }
  }

  function showFormError(message) {
    els.formError.textContent = message;
    els.formError.hidden = !message;
  }

  function logStatus() {
    const checked = els.logStatusInputs.find((input) => input.checked);
    return checked ? checked.value : 'completed';
  }

  /* Completed is the diary (score, date, clip). Want / Playing /
     Abandoned are shelf states: diary fields dim in place as in
     the prototype, save says where the game lands. */
  function updateLogStatusUI() {
    const status = logStatus();
    const completed = status === 'completed';
    els.logDiaryFields?.classList.toggle('log-dim', !completed);
    els.logScoreSec?.classList.toggle('log-dim', !completed);
    const moving = state.logMode === 'edit' && !completed;
    if (els.statusWarn) {
      els.statusWarn.hidden = !moving;
      if (moving && els.statusWarnText) {
        els.statusWarnText.textContent =
          'This moves the game to your shelf and removes the diary entry. ' +
          'Score, review, date and clip are kept on this PC and come back ' +
          'if you log it as Finished again. The shared post, if any, is removed.';
      }
    }
    els.saveEntry.textContent = moving ? 'Move to shelf'
      : state.logMode === 'edit' ? 'Save changes'
      : completed ? 'Save to diary' : 'Save to shelf';
  }

  /* Status move stash (Dan, 2026-12-29): moving Finished ->
     Want/Playing/Abandoned removes the diary entry, but score,
     review, date, clip and friends are kept locally keyed by
     game identity. Logging it as Finished again prefills from
     the stash; saving clears it. Nothing is lost silently. */
  const STASH_KEY = 'hundy.statusStash';
  function readStash() {
    try { return JSON.parse(localStorage.getItem(STASH_KEY) || '[]'); }
    catch { return []; }
  }
  function writeStash(list) {
    try { localStorage.setItem(STASH_KEY, JSON.stringify(list)); } catch { /* session only */ }
  }
  function stashFor(game) {
    if (!game) return null;
    return readStash().find((item) => sameGameIdentity(item, game)) || null;
  }
  function stashEntry(entry, fields) {
    const stash = {
      game_name: entry.game_name,
      appid: steamIdOf(entry), steam_appid: steamIdOf(entry),
      igdb_id: igdbIdOf(entry),
      cover_url: entry.cover_url || null,
      banner_url: entry.banner_url || null,
      platform: fields.platform || entry.platform || null,
      rating: fields.rating, review: fields.review,
      finished_at: fields.finished_at, clip_path: fields.clip_path,
      screenshot_path: fields.screenshot_path,
      replay: fields.replay, hours_played: fields.hours_played,
      lists: fields.lists,
      external_media_url: fields.external_media_url,
      favorite: Boolean(entry.favorite),
      stashed_at: new Date().toISOString(),
    };
    writeStash([stash, ...readStash().filter(
      (item) => !sameGameIdentity(item, stash))]);
    return stash;
  }
  function clearStash(game) {
    writeStash(readStash().filter((item) => !sameGameIdentity(item, game)));
  }
  function applyStash(game) {
    const stash = stashFor(game);
    if (!stash || state.logMode === 'edit') return;
    setRating(stash.rating);
    els.reviewInput.value = stash.review || '';
    setDateFields(stash.finished_at);
    els.hoursInput.value =
      Number(stash.hours_played) > 0 ? String(stash.hours_played) : '';
    els.listsInput.value = (stash.lists || []).join(', ');
    if (els.externalMediaInput) {
      els.externalMediaInput.value = stash.external_media_url || '';
    }
    state.attachedClip = stash.clip_path || null;
    state.attachedScreenshot = stash.screenshot_path || null;
    paintScreenshot('log');
    updateClipUI(state.attachedClip
      ? 'Clip attached — ' + fileName(state.attachedClip)
      : 'No clip attached yet.');
    if (els.statusHint) {
      els.statusHint.hidden = false;
      els.statusHint.textContent =
        'Your saved score, review, date and clip for this game came back. ' +
        'Saving as Finished restores the diary entry.';
    }
  }

  function resetLogForm() {
    state.selectedGame = null;
    state.gamePickerOpen = false;
    state.prevGame = null;
    state.attachedClip = null;
    state.attachedScreenshot = null;
    state.spoiler = true;
    paintSwitch(els.spoilerToggle, true);
    paintSwitch(els.replayToggle, false);
    if (els.logWarn) els.logWarn.hidden = true;
    paintScreenshot('log');
    els.logForm.reset();
    els.gameSearch.value = '';
    els.gameTitle.value = '';
    if (els.platformInput) els.platformInput.value = '';
    renderPlatformChoices();
    els.reviewInput.value = '';
    setDateFields(new Date());
    layoutDateFields();
    setRating(8);
    updateSelectedHint();
    renderGamePicker();
    updateClipUI('No clip attached yet.');
    showFormError('');
    els.logSubtitle.hidden = true;
    els.logSubtitle.textContent = '';
    els.logStatusInputs.forEach((input) => {
      input.checked = input.value === 'completed';
      input.disabled = false;
    });
    const audience = state.settings.share_audience;
    setLogAudience(audience === 'community' ? 'public'
      : audience === 'offline' ? 'private' : 'friends');
    updateLogStatusUI();
  }

  function openLog(options) {
    const opts = options || {};
    if (!swapPanelTo('log')) return;
    rememberFocus();
    state.logMode = 'log';
    state.editEntryId = null;
    resetLogForm();
    if (opts.game) selectGame(opts.game, { silent: true });
    if (opts.title && !opts.game) {
      els.gameTitle.value = opts.title;
      renderLogHero();
    }
    if (opts.clipPath) {
      state.attachedClip = opts.clipPath;
      updateClipUI('Clip attached — ' + fileName(opts.clipPath));
    }
    if (opts.subtitle) {
      els.logSubtitle.textContent = opts.subtitle;
      els.logSubtitle.hidden = false;
    }
    if (!state.selectedGame && !els.gameTitle.value) {
      state.gamePickerOpen = true;
      renderGamePicker();
      renderGameResults();
    }
    els.logOverlay.classList.remove('is-closing');
    els.logOverlay.hidden = false;
    window.SPAnalytics?.track('panel_opened', { panel: 'log' });
    syncModalOpenClass();
    if (state.selectedGame || els.gameTitle.value) {
      els.ratingNumber.focus();
      els.ratingNumber.select();
    } else {
      els.gameSearch.focus();
    }
  }

  /* Edit reuses the log panel and design (Dan, 2026-12-29):
     same hero, sections and footer, prefilled from the entry.
     Changing the game keeps score/date/review/clip and warns
     with undo; platform resets to the new game's options. */
  function openEdit(entry) {
    if (!entry) return;
    closePanelNow('detail');
    rememberFocus();
    state.logMode = 'edit';
    state.editEntryId = entry.id;
    state.activeEntry = entry;
    resetLogForm();
    selectGame({
      name: entry.game_name,
      appid: steamIdOf(entry),
      steam_appid: steamIdOf(entry),
      cover_url: entry.cover_url || null,
      banner_url: entry.banner_url || null,
      platform: entry.platform || null,
      platforms: entry.platform ? [entry.platform] : [],
      igdb_id: igdbIdOf(entry),
      source: 'diary',
    }, { silent: true });
    setRating(entry.rating);
    els.reviewInput.value =
      typeof entry.review === 'string' ? entry.review : '';
    setDateFields(entry.finished_at);
    els.replayInput.checked = Boolean(entry.replay);
    paintSwitch(els.replayToggle, entry.replay);
    els.hoursInput.value =
      Number(entry.hours_played) > 0 ? String(entry.hours_played) : '';
    els.listsInput.value = entryLists(entry).join(', ');
    if (els.externalMediaInput) {
      els.externalMediaInput.value = entry.external_media_url || '';
    }
    state.attachedClip = entry.clip_path || null;
    state.attachedScreenshot = entry.screenshot_path || null;
    paintScreenshot('log');
    updateClipUI(state.attachedClip
      ? 'Clip attached — ' + fileName(state.attachedClip)
      : 'No clip attached yet.');
    /* Status is editable (Dan, 2026-12-29): Finished -> shelf
       states move the game with a warning and a local stash;
       shelf -> Finished restores from that stash. */
    els.logStatusInputs.forEach((input) => {
      input.checked = input.value === 'completed';
      input.disabled = false;
    });
    renderLogHero();
    updateLogStatusUI();
    els.logOverlay.classList.remove('is-closing');
    els.logOverlay.hidden = false;
    window.SPAnalytics?.track('panel_opened', { panel: 'edit' });
    syncModalOpenClass();
    els.ratingNumber.focus();
    els.ratingNumber.select();
  }

  function closeLog() {
    if (state.saving) return;
    if (els.logClipVideo) els.logClipVideo.pause();
    hidePanel(els.logOverlay, () => { syncModalOpenClass(); restoreFocus(); });
  }

  function openLogFromRunning(running) {
    updateNowPlaying(running);
    if (!running || typeof running !== 'object') {
      openLog({
        subtitle: 'Hotkey pressed, but no running game was detected. Fill in the details manually — your clip is still being saved.',
      });
      return;
    }
    const title = running.matched_name || running.title || '';
    const linked = (running.matched_appid !== null && running.matched_appid !== undefined) ||
      Boolean(running.cover_url);
    openLog({
      game: linked
        ? {
            name: title,
            appid: running.matched_appid === undefined ? null : running.matched_appid,
            cover_url: running.cover_url || null,
          }
        : null,
      title,
      subtitle: title
        ? 'Detected “' + title + '” running. Score it while the ending is fresh.'
        : 'Fill in the details while the ending is fresh.',
    });
  }

  async function attachClip(options) {
    const fromHotkey = Boolean(options && options.fromHotkey);
    if (state.attachingClip) return;
    state.attachingClip = true;
    updateClipUI('Saving the last ~' + bufferLabel() + '…');
    try {
      const result = await invoke('save_clip');
      if (typeof result === 'string' && result.trim()) {
        state.attachedClip = result;
        updateClipUI('Clip attached — ' + fileName(result));
        if (!fromHotkey) showToast('Clip attached: ' + fileName(result));
      } else {
        updateClipUI(state.attachedClip
          ? 'No new clip was saved, so the previous clip is still attached. Make sure Capture Game is recording.'
          : 'No clip was saved. Make sure Capture Game is recording, then try again.');
        showToast('No clip was saved. Is Capture Game recording?', 'warning');
      }
    } catch (err) {
      updateClipUI(state.attachedClip
        ? 'Could not save a new clip, so the previous clip is still attached.'
        : 'Could not save a clip. Make sure Capture Game is recording, then try again.');
      showToast('Could not save clip: ' + errorMessage(err), 'error');
    } finally {
      state.attachingClip = false;
      updateClipUI();
    }
  }

  async function attachClipFromPc() {
    if (state.attachingClip || state.saving) return;
    state.attachingClip = true;
    updateClipUI('Attaching clip…');
    showFormError('');
    try {
      const finalPath = await pickClipFromPc();
      if (finalPath) {
        state.attachedClip = finalPath;
        updateClipUI('Clip attached — ' + fileName(finalPath));
        showToast('Clip attached: ' + fileName(finalPath));
      } else {
        updateClipUI(state.attachedClip
          ? 'Clip attached — ' + fileName(state.attachedClip)
          : 'No clip attached yet.');
      }
    } catch (err) {
      updateClipUI(state.attachedClip
        ? 'Clip attached — ' + fileName(state.attachedClip)
        : 'No clip attached yet.');
      showFormError('Could not attach that clip: ' + errorMessage(err));
    } finally {
      state.attachingClip = false;
      updateClipUI();
    }
  }

  /* Shelf save from the log form: add (or find) the game on the
     shelf, then set its status. A game already in the diary is
     refused by the shell, same rule as the + Want toggle. */
  async function saveToShelf(title, status) {
    const game = {
      name: title,
      appid: state.selectedGame ? state.selectedGame.appid : null,
      cover_url: state.selectedGame ? state.selectedGame.cover_url : null,
      platform: state.selectedGame ? state.selectedGame.platform : null,
      igdb_id: state.selectedGame ? state.selectedGame.igdb_id : null,
    };
    state.saving = true;
    els.saveEntry.textContent = 'Saving…';
    showFormError('');
    try {
      let item = wishlistItemFor(game);
      if (!item) {
        const added = await invoke('add_to_wishlist', {
          entry: {
            game_name: title,
            appid: game.appid,
            cover_url: game.cover_url,
            platform: els.platformInput?.value.trim() || game.platform || null,
            igdb_id: game.igdb_id,
          },
        });
        item = added && added.entry ? added.entry : null;
        if (item && !wishlistItemFor(item)) state.wishlist.unshift(item);
        if (added && (added.created || added.revived)) {
          window.SPAnalytics?.track('want_added');
        }
      }
      if (item && shelfStatusOf(item) !== status) {
        const saved = await invoke('set_wishlist_status', {
          id: item.id, status,
        });
        const index = state.wishlist.findIndex((x) => x.id === item.id);
        if (index >= 0 && saved) state.wishlist[index] = saved;
        window.SPAnalytics?.track('shelf_status_changed', { status });
      }
      state.saving = false;
      closeLog();
      renderWishlistSurfaces();
      switchView('wishlist');
      showToast('“' + title + '” is on your shelf as ' +
        (status === 'want' ? 'Want' : status === 'playing' ? 'Playing' : 'Abandoned') + '.');
    } catch (err) {
      showFormError('Could not save this game: ' + errorMessage(err));
    } finally {
      state.saving = false;
      updateLogStatusUI();
    }
  }

  /* Finished -> shelf: stash first, unshare, delete the diary
     entry, then add to shelf. If the shelf add fails after the
     delete, the entry is restored from the stash -- never lost
     silently. */
  async function moveEntryToShelf(title, status) {
    const entry = state.activeEntry;
    const rating = parseRatingInput(els.ratingNumber.value);
    const fields = {
      platform: els.platformInput?.value.trim() || entry.platform || null,
      rating: rating === null ? entry.rating : rating,
      review: els.reviewInput.value.trim(),
      finished_at: paintDatePreview() ? els.finishedDate.value
        : entry.finished_at,
      clip_path: state.attachedClip || null,
      screenshot_path: state.attachedScreenshot || null,
      replay: els.replayInput.checked,
      hours_played: parseHoursInput(els.hoursInput.value) || null,
      lists: parseListsInput(els.listsInput.value),
      external_media_url: els.externalMediaInput?.value.trim() || null,
    };
    const stash = stashEntry(entry, fields);
    state.saving = true;
    els.saveEntry.textContent = 'Moving…';
    showFormError('');
    try {
      try { await window.SPCommunityShare?.unshare?.(entry); } catch { /* named in warning */ }
      const result = await invoke('delete_entry', { id: entry.id });
      if (result === false) throw new Error('The entry was not removed.');
      state.entries = state.entries.filter((item) => item.id !== entry.id);
      renderDiary(); renderProfile(); renderDiscover();
      state.saving = false;
      state.logMode = 'log';
      state.editEntryId = null;
      await saveToShelf(title, status);
    } catch (err) {
      /* Restore from stash if the diary row is already gone. */
      if (!state.entries.some((item) => item.id === entry.id)) {
        try {
          await invoke('save_entry_background', {
            job: {
              entry: {
                game_name: stash.game_name, platform: stash.platform,
                external_media_url: stash.external_media_url,
                appid: stash.appid, cover_url: stash.cover_url,
                banner_url: stash.banner_url, igdb_id: stash.igdb_id,
                rating: stash.rating, review: stash.review,
                clip_path: stash.clip_path,
                screenshot_path: stash.screenshot_path,
                finished_at: stash.finished_at, replay: stash.replay,
                hours_played: stash.hours_played, lists: stash.lists,
              },
              trim: null, watermark: false,
              audio_tracks: state.settings.audio_tracks,
            },
          });
        } catch { /* stash still holds everything locally */ }
      }
      showFormError('Could not move this game: ' + errorMessage(err) +
        ' Score, review, date and clip are kept on this PC.');
    } finally {
      state.saving = false;
      updateLogStatusUI();
    }
  }

  async function handleSave(event) {
    event.preventDefault();
    if (state.saving || state.attachingClip) return;

    const title = els.gameTitle.value.trim();
    if (!title) {
      showFormError('Give the game a title first — pick a game or log it manually.');
      setGamePickerOpen(true, true);
      return;
    }
    const status = logStatus();
    if (status !== 'completed') {
      if (state.logMode === 'edit' && state.editEntryId && state.activeEntry) {
        await moveEntryToShelf(title, status);
      } else {
        await saveToShelf(title, status);
      }
      return;
    }
    const rating = parseRatingInput(els.ratingNumber.value);
    if (rating === null || els.ratingNumber.value.trim() === '') {
      showFormError('Your score needs to be a number between 0 and 11.');
      els.ratingNumber.focus();
      return;
    }
    if (!paintDatePreview()) {
      showFormError('Pick the date you finished this game.');
      els.dateInput.focus();
      return;
    }

    const hoursPlayed = parseHoursInput(els.hoursInput.value);
    if (Number.isNaN(hoursPlayed)) {
      showFormError('Hours played needs to be a positive number, or empty.');
      els.hoursInput.focus();
      return;
    }
    const external = window.SPMedia
      ? window.SPMedia.validate(els.externalMediaInput?.value)
      : { ok: true, value: null };
    if (!external.ok) {
      showFormError(external.error);
      els.externalMediaInput?.focus();
      return;
    }
    const entry = {
      game_name: title,
      platform: els.platformInput?.value.trim() || null,
      external_media_url: external.value,
      appid: state.selectedGame ? state.selectedGame.appid : null,
      cover_url: state.selectedGame ? state.selectedGame.cover_url : null,
      banner_url: state.selectedGame ? state.selectedGame.banner_url : null,
      igdb_id: state.selectedGame ? state.selectedGame.igdb_id : null,
      rating,
      review: els.reviewInput.value.trim(),
      clip_path: state.attachedClip || null,
      screenshot_path: state.attachedScreenshot || null,
      finished_at: els.finishedDate.value || null,
      replay: els.replayInput.checked,
      hours_played: hoursPlayed,
      lists: parseListsInput(els.listsInput.value),
    };

    state.saving = true;
    els.saveEntry.textContent = 'Saving…';
    updateClipUI();
    showFormError('');
    try {
      if (state.logMode === 'edit' && state.editEntryId) {
        const updated = await invoke('update_entry', {
          id: state.editEntryId,
          rating,
          review: entry.review,
          finishedOn: entry.finished_at,
          clipPath: entry.clip_path,
          screenshotPath: entry.screenshot_path,
          replay: entry.replay,
          hoursPlayed: entry.hours_played,
          lists: entry.lists,
          identity: {
            game_name: entry.game_name,
            appid: entry.appid,
            cover_url: entry.cover_url,
            banner_url: entry.banner_url,
            platform: entry.platform,
            igdb_id: entry.igdb_id,
            external_media_url: entry.external_media_url,
          },
        });
        const saved = updated && typeof updated === 'object'
          ? { ...state.activeEntry, ...updated }
          : { ...state.activeEntry, ...entry };
        const index = state.entries.findIndex((item) => item.id === saved.id);
        if (index >= 0) state.entries[index] = saved;
        sortEntries();
        renderDiary();
        renderDiscover();
        renderProfile();
        window.SPAnalytics?.track('entry_edited', {
          fields_bucket: 'multiple',
        });
        /* Audience in the panel is real: private unshares,
           friends/community re-share with the spoiler choice. */
        const audience = logAudience();
        try {
          if (audience === 'private') {
            await window.SPCommunityShare?.unshare?.(saved);
          } else {
            await window.SPCommunityShare?.share?.(
              saved, state.spoiler, audience);
          }
        } catch (shareErr) {
          showToast('Saved, but sharing failed: ' +
            errorMessage(shareErr), 'warning');
        }
        state.saving = false;
        closeLog();
        showToast('Updated “' + title + '” in your diary.');
        return;
      }
      /* Audience + spoiler chosen in the panel ride to the
         entry-saved auto-share as a one-shot intent. */
      try {
        localStorage.setItem('hundy.pendingShare', JSON.stringify({
          game_name: title,
          audience: logAudience(),
          spoiler: state.spoiler,
          at: Date.now(),
        }));
      } catch { /* storage blocked: settings default governs */ }
      // Same background pipeline as the modal: the entry lands in
      // the diary immediately (processing while trim/track/burn
      // run on a worker) and flips to ready when done. Form
      // closes now.
      await invoke('save_entry_background', {
        job: {
          entry,
          trim: null,
          watermark: Boolean(
            entry.clip_path && state.settings.watermark_enabled
          ),
          audio_tracks: state.settings.audio_tracks,
        },
      });
      if (stashFor(entry)) clearStash(entry);
      const shelfItem = wishlistItemFor(entry);
      if (shelfItem) {
        try {
          await invoke('remove_from_wishlist', { id: shelfItem.id });
          state.wishlist = state.wishlist.filter((x) => x.id !== shelfItem.id);
          renderWishlistSurfaces();
        } catch { /* diary save already landed */ }
      }
      state.saving = false;
      window.SPAnalytics?.track('game_logged', { has_clip: Boolean(entry.clip_path), has_screenshot: Boolean(entry.screenshot_path), rating_bucket: rating >= 11 ? '11' : rating >= 9 ? '9-10' : rating >= 7 ? '7-8' : '0-6', source: state.selectedGame?.source || 'panel' });
      if (entry.clip_path) window.SPAnalytics?.track('clip_saved', { source: 'panel' });
      closeLog();
      switchView('diary');
      // Peak-end: finishing a game is the product's high point, so
      // this one feedback is bigger than normal (exaggeration).
      showToast(
        '“' + title + '” is in the diary — the clip finishes ' +
        'processing in the background.',
        'celebrate'
      );
    } catch (err) {
      showFormError('Could not save this entry: ' + errorMessage(err));
    } finally {
      state.saving = false;
      updateLogStatusUI();
      updateClipUI();
    }
  }

  /* ---------------- Hotkey ---------------- */

  async function setupHotkey() {
    const eventApi = window.__TAURI__ && window.__TAURI__.event;
    if (!eventApi || typeof eventApi.listen !== 'function') return;
    try {
      // The hotkey no longer opens the big form or saves from here: Rust
      // detects the game, saves the clip in the background and shows the
      // compact toast. The main window only reacts when the toast asks
      // for the full log, or when an entry was added from the toast.
      await eventApi.listen('hundy://open-log', (event) => {
        const payload = (event && event.payload) || {};
        const running = payload.game || null;
        updateNowPlaying(running);
        const title = running ? (running.matched_name || running.title || '') : '';
        const linked = running &&
          ((running.matched_appid !== null && running.matched_appid !== undefined) ||
            Boolean(running.cover_url));
        openLog({
          game: linked
            ? {
                name: title,
                appid: running.matched_appid === undefined ? null : running.matched_appid,
                cover_url: running.cover_url || null,
              }
            : null,
          title,
          clipPath: payload.clip_path || null,
          subtitle: title
            ? 'Detected “' + title + '” running. Score it while the ending is fresh.'
            : 'Fill in the details while the ending is fresh.',
        });
        if (payload.rating !== null && payload.rating !== undefined) {
          els.ratingNumber.value = payload.rating;
          els.ratingNumber.dispatchEvent(new Event('input', { bubbles: true }));
        }
        if (payload.review) els.reviewInput.value = payload.review;
      });
      await eventApi.listen('hundy://wishlist-changed', async () => {
        await loadWishlist();
        renderLibrary();
        renderDiscover();
      });
      await eventApi.listen('hundy://diary-changed', async () => {
        await loadEntries();
        // Logging a game also drops it from Want to play.
        await loadWishlist();
        renderLibrary();
        renderDiscover();
        // Entry inserted as processing, or flipped to
        // ready/failed: if its detail is open, swap in place.
        syncOpenDetail();
      });
      // Background save finished (modal or this form): diary is
      // already refreshed via diary-changed; surface warnings.
      await eventApi.listen('hundy://entry-saved', (event) => {
        const payload = (event && event.payload) || {};
        if (payload.warning) {
          showToast(
            'Saved “' + (payload.game_name || 'entry') + '” — ' + payload.warning,
            'warning'
          );
        }
      });
      // Tray toggles land here so the capture panel and the autostart
      // checkbox never disagree with the tray menu.
      await eventApi.listen('hundy://capture-changed', (event) => {
        const payload = (event && event.payload) || {};
        if (typeof payload.running === 'boolean') {
          state.capture = {
            running: payload.running,
            message: typeof payload.message === 'string' ? payload.message : '',
          };
          state.captureKnown = true;
          updateCaptureUI();
        }
      });
      await eventApi.listen('hundy://autostart-changed', (event) => {
        state.autostart.enabled = Boolean(event && event.payload);
        state.autostart.known = true;
        updateAutostartUI();
      });
      await eventApi.listen('hundy://settings-changed', (event) => {
        state.settings = normalizeSettings(event && event.payload);
        state.settingsKnown = true;
        renderSettings();
      });
    } catch (err) {
      showError('The Hundy hotkey could not be registered: ' + errorMessage(err));
    }
  }

  /* ---------------- Events ---------------- */

  function bindEvents() {
    /* Panel close X (Dan, 2026-12-29): one fixed spot, top-left
       below the titlebar, accent notch -- and it never scrolls
       away with the hero. The buttons live in the hero markup;
       hoist them to the panel root so absolute positioning
       anchors to the panel, not the scrolling hero. (In the
       hero, the generic `.detail-hero > *:not(...)` rule also
       out-specified .detail-x and dropped the X into flow.) */
    els.detailOverlay.querySelector('.modal-detail')?.appendChild(els.detailClose);
    els.logOverlay.querySelector('.modal-log')?.appendChild(els.logClose);
    els.logButton.addEventListener('click', () => openLog());
    els.diaryEmptyLog.addEventListener('click', () => openLog());
    els.libraryEmptyLog.addEventListener('click', () => openLog());
    els.wishlistEmptyDiscover.addEventListener('click', () => switchView('discover'));
    els.captureToggle.addEventListener('click', toggleCapture);
    els.diaryGroupingButtons.forEach((button) => {
      button.addEventListener('click', () => {
        state.diaryGrouping = button.dataset.diaryGrouping;
        try {
          localStorage.setItem('hundy.diaryGrouping', state.diaryGrouping);
        } catch { /* blocked storage: choice lasts the session */ }
        renderDiary();
      });
    });
    els.autostartToggle.addEventListener('change', toggleAutostart);
    // Checked/disabled state for these inputs is renderSettings'
    // job (it owns `editable`); here we only bind the change.
    document.querySelectorAll('input[name="language"]').forEach((input) => {
      input.addEventListener('change', () => {
        if (!input.checked) return;
        if (window.SPI18n) window.SPI18n.set(input.value);
        saveSettings({ ...state.settings, language: input.value });
      });
    });
    if (els.uiScale) {
      // Live preview while sliding; the save (and the popup
      // following via settings-changed) happens on release.
      els.uiScale.addEventListener('input', () => {
        const percent = window.HundyScale
          ? window.HundyScale.apply(els.uiScale.value)
          : Number(els.uiScale.value);
        if (els.uiScaleValue) els.uiScaleValue.textContent = percent + '%';
      });
      els.uiScale.addEventListener('change', () => {
        saveSettings({
          ...state.settings,
          ui_scale_percent: Number(els.uiScale.value),
        });
      });
    }
    els.shareAudienceInputs.forEach((input) => {
      input.addEventListener('change', () => {
        if (!input.checked) return;
        // Choosing in Settings answers the one-time question too.
        saveSettings({ ...state.settings, share_audience: input.value, share_audience_asked: true });
      });
    });
    els.modalPositionInputs.forEach((input) => {
      input.addEventListener('change', () => {
        if (input.checked) {
          saveSettings({ ...state.settings, modal_position: input.value });
        }
      });
    });
    els.hotkeyChange?.addEventListener('click', (event) => {
      event.stopPropagation();
      if (hotkeyRecording) {
        cancelHotkeyRecording('Cancelled — ' +
          hotkeyLabel(state.settings.hotkey) + ' is still your hotkey.');
      } else startHotkeyRecording();
    });
    els.hotkeyReset?.addEventListener('click', async () => {
      if (hotkeyRecording || hotkeyBusy) return;
      hotkeyBusy = true;
      renderSettings();
      const saved = await saveSettings(
        { ...state.settings, hotkey: HOTKEY_DEFAULT });
      hotkeyBusy = false;
      setHotkeyStatus(saved
        ? hotkeyLabel(HOTKEY_DEFAULT) + ' is your hotkey now.'
        : 'That hotkey could not be registered — another app may ' +
          'already use it. ' + hotkeyLabel(state.settings.hotkey) +
          ' is still your hotkey.', !saved);
      renderSettings();
    });
    document.addEventListener('keydown', onHotkeyRecordKey, true);
    document.addEventListener('click', (event) => {
      if (hotkeyRecording && !event.target.closest('#hotkeyChange')) {
        cancelHotkeyRecording('Cancelled — ' +
          hotkeyLabel(state.settings.hotkey) + ' is still your hotkey.');
      }
    });
    window.addEventListener('blur', () => {
      if (hotkeyRecording) {
        cancelHotkeyRecording('Cancelled — ' +
          hotkeyLabel(state.settings.hotkey) + ' is still your hotkey.');
      }
    });
    window.SPAccent.list.forEach((accent) => {
      const label = document.createElement('label');
      label.className = 'accent-option';
      label.style.setProperty('--swatch', accent.hex);
      const input = document.createElement('input');
      input.type = 'radio';
      input.name = 'accentColor';
      input.value = accent.id;
      input.disabled = true;
      input.setAttribute('aria-label', accent.name + ' ' + accent.hex.toUpperCase());
      const mass = document.createElement('span');
      mass.className = 'set-accent-mass';
      mass.setAttribute('aria-hidden', 'true');
      const top = document.createElement('span');
      const name = document.createElement('span');
      name.className = 'set-accent-name';
      name.textContent = accent.name;
      const hex = document.createElement('span');
      hex.className = 'set-accent-hex';
      hex.textContent = accent.hex.toUpperCase();
      top.append(name, hex);
      if (accent.id === window.SPAccent.defaultId) {
        const tag = document.createElement('span');
        tag.className = 'set-accent-tag';
        tag.textContent = 'Default';
        top.append(tag);
      }
      const active = document.createElement('span');
      active.className = 'set-accent-active';
      active.textContent = '● Active';
      mass.append(top, active);
      label.append(input, mass);
      input.addEventListener('change', () => {
        if (!input.checked) return;
        // Instant feedback; renderSettings re-applies the saved
        // value, so a failed save visibly rolls back.
        window.SPAccent.apply(input.value);
        saveSettings({ ...state.settings, accent_color: input.value });
      });
      els.accentOptions.appendChild(label);
    });
    els.logStatusInputs.forEach((input) => {
      input.addEventListener('change', updateLogStatusUI);
    });
    els.watermarkToggle.addEventListener('change', () => {
      saveSettings({
        ...state.settings,
        watermark_enabled: els.watermarkToggle.checked,
      });
    });
    els.watermarkDuration.addEventListener('change', () => {
      saveSettings({
        ...state.settings,
        watermark_duration_secs: Number(els.watermarkDuration.value),
      });
    });
    els.cardAuthor.addEventListener('change', () => {
      saveSettings({
        ...state.settings,
        card_author: els.cardAuthor.value.trim() || 'Player',
      });
    });
    els.bufferMinutes.addEventListener('input', () => {
      // Live estimate while typing; the save happens on change.
      renderBufferEstimate(els.bufferMinutes.value);
    });
    els.bufferMinutes.addEventListener('change', () => {
      if (!els.bufferMinutes.value.trim()) {
        renderSettings();
        return;
      }
      saveSettings({
        ...state.settings,
        buffer_minutes: Number(els.bufferMinutes.value),
      });
    });
    [
      [els.trackGameToggle, 'game'],
      [els.trackDiscordToggle, 'discord'],
      [els.trackMicToggle, 'mic'],
    ].forEach(([input, key]) => {
      input.addEventListener('change', () => {
        saveSettings({
          ...state.settings,
          audio_tracks: { ...state.settings.audio_tracks, [key]: input.checked },
        });
      });
    });
    els.gameAudioModeInputs.forEach((input) => {
      input.addEventListener('change', () => {
        if (input.checked) {
          saveSettings({ ...state.settings, game_audio_mode: input.value });
        }
      });
    });
    els.clipsDirInput.addEventListener('change', () => {
      const value = els.clipsDirInput.value.trim();
      saveSettings({ ...state.settings, clips_dir: value || null });
    });
    els.clipsDirBrowse.addEventListener('click', async () => {
      if (!isTauri || !state.settingsKnown) return;
      try {
        const picked = await invoke('pick_clips_dir');
        if (typeof picked === 'string' && picked.trim()) {
          saveSettings({ ...state.settings, clips_dir: picked.trim() });
        }
      } catch (err) {
        setSettingsStatus('Could not open folder picker: ' + errorMessage(err), 'error');
      }
    });
    els.clipsDirDefault.addEventListener('click', () => {
      saveSettings({ ...state.settings, clips_dir: null });
    });
    els.clipsDirOpen?.addEventListener('click', async () => {
      if (!isTauri || !state.settingsKnown) return;
      try {
        await invoke('open_clips_dir');
      } catch (err) {
        setSettingsStatus('Could not open the clips folder: ' + errorMessage(err), 'error');
      }
    });
    els.clipsStorageRefresh?.addEventListener('click', loadClipsStorage);
    els.captureGameToggle?.addEventListener('change', () => {
      // Same start/stop as the sidebar; updateCaptureUI repaints
      // the switch from real state, including on failure.
      toggleCapture();
    });
    els.reduceMotionToggle?.addEventListener('change', () => {
      const on = els.reduceMotionToggle.checked;
      setSettingsStatus('Saving…', 'saving');
      const persisted = window.SPMotion ? window.SPMotion.set(on) : false;
      window.SPAnalytics?.track('settings_changed', { setting: 'reduce_motion' });
      if (persisted) setSettingsStatus('', 'saved');
      else {
        setSettingsStatus(
          'Reduce motion applies now, but could not be saved on this PC.', 'error');
      }
    });
    els.bufferSegmentInputs.forEach((input) => {
      input.addEventListener('change', () => {
        if (!input.checked || input.value === 'custom') return;
        saveSettings({
          ...state.settings,
          buffer_minutes: Number(input.value),
        });
      });
    });
    /* Login/logout/delete announce themselves; Settings rows, the
       status pill, the sidebar card and the Discord bot mount all
       react in place, no reload. */
    document.addEventListener('hundy:session-changed', () => {
      renderSettingsSession();
      renderSidebarUser();
      window.SPDiscordBot?.mount?.();
    });
    /* Game page mark -> shelf (single source): community.js
       announces the user's explicit Want/Playing choice there;
       the shelf applies it and every surface repaints. Status
       null removes. The reverse never auto-publishes: changing
       the private shelf does not post a public mark. */
    document.addEventListener('hundy:shelf-set', async (event) => {
      const { game, status } = event.detail || {};
      if (!game) return;
      const item = wishlistItemFor(game);
      try {
        if (!status) {
          if (item) {
            await invoke('remove_from_wishlist', { id: item.id });
            state.wishlist = state.wishlist
              .filter((x) => x.id !== item.id);
          }
        } else if (item) {
          if (shelfStatusOf(item) !== status) {
            const saved = await invoke('set_wishlist_status',
              { id: item.id, status });
            const index = state.wishlist
              .findIndex((x) => x.id === item.id);
            if (index >= 0 && saved) state.wishlist[index] = saved;
          }
        } else {
          const added = await invoke('add_to_wishlist', {
            entry: {
              game_name: game.name || game.game_name || 'Untitled game',
              appid: steamIdOf(game),
              cover_url: game.cover_url || null,
              platform: game.platform || null,
              igdb_id: igdbIdOf(game),
            },
          });
          const entry = added && added.entry ? added.entry : null;
          if (entry && !wishlistItemFor(entry)) {
            state.wishlist.unshift(entry);
          }
          if (entry && status !== 'want') {
            const saved = await invoke('set_wishlist_status',
              { id: entry.id, status });
            const index = state.wishlist
              .findIndex((x) => x.id === entry.id);
            if (index >= 0 && saved) state.wishlist[index] = saved;
          }
        }
      } catch (err) {
        showToast(errorMessage(err), 'warning');
      } finally {
        renderWishlistSurfaces();
      }
    });
    /* Back from the game page lands on the tab it was opened
       from, scroll restored (community.js captures the origin). */
    /* Game page actions (approved prototype): Log opens the
       normal log panel with the unified identity; Edit log opens
       the diary entry detail; Find in Discover pre-fills search. */
    document.addEventListener('hundy:log-game', (event) => {
      const game = event.detail?.game;
      if (game) openLog({ game,
        subtitle: 'Logging ' + game.name + ' from the game page.' });
    });
    document.addEventListener('hundy:edit-entry', (event) => {
      const entry = state.entries.find((x) => x.id === event.detail?.id);
      if (entry) openDetail(entry);
    });
    document.addEventListener('hundy:find-in-discover', (event) => {
      switchView('discover');
      if (els.discoverSearch) {
        els.discoverSearch.value = event.detail?.query || '';
        els.discoverSearch.dispatchEvent(
          new Event('input', { bubbles: true }));
      }
    });
    document.addEventListener('hundy:return-to-view', (event) => {
      const { view, scroll } = event.detail || {};
      if (!view) return;
      switchView(view);
      requestAnimationFrame(() => {
        document.querySelector('.app-shell > main')
          ?.scrollTo(0, Number(scroll) || 0);
      });
    });
    window.addEventListener('focus', renderSettingsSession);
    els.retryButton.addEventListener('click', loadAll);
    els.dismissError.addEventListener('click', clearError);
    els.nowPlayingLog.addEventListener('click', () => openLogFromRunning(state.runningGame));

    els.tabButtons.forEach((button) => {
      button.addEventListener('click', () => switchView(button.dataset.view));
    });

    els.librarySearch.addEventListener('input', renderLibrary);
    if (els.libraryFilters) {
      els.libraryFilters.querySelectorAll('[data-library-filter]').forEach((b) =>
        b.addEventListener('click', () => {
          state.libraryFilter = b.dataset.libraryFilter;
          renderLibrary();
        }));
    }
    if (els.librarySort) {
      els.librarySort.querySelectorAll('[data-library-sort]').forEach((b) =>
        b.addEventListener('click', () => {
          state.librarySort = b.dataset.librarySort;
          renderLibrary();
        }));
    }
    /* Banners belong to the scrolling content, never to the
       fixed sidebar structure. */
    const mainEl = document.querySelector('.app-shell > main');
    if (mainEl) {
      [els.appWarning, els.errorBanner, els.nowPlaying]
        .filter(Boolean).forEach((node) => mainEl.prepend(node));
    }
    renderSidebarUser();
    window.addEventListener('focus', renderSidebarUser);
    els.discoverSearch.addEventListener('input', queueDiscoverSearch);
    els.discoverSearch.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        if (suggestActive >= 0 && suggestItems[suggestActive]) {
          openSuggestGame(suggestItems[suggestActive]);
        } else {
          commitDiscoverSearch();
        }
      } else if (event.key === 'Escape') {
        closeSuggestions();
      } else if (event.key === 'ArrowDown' && suggestItems.length) {
        event.preventDefault();
        suggestActive = (suggestActive + 1) % suggestItems.length;
        paintSuggestActive();
      } else if (event.key === 'ArrowUp' && suggestItems.length) {
        event.preventDefault();
        suggestActive = (suggestActive - 1 + suggestItems.length) % suggestItems.length;
        paintSuggestActive();
      }
    });
    els.discoverSearch.addEventListener('blur', (event) => {
      if (els.discoverSuggest?.contains(event.relatedTarget)) return;
      window.setTimeout(closeSuggestions, 150);
    });
    els.discoverRetry.addEventListener('click', retryDiscover);
    /* Manual registration (Dan, 2026-12-29): no separate
       any-platform section -- the unified search covers the
       catalogs, and manual entry is the no-result action plus
       one quiet action under the grid. The typed query rides
       in as the title; platform stays free text in the panel. */
    const openManualLog = () => {
      const title = els.discoverSearch.value.trim();
      closeSuggestions();
      window.SPAnalytics?.track('catalog_manual_entry');
      openLog({
        game: { name: title, appid: null, steam_appid: null,
          igdb_id: null, cover_url: null, platforms: [],
          source: 'manual' },
        subtitle: title
          ? 'Logging \u201c' + title + '\u201d manually. Mark the platform you played on.'
          : 'Log a game manually. Mark the platform you played on.',
      });
    };
    els.discoverManual?.addEventListener('click', openManualLog);
    els.discoverManualQuiet?.addEventListener('click', openManualLog);
    els.gameSearch.addEventListener('input', queueLogSearch);
    els.gamePickerToggle.addEventListener('click', () => {
      setGamePickerOpen(!state.gamePickerOpen, true);
    });
    els.gameSearch.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        setGamePickerOpen(false, false);
        els.gamePickerToggle.focus();
      }
    });

    /* Popup score system: steppers (hold to repeat), skewed bar
       drag, 11 box -- same gestures as the quick-log popup. */
    if (els.logTicks && !els.logTicks.children.length) {
      for (let i = 0; i < 20; i += 1) {
        els.logTicks.appendChild(document.createElement('s'));
      }
      const snapBar = (event) => {
        const r = els.logTicks.getBoundingClientRect();
        if (!r.width) return;
        setRating(Math.round((event.clientX - r.left) / r.width * 20) / 2);
      };
      els.logTicks.addEventListener('pointerdown', (event) => {
        try { els.logTicks.setPointerCapture(event.pointerId); } catch { /* mouse still works */ }
        snapBar(event);
      });
      els.logTicks.addEventListener('pointermove', (event) => {
        if (event.buttons) snapBar(event);
      });
      els.logTicks.addEventListener('keydown', (event) => {
        const d = { ArrowRight: .5, ArrowUp: .5,
          ArrowLeft: -.5, ArrowDown: -.5 }[event.key];
        if (!d) return;
        event.preventDefault();
        const current = parseRatingInput(els.ratingNumber.value) || 0;
        setRating(Math.min(current, 10) + d);
      });
      const stepRating = (delta) => {
        const current = parseRatingInput(els.ratingNumber.value);
        setRating(Math.min(current === null ? 0 : current, 10) + delta);
      };
      const bindStepper = (button, delta) => {
        if (!button) return;
        let delay = null, repeat = null;
        const stop = () => {
          window.clearTimeout(delay); window.clearInterval(repeat);
          delay = repeat = null;
        };
        button.addEventListener('pointerdown', (event) => {
          if (event.button !== undefined && event.button !== 0) return;
          stepRating(delta);
          delay = window.setTimeout(() => {
            repeat = window.setInterval(() => stepRating(delta), 90);
          }, 350);
        });
        ['pointerup', 'pointerleave', 'pointercancel', 'blur']
          .forEach((name) => button.addEventListener(name, stop));
        button.addEventListener('keydown', (event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault(); stepRating(delta);
          }
        });
      };
      bindStepper(els.ratingUp, 0.5);
      bindStepper(els.ratingDown, -0.5);
      els.logEleven?.addEventListener('click', () => {
        setRating(parseRatingInput(els.ratingNumber.value) === 11 ? 10 : 11);
      });
    }
    els.ratingNumber.addEventListener('input', () => {
      const rating = parseRatingInput(els.ratingNumber.value);
      if (rating !== null) paintTicks(rating);
    });
    els.ratingNumber.addEventListener('change', () => setRating(els.ratingNumber.value));
    els.logUndo?.addEventListener('click', undoGameChange);
    els.statusUndo?.addEventListener('click', () => {
      els.logStatusInputs.forEach((input) => {
        input.checked = input.value === 'completed';
      });
      updateLogStatusUI();
    });
    els.spoilerToggle?.addEventListener('click', () => {
      state.spoiler = !state.spoiler;
      paintSwitch(els.spoilerToggle, state.spoiler);
    });
    els.replayToggle?.addEventListener('click', () => {
      els.replayInput.checked = !els.replayInput.checked;
      paintSwitch(els.replayToggle, els.replayInput.checked);
    });
    els.dateInput?.addEventListener('input', () => {
      els.dateInput.value = els.dateInput.value.replace(/[^0-9/]/g, '');
      paintDatePreview();
    });
    els.dateCalendarBtn?.addEventListener('click', openCalendar);
    document.getElementById('calPrev')?.addEventListener('click', () => {
      calCursor = new Date(calCursor.getFullYear(), calCursor.getMonth() - 1, 1);
      paintCalendar();
    });
    document.getElementById('calNext')?.addEventListener('click', () => {
      calCursor = new Date(calCursor.getFullYear(), calCursor.getMonth() + 1, 1);
      paintCalendar();
    });
    document.getElementById('calToday')?.addEventListener('click', () => {
      setDateFields(new Date());
      document.getElementById('logCalendar')?.close();
    });
    document.getElementById('calClose')?.addEventListener('click', () => {
      document.getElementById('logCalendar')?.close();
    });
    els.platformInput?.addEventListener('input', () => {
      if (state.selectedGame) {
        state.selectedGame.platform = els.platformInput.value.trim() || null;
      }
      renderPlatformChoices(true);
    });
    els.logClipPlay?.addEventListener('click', () => {
      const video = els.logClipVideo;
      if (!video) return;
      video.controls = true;
      video.play();
      els.logClipPreview?.classList.add('is-playing');
    });
    els.logClipVideo?.addEventListener('pause', () => {
      els.logClipPreview?.classList.remove('is-playing');
    });
    window.addEventListener('hundy:language-changed', () => {
      layoutDateFields();
      const rating = parseRatingInput(els.ratingNumber.value);
      if (rating !== null) setRating(rating);
      paintSearchNote();
    });
    document.addEventListener('hundy:session-changed', paintSearchNote);

    els.attachClip.addEventListener('click', () => attachClip());
    els.attachClipFromPc.addEventListener('click', attachClipFromPc);
    els.removeClip.addEventListener('click', () => {
      state.attachedClip = null;
      updateClipUI('No clip attached yet.');
    });
    els.captureScreenshot?.addEventListener('click', () => captureScreenshotInto('log'));
    els.attachScreenshotFromPc?.addEventListener('click', () => attachScreenshotInto('log'));
    els.removeScreenshot?.addEventListener('click', () => {
      state.attachedScreenshot = null;
      paintScreenshot('log');
    });
    els.editCaptureScreenshot?.addEventListener('click', () => captureScreenshotInto('edit'));
    els.editAttachScreenshotFromPc?.addEventListener('click', () => attachScreenshotInto('edit'));
    els.editRemoveScreenshot?.addEventListener('click', () => {
      state.editScreenshotPath = null;
      paintScreenshot('edit');
    });

    els.logForm.addEventListener('submit', handleSave);
    els.cancelLog.addEventListener('click', closeLog);
    els.logClose.addEventListener('click', closeLog);

    els.editEntry.addEventListener('click', startEdit);
    if (els.favoriteEntry) els.favoriteEntry.addEventListener('click', toggleFavorite);
    if (els.insightsYear) els.insightsYear.addEventListener('change', () => {
      state.insightsYear = Number(els.insightsYear.value);
      renderInsights();
    });
    if (els.downloadYearCard) {
      els.downloadYearCard.addEventListener('click', downloadYearCard);
    }
    if (els.shelfFilters) {
      els.shelfFilters.querySelectorAll('[data-shelf]').forEach((b) => {
        b.addEventListener('click', () => {
          state.shelfFilter = b.dataset.shelf;
          renderWishlist();
        });
      });
    }
    els.cancelEdit.addEventListener('click', cancelEdit);
    els.detailEditForm.addEventListener('submit', handleEditSave);
    els.editAttachClipFromPc.addEventListener('click', attachEditClipFromPc);
    els.editRemoveClip.addEventListener('click', () => {
      state.editClipPath = null;
      updateEditClipUI('No clip attached.');
    });
    els.editRatingNumber.addEventListener('input', () => {
      if (els.editRatingNumber.value === '') return;
      const rating = clampRating(els.editRatingNumber.value);
      if (rating === null) return;
      window.SPScore?.paintScoreScale(els.editScoreScale, rating);
      els.editRatingDisplay.textContent = rating.toFixed(1);
      els.editRatingDisplay.className =
        'rating-display ' + ratingTierClass(rating);
    });
    els.editRatingNumber.addEventListener('change', () => {
      setEditRating(els.editRatingNumber.value);
    });
    els.detailClose.addEventListener('click', closeDetail);
    els.deleteEntry.addEventListener('click', () => {
      els.deleteEntry.hidden = true;
      els.deleteConfirm.hidden = false;
      /* Confirm takes the share rows' place: the footer keeps
         its height instead of growing past the window bottom
         (Dan, 2026-12-29, maximized footer cut). */
      document.getElementById('detailShareSlot')?.setAttribute('hidden', '');
      els.cancelDelete.focus();
    });
    els.cancelDelete.addEventListener('click', () => {
      els.deleteConfirm.hidden = true;
      els.deleteEntry.hidden = false;
      document.getElementById('detailShareSlot')?.removeAttribute('hidden');
      els.deleteEntry.focus();
    });
    els.confirmDelete.addEventListener('click', deleteActiveEntry);

    document.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape') return;
      if (!els.logOverlay.hidden && state.gamePickerOpen) {
        setGamePickerOpen(false, false);
        els.gamePickerToggle.focus();
      } else if (!els.logOverlay.hidden) closeLog();
      else if (!els.detailOverlay.hidden && state.editingEntry) cancelEdit();
      else if (!els.detailOverlay.hidden) closeDetail();
    });
  }

  /* ---------------- Init ---------------- */

  /* Catalog settings only: unified Discover search owns the
     catalogs now (no separate any-platform section, Dan
     2026-12-29); this wires the own-key fallback + cover cache. */
  function setupCatalog() {
    const idInput = document.getElementById('igdbClientId');
    const secretInput = document.getElementById('igdbClientSecret');
    const status = document.getElementById('igdbStatus');
    const paintCreds = () => {
      const has = Boolean(window.SPCatalog?.hasCreds?.());
      if (status) status.textContent = has
        ? 'Own key saved on this PC (signed-out fallback). Signed-in search needs no key.'
        : 'No own key saved — signed-in search needs none.';
    };
    document.getElementById('igdbSave')?.addEventListener('click', () => {
      const id = idInput?.value.trim(), secret = secretInput?.value.trim();
      if (!id || !secret) {
        if (status) status.textContent = 'Paste both the Client ID and the Client Secret.';
        return;
      }
      setSettingsStatus('Saving…', 'saving');
      window.SPCatalog?.setCreds?.(id, secret);
      if (secretInput) secretInput.value = '';
      paintCreds();
      if (window.SPCatalog?.hasCreds?.()) {
        setSettingsStatus('', 'saved');
        showToast('Catalog key saved on this PC.');
      } else {
        setSettingsStatus('Catalog key could not be saved on this PC.', 'error');
      }
    });
    document.getElementById('igdbClear')?.addEventListener('click', () => {
      setSettingsStatus('Saving…', 'saving');
      window.SPCatalog?.clearCreds?.();
      if (idInput) idInput.value = '';
      if (secretInput) secretInput.value = '';
      paintCreds();
      if (window.SPCatalog?.hasCreds?.()) {
        setSettingsStatus('Catalog key could not be removed.', 'error');
      } else setSettingsStatus('', 'saved');
    });
    paintCreds();

    const cacheStatus = document.getElementById('coverCacheStatus');
    const paintCache = async () => {
      if (!cacheStatus || !window.SPCoverCache?.stats) return;
      try {
        const s = await window.SPCoverCache.stats();
        const mb = s.bytes ? ' · ~' + (s.bytes / 1048576).toFixed(1) + ' MB' : '';
        cacheStatus.textContent = s.count + ' covers cached' + mb + '.';
      } catch { cacheStatus.textContent = 'Cover cache unavailable in this webview.'; }
    };
    document.getElementById('coverCacheClear')?.addEventListener('click', async () => {
      setSettingsStatus('Saving…', 'saving');
      await window.SPCoverCache?.clear?.().catch(() => {});
      paintCache();
      setSettingsStatus('', 'saved');
      showToast('Cover cache cleared.');
    });
    paintCache();
  }

  function init() {
    /* Every boot step is isolated (2026-12-26: one ReferenceError
       in bindEvents killed init before loadAll, leaving every
       section on its loading skeleton forever). A broken step
       logs and shows in the error banner; data loading always
       runs, and each section settles on its own. */
    const step = (label, fn) => {
      try { fn(); } catch (err) {
        console.error('[hundy] boot step failed:', label, err);
        try {
          showError('Part of Hundy could not start (' + label +
            '). Your diary data is untouched — restart the app, and ' +
            'if it persists, report this message.');
        } catch { /* banner itself broken; console has it */ }
      }
    };
    step('events', bindEvents);
    step('warning', () => { els.appWarning.hidden = isTauri; });
    step('rating', () => setRating(8));
    step('diary', renderDiary);
    step('library', renderLibrary);
    step('discover', renderDiscover);
    step('shelf', renderWishlist);
    step('game picker', renderGamePicker);
    step('game results', renderGameResults);
    step('capture', updateCaptureUI);
    step('autostart', updateAutostartUI);
    step('settings', renderSettings);
    step('clip', () => updateClipUI('No clip attached yet.'));
    step('hotkey', setupHotkey);
    step('catalog', setupCatalog);
    step('about', setupAbout);
    loadAll();
    loadAutostart();
    loadSettings();
    /* Account sync (src/sync.js): when rows arrive from another
       device, reload diary + shelf in place. A missing 011
       migration is named once, calmly. */
    document.addEventListener('hundy:sync-applied', () => {
      loadEntries();
      loadWishlist();
    });
    document.addEventListener('hundy:sync-needs-migration', () => {
      showToast('Cross-device sync needs supabase/011_sync.sql run in the Supabase SQL editor. Until then this device keeps its own diary and shelf.', 'warning');
    });
  }

  init();
})();
