mod capture;
mod running;

use capture::Capture;
use hundy_core::{
    attached_clip_file_name, attached_image_file_name, build_track_select_args, build_trim_args,
    build_watermark_args, canonical_hotkey, centered_window_position, clean_igdb_id,
    clip_path_within_roots, default_steam_roots, modal_position_xy, parse_clip_audio_tracks,
    parse_loginusers_steam_id, parse_steam_hours_on_record, parse_store_item_covers,
    parse_store_popular, parse_store_search, prepend_cover_candidates, resolve_clips_dir,
    sane_window_state, scan_steam_libraries, seal_display_title, seal_meta, seal_score_text,
    steam_games_xml_url, store_items_url, store_popular_url, store_search_url,
    validate_finished_on, validate_rating, validate_rating_value, AccentColor, AppLanguage,
    AudioTrackKind, AudioTrackSelection, DiaryEntry, DiaryStore, EntryIdentity, EntryStatus,
    GameAudioMode, InstalledGame, ModalPosition, Settings, SettingsStore, ShelfStatus, StoreGame,
    TrimRange, WatermarkCard, WindowState, WishlistAdd, WishlistEntry, WishlistStore,
    ATTACHABLE_CLIP_EXTENSIONS, ATTACHABLE_IMAGE_EXTENSIONS, ATTACH_CLIP_MAX_BYTES,
    ATTACH_IMAGE_MAX_BYTES, DEFAULT_BUFFER_MINUTES, STORE_POPULAR_LIMIT, STORE_SEARCH_LIMIT,
};
use running::RunningGame;
use serde::{Deserialize, Serialize};
use std::collections::{HashMap, HashSet};
use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};
use tauri::menu::{CheckMenuItem, Menu, MenuItem, PredefinedMenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{Emitter, Manager, State};
use tauri_plugin_autostart::ManagerExt as AutostartExt;
use tauri_plugin_dialog::DialogExt;
use tauri_plugin_global_shortcut::{Code, GlobalShortcutExt, Modifiers, Shortcut, ShortcutState};

/// System tray icon id (also used to look the icon up for tooltip updates).
const TRAY_ID: &str = "main";

/// Effective UI language from settings; English until the
/// installer/Settings choice (or first-run system resolution in
/// the frontend) persists one.
fn app_language(app: &tauri::AppHandle) -> AppLanguage {
    app.try_state::<AppState>()
        .and_then(|state| state.settings.lock().ok().map(|store| store.get().language))
        .flatten()
        .unwrap_or(AppLanguage::En)
}
fn tr<'a>(lang: AppLanguage, en: &'a str, pt: &'a str) -> &'a str {
    if lang.is_pt() {
        pt
    } else {
        en
    }
}

/// Fallback quick-log window size (logical px), used only when the
/// primary monitor cannot be read. Normally the toast window is a
/// transparent HUD stage over the monitor work area (2026-12-28,
/// never over the taskbar): the rail runs to the top and bottom
/// of the usable area and click-outside closes, so the window
/// must cover that area while the card itself stays compact
/// (400x536 on an edge, 624x496 in the center, editorial.css).
/// The notify card still shrinks the window to 360x104.
const TOAST_WIDTH: f64 = 640.0;
const TOAST_HEIGHT: f64 = 480.0;
const TOAST_EXPANDED_WIDTH: f64 = 640.0;
const TOAST_EXPANDED_HEIGHT: f64 = 640.0;

/// The one hotkey that matters: "I just finished this game."
/// Ctrl+Alt+F9 by default, configurable in Settings; the canonical
/// string lives in core settings (`canonical_hotkey` validates it).
fn parse_shortcut(canonical: &str) -> Option<Shortcut> {
    let canonical = canonical_hotkey(canonical)?;
    let mut modifiers = Modifiers::empty();
    let mut code = None;
    for part in canonical.split('+') {
        match part {
            "ctrl" => modifiers |= Modifiers::CONTROL,
            "alt" => modifiers |= Modifiers::ALT,
            "shift" => modifiers |= Modifiers::SHIFT,
            "meta" => modifiers |= Modifiers::META,
            key => code = hotkey_code(key),
        }
    }
    Some(Shortcut::new(
        if modifiers.is_empty() {
            None
        } else {
            Some(modifiers)
        },
        code?,
    ))
}

fn hotkey_code(key: &str) -> Option<Code> {
    Some(match key {
        "a" => Code::KeyA,
        "b" => Code::KeyB,
        "c" => Code::KeyC,
        "d" => Code::KeyD,
        "e" => Code::KeyE,
        "f" => Code::KeyF,
        "g" => Code::KeyG,
        "h" => Code::KeyH,
        "i" => Code::KeyI,
        "j" => Code::KeyJ,
        "k" => Code::KeyK,
        "l" => Code::KeyL,
        "m" => Code::KeyM,
        "n" => Code::KeyN,
        "o" => Code::KeyO,
        "p" => Code::KeyP,
        "q" => Code::KeyQ,
        "r" => Code::KeyR,
        "s" => Code::KeyS,
        "t" => Code::KeyT,
        "u" => Code::KeyU,
        "v" => Code::KeyV,
        "w" => Code::KeyW,
        "x" => Code::KeyX,
        "y" => Code::KeyY,
        "z" => Code::KeyZ,
        "0" => Code::Digit0,
        "1" => Code::Digit1,
        "2" => Code::Digit2,
        "3" => Code::Digit3,
        "4" => Code::Digit4,
        "5" => Code::Digit5,
        "6" => Code::Digit6,
        "7" => Code::Digit7,
        "8" => Code::Digit8,
        "9" => Code::Digit9,
        "f1" => Code::F1,
        "f2" => Code::F2,
        "f3" => Code::F3,
        "f4" => Code::F4,
        "f5" => Code::F5,
        "f6" => Code::F6,
        "f7" => Code::F7,
        "f8" => Code::F8,
        "f9" => Code::F9,
        "f10" => Code::F10,
        "f11" => Code::F11,
        "f12" => Code::F12,
        "f13" => Code::F13,
        "f14" => Code::F14,
        "f15" => Code::F15,
        "f16" => Code::F16,
        "f17" => Code::F17,
        "f18" => Code::F18,
        "f19" => Code::F19,
        "f20" => Code::F20,
        "f21" => Code::F21,
        "f22" => Code::F22,
        "f23" => Code::F23,
        "f24" => Code::F24,
        "space" => Code::Space,
        "enter" => Code::Enter,
        "tab" => Code::Tab,
        "backspace" => Code::Backspace,
        "delete" => Code::Delete,
        "insert" => Code::Insert,
        "home" => Code::Home,
        "end" => Code::End,
        "pageup" => Code::PageUp,
        "pagedown" => Code::PageDown,
        "arrowup" => Code::ArrowUp,
        "arrowdown" => Code::ArrowDown,
        "arrowleft" => Code::ArrowLeft,
        "arrowright" => Code::ArrowRight,
        "minus" => Code::Minus,
        "equal" => Code::Equal,
        "bracketleft" => Code::BracketLeft,
        "bracketright" => Code::BracketRight,
        "semicolon" => Code::Semicolon,
        "quote" => Code::Quote,
        "comma" => Code::Comma,
        "period" => Code::Period,
        "slash" => Code::Slash,
        "backslash" => Code::Backslash,
        "backquote" => Code::Backquote,
        _ => return None,
    })
}

/// Display label for a canonical hotkey ("ctrl+alt+f9" -> "Ctrl+Alt+F9").
fn hotkey_label(canonical: &str) -> String {
    canonical
        .split('+')
        .map(|part| match part {
            "ctrl" => "Ctrl".to_owned(),
            "alt" => "Alt".to_owned(),
            "shift" => "Shift".to_owned(),
            "meta" => "Win".to_owned(),
            "pageup" => "PageUp".to_owned(),
            "pagedown" => "PageDown".to_owned(),
            "arrowup" => "Up".to_owned(),
            "arrowdown" => "Down".to_owned(),
            "arrowleft" => "Left".to_owned(),
            "arrowright" => "Right".to_owned(),
            other => {
                let mut chars = other.chars();
                match chars.next() {
                    Some(first) => first.to_ascii_uppercase().to_string() + chars.as_str(),
                    None => String::new(),
                }
            }
        })
        .collect::<Vec<_>>()
        .join("+")
}

fn current_hotkey(state: &AppState) -> String {
    state
        .current_hotkey
        .lock()
        .map(|hotkey| hotkey.clone())
        .unwrap_or_else(|_| "ctrl+alt+f9".to_owned())
}

struct AppState {
    diary: Arc<Mutex<DiaryStore>>,
    /// "Want to play" list (`wishlist.json` next to the diary).
    wishlist: Arc<Mutex<WishlistStore>>,
    capture: Arc<Mutex<Capture>>,
    settings: Arc<Mutex<SettingsStore>>,
    /// Where new clips are written: the folder picked in Settings,
    /// or `<Videos>/Hundy` by default. Behind a lock because
    /// Settings can change it at runtime; Capture mirrors it.
    clips_dir: Arc<Mutex<PathBuf>>,
    /// Pre-move clips folder (`<app_data>/clips`). Never written to
    /// anymore and never cleaned up: diary entries pointing there
    /// stay valid for playback/trim/watermark.
    legacy_clips_dir: PathBuf,
    /// App data dir (diary/settings/ring), kept to re-resolve the
    /// default clips folder when Settings resets to default.
    data_dir: PathBuf,
    games: Arc<Mutex<Vec<InstalledGame>>>,
    /// Last popular-games list fetched from Steam (unannotated; badges
    /// are applied per serve so they never go stale). See
    /// `popular_store_games` for the TTL / stale-on-error policy.
    popular_cache: Arc<Mutex<Option<PopularCache>>>,
    /// Exact portrait-cover URLs per appid from GetItems (see
    /// `exact_covers`); session cache so Library/Discover do not
    /// refetch asset metadata for games already resolved.
    cover_cache: Arc<Mutex<HashMap<u32, Vec<String>>>>,
    /// Discover store pages (term+page -> games), 30 min TTL.
    /// Suggestion typing and Enter used to refetch the same term
    /// from Steam (plus the GetItems cover round-trip) every
    /// time; annotations are applied per serve on a clone, so
    /// badges never go stale. Unannotated games only in here.
    store_page_cache: Arc<Mutex<HashMap<String, (Instant, Vec<StoreGame>, bool)>>>,

    /// In-memory Twitch OAuth token for IGDB catalog search, keyed by a
    /// fingerprint of the user's own credentials. Never persisted: the
    /// credentials themselves stay in the webview's localStorage (see
    /// docs/CATALOG.md) and are passed per search.
    igdb_token: Arc<Mutex<Option<IgdbTokenCache>>>,
    /// True while a hotkey clip save is in flight; extra presses are
    /// ignored instead of queueing more ffmpeg work.
    saving_clip: Arc<AtomicBool>,
    /// True while the quick-log modal is up, so a background-save
    /// completion notification never stomps a live modal.
    toast_open: Arc<AtomicBool>,
    /// Canonical quick-log hotkey currently registered (or meant to
    /// be, if registration failed at startup). Settings swaps it
    /// transactionally in `set_settings`.
    current_hotkey: Arc<Mutex<String>>,
    /// Auto-update slot: the update the checker found, and its
    /// downloaded installer bytes once the user asked for them.
    /// Checking is automatic; downloading and installing only ever
    /// happen from an explicit user action (src/update.js).
    update: Arc<Mutex<UpdateSlot>>,
    /// Main-window geometry (`window-state.json` next to settings;
    /// see `place_main_window`). `placed` stays false until startup
    /// placement ran, so creation-time move/resize events cannot
    /// overwrite the saved geometry with the config default.
    window_state: Arc<Mutex<WindowStateSlot>>,
}

#[derive(Default)]
struct WindowStateSlot {
    state: Option<WindowState>,
    placed: bool,
    last_saved: Option<Instant>,
}

/// How long a fetched popular list is served without touching the
/// network again. The Discover tab already loads it once per session;
/// this also covers retries and any second caller.
const POPULAR_CACHE_TTL: Duration = Duration::from_secs(30 * 60);

struct PopularCache {
    fetched_at: Instant,
    /// Unannotated store games, exactly as parsed.
    games: Vec<StoreGame>,
}

/// Popular games for the Discover tab. `stale` is true when Steam could
/// not be reached and an expired cache entry was served instead — the
/// UI says so in the subtitle rather than passing old data off as live.
#[derive(Clone, Serialize)]
struct PopularStoreGames {
    games: Vec<StoreGame>,
    stale: bool,
}

/// Handles to the tray menu items whose label/check state mirrors app
/// state. Managed separately from AppState because the tray is built in
/// setup after AppState; every reader uses try_state, so a tray that
/// failed to build degrades to "no tray", never a panic.
struct TrayHandles {
    open_item: MenuItem<tauri::Wry>,
    capture_item: MenuItem<tauri::Wry>,
    autostart_item: CheckMenuItem<tauri::Wry>,
    quit_item: MenuItem<tauri::Wry>,
}

/// Payload for the toast window and the main window during a hotkey save.
#[derive(Clone, Serialize)]
struct ClipEvent {
    game: Option<RunningGame>,
    clip_path: Option<String>,
    /// Planned duration of the saved clip in seconds (the segment
    /// window covered); the trim editor's timeline length. `None`
    /// when no clip was saved.
    duration_secs: Option<f64>,
    error: Option<String>,
}

#[derive(Clone, Serialize)]
struct CaptureStatus {
    running: bool,
    message: String,
    /// Current replay-buffer length in minutes (Settings), so the
    /// UI can show what a save will keep without a settings fetch.
    buffer_minutes: u32,
}

/// Snapshot a capture's status payload. `running()` also reaps a
/// dead ffmpeg and updates the message, so it runs first.
fn capture_status_of(capture: &mut Capture) -> CaptureStatus {
    CaptureStatus {
        running: capture.running(),
        message: capture.message.clone(),
        buffer_minutes: capture.buffer_minutes,
    }
}

fn capture_lock_poisoned_status() -> CaptureStatus {
    CaptureStatus {
        running: false,
        message: "capture lock poisoned".into(),
        buffer_minutes: DEFAULT_BUFFER_MINUTES,
    }
}

/// Capture-relevant settings snapshot: game-audio mode + buffer
/// length, applied to Capture wherever it is started or pruned so a
/// Settings change never needs a restart to take effect.
fn capture_settings(state: &AppState) -> (GameAudioMode, u32) {
    state
        .settings
        .lock()
        .map(|store| {
            let settings = store.get();
            (settings.game_audio_mode, settings.buffer_minutes)
        })
        .unwrap_or((GameAudioMode::default(), DEFAULT_BUFFER_MINUTES))
}

#[derive(Clone, Deserialize)]
struct NewEntry {
    game_name: String,
    appid: Option<u32>,
    cover_url: Option<String>,
    /// Wide banner art from the catalog (IGDB artwork/screenshot),
    /// stored for the Diary hero background. Decorative: an
    /// off-allowlist value is dropped, never an error.
    #[serde(default)]
    banner_url: Option<String>,
    /// 0-10, one decimal place.
    rating: f32,
    review: String,
    clip_path: Option<String>,
    /// Still screenshot of the ending, independent of the clip.
    #[serde(default)]
    screenshot_path: Option<String>,
    /// ISO date (YYYY-MM-DD) the game was finished; defaults to today.
    /// Lets search-logged games record when they were actually finished,
    /// not when they were catalogued.
    #[serde(default)]
    finished_at: Option<String>,
    /// Replay of a game finished before (own dated entry).
    #[serde(default)]
    replay: bool,
    /// User-typed hours played; never estimated.
    #[serde(default)]
    hours_played: Option<f32>,
    /// Custom list labels; sanitized in the core.
    #[serde(default)]
    lists: Vec<String>,
    /// Platform marked by hand (catalog/manual); trimmed, capped.
    #[serde(default)]
    platform: Option<String>,
    /// External clip link instead of bucket upload; https only.
    #[serde(default)]
    external_media_url: Option<String>,
    /// IGDB id from the catalog; the game-page identity.
    #[serde(default)]
    igdb_id: Option<u64>,
}

/// Trim/cap a hand-marked platform label; empty becomes None.
/// Banner art must be an https URL on an art CDN the webview CSP
/// already allows; anything else is dropped (decorative field).
fn clean_banner_url(value: &Option<String>) -> Option<String> {
    let raw = value.as_deref().map(str::trim).filter(|v| !v.is_empty())?;
    if raw.len() > 1024 || raw.contains(char::is_whitespace) {
        return None;
    }
    let rest = raw.strip_prefix("https://")?;
    let host = rest.split('/').next().unwrap_or("");
    matches!(
        host,
        "images.igdb.com" | "cdn.cloudflare.steamstatic.com" | "shared.akamai.steamstatic.com"
    )
    .then(|| raw.to_owned())
}

fn clean_platform(value: &Option<String>) -> Option<String> {
    value
        .as_deref()
        .map(str::trim)
        .filter(|v| !v.is_empty())
        .map(|v| v.chars().take(60).collect())
}

/// External media must be a plain https URL (no credentials, sane
/// length). Host allowlisting for embeds lives in the frontend
/// (src/media.js); the shell only refuses obviously unsafe shapes.
fn clean_external_media(value: &Option<String>) -> Result<Option<String>, String> {
    let Some(raw) = value.as_deref().map(str::trim).filter(|v| !v.is_empty()) else {
        return Ok(None);
    };
    if raw.len() > 500 || !raw.starts_with("https://") || raw.contains(char::is_whitespace) {
        return Err("external media link must be an https URL".into());
    }
    let authority = raw[8..].split('/').next().unwrap_or("");
    if authority.is_empty() || authority.contains('@') || !authority.contains('.') {
        return Err("external media link must be an https URL".into());
    }
    Ok(Some(raw.to_owned()))
}

fn scan_games() -> Vec<InstalledGame> {
    let mut games = Vec::new();
    for root in default_steam_roots() {
        games.extend(scan_steam_libraries(&root));
    }
    games.sort_by(|a, b| a.name.to_lowercase().cmp(&b.name.to_lowercase()));
    games.dedup_by_key(|g| g.appid);
    games
}

// Heavy commands are async + spawn_blocking: a plain #[tauri::command]
// runs on the main thread, so disk scans and ffmpeg waits used to freeze
// the whole window (the Ctrl+Alt+F9 hang). Nothing blocking runs on the
// UI thread anymore.
#[tauri::command]
async fn list_installed_games(state: State<'_, AppState>) -> Result<Vec<InstalledGame>, String> {
    let cache = state.games.clone();
    let cover_cache = state.cover_cache.clone();
    tauri::async_runtime::spawn_blocking(move || {
        let mut games = scan_games();
        enrich_installed_covers(&mut games, &cover_cache);
        if let Ok(mut cache) = cache.lock() {
            *cache = games.clone();
        }
        games
    })
    .await
    .map_err(|e| e.to_string())
}

/// Steam playtime prefill (Dan, 2026-12-29): local SteamID from
/// config/loginusers.vdf + public profile games feed, no API
/// key. Private profile, offline or unknown game = None, and
/// the hours field stays manual. Never invented.
#[tauri::command]
async fn steam_playtime_hours(appid: u32) -> Result<Option<f64>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let mut steam_id: Option<String> = None;
        for root in default_steam_roots() {
            let path = root.join("config").join("loginusers.vdf");
            if let Ok(text) = std::fs::read_to_string(&path) {
                steam_id = parse_loginusers_steam_id(&text);
                if steam_id.is_some() {
                    break;
                }
            }
        }
        let Some(steam_id) = steam_id else {
            return Ok(None);
        };
        let body = fetch_store_body(&steam_games_xml_url(&steam_id), "Steam public profile")?;
        Ok(parse_steam_hours_on_record(&body, appid))
    })
    .await
    .map_err(|e| e.to_string())?
}

/// Fetch one keyless Steam storefront endpoint body with ureq. Runs on
/// a blocking thread (callers spawn_blocking) with a hard timeout —
/// offline or slow network surfaces as an honest error in the tab,
/// never a frozen window. `label` names the endpoint in error text
/// ("Steam search", "Steam popular list").
fn fetch_store_body(url: &str, label: &str) -> Result<String, String> {
    let agent = ureq::AgentBuilder::new()
        .timeout(Duration::from_secs(8))
        .user_agent("Hundy/0.1 (local game diary)")
        .build();
    agent
        .get(url)
        .call()
        .map_err(|e| match e {
            ureq::Error::Status(code, _) => {
                format!("{label} answered HTTP {code}. Try again in a moment.")
            }
            ureq::Error::Transport(t) => format!(
                "Could not reach {label} ({}). Check your connection and try again.",
                t.message().unwrap_or("network error")
            ),
        })?
        .into_string()
        .map_err(|e| format!("Could not read {label} response: {e}"))
}

/// Resolve exact portrait-cover URLs for `appids` via the keyless
/// GetItems endpoint (see `store_items_url` in the core): newer
/// games keep art under per-asset hash folders, so this metadata is
/// the only public route to their real library capsule. Best-effort
/// by design — any failure returns whatever the session cache holds
/// and callers keep their existing fallback chain, so covers never
/// block or break a tab. Only appids missing from the cache are
/// fetched, in one batched request.
fn exact_covers(
    appids: &[u32],
    cover_cache: &Mutex<HashMap<u32, Vec<String>>>,
) -> HashMap<u32, Vec<String>> {
    let mut resolved: HashMap<u32, Vec<String>> = HashMap::new();
    let mut missing: Vec<u32> = Vec::new();
    if let Ok(cache) = cover_cache.lock() {
        for appid in appids {
            match cache.get(appid) {
                Some(urls) => {
                    resolved.insert(*appid, urls.clone());
                }
                None => {
                    if !missing.contains(appid) {
                        missing.push(*appid);
                    }
                }
            }
        }
    }
    if !missing.is_empty() {
        if let Ok(body) = fetch_store_body(&store_items_url(&missing), "Steam cover art") {
            let fetched = parse_store_item_covers(&body);
            if let Ok(mut cache) = cover_cache.lock() {
                for (appid, urls) in &fetched {
                    cache.insert(*appid, urls.clone());
                }
            }
            resolved.extend(fetched);
        }
    }
    resolved
}

/// Prepend exact GetItems cover URLs to store games' chains (and
/// make the portrait capsule the persisted primary). Games Steam
/// returned no assets for keep their chain untouched.
fn enrich_store_covers(games: &mut [StoreGame], cover_cache: &Mutex<HashMap<u32, Vec<String>>>) {
    let appids: Vec<u32> = games.iter().map(|g| g.appid).collect();
    let exact = exact_covers(&appids, cover_cache);
    for game in games {
        if let Some(urls) = exact.get(&game.appid) {
            let (primary, chain) = prepend_cover_candidates(&game.cover_urls, urls);
            game.cover_url = primary;
            game.cover_urls = chain;
        }
    }
}

/// Same enrichment for installed games. The local Steam cache entry
/// the scan prepended (if any) stays ahead of the remote exact URLs:
/// it is the same art, already on disk, and works offline.
fn enrich_installed_covers(
    games: &mut [InstalledGame],
    cover_cache: &Mutex<HashMap<u32, Vec<String>>>,
) {
    let appids: Vec<u32> = games.iter().map(|g| g.appid).collect();
    let exact = exact_covers(&appids, cover_cache);
    for game in games {
        if let Some(urls) = exact.get(&game.appid) {
            let (primary, mut chain) = prepend_cover_candidates(&game.cover_urls, urls);
            // Restore a local-cache path to the front if the scan
            // found one (it is not an http URL).
            if let Some(pos) = chain
                .iter()
                .position(|url| !url.starts_with("http://") && !url.starts_with("https://"))
            {
                let local = chain.remove(pos);
                chain.insert(0, local);
            }
            game.cover_url = primary;
            game.cover_urls = chain;
        }
    }
}

