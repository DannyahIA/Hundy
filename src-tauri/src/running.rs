//! Foreground-window detection: which game is the player looking at?
//!
//! Windows: GetForegroundWindow + window title + owning process image path,
//! matched against the Steam library by install directory. Other platforms
//! return None — an honest stub, capture and diary still work.

use hundy_core::{match_running_game, InstalledGame};
use serde::{Deserialize, Serialize};

#[derive(Clone, Serialize, Deserialize)]
pub struct RunningGame {
    pub title: String,
    pub process_name: String,
    pub matched_appid: Option<u32>,
    pub matched_name: Option<String>,
    pub cover_url: Option<String>,
}

#[cfg(windows)]
fn foreground() -> Option<(String, String, u32)> {
    use windows::core::PWSTR;
    use windows::Win32::Foundation::{CloseHandle, MAX_PATH};
    use windows::Win32::System::Threading::{
        OpenProcess, QueryFullProcessImageNameW, PROCESS_NAME_WIN32,
        PROCESS_QUERY_LIMITED_INFORMATION,
    };
    use windows::Win32::UI::WindowsAndMessaging::{
        GetForegroundWindow, GetWindowTextLengthW, GetWindowTextW, GetWindowThreadProcessId,
    };

    unsafe {
        let hwnd = GetForegroundWindow();
        if hwnd.0.is_null() {
            return None;
        }
        let len = GetWindowTextLengthW(hwnd);
        let mut title_buf = vec![0u16; (len.max(0) as usize) + 1];
        let copied = GetWindowTextW(hwnd, &mut title_buf);
        let title = String::from_utf16_lossy(&title_buf[..copied.max(0) as usize]);

        let mut pid: u32 = 0;
        GetWindowThreadProcessId(hwnd, Some(&mut pid));
        let mut process_path = String::new();
        if pid != 0 {
            if let Ok(handle) = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, false, pid) {
                let mut buf = vec![0u16; MAX_PATH as usize];
                let mut size = buf.len() as u32;
                if QueryFullProcessImageNameW(
                    handle,
                    PROCESS_NAME_WIN32,
                    PWSTR(buf.as_mut_ptr()),
                    &mut size,
                )
                .is_ok()
                {
                    process_path = String::from_utf16_lossy(&buf[..size as usize]);
                }
                let _ = CloseHandle(handle);
            }
        }
        if title.is_empty() && process_path.is_empty() {
            None
        } else {
            Some((title, process_path, pid))
        }
    }
}

#[cfg(not(windows))]
fn foreground() -> Option<(String, String, u32)> {
    None
}

/// Raw foreground snapshot: window title + owning process path.
///
/// Cheap enough to take synchronously in the hotkey handler, BEFORE any
/// Hundy window is shown — once our toast/main window takes focus the
/// foreground process is Hundy itself and the game is undetectable.
/// Matching against the library (which may need a disk scan) happens later,
/// off the event loop, via [`match_snapshot`].
#[derive(Clone, Debug)]
pub struct ForegroundSnapshot {
    pub title: String,
    pub process_path: String,
    /// Owning process id (0 when unknown). The isolated game-audio
    /// layer targets this process tree.
    pub pid: u32,
}

pub fn foreground_snapshot() -> Option<ForegroundSnapshot> {
    let (title, process_path, pid) = foreground()?;
    Some(ForegroundSnapshot {
        title,
        process_path,
        pid,
    })
}

pub fn match_snapshot(
    games: &[InstalledGame],
    snapshot: &ForegroundSnapshot,
) -> Option<RunningGame> {
    // Ignore Hundy itself when the player alt-tabs to log manually.
    let process_name = snapshot
        .process_path
        .rsplit(['\\', '/'])
        .next()
        .unwrap_or("")
        .to_string();
    if process_name.eq_ignore_ascii_case("hundy.exe")
        || process_name.eq_ignore_ascii_case("savepoint.exe")
    {
        return None;
    }
    let matched = match_running_game(games, &snapshot.process_path, &snapshot.title);
    Some(RunningGame {
        title: snapshot.title.clone(),
        process_name,
        matched_appid: matched.map(|g| g.appid),
        matched_name: matched.map(|g| g.name.clone()),
        cover_url: matched.map(|g| g.cover_url.clone()),
    })
}

pub fn running_game(games: &[InstalledGame]) -> Option<RunningGame> {
    let snapshot = foreground_snapshot()?;
    match_snapshot(games, &snapshot)
}
