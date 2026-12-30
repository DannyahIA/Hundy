//! Portable core logic for Hundy, a local Letterboxd-style game diary.
//!
//! This crate deliberately contains no platform UI, process, or media code.
//! The Tauri shell consumes it for four jobs:
//!
//! * discovering installed Steam games by parsing `libraryfolders.vdf` and
//!   `appmanifest_*.acf` files (Valve KeyValues text format, parsed here
//!   with a small hand-written parser — no external VDF crate);
//! * storing diary entries (numeric 0–10 rating with one decimal place,
//!   review, optional clip) in a single JSON file;
//! * planning which capture-ring segments make up a "save the last N
//!   seconds" clip and which segments can be pruned (pure logic; running
//!   ffmpeg is the shell's job);
//! * matching a running process / window title back to an installed game;
//! * parsing Steam storefront search results, so any game in the catalog
//!   can be logged even when it is not installed (the HTTP request itself
//!   is the shell's job; parsing here is pure and fixture-tested).
//!
//! Everything here is deterministic and unit-tested with inline fixtures,
//! so the same code runs on the Windows target and on any dev machine.

use std::collections::{HashMap, HashSet};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicU64, Ordering};
use std::time::{SystemTime, UNIX_EPOCH};

use serde::{Deserialize, Serialize};

// ---------------------------------------------------------------------------
// Steam library discovery
// ---------------------------------------------------------------------------

/// A game installed in one of the user's Steam libraries.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct InstalledGame {
    /// Steam application id.
    pub appid: u32,
    /// Display name from the app manifest.
    pub name: String,
    /// Full path to the game's install directory
    /// (`<library>/steamapps/common/<installdir>`).
    pub install_dir: String,
    /// Path of the Steam library that contains this game.
    pub library_path: String,
    /// Public Steam CDN cover art URL (see [`cover_url`]).
    pub cover_url: String,
    /// Ordered cover-art candidates to try in the UI (see [`cover_urls`]).
    /// Older serialized payloads without this field deserialize as empty.
    #[serde(default)]
    pub cover_urls: Vec<String>,
}

/// Cover-art file names, best first: portrait library capsule (retina,
/// then plain), then the landscape fallbacks.
const COVER_FILES: [&str; 5] = [
    "library_600x900_2x.jpg",
    "library_600x900.jpg",
    "header.jpg",
    "capsule_616x353.jpg",
    "capsule_231x87.jpg",
];

/// Base URL of the current Steam asset host for `appid` (no trailing
/// slash). Storefront payloads (`tiny_image`, `large_capsule_image`)
/// point here. Newer games' assets live under a per-asset hash
/// subfolder (`…/apps/<appid>/<hash>/capsule_231x87.jpg`, each asset
/// with its own hash), so no canonical path under this base exists for
/// them at all — Resident Evil Requiem (appid 3764200) 404s on every
/// guessed file here and on the legacy host. For those games only the
/// exact payload URL is real art; see [`store_cover`].
fn cover_base_new(appid: u32) -> String {
    format!("https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/{appid}")
}

/// Base URL of the legacy Steam CDN host for `appid`. Older games may
/// only have art here, so it stays in the chain as the second host.
fn cover_base_legacy(appid: u32) -> String {
    format!("https://cdn.cloudflare.steamstatic.com/steam/apps/{appid}")
}

/// Public Steam CDN cover art for `appid` (portrait 600x900 library
/// capsule, current asset host — see [`cover_base_new`]).
///
/// Uses the keyless public CDN, so no Steam Web API key is needed. Games
/// without a library capsule will simply 404; the shell should fall back
/// through [`cover_urls`] and finally to a placeholder in that case.
pub fn cover_url(appid: u32) -> String {
    format!("{}/library_600x900.jpg", cover_base_new(appid))
}

/// Ordered cover-art candidates for `appid`, best first.
///
/// Not every game has the portrait library capsule — older titles, tools
/// and some indie releases only ship landscape art, and a few ship
/// nothing at the canonical paths. Candidates interleave the two asset
/// hosts per file (current host first, legacy second) so a portrait
/// capsule on either host always beats landscape art on the other. The
/// UI walks this chain on image error and finally falls back to a
/// designed placeholder, so a cover is never a broken-image square.
/// Landscape candidates are center-cropped by CSS into the portrait
/// card.
pub fn cover_urls(appid: u32) -> Vec<String> {
    cover_urls_from_bases(appid, None)
}

/// [`cover_urls`] with an extra asset base derived from a storefront
/// payload image URL (see [`cover_base_from_image_url`]). The payload
/// base is tried first per file: it is the host Steam itself just
/// handed us for this game, so it is the most likely to carry the
/// portrait capsule too — and if Steam migrates hosts again, the chain
/// follows the payload instead of rotting.
fn cover_urls_from_bases(appid: u32, payload_base: Option<&str>) -> Vec<String> {
    let mut bases: Vec<String> = Vec::new();
    if let Some(base) = payload_base {
        bases.push(base.to_owned());
    }
    for base in [cover_base_new(appid), cover_base_legacy(appid)] {
        if !bases.contains(&base) {
            bases.push(base);
        }
    }
    let mut urls: Vec<String> = Vec::new();
    for file in COVER_FILES {
        for base in &bases {
            let url = format!("{base}/{file}");
            if !urls.contains(&url) {
                urls.push(url);
            }
        }
    }
    urls
}

/// Derive the asset base (`…/steam/apps/<appid>`) from a storefront
/// image URL such as
/// `https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/3764200/capsule_231x87.jpg`.
/// Returns `None` unless the URL is http(s) and its path carries this
/// exact appid — a mismatched or malformed payload URL must never
/// conjure another game's art. Query/fragment on the image URL are
/// irrelevant: the base ends at the appid segment.
fn cover_base_from_image_url(appid: u32, image_url: &str) -> Option<String> {
    let url = image_url.trim();
    if !(url.starts_with("https://") || url.starts_with("http://"))
        || url
            .chars()
            .any(|c| c.is_whitespace() || c == '"' || c == '\'')
    {
        return None;
    }
    let segment = format!("/steam/apps/{appid}/");
    let index = url.find(&segment)?;
    Some(url[..index + segment.len() - 1].to_owned())
}

/// Cover URL + candidate chain for one storefront item, deriving the
/// asset base from the payload's own image fields when present
/// (`large_capsule_image` on featured categories, `tiny_image` on
/// search, `small_capsule_image` as a further fallback). Exact payload
/// URLs are appended behind the portrait candidates: landscape and
/// small, but guaranteed real — for hash-folder games they are the
/// only art there is, so the chain must never end without them.
fn store_cover(appid: u32, item: &serde_json::Value) -> (String, Vec<String>) {
    // Every image field the payload carries, best first. These exact
    // URLs are known-good art; for hash-folder games they are the
    // *only* art that exists at a derivable address.
    let payload_images: Vec<&str> = ["large_capsule_image", "tiny_image", "small_capsule_image"]
        .iter()
        .filter_map(|field| {
            item.get(field)
                .and_then(|v| v.as_str())
                .map(str::trim)
                .filter(|url| !url.is_empty())
                .filter(|url| cover_base_from_image_url(appid, url).is_some())
        })
        .collect();
    let payload_base = payload_images
        .first()
        .and_then(|url| cover_base_from_image_url(appid, url));
    let mut urls = cover_urls_from_bases(appid, payload_base.as_deref());
    for image in &payload_images {
        if !urls.iter().any(|url| url == image) {
            urls.push((*image).to_owned());
        }
    }
    // Primary is what gets persisted on diary/wishlist entries, so it
    // must be a URL that actually resolves: the exact payload image
    // when Steam handed us one, never a guessed portrait path that
    // 404s for hash-folder games. The chain still tries portrait
    // candidates first in the UI.
    let primary = match payload_images.first() {
        Some(image) => (*image).to_owned(),
        None => cover_url(appid),
    };
    (primary, urls)
}

/// URL for Steam's keyless `IStoreBrowseService/GetItems` endpoint,
/// asking only for asset metadata for `appids`.
///
/// This is the route to real portrait art for newer games: their
/// assets live under per-asset hash folders, so no guessed CDN path
/// resolves (see [`cover_base_new`]), but GetItems returns the exact
/// `library_capsule` / `library_capsule_2x` filenames — hash included
/// — with no API key. Verified live 2026-12-22 for Resident Evil
/// Requiem (3764200) and Veronica (4824610): the composed
/// `library_capsule_2x.jpg` URL answers 200 at 600x900.
pub fn store_items_url(appids: &[u32]) -> String {
    let ids: Vec<String> = appids
        .iter()
        .map(|appid| format!("{{\"appid\":{appid}}}"))
        .collect();
    let input = format!(
        "{{\"ids\":[{}],\"context\":{{\"language\":\"english\",\"country_code\":\"US\"}},\"data_request\":{{\"include_assets\":true}}}}",
        ids.join(",")
    );
    format!(
        "https://api.steampowered.com/IStoreBrowseService/GetItems/v1/?input_json={}",
        percent_encode(&input)
    )
}

/// Asset fields worth using as art, best first for cards: portrait
/// library capsule (retina, then plain), then the landscape
/// fallbacks, then the wide hero banners. The banner fields ride
/// at the end so card order is unchanged; the UI ranks them first
/// for hero backgrounds, where the portrait card must never be
/// stretched to fill the poster (Dan, 2026-12-28). For
/// hash-folder games these exact URLs are the only banner art
/// that resolves at all.
const STORE_ITEM_ASSET_FIELDS: [&str; 10] = [
    "library_capsule_2x",
    "library_capsule",
    "main_capsule_2x",
    "main_capsule",
    "header_2x",
    "header",
    "library_hero_2x",
    "library_hero",
    "hero_capsule_2x",
    "hero_capsule",
];

/// Parse a GetItems response into exact cover-art URLs per appid.
///
/// Shape: `{"response":{"store_items":[{"appid":3764200,"assets":{
/// "asset_url_format":"steam/apps/3764200/${FILENAME}?t=…",
/// "library_capsule":"<hash>/library_capsule.jpg", …}}, …]}}`. The
/// composed URL is the current asset host + `store_item_assets/` +
/// the format with `${FILENAME}` replaced by the asset's exact
/// hash-folder filename. Defensive: malformed JSON, missing assets,
/// a format that does not carry this appid, or filenames with path
/// escapes are skipped, never fatal — the caller keeps its existing
/// fallback chain for those games.
pub fn parse_store_item_covers(body: &str) -> HashMap<u32, Vec<String>> {
    let mut covers: HashMap<u32, Vec<String>> = HashMap::new();
    let Ok(root) = serde_json::from_str::<serde_json::Value>(body) else {
        return covers;
    };
    let Some(items) = root
        .get("response")
        .and_then(|v| v.get("store_items"))
        .and_then(|v| v.as_array())
    else {
        return covers;
    };
    for item in items {
        let Some(appid) = item
            .get("appid")
            .and_then(|v| v.as_u64())
            .and_then(|n| u32::try_from(n).ok())
            .filter(|id| *id > 0)
        else {
            continue;
        };
        let Some(assets) = item.get("assets") else {
            continue;
        };
        let Some(format) = assets.get("asset_url_format").and_then(|v| v.as_str()) else {
            continue;
        };
        // The format must be this app's own asset path with the
        // filename placeholder; anything else is not trusted.
        if !format.starts_with(&format!("steam/apps/{appid}/"))
            || !format.contains("${FILENAME}")
            || format
                .chars()
                .any(|c| c.is_whitespace() || c == '"' || c == '\'')
        {
            continue;
        }
        let mut urls: Vec<String> = Vec::new();
        for field in STORE_ITEM_ASSET_FIELDS {
            let Some(filename) = assets.get(field).and_then(|v| v.as_str()) else {
                continue;
            };
            let filename = filename.trim();
            if filename.is_empty()
                || filename.contains("..")
                || filename.starts_with('/')
                || filename
                    .chars()
                    .any(|c| c.is_whitespace() || c == '"' || c == '\'' || c == '\\')
            {
                continue;
            }
            let url = format!(
                "https://shared.akamai.steamstatic.com/store_item_assets/{}",
                format.replace("${FILENAME}", filename)
            );
            if !urls.contains(&url) {
                urls.push(url);
            }
        }
        if !urls.is_empty() {
            covers.insert(appid, urls);
        }
    }
    covers
}

/// Prepend exact cover candidates (from [`parse_store_item_covers`] or
/// the local Steam cache) to a cover chain, best first, deduplicated.
/// Returns the new primary (first exact candidate — a URL/path known
/// to resolve, safe to persist) and the merged chain; the previous
/// chain stays behind as fallback.
pub fn prepend_cover_candidates(chain: &[String], exact: &[String]) -> (String, Vec<String>) {
    let mut urls: Vec<String> = Vec::new();
    for url in exact.iter().chain(chain.iter()) {
        if !url.trim().is_empty() && !urls.contains(url) {
            urls.push(url.clone());
        }
    }
    let primary = urls.first().cloned().unwrap_or_default();
    (primary, urls)
}

/// Portrait cover file names the Steam client keeps in its library
/// cache, best first. Newer clients mirror the store asset names
/// (`library_capsule*`) under per-asset hash subfolders; older ones
/// use the canonical `library_600x900*` names directly.
const LOCAL_COVER_FILES: [&str; 4] = [
    "library_capsule_2x.jpg",
    "library_600x900_2x.jpg",
    "library_capsule.jpg",
    "library_600x900.jpg",
];

/// Find portrait cover art for `appid` in the Steam client's local
/// library cache (`<steam_root>/appcache/librarycache/`).
///
/// Layouts handled, best first: `<appid>/<file>` (canonical),
/// `<appid>/<hash>/<file>` (newer clients, one hash folder per
/// asset), and the legacy flat `<appid>_<file>` in the cache root.
/// This is the art the Steam library itself shows — for installed
/// games it exists even when no public CDN path does. `None` when
/// the client has not cached portrait art for the game.
pub fn local_library_cover(steam_root: &Path, appid: u32) -> Option<PathBuf> {
    let cache = steam_root.join("appcache").join("librarycache");
    let app_dir = cache.join(appid.to_string());
    for file in LOCAL_COVER_FILES {
        let candidate = app_dir.join(file);
        if candidate.is_file() {
            return Some(candidate);
        }
    }
    // Hash subfolders: collect and sort so the choice is
    // deterministic when several assets are cached.
    let mut subdirs: Vec<PathBuf> = std::fs::read_dir(&app_dir)
        .map(|entries| {
            entries
                .filter_map(|entry| entry.ok().map(|e| e.path()))
                .filter(|path| path.is_dir())
                .collect()
        })
        .unwrap_or_default();
    subdirs.sort();
    for file in LOCAL_COVER_FILES {
        for dir in &subdirs {
            let candidate = dir.join(file);
            if candidate.is_file() {
                return Some(candidate);
            }
        }
    }
    for file in LOCAL_COVER_FILES {
        let candidate = cache.join(format!("{appid}_{file}"));
        if candidate.is_file() {
            return Some(candidate);
        }
    }
    None
}

/// Whether a manifest `name` is unusable as a display name: empty, purely
/// numeric, or an appid-style identifier (`app_570`, `appid 570`, …).
/// Some manifests — tools, redistributables, partially-written installs —
/// carry exactly that instead of a human title, which is how raw appids
/// used to leak into the library UI.
fn is_placeholder_name(name: &str, appid: u32) -> bool {
    let trimmed = name.trim();
    if trimmed.is_empty() {
        return true;
    }
    if trimmed.bytes().all(|b| b.is_ascii_digit()) {
        return true;
    }
    let lowered = trimmed.to_lowercase();
    let appid_text = appid.to_string();
    matches!(
        lowered.as_str(),
        s if s == format!("app_{appid_text}")
            || s == format!("app {appid_text}")
            || s == format!("appid_{appid_text}")
            || s == format!("appid {appid_text}")
            || s == format!("appmanifest_{appid_text}")
    )
}

/// Turn an `installdir` into a human-readable title: separators become
/// spaces, whitespace collapses, and a trailing standalone version-ish
/// token (`v2`, `1.5`) is dropped. Capitalization is preserved as-is —
/// install dirs are usually already title-cased by the developer.
pub fn clean_install_dir(installdir: &str) -> String {
    let spaced: String = installdir
        .chars()
        .map(|c| if matches!(c, '_' | '-' | '.') { ' ' } else { c })
        .collect();
    let mut words: Vec<&str> = spaced.split_whitespace().collect();
    if words.len() > 1 {
        if let Some(last) = words.last() {
            let lower = last.to_lowercase();
            let version_like = (lower.starts_with('v')
                && lower[1..].bytes().all(|b| b.is_ascii_digit())
                && lower.len() > 1)
                || (lower.bytes().all(|b| b.is_ascii_digit() || b == b'.') && lower.contains('.'));
            if version_like {
                words.pop();
            }
        }
    }
    words.join(" ")
}

/// Resolve the name to show for a game: the manifest name when it is a
/// real title, otherwise the cleaned install directory, otherwise a
/// generic label. Never returns a raw appid.
pub fn display_name(name: Option<&str>, installdir: Option<&str>, appid: u32) -> String {
    if let Some(name) = name {
        let name = name.trim();
        if !is_placeholder_name(name, appid) {
            return name.to_owned();
        }
    }
    if let Some(dir) = installdir {
        let cleaned = clean_install_dir(dir.trim());
        if !cleaned.is_empty() && !is_placeholder_name(&cleaned, appid) {
            return cleaned;
        }
    }
    "Untitled game".to_owned()
}

/// Candidate Steam installation roots for the current platform.
///
/// These are only starting points for [`scan_steam_libraries`]; the shell
/// should let the user override the root when Steam lives elsewhere.
/// Reading the Windows registry is intentionally not done here — the
/// default install locations cover the common case and keep this crate
/// free of platform dependencies.
pub fn default_steam_roots() -> Vec<PathBuf> {
    #[cfg(target_os = "windows")]
    {
        vec![
            PathBuf::from(r"C:\Program Files (x86)\Steam"),
            PathBuf::from(r"C:\Program Files\Steam"),
        ]
    }
    #[cfg(target_os = "linux")]
    {
        match std::env::var_os("HOME") {
            Some(home) => {
                let home = PathBuf::from(home);
                vec![
                    home.join(".steam").join("steam"),
                    home.join(".local").join("share").join("Steam"),
                    // Flatpak and Snap installs keep their own home.
                    home.join(".var/app/com.valvesoftware.Steam/.local/share/Steam"),
                    home.join("snap/steam/common/.local/share/Steam"),
                ]
            }
            None => Vec::new(),
        }
    }
    #[cfg(target_os = "macos")]
    {
        match std::env::var_os("HOME") {
            Some(home) => vec![PathBuf::from(home)
                .join("Library")
                .join("Application Support")
                .join("Steam")],
            None => Vec::new(),
        }
    }
    #[cfg(not(any(target_os = "windows", target_os = "linux", target_os = "macos")))]
    {
        Vec::new()
    }
}

/// Extract library root paths from the contents of `libraryfolders.vdf`.
///
/// Handles both shapes Steam has used:
///
/// * modern: numeric keys mapping to objects with a `"path"` entry;
/// * legacy: numeric keys mapping directly to the path string (sibling
///   metadata keys such as `"TimeNextStatsReport"` are ignored).
///
/// Paths are returned in file order, deduplicated. Malformed input yields
/// whatever could be recovered, possibly an empty vector — never a panic.
pub fn parse_library_folders(vdf: &str) -> Vec<String> {
    let mut paths: Vec<String> = Vec::new();
    let Some(root) = keyvalues::parse(vdf) else {
        return paths;
    };
    let Some(entries) = root.as_object() else {
        return paths;
    };
    for (_key, value) in entries {
        let candidate = match value {
            keyvalues::Value::Object(_) => value
                .get_ci("path")
                .and_then(keyvalues::Value::as_str)
                .map(str::to_owned),
            // Legacy format: only numeric keys are library paths; other
            // string entries are bookkeeping metadata.
            keyvalues::Value::Str(s)
                if _key.bytes().all(|b| b.is_ascii_digit()) && !_key.is_empty() =>
            {
                Some(s.clone())
            }
            keyvalues::Value::Str(_) => None,
        };
        if let Some(path) = candidate {
            let path = path.trim().to_owned();
            if !path.is_empty() && !paths.contains(&path) {
                paths.push(path);
            }
        }
    }
    paths
}

/// Parse an `appmanifest_<appid>.acf` file into `(appid, name, installdir)`.
///
/// Only the appid is truly required. A missing, empty, or placeholder
/// `name` (numeric / appid-style, seen on tools and partial installs)
/// falls back to the cleaned `installdir` via [`display_name`], so the
/// returned name is always human-readable. A missing `installdir` falls
/// back to the resolved name, which keeps install-dir matching roughly
/// right for the common case where they are identical.
pub fn parse_app_manifest(acf: &str) -> Option<(u32, String, String)> {
    parse_app_manifest_with_fallback(acf, None)
}

/// Like [`parse_app_manifest`], but `fallback_appid` (taken from the
/// `appmanifest_<appid>.acf` filename) is used when the manifest body has
/// no parseable `appid` field.
pub fn parse_app_manifest_with_fallback(
    acf: &str,
    fallback_appid: Option<u32>,
) -> Option<(u32, String, String)> {
    let root = keyvalues::parse(acf)?;
    let appid: u32 = root
        .get_ci("appid")
        .and_then(keyvalues::Value::as_str)
        .and_then(|s| s.trim().parse().ok())
        .or(fallback_appid)?;
    let raw_name = root.get_ci("name").and_then(keyvalues::Value::as_str);
    let raw_installdir = root
        .get_ci("installdir")
        .and_then(keyvalues::Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty());
    // A manifest with neither field is garbage or a stub, not a game —
    // the filename appid alone must not conjure an "Untitled game" card.
    if raw_name.is_none() && raw_installdir.is_none() {
        return None;
    }
    let name = display_name(raw_name, raw_installdir, appid);
    let installdir = raw_installdir
        .map(str::to_owned)
        .unwrap_or_else(|| name.clone());
    Some((appid, name, installdir))
}