/// Badge store games with local state (installed / already logged).
/// Applied per serve, never baked into the popular cache, so logging a
/// game updates its badge without a refetch.
fn annotate_store_games(
    results: &mut [StoreGame],
    games_cache: &Mutex<Vec<InstalledGame>>,
    diary: &Mutex<DiaryStore>,
    wishlist: &Mutex<WishlistStore>,
) {
    let installed: HashSet<u32> = games_cache
        .lock()
        .map(|games| games.iter().map(|g| g.appid).collect())
        .unwrap_or_default();
    let logged: HashSet<u32> = diary
        .lock()
        .map(|d| d.entries().iter().filter_map(|e| e.appid).collect())
        .unwrap_or_default();
    let wanted: HashSet<u32> = wishlist
        .lock()
        .map(|w| w.entries().iter().filter_map(|e| e.appid).collect())
        .unwrap_or_default();
    for game in results {
        game.installed = installed.contains(&game.appid);
        game.in_diary = logged.contains(&game.appid);
        game.in_wishlist = wanted.contains(&game.appid);
    }
}

/// Search the Steam storefront catalog (Discover tab): any game can be
/// logged, installed or not. Keyless public endpoint, fetched with ureq
/// on a blocking thread with a hard timeout — offline or slow network
/// surfaces as an honest error in the tab, never a frozen window.
/// Results are annotated with local state (installed / already logged).
#[tauri::command]
async fn search_store_games(
    state: State<'_, AppState>,
    term: String,
) -> Result<Vec<StoreGame>, String> {
    let term = term.trim().to_owned();
    if term.chars().count() < 2 {
        return Ok(Vec::new());
    }
    let games_cache = state.games.clone();
    let diary = state.diary.clone();
    let wishlist = state.wishlist.clone();
    let cover_cache = state.cover_cache.clone();
    tauri::async_runtime::spawn_blocking(move || -> Result<Vec<StoreGame>, String> {
        let body = fetch_store_body(&store_search_url(&term), "Steam search")?;
        let mut results = parse_store_search(&body, STORE_SEARCH_LIMIT);
        enrich_store_covers(&mut results, &cover_cache);
        annotate_store_games(&mut results, &games_cache, &diary, &wishlist);
        Ok(results)
    })
    .await
    .map_err(|e| e.to_string())?
}

#[derive(serde::Serialize)]
struct StorePage {
    games: Vec<StoreGame>,
    has_more: bool,
}

/// One page of Discover: top sellers when `term` is empty, else search.
#[tauri::command]
async fn store_page(
    state: State<'_, AppState>,
    term: String,
    page: u32,
) -> Result<StorePage, String> {
    let games_cache = state.games.clone();
    let diary = state.diary.clone();
    let wishlist = state.wishlist.clone();
    let cover_cache = state.cover_cache.clone();
    let page_cache = state.store_page_cache.clone();
    tauri::async_runtime::spawn_blocking(move || -> Result<StorePage, String> {
        let key = format!("{}|{page}", term.trim().to_lowercase());
        let cached = page_cache.lock().ok().and_then(|cache| {
            cache.get(&key).and_then(|(at, games, has_more)| {
                (at.elapsed() < POPULAR_CACHE_TTL).then(|| (games.clone(), *has_more))
            })
        });
        let (mut games, has_more) = match cached {
            Some(hit) => hit,
            None => {
                let url = hundy_core::store_page_url(&term, page);
                let body = fetch_store_body(&url, "Steam catalog")?;
                let (mut games, raw) = hundy_core::parse_store_page(&body)?;
                enrich_store_covers(&mut games, &cover_cache);
                let has_more = raw >= hundy_core::STORE_PAGE_SIZE;
                if let Ok(mut cache) = page_cache.lock() {
                    // Bounded: typing many terms must not grow forever.
                    if cache.len() >= 64 {
                        cache.retain(|_, (at, _, _)| at.elapsed() < POPULAR_CACHE_TTL);
                    }
                    if cache.len() < 64 {
                        cache.insert(key, (Instant::now(), games.clone(), has_more));
                    }
                }
                (games, has_more)
            }
        };
        annotate_store_games(&mut games, &games_cache, &diary, &wishlist);
        Ok(StorePage { games, has_more })
    })
    .await
    .map_err(|e| e.to_string())?
}

/// IGDB catalog search, routed through Rust on purpose: IGDB (and the
/// Twitch token endpoint) send no CORS headers, so a webview `fetch`
/// from the Tauri origin always fails with an opaque network error —
/// that was the "Could not reach IGDB" bug. Native HTTP has no CORS.
/// Credentials are the user's own (docs/CATALOG.md): they live in the
/// webview's localStorage, arrive per call, and are never logged or
/// persisted here; only the minted token is cached, in memory, keyed
/// by a fingerprint of the credential pair so rotating the secret
/// invalidates it.
struct IgdbTokenCache {
    fingerprint: u64,
    token: String,
    expires_at: Instant,
}

#[derive(Clone, Serialize)]
struct IgdbError {
    /// 'auth' | 'network' | 'rate_limit' | 'http' | 'no_creds'
    code: String,
    message: String,
    status: Option<u16>,
}

impl IgdbError {
    fn new(code: &str, message: String, status: Option<u16>) -> Self {
        Self {
            code: code.into(),
            message,
            status,
        }
    }
}

fn igdb_agent() -> ureq::Agent {
    ureq::AgentBuilder::new()
        .timeout(Duration::from_secs(10))
        .user_agent("Hundy/0.1 (local game diary)")
        .build()
}

/// Classify a ureq failure for `service` ("Twitch"/"IGDB") without
/// leaking credentials or echoing unbounded server bodies.
fn igdb_http_error(service: &str, err: ureq::Error) -> IgdbError {
    match err {
        ureq::Error::Status(code, response) => {
            let detail = response.into_string().unwrap_or_default();
            // IGDB/Twitch error JSON carries a short "message"; surface
            // only that, capped, never the raw body.
            let server_msg = serde_json::from_str::<serde_json::Value>(&detail)
                .ok()
                .and_then(|v| v.get("message").and_then(|m| m.as_str()).map(str::to_owned))
                .map(|m| m.chars().take(160).collect::<String>());
            let suffix = server_msg.map(|m| format!(" ({m})")).unwrap_or_default();
            match code {
                400 | 401 | 403 => IgdbError::new(
                    "auth",
                    format!("{service} rejected those keys (HTTP {code}){suffix}. Double-check the Client ID and Client Secret in Settings."),
                    Some(code),
                ),
                429 => IgdbError::new(
                    "rate_limit",
                    format!("{service} rate limit hit (HTTP 429). Wait a few seconds and try again."),
                    Some(code),
                ),
                _ => IgdbError::new(
                    "http",
                    format!("{service} request failed (HTTP {code}){suffix}. Try again in a moment."),
                    Some(code),
                ),
            }
        }
        ureq::Error::Transport(t) => IgdbError::new(
            "network",
            format!(
                "Could not reach {service} ({}). Check your connection and try again.",
                t.message().unwrap_or("network error")
            ),
            None,
        ),
    }
}

fn igdb_fingerprint(client_id: &str, client_secret: &str) -> u64 {
    use std::collections::hash_map::DefaultHasher;
    use std::hash::{Hash, Hasher};
    let mut hasher = DefaultHasher::new();
    client_id.hash(&mut hasher);
    client_secret.hash(&mut hasher);
    hasher.finish()
}

fn igdb_mint_token(client_id: &str, client_secret: &str) -> Result<(String, Duration), IgdbError> {
    let response = igdb_agent()
        .post("https://id.twitch.tv/oauth2/token")
        .send_form(&[
            ("client_id", client_id),
            ("client_secret", client_secret),
            ("grant_type", "client_credentials"),
        ])
        .map_err(|e| igdb_http_error("Twitch", e))?;
    let body = response.into_string().map_err(|e| {
        IgdbError::new(
            "network",
            format!("Could not read Twitch response: {e}"),
            None,
        )
    })?;
    let data: serde_json::Value = serde_json::from_str(&body).map_err(|_| {
        IgdbError::new(
            "http",
            "Twitch returned an unreadable token response.".into(),
            None,
        )
    })?;
    let token = data
        .get("access_token")
        .and_then(|v| v.as_str())
        .filter(|v| !v.is_empty())
        .ok_or_else(|| IgdbError::new("auth", "Twitch returned no access token.".into(), None))?
        .to_owned();
    let ttl = data
        .get("expires_in")
        .and_then(|v| v.as_u64())
        .unwrap_or(3600)
        .saturating_sub(60)
        .max(60);
    Ok((token, Duration::from_secs(ttl)))
}

fn igdb_token(
    cache: &Mutex<Option<IgdbTokenCache>>,
    client_id: &str,
    client_secret: &str,
    force_refresh: bool,
) -> Result<String, IgdbError> {
    let fingerprint = igdb_fingerprint(client_id, client_secret);
    if !force_refresh {
        if let Ok(guard) = cache.lock() {
            if let Some(cached) = guard.as_ref() {
                if cached.fingerprint == fingerprint && cached.expires_at > Instant::now() {
                    return Ok(cached.token.clone());
                }
            }
        }
    }
    let (token, ttl) = igdb_mint_token(client_id, client_secret)?;
    if let Ok(mut guard) = cache.lock() {
        *guard = Some(IgdbTokenCache {
            fingerprint,
            token: token.clone(),
            expires_at: Instant::now() + ttl,
        });
    }
    Ok(token)
}

fn igdb_query_games(
    client_id: &str,
    token: &str,
    query: &str,
) -> Result<serde_json::Value, IgdbError> {
    // Apicalypse string literal: strip control chars, escape backslashes
    // first, then quotes. Fields are fixed here, never caller-supplied.
    let escaped: String = query
        .chars()
        .filter(|c| !c.is_control())
        .collect::<String>()
        .replace('\\', "\\\\")
        .replace('"', "\\\"");
    let body = format!(
        "search \"{escaped}\"; fields name,category,cover.image_id,artworks.image_id,screenshots.image_id,first_release_date,platforms.name,genres.name,external_games.category,external_games.uid; limit 50;"
    );
    let response = igdb_agent()
        .post("https://api.igdb.com/v4/games")
        .set("Client-ID", client_id)
        .set("Authorization", &format!("Bearer {token}"))
        .set("Content-Type", "text/plain")
        .set("Accept", "application/json")
        .send_string(&body)
        .map_err(|e| igdb_http_error("IGDB", e))?;
    let text = response.into_string().map_err(|e| {
        IgdbError::new(
            "network",
            format!("Could not read IGDB response: {e}"),
            None,
        )
    })?;
    let data: serde_json::Value = serde_json::from_str(&text).map_err(|_| {
        IgdbError::new("http", "IGDB returned an unreadable response.".into(), None)
    })?;
    if !data.is_array() {
        return Err(IgdbError::new(
            "http",
            "IGDB returned an unexpected response shape.".into(),
            None,
        ));
    }
    Ok(data)
}

/// Contract: `invoke('igdb_search', { clientId, clientSecret, query })`
/// resolves to the raw IGDB games array; rejects with
/// `{ code, message, status }` so the UI can tell bad keys apart from
/// a dead connection. A 401 from IGDB retries once with a fresh token.
#[tauri::command]
async fn igdb_search(
    state: State<'_, AppState>,
    client_id: String,
    client_secret: String,
    query: String,
) -> Result<serde_json::Value, IgdbError> {
    let client_id = client_id.trim().to_owned();
    let client_secret = client_secret.trim().to_owned();
    let query = query.trim().chars().take(100).collect::<String>();
    if client_id.is_empty() || client_secret.is_empty() {
        return Err(IgdbError::new(
            "no_creds",
            "No IGDB keys configured.".into(),
            None,
        ));
    }
    if query.chars().count() < 2 {
        return Ok(serde_json::Value::Array(Vec::new()));
    }
    let cache = state.igdb_token.clone();
    tauri::async_runtime::spawn_blocking(move || -> Result<serde_json::Value, IgdbError> {
        let token = igdb_token(&cache, &client_id, &client_secret, false)?;
        match igdb_query_games(&client_id, &token, &query) {
            Err(err) if err.status == Some(401) => {
                let fresh = igdb_token(&cache, &client_id, &client_secret, true)?;
                igdb_query_games(&client_id, &fresh, &query)
            }
            other => other,
        }
    })
    .await
    .map_err(|e| {
        IgdbError::new(
            "network",
            format!("Catalog search was interrupted: {e}"),
            None,
        )
    })?
}

/// Small copy for sharing: FIRST 30 s (Dan's call, 2026-12-26 — the
/// community gets the opening of the ending, the full clip stays
/// local), 720p30, game audio only (first track), so voices and
/// microphone are not published. Bitrate is capped so the file lands
/// around 4 MB at most (1000k video + 64k audio x 30 s), comfortably
/// under the 6 MiB `clips` bucket limit in supabase/002_clips.sql;
/// if a pathological source still overshoots 5 MiB, one retry at
/// 600k. Encoder: whatever this ffmpeg actually has, best first
/// (NVENC/AMF/Quick Sync/libx264/OpenH264) — the bundled LGPL build
/// has no libx264, and share must not depend on a GPL encoder.
/// A listed-but-broken encoder (no GPU behind NVENC) falls through
/// to the next one instead of failing the share.
#[tauri::command]
async fn prepare_share_clip(
    app: tauri::AppHandle,
    state: State<'_, AppState>,
    path: String,
) -> Result<String, String> {
    // ffmpeg reads whatever it is handed (files, URLs, protocols), and the
    // result gets uploaded: only clips that belong to the diary may pass.
    let is_diary_clip = state
        .diary
        .lock()
        .map_err(|_| "diary unavailable".to_owned())?
        .entries()
        .iter()
        .any(|e| e.clip_path.as_deref() == Some(path.as_str()));
    if !is_diary_clip {
        return Err("That clip is not in your diary.".into());
    }
    let dir = app.path().app_data_dir().map_err(|e| e.to_string())?;
    tauri::async_runtime::spawn_blocking(move || -> Result<String, String> {
        let out = dir.join("share.mp4");
        let mut last_tail = String::new();
        for encoder in capture::available_encoders() {
            for (maxrate, bufsize) in [("1000k", "2000k"), ("600k", "1200k")] {
                let mut cmd = capture::ffmpeg_command();
                cmd.args(["-y", "-i", &path, "-t", "30"])
                    .args(["-map", "0:v:0", "-map", "0:a:0?"])
                    .args([
                        "-vf",
                        "scale=-2:'min(720,ih)',fps=30",
                        "-c:v",
                        encoder.ffmpeg_name(),
                    ]);
                match encoder {
                    hundy_core::VideoEncoder::Nvenc => {
                        cmd.args(["-preset", "p5", "-rc", "vbr", "-cq", "28", "-b:v", "0"]);
                    }
                    hundy_core::VideoEncoder::Amf => {
                        cmd.args(["-quality", "balanced", "-rc", "vbr_peak", "-b:v", maxrate]);
                    }
                    hundy_core::VideoEncoder::Qsv => {
                        cmd.args(["-preset", "medium", "-global_quality", "28", "-b:v", "0"]);
                    }
                    hundy_core::VideoEncoder::X264 => {
                        cmd.args(["-preset", "veryfast", "-crf", "26"]);
                    }
                    hundy_core::VideoEncoder::OpenH264 => {
                        // No CRF: capped VBR, target = the cap.
                        cmd.args(["-b:v", maxrate]);
                    }
                }
                let output = cmd
                    .args([
                        "-maxrate", maxrate, "-bufsize", bufsize, "-pix_fmt", "yuv420p",
                    ])
                    .args([
                        "-c:a",
                        "aac",
                        "-b:a",
                        "64k",
                        "-map_metadata",
                        "-1",
                        "-movflags",
                        "+faststart",
                    ])
                    .arg(&out)
                    .output()
                    .map_err(|e| format!("could not start ffmpeg: {e}"))?;
                if !output.status.success() {
                    last_tail = String::from_utf8_lossy(&output.stderr)
                        .lines()
                        .rev()
                        .take(3)
                        .collect::<Vec<_>>()
                        .join(" | ");
                    break; // this encoder is broken here; try the next
                }
                let size = std::fs::metadata(&out).map(|m| m.len()).unwrap_or(0);
                if size > 0 && size <= 5 * 1024 * 1024 {
                    return Ok(out.to_string_lossy().into_owned());
                }
                if size == 0 {
                    last_tail = "ffmpeg produced an empty share clip".into();
                    break;
                }
                // Overshot: loop retries once at the lower bitrate.
            }
        }
        Err(format!(
            "ffmpeg could not compress the clip for sharing: {last_tail}"
        ))
    })
    .await
    .map_err(|e| e.to_string())?
}

/// Which face the Discord sign-in return page wears. Decided by the
/// loopback callback alone: a `code` means success, `error=
/// access_denied` means the person cancelled at Discord, any other
/// `error`/`error_code` means the handshake failed.
#[derive(Clone, Copy, PartialEq)]
enum LoginReturn {
    Success,
    Cancelled,
    Failed,
}

/// Standard base64, for embedding the bundled fonts in the return
/// page. Hand-rolled so this one page does not pull a crate in.
fn base64_encode(bytes: &[u8]) -> String {
    const ALPHABET: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    let mut out = String::with_capacity(bytes.len().div_ceil(3) * 4);
    for chunk in bytes.chunks(3) {
        let b = [
            chunk[0],
            *chunk.get(1).unwrap_or(&0),
            *chunk.get(2).unwrap_or(&0),
        ];
        let n = u32::from(b[0]) << 16 | u32::from(b[1]) << 8 | u32::from(b[2]);
        out.push(ALPHABET[(n >> 18) as usize & 63] as char);
        out.push(ALPHABET[(n >> 12) as usize & 63] as char);
        out.push(if chunk.len() > 1 {
            ALPHABET[(n >> 6) as usize & 63] as char
        } else {
            '='
        });
        out.push(if chunk.len() > 2 {
            ALPHABET[n as usize & 63] as char
        } else {
            '='
        });
    }
    out
}

/// The standalone page the browser lands on after Discord OAuth,
/// identical to the approved design-system prototype (brand, ghost
/// SP, Anton state, one instruction, honest close note). It is a
/// single self-contained document: the app's bundled Anton/Inter
/// latin woff2 ride along as data URIs, because the listener closes
/// the moment the callback is answered -- separate font requests
/// would race the return to the app -- and the page must never
/// depend on the network. The page wears the accent chosen in
/// Settings (Dan, 2026-12-28): the loopback reads it from the
/// settings store in-process and hands the page only the enum,
/// validated against the seven official colours by construction
/// -- no user string ever reaches the document.
///
/// Nothing from the callback is interpolated into the page: no code,
/// no token, no `error_description`. The connected-account row from
/// the prototype is omitted on purpose -- at callback time this
/// process holds only the one-time code, and identity exists only
/// after `account.js` exchanges it (PKCE verifier never leaves the
/// app). Inventing a handle here would be a lie; Settings ->
/// Account shows the real connected row once the exchange lands.
fn login_return_page(state: LoginReturn, accent: AccentColor, lang: AppLanguage) -> String {
    if lang.is_pt() {
        let (title, main) = match state {
            LoginReturn::Success => (
                "Você entrou &middot; Hundy",
                r##"<div class="lp-main"><span class="lp-kicker">Conectado &middot; Discord</span><h1 class="lp-title"><span class="o">Você</span> <span class="a">entrou.</span></h1><p class="lp-body"><strong>Volte ao Hundy</strong> &mdash; seus finais já estão sincronizando com esta conta. Nada mais pra fazer aqui.</p><div class="lp-actions"><button class="scr-cta" type="button" data-close>Fechar esta aba</button><span class="mono faint">O Hundy já te reconheceu</span></div><div class="lp-count" aria-hidden="true"><div class="bar"><i id="lpCountBar"></i></div><div class="cap"><span id="lpCountCap">Tentando fechar esta aba</span><span id="lpCountNum">5</span></div></div><p class="lp-note" id="lpNote" role="status" data-stuck="Seu navegador manteve esta aba aberta &mdash; feche na mão, ou aperte Ctrl+W. O Hundy já te reconheceu.">Se o navegador mantiver esta aba aberta, feche na mão &mdash; navegadores só fecham sozinhos abas abertas pelo login.</p></div>"##,
            ),
            LoginReturn::Cancelled => (
                "Login cancelado &middot; Hundy",
                r##"<div class="lp-main"><span class="lp-kicker">Login cancelado</span><h1 class="lp-title"><span class="o">Sem</span> ressentimentos.</h1><p class="lp-body">Você fechou a janela do Discord antes de terminar. <strong>Nada mudou neste PC</strong> &mdash; diário, clipes e configurações estão onde você deixou.</p><div class="lp-actions"><button class="scr-cta" type="button" data-close>Fechar esta aba</button><span class="mono faint">Tente de novo pelo Hundy, quando quiser</span></div><p class="lp-note" id="lpNote" role="status" data-stuck="Seu navegador manteve esta aba aberta &mdash; feche na mão, ou aperte Ctrl+W. Entrar serve só pra sincronizar, publicar e seu círculo. O Hundy funciona inteiro sem conta.">Entrar serve só pra sincronizar, publicar e seu círculo. O Hundy funciona inteiro sem conta.</p></div>"##,
            ),
            LoginReturn::Failed => (
                "Login falhou &middot; Hundy",
                r##"<div class="lp-main"><span class="lp-kicker bad">Login falhou</span><h1 class="lp-title"><span class="o">Não</span> rolou.</h1><p class="lp-body">O Discord respondeu, mas o Hundy não conseguiu terminar a conexão &mdash; geralmente link expirado ou relógio fora de hora. <strong>Seus finais neste PC estão seguros.</strong></p><div class="lp-actions"><button class="scr-cta" type="button" data-close>Fechar esta aba</button><span class="mono faint">Depois entre de novo nas Configurações</span></div><p class="lp-note" id="lpNote" role="status" data-stuck="Seu navegador manteve esta aba aberta &mdash; feche na mão, ou aperte Ctrl+W. Se continuar falhando, confira data e hora deste PC e tente de novo. Ainda travado? O código do erro está no Hundy, em Configurações &rarr; Conta.">Se continuar falhando, confira data e hora deste PC e tente de novo. Ainda travado? O código do erro está no Hundy, em Configurações &rarr; Conta.</p></div>"##,
            ),
        };
        return login_return_document(title, main, accent, "pt-BR");
    }
    let (title, main) = match state {
        LoginReturn::Success => (
            "You&rsquo;re in &middot; Hundy",
            r##"<div class="lp-main">
            <span class="lp-kicker">Signed in &middot; Discord</span>
            <h1 class="lp-title"><span class="o">You're</span> <span class="a">in.</span></h1>
            <p class="lp-body"><strong>Return to Hundy</strong> &mdash; your endings are syncing to this account now. Nothing else to do here.</p>
            <div class="lp-actions"><button class="scr-cta" type="button" data-close>Close this tab</button><span class="mono faint">Hundy already has you</span></div>
            <div class="lp-count" aria-hidden="true">
              <div class="bar"><i id="lpCountBar"></i></div>
              <div class="cap"><span id="lpCountCap">Trying to close this tab</span><span id="lpCountNum">5</span></div>
            </div>
            <p class="lp-note" id="lpNote" role="status" data-stuck="Your browser kept this tab open &mdash; close it by hand, or press Ctrl+W. Hundy already has you.">If your browser keeps this tab open, close it by hand &mdash; browsers only auto-close tabs the sign-in flow opened.</p>
          </div>"##,
        ),
        LoginReturn::Cancelled => (
            "Sign-in cancelled &middot; Hundy",
            r##"<div class="lp-main">
            <span class="lp-kicker">Sign-in cancelled</span>
            <h1 class="lp-title"><span class="o">No hard</span> feelings.</h1>
            <p class="lp-body">You closed the Discord window before finishing. <strong>Nothing changed on this PC</strong> &mdash; your diary, clips and settings are exactly where you left them.</p>
            <div class="lp-actions"><button class="scr-cta" type="button" data-close>Close this tab</button><span class="mono faint">Try again from Hundy, any time</span></div>
            <p class="lp-note" id="lpNote" role="status" data-stuck="Your browser kept this tab open &mdash; close it by hand, or press Ctrl+W. Signing in is only for sync, publishing and your circle. Hundy works fully without an account.">Signing in is only for sync, publishing and your circle. Hundy works fully without an account.</p>
          </div>"##,
        ),
        LoginReturn::Failed => (
            "Sign-in failed &middot; Hundy",
            r##"<div class="lp-main">
            <span class="lp-kicker bad">Sign-in failed</span>
            <h1 class="lp-title"><span class="o">That didn't</span> land.</h1>
            <p class="lp-body">Discord answered, but Hundy couldn't finish the handshake &mdash; usually an expired link or a clock out of sync. <strong>Your endings on this PC are safe.</strong></p>
            <div class="lp-actions"><button class="scr-cta" type="button" data-close>Close this tab</button><span class="mono faint">Then sign in again from Settings</span></div>
            <p class="lp-note" id="lpNote" role="status" data-stuck="Your browser kept this tab open &mdash; close it by hand, or press Ctrl+W. If it keeps failing, check this PC's date and time, then retry. Still stuck? The error code is in Hundy, under Settings &rarr; Account.">If it keeps failing, check this PC's date and time, then retry. Still stuck? The error code is in Hundy, under Settings &rarr; Account.</p>
          </div>"##,
        ),
    };
    login_return_document(title, main, accent, "en")
}

