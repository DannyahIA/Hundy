//! Replay-buffer capture through an ffmpeg sidecar + WASAPI audio.
//!
//! Design: ffmpeg records the desktop continuously at 60 fps into
//! 10-second MPEG-TS segments in a ring directory; [`crate::audio`]
//! (declared below to avoid touching lib.rs during parallel work)
//! records game/Discord/microphone layers as WAV segments on the same
//! grid. Old segments are pruned, keeping roughly the last
//! `buffer_minutes + 1` minutes (Settings, default 5; see
//! `hundy_core::Settings::buffer_minutes` for the disk estimate).
//! Saving a clip concatenates the video segments covering the last
//! `buffer_minutes` minutes with stream copy
//! (no re-encode) and muxes each audio layer that covers the window
//! as its own AAC track — see `hundy_core::build_mux_args`.
//!
//! Video encoder: probed from `ffmpeg -encoders`, preferring
//! NVENC > AMF > libx264. Hardware encoders consume `ddagrab`'s D3D11
//! frames zero-copy; libx264 needs `hwdownload`. If ffmpeg dies on
//! startup (encoder listed but no usable GPU/driver, or no ddagrab in
//! the build), start walks encoder fallbacks, then gdigrab.
//!
//! Known limits, declared honestly:
//! - Audio layers need Windows (WASAPI process loopback, Win10 2004+);
//!   elsewhere clips are silent. Discord must be running when capture
//!   starts to get its own layer (and to be excluded from Game).
//! - Exclusive-fullscreen games can interrupt Desktop Duplication;
//!   borderless-windowed is the reliable mode.
//! - ffmpeg ships with the installer as a bundled LGPL build
//!   (see docs/FFMPEG.md); resolution order is bundled sidecar,
//!   next to the executable, then PATH. A dev build without the
//!   bundle falls back to PATH and says so honestly in the UI.
//! - `HUNDY_AUDIO_DEVICE` (DirectShow) still works as a legacy
//!   single audio input baked into the TS segments; when WASAPI layers
//!   exist they take precedence in the saved clip.
//!
//! The ring/concat logic is platform-independent and unit-tested with a
//! synthetic ffmpeg source; the Windows capture command itself can only
//! be validated on a Windows machine.

// Declared here (not in lib.rs) so this front does not collide with
// parallel tray/toast work in lib.rs. Moving `mod audio;` to lib.rs
// later is a pure refactor; `crate::capture::audio` is the path today.
#[path = "audio.rs"]
pub mod audio;

use audio::AudioCapture;
use hundy_core::{
    buffer_clip_secs, buffer_ring_keep_secs, build_mux_args, concat_list_contents, ddagrab_filter,
    encoder_args, parse_encoders, plan_audio_track, plan_audio_tracks, plan_clip_segments,
    segments_to_prune, AudioTrackKind, GameAudioMode, MuxTrackInput, Segment, VideoEncoder,
    CAPTURE_FPS, DEFAULT_BUFFER_MINUTES, MAX_BUFFER_MINUTES, MIN_BUFFER_MINUTES,
};
use std::path::{Path, PathBuf};
use std::process::{Child, Command, Stdio};
use std::sync::atomic::{AtomicU32, Ordering};
use std::sync::OnceLock;
use std::time::{SystemTime, UNIX_EPOCH};

pub const SEGMENT_SECS: u32 = 10;
/// Hard ceiling for assembling a default-length clip. Stream-copy
/// concat plus AAC encoding of three layers takes seconds on a
/// healthy disk; anything near this is a hung ffmpeg, and a hung
/// ffmpeg must never hang Hundy (it froze the app on
/// Ctrl+Alt+F9 once). Longer buffers scale it (see
/// [`Capture::assemble_timeout_secs`]): a 30-minute save moves
/// gigabytes and legitimately needs longer.
pub const ASSEMBLE_TIMEOUT_SECS: u64 = 60;
/// Hard ceiling for asking the capture ffmpeg to quit cleanly.
pub const STOP_TIMEOUT_SECS: u64 = 3;
/// How long a freshly spawned capture ffmpeg must survive to count as
/// started. Encoder/GPU initialization failures exit well within this.
const START_PROBE_MS: u64 = 700;

/// Wait for a child with a deadline; kill it if it overruns.
/// Returns Ok(true) on clean exit within the deadline.
fn wait_with_timeout(child: &mut Child, timeout: std::time::Duration) -> std::io::Result<bool> {
    let deadline = std::time::Instant::now() + timeout;
    loop {
        if child.try_wait()?.is_some() {
            return Ok(true);
        }
        if std::time::Instant::now() >= deadline {
            let _ = child.kill();
            let _ = child.wait();
            return Ok(false);
        }
        std::thread::sleep(std::time::Duration::from_millis(50));
    }
}