/// Scan every Steam library reachable from `steam_root` for installed games.
///
/// Reads `<steam_root>/steamapps/libraryfolders.vdf` to find additional
/// libraries (the root itself is always scanned, even if the file is
/// missing), then parses every `steamapps/appmanifest_*.acf` in each
/// library. Unreadable files and malformed manifests are skipped, never
/// fatal. Results are deduplicated by appid (first library wins) and
/// sorted by name, case-insensitively.
pub fn scan_steam_libraries(steam_root: &Path) -> Vec<InstalledGame> {
    let mut libraries: Vec<PathBuf> = vec![steam_root.to_path_buf()];
    let vdf_path = steam_root.join("steamapps").join("libraryfolders.vdf");
    if let Ok(contents) = read_text_lossy(&vdf_path) {
        for path in parse_library_folders(&contents) {
            let library = PathBuf::from(path);
            if !libraries.contains(&library) {
                libraries.push(library);
            }
        }
    }

    let mut seen_appids: HashSet<u32> = HashSet::new();
    let mut games: Vec<InstalledGame> = Vec::new();
    for library in &libraries {
        let steamapps = library.join("steamapps");
        let Ok(dir_entries) = std::fs::read_dir(&steamapps) else {
            continue;
        };
        // Sort manifest paths so "first library wins" dedup and any other
        // order-dependent behavior is deterministic across filesystems.
        let mut manifests: Vec<PathBuf> = dir_entries
            .filter_map(|entry| entry.ok().map(|e| e.path()))
            .filter(|path| is_app_manifest(path))
            .collect();
        manifests.sort();
        for manifest in manifests {
            // Lossy read: a manifest with a legacy-encoded accented title
            // must not make the whole game vanish from the library.
            let Ok(contents) = read_text_lossy(&manifest) else {
                continue;
            };
            let fallback_appid = manifest_appid(&manifest);
            let Some((appid, name, installdir)) =
                parse_app_manifest_with_fallback(&contents, fallback_appid)
            else {
                continue;
            };
            if !seen_appids.insert(appid) {
                continue;
            }
            let install_dir = steamapps.join("common").join(&installdir);
            // The client's own cached portrait art leads the chain:
            // it is the cover Steam itself shows, it works offline,
            // and for newer hash-folder games it may be the only
            // portrait art at a known address. The remote chain
            // stays behind it; `cover_url` stays the remote primary
            // so a persisted diary entry never points at a local
            // cache path that Steam may prune.
            let mut chain = cover_urls(appid);
            if let Some(local) = local_library_cover(steam_root, appid) {
                chain.insert(0, local.to_string_lossy().into_owned());
            }
            games.push(InstalledGame {
                appid,
                name,
                install_dir: install_dir.to_string_lossy().into_owned(),
                library_path: library.to_string_lossy().into_owned(),
                cover_url: cover_url(appid),
                cover_urls: chain,
            });
        }
    }

    games.sort_by(|a, b| {
        a.name
            .to_lowercase()
            .cmp(&b.name.to_lowercase())
            .then_with(|| a.name.cmp(&b.name))
            .then_with(|| a.appid.cmp(&b.appid))
    });
    games
}

/// Steam playtime, honest keyless path (Dan, 2026-12-29): the
/// local client files do not store lifetime playtime (only
/// LastPlayed), and the Web API needs a key. What works without
/// a key: read the account SteamID64 from the local
/// `config/loginusers.vdf`, then ask the public profile games
/// feed. Private profile = no hours, never invented.
pub fn parse_loginusers_steam_id(text: &str) -> Option<String> {
    let root = keyvalues::parse(text)?;
    // parse() returns the first top-level object: the "users"
    // object itself. Fall back to a nested "users" key anyway.
    let users = root.get_ci("users").cloned().unwrap_or(root);
    let keyvalues::Value::Object(entries) = users else {
        return None;
    };
    let mut first: Option<String> = None;
    for (id, value) in entries {
        if id.len() < 15 || !id.bytes().all(|b| b.is_ascii_digit()) {
            continue;
        }
        if first.is_none() {
            first = Some(id.clone());
        }
        if value.get_ci("MostRecent").and_then(|v| v.as_str()) == Some("1") {
            return Some(id.clone());
        }
    }
    first
}

/// Public games feed for an account (no API key; public
/// profiles only).
pub fn steam_games_xml_url(steam_id: &str) -> String {
    format!("https://steamcommunity.com/profiles/{steam_id}/games/?xml=1")
}

/// Hours on record for `appid` from the public games feed.
/// `None` when the profile is private, the game is absent, or
/// the feed shape is not what Steam documents -- never a guess.
pub fn parse_steam_hours_on_record(xml: &str, appid: u32) -> Option<f64> {
    if xml.contains("<privacyState>private</privacyState>") || xml.contains("<error>") {
        return None;
    }
    for game in xml.split("<game>").skip(1) {
        let block = game.split("</game>").next().unwrap_or("");
        let id = xml_tag(block, "appID")?.trim().parse::<u32>().ok()?;
        if id != appid {
            continue;
        }
        let hours = xml_tag(block, "hoursOnRecord")?
            .trim()
            .replace(',', "")
            .parse::<f64>()
            .ok()?;
        return if hours.is_finite() && hours >= 0.0 {
            Some(hours)
        } else {
            None
        };
    }
    None
}

fn xml_tag<'a>(block: &'a str, tag: &str) -> Option<&'a str> {
    let open = format!("<{tag}>");
    let close = format!("</{tag}>");
    let start = block.find(&open)? + open.len();
    let end = block[start..].find(&close)? + start;
    Some(&block[start..end])
}

/// Read a text file, tolerating invalid UTF-8 by replacement instead of
/// failing. Steam manifests are nominally UTF-8, but legacy-encoded
/// titles exist in the wild.
fn read_text_lossy(path: &Path) -> std::io::Result<String> {
    let bytes = std::fs::read(path)?;
    Ok(String::from_utf8_lossy(&bytes).into_owned())
}

/// The appid encoded in an `appmanifest_<appid>.acf` filename, if any.
fn manifest_appid(path: &Path) -> Option<u32> {
    let file_name = path.file_name()?.to_str()?;
    file_name
        .strip_prefix("appmanifest_")?
        .strip_suffix(".acf")?
        .parse()
        .ok()
}

/// Whether `path` looks like `appmanifest_<digits>.acf`.
fn is_app_manifest(path: &Path) -> bool {
    let Some(file_name) = path.file_name().and_then(|n| n.to_str()) else {
        return false;
    };
    let Some(rest) = file_name.strip_prefix("appmanifest_") else {
        return false;
    };
    let Some(stem) = rest.strip_suffix(".acf") else {
        return false;
    };
    !stem.is_empty() && stem.bytes().all(|b| b.is_ascii_digit())
}

// ---------------------------------------------------------------------------
// Valve KeyValues parser (the text format behind .vdf / .acf files)
// ---------------------------------------------------------------------------

mod keyvalues {
    /// A parsed KeyValues node: either a leaf string or an ordered object.
    #[derive(Debug, Clone, PartialEq)]
    pub enum Value {
        Str(String),
        Object(Vec<(String, Value)>),
    }

    impl Value {
        pub fn as_str(&self) -> Option<&str> {
            match self {
                Value::Str(s) => Some(s),
                Value::Object(_) => None,
            }
        }

        pub fn as_object(&self) -> Option<&[(String, Value)]> {
            match self {
                Value::Object(entries) => Some(entries),
                Value::Str(_) => None,
            }
        }

        /// Case-insensitive child lookup (KeyValues keys are not
        /// consistently cased across Steam client versions).
        pub fn get_ci(&self, key: &str) -> Option<&Value> {
            self.as_object()?
                .iter()
                .find(|(k, _)| k.eq_ignore_ascii_case(key))
                .map(|(_, v)| v)
        }
    }

    #[derive(Debug, Clone, PartialEq)]
    enum Token {
        Str(String),
        OpenBrace,
        CloseBrace,
    }

    /// Tokenize KeyValues text: quoted strings (with backslash escapes),
    /// bare tokens, braces, and `//` line comments.
    fn tokenize(input: &str) -> Vec<Token> {
        // A UTF-8 BOM (Steam writes one occasionally) would otherwise be
        // read as a bare token and swallow the root key as its value.
        let input = input.strip_prefix('\u{feff}').unwrap_or(input);
        let bytes = input.as_bytes();
        let mut tokens = Vec::new();
        let mut i = 0;
        while i < bytes.len() {
            let b = bytes[i];
            match b {
                b' ' | b'\t' | b'\r' | b'\n' => i += 1,
                b'{' => {
                    tokens.push(Token::OpenBrace);
                    i += 1;
                }
                b'}' => {
                    tokens.push(Token::CloseBrace);
                    i += 1;
                }
                b'/' if bytes.get(i + 1) == Some(&b'/') => {
                    while i < bytes.len() && bytes[i] != b'\n' {
                        i += 1;
                    }
                }
                b'"' => {
                    i += 1;
                    let mut s = String::new();
                    while i < bytes.len() && bytes[i] != b'"' {
                        if bytes[i] == b'\\' && i + 1 < bytes.len() {
                            // Steam escapes backslashes in Windows paths
                            // ("C:\\Steam") and quotes inside strings.
                            // Unknown escapes keep the escaped character.
                            let escaped = bytes[i + 1];
                            s.push(match escaped {
                                b'n' => '\n',
                                b't' => '\t',
                                b'r' => '\r',
                                other => other as char,
                            });
                            i += 2;
                        } else {
                            // Copy one UTF-8 char verbatim.
                            let ch_len = utf8_len(bytes[i]);
                            let end = (i + ch_len).min(bytes.len());
                            s.push_str(&String::from_utf8_lossy(&bytes[i..end]));
                            i = end;
                        }
                    }
                    i += 1; // closing quote (or EOF)
                    tokens.push(Token::Str(s));
                }
                _ => {
                    let start = i;
                    while i < bytes.len()
                        && !matches!(bytes[i], b' ' | b'\t' | b'\r' | b'\n' | b'{' | b'}' | b'"')
                    {
                        i += 1;
                    }
                    tokens.push(Token::Str(
                        String::from_utf8_lossy(&bytes[start..i]).into_owned(),
                    ));
                }
            }
        }
        tokens
    }

    fn utf8_len(first: u8) -> usize {
        if first < 0x80 {
            1
        } else if first >> 5 == 0b110 {
            2
        } else if first >> 4 == 0b1110 {
            3
        } else {
            4
        }
    }

    /// Parse KeyValues text and return the root object value (the value of
    /// the first top-level `"key" { ... }` pair, e.g. `"AppState"`).
    ///
    /// Best-effort: truncated or malformed input yields whatever complete
    /// pairs could be read, or `None` if there is no root object at all.
    pub fn parse(input: &str) -> Option<Value> {
        let tokens = tokenize(input);
        let mut pos = 0;
        let entries = parse_pairs(&tokens, &mut pos, false);
        // The root is the first top-level object value.
        entries
            .into_iter()
            .find(|(_, v)| matches!(v, Value::Object(_)))
            .map(|(_, v)| v)
    }

    /// Parse a sequence of `"key" value` pairs until `}` (when `nested`)
    /// or end of input.
    fn parse_pairs(tokens: &[Token], pos: &mut usize, nested: bool) -> Vec<(String, Value)> {
        let mut entries = Vec::new();
        while *pos < tokens.len() {
            match &tokens[*pos] {
                Token::CloseBrace => {
                    *pos += 1;
                    if nested {
                        break;
                    }
                    // Stray closing brace at top level: skip it.
                }
                Token::OpenBrace => {
                    // Object without a key: skip the whole block.
                    *pos += 1;
                    let _ = parse_pairs(tokens, pos, true);
                }
                Token::Str(key) => {
                    let key = key.clone();
                    *pos += 1;
                    match tokens.get(*pos) {
                        Some(Token::OpenBrace) => {
                            *pos += 1;
                            let children = parse_pairs(tokens, pos, true);
                            entries.push((key, Value::Object(children)));
                        }
                        Some(Token::Str(value)) => {
                            let value = value.clone();
                            *pos += 1;
                            entries.push((key, Value::Str(value)));
                        }
                        // Key with no value (EOF or `}`): drop it; the
                        // `}` is handled by the next loop iteration.
                        _ => {}
                    }
                }
            }
        }
        entries
    }
}

// ---------------------------------------------------------------------------
// Steam storefront catalog (discover: popular games + search, log games
// that are not installed)
// ---------------------------------------------------------------------------

/// One game from the Steam storefront catalog (popular list or search).
///
/// `installed` / `in_diary` / `in_wishlist` are annotations the shell
/// fills in from local state so the UI can badge cards the user
/// already owns, logged, or wants to play; the parsers always leave
/// them `false`.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct StoreGame {
    pub appid: u32,
    /// Human title from the store; never a raw appid (see
    /// [`parse_store_search`] / [`parse_store_popular`]).
    pub name: String,
    pub cover_url: String,
    #[serde(default)]
    pub cover_urls: Vec<String>,
    #[serde(default)]
    pub installed: bool,
    #[serde(default)]
    pub in_diary: bool,
    #[serde(default)]
    pub in_wishlist: bool,
}

/// Maximum storefront results surfaced in the UI. The endpoint itself
/// returns at most ~10 items with no pagination; this cap keeps the grid
/// bounded even if that ever changes.
pub const STORE_SEARCH_LIMIT: usize = 24;

pub const STORE_PAGE_SIZE: usize = 40;

/// Paged storefront search (games only). An empty term lists top sellers.
pub fn store_page_url(term: &str, page: u32) -> String {
    let filter = if term.trim().is_empty() {
        "filter=topsellers".to_owned()
    } else {
        format!("term={}", percent_encode(term.trim()))
    };
    format!(
        "https://store.steampowered.com/search/results/?{filter}&start={}&count={STORE_PAGE_SIZE}&category1=998&json=1&l=english&cc=US",
        u64::from(page) * STORE_PAGE_SIZE as u64
    )
}

/// Items carry only a name and a logo URL; the appid comes from the URL.
/// Also returns the raw item count, which tells whether a next page exists.
pub fn parse_store_page(body: &str) -> Result<(Vec<StoreGame>, usize), String> {
    let root: serde_json::Value =
        serde_json::from_str(body).map_err(|e| format!("Unexpected Steam answer: {e}"))?;
    let items = root["items"].as_array().ok_or("Unexpected Steam answer")?;
    let mut games: Vec<StoreGame> = Vec::new();
    for item in items {
        let name = item["name"].as_str().unwrap_or("").trim();
        let appid = item["logo"]
            .as_str()
            .and_then(|url| url.split("/apps/").nth(1))
            .and_then(|rest| rest.split('/').next())
            .and_then(|id| id.parse::<u32>().ok());
        let Some(appid) = appid else { continue };
        if name.is_empty() || games.iter().any(|g| g.appid == appid) {
            continue;
        }
        let base = format!("https://cdn.cloudflare.steamstatic.com/steam/apps/{appid}");
        games.push(StoreGame {
            appid,
            name: name.to_owned(),
            cover_url: format!("{base}/library_600x900.jpg"),
            cover_urls: vec![
                format!("{base}/library_600x900.jpg"),
                format!("{base}/header.jpg"),
            ],
            installed: false,
            in_diary: false,
            in_wishlist: false,
        });
    }
    Ok((games, items.len()))
}

/// URL for Steam's public, keyless storefront search endpoint.
///
/// `l=english&cc=US` keeps names canonical (the same titles the library
/// manifests use), which is what makes installed/diary matching by appid
/// and title display consistent.
pub fn store_search_url(term: &str) -> String {
    format!(
        "https://store.steampowered.com/api/storesearch/?term={}&l=english&cc=US",
        percent_encode(term.trim())
    )
}

/// Percent-encode a query value (RFC 3986 unreserved set stays literal).
fn percent_encode(value: &str) -> String {
    let mut out = String::with_capacity(value.len());
    for byte in value.bytes() {
        match byte {
            b'A'..=b'Z' | b'a'..=b'z' | b'0'..=b'9' | b'-' | b'_' | b'.' | b'~' => {
                out.push(byte as char)
            }
            _ => out.push_str(&format!("%{byte:02X}")),
        }
    }
    out
}

/// Parse a storefront search response body into store games.
///
/// Shape: `{"total": N, "items": [{"id": 367520, "name": "Hollow Knight",
/// "type": "app", "tiny_image": "…", "price": {…}}, …]}`. Defensive by
/// design, mirroring the manifest parser: malformed JSON, a missing
/// `items` array, items without a usable id, placeholder names and
/// duplicate appids are skipped, never fatal. An empty result is a
/// legitimate answer (no matches), not an error — transport failures are
/// the shell's to report.
pub fn parse_store_search(body: &str, limit: usize) -> Vec<StoreGame> {
    let Ok(root) = serde_json::from_str::<serde_json::Value>(body) else {
        return Vec::new();
    };
    let Some(items) = root.get("items").and_then(|v| v.as_array()) else {
        return Vec::new();
    };
    let mut seen: HashSet<u32> = HashSet::new();
    let mut games: Vec<StoreGame> = Vec::new();
    // Search keeps its historic behavior: no type filtering (DLC and
    // bundles can legitimately be what the user typed).
    push_store_games(items, limit, &mut seen, &mut games, false);
    games
}

/// Maximum popular games surfaced in the UI. `top_sellers` itself carries
/// ~10 items; the cap only binds when the fallback sections fill in.
pub const STORE_POPULAR_LIMIT: usize = 24;

/// How many popular games Discover aims to show. `top_sellers` carries
/// ~10 items, but some are Steam hardware / bundles that get filtered
/// (see [`parse_store_popular`]); when filtering leaves the list short
/// of this target, `new_releases` then `specials` fill it back up,
/// deduplicated. A full top-sellers list is never diluted.
pub const STORE_POPULAR_FILL_TARGET: usize = 10;

/// URL for Steam's public, keyless featured-categories endpoint, whose
/// `top_sellers` section is the storefront's "popular now" list.
///
/// Same `l=english&cc=US` pinning as [`store_search_url`], for the same
/// reason: canonical names, consistent with the library manifests.
pub fn store_popular_url() -> String {
    "https://store.steampowered.com/api/featuredcategories/?l=english&cc=US".to_owned()
}

/// Parse a featured-categories response body into the popular games.
///
/// Shape: an object of sections, each `{"id": "cat_topsellers", "name":
/// "Top Sellers", "items": [{"id": 730, "type": 0, "name": "…", …}, …]}`.
/// The Discover tab shows `top_sellers` first, in store order. When
/// filtering (below) leaves it short of
/// [`STORE_POPULAR_FILL_TARGET`] — the common case now that Steam
/// hardware sits in `top_sellers` — `new_releases`, then `specials`,
/// fill the list back up to that target, deduplicated by appid. A
/// full top-sellers list is never diluted with sale picks.
///
/// Items whose `type` is present and not an app (`0` in this payload;
/// `1`/`2` are packages/bundles) are skipped — the popular grid is for
/// games, not bundles. Steam hardware is skipped too: it rides in
/// `top_sellers` as a plain app (`type: 0`, same platform/controller
/// fields as games — no payload field reliably marks it), so known
/// hardware names are the signal (see `is_steam_hardware_name`).
/// Otherwise the same defensive rules as [`parse_store_search`]:
/// malformed JSON, unusable ids, placeholder names and duplicate
/// appids are skipped, never fatal. Empty means "nothing usable came
/// back", not an error — transport failures are the shell's to report.
pub fn parse_store_popular(body: &str, limit: usize) -> Vec<StoreGame> {
    let Ok(root) = serde_json::from_str::<serde_json::Value>(body) else {
        return Vec::new();
    };
    let mut seen: HashSet<u32> = HashSet::new();
    let mut games: Vec<StoreGame> = Vec::new();
    let section_items = |section: &str| {
        root.get(section)
            .and_then(|v| v.get("items"))
            .and_then(|v| v.as_array())
    };
    if let Some(items) = section_items("top_sellers") {
        push_store_games(items, limit, &mut seen, &mut games, true);
    }
    // Fill back up after hardware/bundle filtering (or a missing /
    // empty top_sellers section), but only to the fill target: the
    // caller limit still wins when it is smaller.
    let fill_to = limit.min(STORE_POPULAR_FILL_TARGET);
    if games.len() < fill_to {
        for section in ["new_releases", "specials"] {
            if let Some(items) = section_items(section) {
                push_store_games(items, fill_to, &mut seen, &mut games, true);
            }
        }
    }
    games
}

/// Whether a storefront `name` is known Steam hardware rather than a
/// game. Hardware products are plain apps in the featured-categories
/// payload (`type: 0`; platform and controller fields look like a
/// game's), so the name is the only reliable signal. Matching is
/// exact-or-prefix on a word boundary, case-insensitive, so
/// "Steam Deck OLED", "Steam Machine (2026)" and "Steam Controller"
/// match while games that merely start with "Steam" ("SteamWorld
/// Dig") do not. Only applied to the popular list — searching for
/// hardware by name stays possible.
fn is_steam_hardware_name(name: &str) -> bool {
    const HARDWARE: [&str; 10] = [
        "steam deck",
        "steam machine",
        "steam frame",
        "steam controller",
        "steam link",
        "steam deck docking station",
        "steam docking station",
        "valve index",
        "index controllers",
        "index base station",
    ];
    let normalized = name
        .trim()
        .trim_end_matches(['™', '®'])
        .split_whitespace()
        .collect::<Vec<_>>()
        .join(" ")
        .to_lowercase();
    HARDWARE.iter().any(|hardware| {
        normalized == *hardware
            || normalized
                .strip_prefix(hardware)
                .is_some_and(|rest| rest.starts_with([' ', '-', '(', ':']))
    })
}

/// Append usable store games from one `items` array, in order, until
/// `limit` games are collected. `seen` carries across calls so sections
/// deduplicate against each other. With `apps_only`, items carrying a
/// non-app `type` and known Steam hardware are skipped (see
/// [`parse_store_popular`]). Cover candidates derive from the item's
/// own payload image when present (see `store_cover`).
fn push_store_games(
    items: &[serde_json::Value],
    limit: usize,
    seen: &mut HashSet<u32>,
    games: &mut Vec<StoreGame>,
    apps_only: bool,
) {
    for item in items {
        if games.len() >= limit {
            break;
        }
        if apps_only && !is_app_type(item.get("type")) {
            continue;
        }
        // `id` is numeric in the live payload; tolerate a string form too.
        let appid = item
            .get("id")
            .and_then(|v| {
                v.as_u64()
                    .and_then(|n| u32::try_from(n).ok())
                    .or_else(|| v.as_str().and_then(|s| s.trim().parse().ok()))
            })
            .filter(|id| *id > 0);
        let Some(appid) = appid else { continue };
        let name = item
            .get("name")
            .and_then(|v| v.as_str())
            .map(str::trim)
            .filter(|name| !is_placeholder_name(name, appid));
        let Some(name) = name else { continue };
        if apps_only && is_steam_hardware_name(name) {
            continue;
        }
        if !seen.insert(appid) {
            continue;
        }
        let (cover_url, cover_urls) = store_cover(appid, item);
        games.push(StoreGame {
            appid,
            name: name.to_owned(),
            cover_url,
            cover_urls,
            installed: false,
            in_diary: false,
            in_wishlist: false,
        });
    }
}

/// Whether a featured-categories `type` marks a plain app. The live
/// payload uses `0` for apps (packages/bundles are `1`/`2`); a missing
/// type is tolerated, and the search payload's `"app"` string form is
/// accepted too, in case the endpoints ever converge.
fn is_app_type(value: Option<&serde_json::Value>) -> bool {
    match value {
        None => true,
        Some(v) => {
            v.as_u64() == Some(0) || matches!(v.as_str().map(str::trim), Some("0") | Some("app"))
        }
    }
}

// ---------------------------------------------------------------------------
// Diary
// ---------------------------------------------------------------------------