fn login_return_document(title: &str, main: &str, accent: AccentColor, lang: &str) -> String {
    let head = LOGIN_RETURN_HEAD
        .replace("__LANG__", lang)
        .replace("__TITLE__", title)
        .replace("__ACCENT_BRIGHT__", &accent.bright_hex())
        .replace("__ACCENT_NOHASH__", &accent.hex()[1..])
        .replace("__ACCENT__", accent.hex())
        .replace(
            "__ANTON_FONT__",
            &base64_encode(include_bytes!("../../src/fonts/anton-latin.woff2")),
        )
        .replace(
            "__INTER_FONT__",
            &base64_encode(include_bytes!("../../src/fonts/inter-latin.woff2")),
        );
    let mut page = String::with_capacity(head.len() + main.len() + LOGIN_RETURN_TAIL.len());
    page.push_str(&head);
    page.push_str(main);
    page.push_str(LOGIN_RETURN_TAIL);
    page
}

/// Head + brand of the return page, up to the state block. Token
/// values are the prototype's own (its space scale included); the
/// accent tokens are filled from the Settings accent.
const LOGIN_RETURN_HEAD: &str = r##"<!doctype html>
<html lang="__LANG__">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="color-scheme" content="dark">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 96 96'%3E%3Crect width='96' height='96' rx='21.6' fill='%23__ACCENT_NOHASH__'/%3E%3Cpath fill='%23000F08' fill-rule='evenodd' transform='translate(13.4 13.4) scale(0.72)' d='M11%2010H85Q88%2010%2087.6%2013L84%2026H69L78%2038Q74%2056%2056%2066V78H65L69%2086H27L31%2078H40V66Q22%2056%2018%2038L27%2026H12L8.4%2013Q8%2010%2011%2010ZM48%2024L62%2038L48%2052L34%2038Z'/%3E%3C/svg%3E">
<title>__TITLE__</title>
<style>
@font-face{font-family:"Anton";src:url(data:font/woff2;base64,__ANTON_FONT__) format("woff2");font-weight:400;font-display:swap}
@font-face{font-family:"Inter";src:url(data:font/woff2;base64,__INTER_FONT__) format("woff2");font-weight:100 900;font-display:swap}
:root{
  --night:#050807; --surface-1:#0C100E; --surface-2:#141A16; --surface-3:#1B221D;
  --bone:#F4F2EC; --muted:#A8B0A9; --faint:#7E877F;
  --accent:__ACCENT__; --accent-bright:__ACCENT_BRIGHT__; --accent-ink:#0A0510;
  --destructive:#FF9F43; --radius-control:2px;
  --space-half:4px; --space-1:8px; --space-2:16px; --space-3:24px; --space-4:32px;
  --space-5:40px; --space-6:48px; --space-8:64px;
  --text-meta:12px; --leading-meta:16px;
  --text-sm:14px; --leading-sm:24px;
  --text-body:16px; --leading-body:24px;
  --text-lead:20px; --leading-lead:32px;
  --text-title-sm:24px;
  --text-poster-sm:64px; --text-poster-xl:128px; --text-ghost:320px;
  --mono:ui-monospace,"Cascadia Mono",Consolas,monospace;
  --display:"Anton",Impact,sans-serif; --ui:"Inter",system-ui,sans-serif;
}
*{box-sizing:border-box}
@media (prefers-reduced-motion:reduce){*{transition:none!important;animation:none!important}}
body{margin:0;background:var(--night);color:var(--bone);font-family:var(--ui);font-size:var(--text-body);line-height:var(--leading-body)}
::selection{background:var(--accent);color:var(--accent-ink)}
:focus-visible{outline:2px solid var(--bone);outline-offset:2px}
button{font:inherit;cursor:pointer;min-height:40px}
.mono{font-family:var(--mono);font-size:var(--text-meta);line-height:var(--leading-meta);letter-spacing:.1em;text-transform:uppercase}
.faint{color:var(--faint)}
.login-page{position:relative;padding:clamp(var(--space-3),5vw,var(--space-8));overflow:hidden;min-height:100svh;display:flex;flex-direction:column}
.login-page .lp-ghost{position:absolute;right:-60px;top:-60px;width:clamp(220px,26vw,var(--text-ghost));height:auto;color:rgba(244,242,236,.07);pointer-events:none;user-select:none}
.lp-top{position:relative;display:flex;flex-wrap:wrap;justify-content:space-between;gap:var(--space-2) var(--space-4);align-items:center;margin-bottom:var(--space-6)}
.lp-brand{display:flex;gap:var(--space-2);align-items:center}
.lp-brand .mark{width:32px;height:32px;color:#F4F1EA;flex:none;display:block}
.lp-brand b{font-family:var(--display);font-weight:400;text-transform:uppercase;font-size:var(--text-title-sm);line-height:1;display:block}
.lp-brand span{font-family:var(--mono);font-size:10px;letter-spacing:.14em;text-transform:uppercase;color:var(--faint)}
.lp-top .mono{color:var(--faint)}
.lp-main{position:relative;max-width:720px;margin-bottom:var(--space-6)}
.lp-kicker{font-family:var(--mono);font-size:var(--text-meta);letter-spacing:.12em;text-transform:uppercase;color:var(--accent-bright)}
.lp-kicker.bad{color:var(--destructive)}
.lp-title{font-family:var(--display);font-weight:400;text-transform:uppercase;font-size:clamp(var(--text-poster-sm),11vw,var(--text-poster-xl));line-height:.9;margin:var(--space-2) 0}
.lp-title .o{color:transparent;-webkit-text-stroke:2px var(--bone)}
.lp-title .a{color:var(--accent)}
.lp-body{color:var(--muted);font-size:var(--text-lead);line-height:var(--leading-lead);margin:0 0 var(--space-4);max-width:560px}
.lp-body strong{color:var(--bone)}
.lp-actions{display:flex;flex-wrap:wrap;gap:var(--space-2);align-items:center}
.scr-cta{background:var(--accent);color:var(--accent-ink);border:0;font-weight:700;padding:var(--space-2) var(--space-3);min-height:48px;flex:none;clip-path:polygon(0 0,calc(100% - 12px) 0,100% 12px,100% 100%,0 100%)}
.scr-cta:hover{background:var(--accent-bright)}
.lp-count{margin-top:var(--space-4);max-width:560px}
.lp-count .bar{height:8px;background:var(--surface-2);position:relative;overflow:hidden}
.lp-count .bar i{position:absolute;inset:0 auto 0 0;width:100%;background:var(--accent)}
.lp-count .cap{display:flex;justify-content:space-between;gap:var(--space-2);margin-top:var(--space-1);font-family:var(--mono);font-size:var(--text-meta);letter-spacing:.06em;text-transform:uppercase;color:var(--faint)}
.lp-note{color:var(--faint);font-size:var(--text-sm);line-height:var(--leading-sm);margin:var(--space-3) 0 0;max-width:560px}
.lp-foot{position:relative;margin-top:auto;border-top:1px solid rgba(255,255,255,.14);padding-top:var(--space-2);display:flex;flex-wrap:wrap;gap:var(--space-1) var(--space-4);justify-content:space-between}
.lp-foot .mono{color:var(--faint)}
</style>
</head>
<body>
<div class="login-page">
  <svg class="lp-ghost" viewBox="0 0 96 96" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="M11 10H85Q88 10 87.6 13L84 26H69L78 38Q74 56 56 66V78H65L69 86H27L31 78H40V66Q22 56 18 38L27 26H12L8.4 13Q8 10 11 10ZM48 24L62 38L48 52L34 38Z"/></svg>
  <div class="lp-top">
    <span class="lp-brand"><svg class="mark" viewBox="0 0 96 96" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="M11 10H85Q88 10 87.6 13L84 26H69L78 38Q74 56 56 66V78H65L69 86H27L31 78H40V66Q22 56 18 38L27 26H12L8.4 13Q8 10 11 10ZM48 24L62 38L48 52L34 38Z"/></svg><span><b>Hundy</b><span>Every ending, kept.</span></span></span>
    <span class="mono">Discord sign-in</span>
  </div>
  "##;

/// Foot + behaviour of the return page. The script first strips the
/// callback query (the one-time code, or the error) out of the
/// address bar and history entry, then runs the success countdown:
/// five seconds, then it makes a real close attempt. Honest limit
/// (Dan hit it, 2026-12-28): the tab was opened by the shell in the
/// default browser and then navigated Discord -> loopback, so it
/// is not script-opened and Chrome/Brave refuse window.close();
/// the self-open trick below is the one extra attempt some
/// browsers still honour. If the tab is still here after the
/// attempt, the countdown caption stops promising and the note
/// says the browser kept it, with Ctrl+W as the way out. Reduced
/// motion stops the countdown entirely, as in the prototype; the
/// close button stays. Cancelled and error pages never auto-close.
const LOGIN_RETURN_TAIL: &str = r##"
  <div class="lp-foot"><span class="mono">Hundy &middot; local sign-in page</span><span class="mono">No password ever touches this page</span></div>
</div>
<script>
(function(){
  try{ history.replaceState(null,"",location.pathname); }catch(e){}
  var note=document.getElementById("lpNote");
  function attemptClose(){
    try{ window.open("","_self"); }catch(e){}
    window.close();
    setTimeout(function(){
      var cap=document.getElementById("lpCountCap");
      if(cap) cap.textContent="Close this tab when you're ready";
      var num2=document.getElementById("lpCountNum");
      if(num2) num2.textContent="\u2014";
      if(note&&note.dataset.stuck) note.textContent=note.dataset.stuck;
    },350);
  }
  document.querySelectorAll("[data-close]").forEach(function(b){
    b.addEventListener("click",attemptClose);
  });
  var bar=document.getElementById("lpCountBar");
  var num=document.getElementById("lpCountNum");
  if(!bar||!num) return;
  if(window.matchMedia("(prefers-reduced-motion: reduce)").matches){
    num.textContent="\u2014"; bar.style.width="0"; return;
  }
  var left=5;
  num.textContent=left;
  requestAnimationFrame(function(){
    bar.style.transition="width 5s linear"; bar.style.width="0%";
  });
  var timer=setInterval(function(){
    left-=1;
    if(left<=0){ clearInterval(timer); num.textContent="0"; attemptClose(); }
    else{ num.textContent=left; }
  },1000);
})();
</script>
</body>
</html>
"##;

/// Writes the return page as the whole HTTP response. No-store and
/// no-referrer: the callback URL carried a one-time code, and
/// nothing about this exchange belongs in a cache or a Referer.
fn write_login_return(
    stream: &mut std::net::TcpStream,
    state: LoginReturn,
    accent: AccentColor,
    lang: AppLanguage,
) {
    use std::io::Write as _;
    let page = login_return_page(state, accent, lang);
    let header = format!(
        "HTTP/1.1 200 OK\r\nContent-Type: text/html; charset=utf-8\r\nContent-Length: {}\r\nCache-Control: no-store\r\nReferrer-Policy: no-referrer\r\nX-Content-Type-Options: nosniff\r\nContent-Security-Policy: default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; font-src data:; img-src data:; base-uri 'none'; form-action 'none'\r\nConnection: close\r\n\r\n",
        page.len()
    );
    let _ = stream.write_all(header.as_bytes());
    let _ = stream.write_all(page.as_bytes());
    let _ = stream.flush();
    let _ = stream.shutdown(std::net::Shutdown::Write);
}

/// One query parameter, percent-decoded. `+` stays a plus: a PKCE
/// code is not form data, and decoding it to a space would corrupt
/// a code that legitimately carried one.
fn query_param(query: &str, name: &str) -> Option<String> {
    query.split('&').find_map(|pair| {
        let (key, value) = pair.split_once('=')?;
        if key != name {
            return None;
        }
        let bytes = value.as_bytes();
        let mut decoded = Vec::with_capacity(bytes.len());
        let mut i = 0;
        while i < bytes.len() {
            if bytes[i] == b'%' && i + 2 < bytes.len() {
                let hex = std::str::from_utf8(&bytes[i + 1..i + 3]).ok()?;
                decoded.push(u8::from_str_radix(hex, 16).ok()?);
                i += 3;
            } else {
                decoded.push(bytes[i]);
                i += 1;
            }
        }
        Some(String::from_utf8_lossy(&decoded).into_owned())
    })
}

/// Opens the sign-in page and waits (2 min) for the loopback redirect.
/// Returns the one-time code; useless without the PKCE verifier.
/// The browser is answered with the standalone return page for the
/// state the callback carries -- success, cancelled
/// (`error=access_denied`) or failed (any other error) -- and the
/// two failure states return an error the Account note can show:
/// the sanitized error code travels to the app only, never onto
/// the page. Requests with neither code nor error (a stray hit on
/// the port) get a bare 404 and the wait continues.
#[tauri::command]
async fn oauth_loopback(state: State<'_, AppState>, url: String) -> Result<String, String> {
    // The return page mirrors the accent chosen in Settings. Read
    // it here, in-process: only the validated enum crosses into
    // the page, never a user-supplied string.
    let (accent, lang) = state
        .settings
        .lock()
        .map(|store| {
            let s = store.get();
            (s.accent_color, s.language.unwrap_or(AppLanguage::En))
        })
        .unwrap_or((AccentColor::default(), AppLanguage::En));
    tauri::async_runtime::spawn_blocking(move || -> Result<String, String> {
        use std::io::{Read, Write};
        if !url.starts_with("https://") {
            return Err("Refusing a non-https address".into());
        }
        let listener = std::net::TcpListener::bind("127.0.0.1:43821")
            .map_err(|_| "Sign-in already in progress".to_owned())?;
        listener.set_nonblocking(true).map_err(|e| e.to_string())?;
        // Not through cmd.exe, so "&" in the URL is never interpreted.
        #[cfg(target_os = "windows")]
        let mut opener = std::process::Command::new("rundll32");
        #[cfg(target_os = "windows")]
        opener.args(["url.dll,FileProtocolHandler", &url]);
        #[cfg(target_os = "macos")]
        let mut opener = std::process::Command::new("open");
        #[cfg(target_os = "macos")]
        opener.arg(&url);
        #[cfg(not(any(target_os = "windows", target_os = "macos")))]
        let mut opener = std::process::Command::new("xdg-open");
        #[cfg(not(any(target_os = "windows", target_os = "macos")))]
        opener.arg(&url);
        opener.spawn().map_err(|e| e.to_string())?;
        let deadline = std::time::Instant::now() + Duration::from_secs(120);
        while std::time::Instant::now() < deadline {
            let Ok((mut stream, _)) = listener.accept() else {
                std::thread::sleep(Duration::from_millis(200));
                continue;
            };
            let _ = stream.set_nonblocking(false);
            let _ = stream.set_read_timeout(Some(Duration::from_secs(2)));
            // Read the whole header block, not one packet: a long
            // error_description must not push `code`/`error` past
            // the first read.
            let mut request = Vec::new();
            let mut chunk = [0u8; 4096];
            while request.len() < 16384 && !request.windows(4).any(|w| w == b"\r\n\r\n") {
                match stream.read(&mut chunk) {
                    Ok(0) | Err(_) => break,
                    Ok(n) => request.extend_from_slice(&chunk[..n]),
                }
            }
            let request = String::from_utf8_lossy(&request);
            let query = request
                .split_whitespace()
                .nth(1)
                .and_then(|path| path.split_once('?'))
                .map(|(_, query)| query)
                .unwrap_or("");
            let code = query_param(query, "code").filter(|code| !code.is_empty());
            let error = query_param(query, "error")
                .filter(|error| !error.is_empty())
                .or_else(|| query_param(query, "error_code").filter(|e| !e.is_empty()));
            if let Some(code) = code.filter(|_| error.is_none()) {
                write_login_return(&mut stream, LoginReturn::Success, accent, lang);
                return Ok(code);
            }
            if let Some(error) = error {
                if error == "access_denied" {
                    write_login_return(&mut stream, LoginReturn::Cancelled, accent, lang);
                    return Err("Sign-in cancelled".into());
                }
                write_login_return(&mut stream, LoginReturn::Failed, accent, lang);
                // The code, sanitized to a bounded token, is for
                // Settings -> Account only (the page points there);
                // the raw error_description never leaves this fn.
                let shown: String = error
                    .chars()
                    .filter(|c| c.is_ascii_alphanumeric() || matches!(c, '_' | '-' | '.'))
                    .take(64)
                    .collect();
                let shown = if shown.is_empty() {
                    "unknown".to_owned()
                } else {
                    shown
                };
                return Err(format!("Sign-in failed ({shown})"));
            }
            let _ = stream.write_all(
                b"HTTP/1.1 404 Not Found\r\nContent-Length: 0\r\nConnection: close\r\n\r\n",
            );
        }
        Err("Sign-in timed out".into())
    })
    .await
    .map_err(|e| e.to_string())?
}

/// Popular games for the Discover tab's resting state (Steam-style:
/// opening the tab shows what is popular now, no search needed).
/// Keyless featured-categories endpoint (`top_sellers`, with the
/// parser's documented fallback), fetched like search.
///
/// Cache policy: a list younger than `POPULAR_CACHE_TTL` is served
/// from memory with no network call. Past the TTL it refetches; if
/// that fails (or Steam answers with nothing usable) and an expired
/// entry exists, the expired list is served with `stale: true` so the
/// UI can declare it. With no cache at all, the error is returned
/// honestly and the tab offers retry.
#[tauri::command]
async fn popular_store_games(state: State<'_, AppState>) -> Result<PopularStoreGames, String> {
    let games_cache = state.games.clone();
    let diary = state.diary.clone();
    let wishlist = state.wishlist.clone();
    let popular_cache = state.popular_cache.clone();
    let cover_cache = state.cover_cache.clone();
    tauri::async_runtime::spawn_blocking(move || -> Result<PopularStoreGames, String> {
        // Fresh cache: serve without touching the network. The lock is
        // dropped before any fetch so a slow network never blocks
        // another caller reading the cache.
        if let Ok(cache) = popular_cache.lock() {
            if let Some(entry) = cache.as_ref() {
                if entry.fetched_at.elapsed() < POPULAR_CACHE_TTL {
                    let mut games = entry.games.clone();
                    drop(cache);
                    annotate_store_games(&mut games, &games_cache, &diary, &wishlist);
                    return Ok(PopularStoreGames {
                        games,
                        stale: false,
                    });
                }
            }
        }

        let fetched =
            fetch_store_body(&store_popular_url(), "Steam popular list").and_then(|body| {
                let mut games = parse_store_popular(&body, STORE_POPULAR_LIMIT);
                enrich_store_covers(&mut games, &cover_cache);
                if games.is_empty() {
                    Err(
                        "Steam returned no popular games right now. Try again in a moment."
                            .to_owned(),
                    )
                } else {
                    Ok(games)
                }
            });

        match fetched {
            Ok(games) => {
                if let Ok(mut cache) = popular_cache.lock() {
                    *cache = Some(PopularCache {
                        fetched_at: Instant::now(),
                        games: games.clone(),
                    });
                }
                let mut games = games;
                annotate_store_games(&mut games, &games_cache, &diary, &wishlist);
                Ok(PopularStoreGames {
                    games,
                    stale: false,
                })
            }
            Err(error) => {
                // Expired cache beats an error screen, but declared:
                // stale=true lets the UI say the list could not refresh.
                let stale_games = popular_cache
                    .lock()
                    .ok()
                    .and_then(|cache| cache.as_ref().map(|entry| entry.games.clone()));
                match stale_games {
                    Some(mut games) => {
                        annotate_store_games(&mut games, &games_cache, &diary, &wishlist);
                        Ok(PopularStoreGames { games, stale: true })
                    }
                    None => Err(error),
                }
            }
        }
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
async fn get_running_game(state: State<'_, AppState>) -> Result<Option<RunningGame>, String> {
    let cache = state.games.clone();
    tauri::async_runtime::spawn_blocking(move || {
        let games = cache.lock().map(|g| g.clone()).unwrap_or_default();
        let games = if games.is_empty() {
            scan_games()
        } else {
            games
        };
        running::running_game(&games)
    })
    .await
    .map_err(|e| e.to_string())
}

#[tauri::command]
fn list_entries(state: State<'_, AppState>) -> Vec<DiaryEntry> {
    state.diary.lock().map(|d| d.entries()).unwrap_or_default()
}

#[tauri::command]
fn add_entry(
    app: tauri::AppHandle,
    state: State<'_, AppState>,
    entry: NewEntry,
) -> Result<DiaryEntry, String> {
    let finished_at = finished_at_or_now(entry.finished_at.as_deref());
    let clip_path = entry.clip_path.clone();
    let diary_entry = DiaryEntry {
        id: String::new(),
        game_name: entry.game_name,
        appid: entry.appid,
        cover_url: entry.cover_url,
        banner_url: clean_banner_url(&entry.banner_url),
        rating: entry.rating,
        review: entry.review,
        clip_path: entry.clip_path,
        screenshot_path: entry.screenshot_path.clone(),
        finished_at,
        status: EntryStatus::Ready,
        status_message: None,
        replay: entry.replay,
        favorite: false,
        favorite_position: None,
        hours_played: entry.hours_played,
        lists: entry.lists.clone(),
        updated_at: String::new(),
        deleted_at: None,
        platform: clean_platform(&entry.platform),
        external_media_url: clean_external_media(&entry.external_media_url)?,
        igdb_id: clean_igdb_id(entry.igdb_id),
    };
    let mut diary = state.diary.lock().map_err(|_| "diary lock poisoned")?;
    let saved = diary.add(diary_entry)?;
    drop(diary);
    drop_from_wishlist(&app, &state, saved.igdb_id, saved.appid, &saved.game_name);
    if let Some(clip) = &clip_path {
        grant_clip_scope(&app, clip);
    }
    if let Some(shot) = &saved.screenshot_path {
        grant_clip_scope(&app, shot);
    }
    // The toast can add entries too; keep the main window in sync.
    let _ = app.emit("hundy://diary-changed", ());
    Ok(saved)
}

#[tauri::command]
fn delete_entry(state: State<'_, AppState>, id: String) -> Result<bool, String> {
    let mut diary = state.diary.lock().map_err(|_| "diary lock poisoned")?;
    diary.remove(&id)
}

/// Edit a diary entry after the fact: rating, review, finished
/// date, clip — and, optionally, which game the entry is about.
/// Contract:
///
/// ```js
/// invoke('update_entry', {
///   id, rating, review, finishedOn, clipPath, screenshotPath,
///   replay, hoursPlayed, lists,
///   identity: null, // or omitted: keep the stored game identity
///   // identity: {   // present: replace the identity wholesale
///   //   game_name: 'Bloodborne',        // required, non-empty
///   //   appid: null,                    // Steam appid > 0, or null
///   //   cover_url: 'https://…',         // or null
///   //   banner_url: 'https://…',        // or null (see below)
///   //   platform: 'PlayStation 5',      // or null
///   //   igdb_id: 7346,                  // IGDB id > 0, or null
///   //   external_media_url: 'https://…',// https only, or null
///   // },
/// })
/// ```
///
/// Tauri maps the camelCase top-level keys onto the snake_case
/// parameters; the nested `identity` object keeps the snake_case
/// field names of the stored entry (same shape `add_entry`
/// takes). `identity` absent or `null` preserves the stored
/// `game_name` / `appid` / `cover_url` / `banner_url` /
/// `platform` / `igdb_id` / `external_media_url` exactly; a
/// present object replaces all of them, and a `null` (or omitted)
/// field inside it clears that field — that is how an entry moves
/// to a manual game with no ids/art. Rating is 0–10 with one
/// decimal place (validated as `f64`, stored rounded);
/// `finishedOn` is a `YYYY-MM-DD` date (a full ISO datetime is
/// also accepted); `clipPath` must be a real file inside the
/// accepted clips folders (current or legacy, same validation as
/// trim/watermark) or `null` to clear the clip. Identity fields
/// get the same shell cleaning as `add_entry`: an off-allowlist
/// `banner_url` is dropped to `null` (decorative, never an
/// error), `platform` is trimmed/capped, `external_media_url`
/// must be a plain https URL. Returns the entry as stored.
#[tauri::command]
#[allow(clippy::too_many_arguments)]
fn update_entry(
    app: tauri::AppHandle,
    state: State<'_, AppState>,
    id: String,
    rating: f64,
    review: String,
    finished_on: String,
    clip_path: Option<String>,
    screenshot_path: Option<String>,
    replay: bool,
    hours_played: Option<f32>,
    lists: Vec<String>,
    identity: Option<EntryIdentity>,
) -> Result<DiaryEntry, String> {
    let rating = validate_rating_value(rating)?;
    let finished_on = validate_finished_on(&finished_on)?;
    // Null (or a blank string, defensively) clears the clip; a real
    // path is confined to the clips folders by the same canonical
    // validation trim/watermark use. The path as given is stored,
    // not the canonical form: on Windows canonicalize yields a
    // `\\?\` extended path, which the asset protocol and the
    // frontend's file-src handling do not expect in the diary.
    let clip_path = match clip_path.map(|path| path.trim().to_owned()) {
        Some(path) if !path.is_empty() => {
            let roots = clip_roots(&state);
            validated_clip_path(&roots, &path)?;
            Some(path)
        }
        _ => None,
    };
    let screenshot_path = match screenshot_path.map(|path| path.trim().to_owned()) {
        Some(path) if !path.is_empty() => {
            let roots = clip_roots(&state);
            validated_clip_path(&roots, &path)?;
            Some(path)
        }
        _ => None,
    };
    // A present identity gets the same shell cleaning as
    // add_entry (banner allowlist, platform cap, external-media
    // shape); name/id/https validation proper lives in the core.
    // Absent/null identity stays None: preserve the stored game.
    let identity = identity
        .map(|mut identity| -> Result<EntryIdentity, String> {
            identity.banner_url = clean_banner_url(&identity.banner_url);
            identity.platform = clean_platform(&identity.platform);
            identity.external_media_url = clean_external_media(&identity.external_media_url)?;
            Ok(identity)
        })
        .transpose()?;
    let saved = {
        let mut diary = state.diary.lock().map_err(|_| "diary lock poisoned")?;
        diary
            .update_entry(
                &id,
                rating,
                review,
                finished_on,
                clip_path,
                screenshot_path,
                replay,
                hours_played,
                lists,
                identity,
            )?
            .ok_or_else(|| "diary entry not found".to_string())?
    };
    if let Some(clip) = &saved.clip_path {
        grant_clip_scope(&app, clip);
    }
    if let Some(shot) = &saved.screenshot_path {
        grant_clip_scope(&app, shot);
    }
    let _ = app.emit("hundy://diary-changed", ());
    Ok(saved)
}

/// Attach an existing video file from the PC as a clip: copy it into
/// the current clips folder under a safe unique name and return the
/// final path, ready to hand to `update_entry` (or a new entry).
/// Contract: `invoke('attach_clip_file', { sourcePath }) -> String`.
/// The source is never moved or modified, and an existing file in
/// the clips folder is never overwritten. Runs on a blocking thread:
/// copying up to the size cap must not freeze the window.
#[tauri::command]
async fn attach_clip_file(
    app: tauri::AppHandle,
    state: State<'_, AppState>,
    source_path: String,
) -> Result<String, String> {
    let clips_dir = current_clips_dir(&state);
    let attached =
        tauri::async_runtime::spawn_blocking(move || attach_clip_file_to(&clips_dir, &source_path))
            .await
            .map_err(|e| e.to_string())??;
    let attached = attached.to_string_lossy().into_owned();
    grant_clip_scope(&app, &attached);
    Ok(attached)
}

/// Copy `source_path` into `clips_dir` under a safe unique name.
/// Validates, in order: attachable extension
/// (`ATTACHABLE_CLIP_EXTENSIONS`), the source exists and is a file,
/// and its size is within `1..=ATTACH_CLIP_MAX_BYTES` (4 GiB). The
/// destination is reserved with `create_new`, so a name collision
/// retries with a fresh unique suffix instead of overwriting.
fn attach_clip_file_to(clips_dir: &std::path::Path, source_path: &str) -> Result<PathBuf, String> {
    use std::io::Write;
    let source = PathBuf::from(source_path.trim());
    if hundy_core::attachable_clip_extension(&source).is_none() {
        return Err(format!(
            "only {} video files can be attached",
            ATTACHABLE_CLIP_EXTENSIONS.join(", ")
        ));
    }
    let metadata = std::fs::metadata(&source).map_err(|_| "clip file not found".to_string())?;
    if !metadata.is_file() {
        return Err("clip path is not a file".into());
    }
    if metadata.len() == 0 {
        return Err("clip file is empty".into());
    }
    if metadata.len() > ATTACH_CLIP_MAX_BYTES {
        return Err(format!(
            "clip file is too large ({:.1} GiB); the limit is {} GiB",
            metadata.len() as f64 / (1024.0 * 1024.0 * 1024.0),
            ATTACH_CLIP_MAX_BYTES / (1024 * 1024 * 1024)
        ));
    }
    std::fs::create_dir_all(clips_dir)
        .map_err(|e| format!("cannot use clips folder {}: {e}", clips_dir.display()))?;
    static ATTACH_COUNTER: std::sync::atomic::AtomicU64 = std::sync::atomic::AtomicU64::new(0);
    let mut source_file =
        std::fs::File::open(&source).map_err(|e| format!("could not read clip file: {e}"))?;
    for _ in 0..16 {
        let stamp_ms = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .map(|d| d.as_millis())
            .unwrap_or(0);
        let unique = ATTACH_COUNTER.fetch_add(1, Ordering::SeqCst);
        let name = attached_clip_file_name(&source, stamp_ms, unique)
            .ok_or_else(|| "only video files can be attached".to_string())?;
        let dest = clips_dir.join(name);
        let mut dest_file = match std::fs::OpenOptions::new()
            .write(true)
            .create_new(true)
            .open(&dest)
        {
            Ok(file) => file,
            Err(e) if e.kind() == std::io::ErrorKind::AlreadyExists => continue,
            Err(e) => {
                return Err(format!(
                    "could not create clip in {}: {e}",
                    clips_dir.display()
                ))
            }
        };
        let copied =
            std::io::copy(&mut source_file, &mut dest_file).and_then(|_| dest_file.flush());
        drop(dest_file);
        match copied {
            Ok(()) => return Ok(dest),
            Err(e) => {
                // Never leave a partial copy behind to be attached
                // by mistake later.
                let _ = std::fs::remove_file(&dest);
                return Err(format!("could not copy clip file: {e}"));
            }
        }
    }
    Err("could not find a free clip file name".into())
}

/// Capture a still screenshot from the replay buffer (last frame
/// of the newest finished segment). `None` when the buffer is off
/// or empty — the UI says so instead of failing.
/// Contract: `invoke('capture_screenshot') -> Option<String>`.
#[tauri::command]
async fn capture_screenshot(
    app: tauri::AppHandle,
    state: State<'_, AppState>,
) -> Result<Option<String>, String> {
    let capture = state.capture.clone();
    let shot = tauri::async_runtime::spawn_blocking(move || -> Result<Option<String>, String> {
        let mut capture = capture.lock().map_err(|_| "capture lock poisoned")?;
        let shot = capture.save_screenshot()?;
        Ok(shot.map(|path| path.to_string_lossy().into_owned()))
    })
    .await
    .map_err(|e| e.to_string())??;
    if let Some(path) = &shot {
        grant_clip_scope(&app, path);
    }
    Ok(shot)
}

/// Attach an existing image from the PC as the entry screenshot:
/// copy into the clips folder under a safe unique name.
/// Contract: `invoke('attach_screenshot_file', { sourcePath })`.
#[tauri::command]
async fn attach_screenshot_file(
    app: tauri::AppHandle,
    state: State<'_, AppState>,
    source_path: String,
) -> Result<String, String> {
    let clips_dir = current_clips_dir(&state);
    let attached = tauri::async_runtime::spawn_blocking(move || {
        attach_image_file_to(&clips_dir, &source_path)
    })
    .await
    .map_err(|e| e.to_string())??;
    let attached = attached.to_string_lossy().into_owned();
    grant_clip_scope(&app, &attached);
    Ok(attached)
}

fn attach_image_file_to(clips_dir: &std::path::Path, source_path: &str) -> Result<PathBuf, String> {
    use std::io::Write;
    let source = PathBuf::from(source_path.trim());
    if hundy_core::attachable_image_extension(&source).is_none() {
        return Err(format!(
            "only {} image files can be attached",
            ATTACHABLE_IMAGE_EXTENSIONS.join(", ")
        ));
    }
    let metadata = std::fs::metadata(&source).map_err(|_| "image file not found".to_string())?;
    if !metadata.is_file() || metadata.len() == 0 {
        return Err("image path is not a file".into());
    }
    if metadata.len() > ATTACH_IMAGE_MAX_BYTES {
        return Err("image file is too large; the limit is 25 MiB".into());
    }
    std::fs::create_dir_all(clips_dir)
        .map_err(|e| format!("cannot use clips folder {}: {e}", clips_dir.display()))?;
    static IMAGE_COUNTER: std::sync::atomic::AtomicU64 = std::sync::atomic::AtomicU64::new(0);
    let mut source_file =
        std::fs::File::open(&source).map_err(|e| format!("could not read image file: {e}"))?;
    for _ in 0..16 {
        let stamp_ms = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .map(|d| d.as_millis())
            .unwrap_or(0);
        let unique = IMAGE_COUNTER.fetch_add(1, Ordering::SeqCst);
        let name = attached_image_file_name(&source, stamp_ms, unique)
            .ok_or_else(|| "only image files can be attached".to_string())?;
        let dest = clips_dir.join(name);
        let mut dest_file = match std::fs::OpenOptions::new()
            .write(true)
            .create_new(true)
            .open(&dest)
        {
            Ok(file) => file,
            Err(e) if e.kind() == std::io::ErrorKind::AlreadyExists => continue,
            Err(e) => {
                return Err(format!(
                    "could not create screenshot in {}: {e}",
                    clips_dir.display()
                ))
            }
        };
        let copied =
            std::io::copy(&mut source_file, &mut dest_file).and_then(|_| dest_file.flush());
        drop(dest_file);
        match copied {
            Ok(()) => return Ok(dest),
            Err(e) => {
                let _ = std::fs::remove_file(&dest);
                return Err(format!("could not copy image file: {e}"));
            }
        }
    }
    Err("could not find a free screenshot file name".into())
}

/// Payload for adding a game to the want-to-play list, from a
/// Library or Discover card.
#[derive(Clone, Deserialize)]
struct NewWishlistEntry {
    game_name: String,
    appid: Option<u32>,
    cover_url: Option<String>,
    #[serde(default)]
    platform: Option<String>,
    #[serde(default)]
    igdb_id: Option<u64>,
}

/// Account sync snapshot: every diary/shelf row including
/// tombstones. The frontend (src/sync.js) owns the network; the
/// stores own merge rules. Clip/screenshot paths ride along in
/// the snapshot but sync.js never uploads them — media files stay
/// on the device that captured them.
#[derive(Serialize)]
struct SyncSnapshot {
    diary: Vec<DiaryEntry>,
    shelf: Vec<WishlistEntry>,
}

#[tauri::command]
fn sync_snapshot(state: State<'_, AppState>) -> Result<SyncSnapshot, String> {
    let diary = state.diary.lock().map_err(|_| "diary lock poisoned")?;
    let wishlist = state
        .wishlist
        .lock()
        .map_err(|_| "wishlist lock poisoned")?;
    Ok(SyncSnapshot {
        diary: diary.all_entries(),
        shelf: wishlist.all_entries(),
    })
}

#[derive(Serialize)]
struct SyncApplied {
    diary_changed: usize,
    shelf_changed: usize,
}

/// Apply rows received from account sync. Merge is
/// last-write-wins in the core; local clip files are preserved.
#[tauri::command]
fn apply_sync(
    state: State<'_, AppState>,
    diary: Vec<DiaryEntry>,
    shelf: Vec<WishlistEntry>,
) -> Result<SyncApplied, String> {
    let diary_changed = {
        let mut store = state.diary.lock().map_err(|_| "diary lock poisoned")?;
        store.merge_remote(diary)?
    };
    let shelf_changed = {
        let mut store = state
            .wishlist
            .lock()
            .map_err(|_| "wishlist lock poisoned")?;
        store.merge_remote(shelf)?
    };
    Ok(SyncApplied {
        diary_changed,
        shelf_changed,
    })
}

#[tauri::command]
fn list_wishlist(state: State<'_, AppState>) -> Vec<WishlistEntry> {
    state
        .wishlist
        .lock()
        .map(|w| w.entries())
        .unwrap_or_default()
}

/// Add a game to the want-to-play list. A game already in the
/// diary is refused with a message (the UI surfaces it as a
/// toast) instead of silently joining a list of games to finish
/// someday; a game already listed comes back as a non-created
/// `WishlistAdd`, never a duplicate row.
#[tauri::command]
fn add_to_wishlist(
    app: tauri::AppHandle,
    state: State<'_, AppState>,
    entry: NewWishlistEntry,
) -> Result<WishlistAdd, String> {
    if entry.game_name.trim().is_empty() {
        return Err("game name is empty".into());
    }
    {
        let diary = state.diary.lock().map_err(|_| "diary lock poisoned")?;
        let igdb_id = clean_igdb_id(entry.igdb_id);
        let logged = diary.entries().iter().any(|e| {
            (igdb_id.is_some() && e.igdb_id == igdb_id)
                || (entry.appid.is_some() && e.appid == entry.appid)
                || e.game_name
                    .trim()
                    .eq_ignore_ascii_case(entry.game_name.trim())
        });
        if logged {
            return Err(format!(
                "\u{201c}{}\u{201d} is already in your diary — it does not need a spot on the want-to-play list.",
                entry.game_name.trim()
            ));
        }
    }
    let now = chrono_like_now();
    let added = {
        let mut wishlist = state
            .wishlist
            .lock()
            .map_err(|_| "wishlist lock poisoned")?;
        wishlist.add(WishlistEntry {
            id: String::new(),
            game_name: entry.game_name,
            appid: entry.appid,
            cover_url: entry.cover_url,
            added_at: now.clone(),
            updated_at: now,
            deleted_at: None,
            shelf_status: ShelfStatus::Want,
            platform: clean_platform(&entry.platform),
            igdb_id: clean_igdb_id(entry.igdb_id),
        })?
    };
    let _ = app.emit("hundy://wishlist-changed", ());
    Ok(added)
}

/// Remove from the want-to-play list (logical delete in the
/// core; the row stays as a tombstone).
#[tauri::command]
fn remove_from_wishlist(
    app: tauri::AppHandle,
    state: State<'_, AppState>,
    id: String,
) -> Result<bool, String> {
    let removed = {
        let mut wishlist = state
            .wishlist
            .lock()
            .map_err(|_| "wishlist lock poisoned")?;
        wishlist.remove(&id, &chrono_like_now())?
    };
    if removed {
        let _ = app.emit("hundy://wishlist-changed", ());
    }
    Ok(removed)
}

/// Pin/unpin a diary entry in the Top 10 favorites. The core
/// refuses an eleventh pin; the UI surfaces that message.
#[tauri::command]
fn set_favorite(
    app: tauri::AppHandle,
    state: State<'_, AppState>,
    id: String,
    favorite: bool,
) -> Result<DiaryEntry, String> {
    let saved = {
        let mut diary = state.diary.lock().map_err(|_| "diary lock poisoned")?;
        diary
            .set_favorite(&id, favorite)?
            .ok_or_else(|| "diary entry not found".to_string())?
    };
    let _ = app.emit("hundy://diary-changed", ());
    Ok(saved)
}

/// Reorder the Top 10 shelf. Contract:
/// `invoke('reorder_favorites', { ids })` with every pinned
/// entry id exactly once, in the new order.
#[tauri::command]
fn reorder_favorites(
    app: tauri::AppHandle,
    state: State<'_, AppState>,
    ids: Vec<String>,
) -> Result<Vec<DiaryEntry>, String> {
    let saved = {
        let mut diary = state.diary.lock().map_err(|_| "diary lock poisoned")?;
        diary.reorder_favorites(&ids)?
    };
    let _ = app.emit("hundy://diary-changed", ());
    Ok(saved)
}

/// Move a shelved game between Want / Playing / Abandoned.
/// Contract: `invoke('set_wishlist_status', { id, status })` with
/// status 'want' | 'playing' | 'abandoned'.
#[tauri::command]
fn set_wishlist_status(
    app: tauri::AppHandle,
    state: State<'_, AppState>,
    id: String,
    status: ShelfStatus,
) -> Result<WishlistEntry, String> {
    let saved = {
        let mut wishlist = state
            .wishlist
            .lock()
            .map_err(|_| "wishlist lock poisoned")?;
        wishlist
            .set_shelf_status(&id, status, &chrono_like_now())?
            .ok_or_else(|| "shelf entry not found".to_string())?
    };
    let _ = app.emit("hundy://wishlist-changed", ());
    Ok(saved)
}

/// Logging a finished game takes it off the want-to-play list in
/// the same motion, however the log was started (wishlist card,
/// Library, Discover, hotkey modal). Best-effort: a wishlist
/// failure never fails the diary save that already landed.
fn drop_from_wishlist(
    app: &tauri::AppHandle,
    state: &AppState,
    igdb_id: Option<u64>,
    appid: Option<u32>,
    game_name: &str,
) {
    let removed = state
        .wishlist
        .lock()
        .ok()
        .and_then(|mut w| {
            w.remove_matching(igdb_id, appid, game_name, &chrono_like_now())
                .ok()
        })
        .unwrap_or(false);
    if removed {
        let _ = app.emit("hundy://wishlist-changed", ());
    }
}

/// Game recording uses ddagrab/gdigrab and WASAPI: Windows only. Other
/// systems ship the diary and community, and the UI says recording is
/// coming. Without this gate a non-Windows build records a test pattern.
const CAPTURE_SUPPORTED: bool = cfg!(windows);
const CAPTURE_UNSUPPORTED: &str = "Recording is not available on this system yet";

#[derive(Serialize)]
struct PlatformInfo {
    os: &'static str,
    capture: bool,
}

#[tauri::command]
fn platform_info() -> PlatformInfo {
    PlatformInfo {
        os: std::env::consts::OS,
        capture: CAPTURE_SUPPORTED,
    }
}

#[tauri::command]
async fn start_capture(
    app: tauri::AppHandle,
    state: State<'_, AppState>,
) -> Result<CaptureStatus, String> {
    if !CAPTURE_SUPPORTED {
        return Err(CAPTURE_UNSUPPORTED.into());
    }
    let capture = state.capture.clone();
    let (mode, buffer_minutes) = capture_settings(&state);
    let status = tauri::async_runtime::spawn_blocking(move || -> Result<CaptureStatus, String> {
        let mut capture = capture.lock().map_err(|_| "capture lock poisoned")?;
        capture.game_audio_mode = mode;
        capture.set_buffer_minutes(buffer_minutes);
        capture.start()?;
        Ok(capture_status_of(&mut capture))
    })
    .await
    .map_err(|e| e.to_string())??;
    publish_capture(&app, &status);
    Ok(status)
}

#[tauri::command]
async fn stop_capture(
    app: tauri::AppHandle,
    state: State<'_, AppState>,
) -> Result<CaptureStatus, String> {
    let capture = state.capture.clone();
    let status = tauri::async_runtime::spawn_blocking(move || match capture.lock() {
        Ok(mut capture) => {
            capture.stop();
            capture_status_of(&mut capture)
        }
        Err(_) => capture_lock_poisoned_status(),
    })
    .await
    .map_err(|e| e.to_string())?;
    publish_capture(&app, &status);
    Ok(status)
}

#[tauri::command(async)]
fn capture_status(app: tauri::AppHandle, state: State<'_, AppState>) -> CaptureStatus {
    let status = match state.capture.lock() {
        Ok(mut capture) => capture_status_of(&mut capture),
        Err(_) => capture_lock_poisoned_status(),
    };
    // The buffer can also die on its own (ffmpeg exit); whenever the UI
    // asks, the tray label/tooltip catch up. No polling anywhere.
    refresh_tray(&app);
    status
}

/// Save a clip from the main window. Signature kept as
/// `Option<String>` (path only); the hotkey flow additionally carries
/// the duration in `ClipEvent` for the trim editor.
#[tauri::command]
async fn save_clip(state: State<'_, AppState>) -> Result<Option<String>, String> {
    let capture = state.capture.clone();
    tauri::async_runtime::spawn_blocking(move || -> Result<Option<String>, String> {
        let mut capture = capture.lock().map_err(|_| "capture lock poisoned")?;
        let clip = capture.save_clip()?;
        Ok(clip.map(|(path, _duration)| path.to_string_lossy().into_owned()))
    })
    .await
    .map_err(|e| e.to_string())?
}

/// Current user settings (modal position, watermark card). A poisoned
/// lock degrades to defaults rather than an error: settings must
/// never block the app (see `SettingsStore`).
#[tauri::command]
fn get_settings(state: State<'_, AppState>) -> Settings {
    state
        .settings
        .lock()
        .map(|store| store.get())
        .unwrap_or_default()
}

/// Current clips folder as a display string (resolved: the picked
/// folder, or `<Videos>/Hundy` by default). Settings stores
/// only the user's pick (`None` = default); this is what the
/// Settings field shows.
#[tauri::command]
fn get_clips_dir(state: State<'_, AppState>) -> String {
    state
        .clips_dir
        .lock()
        .map(|dir| dir.to_string_lossy().into_owned())
        .unwrap_or_default()
}

/// Native folder picker for the clips folder. Returns the picked
/// absolute path, or `None` when the user cancels. Runs on a
/// blocking thread: the dialog must never freeze the UI.
#[tauri::command]
async fn pick_clips_dir(app: tauri::AppHandle) -> Result<Option<String>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        app.dialog()
            .file()
            .set_title("Choose where Hundy saves clips")
            .blocking_pick_folder()
            .and_then(|path| path.into_path().ok())
            .map(|path| path.to_string_lossy().into_owned())
    })
    .await
    .map_err(|e| e.to_string())
}

/// App version for Settings > About, from the crate version so it
/// can never drift from the shipped build.
#[tauri::command]
fn app_version() -> &'static str {
    env!("CARGO_PKG_VERSION")
}

