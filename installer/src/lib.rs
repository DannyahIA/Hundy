//! Hundy custom installer — core logic (slice 1).
//!
//! Pure, dependency-free logic the Tauri shell will drive:
//! the argument protocol the Tauri updater speaks, install and
//! uninstall plans, the kill-scope predicate, payload manifest
//! validation and the data-deletion guards. No IO here; every
//! decision is unit-tested so the Windows-only shell stays thin.
//!
//! The load-bearing contract: tauri-plugin-updater downloads
//! this exe, verifies its minisign signature, and runs it with
//! NSIS-style arguments — `/P` passive, `/S` silent, `/UPDATE`,
//! `/R` restart, `/ARGS` followed by the app's restart
//! arguments. Implementing that protocol is what lets the
//! existing installed base update into the custom installer
//! with no change on their side. See docs/INSTALLER.md.

use std::path::{Path, PathBuf};

/// How the installer presents itself.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Mode {
    /// Full prototype flow: Welcome, Terms, Folder, Installing, Done.
    Interactive,
    /// Progress only, no interaction. The updater's default.
    Passive,
    /// No window at all.
    Silent,
    /// The copy inside the install folder, removing the app.
    Uninstall,
}

/// Parsed command line.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Args {
    pub mode: Mode,
    /// `/UPDATE`: install over the existing folder, skip Terms
    /// and folder choice (acceptance already happened at the
    /// interactive install).
    pub update: bool,
    /// `/R`: relaunch the app when done.
    pub restart: bool,
    /// Everything after `/ARGS`, passed to the relaunched app.
    pub app_args: Vec<String>,
    /// `/D=<path>`: NSIS install-folder override (must be last
    /// in NSIS; accepted anywhere here, lenient on purpose).
    pub install_dir: Option<PathBuf>,
    /// `/DELETEAPPDATA`: silent-uninstall data deletion, app
    /// data only — never clips, matching today's NSIS hook.
    pub delete_app_data: bool,
}

impl Default for Args {
    fn default() -> Self {
        Args {
            mode: Mode::Interactive,
            update: false,
            restart: false,
            app_args: Vec::new(),
            install_dir: None,
            delete_app_data: false,
        }
    }
}

/// Parse the updater/NSIS argument protocol. Unknown switches
/// are ignored, never fatal: if a future updater adds a switch,
/// the installer still installs.
pub fn parse_args<I, S>(argv: I) -> Args
where
    I: IntoIterator<Item = S>,
    S: AsRef<str>,
{
    let mut args = Args::default();
    let mut iter = argv.into_iter();
    // Skip argv[0] when it looks like a program path; callers in
    // tests pass switches only, which start with '/' or '-'.
    let mut first = true;
    while let Some(raw) = iter.next() {
        let arg = raw.as_ref();
        if first {
            first = false;
            if !arg.starts_with('/') && !arg.starts_with('-') {
                continue;
            }
        }
        let upper = arg.to_ascii_uppercase();
        match upper.as_str() {
            "/P" => args.mode = Mode::Passive,
            "/S" => args.mode = Mode::Silent,
            "/UPDATE" => args.update = true,
            "/R" => args.restart = true,
            "/DELETEAPPDATA" => args.delete_app_data = true,
            "--UNINSTALL" | "/UNINSTALL" => args.mode = Mode::Uninstall,
            "/ARGS" => {
                // Everything after /ARGS belongs to the app.
                args.app_args = iter.map(|s| s.as_ref().to_string()).collect();
                break;
            }
            _ => {
                if let Some(dir) = upper.strip_prefix("/D=") {
                    // Slice the original to keep path casing.
                    args.install_dir = Some(PathBuf::from(&arg[arg.len() - dir.len()..]));
                }
                // Unknown switch: ignore (see fn docs).
            }
        }
    }
    args
}