/// One diary entry: a finished game, its rating, review, and optional clip.
///
/// `rating` is numeric, 0–10 with one decimal place (a deliberate product
/// decision — no star ratings). `finished_at` is an ISO-8601 date/datetime
/// string supplied by the shell; lexicographic order is chronological for
/// ISO strings, which is how [`DiaryStore::entries`] sorts.
/// Lifecycle of a diary entry's clip.
///
/// A background save (trim / audio-track selection / score-card burn)
/// inserts the entry immediately as [`EntryStatus::Processing`] with
/// the original clip attached, so it is visible in the diary while
/// the worker runs; the worker then flips it to
/// [`EntryStatus::Ready`] with the processed clip, or
/// [`EntryStatus::Failed`] when a step failed and the best available
/// clip was kept. The state is persisted: if the app closes
/// mid-processing, the next launch recovers the entry as failed
/// (see [`DiaryStore::recover_interrupted`]) instead of leaving it
/// spinning forever or dropping it.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum EntryStatus {
    /// Clip is final (or there is no clip to process).
    #[default]
    Ready,
    /// Background job is still adjusting the clip.
    Processing,
    /// Processing failed or was interrupted; `clip_path` holds the
    /// best clip available and `status_message` says what happened.
    Failed,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct DiaryEntry {
    /// Unique id; generated by [`DiaryStore::add`] when left empty.
    pub id: String,
    pub game_name: String,
    /// Steam appid when the game came from the installed-games list.
    pub appid: Option<u32>,
    pub cover_url: Option<String>,
    /// Wide banner art (IGDB artwork/screenshot) captured at log
    /// time for the Diary hero background; Steam entries derive
    /// theirs from the appid in the UI instead. Local-only: sync
    /// never uploads it and the merge preserves the local copy.
    /// Old entries deserialize as `None`.
    #[serde(default)]
    pub banner_url: Option<String>,
    /// 0.0–10.0, one decimal place. See [`validate_rating`].
    pub rating: f32,
    pub review: String,
    /// Path of the saved ending clip, when one was captured. While
    /// `status` is [`EntryStatus::Processing`] this is the original,
    /// not-yet-adjusted clip.
    pub clip_path: Option<String>,
    /// Path of a still screenshot of the ending, when one was
    /// captured or attached. Independent of `clip_path`: an entry
    /// can carry a clip, a screenshot, both, or neither. Old
    /// entries deserialize as `None`.
    #[serde(default)]
    pub screenshot_path: Option<String>,
    /// ISO-8601 date/datetime string.
    pub finished_at: String,
    /// Clip processing state. Entries written before this field
    /// existed deserialize as [`EntryStatus::Ready`].
    #[serde(default)]
    pub status: EntryStatus,
    /// Human-readable detail for a failed/interrupted processing
    /// run; `None` when ready or still processing.
    #[serde(default)]
    pub status_message: Option<String>,
    /// This finish was a replay of a game finished before
    /// (Letterboxd rewatch). A replay is its own dated entry; the
    /// earlier finish is never overwritten. Old entries: `false`.
    #[serde(default)]
    pub replay: bool,
    /// Pinned in the Top 10 favorites shelf (max
    /// [`MAX_FAVORITES`], enforced by
    /// [`DiaryStore::set_favorite`]). Old entries: `false`.
    #[serde(default)]
    pub favorite: bool,
    /// Rank inside the Top 10 (0-based), set by pin/reorder.
    /// `None` when not pinned, and on entries pinned before
    /// ordering existed (they keep diary order until the next
    /// pin/reorder normalizes the shelf).
    #[serde(default)]
    pub favorite_position: Option<usize>,
    /// Hours played, typed by the user (never estimated or
    /// imported). `None` when not recorded. Old entries: `None`.
    #[serde(default)]
    pub hours_played: Option<f32>,
    /// Custom list labels ("soulslikes finished", "for 2027").
    /// Sanitized by [`sanitize_lists`]. Old entries: empty.
    #[serde(default)]
    pub lists: Vec<String>,
    /// Last metadata change (ISO-8601 UTC), stamped by the store on
    /// add/edit/favorite/delete. The account-sync merge is
    /// last-write-wins on this field; clip processing deliberately
    /// does not stamp it (clips are local files, and a finishing
    /// trim must not outrank a newer review from another device).
    /// Old entries deserialize empty; sync treats that as
    /// `finished_at`.
    #[serde(default)]
    pub updated_at: String,
    /// Tombstone for account sync: set on delete, row kept so the
    /// removal propagates. `entries()` hides tombstones.
    #[serde(default)]
    pub deleted_at: Option<String>,
    /// Platform the game was finished on, marked by hand (catalog /
    /// manual entries: "PlayStation 5", "Nintendo Switch", ...).
    /// Steam entries may leave it empty. Old entries: `None`.
    #[serde(default)]
    pub platform: Option<String>,
    /// External clip link (YouTube/Streamable/Vimeo) shared instead
    /// of uploading media to a bucket. https only, validated at the
    /// shell boundary. Old entries: `None`.
    #[serde(default)]
    pub external_media_url: Option<String>,
    /// IGDB game id when the game came from the catalog — the
    /// stable identity the community game page aggregates on
    /// (Letterboxd layer). Steam/manual entries may leave it
    /// empty until matched. Old entries: `None`.
    #[serde(default)]
    pub igdb_id: Option<u64>,
}

/// Replacement game identity for an existing diary entry: which
/// game the entry is about, as opposed to the finish itself
/// (rating / review / date / clip), which an edit may keep while
/// swapping the game underneath it.
///
/// [`DiaryStore::update_entry`] takes this as an `Option`: `None`
/// preserves the stored identity untouched, while `Some` replaces
/// it wholesale — every field here overwrites the stored one, so a
/// `None` field inside a present identity *clears* that field.
/// That distinction is what lets an edit move an entry to a manual
/// game (no Steam appid, no IGDB id, no art) instead of leaving
/// the old game's ids attached to the new name. Omitted optional
/// fields deserialize as `None` (clear), matching the shell
/// contract; `game_name` is required and must be non-empty after
/// trimming.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct EntryIdentity {
    pub game_name: String,
    /// Steam appid, or `None` for a catalog/manual game.
    #[serde(default)]
    pub appid: Option<u32>,
    #[serde(default)]
    pub cover_url: Option<String>,
    #[serde(default)]
    pub banner_url: Option<String>,
    #[serde(default)]
    pub platform: Option<String>,
    #[serde(default)]
    pub igdb_id: Option<u64>,
    #[serde(default)]
    pub external_media_url: Option<String>,
}

/// Validate and normalize a replacement [`EntryIdentity`]: the
/// name is trimmed and must stay non-empty, ids must be positive
/// when present (0 is never a real Steam/IGDB game, and silently
/// dropping it would hide a caller bug — clearing is spelled
/// `None`), blank optional strings become `None`, and the
/// external media link must be https. The shell applies its
/// stricter shape checks (banner host allowlist, platform cap,
/// external-media authority) before this runs; this is the
/// core-level floor every caller gets.
fn validate_identity(identity: EntryIdentity) -> Result<EntryIdentity, String> {
    let game_name = identity.game_name.trim().to_owned();
    if game_name.is_empty() {
        return Err("game name must not be empty".to_owned());
    }
    if identity.appid == Some(0) {
        return Err("appid must be positive or null".to_owned());
    }
    if identity.igdb_id == Some(0) {
        return Err("igdb id must be positive or null".to_owned());
    }
    let clean =
        |value: Option<String>| value.map(|v| v.trim().to_owned()).filter(|v| !v.is_empty());
    let external_media_url = clean(identity.external_media_url);
    if let Some(url) = &external_media_url {
        if !url.starts_with("https://") || url.contains(char::is_whitespace) {
            return Err("external media link must be an https URL".to_owned());
        }
    }
    Ok(EntryIdentity {
        game_name,
        appid: identity.appid,
        cover_url: clean(identity.cover_url),
        banner_url: clean(identity.banner_url),
        platform: clean(identity.platform),
        igdb_id: identity.igdb_id,
        external_media_url,
    })
}

/// Most entries that can be pinned as favorites (Dan,
/// 2026-12-28: Top 10, five slots shown until a sixth is
/// pinned). An eleventh pin is refused, never silently
/// evicting one.
pub const MAX_FAVORITES: usize = 10;

/// Validate a user-typed hours-played value: finite, positive,
/// sane upper bound, one decimal place. `None` stays `None`.
pub fn validate_hours(hours: Option<f32>) -> Result<Option<f32>, String> {
    match hours {
        None => Ok(None),
        Some(h) if h.is_finite() && h > 0.0 && h <= 10_000.0 => Ok(Some((h * 10.0).round() / 10.0)),
        Some(h) => Err(format!("hours played must be 0.1 to 10000, got {h}")),
    }
}

/// Clean custom list labels: trimmed, inner whitespace collapsed,
/// empties dropped, case-insensitive dedup keeping first spelling,
/// each capped at 40 chars, at most 12 lists per entry.
pub fn sanitize_lists(lists: &[String]) -> Vec<String> {
    let mut out: Vec<String> = Vec::new();
    for raw in lists {
        let label: String = raw
            .split_whitespace()
            .collect::<Vec<_>>()
            .join(" ")
            .chars()
            .take(40)
            .collect();
        if label.is_empty() || out.iter().any(|l: &String| l.eq_ignore_ascii_case(&label)) {
            continue;
        }
        out.push(label);
        if out.len() >= 12 {
            break;
        }
    }
    out
}

/// Validate a diary rating: finite, within `0.0..=10.0`, rounded to one
/// decimal place. Returns the rounded value to store.
pub fn validate_rating(rating: f32) -> Result<f32, String> {
    validate_rating_value(f64::from(rating))
}

/// [`validate_rating`] for an `f64` input (the Tauri boundary speaks
/// `f64`; validating before the `f32` cast means `10.0000001` is
/// rejected instead of rounding down to a legal `10.0`).
pub fn validate_rating_value(rating: f64) -> Result<f32, String> {
    if rating.is_nan() {
        return Err("rating must be a number, got NaN".to_owned());
    }
    if !((0.0..=10.0).contains(&rating) || rating == 11.0) {
        return Err(format!("rating must be 0.0 to 10.0, or 11, got {rating}"));
    }
    let rounded = (rating * 10.0).round() / 10.0;
    // Normalize -0.0 (reachable from an input of -0.0) to plain 0.0.
    Ok(if rounded == 0.0 { 0.0 } else { rounded as f32 })
}

/// Validate a finished-on date for a diary entry. Accepts a plain
/// `YYYY-MM-DD` calendar date (what the edit form sends) and, for
/// entries created by the hotkey flow, a full ISO-8601 datetime
/// (`YYYY-MM-DDTHH:MM:SS`, optional fractional seconds and `Z` /
/// `±HH:MM` offset). The calendar date must really exist (leap years
/// included) and time fields must be in range. Returns the trimmed
/// string to store, preserving the caller's form so lexicographic
/// diary ordering stays chronological. Future dates are allowed:
/// timezones make "today" the caller's call, not the validator's.
pub fn validate_finished_on(value: &str) -> Result<String, String> {
    let value = value.trim();
    let invalid = || format!("finished date must be a valid YYYY-MM-DD date, got {value:?}");
    let bytes = value.as_bytes();
    if bytes.len() < 10
        || bytes[4] != b'-'
        || bytes[7] != b'-'
        || !bytes[..4].iter().all(u8::is_ascii_digit)
        || !bytes[5..7].iter().all(u8::is_ascii_digit)
        || !bytes[8..10].iter().all(u8::is_ascii_digit)
    {
        return Err(invalid());
    }
    let year: u32 = value[..4].parse().map_err(|_| invalid())?;
    let month: u32 = value[5..7].parse().map_err(|_| invalid())?;
    let day: u32 = value[8..10].parse().map_err(|_| invalid())?;
    let leap = year % 4 == 0 && (year % 100 != 0 || year % 400 == 0);
    let days_in_month = match month {
        1 | 3 | 5 | 7 | 8 | 10 | 12 => 31,
        4 | 6 | 9 | 11 => 30,
        2 if leap => 29,
        2 => 28,
        _ => return Err(invalid()),
    };
    if day == 0 || day > days_in_month {
        return Err(invalid());
    }
    if bytes.len() == 10 {
        return Ok(value.to_owned());
    }
    // Optional time part: THH:MM:SS with optional .fff and Z/offset.
    let time = value[10..].strip_prefix('T').ok_or_else(invalid)?;
    let (hms, offset) = match time.find(['Z', 'z', '+', '-']) {
        Some(index) => (&time[..index], Some(&time[index..])),
        None => (time, None),
    };
    let hms = hms.split('.').next().unwrap_or(hms);
    let fields: Vec<&str> = hms.split(':').collect();
    let in_range = |field: &str, max: u32| {
        field.len() == 2
            && field.bytes().all(|b| b.is_ascii_digit())
            && field.parse::<u32>().is_ok_and(|n| n <= max)
    };
    if fields.len() != 3
        || !in_range(fields[0], 23)
        || !in_range(fields[1], 59)
        || !in_range(fields[2], 60)
    {
        return Err(invalid());
    }
    if let Some(offset) = offset {
        let offset_ok = offset == "Z"
            || offset == "z"
            || (offset.len() == 6
                && offset.as_bytes()[3] == b':'
                && in_range(&offset[1..3], 23)
                && in_range(&offset[4..6], 59));
        if !offset_ok {
            return Err(invalid());
        }
    }
    Ok(value.to_owned())
}

/// Diary persistence in a single JSON file.
///
/// A plain JSON array of [`DiaryEntry`] is the right storage here: the
/// volume is tiny (one entry per finished game), it needs no native
/// database dependency in the Tauri bundle, and the file stays human
/// readable and trivially backed up or hand-edited. Writes are atomic —
/// the new contents go to a temporary file in the same directory and are
/// then renamed over the target — so a crash mid-write cannot corrupt
/// the diary.
#[derive(Debug)]
pub struct DiaryStore {
    path: PathBuf,
    entries: Vec<DiaryEntry>,
}

/// Current UTC time as ISO-8601 (`YYYY-MM-DDTHH:MM:SSZ`), hand-rolled
/// civil-date conversion so sync stamps need no date dependency.
/// Lexicographic order is chronological, matching every other
/// timestamp in the stores.
pub fn now_iso8601() -> String {
    let secs = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs() as i64)
        .unwrap_or(0);
    let (days, rem) = (secs.div_euclid(86_400), secs.rem_euclid(86_400));
    // Howard Hinnant's civil-from-days algorithm.
    let z = days + 719_468;
    let era = z.div_euclid(146_097);
    let doe = z.rem_euclid(146_097);
    let yoe = (doe - doe / 1460 + doe / 36_524 - doe / 146_096) / 365;
    let y = yoe + era * 400;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let d = doy - (153 * mp + 2) / 5 + 1;
    let m = if mp < 10 { mp + 3 } else { mp - 9 };
    let year = if m <= 2 { y + 1 } else { y };
    format!(
        "{year:04}-{m:02}-{d:02}T{:02}:{:02}:{:02}Z",
        rem / 3600,
        (rem % 3600) / 60,
        rem % 60
    )
}

impl DiaryStore {
    /// Open the diary at `path`. A missing or empty file starts as an
    /// empty diary (the file is created on the first [`DiaryStore::add`]).
    /// A present but unparseable file is an error, so existing data is
    /// never silently overwritten.
    pub fn open(path: &Path) -> Result<Self, String> {
        let entries = match std::fs::read_to_string(path) {
            Ok(contents) if contents.trim().is_empty() => Vec::new(),
            Ok(contents) => serde_json::from_str::<Vec<DiaryEntry>>(&contents)
                .map_err(|e| format!("failed to parse diary {}: {e}", path.display()))?,
            Err(e) if e.kind() == std::io::ErrorKind::NotFound => Vec::new(),
            Err(e) => {
                return Err(format!("failed to read diary {}: {e}", path.display()));
            }
        };
        Ok(Self {
            path: path.to_path_buf(),
            entries,
        })
    }

    /// All entries, most recent first (by `finished_at`, newest insertion
    /// first among entries sharing the same timestamp).
    pub fn entries(&self) -> Vec<DiaryEntry> {
        let mut indexed: Vec<(usize, &DiaryEntry)> = self
            .entries
            .iter()
            .enumerate()
            .filter(|(_, e)| e.deleted_at.is_none())
            .collect();
        indexed
            .sort_by(|(ia, a), (ib, b)| b.finished_at.cmp(&a.finished_at).then_with(|| ib.cmp(ia)));
        indexed.into_iter().map(|(_, e)| e.clone()).collect()
    }

    /// Every row including sync tombstones, for the sync snapshot.
    pub fn all_entries(&self) -> Vec<DiaryEntry> {
        self.entries.clone()
    }

    /// Merge diary rows received from account sync (last-write-wins
    /// on `updated_at`; empty counts as `finished_at`). Local media
    /// always wins locally: `clip_path`, `screenshot_path` and clip
    /// status are never overwritten by a remote row, and a row that
    /// only exists remotely arrives with no clip (the file lives on
    /// the device that captured it). Returns how many rows changed.
    pub fn merge_remote(&mut self, remote: Vec<DiaryEntry>) -> Result<usize, String> {
        let stamp = |e: &DiaryEntry| {
            if e.updated_at.trim().is_empty() {
                e.finished_at.clone()
            } else {
                e.updated_at.clone()
            }
        };
        let previous = self.entries.clone();
        let mut changed = 0;
        for mut row in remote {
            if row.id.trim().is_empty() || validate_rating(row.rating).is_err() {
                continue;
            }
            row.rating = validate_rating(row.rating).unwrap_or(row.rating);
            row.igdb_id = clean_igdb_id(row.igdb_id);
            row.lists = sanitize_lists(&row.lists);
            match self.entries.iter().position(|e| e.id == row.id) {
                None => {
                    row.clip_path = None;
                    row.screenshot_path = None;
                    row.status = EntryStatus::Ready;
                    row.status_message = None;
                    self.entries.push(row);
                    changed += 1;
                }
                Some(index) => {
                    if stamp(&row) > stamp(&self.entries[index]) {
                        let local = self.entries[index].clone();
                        row.clip_path = local.clip_path;
                        row.screenshot_path = local.screenshot_path;
                        if row.banner_url.is_none() {
                            row.banner_url = local.banner_url;
                        }
                        if row.favorite && row.favorite_position.is_none() {
                            row.favorite_position = local.favorite_position;
                        }
                        if !row.favorite {
                            row.favorite_position = None;
                        }
                        row.status = local.status;
                        row.status_message = local.status_message;
                        self.entries[index] = row;
                        changed += 1;
                    }
                }
            }
        }
        if changed > 0 {
            if let Err(e) = self.save() {
                self.entries = previous;
                return Err(e);
            }
        }
        Ok(changed)
    }

    /// Add an entry, generating an id when `entry.id` is empty and
    /// validating/rounding the rating. Returns the entry as stored.
    /// On a persistence error the in-memory state is rolled back.
    pub fn add(&mut self, mut entry: DiaryEntry) -> Result<DiaryEntry, String> {
        entry.igdb_id = clean_igdb_id(entry.igdb_id);
        entry.rating = validate_rating(entry.rating)?;
        entry.hours_played = validate_hours(entry.hours_played)?;
        entry.lists = sanitize_lists(&entry.lists);
        if entry.id.trim().is_empty() {
            entry.id = self.generate_id();
        }
        if entry.updated_at.trim().is_empty() {
            entry.updated_at = now_iso8601();
        }
        entry.deleted_at = None;
        self.entries.push(entry.clone());
        if let Err(e) = self.save() {
            self.entries.pop();
            return Err(e);
        }
        Ok(entry)
    }

    /// Remove the entry with `id`. Returns `false` when no such entry
    /// exists. On a persistence error the removal is rolled back.
    pub fn remove(&mut self, id: &str) -> Result<bool, String> {
        let Some(index) = self
            .entries
            .iter()
            .position(|e| e.id == id && e.deleted_at.is_none())
        else {
            return Ok(false);
        };
        // Logical delete: the tombstone is what account sync
        // propagates to the user's other devices.
        let previous = self.entries[index].clone();
        let now = now_iso8601();
        self.entries[index].deleted_at = Some(now.clone());
        self.entries[index].updated_at = now;
        if let Err(e) = self.save() {
            self.entries[index] = previous;
            return Err(e);
        }
        Ok(true)
    }

    /// Flip an entry's clip state — the background save job calls
    /// this when trim/track/burn finish (ready, with the processed
    /// clip) or fail (failed, keeping the best clip available).
    /// Returns the entry as stored, or `None` when no such entry
    /// exists (deleted while processing — the job's result is then
    /// simply dropped). On a persistence error the in-memory state
    /// is rolled back.
    pub fn update_clip_state(
        &mut self,
        id: &str,
        clip_path: Option<String>,
        status: EntryStatus,
        status_message: Option<String>,
    ) -> Result<Option<DiaryEntry>, String> {
        let Some(index) = self.entries.iter().position(|e| e.id == id) else {
            return Ok(None);
        };
        let previous = self.entries[index].clone();
        self.entries[index].clip_path = clip_path;
        self.entries[index].status = status;
        self.entries[index].status_message = status_message;
        if let Err(e) = self.save() {
            self.entries[index] = previous;
            return Err(e);
        }
        Ok(Some(self.entries[index].clone()))
    }

    /// Edit an existing entry in place: rating (validated/rounded),
    /// review, finished date (validated by
    /// [`validate_finished_on`]) and clip path (`None` clears the
    /// clip). `identity` swaps which game the entry is about
    /// without touching the finish: `None` preserves the stored
    /// identity, `Some` replaces it wholesale (see
    /// [`EntryIdentity`] — `None` fields inside it clear, which is
    /// how an entry moves to a manual game). Changing or clearing
    /// the clip settles the entry back to [`EntryStatus::Ready`]
    /// with no status message — a stale processing/failed note
    /// must not outlive the clip it described; editing text or
    /// identity alone (same clip path) preserves the clip state.
    /// `updated_at` is stamped on every successful edit. Returns
    /// the entry as stored, or `None` when no such entry exists.
    /// On a persistence error the in-memory state (identity
    /// included) is rolled back. Clip-path *location* validation
    /// (inside the clips folders) is the shell's job, like every
    /// other clip entry point; this method only persists what it
    /// is given.
    #[allow(clippy::too_many_arguments)]
    pub fn update_entry(
        &mut self,
        id: &str,
        rating: f32,
        review: String,
        finished_at: String,
        clip_path: Option<String>,
        screenshot_path: Option<String>,
        replay: bool,
        hours_played: Option<f32>,
        lists: Vec<String>,
        identity: Option<EntryIdentity>,
    ) -> Result<Option<DiaryEntry>, String> {
        let rating = validate_rating(rating)?;
        let finished_at = validate_finished_on(&finished_at)?;
        let hours_played = validate_hours(hours_played)?;
        let lists = sanitize_lists(&lists);
        let identity = identity.map(validate_identity).transpose()?;
        let Some(index) = self.entries.iter().position(|e| e.id == id) else {
            return Ok(None);
        };
        let previous = self.entries[index].clone();
        if self.entries[index].clip_path != clip_path {
            self.entries[index].status = EntryStatus::Ready;
            self.entries[index].status_message = None;
        }
        self.entries[index].rating = rating;
        self.entries[index].review = review;
        self.entries[index].finished_at = finished_at;
        self.entries[index].clip_path = clip_path;
        self.entries[index].screenshot_path = screenshot_path;
        self.entries[index].replay = replay;
        self.entries[index].hours_played = hours_played;
        self.entries[index].lists = lists;
        if let Some(identity) = identity {
            self.entries[index].game_name = identity.game_name;
            self.entries[index].appid = identity.appid;
            self.entries[index].cover_url = identity.cover_url;
            self.entries[index].banner_url = identity.banner_url;
            self.entries[index].platform = identity.platform;
            self.entries[index].igdb_id = identity.igdb_id;
            self.entries[index].external_media_url = identity.external_media_url;
        }
        self.entries[index].updated_at = now_iso8601();
        if let Err(e) = self.save() {
            self.entries[index] = previous;
            return Err(e);
        }
        Ok(Some(self.entries[index].clone()))
    }