/// Open the current clips folder in the OS file manager. The
/// folder is created first so Open never points at a missing path.
/// Explorer exits non-zero even on success, so only spawn errors
/// are reported.
#[tauri::command]
fn open_clips_dir(state: State<'_, AppState>) -> Result<(), String> {
    let dir = current_clips_dir(&state);
    std::fs::create_dir_all(&dir)
        .map_err(|e| format!("cannot use clips folder {}: {e}", dir.display()))?;
    #[cfg(target_os = "windows")]
    let spawned = std::process::Command::new("explorer").arg(&dir).spawn();
    #[cfg(target_os = "macos")]
    let spawned = std::process::Command::new("open").arg(&dir).spawn();
    #[cfg(all(not(target_os = "windows"), not(target_os = "macos")))]
    let spawned = std::process::Command::new("xdg-open").arg(&dir).spawn();
    spawned
        .map(|_| ())
        .map_err(|e| format!("cannot open clips folder {}: {e}", dir.display()))
}

/// Real usage of the clips folder for Settings > Storage used:
/// file count and total bytes, walked recursively on a blocking
/// thread. There is no storage limit in the app; this only counts.
/// Symlinks are not followed, and the walk caps out so a pathological
/// folder cannot hang Settings.
#[derive(Serialize)]
struct ClipsStorageUsage {
    files: u64,
    bytes: u64,
    path: String,
}