/// PID of the running capture ffmpeg, 0 when none. Mirrored outside
/// the Capture lock so exit/update paths can hard-kill the child
/// even when the lock is held by a clip save: an orphaned ffmpeg
/// keeps the bundled DLLs in the install directory open, which is
/// what made the NSIS auto-update fail with "Error opening file for
/// writing: ...\ffmpeg\avcodec-62.dll" after the app had closed
/// (Windows does not kill children when a parent exits). Cleared on
/// stop and when a dead child is reaped; the only reader is
/// [`kill_capture_ffmpeg_hard`] at exit/update time.
static CAPTURE_FFMPEG_PID: AtomicU32 = AtomicU32::new(0);

/// Last-resort kill of the capture ffmpeg by PID, for exit paths
/// that could not take the Capture lock. Normal stops go through
/// [`Capture::stop`], which asks ffmpeg to finish its segment
/// cleanly first; this is only for "the process is going away and
/// the child must not outlive it".
pub fn kill_capture_ffmpeg_hard() {
    let pid = CAPTURE_FFMPEG_PID.swap(0, Ordering::SeqCst);
    if pid == 0 {
        return;
    }
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        let _ = Command::new("taskkill")
            .args(["/F", "/PID", &pid.to_string()])
            .stdin(Stdio::null())
            .stdout(Stdio::null())
            .stderr(Stdio::null())
            .creation_flags(0x0800_0000) // CREATE_NO_WINDOW
            .status();
    }
    #[cfg(not(windows))]
    {
        let _ = Command::new("kill")
            .args(["-9", &pid.to_string()])
            .stdin(Stdio::null())
            .stdout(Stdio::null())
            .stderr(Stdio::null())
            .status();
    }
}

pub struct Capture {
    child: Option<Child>,
    audio: AudioCapture,
    /// Encoder/source the running (or last) capture actually uses,
    /// after fallbacks. Surfaced today via `message`; kept structured
    /// for a future status payload.
    #[allow(dead_code)]
    encoder: Option<VideoEncoder>,
    #[allow(dead_code)]
    source: Option<CaptureSource>,
    pub ring_dir: PathBuf,
    pub clips_dir: PathBuf,
    pub message: String,
    /// Replay-buffer length in minutes, mirrored from Settings.
    /// Read at prune/save/status time, so changing it applies live
    /// with no ffmpeg restart: the segment muxer records
    /// continuously either way. Growing helps only from the change
    /// onward (already-pruned segments are gone); shrinking prunes
    /// on the next guard tick.
    pub buffer_minutes: u32,
    /// Audio-layer note from the last start, kept so the status
    /// message can be rebuilt when the buffer length changes.
    audio_note: String,
    /// True while the buffer should be running: from app start (the
    /// buffer auto-starts) until an explicit stop. The guard revives
    /// a dead ffmpeg only while this holds.
    pub wanted: bool,
    /// Game-audio capture mode from Settings; applied at start and
    /// by the foreground watcher while running.
    pub game_audio_mode: GameAudioMode,
}

/// Dropping the capture must never orphan its ffmpeg: the child
/// holds the bundled DLLs in the install directory open, and an
/// orphan blocks the installer from overwriting them. Exit paths
/// stop capture explicitly (see lib.rs `stop_capture_for_exit`);
/// this is the backstop for every other teardown order.
impl Drop for Capture {
    fn drop(&mut self) {
        self.stop();
    }
}

fn now_unix() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0)
}

/// Locate ffmpeg, in product order (docs/FFMPEG.md):
/// 1. `HUNDY_FFMPEG` explicit override (dev/support escape hatch);
/// 2. the bundled sidecar shipped by the installer
///    (`ffmpeg/ffmpeg.exe` beside the app, or under `resources/`);
/// 3. `ffmpeg.exe` next to the executable (manual drop-in);
/// 4. `ffmpeg` on PATH (dev builds, user-installed).
/// The end user never has to install anything: release builds carry
/// the bundled LGPL build, and every ffmpeg caller (capture, share
/// preparation, screenshot, trim, burn) goes through this resolver.
pub fn ffmpeg_path() -> PathBuf {
    if let Ok(override_path) = std::env::var("HUNDY_FFMPEG") {
        let candidate = PathBuf::from(override_path.trim());
        if candidate.exists() {
            return candidate;
        }
    }
    if let Ok(exe) = std::env::current_exe() {
        if let Some(dir) = exe.parent() {
            let candidates = [
                dir.join("ffmpeg").join("ffmpeg.exe"),
                dir.join("ffmpeg").join("ffmpeg"),
                dir.join("resources").join("ffmpeg").join("ffmpeg.exe"),
                dir.join("resources").join("ffmpeg").join("ffmpeg"),
                dir.join("..")
                    .join("resources")
                    .join("ffmpeg")
                    .join("ffmpeg.exe"),
                dir.join("..")
                    .join("resources")
                    .join("ffmpeg")
                    .join("ffmpeg"),
                dir.join("ffmpeg.exe"),
                dir.join("ffmpeg"),
            ];
            for candidate in candidates {
                if candidate.exists() {
                    return candidate;
                }
            }
        }
    }
    PathBuf::from("ffmpeg")
}