    /// Pin/unpin an entry in the Top 10 favorites. Pinning an eleventh
    /// distinct entry is an error (the UI says to unpin one first);
    /// re-pinning an already pinned entry is a no-op success.
    /// Returns the entry as stored, or `None` when no such entry.
    pub fn set_favorite(&mut self, id: &str, favorite: bool) -> Result<Option<DiaryEntry>, String> {
        let Some(index) = self.entries.iter().position(|e| e.id == id) else {
            return Ok(None);
        };
        if favorite
            && !self.entries[index].favorite
            && self.entries.iter().filter(|e| e.favorite).count() >= MAX_FAVORITES
        {
            return Err(format!(
                "Top {MAX_FAVORITES} is full — unpin a favorite first."
            ));
        }
        let previous = self.entries.clone();
        if favorite && !self.entries[index].favorite {
            self.entries[index].favorite_position = None;
        }
        self.entries[index].favorite = favorite;
        if !favorite {
            self.entries[index].favorite_position = None;
        }
        self.normalize_favorite_positions();
        self.entries[index].updated_at = now_iso8601();
        if let Err(e) = self.save() {
            self.entries = previous;
            return Err(e);
        }
        Ok(Some(self.entries[index].clone()))
    }

    /// Assign dense 0-based ranks to pinned entries, keeping the
    /// current rank order (unranked pins go last, in diary
    /// order) and clearing ranks on unpinned entries.
    fn normalize_favorite_positions(&mut self) {
        let mut pinned: Vec<usize> = self
            .entries
            .iter()
            .enumerate()
            .filter(|(_, e)| e.favorite)
            .map(|(i, _)| i)
            .collect();
        pinned.sort_by_key(|&i| self.entries[i].favorite_position.unwrap_or(usize::MAX));
        for (rank, i) in pinned.into_iter().enumerate() {
            self.entries[i].favorite_position = Some(rank);
        }
        for entry in self.entries.iter_mut().filter(|e| !e.favorite) {
            entry.favorite_position = None;
        }
    }

    /// Reorder the Top 10 shelf. `ids` must name exactly the
    /// currently pinned entries, each once; anything else is
    /// refused whole, never partially applied. Returns the
    /// pinned entries in their new order.
    pub fn reorder_favorites(&mut self, ids: &[String]) -> Result<Vec<DiaryEntry>, String> {
        let pinned: Vec<String> = self
            .entries
            .iter()
            .filter(|e| e.favorite)
            .map(|e| e.id.clone())
            .collect();
        let mut seen = std::collections::HashSet::new();
        if ids.len() != pinned.len()
            || ids
                .iter()
                .any(|id| !seen.insert(id) || !pinned.contains(id))
        {
            return Err("reorder must name every pinned favorite exactly once".to_owned());
        }
        let previous = self.entries.clone();
        let now = now_iso8601();
        for (rank, id) in ids.iter().enumerate() {
            if let Some(entry) = self.entries.iter_mut().find(|e| &e.id == id) {
                if entry.favorite_position != Some(rank) {
                    entry.favorite_position = Some(rank);
                    entry.updated_at = now.clone();
                }
            }
        }
        if let Err(e) = self.save() {
            self.entries = previous;
            return Err(e);
        }
        Ok(ids
            .iter()
            .filter_map(|id| self.entries.iter().find(|e| &e.id == id).cloned())
            .collect())
    }

    /// Recover entries left in [`EntryStatus::Processing`] by a
    /// previous run that closed (or crashed) mid-job: mark them
    /// [`EntryStatus::Failed`] with an explanation, keeping the
    /// original clip attached — the entry never disappears and
    /// never spins forever. Returns how many were recovered.
    /// Called once at startup, before any new job can exist.
    pub fn recover_interrupted(&mut self) -> Result<usize, String> {
        let interrupted: Vec<usize> = self
            .entries
            .iter()
            .enumerate()
            .filter(|(_, e)| e.status == EntryStatus::Processing)
            .map(|(index, _)| index)
            .collect();
        if interrupted.is_empty() {
            return Ok(0);
        }
        let previous = self.entries.clone();
        for index in &interrupted {
            self.entries[*index].status = EntryStatus::Failed;
            self.entries[*index].status_message = Some(
                "Clip processing was interrupted (Hundy closed before it \
                 finished). The original clip was kept."
                    .to_owned(),
            );
        }
        if let Err(e) = self.save() {
            self.entries = previous;
            return Err(e);
        }
        Ok(interrupted.len())
    }

    /// Unique id without a uuid dependency: nanosecond timestamp + process
    /// id + a process-wide counter, regenerated on the (near-impossible)
    /// collision with an existing entry.
    fn generate_id(&self) -> String {
        static COUNTER: AtomicU64 = AtomicU64::new(0);
        loop {
            let nanos = SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .map(|d| d.as_nanos())
                .unwrap_or(0);
            let counter = COUNTER.fetch_add(1, Ordering::Relaxed);
            let id = format!("{nanos:x}-{}-{counter:x}", std::process::id());
            if !self.entries.iter().any(|e| e.id == id) {
                return id;
            }
        }
    }

    /// Atomically persist the diary: write a temp file next to the target,
    /// flush it to disk, then rename over the target.
    fn save(&self) -> Result<(), String> {
        if let Some(parent) = self.path.parent() {
            if !parent.as_os_str().is_empty() {
                std::fs::create_dir_all(parent).map_err(|e| {
                    format!("failed to create diary directory {}: {e}", parent.display())
                })?;
            }
        }
        let json = serde_json::to_string_pretty(&self.entries)
            .map_err(|e| format!("failed to serialize diary: {e}"))?;

        static TEMP_COUNTER: AtomicU64 = AtomicU64::new(0);
        let temp_path = self.path.with_extension(format!(
            "json.tmp-{}-{}",
            std::process::id(),
            TEMP_COUNTER.fetch_add(1, Ordering::Relaxed)
        ));
        let write_result = (|| -> std::io::Result<()> {
            use std::io::Write;
            let mut file = std::fs::File::create(&temp_path)?;
            file.write_all(json.as_bytes())?;
            file.write_all(b"\n")?;
            file.sync_all()?;
            drop(file);
            std::fs::rename(&temp_path, &self.path)
        })();
        if let Err(e) = write_result {
            let _ = std::fs::remove_file(&temp_path);
            return Err(format!(
                "failed to write diary {}: {e}",
                self.path.display()
            ));
        }
        Ok(())
    }
}

// ---------------------------------------------------------------------------
// Want to play (wishlist / backlog)
// ---------------------------------------------------------------------------

/// One game on the "want to play" list: a cover waiting for its
/// ending. No rating, no review, no clip — those belong to the
/// diary entry it becomes when the game is finished.
///
/// `added_at` / `updated_at` / `deleted_at` are ISO-8601 strings
/// supplied by the shell (same convention as
/// [`DiaryEntry::finished_at`]). Removal is logical, not physical:
/// `deleted_at` is set and the row stays in the file. That keeps
/// re-adding a game a revive instead of a fresh row, and it is the
/// shape a future optional sync needs (last-write-wins on
/// `updated_at`, tombstones for deletes) without migrating user
/// data later. The diary carries the same fields since account
/// sync landed (2026-12-27); its delete is logical too.
/// Where a shelved game stands (Backloggd/Goodreads shelves):
/// wanted someday, being played now, or abandoned. Completed
/// games leave the shelf for the diary, so there is no completed
/// shelf status. Old rows deserialize as [`ShelfStatus::Want`].
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum ShelfStatus {
    #[default]
    Want,
    Playing,
    Abandoned,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct WishlistEntry {
    /// Unique id; generated by [`WishlistStore::add`] when empty.
    pub id: String,
    pub game_name: String,
    /// Steam appid when known; the dedup key when present.
    pub appid: Option<u32>,
    pub cover_url: Option<String>,
    /// ISO-8601 date/datetime the game joined the list. A revive
    /// after removal resets it: the game rejoins at the top.
    pub added_at: String,
    /// ISO-8601 date/datetime of the last change (add, revive,
    /// remove). Entries written before this field existed
    /// deserialize with an empty string.
    #[serde(default)]
    pub updated_at: String,
    /// Tombstone: set when removed, `None` while on the list.
    #[serde(default)]
    pub deleted_at: Option<String>,
    /// Shelf status; see [`ShelfStatus`]. Reviving a removed row
    /// resets it to `Want` (it rejoins as a fresh intention).
    #[serde(default)]
    pub shelf_status: ShelfStatus,
    /// Platform marked by hand for catalog/manual shelf items.
    #[serde(default)]
    pub platform: Option<String>,
    /// IGDB game id for catalog shelf items; dedup key when
    /// present (see [`wishlist_same_game`]). Old rows: `None`.
    #[serde(default)]
    pub igdb_id: Option<u64>,
}

/// Outcome of [`WishlistStore::add`]: the entry as stored, and
/// whether this call actually put it on the list. Adding a game
/// already listed is not an error — `created` and `revived` are
/// both `false` and the existing entry comes back, so the UI can
/// say "already on your list" instead of duplicating it.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct WishlistAdd {
    pub entry: WishlistEntry,
    /// A brand-new row was created.
    pub created: bool,
    /// A previously removed row was brought back.
    pub revived: bool,
}

/// Normalized dedup key for a game without an appid: trimmed,
/// whitespace-collapsed, lowercased title.
fn wishlist_name_key(name: &str) -> String {
    name.split_whitespace()
        .collect::<Vec<_>>()
        .join(" ")
        .to_lowercase()
}

/// Whether two wishlist identities are the same game: unified
/// identity, Steam appid preferred, IGDB id second, normalized
/// title last (Dan, 2026-12-29). A manual title that matches a
/// catalog game's name still dedups, which is the point — one
/// shelf slot per game. Two different Steam ids are different
/// games even under one title (remakes).
fn wishlist_same_game(
    a_igdb: Option<u64>,
    a_appid: Option<u32>,
    a_name: &str,
    b_igdb: Option<u64>,
    b_appid: Option<u32>,
    b_name: &str,
) -> bool {
    if let (Some(a), Some(b)) = (a_appid, b_appid) {
        return a == b;
    }
    match (a_igdb, b_igdb) {
        (Some(a), Some(b)) => a == b,
        _ => wishlist_name_key(a_name) == wishlist_name_key(b_name),
    }
}

/// Sanitize an IGDB id from any boundary: 0 is never a real game.
pub fn clean_igdb_id(value: Option<u64>) -> Option<u64> {
    value.filter(|id| *id > 0)
}

/// "Want to play" persistence in its own JSON file
/// (`wishlist.json`, next to `diary.json` in the app data dir).
///
/// A separate file, not a section of the diary: the two lists
/// have independent lifecycles (a wishlist row is a promise, a
/// diary entry is a record with rating/review/clip), the diary
/// schema stays untouched for existing users, and either file can
/// be backed up or hand-edited on its own. Same storage spirit as
/// [`DiaryStore`]: tiny volume, plain JSON array, atomic writes
/// via temp file + rename, unparseable file is an error rather
/// than a silent overwrite.
#[derive(Debug)]
pub struct WishlistStore {
    path: PathBuf,
    entries: Vec<WishlistEntry>,
}

impl WishlistStore {
    /// Open the wishlist at `path`. Missing/empty starts empty
    /// (created on first add); present but unparseable is an
    /// error, so existing data is never silently overwritten.
    pub fn open(path: &Path) -> Result<Self, String> {
        let entries = match std::fs::read_to_string(path) {
            Ok(contents) if contents.trim().is_empty() => Vec::new(),
            Ok(contents) => serde_json::from_str::<Vec<WishlistEntry>>(&contents)
                .map_err(|e| format!("failed to parse wishlist {}: {e}", path.display()))?,
            Err(e) if e.kind() == std::io::ErrorKind::NotFound => Vec::new(),
            Err(e) => {
                return Err(format!("failed to read wishlist {}: {e}", path.display()));
            }
        };
        Ok(Self {
            path: path.to_path_buf(),
            entries,
        })
    }

    /// Games currently on the list (tombstones excluded), most
    /// recently added first.
    pub fn entries(&self) -> Vec<WishlistEntry> {
        let mut indexed: Vec<(usize, &WishlistEntry)> = self
            .entries
            .iter()
            .enumerate()
            .filter(|(_, e)| e.deleted_at.is_none())
            .collect();
        indexed.sort_by(|(ia, a), (ib, b)| b.added_at.cmp(&a.added_at).then_with(|| ib.cmp(ia)));
        indexed.into_iter().map(|(_, e)| e.clone()).collect()
    }

    /// Whether this game is already on the list (active rows
    /// only). The shell uses it to badge cards and to refuse
    /// duplicates with a message instead of a second row.
    pub fn contains(&self, igdb_id: Option<u64>, appid: Option<u32>, game_name: &str) -> bool {
        self.entries.iter().any(|e| {
            e.deleted_at.is_none()
                && wishlist_same_game(e.igdb_id, e.appid, &e.game_name, igdb_id, appid, game_name)
        })
    }

    /// Add a game to the list. `entry.added_at` is the shell's
    /// "now"; it also stamps `updated_at`. Already listed: the
    /// existing entry returns with `created`/`revived` false.
    /// Previously removed: the tombstone revives in place (same
    /// id, fresh `added_at`, cover/name refreshed from the new
    /// add). On a persistence error the in-memory state rolls
    /// back.
    pub fn add(&mut self, mut entry: WishlistEntry) -> Result<WishlistAdd, String> {
        if entry.game_name.trim().is_empty() {
            return Err("game name is empty".to_owned());
        }
        entry.game_name = entry.game_name.trim().to_owned();
        entry.igdb_id = clean_igdb_id(entry.igdb_id);
        if entry.updated_at.trim().is_empty() {
            entry.updated_at = entry.added_at.clone();
        }
        let existing = self.entries.iter().position(|e| {
            wishlist_same_game(
                e.igdb_id,
                e.appid,
                &e.game_name,
                entry.igdb_id,
                entry.appid,
                &entry.game_name,
            )
        });
        if let Some(index) = existing {
            if self.entries[index].deleted_at.is_none() {
                // Backfill whichever identity the row was missing:
                // same game, now carrying both ids when known.
                if (self.entries[index].igdb_id.is_none() && entry.igdb_id.is_some())
                    || (self.entries[index].appid.is_none() && entry.appid.is_some())
                {
                    let previous = self.entries[index].clone();
                    if self.entries[index].igdb_id.is_none() {
                        self.entries[index].igdb_id = entry.igdb_id;
                    }
                    if self.entries[index].appid.is_none() {
                        self.entries[index].appid = entry.appid;
                    }
                    if let Err(e) = self.save() {
                        self.entries[index] = previous;
                        return Err(e);
                    }
                }
                return Ok(WishlistAdd {
                    entry: self.entries[index].clone(),
                    created: false,
                    revived: false,
                });
            }
            let previous = self.entries[index].clone();
            self.entries[index].game_name = entry.game_name;
            if entry.appid.is_some() {
                self.entries[index].appid = entry.appid;
            }
            if entry.cover_url.is_some() {
                self.entries[index].cover_url = entry.cover_url;
            }
            if entry.igdb_id.is_some() {
                self.entries[index].igdb_id = entry.igdb_id;
            }
            if entry.platform.is_some() {
                self.entries[index].platform = entry.platform;
            }
            self.entries[index].added_at = entry.added_at;
            self.entries[index].updated_at = entry.updated_at;
            self.entries[index].deleted_at = None;
            self.entries[index].shelf_status = ShelfStatus::Want;
            if let Err(e) = self.save() {
                self.entries[index] = previous;
                return Err(e);
            }
            return Ok(WishlistAdd {
                entry: self.entries[index].clone(),
                created: false,
                revived: true,
            });
        }
        if entry.id.trim().is_empty() {
            entry.id = self.generate_id();
        }
        entry.deleted_at = None;
        self.entries.push(entry.clone());
        if let Err(e) = self.save() {
            self.entries.pop();
            return Err(e);
        }
        Ok(WishlistAdd {
            entry,
            created: true,
            revived: false,
        })
    }

    /// Remove by id: logical delete. The row stays as a
    /// tombstone (`deleted_at`/`updated_at` stamped with `now`),
    /// so a later re-add revives it and a future sync can
    /// propagate the removal. Returns `false` when no active
    /// entry has that id.
    pub fn remove(&mut self, id: &str, now: &str) -> Result<bool, String> {
        let Some(index) = self
            .entries
            .iter()
            .position(|e| e.id == id && e.deleted_at.is_none())
        else {
            return Ok(false);
        };
        let previous = self.entries[index].clone();
        self.entries[index].deleted_at = Some(now.to_owned());
        self.entries[index].updated_at = now.to_owned();
        if let Err(e) = self.save() {
            self.entries[index] = previous;
            return Err(e);
        }
        Ok(true)
    }

    /// Move a shelved game between Want / Playing / Abandoned.
    /// Returns the entry as stored, or `None` when no active
    /// entry has that id. Rollback on persistence error.
    pub fn set_shelf_status(
        &mut self,
        id: &str,
        status: ShelfStatus,
        now: &str,
    ) -> Result<Option<WishlistEntry>, String> {
        let Some(index) = self
            .entries
            .iter()
            .position(|e| e.id == id && e.deleted_at.is_none())
        else {
            return Ok(None);
        };
        let previous = self.entries[index].clone();
        self.entries[index].shelf_status = status;
        self.entries[index].updated_at = now.to_owned();
        if let Err(e) = self.save() {
            self.entries[index] = previous;
            return Err(e);
        }
        Ok(Some(self.entries[index].clone()))
    }

    /// Remove whichever active entry matches this game — the
    /// "moved to the diary" path: logging a finished game takes
    /// it off the want-to-play list in the same motion, however
    /// the log was started (wishlist card, Library, Discover, or
    /// the hotkey modal). Returns whether anything was removed.
    pub fn remove_matching(
        &mut self,
        igdb_id: Option<u64>,
        appid: Option<u32>,
        game_name: &str,
        now: &str,
    ) -> Result<bool, String> {
        let Some(index) = self.entries.iter().position(|e| {
            e.deleted_at.is_none()
                && wishlist_same_game(e.igdb_id, e.appid, &e.game_name, igdb_id, appid, game_name)
        }) else {
            return Ok(false);
        };
        let previous = self.entries[index].clone();
        self.entries[index].deleted_at = Some(now.to_owned());
        self.entries[index].updated_at = now.to_owned();
        if let Err(e) = self.save() {
            self.entries[index] = previous;
            return Err(e);
        }
        Ok(true)
    }

    /// Every row including tombstones, for the sync snapshot.
    pub fn all_entries(&self) -> Vec<WishlistEntry> {
        self.entries.clone()
    }

    /// Merge shelf rows from account sync, last-write-wins on
    /// `updated_at` (empty counts as `added_at`). The same game
    /// added on two devices before either synced has two ids:
    /// the newer row wins and the older is tombstoned, so the
    /// shelf never shows the game twice. Returns rows changed.
    pub fn merge_remote(&mut self, remote: Vec<WishlistEntry>) -> Result<usize, String> {
        let stamp = |e: &WishlistEntry| {
            if e.updated_at.trim().is_empty() {
                e.added_at.clone()
            } else {
                e.updated_at.clone()
            }
        };
        let previous = self.entries.clone();
        let mut changed = 0;
        for mut row in remote {
            row.igdb_id = clean_igdb_id(row.igdb_id);
            if row.id.trim().is_empty() || row.game_name.trim().is_empty() {
                continue;
            }
            if let Some(index) = self.entries.iter().position(|e| e.id == row.id) {
                if stamp(&row) > stamp(&self.entries[index]) {
                    self.entries[index] = row;
                    changed += 1;
                }
                continue;
            }
            // Same game under a different id (added on both devices).
            if row.deleted_at.is_none() {
                if let Some(index) = self.entries.iter().position(|e| {
                    e.deleted_at.is_none()
                        && wishlist_same_game(
                            e.igdb_id,
                            e.appid,
                            &e.game_name,
                            row.igdb_id,
                            row.appid,
                            &row.game_name,
                        )
                }) {
                    if stamp(&row) > stamp(&self.entries[index]) {
                        let now = stamp(&row);
                        self.entries[index].deleted_at = Some(now.clone());
                        self.entries[index].updated_at = now;
                        self.entries.push(row);
                        changed += 1;
                    }
                    continue;
                }
            }
            self.entries.push(row);
            changed += 1;
        }
        if changed > 0 {
            if let Err(e) = self.save() {
                self.entries = previous;
                return Err(e);
            }
        }
        Ok(changed)
    }

    fn generate_id(&self) -> String {
        static COUNTER: AtomicU64 = AtomicU64::new(0);
        loop {
            let nanos = SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .map(|d| d.as_nanos())
                .unwrap_or(0);
            let counter = COUNTER.fetch_add(1, Ordering::Relaxed);
            let id = format!("{nanos:x}-{}-{counter:x}", std::process::id());
            if !self.entries.iter().any(|e| e.id == id) {
                return id;
            }
        }
    }

    /// Atomically persist, same temp-file + rename discipline as
    /// the diary.
    fn save(&self) -> Result<(), String> {
        if let Some(parent) = self.path.parent() {
            if !parent.as_os_str().is_empty() {
                std::fs::create_dir_all(parent).map_err(|e| {
                    format!(
                        "failed to create wishlist directory {}: {e}",
                        parent.display()
                    )
                })?;
            }
        }
        let json = serde_json::to_string_pretty(&self.entries)
            .map_err(|e| format!("failed to serialize wishlist: {e}"))?;
        static TEMP_COUNTER: AtomicU64 = AtomicU64::new(0);
        let temp_path = self.path.with_extension(format!(
            "json.tmp-{}-{}",
            std::process::id(),
            TEMP_COUNTER.fetch_add(1, Ordering::Relaxed)
        ));
        let write_result = (|| -> std::io::Result<()> {
            use std::io::Write;
            let mut file = std::fs::File::create(&temp_path)?;
            file.write_all(json.as_bytes())?;
            file.write_all(b"\n")?;
            file.sync_all()?;
            drop(file);
            std::fs::rename(&temp_path, &self.path)
        })();
        if let Err(e) = write_result {
            let _ = std::fs::remove_file(&temp_path);
            return Err(format!(
                "failed to write wishlist {}: {e}",
                self.path.display()
            ));
        }
        Ok(())
    }
}