#[tauri::command]
async fn clips_storage_usage(state: State<'_, AppState>) -> Result<ClipsStorageUsage, String> {
    let dir = current_clips_dir(&state);
    tauri::async_runtime::spawn_blocking(move || {
        let mut files: u64 = 0;
        let mut bytes: u64 = 0;
        let mut stack = vec![dir.clone()];
        while let Some(current) = stack.pop() {
            if files > 200_000 {
                break;
            }
            let Ok(entries) = std::fs::read_dir(&current) else {
                continue;
            };
            for entry in entries.flatten() {
                let Ok(kind) = entry.file_type() else {
                    continue;
                };
                if kind.is_dir() {
                    stack.push(entry.path());
                } else if kind.is_file() {
                    files += 1;
                    if let Ok(meta) = entry.metadata() {
                        bytes = bytes.saturating_add(meta.len());
                    }
                }
            }
        }
        ClipsStorageUsage {
            files,
            bytes,
            path: dir.to_string_lossy().into_owned(),
        }
    })
    .await
    .map_err(|e| e.to_string())
}

/// Persist new settings (sanitized by the store) and broadcast them
/// so the main window and the toast stay in sync. Returns the
/// settings as stored.
///
/// A changed clips folder is validated before anything persists:
/// the folder is created and must be writable, otherwise the whole
/// update is rejected and the previous settings stay in effect.
/// On success the resolved folder is applied everywhere clips are
/// written (AppState + Capture) and allowed in the asset protocol
/// scope so playback works even outside the home directory. Old
/// clips are never moved or deleted.
#[tauri::command(async)]
fn set_settings(
    app: tauri::AppHandle,
    state: State<'_, AppState>,
    settings: Settings,
) -> Result<Settings, String> {
    // A hotkey the user just recorded must be valid as sent, never
    // silently sanitized back to the default behind their back.
    if canonical_hotkey(&settings.hotkey).is_none() {
        return Err(format!(
            "\"{}\" is not a valid hotkey. Use Ctrl, Alt or Win plus a key, or a function key.",
            settings.hotkey
        ));
    }
    let settings = settings.sanitized();
    let video_dir = app.path().video_dir().ok();
    let resolved = resolve_clips_dir(
        settings.clips_dir.as_deref(),
        video_dir.as_deref(),
        &state.data_dir,
    );
    std::fs::create_dir_all(&resolved)
        .map_err(|e| format!("cannot use clips folder {}: {e}", resolved.display()))?;
    // Writability probe: a folder we cannot write to would only
    // fail later, mid-save, when the moment is already gone.
    let probe = resolved.join(".hundy-write-probe");
    std::fs::write(&probe, b"")
        .map_err(|e| format!("clips folder {} is not writable: {e}", resolved.display()))?;
    let _ = std::fs::remove_file(&probe);

    // Hotkey swap is transactional: register the new combination
    // before persisting, and only then drop the old one for good.
    // A conflict (another app owns it) re-registers the previous
    // hotkey and rejects the whole update, so Settings never shows
    // a hotkey that does not actually fire. While Settings records
    // a new combination the old one is suspended, so unregistering
    // it here may already be done -- that is not an error.
    let previous_hotkey = current_hotkey(&state);
    let requested_hotkey = settings.hotkey.clone();
    let hotkey_changed = settings.hotkey != previous_hotkey;
    if hotkey_changed {
        let new_shortcut = parse_shortcut(&settings.hotkey)
            .ok_or_else(|| "That hotkey is not valid.".to_owned())?;
        if let Some(old_shortcut) = parse_shortcut(&previous_hotkey) {
            let _ = app.global_shortcut().unregister(old_shortcut);
        }
        if let Err(e) = app.global_shortcut().register(new_shortcut) {
            if let Some(old_shortcut) = parse_shortcut(&previous_hotkey) {
                let _ = app.global_shortcut().register(old_shortcut);
            }
            return Err(format!(
                "Could not register {} — another app may already use it. \
                 Your previous hotkey ({}) is still active. ({e})",
                hotkey_label(&settings.hotkey),
                hotkey_label(&previous_hotkey)
            ));
        }
    }
    let saved = match state
        .settings
        .lock()
        .map_err(|_| "settings lock poisoned".to_owned())
        .and_then(|mut store| store.update(settings))
    {
        Ok(saved) => saved,
        Err(e) => {
            if hotkey_changed {
                if let Some(new_shortcut) = parse_shortcut(&requested_hotkey) {
                    let _ = app.global_shortcut().unregister(new_shortcut);
                }
                if let Some(old_shortcut) = parse_shortcut(&previous_hotkey) {
                    let _ = app.global_shortcut().register(old_shortcut);
                }
            }
            return Err(e);
        }
    };
    if hotkey_changed {
        if let Ok(mut current) = state.current_hotkey.lock() {
            *current = saved.hotkey.clone();
        }
    }
    refresh_tray(&app);
    if let Ok(mut dir) = state.clips_dir.lock() {
        *dir = resolved.clone();
    }
    // Buffer length applies live: prune/save/status read it from
    // Capture on each use, so no restart (and no ffmpeg restart) is
    // needed. Growing helps from now on; shrinking prunes on the
    // next guard tick.
    let capture_status = match state.capture.lock() {
        Ok(mut capture) => {
            capture.clips_dir = resolved.clone();
            capture.game_audio_mode = saved.game_audio_mode;
            capture.set_buffer_minutes(saved.buffer_minutes);
            Some(capture_status_of(&mut capture))
        }
        Err(_) => None,
    };
    let _ = app.asset_protocol_scope().allow_directory(&resolved, false);
    let _ = app.emit("hundy://settings-changed", saved.clone());
    if let Some(status) = capture_status {
        publish_capture(&app, &status);
    }
    Ok(saved)
}

/// Suspend the global hotkey while Settings records a new
/// combination, so pressing the current one to re-record it does
/// not open the quick-log over the recording UI.
#[tauri::command]
fn suspend_hotkey(app: tauri::AppHandle, state: State<'_, AppState>) {
    if let Some(shortcut) = parse_shortcut(&current_hotkey(&state)) {
        let _ = app.global_shortcut().unregister(shortcut);
    }
}

/// Re-register the current hotkey after recording is cancelled (or
/// a save failed and the previous combination is still the truth).
/// Registering an already-registered shortcut is a no-op here.
#[tauri::command]
fn resume_hotkey(app: tauri::AppHandle, state: State<'_, AppState>) -> Result<(), String> {
    let hotkey = current_hotkey(&state);
    let shortcut =
        parse_shortcut(&hotkey).ok_or_else(|| "The saved hotkey is not valid.".to_owned())?;
    if !CAPTURE_SUPPORTED || app.global_shortcut().is_registered(shortcut) {
        return Ok(());
    }
    app.global_shortcut().register(shortcut).map_err(|e| {
        format!(
            "Could not register {} — another app may already use it. ({e})",
            hotkey_label(&hotkey)
        )
    })
}

/// Snapshot of the clips roots a clip path may live under: the
/// current folder plus the legacy AppData one.
fn clip_roots(state: &AppState) -> Vec<PathBuf> {
    let current = state
        .clips_dir
        .lock()
        .map(|dir| dir.clone())
        .unwrap_or_else(|_| state.legacy_clips_dir.clone());
    vec![current, state.legacy_clips_dir.clone()]
}

/// Where new/derived clips are written right now.
fn current_clips_dir(state: &AppState) -> PathBuf {
    state
        .clips_dir
        .lock()
        .map(|dir| dir.clone())
        .unwrap_or_else(|_| state.legacy_clips_dir.clone())
}

/// Re-assert the full-monitor HUD stage (trim open/close no longer
/// resizes the window; the card grows inside the stage). Kept as a
/// command so the frontend flow is unchanged. Never steals focus.
#[tauri::command]
fn resize_toast(app: tauri::AppHandle, expanded: bool) {
    place_toast(&app, expanded);
}

/// Resolve `clip_path` and require it to be a real file inside a
/// clips root (current folder or legacy AppData folder, so clips
/// saved before the move to Videos keep working). Trim/watermark
/// only ever operate on clips
/// Hundy saved — a path from the frontend is never trusted to
/// point anywhere else on disk.
fn validated_clip_path(roots: &[PathBuf], clip_path: &str) -> Result<PathBuf, String> {
    let clip = PathBuf::from(clip_path)
        .canonicalize()
        .map_err(|_| "clip file not found".to_string())?;
    // Roots that do not exist yet (e.g. no legacy folder) simply
    // match nothing; canonicalizing both sides defeats `..` and
    // symlink escapes.
    let canonical_roots: Vec<PathBuf> = roots
        .iter()
        .filter_map(|root| root.canonicalize().ok())
        .collect();
    if !clip_path_within_roots(&clip, &canonical_roots) || !clip.is_file() {
        return Err("clip path is outside the clips directory".into());
    }
    Ok(clip)
}

/// Output path for a derived clip: `clip-<stamp>-<suffix>.mp4` in the
/// clips directory. Millisecond stamp so two derivations in the same
/// second do not overwrite each other.
fn derived_clip_path(clips_dir: &std::path::Path, suffix: &str) -> PathBuf {
    let stamp = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_millis())
        .unwrap_or(0);
    clips_dir.join(format!("clip-{stamp}-{suffix}.mp4"))
}

/// Audio tracks of a saved clip, probed with `ffmpeg -i` and
/// recognized by their title metadata (core
/// `parse_clip_audio_tracks`). Empty when the clip is silent,
/// foreign, or ffmpeg cannot read it — callers treat that as
/// "leave the clip alone".
fn probe_audio_tracks(path: &std::path::Path) -> Vec<(usize, AudioTrackKind)> {
    let output = capture::ffmpeg_command()
        .args(["-hide_banner", "-i"])
        .arg(path)
        .stdin(std::process::Stdio::null())
        .output();
    match output {
        Ok(output) => parse_clip_audio_tracks(&String::from_utf8_lossy(&output.stderr)),
        Err(_) => Vec::new(),
    }
}

fn audio_titles(tracks: &[(usize, AudioTrackKind)]) -> Vec<String> {
    tracks
        .iter()
        .map(|(_, kind)| kind.title().to_owned())
        .collect()
}

/// Cut a validated trim range out of a saved clip (stream copy).
/// Original preserved; audio track titles re-applied.
fn trim_clip_file(
    clips_dir: &std::path::Path,
    roots: &[PathBuf],
    clip_path: &str,
    trim: &TrimRange,
) -> Result<PathBuf, String> {
    let input = validated_clip_path(roots, clip_path)?;
    std::fs::create_dir_all(clips_dir).map_err(|e| e.to_string())?;
    let titles = audio_titles(&probe_audio_tracks(&input));
    let out = derived_clip_path(clips_dir, "trim");
    let result = capture::run_ffmpeg_bounded(&build_trim_args(&input, trim, &titles, &out));
    if result.is_err() {
        let _ = std::fs::remove_file(&out);
    }
    result?;
    Ok(out)
}

/// Rewrite a clip keeping only the selected audio layers (stream
/// copy remux). Returns `Ok(None)` when nothing needs dropping
/// (all selected, silent, or unrecognized tracks — never guess).
fn select_audio_tracks_file(
    clips_dir: &std::path::Path,
    roots: &[PathBuf],
    clip_path: &str,
    selection: AudioTrackSelection,
) -> Result<Option<PathBuf>, String> {
    if selection.all_selected() {
        return Ok(None);
    }
    let input = validated_clip_path(roots, clip_path)?;
    let tracks = probe_audio_tracks(&input);
    if tracks.is_empty() {
        return Ok(None);
    }
    let keep: Vec<(usize, AudioTrackKind)> = tracks
        .iter()
        .copied()
        .filter(|(_, kind)| selection.contains(*kind))
        .collect();
    if keep.len() == tracks.len() {
        return Ok(None);
    }
    std::fs::create_dir_all(clips_dir).map_err(|e| e.to_string())?;
    let out = derived_clip_path(clips_dir, "tracks");
    let result = capture::run_ffmpeg_bounded(&build_track_select_args(&input, &keep, &out));
    if result.is_err() {
        let _ = std::fs::remove_file(&out);
    }
    result?;
    Ok(Some(out))
}

/// Cut `start_secs..end_secs` out of a saved clip (stream copy,
/// ~2 s keyframe precision; see `hundy_core::build_trim_args`).
/// `duration_secs` is the clip duration the editor was given; the
/// range is validated/clamped against it, so a cut can never reach
/// past the end. The original clip is preserved; returns the new
/// clip's path.
#[tauri::command(rename_all = "snake_case")]
async fn trim_clip(
    state: State<'_, AppState>,
    clip_path: String,
    start_secs: f64,
    end_secs: f64,
    duration_secs: f64,
) -> Result<String, String> {
    let clips_dir = current_clips_dir(&state);
    let roots = clip_roots(&state);
    tauri::async_runtime::spawn_blocking(move || -> Result<String, String> {
        let trim = TrimRange {
            start_secs,
            end_secs,
        }
        .validate(duration_secs)?;
        trim_clip_file(&clips_dir, &roots, &clip_path, &trim)
            .map(|out| out.to_string_lossy().into_owned())
    })
    .await
    .map_err(|e| e.to_string())?
}

/// Embedded seal fonts, written to the burn's temp dir and
/// passed to drawtext as explicit `fontfile=` on **every**
/// attempt. Anton (OFL, converted from the bundled woff2 subset
/// to TTF — ffmpeg cannot read woff2) for score/title, DejaVu
/// Sans Mono for kicker/meta; licenses sit beside the TTFs in
/// `resources/fonts/`. This is the root fix for Dan's SUPERHOT
/// burn (2026-12-29): the old fallback dropped the fontfiles and
/// let drawtext resolve its default font through fontconfig,
/// which the bundled Windows ffmpeg has no config for — it
/// crashed with 0xc0000005 instead of burning. A real burn
/// therefore never passes `None`; if the temp write fails, the
/// OS fonts below are the fallback, and if even those are
/// missing the burn errors short instead of crashing ffmpeg.
const SEAL_DISPLAY_FONT: &[u8] = include_bytes!("../resources/fonts/Anton-Regular.ttf");
const SEAL_MONO_FONT: &[u8] = include_bytes!("../resources/fonts/DejaVuSansMono.ttf");

fn seal_fontfiles(temp_dir: &std::path::Path) -> Result<(PathBuf, PathBuf), String> {
    let display = temp_dir.join("Anton-Regular.ttf");
    let mono = temp_dir.join("DejaVuSansMono.ttf");
    let embedded = std::fs::write(&display, SEAL_DISPLAY_FONT)
        .and_then(|()| std::fs::write(&mono, SEAL_MONO_FONT));
    if embedded.is_ok() {
        return Ok((display, mono));
    }
    let system = |candidates: &[&str]| {
        candidates
            .iter()
            .map(PathBuf::from)
            .find(|path| path.exists())
    };
    let display = system(&[
        r"C:\Windows\Fonts\impact.ttf",
        r"C:\Windows\Fonts\arialbd.ttf",
        r"C:\Windows\Fonts\segoeuib.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSansCondensed-Bold.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
    ]);
    let mono = system(&[
        r"C:\Windows\Fonts\CascadiaMono.ttf",
        r"C:\Windows\Fonts\consola.ttf",
        r"C:\Windows\Fonts\cour.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf",
    ]);
    match (display, mono) {
        (Some(display), Some(mono)) => Ok((display, mono)),
        _ => Err("no usable font for the score card on this PC".to_owned()),
    }
}

/// Burn the score seal into the first seconds of a saved clip:
/// score mass, Night slab, title, date/signature meta and the
/// record barcode, bottom-left (see core `build_watermark_args`
/// for geometry/timing). Full re-encode, generous ffmpeg
/// deadline; the original clip is preserved and a failed burn
/// keeps it — the caller reports the warning, the entry stays.
///
/// `finished_at` is the entry's finished date when the caller has
/// one (the background save passes the saved entry's, which is
/// the form's date or today); anything unparseable falls back to
/// today rather than printing a guessed date. The signature is
/// Settings' "Signed by", printed as `@name`.
#[allow(clippy::too_many_arguments)]
fn burn_watermark_file(
    clips_dir: &std::path::Path,
    roots: &[PathBuf],
    settings: &Settings,
    clip_path: &str,
    game_name: &str,
    rating: f32,
    finished_at: Option<&str>,
) -> Result<PathBuf, String> {
    let rating = validate_rating(rating)?;
    let input = validated_clip_path(roots, clip_path)?;
    std::fs::create_dir_all(clips_dir).map_err(|e| e.to_string())?;
    let titles = audio_titles(&probe_audio_tracks(&input));

    // Text inputs for the filtergraph live in a private temp
    // directory, removed whatever happens below.
    let stamp = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_millis())
        .unwrap_or(0);
    let temp_dir = std::env::temp_dir().join(format!("hundy-card-{}-{stamp}", std::process::id()));
    let work = (|| -> Result<PathBuf, String> {
        std::fs::create_dir_all(&temp_dir).map_err(|e| e.to_string())?;
        let title = game_name.split_whitespace().collect::<Vec<_>>().join(" ");
        let title = if title.is_empty() {
            "Untitled game".to_owned()
        } else {
            title
        };
        let score = seal_score_text(rating);
        let score_display = if settings.language.map(|l| l.is_pt()).unwrap_or(false) {
            score.replace('.', ",")
        } else {
            score.clone()
        };
        // Entry date when it parses, today otherwise; the barcode
        // code carries the same date the meta line prints.
        let today = finished_at_or_now(None);
        let (meta, date_iso) = finished_at
            .and_then(|date| {
                let date = date.trim();
                seal_meta(date, &settings.card_author).map(|meta| (meta, date[..10].to_owned()))
            })
            .unwrap_or_else(|| {
                (
                    seal_meta(&today, &settings.card_author).unwrap_or_default(),
                    today[..10].to_owned(),
                )
            });
        let barcode_code = format!("{title}|{score}|{date_iso}");
        let display_title = seal_display_title(&title);
        let title_file = temp_dir.join("title.txt");
        let score_file = temp_dir.join("score.txt");
        let meta_file = temp_dir.join("meta.txt");
        std::fs::write(&title_file, &display_title).map_err(|e| e.to_string())?;
        std::fs::write(&score_file, &score_display).map_err(|e| e.to_string())?;
        std::fs::write(&meta_file, &meta).map_err(|e| e.to_string())?;
        let encoders = capture::available_encoders();
        let encoder = encoders
            .first()
            .copied()
            .unwrap_or(hundy_core::VideoEncoder::OpenH264);
        // Fallback attempt (Dan's SUPERHOT burn, 2026-12-29):
        // NVENC rejected the first encode ("Invalid argument /
        // Operation not permitted" — a listed-but-unusable
        // hardware session, e.g. capture already holding one),
        // and the old fallback then crashed in fontconfig
        // because it dropped the fontfiles. The retry changes
        // the encoder to software and the audio to AAC (an
        // attached clip's Opus/Vorbis cannot stream-copy into
        // MP4) and keeps the embedded fontfiles, so one retry
        // covers every known single-cause failure without the
        // fontconfig crash; the clip itself is never at risk
        // either way (original preserved, partial output removed).
        let software = encoders
            .iter()
            .copied()
            .find(|e| {
                matches!(
                    e,
                    hundy_core::VideoEncoder::X264 | hundy_core::VideoEncoder::OpenH264
                )
            })
            .unwrap_or(hundy_core::VideoEncoder::OpenH264);
        let (display_fontfile, mono_fontfile) = seal_fontfiles(&temp_dir)?;
        // Full re-encode: generous deadline scaled to the buffer
        // length (600 s at the 5-minute default, 1 h at 30 minutes),
        // since a longer clip re-encodes proportionally longer.
        let burn_timeout = 600.max(u64::from(settings.buffer_minutes) * 120);
        let attempts = [(encoder, false), (software, true)];
        let mut last_error = String::new();
        for (attempt, (attempt_encoder, audio_reencode)) in attempts.into_iter().enumerate() {
            // The fallback runs even when the first encoder was
            // already software: the audio path still differs.
            let out = derived_clip_path(clips_dir, "card");
            let card = WatermarkCard {
                title: &display_title,
                title_file: &title_file,
                score: &score_display,
                score_file: &score_file,
                is_eleven: rating >= 11.0,
                meta: &meta,
                meta_file: &meta_file,
                barcode_code: &barcode_code,
                display_fontfile: Some(&display_fontfile),
                mono_fontfile: Some(&mono_fontfile),
                duration_secs: settings.watermark_duration_secs,
                accent: settings.accent_color,
                language: settings.language.unwrap_or(AppLanguage::En),
                encoder: attempt_encoder,
                audio_titles: &titles,
                audio_reencode,
            };
            let args = build_watermark_args(&input, &card, &out);
            let result = capture::run_ffmpeg_bounded_timeout(
                &args,
                burn_timeout,
                "apply the watermark card",
            )
            .and_then(|()| {
                // Exit 0 with an empty file is still a failed card.
                match std::fs::metadata(&out) {
                    Ok(meta) if meta.len() > 0 => Ok(()),
                    _ => Err("ffmpeg produced an empty score-card clip".to_owned()),
                }
            });
            match result {
                Ok(()) => return Ok(out),
                Err(e) => {
                    let _ = std::fs::remove_file(&out);
                    last_error = if attempt == 0 {
                        format!("{} attempt: {e}", attempt_encoder.label())
                    } else {
                        format!("{last_error}; fallback attempt: {e}")
                    };
                }
            }
        }
        Err(last_error)
    })();
    let _ = std::fs::remove_dir_all(&temp_dir);
    work
}