/// Whether any ffmpeg can actually be started. `Capture::start`
/// preflights with this so a missing ffmpeg is one honest message
/// instead of a walk through every source/encoder spawn failure.
pub fn ffmpeg_available() -> bool {
    ffmpeg_command()
        .args(["-hide_banner", "-version"])
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .status()
        .map(|status| status.success())
        .unwrap_or(false)
}

/// A minimal fontconfig config Hundy owns, generated once per
/// process in the temp dir. The bundled BtbN Windows ffmpeg is
/// built with fontconfig but ships no `fonts.conf`, so any
/// drawtext that touches fontconfig prints "Cannot load default
/// config file" — and the score-card fallback burn crashed with
/// 0xc0000005 doing exactly that (Dan's SUPERHOT clip,
/// 2026-12-29). Pointing every ffmpeg child at a config that
/// exists, with the OS font dirs and a writable cache, removes
/// that whole failure class; explicit `fontfile=` in the burn
/// filter means fontconfig is only ever a safety net, never the
/// mechanism. `None` (temp unwritable) leaves the environment
/// untouched rather than inventing a broken path.
fn fontconfig_file() -> Option<&'static Path> {
    static CONFIG: OnceLock<Option<PathBuf>> = OnceLock::new();
    CONFIG
        .get_or_init(|| {
            let dir = std::env::temp_dir().join("hundy-fontconfig");
            let cache = dir.join("cache");
            std::fs::create_dir_all(&cache).ok()?;
            let escape = |path: &Path| {
                path.to_string_lossy()
                    .replace('&', "&amp;")
                    .replace('<', "&lt;")
                    .replace('>', "&gt;")
            };
            let mut font_dirs = vec![
                PathBuf::from(r"C:\Windows\Fonts"),
                PathBuf::from("/usr/share/fonts"),
                PathBuf::from("/usr/local/share/fonts"),
            ];
            if let Ok(local) = std::env::var("LOCALAPPDATA") {
                font_dirs.push(
                    PathBuf::from(local)
                        .join("Microsoft")
                        .join("Windows")
                        .join("Fonts"),
                );
            }
            let dirs: String = font_dirs
                .iter()
                .filter(|path| path.exists())
                .map(|path| format!("  <dir>{}</dir>\n", escape(path)))
                .collect();
            let config = format!(
                "<?xml version=\"1.0\"?>\n\
                 <!DOCTYPE fontconfig SYSTEM \"fonts.dtd\">\n\
                 <fontconfig>\n{dirs}  <cachedir>{}</cachedir>\n</fontconfig>\n",
                escape(&cache)
            );
            let file = dir.join("fonts.conf");
            std::fs::write(&file, config).ok()?;
            Some(file)
        })
        .as_deref()
}

/// ffmpeg without a console window (release builds are GUI subsystem).
pub fn ffmpeg_command() -> Command {
    #[allow(unused_mut)]
    let mut command = Command::new(ffmpeg_path());
    if let Some(config) = fontconfig_file() {
        command.env("FONTCONFIG_FILE", config);
        if let Some(dir) = config.parent() {
            command.env("FONTCONFIG_PATH", dir);
        }
    }
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        command.creation_flags(0x0800_0000); // CREATE_NO_WINDOW
    }
    command
}

/// Encoders this ffmpeg build lists, best first, probed once and
/// cached for the process. An empty probe (ffmpeg missing/unreadable)
/// still yields OpenH264 as the attempt of last resort — it is the
/// software encoder in the bundled LGPL build, and spawn will
/// surface the real error if ffmpeg itself is absent.
pub fn available_encoders() -> Vec<VideoEncoder> {
    static CACHE: OnceLock<Vec<VideoEncoder>> = OnceLock::new();
    CACHE
        .get_or_init(|| {
            let output = ffmpeg_command()
                .args(["-hide_banner", "-encoders"])
                .stdin(Stdio::null())
                .stderr(Stdio::null())
                .output();
            match output {
                Ok(output) => {
                    let encoders = parse_encoders(&String::from_utf8_lossy(&output.stdout));
                    if encoders.is_empty() {
                        vec![VideoEncoder::OpenH264]
                    } else {
                        encoders
                    }
                }
                Err(_) => vec![VideoEncoder::OpenH264],
            }
        })
        .clone()
}

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum CaptureSource {
    WindowsDda,
    WindowsGdi,
    /// Synthetic lavfi source: the non-Windows stand-in so the ring
    /// logic runs anywhere. Never constructed on Windows, hence the
    /// cfg — an ungated variant is dead code there.
    #[cfg(not(windows))]
    LavfiTest,
}