/// What an install run will do, decided before any file moves.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct InstallPlan {
    pub mode: Mode,
    pub install_dir: PathBuf,
    /// Terms gate shown (interactive first install only).
    pub show_terms: bool,
    /// Folder choice shown (interactive, not an update).
    pub show_folder: bool,
    /// Kill Hundy/ffmpeg under the install folder first.
    pub kill_locking: bool,
    /// Relaunch the app afterwards.
    pub relaunch: bool,
}

pub fn plan_install(args: &Args, default_dir: &Path, existing_dir: Option<&Path>) -> InstallPlan {
    let install_dir = args
        .install_dir
        .clone()
        .or_else(|| existing_dir.map(Path::to_path_buf))
        .unwrap_or_else(|| default_dir.to_path_buf());
    let interactive = args.mode == Mode::Interactive;
    InstallPlan {
        mode: args.mode,
        install_dir,
        show_terms: interactive && !args.update,
        show_folder: interactive && !args.update,
        kill_locking: true,
        relaunch: args.restart || (interactive && !args.update),
    }
}

/// Downgrade rule, mirroring stock NSIS: in update/passive/
/// silent mode an older installer never installs over a newer
/// app; interactively the user may, after the terms gate.
/// Versions compare as dotted numerics; unparseable = allow
/// (never block an install on a version string we cannot read).
pub fn downgrade_refused(mode: Mode, installed: &str, incoming: &str) -> bool {
    if mode == Mode::Interactive || mode == Mode::Uninstall {
        return false;
    }
    match (parse_version(installed), parse_version(incoming)) {
        (Some(old), Some(new)) => new < old,
        _ => false,
    }
}

fn parse_version(v: &str) -> Option<Vec<u64>> {
    let core = v.trim().trim_start_matches('v').split('-').next()?;
    let parts: Option<Vec<u64>> = core.split('.').map(|p| p.parse().ok()).collect();
    parts.filter(|p| !p.is_empty())
}

/// Kill-scope predicate: only Hundy/ffmpeg images living
/// under the install folder are ever terminated. An unrelated
/// ffmpeg elsewhere on the PC is never touched. Path compare is
/// case-insensitive and separator-normalized (Windows).
pub fn is_locking_process(image_path: &Path, install_dir: &Path) -> bool {
    let name = match image_path.file_name().and_then(|n| n.to_str()) {
        Some(n) => n.to_ascii_lowercase(),
        None => return false,
    };
    if name != "hundy.exe" && name != "ffmpeg.exe" {
        return false;
    }
    let image = normalize(image_path);
    let root = normalize(install_dir);
    image.starts_with(&format!("{root}\\"))
}

fn normalize(p: &Path) -> String {
    p.to_string_lossy()
        .replace('/', "\\")
        .trim_end_matches('\\')
        .to_ascii_lowercase()
}

/// Kill order: the app first, so its capture guard cannot
/// revive ffmpeg between the two kills.
pub fn kill_order(name: &str) -> u8 {
    if name.eq_ignore_ascii_case("hundy.exe") {
        0
    } else {
        1
    }
}

/// One payload file, as recorded in the embedded manifest.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ManifestEntry {
    /// Path relative to the install folder, `/`-separated.
    pub path: String,
    pub size: u64,
    /// Lowercase hex sha256 of the uncompressed file.
    pub sha256: String,
}