#[tauri::command(rename_all = "snake_case")]
async fn apply_watermark(
    state: State<'_, AppState>,
    clip_path: String,
    game_name: String,
    rating: f32,
    finished_at: Option<String>,
) -> Result<String, String> {
    let clips_dir = current_clips_dir(&state);
    let roots = clip_roots(&state);
    let settings = state
        .settings
        .lock()
        .map(|store| store.get())
        .unwrap_or_default();
    tauri::async_runtime::spawn_blocking(move || -> Result<String, String> {
        burn_watermark_file(
            &clips_dir,
            &roots,
            &settings,
            &clip_path,
            &game_name,
            rating,
            finished_at.as_deref(),
        )
        .map(|out| out.to_string_lossy().into_owned())
    })
    .await
    .map_err(|e| e.to_string())?
}

/// Pending trim from the modal, applied by the background job.
#[derive(Clone, Deserialize)]
struct TrimPayload {
    start_secs: f64,
    end_secs: f64,
    duration_secs: f64,
}

/// Everything the background save job needs. The modal closes as
/// soon as this is queued; the diary entry appears immediately in
/// the processing state, trim / audio-track selection / score-card
/// burn run on a worker thread, and the entry flips to ready (or
/// failed, best clip kept) when they finish. No waiting on a
/// re-encode with the modal open.
#[derive(Clone, Deserialize)]
struct BackgroundSave {
    entry: NewEntry,
    #[serde(default)]
    trim: Option<TrimPayload>,
    #[serde(default)]
    watermark: bool,
    #[serde(default)]
    audio_tracks: AudioTrackSelection,
}

#[derive(Clone, Serialize)]
struct EntrySavedEvent {
    /// Diary entry the background job finished (or failed) on, so
    /// an open detail view can swap processing → player in place.
    entry_id: String,
    game_name: String,
    /// Final clip state: ready, or failed with the best clip kept.
    status: EntryStatus,
    /// Non-fatal problems along the way (trim/burn/track step
    /// failed; entry saved with the best clip available).
    warning: Option<String>,
}

fn finished_at_or_now(finished_at: Option<&str>) -> String {
    // Accept a plain YYYY-MM-DD from the form; anything else (or
    // nothing) falls back to now, so the diary sort stays
    // ISO-chronological.
    finished_at
        .map(str::trim)
        .filter(|d| {
            d.len() == 10
                && d.bytes().enumerate().all(|(i, b)| {
                    if i == 4 || i == 7 {
                        b == b'-'
                    } else {
                        b.is_ascii_digit()
                    }
                })
        })
        .map(str::to_owned)
        .unwrap_or_else(chrono_like_now)
}

/// Queue a diary save and return immediately. The entry is
/// inserted right away — in the processing state when there is
/// clip work to do (trim / track selection / burn), ready
/// otherwise — so it shows in the diary while the job thread
/// runs. The thread then flips it to ready with the processed
/// clip, or failed keeping the best clip available, emitting
/// `hundy://diary-changed` and `hundy://entry-saved`,
/// plus a small completion notification in the toast window
/// (unless a new modal is up). The processing state is
/// persisted: closing the app mid-job recovers the entry as
/// failed/interrupted on the next launch, never dropped.
#[tauri::command]
fn save_entry_background(
    app: tauri::AppHandle,
    state: State<'_, AppState>,
    job: BackgroundSave,
) -> Result<(), String> {
    validate_rating(job.entry.rating)?;
    if job.entry.game_name.trim().is_empty() {
        return Err("game name is empty".into());
    }
    let diary = state.diary.clone();
    let clips_dir = current_clips_dir(&state);
    let roots = clip_roots(&state);
    let settings = state
        .settings
        .lock()
        .map(|store| store.get())
        .unwrap_or_default();

    // Only claim "processing" when the worker actually has clip
    // work; a plain log (no clip, or clip with nothing to adjust)
    // lands ready immediately and no thread is spawned.
    let needs_processing = job.entry.clip_path.is_some()
        && (job.trim.is_some() || job.watermark || !job.audio_tracks.all_selected());
    let entry = DiaryEntry {
        id: String::new(),
        game_name: job.entry.game_name.clone(),
        appid: job.entry.appid,
        cover_url: job.entry.cover_url.clone(),
        banner_url: clean_banner_url(&job.entry.banner_url),
        rating: job.entry.rating,
        review: job.entry.review.clone(),
        clip_path: job.entry.clip_path.clone(),
        screenshot_path: job.entry.screenshot_path.clone(),
        finished_at: finished_at_or_now(job.entry.finished_at.as_deref()),
        status: if needs_processing {
            EntryStatus::Processing
        } else {
            EntryStatus::Ready
        },
        status_message: None,
        replay: job.entry.replay,
        favorite: false,
        favorite_position: None,
        hours_played: job.entry.hours_played,
        lists: job.entry.lists.clone(),
        updated_at: String::new(),
        deleted_at: None,
        platform: clean_platform(&job.entry.platform),
        external_media_url: clean_external_media(&job.entry.external_media_url).unwrap_or(None),
        igdb_id: clean_igdb_id(job.entry.igdb_id),
    };
    let saved = {
        let mut diary = diary.lock().map_err(|_| "diary lock poisoned")?;
        diary.add(entry)?
    };
    if let Some(clip) = &saved.clip_path {
        grant_clip_scope(&app, clip);
    }
    drop_from_wishlist(&app, &state, saved.igdb_id, saved.appid, &saved.game_name);
    // Visible in the diary from this moment, processing or not.
    let _ = app.emit("hundy://diary-changed", ());
    if !needs_processing {
        let _ = app.emit(
            "hundy://entry-saved",
            EntrySavedEvent {
                entry_id: saved.id.clone(),
                game_name: saved.game_name.clone(),
                status: EntryStatus::Ready,
                warning: None,
            },
        );
        return Ok(());
    }

    let entry_id = saved.id.clone();
    let job_entry_id = entry_id.clone();
    // The seal prints the entry's finished date (the form's date,
    // or today when the form left it blank) — the saved entry is
    // where that decision already landed.
    let job_finished_at = saved.finished_at.clone();
    let job_diary = diary.clone();
    let job_app = app.clone();
    let spawned = std::thread::Builder::new()
        .name("hundy-save-job".into())
        .spawn(move || {
            let entry_id = job_entry_id;
            let app = job_app;
            let game_name = job.entry.game_name.clone();
            let mut warnings: Vec<String> = Vec::new();
            let mut clip_path = job.entry.clip_path.clone();

            if let (Some(clip), Some(trim)) = (clip_path.clone(), job.trim.clone()) {
                let range = TrimRange {
                    start_secs: trim.start_secs,
                    end_secs: trim.end_secs,
                };
                match range
                    .validate(trim.duration_secs)
                    .and_then(|range| trim_clip_file(&clips_dir, &roots, &clip, &range))
                {
                    Ok(out) => clip_path = Some(out.to_string_lossy().into_owned()),
                    Err(e) => warnings.push(format!("trim failed, full clip kept: {e}")),
                }
            }
            if let Some(clip) = clip_path.clone() {
                match select_audio_tracks_file(&clips_dir, &roots, &clip, job.audio_tracks) {
                    Ok(Some(out)) => clip_path = Some(out.to_string_lossy().into_owned()),
                    Ok(None) => {}
                    Err(e) => warnings.push(format!("audio track selection failed: {e}")),
                }
            }
            if job.watermark {
                if let Some(clip) = clip_path.clone() {
                    match burn_watermark_file(
                        &clips_dir,
                        &roots,
                        &settings,
                        &clip,
                        &job.entry.game_name,
                        job.entry.rating,
                        Some(&job_finished_at),
                    ) {
                        Ok(out) => clip_path = Some(out.to_string_lossy().into_owned()),
                        Err(e) => {
                            warnings.push(format!("score card failed, saved without it: {e}"))
                        }
                    }
                }
            }

            // Any failed step keeps the best clip available and
            // marks the entry failed with the reason; a clean run
            // flips it to ready. Either way the entry stays.
            let (status, warning) = if warnings.is_empty() {
                (EntryStatus::Ready, None)
            } else {
                (EntryStatus::Failed, Some(warnings.join(" ")))
            };
            let updated = diary
                .lock()
                .map_err(|_| "diary lock poisoned".to_string())
                .and_then(|mut diary| {
                    diary.update_clip_state(&entry_id, clip_path.clone(), status, warning.clone())
                });
            match updated {
                Ok(_) => {
                    if let Some(clip) = &clip_path {
                        grant_clip_scope(&app, clip);
                    }
                    let _ = app.emit("hundy://diary-changed", ());
                    let _ = app.emit(
                        "hundy://entry-saved",
                        EntrySavedEvent {
                            entry_id: entry_id.clone(),
                            game_name: game_name.clone(),
                            status,
                            warning: warning.clone(),
                        },
                    );
                    let lang = app_language(&app);
                    notify_toast(
                        &app,
                        &format!(
                            "{} — {game_name}",
                            tr(lang, "Saved to diary", "Salvo no diário")
                        ),
                        warning.as_deref().unwrap_or(tr(
                            lang,
                            "Clip processed in the background.",
                            "Clipe processado em segundo plano.",
                        )),
                        warning.is_some(),
                    );
                }
                Err(e) => {
                    // Persisting the final state failed; the entry
                    // stays processing on disk and the next launch
                    // recovers it as interrupted. Say so plainly.
                    let message = format!("could not update entry after processing: {e}");
                    let _ = app.emit(
                        "hundy://entry-saved",
                        EntrySavedEvent {
                            entry_id: entry_id.clone(),
                            game_name: game_name.clone(),
                            status: EntryStatus::Failed,
                            warning: Some(message.clone()),
                        },
                    );
                    notify_toast(
                        &app,
                        &format!(
                            "{} — {game_name}",
                            tr(
                                app_language(&app),
                                "Could not finish saving",
                                "Não deu pra terminar de salvar"
                            )
                        ),
                        &message,
                        true,
                    );
                }
            }
        });
    if let Err(e) = spawned {
        // No worker, no processing: mark the entry failed right
        // away (original clip kept) instead of leaving it spinning
        // until the next launch recovers it.
        let message = format!("could not start clip processing: {e}");
        if let Ok(mut diary) = job_diary.lock() {
            let _ = diary.update_clip_state(
                &entry_id,
                saved.clip_path.clone(),
                EntryStatus::Failed,
                Some(message.clone()),
            );
        }
        let _ = app.emit("hundy://diary-changed", ());
        return Err(message);
    }
    Ok(())
}

/// Allow the asset protocol to serve a clip's folder. Diary clips
/// can live outside the home directory (custom clips folder on
/// another drive); the static scope only covers home/appdata/temp,
/// so every folder a diary clip actually lives in is granted —
/// at startup for existing entries, and whenever a new one lands.
fn grant_clip_scope(app: &tauri::AppHandle, clip_path: &str) {
    if let Some(parent) = std::path::Path::new(clip_path).parent() {
        let _ = app.asset_protocol_scope().allow_directory(parent, false);
    }
}

/// Hide the compact toast window (called by the toast itself).
#[tauri::command]
fn hide_toast(app: tauri::AppHandle) {
    if let Some(state) = app.try_state::<AppState>() {
        state.toast_open.store(false, Ordering::SeqCst);
        MODAL_UP.store(false, Ordering::SeqCst);
    }
    if let Some(toast) = app.get_webview_window("toast") {
        let _ = toast.hide();
    }
    // The update card queues while the quick-log is up and surfaces
    // after it closes (src/update.js).
    let _ = app.emit("hundy://quick-log", serde_json::json!({ "open": false }));
}

/// Toast asked for the full log form: bring the main window forward and
/// hand it the detected game + saved clip.
#[tauri::command(rename_all = "snake_case")]
fn open_log_from_toast(
    app: tauri::AppHandle,
    game: Option<RunningGame>,
    clip_path: Option<String>,
    rating: Option<f32>,
    review: Option<String>,
) {
    hide_toast(app.clone());
    show_main(&app);
    let _ = app.emit(
        "hundy://open-log",
        serde_json::json!({
            "game": game,
            "clip_path": clip_path,
            "rating": rating,
            "review": review,
        }),
    );
}

/// "Start with Windows" preference. The autostart plugin's own
/// registration (Windows Run key) is the source of truth — there is no
/// settings.json to drift out of sync with it. Off unless the user
/// turns it on from the tray or the main window.
#[tauri::command]
fn get_autostart(app: tauri::AppHandle) -> Result<bool, String> {
    app.autolaunch().is_enabled().map_err(|e| e.to_string())
}

#[tauri::command]
fn set_autostart(app: tauri::AppHandle, enabled: bool) -> Result<bool, String> {
    let now = apply_autostart(&app, enabled)?;
    let _ = app.emit("hundy://autostart-changed", now);
    Ok(now)
}

/// Apply an autostart change and mirror the resulting truth into the
/// tray check item. Returns the state the plugin reports afterwards,
/// never just the requested one.
fn apply_autostart(app: &tauri::AppHandle, enabled: bool) -> Result<bool, String> {
    let manager = app.autolaunch();
    let result = if enabled {
        manager.enable()
    } else {
        manager.disable()
    };
    result.map_err(|e| e.to_string())?;
    let now = manager.is_enabled().map_err(|e| e.to_string())?;
    if let Some(handles) = app.try_state::<TrayHandles>() {
        let _ = handles.autostart_item.set_checked(now);
    }
    Ok(now)
}

/// Startup placement of the main window (still hidden): restore
/// the geometry the user left, clamped onto a monitor that exists
/// now; with no saved geometry -- first run, or a saved position
/// that no longer makes sense (monitor unplugged) -- center on
/// the primary monitor's work area. Runs before the first show,
/// minimized autostart included, so the first summon is placed
/// too. Until this ran the window had no `center` and no memory:
/// Tauri dropped it at the OS default spot every launch (Dan,
/// 2026-12-29).
fn place_main_window(app: &tauri::AppHandle) {
    let Some(window) = app.get_webview_window("main") else {
        return;
    };
    let monitors: Vec<(i32, i32, u32, u32)> = window
        .available_monitors()
        .map(|list| list.iter().map(toast_monitor_bounds).collect())
        .unwrap_or_default();
    let saved = app
        .try_state::<AppState>()
        .and_then(|state| state.window_state.lock().ok().and_then(|slot| slot.state));
    match saved.and_then(|state| sane_window_state(state, &monitors)) {
        Some(state) => {
            let _ = window.set_size(tauri::PhysicalSize::new(state.width, state.height));
            let _ = window.set_position(tauri::PhysicalPosition::new(state.x, state.y));
            if state.maximized {
                let _ = window.maximize();
            }
        }
        None => {
            let primary = window
                .primary_monitor()
                .ok()
                .flatten()
                .map(|monitor| toast_monitor_bounds(&monitor))
                .or_else(|| monitors.first().copied());
            match (primary, window.outer_size()) {
                (Some(monitor), Ok(size)) => {
                    let (x, y) = centered_window_position(monitor, size.width, size.height);
                    let _ = window.set_position(tauri::PhysicalPosition::new(x, y));
                }
                _ => {
                    let _ = window.center();
                }
            }
        }
    }
    if let Some(state) = app.try_state::<AppState>() {
        if let Ok(mut slot) = state.window_state.lock() {
            slot.placed = true;
        }
    }
}

/// Remember where the user left the main window. Move/resize
/// events call this throttled; close-to-tray and exit force a
/// save. Maximized keeps the last unmaximized geometry under the
/// flag; minimized never overwrites anything.
fn capture_window_state(window: &tauri::Window, force: bool) {
    if window.is_minimized().unwrap_or(false) {
        return;
    }
    let Some(state) = window.try_state::<AppState>() else {
        return;
    };
    let maximized = window.is_maximized().unwrap_or(false);
    let geometry = if maximized {
        None
    } else {
        match (window.outer_position(), window.outer_size()) {
            (Ok(pos), Ok(size)) if size.width > 0 && size.height > 0 => Some(WindowState {
                x: pos.x,
                y: pos.y,
                width: size.width,
                height: size.height,
                maximized: false,
            }),
            _ => return,
        }
    };
    let to_save = {
        let Ok(mut slot) = state.window_state.lock() else {
            return;
        };
        if !slot.placed {
            return;
        }
        match (geometry, slot.state) {
            (Some(mut next), _) => {
                next.maximized = maximized;
                slot.state = Some(next);
            }
            (None, Some(mut previous)) => {
                previous.maximized = true;
                slot.state = Some(previous);
            }
            (None, None) => return,
        }
        let due = force
            || slot
                .last_saved
                .map(|at| at.elapsed() >= Duration::from_millis(500))
                .unwrap_or(true);
        if !due {
            return;
        }
        slot.last_saved = Some(Instant::now());
        slot.state
    };
    if let Some(state_to_save) = to_save {
        if let Ok(json) = serde_json::to_string_pretty(&state_to_save) {
            let path = state.data_dir.join("window-state.json");
            let temp = path.with_extension("json.tmp");
            if std::fs::write(&temp, json + "\n").is_ok() {
                let _ = std::fs::rename(&temp, &path);
            }
        }
    }
}

/// Bring the main window forward (tray click, tray menu, toast handoff).
/// The window is hidden, never destroyed, while the app lives in the
/// tray; show() also restores a minimized window on Windows.
fn show_main(app: &tauri::AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.show();
        let _ = window.set_focus();
    }
}

/// Mirror the recording state into the tray menu label + tooltip.
/// Called from the existing start/stop/status paths and the tray toggle
/// itself — event-driven, no polling. Never call while holding the
/// capture lock (this takes it).
fn refresh_tray(app: &tauri::AppHandle) {
    let running = app
        .try_state::<AppState>()
        .and_then(|state| {
            state
                .capture
                .lock()
                .ok()
                .map(|mut capture| capture.running())
        })
        .unwrap_or(false);
    let lang = app_language(app);
    if let Some(handles) = app.try_state::<TrayHandles>() {
        let _ = handles
            .open_item
            .set_text(tr(lang, "Open Hundy", "Abrir o Hundy"));
        let _ = handles.capture_item.set_text(if running {
            tr(lang, "Stop recording", "Parar de gravar")
        } else {
            tr(lang, "Start recording", "Começar a gravar")
        });
        let _ = handles.autostart_item.set_text(tr(
            lang,
            "Start with Windows",
            "Iniciar com o Windows",
        ));
        let _ = handles
            .quit_item
            .set_text(tr(lang, "Quit Hundy", "Sair do Hundy"));
    }
    if let Some(tray) = app.tray_by_id(TRAY_ID) {
        let tooltip = if running {
            let label = app
                .try_state::<AppState>()
                .map(|state| hotkey_label(&current_hotkey(&state)))
                .unwrap_or_else(|| "Ctrl+Alt+F9".to_owned());
            format!("Hundy — {} ({label})", tr(lang, "recording", "gravando"))
        } else {
            format!("Hundy — {}", tr(lang, "not recording", "sem gravar"))
        };
        let _ = tray.set_tooltip(Some(tooltip.as_str()));
    }
}

/// Tray logo animation (brand kit motion/tray-32, 16 frames at
/// 8 fps, cream on transparent -- raster, so no accent): the mark
/// loops only while Capture Game is recording, which is when the
/// tray icon carries live state; idle it is the static app icon
/// as before. One thread, event-free polling at frame rate only
/// for the icon swap; the running check is the same lock read
/// refresh_tray already does. Reduced motion lives in the
/// frontend (localStorage + OS) and cannot reach this thread, so
/// the tray loop is bounded to recording instead of always-on.
const TRAY_FRAMES: [&[u8]; 16] = [
    include_bytes!("../icons/tray-frames/00.rgba"),
    include_bytes!("../icons/tray-frames/01.rgba"),
    include_bytes!("../icons/tray-frames/02.rgba"),
    include_bytes!("../icons/tray-frames/03.rgba"),
    include_bytes!("../icons/tray-frames/04.rgba"),
    include_bytes!("../icons/tray-frames/05.rgba"),
    include_bytes!("../icons/tray-frames/06.rgba"),
    include_bytes!("../icons/tray-frames/07.rgba"),
    include_bytes!("../icons/tray-frames/08.rgba"),
    include_bytes!("../icons/tray-frames/09.rgba"),
    include_bytes!("../icons/tray-frames/10.rgba"),
    include_bytes!("../icons/tray-frames/11.rgba"),
    include_bytes!("../icons/tray-frames/12.rgba"),
    include_bytes!("../icons/tray-frames/13.rgba"),
    include_bytes!("../icons/tray-frames/14.rgba"),
    include_bytes!("../icons/tray-frames/15.rgba"),
];

fn spawn_tray_animation(app: tauri::AppHandle) {
    std::thread::spawn(move || {
        let mut frame = 0usize;
        let mut animating = false;
        loop {
            std::thread::sleep(Duration::from_millis(125));
            let running = app
                .try_state::<AppState>()
                .and_then(|state| {
                    state
                        .capture
                        .lock()
                        .ok()
                        .map(|mut capture| capture.running())
                })
                .unwrap_or(false);
            if running {
                if let Some(tray) = app.tray_by_id(TRAY_ID) {
                    let icon = tauri::image::Image::new_owned(
                        TRAY_FRAMES[frame % TRAY_FRAMES.len()].to_vec(),
                        32,
                        32,
                    );
                    let _ = tray.set_icon(Some(icon));
                }
                frame = frame.wrapping_add(1);
                animating = true;
            } else if animating {
                animating = false;
                frame = 0;
                if let Some(tray) = app.tray_by_id(TRAY_ID) {
                    if let Some(icon) = app.default_window_icon().cloned() {
                        let _ = tray.set_icon(Some(icon));
                    }
                }
            }
        }
    });
}

/// Broadcast a capture state change: tray label/tooltip plus an event so
/// the main window's capture panel stays in sync when the toggle came
/// from the tray (or vice versa).
fn publish_capture(app: &tauri::AppHandle, status: &CaptureStatus) {
    refresh_tray(app);
    let _ = app.emit("hundy://capture-changed", status.clone());
}