pub fn default_source() -> CaptureSource {
    #[cfg(windows)]
    {
        CaptureSource::WindowsDda
    }
    #[cfg(not(windows))]
    {
        CaptureSource::LavfiTest
    }
}

/// Build the ffmpeg argument list for continuous segment capture.
///
/// `source` selects the capture input; on Windows this is ddagrab/gdigrab,
/// in tests it is a lavfi test source so the ring logic can be exercised
/// anywhere. `encoder` comes from [`available_encoders`] and decides
/// both the encoder arguments and whether ddagrab frames stay on the
/// GPU (zero-copy) or are downloaded for libx264.
pub fn capture_args(source: &CaptureSource, encoder: VideoEncoder, ring_dir: &Path) -> Vec<String> {
    let mut args: Vec<String> = vec!["-hide_banner".into(), "-loglevel".into(), "error".into()];
    match source {
        CaptureSource::WindowsDda => {
            args.extend([
                "-f".into(),
                "lavfi".into(),
                "-i".into(),
                ddagrab_filter(encoder, CAPTURE_FPS),
            ]);
        }
        CaptureSource::WindowsGdi => {
            args.extend([
                "-f".into(),
                "gdigrab".into(),
                "-framerate".into(),
                CAPTURE_FPS.to_string(),
                "-i".into(),
                "desktop".into(),
            ]);
        }
        #[cfg(not(windows))]
        CaptureSource::LavfiTest => {
            args.extend([
                "-f".into(),
                "lavfi".into(),
                "-i".into(),
                format!("testsrc2=size=640x360:rate={CAPTURE_FPS}"),
            ]);
        }
    }
    if let Ok(device) = std::env::var("HUNDY_AUDIO_DEVICE") {
        if !device.trim().is_empty() {
            args.extend([
                "-f".into(),
                "dshow".into(),
                "-i".into(),
                format!("audio={device}"),
            ]);
        }
    }
    args.extend(encoder_args(encoder, CAPTURE_FPS, SEGMENT_SECS));
    args.extend([
        "-f".into(),
        "segment".into(),
        "-segment_time".into(),
        SEGMENT_SECS.to_string(),
        "-segment_format".into(),
        "mpegts".into(),
        "-reset_timestamps".into(),
        "1".into(),
        // strftime in segment filenames needs this flag on the segment muxer.
        "-strftime".into(),
        "1".into(),
        ring_dir
            .join("seg-%Y%m%d%H%M%S.ts")
            .to_string_lossy()
            .into_owned(),
    ]);
    args
}

/// Read the ring directory into segments, using file mtime as start time.
pub fn read_segments(ring_dir: &Path) -> Vec<Segment> {
    let mut segments = Vec::new();
    if let Ok(entries) = std::fs::read_dir(ring_dir) {
        for entry in entries.flatten() {
            let path = entry.path();
            if path.extension().map(|e| e == "ts").unwrap_or(false) {
                if let Ok(meta) = entry.metadata() {
                    if let Ok(modified) = meta.modified() {
                        if let Ok(dur) = modified.duration_since(UNIX_EPOCH) {
                            // mtime is when the segment finished writing.
                            let finished = dur.as_secs();
                            segments.push(Segment {
                                path,
                                started_unix: finished.saturating_sub(SEGMENT_SECS as u64),
                                duration_secs: SEGMENT_SECS,
                            });
                        }
                    }
                }
            }
        }
    }
    segments.sort_by_key(|s| s.started_unix);
    segments
}

impl Capture {
    pub fn new(ring_dir: PathBuf, clips_dir: PathBuf) -> Self {
        Capture {
            child: None,
            audio: AudioCapture::new(),
            encoder: None,
            source: None,
            ring_dir,
            clips_dir,
            message: "capture buffer is off".into(),
            buffer_minutes: DEFAULT_BUFFER_MINUTES,
            audio_note: String::new(),
            game_audio_mode: GameAudioMode::default(),
            wanted: true,
        }
    }

    /// Seconds a saved clip covers at the current buffer length.
    pub fn clip_secs(&self) -> u32 {
        buffer_clip_secs(self.buffer_minutes)
    }

    /// Seconds of ring segments retained at the current buffer
    /// length (clip window + 60 s slack).
    pub fn ring_keep_secs(&self) -> u32 {
        buffer_ring_keep_secs(self.buffer_minutes)
    }

    /// Apply a new buffer length (clamped). Takes effect on the
    /// next prune/save immediately; a running buffer keeps
    /// recording, only its status message is refreshed.
    pub fn set_buffer_minutes(&mut self, minutes: u32) {
        self.buffer_minutes = minutes.clamp(MIN_BUFFER_MINUTES, MAX_BUFFER_MINUTES);
        if self.child.is_some() {
            self.message = self.status_message();
        }
    }