/// Validate the embedded manifest before extracting anything:
/// every path must stay inside the install folder (no `..`, no
/// absolute paths, no drive letters), sizes non-zero for the
/// app exe, hashes well-formed, and the two load-bearing files
/// present — the app and the ffmpeg sidecar.
pub fn validate_manifest(entries: &[ManifestEntry]) -> Result<(), String> {
    if entries.is_empty() {
        return Err("payload manifest is empty".into());
    }
    let mut has_app = false;
    let mut has_ffmpeg = false;
    for e in entries {
        let p = e.path.replace('\\', "/");
        if p.starts_with('/') || p.contains(':') || p.split('/').any(|c| c == ".." || c.is_empty()) {
            return Err(format!("unsafe payload path: {}", e.path));
        }
        if e.sha256.len() != 64 || !e.sha256.chars().all(|c| c.is_ascii_hexdigit()) {
            return Err(format!("bad sha256 for {}", e.path));
        }
        match p.to_ascii_lowercase().as_str() {
            "hundy.exe" => {
                has_app = true;
                if e.size == 0 {
                    return Err("Hundy.exe is empty".into());
                }
            }
            "ffmpeg/ffmpeg.exe" => has_ffmpeg = true,
            _ => {}
        }
    }
    if !has_app {
        return Err("payload has no Hundy.exe".into());
    }
    if !has_ffmpeg {
        return Err("payload has no ffmpeg/ffmpeg.exe sidecar".into());
    }
    Ok(())
}

/// The uninstall data question, decided in one place so the UI
/// and the silent path cannot drift apart.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct UninstallPlan {
    pub delete_app_data: bool,
    /// Ask about the clips folder separately (only when app
    /// data is being deleted, interactively, and the folder is
    /// safe to offer). Default answer is always keep.
    pub ask_about_clips: bool,
    pub delete_clips: bool,
}

pub fn plan_uninstall(
    args: &Args,
    user_chose_delete_everything: bool,
    user_confirmed_clips: bool,
    clips_dir: &Path,
    protected: &[&Path],
) -> UninstallPlan {
    let interactive = args.mode == Mode::Uninstall;
    let delete_app_data = user_chose_delete_everything || args.delete_app_data;
    let clips_offerable = clips_dir_safe_to_offer(clips_dir, protected);
    UninstallPlan {
        delete_app_data,
        ask_about_clips: interactive && delete_app_data && clips_offerable,
        // Clips die only on an explicit interactive yes. Silent
        // uninstalls never delete clips.
        delete_clips: interactive && delete_app_data && user_confirmed_clips && clips_offerable,
    }
}