/// Tray menu "Start/Stop recording". ffmpeg start/stop can block
/// briefly, so it runs off the event loop like the commands do.
fn toggle_capture_from_tray(app: tauri::AppHandle) {
    std::thread::spawn(move || {
        let Some(state) = app.try_state::<AppState>() else {
            return;
        };
        let capture = state.capture.clone();
        let (mode, buffer_minutes) = capture_settings(&state);
        let status = match capture.lock() {
            Ok(mut capture) => {
                capture.game_audio_mode = mode;
                capture.set_buffer_minutes(buffer_minutes);
                let message = if capture.running() {
                    capture.stop();
                    capture.message.clone()
                } else {
                    let started = if CAPTURE_SUPPORTED {
                        capture.start()
                    } else {
                        Err(CAPTURE_UNSUPPORTED.to_owned())
                    };
                    match started {
                        Ok(()) => capture.message.clone(),
                        Err(e) => e,
                    }
                };
                let mut status = capture_status_of(&mut capture);
                status.message = message;
                status
            }
            Err(_) => capture_lock_poisoned_status(),
        };
        // Lock released above; publish_capture re-takes it via refresh.
        publish_capture(&app, &status);
    });
}

/// Tray menu "Quit Hundy": the only real exit. Stops the capture
/// buffer first so no ffmpeg child is orphaned, then exits.
fn quit_from_tray(app: tauri::AppHandle) {
    std::thread::spawn(move || {
        if let Some(state) = app.try_state::<AppState>() {
            if let Ok(mut capture) = state.capture.lock() {
                capture.stop();
            }
        }
        app.exit(0);
    });
}

/// Stop the capture buffer because the process is about to exit or
/// hand over to the updater's installer. Returns whether the buffer
/// was wanted, so a failed update can resume it.
///
/// This exists because tray Quit used to be the only path that
/// stopped capture: the updater closed the app itself and
/// `app.restart()`/exit orphaned the ffmpeg child (Windows does not
/// kill children with the parent), whose open DLL handles in the
/// install directory then failed the NSIS install with "Error
/// opening file for writing: ...\ffmpeg\avcodec-62.dll".
/// `Capture::stop` clears `wanted`, so the buffer guard cannot
/// revive ffmpeg while the installer runs.
///
/// Waits up to `wait_for_lock` for the capture lock (a clip save
/// holds it while assembling); if the lock never frees, hard-kills
/// the ffmpeg by PID instead of leaving an orphan. The NSIS
/// pre-install hook (src-tauri/windows/hooks.nsh) is the final
/// backstop for anything still holding the install directory.
fn stop_capture_for_exit(app: &tauri::AppHandle, wait_for_lock: Duration) -> bool {
    let Some(state) = app.try_state::<AppState>() else {
        return false;
    };
    let deadline = Instant::now() + wait_for_lock;
    loop {
        match state.capture.try_lock() {
            Ok(mut capture) => {
                let was_wanted = capture.wanted;
                capture.stop();
                return was_wanted;
            }
            Err(_) => {
                if Instant::now() >= deadline {
                    capture::kill_capture_ffmpeg_hard();
                    return true;
                }
                std::thread::sleep(Duration::from_millis(100));
            }
        }
    }
}

/// Undo [`stop_capture_for_exit`] after a failed update install:
/// mark the buffer wanted again and let the guard revive it on its
/// next tick. A buffer the user had explicitly stopped stays off.
fn resume_capture_after_failed_update(app: &tauri::AppHandle, was_wanted: bool) {
    if !was_wanted {
        return;
    }
    let Some(state) = app.try_state::<AppState>() else {
        return;
    };
    let status = match state.capture.lock() {
        Ok(mut capture) => {
            capture.wanted = true;
            capture_status_of(&mut capture)
        }
        Err(_) => return,
    };
    publish_capture(app, &status);
}

/// Build the system tray: Open / Start-Stop recording / Start with
/// Windows (check) / Quit. Left click opens the main window; the menu
/// is right-click only. Failure is non-fatal (logged in setup): the app
/// still works windowed, it just cannot hide to a tray that is not
/// there — close-to-tray is only wired when this succeeds.
fn build_tray(app: &tauri::AppHandle) -> tauri::Result<()> {
    let open_item = MenuItem::with_id(app, "open", "Open Hundy", true, None::<&str>)?;
    let capture_item =
        MenuItem::with_id(app, "toggle-capture", "Start recording", true, None::<&str>)?;
    let autostart_item = CheckMenuItem::with_id(
        app,
        "autostart",
        "Start with Windows",
        true,
        app.autolaunch().is_enabled().unwrap_or(false),
        None::<&str>,
    )?;
    let quit_item = MenuItem::with_id(app, "quit", "Quit Hundy", true, None::<&str>)?;
    let separator = PredefinedMenuItem::separator(app)?;
    let menu = Menu::with_items(
        app,
        &[
            &open_item,
            &capture_item,
            &autostart_item,
            &separator,
            &quit_item,
        ],
    )?;

    let mut builder = TrayIconBuilder::with_id(TRAY_ID)
        .tooltip("Hundy — not recording")
        .menu(&menu)
        .show_menu_on_left_click(false)
        .on_menu_event(|app, event| match event.id.as_ref() {
            "open" => show_main(app),
            "toggle-capture" => toggle_capture_from_tray(app.clone()),
            "autostart" => {
                // Derive the target from the plugin's truth, not the
                // check item (whose auto-toggle behavior is platform
                // detail); apply_autostart re-syncs the check either way.
                let want = !app.autolaunch().is_enabled().unwrap_or(false);
                match apply_autostart(app, want) {
                    Ok(now) => {
                        let _ = app.emit("hundy://autostart-changed", now);
                    }
                    Err(e) => eprintln!("Hundy: could not change autostart: {e}"),
                }
            }
            "quit" => quit_from_tray(app.clone()),
            _ => {}
        })
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                ..
            } = event
            {
                show_main(tray.app_handle());
            }
        });
    if let Some(icon) = app.default_window_icon() {
        builder = builder.icon(icon.clone());
    }
    builder.build(app)?;

    app.manage(TrayHandles {
        open_item,
        capture_item,
        autostart_item,
        quit_item,
    });
    refresh_tray(app);
    spawn_tray_animation(app.clone());
    Ok(())
}

/// Monitor bounds the toast stage may occupy: the work area, so
/// the fullscreen HUD stage never covers the Windows taskbar
/// (Dan, 2026-12-28: opening bottom-right made the taskbar
/// vanish). Falls back to the full monitor when the work area
/// reads empty. Physical pixels, like Monitor::size/position.
fn toast_monitor_bounds(monitor: &tauri::window::Monitor) -> (i32, i32, u32, u32) {
    let work = monitor.work_area();
    if work.size.width > 0 && work.size.height > 0 {
        (
            work.position.x,
            work.position.y,
            work.size.width,
            work.size.height,
        )
    } else {
        let size = monitor.size();
        let pos = monitor.position();
        (pos.x, pos.y, size.width, size.height)
    }
}

/// Size and position the toast window. Size/position only: never
/// shows the window and never steals focus from the game.
fn place_toast_sized(app: &tauri::AppHandle, width: f64, height: f64, position: ModalPosition) {
    let Some(toast) = app.get_webview_window("toast") else {
        return;
    };
    let _ = toast.set_size(tauri::LogicalSize::new(width, height));
    if let Ok(Some(monitor)) = toast.primary_monitor() {
        let (mx, my, mw, mh) = toast_monitor_bounds(&monitor);
        let (x, y) = modal_position_xy(
            position,
            mx,
            my,
            mw,
            mh,
            width,
            height,
            monitor.scale_factor(),
        );
        let _ = toast.set_position(tauri::PhysicalPosition::new(x, y));
    }
}

fn configured_modal_position(app: &tauri::AppHandle) -> ModalPosition {
    app.try_state::<AppState>()
        .and_then(|state| {
            state
                .settings
                .lock()
                .ok()
                .map(|store| store.get().modal_position)
        })
        .unwrap_or_default()
}

/// Size and position the toast as a transparent HUD stage over
/// the primary monitor's WORK AREA (never over the taskbar). The
/// frontend places the card by the configured modal_position
/// (the 9 grid positions), draws the rail to the
/// top and bottom of the usable area, and owns
/// click-outside-to-close; this side only guarantees the stage
/// covers the work area so the rail can reach both edges and the
/// backdrop receives the outside click. The card never steals
/// focus on show. Falls back to the old sized placement when the
/// monitor cannot be read.
fn place_toast(app: &tauri::AppHandle, expanded: bool) {
    let Some(toast) = app.get_webview_window("toast") else {
        return;
    };
    if let Ok(Some(monitor)) = toast.primary_monitor() {
        let (mx, my, mw, mh) = toast_monitor_bounds(&monitor);
        let scale = monitor.scale_factor();
        let scale = if scale.is_finite() && scale > 0.0 {
            scale
        } else {
            1.0
        };
        let _ = toast.set_size(tauri::LogicalSize::new(
            f64::from(mw) / scale,
            f64::from(mh) / scale,
        ));
        let _ = toast.set_position(tauri::PhysicalPosition::new(mx, my));
        return;
    }
    let (width, height) = if expanded {
        (TOAST_EXPANDED_WIDTH, TOAST_EXPANDED_HEIGHT)
    } else {
        (TOAST_WIDTH, TOAST_HEIGHT)
    };
    place_toast_sized(app, width, height, configured_modal_position(app));
}

/// True while the quick-log modal (not a notification) is on screen.
static MODAL_UP: AtomicBool = AtomicBool::new(false);

/// Show the Friday modal at the configured position, without
/// stealing focus from the game: show() only, never set_focus().
fn show_toast(app: &tauri::AppHandle) {
    if let Some(state) = app.try_state::<AppState>() {
        state.toast_open.store(true, Ordering::SeqCst);
    }
    MODAL_UP.store(true, Ordering::SeqCst);
    place_toast(app, false);
    if let Some(toast) = app.get_webview_window("toast") {
        let _ = toast.show();
    }
    let _ = app.emit("hundy://quick-log", serde_json::json!({ "open": true }));
}

#[derive(Clone, Serialize)]
struct NotifyEvent {
    title: String,
    body: String,
    warning: bool,
}

/// Discrete completion notification for a background save: small
/// card bottom-right, no focus steal, auto-hides in the frontend.
/// Skipped entirely while the quick-log modal is up — the
/// entry-saved event still reaches the main window.
fn notify_toast(app: &tauri::AppHandle, title: &str, body: &str, warning: bool) {
    if let Some(state) = app.try_state::<AppState>() {
        if state.toast_open.load(Ordering::SeqCst) {
            return;
        }
        state.toast_open.store(true, Ordering::SeqCst);
    }
    place_toast_sized(app, 360.0, 104.0, ModalPosition::RightBottom);
    if let Some(toast) = app.get_webview_window("toast") {
        let _ = toast.show();
    }
    let _ = app.emit(
        "hundy://notify",
        NotifyEvent {
            title: title.to_owned(),
            body: body.to_owned(),
            warning,
        },
    );
}

/// Foreground watcher for isolated game audio: while the capture
/// buffer runs in isolated mode, poll the foreground window every
/// 2 s; when a known Steam game is in front, retarget the Game
/// audio layer to its process tree. Cheap (one window query), and
/// it never blocks on the capture lock — a save in flight just
/// skips a tick. Alt-tabbing to Chrome does not retarget: only a
/// matched game does, so the layer stays on the game.
fn spawn_game_audio_watcher(app: tauri::AppHandle) {
    std::thread::Builder::new()
        .name("hundy-game-audio-watcher".into())
        .spawn(move || loop {
            std::thread::sleep(Duration::from_secs(2));
            let Some(state) = app.try_state::<AppState>() else {
                continue;
            };
            let mode = state
                .settings
                .lock()
                .map(|store| store.get().game_audio_mode)
                .unwrap_or_default();
            if mode != GameAudioMode::Isolated {
                continue;
            }
            let Some(snapshot) = running::foreground_snapshot() else {
                continue;
            };
            if snapshot.pid == 0 {
                continue;
            }
            let games = state.games.lock().map(|g| g.clone()).unwrap_or_default();
            let games = if games.is_empty() {
                let scanned = scan_games();
                if let Ok(mut cache) = state.games.lock() {
                    *cache = scanned.clone();
                }
                scanned
            } else {
                games
            };
            let Some(game) = running::match_snapshot(&games, &snapshot) else {
                continue;
            };
            if game.matched_appid.is_none() {
                continue;
            }
            if let Ok(mut capture) = state.capture.try_lock() {
                if capture.running() {
                    capture.game_audio_mode = mode;
                    capture.retarget_game_audio(snapshot.pid);
                }
            };
        })
        .ok();
}

/// Auto-update (v0.4.0): checking is automatic (the frontend checks
/// on launch, every 6 hours, and when the window regains focus after
/// an hour — src/update.js), but downloading and installing only
/// ever happen from an explicit user action in the quiet corner
/// card or Settings > About. The old blocking native dialog that
/// downloaded, installed and restarted in one step is gone.
///
/// State machine, owned here so the two surfaces can never disagree:
/// idle -> available -> downloading -> ready -> installing ->
/// (restart). A failed download returns to available; a failed
/// install returns to ready with capture resumed. Downloaded bytes
/// are persisted next to the diary (`pending-update.bin` +
/// `pending-update.json`) so "next launch" is real: after a relaunch
/// the checker finds the same version, re-attaches the bytes, and
/// the card comes back as ready without a second download. The
/// plugin verifies the minisign signature during `download()`;
/// persisted bytes are trusted as local app data (same-user
/// writable, like settings.json) and their length is checked
/// against the sidecar before reuse.
struct UpdateSlot {
    /// "idle" | "available" | "downloading" | "ready" | "installing"
    phase: &'static str,
    pending: Option<PendingUpdate>,
    /// Whether the ready bytes also exist on disk (next-launch
    /// promise). False when persisting failed: ready still works
    /// this session, the UI says so honestly.
    persisted: bool,
}

struct PendingUpdate {
    update: tauri_plugin_updater::Update,
    bytes: Option<Vec<u8>>,
}

impl Default for UpdateSlot {
    fn default() -> Self {
        Self {
            phase: "idle",
            pending: None,
            persisted: false,
        }
    }
}

/// What the frontend renders. `state` mirrors the slot phase, plus
/// "up-to-date" for a check that found nothing.
#[derive(Clone, Serialize)]
struct UpdateInfo {
    state: String,
    version: Option<String>,
    current_version: String,
    notes: Option<String>,
    persisted: bool,
}

#[derive(Clone, Serialize)]
struct UpdateProgress {
    downloaded: u64,
    total: Option<u64>,
}

#[derive(Serialize, Deserialize)]
struct PendingUpdateSidecar {
    version: String,
    bytes_len: u64,
}

fn pending_update_paths(data_dir: &std::path::Path) -> (PathBuf, PathBuf) {
    (
        data_dir.join("pending-update.bin"),
        data_dir.join("pending-update.json"),
    )
}

fn clear_persisted_update(data_dir: &std::path::Path) {
    let (bin, json) = pending_update_paths(data_dir);
    let _ = std::fs::remove_file(bin);
    let _ = std::fs::remove_file(json);
}

/// Bytes downloaded in an earlier session for exactly this version,
/// or None (and the stale files removed) when they do not match.
fn load_persisted_update(data_dir: &std::path::Path, version: &str) -> Option<Vec<u8>> {
    let (bin, json) = pending_update_paths(data_dir);
    let sidecar: Option<PendingUpdateSidecar> = std::fs::read_to_string(&json)
        .ok()
        .and_then(|text| serde_json::from_str(&text).ok());
    let Some(sidecar) = sidecar else {
        clear_persisted_update(data_dir);
        return None;
    };
    if sidecar.version != version {
        clear_persisted_update(data_dir);
        return None;
    }
    match std::fs::read(&bin) {
        Ok(bytes) if bytes.len() as u64 == sidecar.bytes_len && !bytes.is_empty() => Some(bytes),
        _ => {
            clear_persisted_update(data_dir);
            None
        }
    }
}

fn persist_update(data_dir: &std::path::Path, version: &str, bytes: &[u8]) -> bool {
    let (bin, json) = pending_update_paths(data_dir);
    let sidecar = PendingUpdateSidecar {
        version: version.to_owned(),
        bytes_len: bytes.len() as u64,
    };
    let Ok(text) = serde_json::to_string(&sidecar) else {
        return false;
    };
    // Bytes first, sidecar second: a crash between the two leaves a
    // length/version mismatch that load_persisted_update discards,
    // never a sidecar vouching for a partial installer.
    std::fs::write(&bin, bytes).is_ok() && std::fs::write(&json, text).is_ok()
}

fn update_info(slot: &UpdateSlot, state: &str) -> UpdateInfo {
    let pending = slot.pending.as_ref();
    UpdateInfo {
        state: state.to_owned(),
        version: pending.map(|p| p.update.version.clone()),
        current_version: pending
            .map(|p| p.update.current_version.clone())
            .unwrap_or_else(|| env!("CARGO_PKG_VERSION").to_owned()),
        notes: pending.and_then(|p| p.update.body.clone()),
        persisted: slot.persisted,
    }
}

/// Check only. Never downloads, never installs, never dialogs.
/// While a download/install is in flight, or an update is already
/// downloaded and waiting, this reports that state instead of
/// starting a parallel check.
#[tauri::command]
async fn check_for_updates(
    app: tauri::AppHandle,
    state: State<'_, AppState>,
) -> Result<UpdateInfo, String> {
    use tauri_plugin_updater::UpdaterExt;
    {
        let slot = state.update.lock().map_err(|_| "update lock poisoned")?;
        if matches!(slot.phase, "downloading" | "installing" | "ready") {
            return Ok(update_info(&slot, slot.phase));
        }
    }
    // Without the updater config the plugin is never registered (see
    // setup), and `app.updater()` panics instead of returning an error.
    if !app.config().plugins.0.contains_key("updater") {
        return Err("updates are not configured in this build".into());
    }
    let updater = app
        .updater()
        .map_err(|_| "updates are not configured in this build".to_string())?;
    let found = updater.check().await.map_err(|e| e.to_string())?;
    let data_dir = state.data_dir.clone();
    let mut slot = state.update.lock().map_err(|_| "update lock poisoned")?;
    // A download may have started while the check was in flight;
    // never stomp it with the checker's older news.
    if matches!(slot.phase, "downloading" | "installing" | "ready") {
        return Ok(update_info(&slot, slot.phase));
    }
    match found {
        None => {
            slot.phase = "idle";
            slot.pending = None;
            slot.persisted = false;
            // Nothing newer exists, so any persisted installer is
            // for a version we already run (or older): stale.
            clear_persisted_update(&data_dir);
            Ok(update_info(&slot, "up-to-date"))
        }
        Some(update) => {
            let bytes = load_persisted_update(&data_dir, &update.version);
            slot.persisted = bytes.is_some();
            slot.phase = if bytes.is_some() {
                "ready"
            } else {
                "available"
            };
            slot.pending = Some(PendingUpdate { update, bytes });
            Ok(update_info(&slot, slot.phase))
        }
    }
}

/// Download the pending update. User action only — the frontend
/// calls this from the card / About button, never on a timer.
/// Progress rides `hundy://update-progress` (throttled to whole
/// percent changes; the plugin's chunk callback is the real count,
/// and `total` is None when the server sends no content length).
#[tauri::command]
async fn download_update(
    app: tauri::AppHandle,
    state: State<'_, AppState>,
) -> Result<UpdateInfo, String> {
    let update = {
        let mut slot = state.update.lock().map_err(|_| "update lock poisoned")?;
        match slot.phase {
            "ready" => return Ok(update_info(&slot, "ready")),
            "available" => {}
            _ => return Err("no update is waiting to download".to_string()),
        }
        slot.phase = "downloading";
        slot.pending
            .as_ref()
            .map(|p| p.update.clone())
            .ok_or_else(|| "no update is waiting to download".to_string())?
    };
    let mut downloaded: u64 = 0;
    let mut last_percent: i64 = -1;
    let app_for_progress = app.clone();
    let result = update
        .download(
            |chunk_length, content_length| {
                downloaded += chunk_length as u64;
                let percent = match content_length {
                    Some(total) if total > 0 => ((downloaded.min(total) * 100) / total) as i64,
                    _ => -1,
                };
                // Whole-percent steps (or every chunk when the
                // total is unknown, so the MB readout still moves).
                if percent != last_percent || percent < 0 {
                    last_percent = percent;
                    let _ = app_for_progress.emit(
                        "hundy://update-progress",
                        UpdateProgress {
                            downloaded,
                            total: content_length,
                        },
                    );
                }
            },
            || {},
        )
        .await;
    let data_dir = state.data_dir.clone();
    let mut slot = state.update.lock().map_err(|_| "update lock poisoned")?;
    match result {
        Ok(bytes) => {
            let version = update.version.clone();
            slot.persisted = persist_update(&data_dir, &version, &bytes);
            slot.phase = "ready";
            if let Some(pending) = slot.pending.as_mut() {
                pending.bytes = Some(bytes);
            }
            Ok(update_info(&slot, "ready"))
        }
        Err(e) => {
            // Nothing was installed; the offer stands for a retry.
            slot.phase = "available";
            Err(e.to_string())
        }
    }
}

/// Install the downloaded update and restart. User action only.
/// Capture stops first (see stop_capture_for_exit) and resumes if
/// the install fails, so a failed update never leaves recording
/// silently off.
#[tauri::command]
async fn install_update(app: tauri::AppHandle, state: State<'_, AppState>) -> Result<(), String> {
    let (update, bytes) = {
        let mut slot = state.update.lock().map_err(|_| "update lock poisoned")?;
        if slot.phase != "ready" {
            return Err("no downloaded update is ready to install".to_string());
        }
        let pending = slot
            .pending
            .as_ref()
            .ok_or_else(|| "no downloaded update is ready to install".to_string())?;
        let bytes = pending
            .bytes
            .clone()
            .ok_or_else(|| "the downloaded update is missing; download it again".to_string())?;
        let update = pending.update.clone();
        slot.phase = "installing";
        (update, bytes)
    };
    // Stop capture BEFORE the installer runs: the buffer's ffmpeg
    // holds the bundled DLLs in the install directory open, and the
    // installer closing/restarting the app does not kill that child
    // (see stop_capture_for_exit). Generous lock wait so an
    // in-flight clip save can finish first.
    let app_for_stop = app.clone();
    let was_wanted = tauri::async_runtime::spawn_blocking(move || {
        stop_capture_for_exit(&app_for_stop, Duration::from_secs(20))
    })
    .await
    .unwrap_or(false);
    match update.install(&bytes) {
        Ok(()) => {
            clear_persisted_update(&state.data_dir);
            app.restart();
        }
        Err(e) => {
            if let Ok(mut slot) = state.update.lock() {
                slot.phase = "ready";
            }
            let app_for_resume = app.clone();
            let _ = tauri::async_runtime::spawn_blocking(move || {
                resume_capture_after_failed_update(&app_for_resume, was_wanted)
            })
            .await;
            Err(e.to_string())
        }
    }
}