    /// Assemble deadline scaled to the buffer: the historic 60 s
    /// floor, plus 20 s per buffer minute (30 min → 600 s).
    fn assemble_timeout_secs(&self) -> u64 {
        ASSEMBLE_TIMEOUT_SECS.max(u64::from(self.buffer_minutes) * 20)
    }

    fn status_message(&self) -> String {
        format!(
            "recording replay buffer ({} fps, {}, {}, {} min buffer); {}",
            CAPTURE_FPS,
            self.source.map(source_label).unwrap_or("capture"),
            self.encoder.map(|e| e.label()).unwrap_or("encoder"),
            self.buffer_minutes,
            self.audio_note
        )
    }

    pub fn running(&mut self) -> bool {
        match &mut self.child {
            Some(child) => match child.try_wait() {
                Ok(Some(_)) => {
                    self.child = None;
                    CAPTURE_FFMPEG_PID.store(0, Ordering::SeqCst);
                    // Audio layers outlive the video child unless
                    // stopped here; revive()/stop() would get to it
                    // eventually, but recording into a dead ring in
                    // the meantime is waste and confusion.
                    if self.audio.running() {
                        self.audio.stop();
                    }
                    self.message = "capture stopped (ffmpeg exited)".into();
                    false
                }
                Ok(None) => true,
                Err(_) => false,
            },
            None => false,
        }
    }

    pub fn start(&mut self) -> Result<(), String> {
        if self.running() {
            return Ok(());
        }
        if !ffmpeg_available() {
            return Err(
                "ffmpeg was not found, so capture cannot run. Release builds bundle it; \
                 in a dev build, install ffmpeg (winget install Gyan.FFmpeg) or run \
                 scripts/fetch-ffmpeg.ps1. Your diary still works."
                    .into(),
            );
        }
        std::fs::create_dir_all(&self.ring_dir).map_err(|e| e.to_string())?;
        std::fs::create_dir_all(&self.clips_dir).map_err(|e| e.to_string())?;

        // Attempt order: best source × best encoder first; on immediate
        // ffmpeg death, walk encoders down (NVENC listed but no NVIDIA
        // GPU/driver is the classic case), then fall back ddagrab→gdi.
        #[cfg(windows)]
        let sources: &[CaptureSource] = &[CaptureSource::WindowsDda, CaptureSource::WindowsGdi];
        #[cfg(not(windows))]
        let sources: &[CaptureSource] = match default_source() {
            CaptureSource::LavfiTest => &[CaptureSource::LavfiTest],
            _ => &[CaptureSource::WindowsDda, CaptureSource::WindowsGdi],
        };
        let encoders = available_encoders();
        let mut last_error = String::new();
        let mut started: Option<(Child, CaptureSource, VideoEncoder)> = None;
        'attempts: for source in sources {
            // The probe list is preference-sorted (NVENC > AMF >
            // libx264), so iterating it walks the fallback chain.
            for encoder in &encoders {
                let spawn = ffmpeg_command()
                    .args(capture_args(source, *encoder, &self.ring_dir))
                    .stdin(Stdio::piped())
                    .stdout(Stdio::null())
                    .stderr(Stdio::null())
                    .spawn();
                match spawn {
                    Ok(mut child) => {
                        std::thread::sleep(std::time::Duration::from_millis(START_PROBE_MS));
                        match child.try_wait() {
                            Ok(None) => {
                                started = Some((child, *source, *encoder));
                                break 'attempts;
                            }
                            Ok(Some(status)) => {
                                last_error = format!(
                                    "ffmpeg exited immediately ({status}) with {} + {}",
                                    source_label(*source),
                                    encoder.label()
                                );
                            }
                            Err(e) => last_error = format!("could not probe ffmpeg: {e}"),
                        }
                    }
                    Err(e) => {
                        return Err(format!(
                            "ffmpeg was not found, so capture cannot run. Release builds bundle it;                              in a dev build, install ffmpeg (winget install Gyan.FFmpeg) or run                              scripts/fetch-ffmpeg.ps1. Your diary still works. ({e})"
                        ));
                    }
                }
            }
        }
        let (child, source, encoder) = started.ok_or_else(|| {
            format!("capture could not start with any encoder/source. Last failure: {last_error}")
        })?;
        CAPTURE_FFMPEG_PID.store(child.id(), Ordering::SeqCst);
        self.child = Some(child);
        self.wanted = true;
        self.source = Some(source);
        self.encoder = Some(encoder);