// ---------------------------------------------------------------------------
// Settings (modal position, watermark card)
// ---------------------------------------------------------------------------

/// Where the quick-log popup appears on the primary monitor: the
/// 9 positions of the approved prototype grid (2026-12-28),
/// serialized kebab-case for the frontend ("left-top" ...
/// "right-bottom"). The legacy "bottom-right" value still loads,
/// as RightBottom.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, Default)]
#[serde(rename_all = "kebab-case")]
pub enum ModalPosition {
    LeftTop,
    CenterTop,
    RightTop,
    /// Left edge, vertically centered. The default: out of the way of
    /// the game HUD (usually bottom-right) but impossible to miss.
    #[default]
    LeftMiddle,
    Center,
    RightMiddle,
    LeftBottom,
    CenterBottom,
    #[serde(alias = "bottom-right")]
    RightBottom,
}

/// Default seconds the watermark card stays on screen.
fn default_watermark_duration_secs() -> u32 {
    5
}

fn default_true() -> bool {
    true
}

/// Default replay-buffer length in minutes (the historic fixed
/// 5-minute buffer; see [`CLIP_BUFFER_SECS`]).
pub const DEFAULT_BUFFER_MINUTES: u32 = 5;
/// Shortest configurable replay buffer, in minutes.
pub const MIN_BUFFER_MINUTES: u32 = 1;
/// Longest configurable replay buffer, in minutes. The cap is a disk
/// bound, not an arbitrary limit — see the estimate on
/// [`Settings::buffer_minutes`].
pub const MAX_BUFFER_MINUTES: u32 = 30;

fn default_buffer_minutes() -> u32 {
    DEFAULT_BUFFER_MINUTES
}

/// Seconds of clip a buffer of `minutes` saves (clamped to
/// `MIN_BUFFER_MINUTES..=MAX_BUFFER_MINUTES`).
pub fn buffer_clip_secs(minutes: u32) -> u32 {
    minutes.clamp(MIN_BUFFER_MINUTES, MAX_BUFFER_MINUTES) * 60
}

/// Seconds of ring segments retained for a buffer of `minutes`: the
/// clip window plus a minute of slack, so a save pressed a few
/// seconds late (or a segment still being written) never shortens
/// the clip. Same rule the fixed buffer always used (300 + 60).
pub fn buffer_ring_keep_secs(minutes: u32) -> u32 {
    buffer_clip_secs(minutes) + 60
}

fn default_ui_scale_percent() -> u32 {
    100
}

fn default_card_author() -> String {
    "Player".to_owned()
}

/// Which recorded audio layers make it into the final clip. All on
/// by default; turning one off drops that track at save time (the
/// ring still records every layer, so the choice can change per
/// clip in the quick-log modal). The motivating case: Chrome audio
/// leaking into the Game layer — drop everything but Game, or drop
/// Game and keep Discord + Mic.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub struct AudioTrackSelection {
    #[serde(default = "default_true")]
    pub game: bool,
    #[serde(default = "default_true")]
    pub discord: bool,
    #[serde(default = "default_true")]
    pub mic: bool,
}

impl Default for AudioTrackSelection {
    fn default() -> Self {
        Self {
            game: true,
            discord: true,
            mic: true,
        }
    }
}

impl AudioTrackSelection {
    pub fn contains(&self, kind: AudioTrackKind) -> bool {
        match kind {
            AudioTrackKind::Game => self.game,
            AudioTrackKind::Discord => self.discord,
            AudioTrackKind::Mic => self.mic,
        }
    }

    pub fn all_selected(&self) -> bool {
        self.game && self.discord && self.mic
    }

    /// Selected kinds in canonical track order.
    pub fn selected(&self) -> Vec<AudioTrackKind> {
        AudioTrackKind::ALL
            .into_iter()
            .filter(|kind| self.contains(*kind))
            .collect()
    }
}

/// How the Game audio layer is captured.
///
/// `Isolated` (default) is the root fix for other apps leaking into
/// the clip: WASAPI process loopback in INCLUDE mode on the detected
/// game's process tree only — Chrome, Spotify, notifications never
/// enter the layer. It needs the game process, so the shell watches
/// the foreground window while the buffer runs and retargets the
/// layer when a known game comes to the front; until one is detected
/// (and if INCLUDE activation fails) it falls back to `System`.
/// `System` is the old behavior: everything the system plays except
/// the Discord tree.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, Default)]
#[serde(rename_all = "kebab-case")]
pub enum GameAudioMode {
    #[default]
    Isolated,
    System,
}

/// The one accent colour, chosen by the user in Settings. It means
/// score / recording-live / selection, whatever hue carries it;
/// Ultraviolet is the brand default. The frontend palette lives in
/// `src/accent.js` — keep ids and hexes in step. Every colour
/// clears WCAG AA for normal text both ways (accent on Night,
/// near-black on an accent fill).
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, Default)]
#[serde(rename_all = "kebab-case")]
pub enum AccentColor {
    #[default]
    Ultraviolet,
    ImperialRed,
    AcidLime,
    SignalYellow,
    ElectricCyan,
    HotMagenta,
    Bone,
}

impl AccentColor {
    /// `#rrggbb` for CSS/canvas; ffmpeg wants `0xrrggbb` (see
    /// [`AccentColor::ffmpeg_color`]).
    pub fn hex(self) -> &'static str {
        match self {
            AccentColor::Ultraviolet => "#b84bf0",
            AccentColor::ImperialRed => "#fb3640",
            AccentColor::AcidLime => "#a3e635",
            AccentColor::SignalYellow => "#ffd60a",
            AccentColor::ElectricCyan => "#22d3ee",
            AccentColor::HotMagenta => "#ff2e88",
            AccentColor::Bone => "#f4f2ec",
        }
    }

    /// ffmpeg colour literal (`0xrrggbb`) for the score-card burn.
    pub fn ffmpeg_color(self) -> String {
        format!("0x{}", &self.hex()[1..])
    }

    /// `--accent-bright`: the accent mixed 28% toward white, the
    /// same derivation `src/accent.js` applies live. The seal's
    /// kicker and the login return page wear it.
    pub fn bright_hex(self) -> String {
        let hex = self.hex();
        let channel = |i: usize| {
            let value = u32::from_str_radix(&hex[i..i + 2], 16).unwrap_or(0);
            value + ((255 - value) as f64 * 0.28).round() as u32
        };
        format!("#{:02x}{:02x}{:02x}", channel(1), channel(3), channel(5))
    }

    /// `--accent-bright` as an ffmpeg literal.
    pub fn bright_ffmpeg_color(self) -> String {
        format!("0x{}", &self.bright_hex()[1..])
    }
}

/// Default audience for sharing a finished game (Dan, 2026-12-26).
/// Asked once, non-blocking, after the first save while signed in;
/// editable in Settings. This governs automation only: a manual
/// share from the entry panel can always override it per entry,
/// including when the default is `Offline`.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, Default)]
#[serde(rename_all = "kebab-case")]
pub enum ShareAudience {
    /// Public community feed.
    Community,
    /// Accepted friends only. The pre-existing behaviour, so it is
    /// also the default for settings files that predate the choice.
    #[default]
    Friends,
    /// Never auto-post. Manual share stays available per entry.
    Offline,
}

/// App language. `None` in settings means "not chosen yet": the
/// frontend resolves installer choice / system language on first
/// run (pt system -> PtBr, anything else -> En) and persists the
/// effective value on the next settings save. Adding a language is
/// one variant here plus one locale table in `src/i18n.js`.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub enum AppLanguage {
    #[serde(rename = "en")]
    En,
    #[serde(rename = "pt-BR")]
    PtBr,
}
impl AppLanguage {
    pub fn is_pt(self) -> bool {
        matches!(self, AppLanguage::PtBr)
    }
    /// Score-card burn kicker.
    pub fn seal_kicker(self) -> &'static str {
        if self.is_pt() {
            "ZERADO · HUNDY"
        } else {
            "FINISHED · HUNDY"
        }
    }
}

/// User settings, persisted as JSON by [`SettingsStore`].
///
/// Every field has a serde default, so a settings file written by an
/// older build (missing newer fields) still loads, with the new fields
/// at their defaults.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct Settings {
    #[serde(default)]
    pub modal_position: ModalPosition,
    /// Burn the score seal (score mass, title, date/signature,
    /// barcode) into saved clips. Off by default: it costs a full
    /// re-encode (see [`build_watermark_args`]).
    #[serde(default)]
    pub watermark_enabled: bool,
    /// Seconds the seal's window runs from the clip start (stamp-in
    /// at 0.4 s, exit over the last 0.8 s), clamped to `2..=15` by
    /// [`Settings::sanitized`].
    #[serde(default = "default_watermark_duration_secs")]
    pub watermark_duration_secs: u32,
    /// Folder saved clips are written to, chosen by the user in
    /// Settings. `None` (the default) means "the platform default"
    /// — the user's Videos folder + `Hundy`, resolved by
    /// [`resolve_clips_dir`] — so the default can follow the OS
    /// known-folder location instead of being frozen into the file.
    #[serde(default)]
    pub clips_dir: Option<String>,
    /// Audio layers kept in saved clips (see [`AudioTrackSelection`]).
    #[serde(default)]
    pub audio_tracks: AudioTrackSelection,
    /// Game-layer capture mode (see [`GameAudioMode`]).
    #[serde(default)]
    pub game_audio_mode: GameAudioMode,
    /// Name signed on the seal's meta line, printed as `@name`.
    /// Configurable in Settings; blank sanitizes back to "Player".
    #[serde(default = "default_card_author")]
    pub card_author: String,
    /// Replay-buffer length in minutes: a save keeps the last
    /// `buffer_minutes` minutes. Default 5, clamped to `1..=30` by
    /// [`Settings::sanitized`]. Applied live by the shell (prune /
    /// save / status read the current value; no restart, no ffmpeg
    /// restart — growing only helps from the change onward, since
    /// already-pruned segments are gone).
    ///
    /// Disk estimate for the ring (retained window is
    /// `buffer_minutes + 1` minutes): video at the typical
    /// ~10 Mbit/s is ~75 MB/min (120 MB/min at the 16 Mbit/s cap),
    /// and each of the three float32 WAV audio layers is
    /// ~23 MB/min (~69 MB/min for all three). So the ring costs
    /// roughly **145 MB per retained minute typical, ~190 MB/min
    /// worst case**: the 5-minute default keeps ~0.9 GB (1.1 GB
    /// worst case), a 30-minute buffer ~4.5 GB (5.9 GB worst case).
    #[serde(default = "default_buffer_minutes")]
    pub buffer_minutes: u32,
    /// Accent colour for score / recording / selection (see
    /// [`AccentColor`]). Ultraviolet unless the user picks another
    /// in Settings; applied live in both windows and the burn.
    #[serde(default)]
    pub accent_color: AccentColor,
    /// Default share audience (see [`ShareAudience`]).
    #[serde(default)]
    pub share_audience: ShareAudience,
    /// Whether the one-time audience question has been answered
    /// (in the ask bar or in Settings). Until then nothing
    /// auto-posts, whatever `share_audience` holds.
    #[serde(default)]
    pub share_audience_asked: bool,
    /// Global quick-log hotkey, canonical form ("ctrl+alt+f9").
    /// Configurable in Settings; invalid values sanitize back to
    /// the default. See [`canonical_hotkey`].
    #[serde(default = "default_hotkey")]
    pub hotkey: String,
    /// App language (see [`AppLanguage`]). `None` means "not chosen
    /// yet": the installer writes the choice on first install, and
    /// without one the frontend resolves the system language on
    /// first run and persists the effective value. Settings files
    /// that predate the field load as `None`.
    #[serde(default)]
    pub language: Option<AppLanguage>,
    /// Whole-app UI scale in percent (Dan, 2026-12-29): smaller
    /// and larger versions of the entire interface -- main window,
    /// panels and the quick-log popup. 100 is the design size;
    /// clamped to `75..=150` and snapped to 5-point steps by
    /// [`Settings::sanitized`]. Applied as webview zoom, so layout
    /// breakpoints and container queries see the scaled viewport
    /// and reflow instead of clipping.
    #[serde(default = "default_ui_scale_percent")]
    pub ui_scale_percent: u32,
    // NOTE: settings files written by older builds may still carry
    // `card_box_style` (the removed 3D-box toggle). Serde ignores
    // unknown fields by default, so those files load cleanly and the
    // field simply stops being written back.
}

/// The factory quick-log hotkey.
pub fn default_hotkey() -> String {
    "ctrl+alt+f9".to_owned()
}

/// Canonicalize a global hotkey ("Ctrl + Alt + F9" -> "ctrl+alt+f9"),
/// or `None` when the combination cannot be a global shortcut:
/// unknown or duplicated keys, no main key, more than one main key,
/// Escape (it cancels recording in Settings), or a combination that
/// would fire while typing. A main key needs Ctrl, Alt or Meta --
/// except function keys, which may stand alone or with Shift only.
pub fn canonical_hotkey(raw: &str) -> Option<String> {
    let mut ctrl = false;
    let mut alt = false;
    let mut shift = false;
    let mut meta = false;
    let mut key: Option<String> = None;
    for part in raw.split('+') {
        let token = part
            .trim()
            .to_ascii_lowercase()
            .replace([' ', '_', '-'], "");
        if token.is_empty() {
            return None;
        }
        let flag = match token.as_str() {
            "ctrl" | "control" => &mut ctrl,
            "alt" | "option" => &mut alt,
            "shift" => &mut shift,
            "meta" | "win" | "windows" | "cmd" | "command" | "super" => &mut meta,
            _ => {
                let named = canonical_hotkey_key(&token)?;
                if key.is_some() {
                    return None;
                }
                key = Some(named);
                continue;
            }
        };
        if *flag {
            return None;
        }
        *flag = true;
    }
    let key = key?;
    let function_key = key.len() > 1
        && key.starts_with('f')
        && key[1..]
            .parse::<u32>()
            .map(|n| (1..=24).contains(&n))
            .unwrap_or(false);
    if !ctrl && !alt && !meta && !function_key {
        return None;
    }
    let mut parts: Vec<&str> = Vec::new();
    if ctrl {
        parts.push("ctrl");
    }
    if alt {
        parts.push("alt");
    }
    if shift {
        parts.push("shift");
    }
    if meta {
        parts.push("meta");
    }
    parts.push(&key);
    Some(parts.join("+"))
}

fn canonical_hotkey_key(token: &str) -> Option<String> {
    if token.len() == 1 {
        let c = token.chars().next()?;
        if c.is_ascii_alphanumeric() {
            return Some(token.to_owned());
        }
        return None;
    }
    if let Some(rest) = token.strip_prefix('f') {
        if let Ok(n) = rest.parse::<u32>() {
            if (1..=24).contains(&n) {
                return Some(format!("f{n}"));
            }
        }
        return None;
    }
    let named = match token {
        "space" => "space",
        "enter" | "return" => "enter",
        "tab" => "tab",
        "backspace" => "backspace",
        "delete" | "del" => "delete",
        "insert" | "ins" => "insert",
        "home" => "home",
        "end" => "end",
        "pageup" | "pgup" => "pageup",
        "pagedown" | "pgdn" => "pagedown",
        "arrowup" | "up" => "arrowup",
        "arrowdown" | "down" => "arrowdown",
        "arrowleft" | "left" => "arrowleft",
        "arrowright" | "right" => "arrowright",
        "minus" => "minus",
        "equal" | "equals" => "equal",
        "bracketleft" => "bracketleft",
        "bracketright" => "bracketright",
        "semicolon" => "semicolon",
        "quote" => "quote",
        "comma" => "comma",
        "period" => "period",
        "slash" => "slash",
        "backslash" => "backslash",
        "backquote" | "grave" => "backquote",
        _ => return None,
    };
    Some(named.to_owned())
}

impl Default for Settings {
    fn default() -> Self {
        Self {
            modal_position: ModalPosition::default(),
            watermark_enabled: false,
            watermark_duration_secs: default_watermark_duration_secs(),
            clips_dir: None,
            audio_tracks: AudioTrackSelection::default(),
            game_audio_mode: GameAudioMode::default(),
            card_author: default_card_author(),
            buffer_minutes: default_buffer_minutes(),
            accent_color: AccentColor::default(),
            share_audience: ShareAudience::default(),
            share_audience_asked: false,
            hotkey: default_hotkey(),
            language: None,
            ui_scale_percent: default_ui_scale_percent(),
        }
    }
}

impl Settings {
    /// Seconds a saved clip covers at the configured buffer length.
    pub fn clip_buffer_secs(&self) -> u32 {
        buffer_clip_secs(self.buffer_minutes)
    }

    /// Seconds of ring segments retained at the configured buffer
    /// length (clip window + 60 s slack).
    pub fn ring_keep_secs(&self) -> u32 {
        buffer_ring_keep_secs(self.buffer_minutes)
    }

    /// Clamp values into their supported ranges: watermark duration
    /// (under 2 s the card cannot be read, over 15 s it stops being
    /// a card) and buffer length (`1..=30` minutes, a disk bound).
    pub fn sanitized(mut self) -> Self {
        self.watermark_duration_secs = self.watermark_duration_secs.clamp(2, 15);
        self.buffer_minutes = self
            .buffer_minutes
            .clamp(MIN_BUFFER_MINUTES, MAX_BUFFER_MINUTES);
        // A blank clips folder means "use the default", never a
        // relative path that would scatter clips into the CWD.
        self.clips_dir = self
            .clips_dir
            .map(|dir| dir.trim().to_owned())
            .filter(|dir| !dir.is_empty());
        // Author signature: one line, capped, never blank.
        let author: String = self
            .card_author
            .split_whitespace()
            .collect::<Vec<_>>()
            .join(" ")
            .chars()
            .take(40)
            .collect();
        self.card_author = if author.is_empty() {
            default_card_author()
        } else {
            author
        };
        self.hotkey = canonical_hotkey(&self.hotkey).unwrap_or_else(default_hotkey);
        self.ui_scale_percent = self.ui_scale_percent.clamp(75, 150);
        self.ui_scale_percent = (self.ui_scale_percent + 2) / 5 * 5;
        self
    }
}

/// Resolve where saved clips are written.
///
/// Priority: the folder the user picked in Settings
/// (`Settings::clips_dir`), else `<Videos>/Hundy` — clips are
/// user media meant to be found and shared, so they live with the
/// user's videos (Medal-style), not buried in AppData. When the
/// platform cannot report a Videos folder, fall back to the old
/// `<app_data>/clips` location so saving never breaks. The diary,
/// settings and the temporary capture ring always stay in app data;
/// only finished clips move.
pub fn resolve_clips_dir(
    configured: Option<&str>,
    video_dir: Option<&Path>,
    app_data_dir: &Path,
) -> PathBuf {
    if let Some(dir) = configured.map(str::trim).filter(|dir| !dir.is_empty()) {
        return PathBuf::from(dir);
    }
    match video_dir {
        Some(video_dir) => video_dir.join("Hundy"),
        None => app_data_dir.join("clips"),
    }
}

/// Whether `clip` sits inside any of `roots` (the current clips
/// folder plus the legacy AppData one). Pure path logic: the shell
/// canonicalizes clip and roots before calling, so symlinks and
/// `..` cannot smuggle a path past the check. Legacy clips saved
/// before the move to Videos stay valid for trim/watermark/playback
/// because their root stays in the list — nothing is moved or
/// deleted.
pub fn clip_path_within_roots(clip: &Path, roots: &[PathBuf]) -> bool {
    roots.iter().any(|root| clip.starts_with(root))
}

/// Video extensions accepted when attaching an existing clip from
/// the PC (lowercase, no dot). Common camera / screen-recorder /
/// editor outputs; playback support in the webview varies by codec
/// (an `.mkv`/`.avi` container may not play inline even though it
/// attaches fine — the file is preserved either way).
pub const ATTACHABLE_CLIP_EXTENSIONS: [&str; 5] = ["mp4", "mov", "mkv", "webm", "avi"];

/// Largest attachable clip: 4 GiB. Generous next to a Hundy clip
/// (5 min at the 16 Mbit/s cap is ~600 MB) while still refusing a
/// multi-gigabyte raw recording that would silently duplicate itself
/// into the clips folder.
pub const ATTACH_CLIP_MAX_BYTES: u64 = 4 * 1024 * 1024 * 1024;

/// Final component of a path string, treating both `/` and `\` as
/// separators on every platform: the shell hands us Windows paths,
/// and this pure logic (and its tests) must read them the same way
/// on a Linux dev machine.
fn clip_file_basename(path: &Path) -> String {
    path.to_string_lossy()
        .rsplit(['/', '\\'])
        .next()
        .unwrap_or_default()
        .to_owned()
}

/// The attachable extension of `path`, lowercased, when it is one of
/// [`ATTACHABLE_CLIP_EXTENSIONS`]. Pure name logic — existence and
/// size are the shell's checks.
pub fn attachable_clip_extension(path: &Path) -> Option<String> {
    let basename = clip_file_basename(path);
    let (stem, extension) = basename.rsplit_once('.')?;
    if stem.is_empty() {
        return None;
    }
    let extension = extension.to_lowercase();
    ATTACHABLE_CLIP_EXTENSIONS
        .contains(&extension.as_str())
        .then_some(extension)
}

/// Image extensions accepted when attaching a screenshot from the
/// PC (lowercase, no dot).
pub const ATTACHABLE_IMAGE_EXTENSIONS: [&str; 4] = ["png", "jpg", "jpeg", "webp"];

/// Largest attachable screenshot: 25 MiB (a 4K PNG is well under).
pub const ATTACH_IMAGE_MAX_BYTES: u64 = 25 * 1024 * 1024;

/// The attachable image extension of `path`, lowercased, when it is
/// one of [`ATTACHABLE_IMAGE_EXTENSIONS`].
pub fn attachable_image_extension(path: &Path) -> Option<String> {
    let basename = clip_file_basename(path);
    let (stem, extension) = basename.rsplit_once('.')?;
    if stem.is_empty() {
        return None;
    }
    let extension = extension.to_lowercase();
    ATTACHABLE_IMAGE_EXTENSIONS
        .contains(&extension.as_str())
        .then_some(extension)
}