/// Broad folders are never offered for recursive deletion: a
/// custom clips_dir of the whole Videos folder must not become
/// a delete-everything button. Same guards as today's NSIS hook.
pub fn clips_dir_safe_to_offer(clips_dir: &Path, protected: &[&Path]) -> bool {
    let dir = normalize(clips_dir);
    if dir.len() <= 3 {
        return false; // drive root or near it
    }
    !protected.iter().any(|p| normalize(p) == dir)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn parse(v: &[&str]) -> Args {
        parse_args(v.iter().copied())
    }

    #[test]
    fn updater_passive_protocol() {
        // Exactly what tauri-plugin-updater passes on Windows.
        let a = parse(&["setup.exe", "/P", "/UPDATE", "/R", "/ARGS", "--minimized"]);
        assert_eq!(a.mode, Mode::Passive);
        assert!(a.update && a.restart);
        assert_eq!(a.app_args, vec!["--minimized"]);
    }

    #[test]
    fn silent_and_unknown_switches() {
        let a = parse(&["/S", "/UPDATE", "/FUTURE-SWITCH"]);
        assert_eq!(a.mode, Mode::Silent);
        assert!(a.update);
    }

    #[test]
    fn interactive_default_and_dir_override() {
        let a = parse(&["setup.exe", "/D=C:\\Users\\Dan\\Hundy"]);
        assert_eq!(a.mode, Mode::Interactive);
        assert_eq!(
            a.install_dir.as_deref(),
            Some(Path::new("C:\\Users\\Dan\\Hundy"))
        );
    }

    #[test]
    fn update_skips_terms_and_folder() {
        let args = parse(&["/P", "/UPDATE", "/R"]);
        let plan = plan_install(&args, Path::new("C:\\Default"), Some(Path::new("D:\\Apps\\Hundy")));
        assert!(!plan.show_terms && !plan.show_folder);
        assert!(plan.kill_locking && plan.relaunch);
        assert_eq!(plan.install_dir, Path::new("D:\\Apps\\Hundy"));
    }

    #[test]
    fn first_install_shows_terms_and_folder() {
        let plan = plan_install(&Args::default(), Path::new("C:\\Default"), None);
        assert!(plan.show_terms && plan.show_folder);
        assert_eq!(plan.install_dir, Path::new("C:\\Default"));
    }

    #[test]
    fn downgrade_rules() {
        assert!(downgrade_refused(Mode::Passive, "0.4.1", "0.4.0"));
        assert!(!downgrade_refused(Mode::Passive, "0.4.0", "0.4.1"));
        assert!(!downgrade_refused(Mode::Interactive, "0.4.1", "0.4.0"));
        assert!(!downgrade_refused(Mode::Passive, "weird", "0.4.0"));
    }

    #[test]
    fn kill_scope_is_path_scoped() {
        let root = Path::new("C:\\Users\\Dan\\AppData\\Local\\Hundy");
        assert!(is_locking_process(
            Path::new("c:\\users\\dan\\appdata\\local\\hundy\\ffmpeg\\ffmpeg.exe"),
            root
        ));
        assert!(is_locking_process(
            Path::new("C:\\Users\\Dan\\AppData\\Local\\Hundy\\Hundy.exe"),
            root
        ));
        // Someone else's ffmpeg, and a lookalike sibling folder.
        assert!(!is_locking_process(Path::new("D:\\tools\\ffmpeg.exe"), root));
        assert!(!is_locking_process(
            Path::new("C:\\Users\\Dan\\AppData\\Local\\HundyOld\\ffmpeg.exe"),
            root
        ));
        assert!(!is_locking_process(
            Path::new("C:\\Users\\Dan\\AppData\\Local\\Hundy\\notepad.exe"),
            root
        ));
    }

    fn entry(path: &str) -> ManifestEntry {
        ManifestEntry {
            path: path.into(),
            size: 10,
            sha256: "a".repeat(64),
        }
    }

    #[test]
    fn manifest_validation() {
        assert!(validate_manifest(&[entry("Hundy.exe"), entry("ffmpeg/ffmpeg.exe")]).is_ok());
        assert!(validate_manifest(&[entry("Hundy.exe")]).is_err()); // no sidecar
        assert!(validate_manifest(&[
            entry("Hundy.exe"),
            entry("ffmpeg/ffmpeg.exe"),
            entry("../evil.dll"),
        ])
        .is_err());
        assert!(validate_manifest(&[
            entry("Hundy.exe"),
            entry("ffmpeg/ffmpeg.exe"),
            entry("C:/evil.dll"),
        ])
        .is_err());
    }

    #[test]
    fn uninstall_keeps_data_by_default() {
        let args = parse(&["--uninstall"]);
        let plan = plan_uninstall(&args, false, false, Path::new("C:\\Users\\Dan\\Videos\\Hundy"), &[]);
        assert!(!plan.delete_app_data && !plan.ask_about_clips && !plan.delete_clips);
    }

    #[test]
    fn silent_uninstall_never_deletes_clips() {
        let args = parse(&["/S", "/DELETEAPPDATA"]);
        let plan = plan_uninstall(&args, false, true, Path::new("C:\\Users\\Dan\\Videos\\Hundy"), &[]);
        assert!(plan.delete_app_data);
        assert!(!plan.delete_clips);
    }

    #[test]
    fn broad_clips_folder_never_offered() {
        let videos = Path::new("C:\\Users\\Dan\\Videos");
        assert!(!clips_dir_safe_to_offer(videos, &[videos]));
        assert!(!clips_dir_safe_to_offer(Path::new("C:\\"), &[]));
        assert!(clips_dir_safe_to_offer(
            Path::new("C:\\Users\\Dan\\Videos\\Hundy"),
            &[videos]
        ));
    }
}