        // Audio layers start with the video buffer; a layer failing is
        // reported in the status message, never fatal to capture.
        self.audio.mode = self.game_audio_mode;
        self.audio_note = match self.audio.start(&self.ring_dir, SEGMENT_SECS) {
            Ok(message) => message,
            Err(message) => message,
        };
        self.message = self.status_message();
        Ok(())
    }

    /// Restart a buffer whose ffmpeg died. Returns true if it tried.
    pub fn revive(&mut self) -> bool {
        if !self.wanted || self.running() {
            return false;
        }
        self.audio.stop();
        if let Err(e) = self.start() {
            self.message = e;
        }
        true
    }

    pub fn stop(&mut self) {
        self.wanted = false;
        self.audio.stop();
        if let Some(mut child) = self.child.take() {
            // Ask ffmpeg to finish the current segment cleanly.
            if let Some(stdin) = child.stdin.as_mut() {
                use std::io::Write;
                let _ = stdin.write_all(b"q");
            }
            // Bounded: a stuck ffmpeg gets killed, never waited on forever.
            if wait_with_timeout(
                &mut child,
                std::time::Duration::from_secs(STOP_TIMEOUT_SECS),
            )
            .is_err()
            {
                // Even the wait failed: kill outright rather than
                // leave a child holding the install directory open.
                let _ = child.kill();
                let _ = child.wait();
            }
            CAPTURE_FFMPEG_PID.store(0, Ordering::SeqCst);
        }
        self.message = "capture buffer is off".into();
    }

    /// Foreground watcher hook: a known game came to the front.
    /// In isolated mode the Game layer retargets to its process
    /// tree; other layers keep recording.
    pub fn retarget_game_audio(&mut self, pid: u32) {
        self.audio.mode = self.game_audio_mode;
        if self.running() {
            self.audio.retarget_game(pid);
        } else {
            self.audio.game_pid = Some(pid);
        }
    }

    /// Prune segments older than the ring window (video + audio).
    /// Called on save and periodically by the shell.
    pub fn prune(&self) {
        let now = now_unix();
        let keep_secs = self.ring_keep_secs();
        let segments = read_segments(&self.ring_dir);
        for path in segments_to_prune(&segments, now, keep_secs) {
            let _ = std::fs::remove_file(path);
        }
        audio::prune_audio(&self.ring_dir, now, keep_secs, SEGMENT_SECS);
    }

    /// Save the last `buffer_minutes` minutes as an MP4 in the clips directory.
    /// Returns the clip path and its planned duration in seconds (the
    /// segment window actually covered, which the trim editor uses as
    /// its timeline length), or None when the buffer has nothing yet.
    ///
    /// Video is stream-copied; each audio layer covering the window is
    /// muxed as its own AAC track (Game/Discord/Microphone). With no
    /// audio coverage this is the old silent clip, byte-for-byte the
    /// same command. If the audio mux fails for any reason, saving
    /// retries video-only rather than losing the clip.
    pub fn save_clip(&mut self) -> Result<Option<(PathBuf, f64)>, String> {
        std::fs::create_dir_all(&self.clips_dir).map_err(|e| e.to_string())?;
        let now = now_unix();
        let segments = read_segments(&self.ring_dir);
        // The newest segment may still be open for writing; planning
        // works on finished segments, and excluding the in-progress one
        // loses at most SEGMENT_SECS at the very end. That trade-off
        // keeps the clip file valid without stopping the buffer.
        let finished: Vec<Segment> = if self.running() && segments.len() > 1 {
            segments[..segments.len() - 1].to_vec()
        } else {
            segments
        };
        let parts = plan_clip_segments(&finished, now, self.clip_secs());
        if parts.is_empty() {
            return Ok(None);
        }
        let window_start = parts.first().expect("non-empty").started_unix;
        let window_end = parts.last().expect("non-empty").started_unix + u64::from(SEGMENT_SECS);
        let clip_duration = (window_end - window_start) as f64;

        let stamp = now_unix();
        let video_list = self.clips_dir.join(format!(".concat-{stamp}.txt"));
        let video_paths: Vec<PathBuf> = parts.iter().map(|s| s.path.clone()).collect();
        std::fs::write(&video_list, concat_list_contents(&video_paths))
            .map_err(|e| e.to_string())?;

        // Plan audio layers against the exact video window.
        let mut track_inputs: Vec<MuxTrackInput> = Vec::new();
        let mut temp_lists: Vec<PathBuf> = vec![video_list.clone()];
        let mut planned: Vec<(AudioTrackKind, hundy_core::PlannedAudioTrack)> = Vec::new();
        for kind in AudioTrackKind::ALL {
            let audio_segments =
                audio::read_audio_segments(&self.ring_dir, kind, SEGMENT_SECS, now);
            if let Some(plan) = plan_audio_track(&audio_segments, window_start, window_end) {
                planned.push((kind, plan));
            }
        }
        let kinds: Vec<AudioTrackKind> = planned.iter().map(|(kind, _)| *kind).collect();
        for (plan, (_, planned_track)) in plan_audio_tracks(&kinds).into_iter().zip(planned) {
            let list_path = self
                .clips_dir
                .join(format!(".concat-{stamp}-{}.txt", plan.kind.dir_name()));
            if std::fs::write(&list_path, concat_list_contents(&planned_track.segments)).is_ok() {
                temp_lists.push(list_path.clone());
                track_inputs.push(MuxTrackInput {
                    plan,
                    concat_list: list_path,
                    trim_secs: planned_track.trim_secs,
                    offset_secs: planned_track.offset_secs,
                });
            }
        }

        let out = self.clips_dir.join(format!("clip-{stamp}.mp4"));
        // No +faststart: it rewrites the whole file in a second pass and
        // made saving slow for zero benefit in a local diary.
        let assemble_timeout = self.assemble_timeout_secs();
        let mux = |tracks: &[MuxTrackInput]| -> Result<(), String> {
            run_ffmpeg_bounded_timeout(
                &build_mux_args(&video_list, tracks, Some(clip_duration), &out),
                assemble_timeout,
                "assemble the clip",
            )
        };
        let result = match mux(&track_inputs) {
            Ok(()) => Ok(()),
            Err(e) if !track_inputs.is_empty() => {
                // Never lose the clip over an audio problem.
                self.message = format!(
                    "clip saved without audio layers (mux failed: {e}); capture still running"
                );
                let _ = std::fs::remove_file(&out);
                mux(&[])
            }
            Err(e) => Err(e),
        };
        for list in &temp_lists {
            let _ = std::fs::remove_file(list);
        }
        result?;
        self.prune();
        Ok(Some((out, clip_duration)))
    }
}