/// File name for an attached screenshot inside the clips folder:
/// `screenshot-<stem>-<stamp_ms>-<unique>.<ext>`, same sanitizing as
/// attached clips. `None` when the extension is not attachable.
pub fn attached_image_file_name(source: &Path, stamp_ms: u128, unique: u64) -> Option<String> {
    let extension = attachable_image_extension(source)?;
    let basename = clip_file_basename(source);
    let raw_stem = basename
        .rsplit_once('.')
        .map(|(stem, _)| stem.to_owned())
        .unwrap_or(basename);
    let mut stem = String::new();
    for ch in raw_stem.chars() {
        if ch.is_ascii_alphanumeric() || ch == '_' || ch == '-' {
            stem.push(ch);
        } else if !stem.ends_with('-') {
            stem.push('-');
        }
    }
    let stem: String = stem
        .trim_matches('-')
        .chars()
        .take(60)
        .collect::<String>()
        .trim_end_matches('-')
        .to_owned();
    let stem = if stem.is_empty() { "screenshot" } else { &stem };
    Some(format!("screenshot-{stem}-{stamp_ms}-{unique}.{extension}"))
}

/// File name for an attached clip inside the clips folder:
/// `attached-<stem>-<stamp_ms>-<unique>.<ext>`, where `<stem>` is the
/// source name sanitized to `[A-Za-z0-9-_]` (anything else becomes
/// `-`, runs collapse, capped at 60 chars, `"clip"` when nothing
/// survives). The `attached-` prefix keeps it clear of Hundy's
/// own `clip-…` names and of Windows reserved device names, and the
/// stamp + caller-supplied unique counter make collisions a
/// non-event (the shell still creates with `create_new`, so an
/// existing file is never overwritten). `None` when the source
/// extension is not attachable.
pub fn attached_clip_file_name(source: &Path, stamp_ms: u128, unique: u64) -> Option<String> {
    let extension = attachable_clip_extension(source)?;
    let basename = clip_file_basename(source);
    let raw_stem = basename
        .rsplit_once('.')
        .map(|(stem, _)| stem.to_owned())
        .unwrap_or(basename);
    let mut stem = String::new();
    for ch in raw_stem.chars() {
        if ch.is_ascii_alphanumeric() || ch == '_' || ch == '-' {
            stem.push(ch);
        } else if !stem.ends_with('-') {
            stem.push('-');
        }
    }
    let stem: String = stem
        .trim_matches('-')
        .chars()
        .take(60)
        .collect::<String>()
        .trim_end_matches('-')
        .to_owned();
    let stem = if stem.is_empty() { "clip" } else { &stem };
    Some(format!("attached-{stem}-{stamp_ms}-{unique}.{extension}"))
}

/// Settings persistence in a single JSON file, atomic writes like
/// [`DiaryStore`] (temp file in the same directory, then rename).
///
/// Unlike the diary, settings must never block the app: a missing file
/// **or a corrupt/unparseable one** opens as [`Settings::default`]
/// instead of an error. Losing preferences to a hand-edit typo is
/// acceptable; refusing to start over them is not. The next
/// [`SettingsStore::update`] rewrites the file cleanly.
#[derive(Debug)]
pub struct SettingsStore {
    path: PathBuf,
    settings: Settings,
}

impl SettingsStore {
    /// Open the settings at `path`. Infallible by design: missing,
    /// empty, unreadable, or corrupt files all yield defaults (see the
    /// type-level doc comment).
    pub fn open(path: &Path) -> Self {
        let settings = std::fs::read_to_string(path)
            .ok()
            .and_then(|contents| serde_json::from_str::<Settings>(&contents).ok())
            .map(Settings::sanitized)
            .unwrap_or_default();
        Self {
            path: path.to_path_buf(),
            settings,
        }
    }

    /// Current settings (always sanitized).
    pub fn get(&self) -> Settings {
        self.settings.clone()
    }

    /// Replace the settings: sanitize, persist atomically, and only
    /// then commit in memory. On a persistence error the previous
    /// settings stay in effect (rollback) and the error is returned.
    /// Returns the settings as stored (post-sanitize).
    pub fn update(&mut self, settings: Settings) -> Result<Settings, String> {
        let settings = settings.sanitized();
        let json = serde_json::to_string_pretty(&settings)
            .map_err(|e| format!("failed to serialize settings: {e}"))?;
        write_json_atomic(&self.path, &json, "settings")?;
        self.settings = settings.clone();
        Ok(settings)
    }
}

/// Atomically write `json` to `path`: temp file in the same directory,
/// flush to disk, rename over the target. Same pattern as the diary's
/// save, so a crash mid-write cannot leave a torn file.
fn write_json_atomic(path: &Path, json: &str, label: &str) -> Result<(), String> {
    if let Some(parent) = path.parent() {
        if !parent.as_os_str().is_empty() {
            std::fs::create_dir_all(parent).map_err(|e| {
                format!(
                    "failed to create {label} directory {}: {e}",
                    parent.display()
                )
            })?;
        }
    }
    static TEMP_COUNTER: AtomicU64 = AtomicU64::new(0);
    let temp_path = path.with_extension(format!(
        "json.tmp-{}-{}",
        std::process::id(),
        TEMP_COUNTER.fetch_add(1, Ordering::Relaxed)
    ));
    let write_result = (|| -> std::io::Result<()> {
        use std::io::Write;
        let mut file = std::fs::File::create(&temp_path)?;
        file.write_all(json.as_bytes())?;
        file.write_all(b"\n")?;
        file.sync_all()?;
        drop(file);
        std::fs::rename(&temp_path, path)
    })();
    if let Err(e) = write_result {
        let _ = std::fs::remove_file(&temp_path);
        return Err(format!("failed to write {label} {}: {e}", path.display()));
    }
    Ok(())
}

/// Physical-pixel position of the modal window on a monitor.
///
/// `monitor_x`/`monitor_y`/`monitor_w`/`monitor_h` are the monitor's
/// physical geometry; `window_w`/`window_h` are the window's *logical*
/// size and `scale` the monitor's scale factor, so the physical window
/// size is `window * scale`. Margins are logical too (16 px sides,
/// 48 px bottom — the bottom margin clears the Windows taskbar) and
/// scale with the monitor.
///
/// The 9 grid positions: columns pin left (16 px), center, or right
/// (16 px); rows pin top (16 px), center, or bottom (48 px, clearing
/// the taskbar in the sized-window fallback). The HUD stage itself
/// covers the work area and the frontend places the card.
///
/// The result is clamped inside the monitor; a window larger than the
/// monitor pins to the monitor's top-left corner.
#[allow(clippy::too_many_arguments)]
pub fn modal_position_xy(
    position: ModalPosition,
    monitor_x: i32,
    monitor_y: i32,
    monitor_w: u32,
    monitor_h: u32,
    window_w: f64,
    window_h: f64,
    scale: f64,
) -> (i32, i32) {
    let scale = if scale.is_finite() && scale > 0.0 {
        scale
    } else {
        1.0
    };
    let (mx, my) = (f64::from(monitor_x), f64::from(monitor_y));
    let (mw, mh) = (f64::from(monitor_w), f64::from(monitor_h));
    let (ww, wh) = (window_w.max(0.0) * scale, window_h.max(0.0) * scale);
    let side_margin = 16.0 * scale;
    use ModalPosition::*;
    let x = match position {
        LeftTop | LeftMiddle | LeftBottom => mx + side_margin,
        CenterTop | Center | CenterBottom => mx + (mw - ww) / 2.0,
        RightTop | RightMiddle | RightBottom => mx + mw - ww - side_margin,
    };
    let y = match position {
        LeftTop | CenterTop | RightTop => my + side_margin,
        LeftMiddle | Center | RightMiddle => my + (mh - wh) / 2.0,
        LeftBottom | CenterBottom | RightBottom => my + mh - wh - 48.0 * scale,
    };
    let clamp_axis = |value: f64, origin: f64, monitor_len: f64, window_len: f64| -> i32 {
        let max = origin + (monitor_len - window_len).max(0.0);
        value.clamp(origin, max).round() as i32
    };
    (clamp_axis(x, mx, mw, ww), clamp_axis(y, my, mh, wh))
}

// ---------------------------------------------------------------------------
// Main-window geometry (pure logic; the shell owns the window)
// ---------------------------------------------------------------------------

/// Saved main-window geometry, physical pixels. Kept in its own
/// `window-state.json` next to settings, never inside `Settings`:
/// the frontend rewrites settings wholesale from its normalized
/// copy, and geometry it does not know about would be wiped on the
/// first Settings save. `maximized` rides along so a maximized
/// window reopens maximized over its last unmaximized geometry.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub struct WindowState {
    pub x: i32,
    pub y: i32,
    pub width: u32,
    pub height: u32,
    #[serde(default)]
    pub maximized: bool,
}

/// Centered top-left for a `width`x`height` window inside a monitor
/// rect `(x, y, width, height)`, all physical pixels. A window
/// larger than the monitor pins to the monitor's top-left.
pub fn centered_window_position(
    monitor: (i32, i32, u32, u32),
    width: u32,
    height: u32,
) -> (i32, i32) {
    let (mx, my, mw, mh) = monitor;
    (
        mx + (i64::from(mw) - i64::from(width)).max(0) as i32 / 2,
        my + (i64::from(mh) - i64::from(height)).max(0) as i32 / 2,
    )
}

/// Validate a saved geometry against the monitors that exist now
/// (rects in physical pixels, work areas). Returns the geometry to
/// restore, clamped fully inside the monitor it mostly lives on,
/// or `None` when it no longer makes sense -- absurd size, or so
/// little of it on any monitor that the titlebar would be
/// unreachable (monitor unplugged, resolution changed) -- and the
/// caller should center on the primary monitor instead. Partially
/// off-screen but reachable is respected, pulled back inside.
pub fn sane_window_state(
    state: WindowState,
    monitors: &[(i32, i32, u32, u32)],
) -> Option<WindowState> {
    if !(400..=20_000).contains(&state.width) || !(300..=20_000).contains(&state.height) {
        return None;
    }
    let (x0, y0) = (i64::from(state.x), i64::from(state.y));
    let (x1, y1) = (x0 + i64::from(state.width), y0 + i64::from(state.height));
    // The monitor holding the largest visible slice of the window.
    let (monitor, overlap_w, overlap_h) = monitors
        .iter()
        .map(|&(mx, my, mw, mh)| {
            let ow = (x1.min(i64::from(mx) + i64::from(mw)) - x0.max(i64::from(mx))).max(0);
            let oh = (y1.min(i64::from(my) + i64::from(mh)) - y0.max(i64::from(my))).max(0);
            ((mx, my, mw, mh), ow, oh)
        })
        .max_by_key(|&(_, ow, oh)| ow * oh)?;
    // Reachable means a real strip of titlebar to grab: at least
    // 160px wide and 48px tall on some monitor.
    if overlap_w < 160 || overlap_h < 48 {
        return None;
    }
    let (mx, my, mw, mh) = monitor;
    let clamp_axis = |value: i32, origin: i32, monitor_len: u32, window_len: u32| {
        let max = i64::from(origin) + (i64::from(monitor_len) - i64::from(window_len)).max(0);
        i64::from(value).clamp(i64::from(origin), max) as i32
    };
    Some(WindowState {
        x: clamp_axis(state.x, mx, mw, state.width),
        y: clamp_axis(state.y, my, mh, state.height),
        ..state
    })
}

// ---------------------------------------------------------------------------
// Clip trimming (pure logic; the shell runs ffmpeg)
// ---------------------------------------------------------------------------

/// A cut range inside a saved clip, in seconds from the clip start.
/// The editor only ever cuts the past: `end_secs` never exceeds the
/// clip's duration (enforced by [`TrimRange::validate`]).
#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
pub struct TrimRange {
    pub start_secs: f64,
    pub end_secs: f64,
}

impl TrimRange {
    /// Validate against the clip's `duration_secs`: both bounds must
    /// be finite, they are clamped into `0..=duration_secs` (so a cut
    /// can never reach past the end of the clip), the end must be
    /// after the start, and the result must be at least 1 second
    /// long. Returns the clamped range to actually cut.
    pub fn validate(&self, duration_secs: f64) -> Result<TrimRange, String> {
        if !duration_secs.is_finite() || duration_secs <= 0.0 {
            return Err(format!(
                "clip duration must be positive, got {duration_secs}"
            ));
        }
        if !self.start_secs.is_finite() || !self.end_secs.is_finite() {
            return Err("trim start and end must be numbers".to_owned());
        }
        let start_secs = self.start_secs.clamp(0.0, duration_secs);
        let end_secs = self.end_secs.clamp(0.0, duration_secs);
        if end_secs <= start_secs {
            return Err(format!(
                "trim end ({end_secs:.1}s) must be after the start ({start_secs:.1}s)"
            ));
        }
        if end_secs - start_secs < 1.0 {
            return Err("trimmed clip must be at least 1 second long".to_owned());
        }
        Ok(TrimRange {
            start_secs,
            end_secs,
        })
    }

    /// Length of the range in seconds (never negative).
    pub fn len_secs(&self) -> f64 {
        (self.end_secs - self.start_secs).max(0.0)
    }
}

/// ffmpeg arguments to cut `trim` out of `input` into `out` with
/// stream copy — no re-encode, so cutting a 5-minute clip takes
/// seconds and loses no quality.
///
/// `-ss` before `-i` seeks by keyframe: the cut starts at the
/// keyframe at or before `start_secs`, so with the capture ring's
/// [`KEYFRAME_INTERVAL_SECS`]-second keyframe interval the real start
/// is precise to roughly 2 seconds (it can begin up to ~2 s early,
/// never late). `-t` then bounds the length, `-map 0` keeps every
/// track (video + Game/Discord/Microphone), and
/// `-avoid_negative_ts make_zero` rebases timestamps so players do
/// not show a negative or offset start.
/// `-metadata:s:a:<i> title=<title>` pairs re-applying audio track
/// titles. ffmpeg does not carry the MP4 track-name atom through a
/// remux/re-encode (verified against a real 3-track clip: titles
/// vanish), so every derived-clip operation probes the input's
/// tracks and re-applies the titles explicitly.
pub fn audio_title_metadata_args(titles: &[String]) -> Vec<String> {
    let mut args = Vec::new();
    for (i, title) in titles.iter().enumerate() {
        args.push(format!("-metadata:s:a:{i}"));
        args.push(format!("title={title}"));
    }
    args
}

pub fn build_trim_args(
    input: &Path,
    trim: &TrimRange,
    audio_titles: &[String],
    out: &Path,
) -> Vec<String> {
    let mut args = vec![
        "-hide_banner".into(),
        "-loglevel".into(),
        "error".into(),
        "-nostdin".into(),
        "-y".into(),
        "-ss".into(),
        format!("{:.3}", trim.start_secs),
        "-i".into(),
        input.to_string_lossy().into_owned(),
        "-t".into(),
        format!("{:.3}", trim.len_secs()),
        "-map".into(),
        "0".into(),
        "-c".into(),
        "copy".into(),
        "-avoid_negative_ts".into(),
        "make_zero".into(),
    ];
    args.extend(audio_title_metadata_args(audio_titles));
    args.push(out.to_string_lossy().into_owned());
    args
}

// ---------------------------------------------------------------------------
// Capture ring planning (pure logic; the shell runs ffmpeg)
// ---------------------------------------------------------------------------

/// One recorded segment of the capture ring buffer.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Segment {
    pub path: PathBuf,
    /// Unix timestamp (seconds) when recording of this segment started.
    pub started_unix: u64,
    pub duration_secs: u32,
}

impl Segment {
    fn ended_unix(&self) -> u64 {
        self.started_unix
            .saturating_add(u64::from(self.duration_secs))
    }
}

/// Plan a clip covering the last `want_secs` seconds up to `now_unix`.
///
/// Returns, in chronological order, the segments overlapping the window
/// `[now_unix - want_secs, now_unix)`. Segments older than the window are
/// discarded; when the ring does not cover the whole window (recording
/// started recently, gaps, …) whatever coverage exists is returned,
/// possibly an empty vector. Input order does not matter.
pub fn plan_clip(segments: &[Segment], now_unix: u64, want_secs: u32) -> Vec<PathBuf> {
    if want_secs == 0 {
        return Vec::new();
    }
    let window_start = now_unix.saturating_sub(u64::from(want_secs));
    let mut selected: Vec<&Segment> = segments
        .iter()
        .filter(|s| s.ended_unix() > window_start && s.started_unix < now_unix)
        .collect();
    selected.sort_by_key(|s| s.started_unix);
    selected.into_iter().map(|s| s.path.clone()).collect()
}

/// Segments that can be deleted because they end at or before
/// `now_unix - keep_secs`, i.e. they no longer overlap the retained
/// window. Returned in chronological order; input order does not matter.
pub fn segments_to_prune(segments: &[Segment], now_unix: u64, keep_secs: u32) -> Vec<PathBuf> {
    let cutoff = now_unix.saturating_sub(u64::from(keep_secs));
    let mut pruned: Vec<&Segment> = segments
        .iter()
        .filter(|s| s.ended_unix() <= cutoff)
        .collect();
    pruned.sort_by_key(|s| s.started_unix);
    pruned.into_iter().map(|s| s.path.clone()).collect()
}

// ---------------------------------------------------------------------------
// Matching a running game
// ---------------------------------------------------------------------------

/// Match a running process to an installed game.
///
/// Primary signal: the process executable path lives inside the game's
/// install directory (case-insensitive, `/` and `\` treated alike, and the
/// match must end on a path boundary so `…/common/Game 2/…` never matches
/// a game installed in `…/common/Game`). When several install dirs match
/// (nested installs), the longest — most specific — wins.
///
/// Fallback: the window title equals the game name, or contains it
/// (case-insensitive; longest matching name wins). Either signal may be
/// empty.
pub fn match_running_game<'a>(
    games: &'a [InstalledGame],
    process_path: &str,
    window_title: &str,
) -> Option<&'a InstalledGame> {
    let process = normalize_path(process_path);
    if !process.is_empty() {
        let best = games
            .iter()
            .filter(|game| {
                let install_dir = normalize_path(&game.install_dir);
                !install_dir.is_empty()
                    && (process == install_dir
                        || process
                            .strip_prefix(&install_dir)
                            .is_some_and(|rest| rest.starts_with('/')))
            })
            .max_by_key(|game| normalize_path(&game.install_dir).len());
        if best.is_some() {
            return best;
        }
    }

    let title = window_title.trim().to_lowercase();
    if title.is_empty() {
        return None;
    }
    if let Some(exact) = games
        .iter()
        .find(|game| game.name.trim().to_lowercase() == title)
    {
        return Some(exact);
    }
    games
        .iter()
        .filter(|game| {
            let name = game.name.trim().to_lowercase();
            !name.is_empty() && title.contains(&name)
        })
        .max_by_key(|game| game.name.trim().len())
}

/// Lowercase a path, unify separators to `/`, and drop trailing slashes.
fn normalize_path(path: &str) -> String {
    path.trim()
        .replace('\\', "/")
        .trim_end_matches('/')
        .to_lowercase()
}

// ---------------------------------------------------------------------------
// Capture media planning: encoder choice, audio tracks, mux arguments
// (pure logic; the shell probes/runs ffmpeg and WASAPI)
// ---------------------------------------------------------------------------

/// Capture frame rate. 60 fps is the product target ("FPS alto"): the
/// replay buffer exists to save game endings, and 30 fps visibly judders
/// on a 60 Hz+ display. Hardware encoders (NVENC/AMF) do 1080p60 without
/// touching game CPU; libx264 veryfast is the software fallback.
pub const CAPTURE_FPS: u32 = 60;

/// Seconds of replay buffer a saved clip covers at the default
/// buffer length (5 minutes — long enough for a boss kill plus its
/// lead-in, short enough that the trim editor, not the buffer,
/// decides what actually ships). The configured length lives in
/// [`Settings::buffer_minutes`]; see [`buffer_clip_secs`].
pub const CLIP_BUFFER_SECS: u32 = 300;

/// Seconds of ring segments retained before pruning at the default
/// buffer length: the clip window plus a minute of slack, so a save
/// pressed a few seconds late (or a segment still being written)
/// never shortens the clip. See [`buffer_ring_keep_secs`].
pub const RING_KEEP_SECS: u32 = 360;

/// Keyframe interval of the capture encode, in seconds, independent
/// of the ring segment length. 2 s is the trade-off that makes
/// stream-copy trimming precise to ~2 s (see [`build_trim_args`])
/// without the bitrate cost of 1 s GOPs; the 10 s ring segments
/// still cut exactly on keyframes because 10 is a multiple of 2.
pub const KEYFRAME_INTERVAL_SECS: u32 = 2;

/// Audio is captured as 48 kHz stereo float32 WAV segments (see the
/// shell's WASAPI threads) and only encoded to AAC when a clip is saved,
/// so the ring never pays an encode cost and tracks stay editable.
pub const AUDIO_SAMPLE_RATE: u32 = 48_000;
pub const AUDIO_CHANNELS: u16 = 2;
/// Bytes per audio frame in the ring WAVs (float32 × stereo).
pub const AUDIO_BYTES_PER_FRAME: usize = 4 * AUDIO_CHANNELS as usize;

/// H.264 encoder for the replay buffer, best first.
///
/// NVENC (RTX-class GPUs) and AMF (Radeon) encode on dedicated silicon
/// and can consume `ddagrab`'s D3D11 frames directly — zero-copy, no
/// `hwdownload`, no CPU color conversion. libx264 is the universal
/// fallback but needs the frames downloaded to system memory, and at
/// 1080p60 it competes with the game for CPU.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub enum VideoEncoder {
    Nvenc,
    Amf,
    Qsv,
    X264,
    OpenH264,
}

impl VideoEncoder {
    /// All encoders in preference order.
    /// Hardware first, then libx264 (only in GPL builds a user may
    /// already have), then OpenH264 — the software encoder in the
    /// bundled LGPL ffmpeg, so a machine with no usable GPU encoder
    /// still captures without any GPL component.
    pub const PREFERENCE: [VideoEncoder; 5] = [
        VideoEncoder::Nvenc,
        VideoEncoder::Amf,
        VideoEncoder::Qsv,
        VideoEncoder::X264,
        VideoEncoder::OpenH264,
    ];