/// Starts the buffer with the app, then every 5 s prunes the ring and
/// revives a dead ffmpeg. Never publishes while holding the lock.
fn spawn_buffer_guard(app: tauri::AppHandle) {
    std::thread::spawn(move || {
        // Ticks until the next start/revive attempt after a failure, so a
        // missing ffmpeg is retried every ~30 s, not every tick.
        let mut retry_in: u32 = 0;
        let mut first = true;
        let mut warned = false;
        loop {
            if !first {
                std::thread::sleep(Duration::from_secs(5));
            }
            first = false;
            let Some(state) = app.try_state::<AppState>() else {
                continue;
            };
            let (mode, buffer_minutes) = capture_settings(&state);
            let status = match state.capture.try_lock() {
                Ok(mut capture) => {
                    capture.game_audio_mode = mode;
                    capture.set_buffer_minutes(buffer_minutes);
                    capture.prune();
                    // Covers the initial auto-start and reviving a dead
                    // ffmpeg alike: both are "wanted but not running".
                    // An explicit stop clears `wanted`, so the guard
                    // never fights the user. A busy lock just defers
                    // the attempt to the next tick.
                    let changed = if capture.wanted && !capture.running() {
                        if retry_in > 0 {
                            retry_in -= 1;
                            false
                        } else {
                            let tried = capture.revive();
                            if tried && !capture.running() {
                                retry_in = 6;
                            }
                            tried
                        }
                    } else {
                        retry_in = 0;
                        false
                    };
                    changed.then(|| capture_status_of(&mut capture))
                }
                Err(_) => None,
            };
            if let Some(status) = status {
                publish_capture(&app, &status);
                if status.running {
                    warned = false;
                } else if !warned {
                    warned = true;
                    let lang = app_language(&app);
                    notify_toast(
                        &app,
                        tr(lang, "Not recording", "Sem gravar"),
                        tr(
                            lang,
                            "Capture Game stopped recording. Open Hundy to see why.",
                            "A captura parou de gravar. Abra o Hundy pra ver o motivo.",
                        ),
                        true,
                    );
                }
            }
        }
    });
}

/// RFC3339-ish UTC timestamp without a date crate: seconds since epoch are
/// converted with the civil-from-days algorithm. The diary only needs a
/// sortable, human-readable date.
fn chrono_like_now() -> String {
    let secs = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_secs() as i64)
        .unwrap_or(0);
    let days = secs.div_euclid(86_400);
    let tod = secs.rem_euclid(86_400);
    let (y, m, d) = civil_from_days(days);
    format!(
        "{y:04}-{m:02}-{d:02}T{:02}:{:02}:{:02}Z",
        tod / 3600,
        (tod % 3600) / 60,
        tod % 60
    )
}

fn civil_from_days(z: i64) -> (i64, u32, u32) {
    // Howard Hinnant's algorithm, days since 1970-01-01.
    let z = z + 719_468;
    let era = z.div_euclid(146_097);
    let doe = z.rem_euclid(146_097);
    let yoe = (doe - doe / 1460 + doe / 36_524 - doe / 146_096) / 365;
    let y = yoe + era * 400;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let d = (doy - (153 * mp + 2) / 5 + 1) as u32;
    let m = if mp < 10 { mp + 3 } else { mp - 9 } as u32;
    (if m <= 2 { y + 1 } else { y }, m, d)
}

/// Bundle identifier from tauri.conf.json; Tauri's app_data_dir is
/// `<data base>/<identifier>`, replicated here so AppState can be
/// built and managed BEFORE the builder runs. Managing state only in
/// `setup` raced the webview: config windows load their JS and invoke
/// commands (get_settings first) before setup finishes, which failed
/// with "state not managed for field `state`".
const APP_IDENTIFIER: &str = "dev.dannyahia.hundy";

fn env_data_dir() -> PathBuf {
    #[cfg(target_os = "windows")]
    {
        if let Ok(appdata) = std::env::var("APPDATA") {
            return PathBuf::from(appdata).join(APP_IDENTIFIER);
        }
    }
    #[cfg(target_os = "macos")]
    {
        if let Ok(home) = std::env::var("HOME") {
            return PathBuf::from(home)
                .join("Library/Application Support")
                .join(APP_IDENTIFIER);
        }
    }
    #[cfg(not(any(target_os = "windows", target_os = "macos")))]
    {
        if let Ok(xdg) = std::env::var("XDG_DATA_HOME") {
            if !xdg.is_empty() {
                return PathBuf::from(xdg).join(APP_IDENTIFIER);
            }
        }
        if let Ok(home) = std::env::var("HOME") {
            return PathBuf::from(home)
                .join(".local/share")
                .join(APP_IDENTIFIER);
        }
    }
    PathBuf::from(".hundy")
}

fn env_video_dir() -> Option<PathBuf> {
    #[cfg(target_os = "windows")]
    {
        std::env::var("USERPROFILE")
            .ok()
            .map(|home| PathBuf::from(home).join("Videos"))
    }
    #[cfg(target_os = "macos")]
    {
        std::env::var("HOME")
            .ok()
            .map(|home| PathBuf::from(home).join("Movies"))
    }
    #[cfg(not(any(target_os = "windows", target_os = "macos")))]
    {
        std::env::var("XDG_VIDEOS_DIR")
            .ok()
            .filter(|dir| !dir.is_empty())
            .map(PathBuf::from)
            .or_else(|| {
                std::env::var("HOME")
                    .ok()
                    .map(|home| PathBuf::from(home).join("Videos"))
            })
    }
}

pub fn run() {
    // Build and manage AppState up front, before any window exists,
    // so the first invoke from the frontend can never race setup.
    // setup() later reconciles the clips folder with Tauri's known
    // folders (redirected Videos) and grants asset-protocol scope.
    let data_dir = env_data_dir();
    std::fs::create_dir_all(&data_dir).ok();
    let diary_path = data_dir.join("diary.json");
    let mut diary_warning: Option<String> = None;
    let mut diary = DiaryStore::open(&diary_path).unwrap_or_else(|e| {
        // Only a parse error is safe to set aside; never overwrite data.
        assert!(e.starts_with("failed to parse"), "{e}");
        let stamp = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .map(|d| d.as_secs())
            .unwrap_or_default();
        let backup = data_dir.join(format!("diary.corrupt-{stamp}.json"));
        std::fs::rename(&diary_path, &backup).expect("back up corrupt diary");
        diary_warning = Some(format!(
            "Your diary file could not be read. A copy was kept at {}",
            backup.display()
        ));
        DiaryStore::open(&diary_path).expect("new diary")
    });
    // A previous run may have closed mid-processing: those entries
    // become failed/interrupted with their original clip kept,
    // instead of spinning in the diary forever.
    let _ = diary.recover_interrupted();
    // Want-to-play list, its own file next to the diary. A corrupt
    // wishlist must not kill the app (the diary is the record that
    // matters); fall back to an empty list on a side file rather
    // than overwriting whatever is there.
    let wishlist = WishlistStore::open(&data_dir.join("wishlist.json")).unwrap_or_else(|e| {
        eprintln!("Hundy: could not open wishlist.json ({e}); starting with an empty list");
        WishlistStore::open(
            &data_dir.join(format!("wishlist-recovered-{}.json", std::process::id())),
        )
        .expect("empty wishlist")
    });
    let settings_store = SettingsStore::open(&data_dir.join("settings.json"));
    // Saved main-window geometry; missing/corrupt means first run
    // (center on the primary monitor in setup).
    let saved_window_state = std::fs::read_to_string(data_dir.join("window-state.json"))
        .ok()
        .and_then(|contents| serde_json::from_str::<WindowState>(&contents).ok());
    let legacy_clips_dir = data_dir.join("clips");
    let clips_dir = resolve_clips_dir(
        settings_store.get().clips_dir.as_deref(),
        env_video_dir().as_deref(),
        &data_dir,
    );
    std::fs::create_dir_all(&clips_dir).ok();
    let initial_buffer_minutes = settings_store.get().buffer_minutes;
    let initial_hotkey = settings_store.get().hotkey;
    let settings_arc = Arc::new(Mutex::new(settings_store));
    let clips_arc = Arc::new(Mutex::new(clips_dir.clone()));
    let mut capture = Capture::new(data_dir.join("ring"), clips_dir);
    capture.set_buffer_minutes(initial_buffer_minutes);
    let capture_arc = Arc::new(Mutex::new(capture));
    let setup_settings = settings_arc.clone();
    let setup_clips = clips_arc.clone();
    let setup_capture = capture_arc.clone();
    let setup_data_dir = data_dir.clone();
    let setup_legacy_clips_dir = legacy_clips_dir.clone();
    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            show_main(app);
        }))
        .manage(AppState {
            diary: Arc::new(Mutex::new(diary)),
            wishlist: Arc::new(Mutex::new(wishlist)),
            capture: capture_arc,
            settings: settings_arc,
            clips_dir: clips_arc,
            legacy_clips_dir,
            data_dir,
            games: Arc::new(Mutex::new(Vec::new())),
            popular_cache: Arc::new(Mutex::new(None)),
            cover_cache: Arc::new(Mutex::new(HashMap::new())),
            store_page_cache: Arc::new(Mutex::new(HashMap::new())),
            igdb_token: Arc::new(Mutex::new(None)),
            saving_clip: Arc::new(AtomicBool::new(false)),
            toast_open: Arc::new(AtomicBool::new(false)),
            current_hotkey: Arc::new(Mutex::new(initial_hotkey)),
            update: Arc::new(Mutex::new(UpdateSlot::default())),
            window_state: Arc::new(Mutex::new(WindowStateSlot {
                state: saved_window_state,
                placed: false,
                last_saved: None,
            })),
        })
        .plugin(tauri_plugin_dialog::init())
        // Registered with --minimized: when Windows autostarts Hundy
        // it comes up in the tray only (see setup). Enabling/disabling is
        // the user's call from the tray menu or the main window; nothing
        // here turns it on by itself.
        .plugin(tauri_plugin_autostart::init(
            tauri_plugin_autostart::MacosLauncher::LaunchAgent,
            Some(vec!["--minimized"]),
        ))
        .on_window_event(|window, event| {
            // Close-to-tray: the main window hides instead of closing so
            // the hotkey, capture buffer and tray keep living in the
            // background. Real quit is the tray menu's Quit. If the tray
            // failed to build there is nowhere to hide to, so the close
            // goes through normally instead of stranding a hidden app.
            if window.label() == "main" {
                match event {
                    tauri::WindowEvent::Moved(_) | tauri::WindowEvent::Resized(_) => {
                        capture_window_state(window, false);
                    }
                    tauri::WindowEvent::CloseRequested { .. } => {
                        capture_window_state(window, true);
                    }
                    _ => {}
                }
            }
            if window.label() == "main" && window.try_state::<TrayHandles>().is_some() {
                if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                    api.prevent_close();
                    let _ = window.hide();
                }
            }
            // The toast is a singleton the hotkey flow reuses for the
            // app's whole life (show_toast/hide_toast/resize_toast all
            // look it up by label and no-op when it is gone). Letting
            // it actually close (Alt+F4 while it has focus) would
            // silently kill every future quick-log modal until
            // restart, so close means hide, exactly like hide_toast.
            if window.label() == "toast" {
                if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                    api.prevent_close();
                    let _ = window.hide();
                    // Close-as-hide must clear the modal flags too,
                    // or the hotkey and the update queue would think
                    // the quick-log is up forever.
                    if let Some(state) = window.try_state::<AppState>() {
                        state.toast_open.store(false, Ordering::SeqCst);
                    }
                    MODAL_UP.store(false, Ordering::SeqCst);
                    let _ = window.emit("hundy://quick-log", serde_json::json!({ "open": false }));
                }
            }
        })
        .plugin(
            tauri_plugin_global_shortcut::Builder::new()
                .with_handler(|app, shortcut, event| {
                    if event.state != ShortcutState::Pressed {
                        return;
                    }
                    let expected = app
                        .try_state::<AppState>()
                        .and_then(|state| parse_shortcut(&current_hotkey(&state)));
                    if expected.as_ref() != Some(shortcut) {
                        return;
                    }
                    // Snapshot the foreground window NOW, synchronously and
                    // cheaply, before any Hundy window appears. All
                    // heavy work (library scan, matching, ffmpeg concat)
                    // runs on a background thread: doing it here, on the
                    // event loop, is what froze the app on the hotkey.
                    if MODAL_UP.load(Ordering::SeqCst) {
                        if let Some(toast) = app.get_webview_window("toast") {
                            let _ = toast.set_focus();
                            let _ = app.emit("hundy://focus", ());
                        }
                        return;
                    }
                    let snapshot = running::foreground_snapshot();
                    let state = app.state::<AppState>();
                    if state.saving_clip.swap(true, Ordering::SeqCst) {
                        return; // a save is already in flight
                    }
                    let games_cache = state.games.clone();
                    let capture = state.capture.clone();
                    let saving = state.saving_clip.clone();
                    let app = app.clone();
                    std::thread::spawn(move || {
                        let games = games_cache.lock().map(|g| g.clone()).unwrap_or_default();
                        let games = if games.is_empty() {
                            scan_games()
                        } else {
                            games
                        };
                        let game = snapshot
                            .as_ref()
                            .and_then(|snap| running::match_snapshot(&games, snap));
                        show_toast(&app);
                        let _ = app.emit(
                            "hundy://clip-saving",
                            ClipEvent {
                                game: game.clone(),
                                clip_path: None,
                                duration_secs: None,
                                error: None,
                            },
                        );
                        let result = capture
                            .lock()
                            .map_err(|_| "capture lock poisoned".to_string())
                            .and_then(|mut c| c.save_clip());
                        saving.store(false, Ordering::SeqCst);
                        let event = match result {
                            Ok(Some((path, duration_secs))) => ClipEvent {
                                game,
                                clip_path: Some(path.to_string_lossy().into_owned()),
                                duration_secs: Some(duration_secs),
                                error: None,
                            },
                            Ok(None) => ClipEvent {
                                game,
                                clip_path: None,
                                duration_secs: None,
                                error: Some("No clip saved — is Capture Game recording?".into()),
                            },
                            Err(e) => ClipEvent {
                                game,
                                clip_path: None,
                                duration_secs: None,
                                error: Some(e),
                            },
                        };
                        show_toast(&app);
                        let _ = app.emit("hundy://clip-saved", event);
                    });
                })
                .build(),
        )
        .setup(move |app| {
            if app.config().plugins.0.contains_key("updater") {
                app.handle()
                    .plugin(tauri_plugin_updater::Builder::new().build())?;
                // No startup dialog and no Rust-side check: the
                // frontend checks on launch and surfaces the quiet
                // card when idle (src/update.js). Builds without
                // the updater config simply report "not configured"
                // to a manual check.
            }
            if let Some(message) = diary_warning.take() {
                use tauri_plugin_dialog::DialogExt;
                app.dialog().message(message).title("Hundy").show(|_| {});
            }
            // AppState is already managed (see run()); here we only
            // reconcile the default clips folder with Tauri's known
            // folders, which honor a redirected Videos directory
            // that the pre-builder env lookup cannot see. A folder
            // picked in Settings is never overridden.
            let picked = setup_settings
                .lock()
                .ok()
                .and_then(|store| store.get().clips_dir.clone());
            if picked.is_none() {
                let resolved = resolve_clips_dir(
                    None,
                    app.path().video_dir().ok().as_deref(),
                    &setup_data_dir,
                );
                if let Ok(mut current) = setup_clips.lock() {
                    if *current != resolved {
                        std::fs::create_dir_all(&resolved).ok();
                        if let Ok(mut capture) = setup_capture.lock() {
                            capture.clips_dir = resolved.clone();
                        }
                        *current = resolved;
                    }
                }
            }
            if let Ok(current) = setup_clips.lock() {
                let _ = app
                    .asset_protocol_scope()
                    .allow_directory(current.as_path(), false);
            }
            let _ = app
                .asset_protocol_scope()
                .allow_directory(&setup_legacy_clips_dir, false);
            // Local Steam cover art lives outside $HOME (Program Files);
            // recursive because newer clients use hash subfolders.
            for root in default_steam_roots() {
                let _ = app
                    .asset_protocol_scope()
                    .allow_directory(root.join("appcache").join("librarycache"), true);
            }
            // Diary clips saved under a previously picked clips folder
            // (outside $HOME, no longer the current folder) must keep
            // playing after a restart: the runtime allow_directory in
            // set_settings does not persist, and the conf scope only
            // covers $HOME/$APPDATA/$TEMP. Grant each diary clip's
            // parent folder (non-recursive; clips are flat files).
            if let Some(state) = app.try_state::<AppState>() {
                if let Ok(diary) = state.diary.lock() {
                    let mut parents: Vec<PathBuf> = diary
                        .entries()
                        .iter()
                        .flat_map(|entry| {
                            [entry.clip_path.as_deref(), entry.screenshot_path.as_deref()]
                        })
                        .flatten()
                        .filter_map(|clip| {
                            std::path::Path::new(clip).parent().map(|p| p.to_path_buf())
                        })
                        .collect();
                    parents.sort();
                    parents.dedup();
                    for parent in parents {
                        let _ = app.asset_protocol_scope().allow_directory(&parent, false);
                    }
                }
            }
            // Registration failure (shortcut taken by another app) must not
            // kill the app; the log button still works.
            let startup_hotkey = app
                .try_state::<AppState>()
                .map(|state| current_hotkey(&state))
                .unwrap_or_else(|| "ctrl+alt+f9".to_owned());
            if let Some(shortcut) = parse_shortcut(&startup_hotkey).filter(|_| CAPTURE_SUPPORTED) {
                if let Err(e) = app.global_shortcut().register(shortcut) {
                    eprintln!(
                        "Hundy: could not register {}: {e}",
                        hotkey_label(&startup_hotkey)
                    );
                }
            }
            // System tray: Hundy is a background app now. Failure
            // must not kill it either — it just runs windowed, and
            // close-to-tray stays off (see on_window_event).
            if let Err(e) = build_tray(app.handle()) {
                eprintln!("Hundy: could not create the system tray icon: {e}");
            }
            // Isolated game audio follows the foreground game.
            if CAPTURE_SUPPORTED {
                spawn_game_audio_watcher(app.handle().clone());
                spawn_buffer_guard(app.handle().clone());
            }
            // The main window starts hidden in tauri.conf.json so an
            // autostarted (--minimized) launch never flashes it; a
            // normal launch shows it here. If the tray failed, always
            // show — a hidden app with no tray would be unreachable.
            place_main_window(app.handle());
            let minimized = std::env::args().any(|arg| arg == "--minimized");
            if !minimized || app.try_state::<TrayHandles>().is_none() {
                show_main(app.handle());
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            list_installed_games,
            steam_playtime_hours,
            search_store_games,
            igdb_search,
            store_page,
            oauth_loopback,
            prepare_share_clip,
            popular_store_games,
            get_running_game,
            list_entries,
            add_entry,
            delete_entry,
            update_entry,
            attach_clip_file,
            capture_screenshot,
            attach_screenshot_file,
            list_wishlist,
            sync_snapshot,
            apply_sync,
            add_to_wishlist,
            remove_from_wishlist,
            set_favorite,
            reorder_favorites,
            set_wishlist_status,
            start_capture,
            stop_capture,
            capture_status,
            platform_info,
            save_clip,
            get_settings,
            set_settings,
            suspend_hotkey,
            resume_hotkey,
            get_clips_dir,
            pick_clips_dir,
            app_version,
            open_clips_dir,
            clips_storage_usage,
            check_for_updates,
            download_update,
            install_update,
            resize_toast,
            trim_clip,
            apply_watermark,
            save_entry_background,
            hide_toast,
            open_log_from_toast,
            get_autostart,
            set_autostart
        ])
        .build(tauri::generate_context!())
        .expect("error while building Hundy")
        .run(|app, event| {
            // Every exit path stops capture, not just tray Quit:
            // app.exit, app.restart (updater) and last-window-close
            // all land here, and none of them kills the ffmpeg
            // child on Windows. An orphaned ffmpeg holds the
            // bundled DLLs in the install directory open and breaks
            // the next install. Short lock wait: exit must not hang
            // behind a clip save; the hard-kill fallback and the
            // NSIS pre-install hook cover that case.
            if matches!(
                event,
                tauri::RunEvent::ExitRequested { .. } | tauri::RunEvent::Exit
            ) {
                if let Some(window) = app.get_webview_window("main") {
                    // get_webview_window returns a WebviewWindow
                    // (Window + Webview); capture_window_state takes
                    // the plain &Window the window-event path gets.
                    // AsRef<Webview> -> Webview::window() is the
                    // Tauri 2 bridge between the two (no Deref or
                    // AsRef<Window> exists on WebviewWindow).
                    let webview: &tauri::Webview = window.as_ref();
                    capture_window_state(&webview.window(), true);
                }
                stop_capture_for_exit(app, Duration::from_millis(250));
            }
        });
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn civil_dates() {
        assert_eq!(civil_from_days(0), (1970, 1, 1));
        assert_eq!(civil_from_days(20_000), (2024, 10, 4));
    }

    fn temp_dir(name: &str) -> PathBuf {
        static COUNTER: std::sync::atomic::AtomicU64 = std::sync::atomic::AtomicU64::new(0);
        let dir = std::env::temp_dir().join(format!(
            "hundy-shell-test-{name}-{}-{}",
            std::process::id(),
            COUNTER.fetch_add(1, Ordering::SeqCst)
        ));
        std::fs::create_dir_all(&dir).expect("create temp dir");
        dir
    }

    #[test]
    fn attach_clip_copies_uniquely_and_validates() {
        let tmp = temp_dir("attach");
        let clips = tmp.join("clips");
        let source = tmp.join("My Ending.MP4");
        std::fs::write(&source, b"fake-video-bytes").expect("write source");

        let first = attach_clip_file_to(&clips, source.to_str().unwrap()).expect("attach first");
        assert!(first.starts_with(&clips));
        assert!(first
            .file_name()
            .unwrap()
            .to_string_lossy()
            .starts_with("attached-My-Ending-"));
        assert_eq!(std::fs::read(&first).unwrap(), b"fake-video-bytes");
        // Source is copied, never moved.
        assert!(source.exists());

        // Attaching again never overwrites: a second unique file.
        let second = attach_clip_file_to(&clips, source.to_str().unwrap()).expect("attach second");
        assert_ne!(first, second);
        assert_eq!(std::fs::read(&first).unwrap(), b"fake-video-bytes");

        // The attached clip passes the same roots validation
        // update_entry applies.
        let roots = vec![clips.clone()];
        assert!(validated_clip_path(&roots, first.to_str().unwrap()).is_ok());
        assert!(validated_clip_path(&roots, source.to_str().unwrap()).is_err());

        // Rejections: wrong extension, missing file, empty file,
        // and over the declared 4 GiB cap (sparse, so no real I/O).
        let text = tmp.join("notes.txt");
        std::fs::write(&text, b"nope").unwrap();
        assert!(attach_clip_file_to(&clips, text.to_str().unwrap()).is_err());
        assert!(attach_clip_file_to(&clips, tmp.join("missing.mp4").to_str().unwrap()).is_err());
        let empty = tmp.join("empty.mkv");
        std::fs::write(&empty, b"").unwrap();
        assert!(attach_clip_file_to(&clips, empty.to_str().unwrap()).is_err());
        let huge = tmp.join("huge.webm");
        let file = std::fs::File::create(&huge).unwrap();
        file.set_len(ATTACH_CLIP_MAX_BYTES + 1).unwrap();
        drop(file);
        let err = attach_clip_file_to(&clips, huge.to_str().unwrap()).expect_err("over cap");
        assert!(err.contains("too large"), "{err}");

        let _ = std::fs::remove_dir_all(&tmp);
    }
}