impl Capture {
    /// Save a still screenshot: the last frame of the newest
    /// finished ring segment, extracted with ffmpeg. Same source
    /// as clips (the desktop the buffer already records), so no
    /// second capture path, no window hunt, and it works exactly
    /// when a clip would. The frame is at most SEGMENT_SECS old.
    /// Returns None when the buffer has nothing yet.
    pub fn save_screenshot(&mut self) -> Result<Option<PathBuf>, String> {
        std::fs::create_dir_all(&self.clips_dir).map_err(|e| e.to_string())?;
        let segments = read_segments(&self.ring_dir);
        let finished: Vec<Segment> = if self.running() && segments.len() > 1 {
            segments[..segments.len() - 1].to_vec()
        } else {
            segments
        };
        let Some(last) = finished.last() else {
            return Ok(None);
        };
        let stamp = now_unix();
        let out = self.clips_dir.join(format!("screenshot-{stamp}.jpg"));
        let args: Vec<String> = vec![
            "-y".into(),
            "-sseof".into(),
            "-0.5".into(),
            "-i".into(),
            last.path.to_string_lossy().into_owned(),
            "-frames:v".into(),
            "1".into(),
            "-q:v".into(),
            "2".into(),
            out.to_string_lossy().into_owned(),
        ];
        run_ffmpeg_bounded_timeout(&args, 30, "extract the screenshot")?;
        if !out.is_file() {
            return Err("ffmpeg did not produce a screenshot".into());
        }
        Ok(Some(out))
    }
}

fn source_label(source: CaptureSource) -> &'static str {
    match source {
        CaptureSource::WindowsDda => "Desktop Duplication",
        CaptureSource::WindowsGdi => "GDI",
        #[cfg(not(windows))]
        CaptureSource::LavfiTest => "synthetic test source (not Windows: no real capture)",
    }
}

/// Run one ffmpeg command to completion with the assemble deadline.
/// stdin is null so ffmpeg can never block waiting for console input.
pub(crate) fn run_ffmpeg_bounded(args: &[String]) -> Result<(), String> {
    run_ffmpeg_bounded_timeout(args, ASSEMBLE_TIMEOUT_SECS, "assemble the clip")
}

/// Like [`run_ffmpeg_bounded`] with an explicit deadline and an
/// action label for error messages. Trimming (stream copy) uses the
/// assemble deadline; the watermark card re-encodes the whole clip
/// and gets a generous one from the caller.
pub(crate) fn run_ffmpeg_bounded_timeout(
    args: &[String],
    timeout_secs: u64,
    action: &str,
) -> Result<(), String> {
    // stderr goes to a temp file, never /dev/null: a bare exit
    // code (Dan's 0xffffffff score-card failure, 2026-12-29) names
    // nothing. The tail rides in the error so the warning the user
    // sees says WHY -- missing filter, dead encoder, bad font --
    // and the full log stays on disk next to the temp file's name
    // in that same message for one release of diagnosis. A file,
    // not a pipe: no reader thread, no pipe-buffer deadlock on a
    // chatty failure.
    let stamp = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis())
        .unwrap_or(0);
    let log_path = std::env::temp_dir().join(format!(
        "hundy-ffmpeg-{}-{stamp}.log",
        std::process::id()
    ));
    let log_file = std::fs::File::create(&log_path).ok();
    let stderr = match &log_file {
        Some(file) => match file.try_clone() {
            Ok(clone) => Stdio::from(clone),
            Err(_) => Stdio::null(),
        },
        None => Stdio::null(),
    };
    let mut child = ffmpeg_command()
        .args(args)
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(stderr)
        .spawn()
        .map_err(|e| format!("could not run ffmpeg to {action}: {e}"))?;
    let finished = wait_with_timeout(&mut child, std::time::Duration::from_secs(timeout_secs))
        .map_err(|e| format!("could not wait for ffmpeg: {e}"))?;
    if !finished {
        return Err(format!(
            "ffmpeg took over {timeout_secs}s to {action} and was stopped{}",
            ffmpeg_log_tail(&log_path)
        ));
    }
    match child.try_wait() {
        Ok(Some(status)) if status.success() => {
            let _ = std::fs::remove_file(&log_path);
            Ok(())
        }
        Ok(Some(status)) => Err(format!(
            "ffmpeg failed to {action} ({status}){}",
            ffmpeg_log_tail(&log_path)
        )),
        _ => Err(format!(
            "ffmpeg failed to {action}{}",
            ffmpeg_log_tail(&log_path)
        )),
    }
}