    /// ffmpeg encoder name.
    pub fn ffmpeg_name(self) -> &'static str {
        match self {
            VideoEncoder::Nvenc => "h264_nvenc",
            VideoEncoder::Amf => "h264_amf",
            VideoEncoder::Qsv => "h264_qsv",
            VideoEncoder::X264 => "libx264",
            VideoEncoder::OpenH264 => "libopenh264",
        }
    }

    /// Short label for status messages.
    pub fn label(self) -> &'static str {
        match self {
            VideoEncoder::Nvenc => "NVENC",
            VideoEncoder::Amf => "AMF",
            VideoEncoder::Qsv => "Quick Sync",
            VideoEncoder::X264 => "libx264",
            VideoEncoder::OpenH264 => "OpenH264",
        }
    }

    /// Whether this encoder can take `ddagrab` D3D11 frames directly.
    /// libx264 cannot, so its filter chain must `hwdownload` first.
    pub fn zero_copy_ddagrab(self) -> bool {
        matches!(self, VideoEncoder::Nvenc | VideoEncoder::Amf)
    }

    /// Hard bitrate ceiling (bits/s) the encoder args enforce. This is
    /// what bounds clip size; quality-based rate control (CQ/CRF) keeps
    /// typical scenes well under it.
    pub fn max_bitrate_bps(self) -> u64 {
        match self {
            // 16 Mbit/s at 1080p60 ≈ 0.13 bits/pixel: generous for CQ 23,
            // only reached in high-motion/high-detail scenes.
            VideoEncoder::Nvenc | VideoEncoder::Amf | VideoEncoder::Qsv => 16_000_000,
            // Software encoding gets a tighter ceiling: CRF 21 veryfast
            // rarely needs more, and smaller files are the point.
            VideoEncoder::X264 | VideoEncoder::OpenH264 => 12_000_000,
        }
    }

    /// Assumed typical bitrate (bits/s) for size estimates: CQ 23 /
    /// CRF 21 on real game content lands around 8–12 Mbit/s at 1080p60;
    /// static or slow scenes much less. An estimate, not a promise.
    pub fn typical_bitrate_bps(self) -> u64 {
        match self {
            VideoEncoder::Nvenc => 10_000_000,
            VideoEncoder::Amf => 11_000_000,
            VideoEncoder::Qsv => 10_000_000,
            VideoEncoder::X264 => 9_000_000,
            // OpenH264 is less efficient than x264 at the same quality;
            // the estimate says so instead of promising x264 sizes.
            VideoEncoder::OpenH264 => 10_000_000,
        }
    }
}

/// Parse `ffmpeg -hide_banner -encoders` output and return the usable
/// H.264 encoders in preference order (NVENC > AMF > Quick Sync > libx264 > OpenH264).
///
/// Lines look like ` V....D h264_nvenc   NVIDIA NVENC H.264 encoder`.
/// Only the exact encoder-name column counts — a description mentioning
/// "nvenc" must not conjure an encoder the build does not have. Note
/// presence in the list does not prove the GPU/driver works; the shell
/// still falls back if ffmpeg dies on startup.
pub fn parse_encoders(encoders_output: &str) -> Vec<VideoEncoder> {
    let mut present: HashSet<&str> = HashSet::new();
    for line in encoders_output.lines() {
        let mut columns = line.split_whitespace();
        let (Some(flags), Some(name)) = (columns.next(), columns.next()) else {
            continue;
        };
        // Encoder rows start with a 6-char capability flag column whose
        // first char is the media type (V/A/S). This skips the header
        // ("Encoders:", "V..... = Video", "------").
        if flags.len() == 6 && flags.starts_with('V') {
            present.insert(name);
        }
    }
    VideoEncoder::PREFERENCE
        .into_iter()
        .filter(|encoder| present.contains(encoder.ffmpeg_name()))
        .collect()
}

/// The best encoder in an `ffmpeg -encoders` listing, if any.
pub fn choose_encoder(encoders_output: &str) -> Option<VideoEncoder> {
    parse_encoders(encoders_output).into_iter().next()
}

/// Fallback chain starting at `preferred`: e.g. NVENC → AMF → libx264.
/// The shell walks this when ffmpeg exits immediately (encoder listed
/// but no usable GPU/driver behind it).
pub fn encoder_fallback_chain(preferred: VideoEncoder) -> Vec<VideoEncoder> {
    VideoEncoder::PREFERENCE
        .into_iter()
        .skip_while(|encoder| *encoder != preferred)
        .collect()
}

/// ffmpeg output arguments for one encoder at `fps`, targeting
/// 1080p60-class quality with a bounded file size.
///
/// * NVENC: preset `p5` (quality-leaning; `p6`/`p7` cost encoder time
///   for little gain at this bitrate), constant-quality VBR (`-cq 23`,
///   `-b:v 0`) capped at 16 Mbit/s. CQ keeps quiet scenes tiny, which
///   is where the "small weight" comes from; the cap bounds the rest.
/// * AMF: `balanced` quality with peak-constrained VBR targeting
///   12 Mbit/s, capped at 16 Mbit/s (AMF's CQP mode ignores bitrate
///   caps, so VBR-peak is how the size bound is enforced).
/// * libx264: `veryfast` + CRF 21 capped at 12 Mbit/s. `ultrafast`
///   (the old setting) wastes ~40% bitrate for the same quality;
///   `veryfast` at 1080p60 is fine on a 6-core Ryzen alongside a game,
///   and CRF 21 is visually near-lossless for diary clips.
///
/// All three force a keyframe every [`KEYFRAME_INTERVAL_SECS`]
/// seconds (GOP = `fps * 2`) and disable scene-cut keyframes where
/// the encoder allows it. The GOP no longer follows `segment_secs`:
/// 10 s ring segments still cut cleanly on keyframes (10 is a
/// multiple of 2, so the segment grid and the keyframe grid align),
/// concat stream-copy stays valid, and stream-copy trimming gains
/// ~2 s precision (see [`build_trim_args`]). `segment_secs` is kept
/// in the signature for call-site clarity and future tuning; it no
/// longer changes the output.
pub fn encoder_args(encoder: VideoEncoder, fps: u32, _segment_secs: u32) -> Vec<String> {
    let gop = (fps.max(1) * KEYFRAME_INTERVAL_SECS).to_string();
    let maxrate = format!("{}M", encoder.max_bitrate_bps() / 1_000_000);
    let bufsize = format!("{}M", encoder.max_bitrate_bps() * 2 / 1_000_000);
    let mut args: Vec<String> = vec!["-c:v".into(), encoder.ffmpeg_name().into()];
    match encoder {
        VideoEncoder::Nvenc => args.extend([
            "-preset".into(),
            "p5".into(),
            "-tune".into(),
            "hq".into(),
            "-rc".into(),
            "vbr".into(),
            "-cq".into(),
            "23".into(),
            "-b:v".into(),
            "0".into(),
            "-maxrate".into(),
            maxrate,
            "-bufsize".into(),
            bufsize,
            "-profile:v".into(),
            "high".into(),
            // No scene-cut keyframes: segments must start on keyframes
            // exactly on the ring grid.
            "-no-scenecut".into(),
            "1".into(),
        ]),
        VideoEncoder::Amf => args.extend([
            "-quality".into(),
            "balanced".into(),
            "-rc".into(),
            "vbr_peak".into(),
            "-b:v".into(),
            "12M".into(),
            "-maxrate".into(),
            maxrate,
            "-bufsize".into(),
            bufsize,
        ]),
        VideoEncoder::Qsv => args.extend([
            "-preset".into(),
            "medium".into(),
            "-global_quality".into(),
            "23".into(),
            "-b:v".into(),
            "0".into(),
            "-maxrate".into(),
            maxrate,
            "-bufsize".into(),
            bufsize,
        ]),
        VideoEncoder::OpenH264 => args.extend([
            // No CRF in OpenH264: capped VBR is the rate control.
            // Slightly higher target than x264's CRF 21 for similar
            // perceived quality; the 12 Mbit/s ceiling still bounds it.
            "-b:v".into(),
            "10M".into(),
            "-maxrate".into(),
            maxrate,
            "-bufsize".into(),
            bufsize,
            "-pix_fmt".into(),
            "yuv420p".into(),
            "-profile:v".into(),
            "high".into(),
        ]),
        VideoEncoder::X264 => args.extend([
            "-preset".into(),
            "veryfast".into(),
            "-crf".into(),
            "21".into(),
            "-maxrate".into(),
            maxrate,
            "-bufsize".into(),
            bufsize,
            "-pix_fmt".into(),
            "yuv420p".into(),
            "-profile:v".into(),
            "high".into(),
            "-sc_threshold".into(),
            "0".into(),
        ]),
    }
    args.extend(["-g".into(), gop]);
    args
}

/// The lavfi filter string for Desktop Duplication capture.
///
/// With a hardware encoder the D3D11 frames go straight to the encoder
/// (zero-copy). libx264 needs them in system memory as BGRA first —
/// that download + conversion is exactly the CPU cost NVENC avoids.
pub fn ddagrab_filter(encoder: VideoEncoder, fps: u32) -> String {
    if encoder.zero_copy_ddagrab() {
        format!("ddagrab=output_idx=0:framerate={fps}")
    } else {
        format!("ddagrab=output_idx=0:framerate={fps},hwdownload,format=bgra")
    }
}

/// One independently-recorded audio layer of a clip.
///
/// The three layers are separate MP4 tracks (not mixed), so the diary
/// clip can be rebalanced or muted per layer in any editor/player:
/// game/system sound, Discord voice chat, and the player's microphone.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub enum AudioTrackKind {
    Game,
    Discord,
    Mic,
}

impl AudioTrackKind {
    /// Canonical track order in the MP4 (game first: it is the default
    /// track players pick).
    pub const ALL: [AudioTrackKind; 3] = [
        AudioTrackKind::Game,
        AudioTrackKind::Discord,
        AudioTrackKind::Mic,
    ];

    /// Ring subdirectory for this track's WAV segments.
    pub fn dir_name(self) -> &'static str {
        match self {
            AudioTrackKind::Game => "audio-game",
            AudioTrackKind::Discord => "audio-discord",
            AudioTrackKind::Mic => "audio-mic",
        }
    }

    /// MP4 track title metadata.
    pub fn title(self) -> &'static str {
        match self {
            AudioTrackKind::Game => "Game",
            AudioTrackKind::Discord => "Discord",
            AudioTrackKind::Mic => "Microphone",
        }
    }

    /// AAC bitrate for this layer. Game audio gets 192 kbit/s (music,
    /// effects, stereo image); voice layers are transparent well below
    /// that — 128 kbit/s stereo AAC is generous for speech and keeps
    /// the three-track total at 448 kbit/s (~16.8 MB per 5-minute clip).
    pub fn aac_bitrate_bps(self) -> u32 {
        match self {
            AudioTrackKind::Game => 192_000,
            AudioTrackKind::Discord | AudioTrackKind::Mic => 128_000,
        }
    }
}

impl AudioTrackKind {
    /// Inverse of [`AudioTrackKind::title`], for recognizing the
    /// tracks of an already-saved clip.
    pub fn from_title(title: &str) -> Option<AudioTrackKind> {
        AudioTrackKind::ALL
            .into_iter()
            .find(|kind| kind.title().eq_ignore_ascii_case(title.trim()))
    }
}

/// Audio tracks found in a saved clip: `(stream index, kind)` in
/// stream order, parsed from `ffmpeg -i` stderr. Hundy titles
/// every layer track (`Game`/`Discord`/`Microphone`, see
/// `build_mux_args`), so the title metadata identifies the layer
/// even when an absent layer shifted the indices. Unrecognized
/// audio tracks are omitted — callers must treat "no recognized
/// tracks" as "leave the clip alone", never as "drop everything".
pub fn parse_clip_audio_tracks(ffmpeg_stderr: &str) -> Vec<(usize, AudioTrackKind)> {
    let mut tracks = Vec::new();
    let mut current_audio: Option<usize> = None;
    for line in ffmpeg_stderr.lines() {
        let line = line.trim();
        if let Some(rest) = line.strip_prefix("Stream #0:") {
            current_audio = None;
            if rest.contains(": Audio:") {
                let index: String = rest.chars().take_while(|c| c.is_ascii_digit()).collect();
                current_audio = index.parse().ok();
            }
            continue;
        }
        if let Some(index) = current_audio {
            // MP4 stores the track title in the `name` atom, so
            // ffmpeg reads it back as `name`, not `title` (verified
            // against a real 3-track clip). Accept both.
            let meta = line
                .strip_prefix("title")
                .or_else(|| line.strip_prefix("name"));
            if let Some(meta) = meta {
                if let Some((_, value)) = meta.split_once(':') {
                    if let Some(kind) = AudioTrackKind::from_title(value) {
                        tracks.push((index, kind));
                        current_audio = None;
                    }
                }
            }
        }
    }
    tracks
}

/// ffmpeg arguments to rewrite `input` keeping only the audio
/// streams in `keep_stream_indices` (video always kept). Pure
/// stream copy — dropping a layer costs a remux of seconds, no
/// re-encode. Kept tracks get their titles re-applied (see
/// [`audio_title_metadata_args`]).
pub fn build_track_select_args(
    input: &Path,
    keep: &[(usize, AudioTrackKind)],
    out: &Path,
) -> Vec<String> {
    let mut args: Vec<String> = vec![
        "-hide_banner".into(),
        "-loglevel".into(),
        "error".into(),
        "-nostdin".into(),
        "-y".into(),
        "-i".into(),
        input.to_string_lossy().into_owned(),
        "-map".into(),
        "0:v".into(),
    ];
    for (index, _) in keep {
        args.extend(["-map".into(), format!("0:{index}")]);
    }
    args.extend([
        "-c".into(),
        "copy".into(),
        "-avoid_negative_ts".into(),
        "make_zero".into(),
    ]);
    let titles: Vec<String> = keep
        .iter()
        .map(|(_, kind)| kind.title().to_owned())
        .collect();
    args.extend(audio_title_metadata_args(&titles));
    args.push(out.to_string_lossy().into_owned());
    args
}

/// Encoding plan for one audio track in a saved clip.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct AudioTrackPlan {
    pub kind: AudioTrackKind,
    pub title: String,
    pub bitrate_bps: u32,
}

/// Plan the audio tracks for a clip from the layers that actually have
/// segments covering the window. Output is in canonical order,
/// deduplicated; unknown/absent layers are simply not planned (a clip
/// without Discord running has Game + Microphone, no error).
pub fn plan_audio_tracks(available: &[AudioTrackKind]) -> Vec<AudioTrackPlan> {
    AudioTrackKind::ALL
        .into_iter()
        .filter(|kind| available.contains(kind))
        .map(|kind| AudioTrackPlan {
            kind,
            title: kind.title().to_owned(),
            bitrate_bps: kind.aac_bitrate_bps(),
        })
        .collect()
}

/// Estimated clip size: typical (quality-based rate control on real
/// content) and worst case (every stream pinned at its cap).
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct ClipSizeEstimate {
    pub typical_bytes: u64,
    pub max_bytes: u64,
}

/// Estimate the size of a `duration_secs` clip. For the 5-minute
/// default ([`CLIP_BUFFER_SECS`]) with NVENC and all three audio
/// tracks this is roughly 392 MB typical / 615 MB worst case at
/// 1080p60 — the price of CQ 23; quiet scenes land far below the
/// typical figure, and the trim editor cuts most clips down.
pub fn estimate_clip_size(
    encoder: VideoEncoder,
    duration_secs: u32,
    tracks: &[AudioTrackPlan],
) -> ClipSizeEstimate {
    let audio_bps: u64 = tracks.iter().map(|t| u64::from(t.bitrate_bps)).sum();
    let secs = u64::from(duration_secs);
    ClipSizeEstimate {
        typical_bytes: (encoder.typical_bitrate_bps() + audio_bps) * secs / 8,
        max_bytes: (encoder.max_bitrate_bps() + audio_bps) * secs / 8,
    }
}

/// Start of the ring-grid segment containing `unix`, for a grid of
/// `segment_secs` aligned to the Unix epoch. Audio segments rotate on
/// this grid (`seg-<aligned unix>.wav`), which is what makes audio and
/// video segments comparable by timestamp at mux time.
pub fn aligned_segment_start(unix: u64, segment_secs: u32) -> u64 {
    let segment = u64::from(segment_secs.max(1));
    unix - unix % segment
}

/// Filename of an audio ring segment starting at `started_unix`.
pub fn audio_segment_filename(started_unix: u64) -> String {
    format!("seg-{started_unix}.wav")
}

/// Parse an audio ring segment filename back to its start timestamp.
pub fn parse_audio_segment_filename(name: &str) -> Option<u64> {
    name.strip_prefix("seg-")?
        .strip_suffix(".wav")?
        .parse()
        .ok()
}

/// 44-byte canonical WAV header for float32 PCM (format tag 3).
///
/// The shell writes this with `data_bytes = 0` when a segment opens and
/// rewrites it with the real size when the segment rotates closed, so a
/// finished segment is always a valid WAV and an in-progress one reads
/// as empty (and is excluded from muxing by timestamp anyway).
pub fn wav_header(data_bytes: u32, sample_rate: u32, channels: u16) -> [u8; 44] {
    let bytes_per_frame = u32::from(channels) * 4;
    let mut header = [0u8; 44];
    header[0..4].copy_from_slice(b"RIFF");
    header[4..8].copy_from_slice(&(36u32.saturating_add(data_bytes)).to_le_bytes());
    header[8..12].copy_from_slice(b"WAVE");
    header[12..16].copy_from_slice(b"fmt ");
    header[16..20].copy_from_slice(&16u32.to_le_bytes()); // fmt chunk size
    header[20..22].copy_from_slice(&3u16.to_le_bytes()); // IEEE float
    header[22..24].copy_from_slice(&channels.to_le_bytes());
    header[24..28].copy_from_slice(&sample_rate.to_le_bytes());
    header[28..32].copy_from_slice(&(sample_rate * bytes_per_frame).to_le_bytes());
    header[32..34].copy_from_slice(&(bytes_per_frame as u16).to_le_bytes());
    header[34..36].copy_from_slice(&32u16.to_le_bytes()); // bits per sample
    header[36..40].copy_from_slice(b"data");
    header[40..44].copy_from_slice(&data_bytes.to_le_bytes());
    header
}

/// Contents of an ffmpeg concat-demuxer list file for `paths`
/// (single-quoted, embedded quotes escaped the concat way).
pub fn concat_list_contents(paths: &[PathBuf]) -> String {
    let mut list = String::new();
    for path in paths {
        let escaped = path.to_string_lossy().replace('\'', "'\\''");
        list.push_str(&format!("file '{escaped}'\n"));
    }
    list
}

/// A planned audio track input for the mux: which WAV segments, and how
/// they line up against the video window.
///
/// Synchronization model: video segments carry an approximate start
/// (segment mtime minus duration, ±~1 s) and audio segments an exact
/// grid start. `trim_secs`/`offset_secs` compensate the difference
/// between the first audio segment's start and the video window start:
/// audio that began earlier is trimmed with input `-ss` (sample-
/// accurate on WAV), audio that began later is delayed with
/// `-itsoffset`. Residual error is dominated by the video start
/// approximation, i.e. well under one segment — lip-sync grade is not
/// claimed, but game sound vs. picture stays within ~1 s, and the
/// three audio layers stay sample-aligned with each other.
#[derive(Debug, Clone, PartialEq)]
pub struct PlannedAudioTrack {
    pub segments: Vec<PathBuf>,
    /// Seconds to trim from the start of the concatenated audio.
    pub trim_secs: f64,
    /// Seconds to delay the audio track in the output.
    pub offset_secs: f64,
}

/// Plan one audio track against the video window
/// `[window_start_unix, window_end_unix)`.
///
/// Returns `None` when the track does not meaningfully cover the window
/// (no overlapping segments, or coverage under half the window — e.g.
/// Discord was only started seconds ago), so the clip simply omits that
/// layer instead of shipping a mostly-silent or misaligned track.
pub fn plan_audio_track(
    segments: &[Segment],
    window_start_unix: u64,
    window_end_unix: u64,
) -> Option<PlannedAudioTrack> {
    if window_end_unix <= window_start_unix {
        return None;
    }
    let mut selected: Vec<&Segment> = segments
        .iter()
        .filter(|s| s.ended_unix() > window_start_unix && s.started_unix < window_end_unix)
        .collect();
    selected.sort_by_key(|s| s.started_unix);
    let first = selected.first()?;
    let covered: u64 = selected
        .iter()
        .map(|s| {
            s.ended_unix()
                .min(window_end_unix)
                .saturating_sub(s.started_unix.max(window_start_unix))
        })
        .sum();
    if covered * 2 < window_end_unix - window_start_unix {
        return None;
    }
    let (trim_secs, offset_secs) = if first.started_unix < window_start_unix {
        ((window_start_unix - first.started_unix) as f64, 0.0)
    } else {
        (0.0, (first.started_unix - window_start_unix) as f64)
    };
    Some(PlannedAudioTrack {
        segments: selected.into_iter().map(|s| s.path.clone()).collect(),
        trim_secs,
        offset_secs,
    })
}

/// Like [`plan_clip`] but returns the segments themselves, so the shell
/// knows the exact video window the audio tracks must line up against.
pub fn plan_clip_segments(segments: &[Segment], now_unix: u64, want_secs: u32) -> Vec<Segment> {
    if want_secs == 0 {
        return Vec::new();
    }
    let window_start = now_unix.saturating_sub(u64::from(want_secs));
    let mut selected: Vec<Segment> = segments
        .iter()
        .filter(|s| s.ended_unix() > window_start && s.started_unix < now_unix)
        .cloned()
        .collect();
    selected.sort_by_key(|s| s.started_unix);
    selected
}

/// One audio input to the clip mux: its encoding plan, the concat list
/// file naming its WAV segments, and its sync compensation.
#[derive(Debug, Clone, PartialEq)]
pub struct MuxTrackInput {
    pub plan: AudioTrackPlan,
    pub concat_list: PathBuf,
    pub trim_secs: f64,
    pub offset_secs: f64,
}

/// Build the ffmpeg arguments that assemble a saved clip: video segments
/// stream-copied (no re-encode — saving stays fast and lossless), each
/// audio layer concatenated from WAV and encoded to AAC with its title
/// metadata. With no audio tracks this is exactly the old silent-clip
/// command (`-c copy`).
///
/// `clip_duration_secs`, when given, caps the output with `-t` so audio
/// segments that run past the video window do not stretch the MP4.
pub fn build_mux_args(
    video_concat_list: &Path,
    tracks: &[MuxTrackInput],
    clip_duration_secs: Option<f64>,
    out: &Path,
) -> Vec<String> {
    let mut args: Vec<String> = [
        "-hide_banner",
        "-loglevel",
        "error",
        "-nostdin",
        "-y",
        "-f",
        "concat",
        "-safe",
        "0",
        "-i",
    ]
    .iter()
    .map(|s| s.to_string())
    .collect();
    args.push(video_concat_list.to_string_lossy().into_owned());

    for track in tracks {
        if track.trim_secs >= 0.001 {
            // Input seeking on the concat of WAVs is sample-accurate
            // (PCM), unlike stream-copied video.
            args.extend(["-ss".into(), format!("{:.3}", track.trim_secs)]);
        }
        if track.offset_secs >= 0.001 {
            args.extend(["-itsoffset".into(), format!("{:.3}", track.offset_secs)]);
        }
        args.extend([
            "-f".into(),
            "concat".into(),
            "-safe".into(),
            "0".into(),
            "-i".into(),
        ]);
        args.push(track.concat_list.to_string_lossy().into_owned());
    }

    if tracks.is_empty() {
        args.extend(["-c".into(), "copy".into()]);
    } else {
        args.extend(["-map".into(), "0:v:0".into(), "-c:v".into(), "copy".into()]);
        for (index, track) in tracks.iter().enumerate() {
            let input = index + 1;
            args.extend([
                "-map".into(),
                format!("{input}:a:0"),
                format!("-c:a:{index}"),
                "aac".into(),
                format!("-b:a:{index}"),
                format!("{}k", track.plan.bitrate_bps / 1000),
                format!("-ar:a:{index}"),
                AUDIO_SAMPLE_RATE.to_string(),
                format!("-ac:a:{index}"),
                AUDIO_CHANNELS.to_string(),
                format!("-metadata:s:a:{index}"),
                format!("title={}", track.plan.title),
            ]);
        }
    }
    if let Some(duration) = clip_duration_secs {
        if duration > 0.0 {
            args.extend(["-t".into(), format!("{duration:.3}")]);
        }
    }
    args.push(out.to_string_lossy().into_owned());
    args
}

// ---------------------------------------------------------------------------
// Card burn seal (approved prototype, docs/DESIGN-SYSTEM.md "Card
// burn"; pure logic, the shell runs ffmpeg)
// ---------------------------------------------------------------------------
//
// The seal is the trophy stamp burned into the ending clip, bottom
// left by default (the only position the app burns; the prototype's
// other corners are specimen controls, not a setting): score mass
// (accent for an 11, bone otherwise) with the diagonal notch cut
// from its bottom-left corner, then a solid Night slab with a bone
// hairline carrying the mono kicker "FINISHED · HUNDY", the
// Anton uppercase title, mono date/signature meta and the contained
// barcode generated from the record. The solid slab is what makes
// it read on light and dark frames alike.
//
// Geometry: the prototype's CSS pixels are composed at 2x on a
// 1920-wide reference (the specimen frame read at 960 CSS px) and
// `scale2ref`d to the clip width, so the seal keeps its proportion
// of the frame at any resolution: 16px margin -> 32 design px,
// score 48px type in an 88px-minimum mass -> 96 in 176, title
// 24 -> 48, kicker 10 -> 20, meta 12 -> 24, barcode 128x14 ->
// 256x28, notch 14 -> 28, seal height 112 -> 224 (~21% of a 1080p
// frame's height).
//
// Timing: the prototype's 8 s clip stamps in at 0.4 s (scale
// 1.5 -> 1 and fade, done at 0.64 s), holds, then leaves from
// 7.2 s (fade + 16px drop) so the last frame is only the game.
// The Card duration setting (2..=15 s, default 5) is the seal's
// whole window from clip start: the stamp-in and the 0.8 s exit
// keep their prototype lengths and the hold absorbs the setting,
// so duration 8 reproduces the prototype exactly, 5 stamps at
// 0.4 s and leaves 4.2..5.0 s, and 2 still leaves 1.2..2.0 s.

/// Reference frame width the seal geometry is composed against.
pub const SEAL_REFERENCE_WIDTH: u32 = 1920;
/// Seal height in design px (112 prototype px at 2x).
pub const SEAL_HEIGHT: u32 = 224;
/// Distance from the frame's left/bottom edges, design px.
pub const SEAL_MARGIN: u32 = 32;
/// Diagonal notch cut from the score mass's bottom-left corner.
pub const SEAL_NOTCH: u32 = 28;
/// Contained barcode size, design px (128x14 prototype px at 2x).
pub const SEAL_BARCODE_WIDTH: u32 = 256;
pub const SEAL_BARCODE_HEIGHT: u32 = 28;
/// Seconds into the clip when the seal stamps in.
pub const SEAL_IN_AT_SECS: f64 = 0.4;
/// Seconds into the clip when the stamp-in settles.
pub const SEAL_IN_DONE_SECS: f64 = 0.64;
/// Length of the exit (fade + drop) at the end of the window.
pub const SEAL_OUT_SECS: f64 = 0.8;
/// Widest the composed seal may get, design px (~73% of the
/// reference width; longer titles ellipsize before this bites).
const SEAL_MAX_WIDTH: u32 = 1408;

/// Escape a filesystem path for use inside a single-quoted ffmpeg
/// filtergraph option value (e.g. `textfile='…'`, `fontfile='…'`).
///
/// `\\` becomes `\\\\`, `:` becomes `\\:` (the drive-letter colon
/// would otherwise split filter options), and `'` becomes `\\\\'`
/// — the sequence ffmpeg's two-level parser (filtergraph, then
/// filter options) actually round-trips back to a literal
/// apostrophe. Verified against ffmpeg with paths containing all
/// three.
pub fn escape_filter_path(path: &Path) -> String {
    let mut escaped = String::new();
    for ch in path.to_string_lossy().chars() {
        match ch {
            '\\' => escaped.push_str("\\\\"),
            ':' => escaped.push_str("\\:"),
            '\'' => escaped.push_str("\\\\'"),
            _ => escaped.push(ch),
        }
    }
    escaped
}

/// Score as the seal prints it: whole numbers bare ("11", "10"),
/// everything else one decimal ("9.0", "6.5") — the prototype's
/// three specimens.
pub fn seal_score_text(rating: f32) -> String {
    if rating >= 10.0 {
        format!("{rating:.0}")
    } else {
        format!("{rating:.1}")
    }
}

/// Title as the seal prints it: whitespace collapsed, uppercase
/// (Anton has no lowercase voice here), ellipsized past 36
/// characters so the slab stays a seal and never becomes a band.
pub fn seal_display_title(title: &str) -> String {
    let collapsed = title.split_whitespace().collect::<Vec<_>>().join(" ");
    let collapsed = if collapsed.is_empty() {
        "Untitled game".to_owned()
    } else {
        collapsed
    };
    let upper = collapsed.to_uppercase();
    if upper.chars().count() > 36 {
        let kept: String = upper.chars().take(35).collect();
        format!("{}…", kept.trim_end())
    } else {
        upper
    }
}

/// Meta line as the seal prints it, uppercase for drawtext (the
/// prototype uppercases in CSS): `DEC 27, 2026 · @SIGNATURE`. The
/// date is the entry's finished date (`YYYY-MM-DD`, a trailing
/// time part is ignored); `None` when it does not parse, so the
/// caller falls back to today honestly instead of printing a
/// guessed date. The signature is the Settings "Signed by" name,
/// `@`-prefixed when it is not already; blank omits the signature
/// (the sanitized setting never is blank, but the seal does not
/// invent one).
pub fn seal_meta(finished_at: &str, signature: &str) -> Option<String> {
    let date = finished_at.trim().get(..10)?;
    let bytes = date.as_bytes();
    if bytes.get(4) != Some(&b'-') || bytes.get(7) != Some(&b'-') {
        return None;
    }
    let year: u32 = date.get(..4)?.parse().ok()?;
    let month: u32 = date.get(5..7)?.parse().ok()?;
    let day: u32 = date.get(8..10)?.parse().ok()?;
    const MONTHS: [&str; 12] = [
        "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
    ];
    let month_name = MONTHS.get(month.checked_sub(1)? as usize)?;
    let leap = year % 4 == 0 && (year % 100 != 0 || year % 400 == 0);
    let days_in_month = match month {
        2 if leap => 29,
        2 => 28,
        4 | 6 | 9 | 11 => 30,
        _ => 31,
    };
    if day == 0 || day > days_in_month {
        return None;
    }
    let mut meta = format!("{month_name} {day}, {year}");
    let signature = signature.trim();
    if !signature.is_empty() {
        meta.push_str(" · ");
        if !signature.starts_with('@') {
            meta.push('@');
        }
        meta.push_str(signature);
    }
    Some(meta.to_uppercase())
}

/// Barcode bars for a record code (`title|score|YYYY-MM-DD`, the
/// prototype's `data-code`), as `(x, width)` in prototype px
/// inside the 128px-wide contained barcode. This is the
/// prototype's generator verbatim — FNV-1a over the code's UTF-16
/// units, xorshift32, irregular bar/gap widths, the character at
/// each step nudging some bars wider — so the same record always
/// burns the same code, and the toast preview (same algorithm)
/// shows the bars the clip will get.
pub fn seal_barcode_bars(code: &str) -> Vec<(u32, u32)> {
    let units: Vec<u16> = code.encode_utf16().collect();
    let units = if units.is_empty() {
        "HUNDY".encode_utf16().collect()
    } else {
        units
    };
    let mut hash: u32 = 2_166_136_261;
    for unit in &units {
        hash ^= u32::from(*unit);
        hash = hash.wrapping_mul(16_777_619);
    }
    let mut state = hash;
    let mut rnd = move || {
        state ^= state << 13;
        state ^= state >> 17;
        state ^= state << 5;
        f64::from(state) / 4_294_967_296.0
    };
    let mut bars: Vec<(u32, u32)> = Vec::new();
    let mut x: u32 = 0;
    let bar = |bars: &mut Vec<(u32, u32)>, x: &mut u32, width: u32, gap: u32| {
        if *x < 128 {
            bars.push((*x, width.min(128 - *x)));
        }
        *x += width + gap;
    };
    bar(&mut bars, &mut x, 3, 2);
    bar(&mut bars, &mut x, 1, 4);
    const WIDTHS: [u32; 9] = [1, 1, 2, 2, 3, 3, 4, 5, 7];
    const GAPS: [u32; 7] = [1, 2, 2, 3, 3, 4, 6];
    let mut i = 0usize;
    while x < 128 {
        let c = units[i % units.len()];
        let width = WIDTHS[(rnd() * WIDTHS.len() as f64) as usize] + u32::from(c % 3 == 0);
        let mut gap = GAPS[(rnd() * GAPS.len() as f64) as usize];
        if rnd() < 0.06 {
            gap += 9;
        }
        bar(&mut bars, &mut x, width, gap);
        i += 1;
    }
    bars
}

/// Composed seal size in design px.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct SealGeometry {
    /// Score mass width (176 minimum, wider for "9.0").
    pub score_width: u32,
    /// Night slab width (content + 48px padding each side).
    pub card_width: u32,
    /// `score_width + card_width`.
    pub width: u32,
    /// Always [`SEAL_HEIGHT`].
    pub height: u32,
}

/// Estimated advance width of display type (Anton/Impact) at
/// `fontsize`, design px. Per-character classes, biased wide: an
/// over-estimate leaves quiet Night at the slab's right edge, an
/// under-estimate would clip the title.
fn display_text_width(text: &str, fontsize: f64) -> f64 {
    let ems: f64 = text
        .chars()
        .map(|ch| match ch {
            'I' | 'J' | '.' | ',' | '\'' | '|' | '!' | ':' | ';' => 0.32,
            ' ' => 0.30,
            'M' | 'W' => 0.74,
            '0'..='9' => 0.50,
            '…' => 0.60,
            _ => 0.55,
        })
        .sum();
    ems * fontsize * 1.08
}

/// Seal geometry for the printed texts. The slab is as wide as its
/// widest line (kicker, title, meta, barcode) plus padding; mono
/// lines are exact (0.6em per character), the title is estimated
/// by [`display_text_width`].
pub fn seal_geometry(score: &str, title: &str, meta: &str) -> SealGeometry {
    let score_width = (display_text_width(score, 96.0).ceil() as u32 + 64).max(176);
    // Kicker (FINISHED/ZERADO · HUNDY, same width) at 20px mono.
    let kicker_width = (19.0 * 0.6 * 20.0) as u32;
    let title_width = display_text_width(title, 48.0).ceil() as u32;
    let meta_width = (meta.chars().count() as f64 * 0.6 * 24.0).ceil() as u32;
    let content = kicker_width
        .max(title_width)
        .max(meta_width)
        .max(SEAL_BARCODE_WIDTH);
    let card_width = (content + 96).min(SEAL_MAX_WIDTH - score_width);
    SealGeometry {
        score_width,
        card_width,
        width: score_width + card_width,
        height: SEAL_HEIGHT,
    }
}

/// Everything the card burn needs beyond the clip itself. Text
/// travels as files (drawtext `textfile=`, `expansion=none`) so
/// quotes/colons/percent signs in titles cannot break the
/// filtergraph; the same strings ride along for geometry and the
/// barcode. `title`/`meta` are display-ready (see
/// [`seal_display_title`]/[`seal_meta`]).
pub struct WatermarkCard<'a> {
    pub title: &'a str,
    pub title_file: &'a Path,
    pub score: &'a str,
    pub score_file: &'a Path,
    /// An 11 fills the score mass with the accent; every other
    /// score is bone (the prototype's one colour rule).
    pub is_eleven: bool,
    pub meta: &'a str,
    pub meta_file: &'a Path,
    /// Record code the barcode is generated from:
    /// `title|score|YYYY-MM-DD` with the title as logged.
    pub barcode_code: &'a str,
    /// Display face for score/title. The shell writes the embedded
    /// Anton TTF to its temp dir and always passes it: drawtext
    /// without a fontfile resolves a font *name* through
    /// fontconfig, and the bundled Windows ffmpeg has no default
    /// fontconfig config — that lookup printed "Cannot load
    /// default config file" and crashed the fallback burn with
    /// 0xc0000005 (Dan's SUPERHOT clip, 2026-12-29). `None` stays
    /// representable for tests, never for a real burn.
    pub display_fontfile: Option<&'a Path>,
    /// Mono face for kicker/meta (embedded DejaVu Sans Mono TTF,
    /// same rule as above).
    pub mono_fontfile: Option<&'a Path>,
    /// Seal window in seconds (the Card duration setting), clamped
    /// to `2..=15` here as well as in Settings sanitizing.
    pub duration_secs: u32,
    /// The owner's chosen accent — score mass for an 11, kicker
    /// (brightened) and barcode; never hardcoded.
    pub accent: AccentColor,
    pub language: AppLanguage,
    pub encoder: VideoEncoder,
    pub audio_titles: &'a [String],
    /// Re-encode audio to AAC instead of stream-copying. The
    /// fallback burn uses this: an attached clip whose audio codec
    /// MP4 cannot carry (Opus/Vorbis in a foreign file) makes the
    /// copy fail the whole card, while AAC always muxes.
    pub audio_reencode: bool,
}

/// ffmpeg arguments to burn the seal into `input`, writing `out`.
///
/// The seal is composed once at design size (solid masses,
/// drawtext, barcode drawboxes, the notch cut by an alpha gate),
/// scaled to the clip width, stamped in (per-frame scale
/// 1.5 -> 1 around its centre + fade, 0.4..0.64 s), held, and
/// dropped/faded out over the last 0.8 s of the duration window,
/// bottom-left at the prototype margin. Cost, declared honestly:
/// a **full re-encode of the whole clip** at capture quality —
/// which is why the shell runs it in the background after the
/// modal closes and keeps the original clip when it fails. Audio
/// tracks are stream-copied with titles re-applied, so
/// Game/Discord/Microphone survive untouched.
pub fn build_watermark_args(input: &Path, card: &WatermarkCard, out: &Path) -> Vec<String> {
    let duration = card.duration_secs.clamp(2, 15);
    let accent = card.accent.ffmpeg_color();
    let accent_bright = card.accent.bright_ffmpeg_color();
    let geometry = seal_geometry(card.score, card.title, card.meta);
    let (score_w, card_w, width, height) = (
        geometry.score_width,
        geometry.card_width,
        geometry.width,
        geometry.height,
    );
    let font = |file: Option<&Path>| {
        file.map(|path| format!("fontfile='{}':", escape_filter_path(path)))
            .unwrap_or_default()
    };
    let display_font = font(card.display_fontfile);
    let mono_font = font(card.mono_fontfile);
    let textfile = |file: &Path| format!("textfile='{}':expansion=none", escape_filter_path(file));
    let drawtext = |font: &str, body: String, fontsize: u32, color: &str, x: String, y: u32| {
        format!("drawtext={font}{body}:fontsize={fontsize}:fontcolor={color}:x={x}:y={y}")
    };

    let score_mass = if card.is_eleven { &accent } else { "0xf4f2ec" };
    let text_x = score_w + 48;
    // Content column (kicker 20, title 48, meta 24, barcode 28,
    // gaps 8/8/16) centred in the 224px seal: top at 36.
    let mut draw = vec![
        // Score mass, then the solid Night slab with its bone
        // hairline inset 1 design px (prototype outline at 2x).
        // `replace=1` on the solid masses: drawbox otherwise
        // blends over the transparent canvas and leaves alpha 0,
        // so the mass would burn invisible (verified in ffmpeg).
        format!("drawbox=x=0:y=0:w={score_w}:h={height}:color={score_mass}:t={height}:replace=1"),
        format!(
            "drawbox=x={score_w}:y=0:w={card_w}:h={height}:color=0x050807:t={height}:replace=1"
        ),
        format!(
            "drawbox=x={}:y=1:w={}:h={}:color=0xf4f2ec@0.28:t=2",
            score_w + 1,
            card_w - 2,
            height - 2
        ),
        drawtext(
            &display_font,
            textfile(card.score_file),
            96,
            "0x0a0510",
            format!("({score_w}-text_w)/2"),
            (height - 96) / 2,
        ),
        drawtext(
            &mono_font,
            format!("text='{}'", card.language.seal_kicker()),
            20,
            &accent_bright,
            text_x.to_string(),
            36,
        ),
        drawtext(
            &display_font,
            textfile(card.title_file),
            48,
            "0xf4f2ec",
            text_x.to_string(),
            64,
        ),
        drawtext(
            &mono_font,
            textfile(card.meta_file),
            24,
            "0xa8b0a9",
            text_x.to_string(),
            120,
        ),
    ];
    // Contained barcode: prototype bars at 2x, accent on Night.
    for (bar_x, bar_w) in seal_barcode_bars(card.barcode_code) {
        draw.push(format!(
            "drawbox=x={}:y=160:w={}:h={SEAL_BARCODE_HEIGHT}:color={accent}:t={SEAL_BARCODE_HEIGHT}:replace=1",
            text_x + bar_x * 2,
            bar_w * 2
        ));
    }

    let out_start = f64::from(duration) - SEAL_OUT_SECS;
    // Stamp scale around the seal's centre (the prototype's
    // transform-origin), 1.5 -> 1 across the stamp-in.
    let stamp = format!(
        "if(lt(t\\,{SEAL_IN_AT_SECS})\\,1.5\\,if(lt(t\\,{SEAL_IN_DONE_SECS})\\,\
         1.5-0.5*(t-{SEAL_IN_AT_SECS})/{:.2}\\,1))",
        SEAL_IN_DONE_SECS - SEAL_IN_AT_SECS
    );
    // Canonical encoder input, whatever the clip carried in:
    // square pixels, even dimensions (padded, never cropped —
    // an attached clip can be odd-sized), and the pixel format
    // the encoder actually consumes. Hardware encoders get NV12
    // (their native surface format; feeding NVENC the filter's
    // negotiated yuv420p with odd/anamorphic geometry is one of
    // the shapes that comes back as a bare "Invalid argument /
    // Operation not permitted" from the encoder thread, Dan's
    // SUPERHOT burn), software encoders yuv420p. The 160x90
    // floor keeps tiny attached clips inside NVENC's minimum
    // frame size instead of failing the whole card.
    let pix_fmt = match card.encoder {
        VideoEncoder::Nvenc | VideoEncoder::Amf | VideoEncoder::Qsv => "nv12",
        VideoEncoder::X264 | VideoEncoder::OpenH264 => "yuv420p",
    };
    let filter = format!(
        "color=c=black@0:s={width}x{height}:r=30:d={duration},format=rgba,{draw},\
         geq=r='r(X,Y)':g='g(X,Y)':b='b(X,Y)':\
         a='if(gt(Y\\,{notch_y})*lt(X\\,Y-{notch_y})\\,0\\,alpha(X\\,Y))',\
         fade=t=in:st={SEAL_IN_AT_SECS}:d={in_fade:.2}:alpha=1,\
         fade=t=out:st={out_start:.2}:d={SEAL_OUT_SECS}:alpha=1[seal];\
         [seal][0:v]scale2ref=w='iw*{width}/{SEAL_REFERENCE_WIDTH}':\
         h='iw*{height}/{SEAL_REFERENCE_WIDTH}'[sealscaled][base];\
         [sealscaled]scale=w='trunc(iw*({stamp}))':h='trunc(ih*({stamp}))':eval=frame[sealstamp];\
         [base][sealstamp]overlay=\
         x='{SEAL_MARGIN}/{SEAL_REFERENCE_WIDTH}*main_w-(overlay_w-main_w*{width}/{SEAL_REFERENCE_WIDTH})/2':\
         y='main_h-{SEAL_MARGIN}/{SEAL_REFERENCE_WIDTH}*main_w-main_w*{height}/{SEAL_REFERENCE_WIDTH}\
         -(overlay_h-main_w*{height}/{SEAL_REFERENCE_WIDTH})/2\
         +main_w*32/{SEAL_REFERENCE_WIDTH}*min(1\\,max(0\\,(t-{out_start:.2})/{SEAL_OUT_SECS}))':\
         eof_action=pass:enable='between(t,{SEAL_IN_AT_SECS},{duration})',\
         setsar=1,pad=w='max(ceil(iw/2)*2\\,160)':h='max(ceil(ih/2)*2\\,90)':x=0:y=0:color=black,\
         format={pix_fmt}[vout]",
        draw = draw.join(","),
        notch_y = height - SEAL_NOTCH,
        in_fade = SEAL_IN_DONE_SECS - SEAL_IN_AT_SECS,
    );

    let mut args: Vec<String> = vec![
        "-hide_banner".into(),
        "-loglevel".into(),
        "error".into(),
        "-nostdin".into(),
        "-y".into(),
        "-i".into(),
        input.to_string_lossy().into_owned(),
        "-filter_complex".into(),
        filter,
        "-map".into(),
        "[vout]".into(),
        "-map".into(),
        "0:a?".into(),
    ];
    args.extend(encoder_args(card.encoder, CAPTURE_FPS, 10));
    // Pin the negotiated format to the filter's canonical output
    // (capture's encoder_args deliberately leaves hardware
    // encoders unpinned for zero-copy ddagrab frames; a burn
    // re-encode has no such path and must not renegotiate).
    args.extend(["-pix_fmt".into(), pix_fmt.into()]);
    if card.audio_reencode {
        args.extend(["-c:a".into(), "aac".into(), "-b:a".into(), "160k".into()]);
    } else {
        args.extend(["-c:a".into(), "copy".into()]);
    }
    args.extend(audio_title_metadata_args(card.audio_titles));
    args.push(out.to_string_lossy().into_owned());
    args
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

#[cfg(test)]
mod tests;

#[cfg(test)]
mod store_page_tests {
    use super::*;

    #[test]
    fn pages_by_forty_and_reads_appid_from_logo() {
        assert!(store_page_url("", 0).contains("filter=topsellers&start=0&count=40"));
        assert!(store_page_url("a b", 2).contains("term=a%20b&start=80"));
        let body = r#"{"items":[{"name":"Portal 2","logo":"https://x/steam/apps/620/c.jpg"},{"name":"Bundle","logo":"https://x/bundles/1/c.jpg"}]}"#;
        let (games, raw) = parse_store_page(body).unwrap();
        assert_eq!((games.len(), games[0].appid, raw), (1, 620, 2));
        assert!(parse_store_page("<html>").is_err());
    }
}