/// One short stderr line for an ffmpeg failure, plus where the
/// full log lives. The user-facing message stays one readable
/// line per attempt (Dan's SUPERHOT warning carried six raw
/// stderr lines and two temp paths); the detail stays in the
/// log file itself (temp dir, OS-cleaned) because the next
/// failure report should not need a second reproduction.
fn ffmpeg_log_tail(log_path: &Path) -> String {
    let Ok(text) = std::fs::read_to_string(log_path) else {
        return String::new();
    };
    let lines: Vec<&str> = text
        .lines()
        .map(str::trim)
        .filter(|line| !line.is_empty())
        .collect();
    if lines.is_empty() {
        return format!(" (log: {})", log_path.display());
    }
    // The most specific line, not the muxer's epitaph: prefer a
    // line naming the actual error over "nothing was written".
    let pick = lines
        .iter()
        .rev()
        .find(|line| {
            let lower = line.to_lowercase();
            (lower.contains("invalid argument")
                || lower.contains("not permitted")
                || lower.contains("cannot")
                || lower.contains("error"))
                && !lower.contains("nothing was written")
        })
        .unwrap_or_else(|| lines.last().unwrap());
    let short: String = pick.chars().take(140).collect();
    format!(": {short} (log: {})", log_path.display())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn windows_args_use_ddagrab_60fps_and_segment_muxer() {
        let args = capture_args(
            &CaptureSource::WindowsDda,
            VideoEncoder::Nvenc,
            Path::new("C:/ring"),
        );
        let joined = args.join(" ");
        assert!(
            joined.contains("ddagrab=output_idx=0:framerate=60"),
            "{joined}"
        );
        assert!(
            !joined.contains("hwdownload"),
            "NVENC path is zero-copy: {joined}"
        );
        assert!(joined.contains("-c:v h264_nvenc"), "{joined}");
        assert!(joined.contains("-f segment"), "{joined}");
        assert!(joined.contains("-segment_time 10"), "{joined}");
        assert!(joined.contains("-strftime 1"), "{joined}");
    }

    #[test]
    fn buffer_minutes_drive_clip_ring_and_timeout() {
        let mut capture = Capture::new(PathBuf::from("ring"), PathBuf::from("clips"));
        assert_eq!(capture.buffer_minutes, 5);
        assert_eq!(capture.clip_secs(), 300);
        assert_eq!(capture.ring_keep_secs(), 360);
        capture.set_buffer_minutes(12);
        assert_eq!(capture.clip_secs(), 720);
        assert_eq!(capture.ring_keep_secs(), 780);
        assert_eq!(capture.assemble_timeout_secs(), 240);
        capture.set_buffer_minutes(0);
        assert_eq!(capture.buffer_minutes, MIN_BUFFER_MINUTES);
        capture.set_buffer_minutes(999);
        assert_eq!(capture.buffer_minutes, MAX_BUFFER_MINUTES);
        assert_eq!(capture.clip_secs(), 1800);
        assert_eq!(capture.ring_keep_secs(), 1860);
        assert_eq!(capture.assemble_timeout_secs(), 600);
    }

    #[test]
    fn x264_args_download_frames() {
        let args = capture_args(
            &CaptureSource::WindowsDda,
            VideoEncoder::X264,
            Path::new("C:/ring"),
        );
        let joined = args.join(" ");
        assert!(joined.contains("hwdownload,format=bgra"), "{joined}");
        assert!(joined.contains("-c:v libx264"), "{joined}");
        assert!(joined.contains("-preset veryfast"), "{joined}");
    }

    #[test]
    fn gdi_fallback_args() {
        let args = capture_args(
            &CaptureSource::WindowsGdi,
            VideoEncoder::X264,
            Path::new("C:/ring"),
        );
        let joined = args.join(" ");
        assert!(joined.contains("-f gdigrab"), "{joined}");
        assert!(joined.contains("-framerate 60"), "{joined}");
        assert!(joined.contains("desktop"), "{joined}");
    }
}
