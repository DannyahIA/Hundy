//! Multilayer audio capture for the replay buffer (Windows/WASAPI).
//!
//! Three independent layers, each on its own thread, each writing
//! 48 kHz stereo float32 WAV segments onto the same 10-second ring grid
//! as the video (`ring/audio-{game,discord,mic}/seg-<unix>.wav`, start
//! aligned to `unix % 10 == 0`). Saving a clip muxes whichever layers
//! cover the window as separate AAC tracks (see
//! `savepoint_core::build_mux_args`); nothing is mixed at capture time.
//!
//! Layer sources:
//! * **Game** — isolated by default (`GameAudioMode::Isolated`):
//!   WASAPI process loopback in INCLUDE mode on the detected game's
//!   process tree only, so Chrome/Spotify/notifications never enter
//!   the layer. The shell watches the foreground window while the
//!   buffer runs and retargets this layer when a known game comes
//!   to the front (`retarget_game`); until one is detected — or if
//!   INCLUDE activation fails — it falls back to the system source:
//!   everything the system plays *except* Discord (process loopback
//!   EXCLUDE against the Discord tree; in wasapi 0.28
//!   `include_tree=false` maps to
//!   `PROCESS_LOOPBACK_MODE_EXCLUDE_TARGET_PROCESS_TREE` — the
//!   crate's doc comment says otherwise, its code does this), or a
//!   plain render-device loopback when Discord is not running.
//!   `GameAudioMode::System` pins that fallback behavior. Retarget
//!   restarts only this layer's thread; the in-progress 10 s segment
//!   is rewritten from the retarget moment (silence-padded to the
//!   grid), so up to one segment of pre-game audio is replaced —
//!   it happens at game launch/focus, before the moment that
//!   matters.
//! * **Discord** — process loopback INCLUDE mode on the Discord root
//!   process (children included: voice runs in a child process).
//!   Absent when Discord is not running at capture start; starting
//!   Discord later needs a capture restart (no watcher yet).
//! * **Microphone** — default capture device, requested as stereo
//!   (WASAPI autoconvert upmixes mono mics; if a device refuses the
//!   format the layer is absent, never fatal).
//!
//! Synchronization: segments rotate on the Unix grid and are padded
//! with silence to exactly `segment_secs` of frames, so segment
//! timestamps are comparable across layers and against the video ring.
//! Audio layers stay sample-aligned with each other; against video the
//! residual error is the video segment start approximation (~1 s),
//! compensated at mux time with `-ss`/`-itsoffset` (core
//! `plan_audio_track`). Device-clock drift vs. wall clock is corrected
//! coarsely: silence catch-up when packets stop, re-pad on rotation
//! when wall clock is ahead of the grid.
//!
//! Disk: float32 stereo is 384 KB/s per layer, so a 180 s ring is
//! ~69 MB per layer (~207 MB for three). That is the price of not
//! encoding in the ring; pruning keeps it bounded.
//!
//! Non-Windows: honest stub — `start` errors, clips stay silent, the
//! rest of Savepoint works. Process loopback needs Windows 10 2004+.

use savepoint_core::{
    aligned_segment_start, audio_segment_filename, parse_audio_segment_filename, segments_to_prune,
    wav_header, AudioTrackKind, GameAudioMode, Segment, AUDIO_BYTES_PER_FRAME, AUDIO_CHANNELS,
    AUDIO_SAMPLE_RATE,
};
use std::io::{Seek, SeekFrom, Write};
use std::path::{Path, PathBuf};
use std::time::{SystemTime, UNIX_EPOCH};

#[cfg(windows)]
use std::sync::atomic::{AtomicBool, Ordering};
#[cfg(windows)]
use std::sync::mpsc;
#[cfg(windows)]
use std::sync::Arc;

#[cfg_attr(not(windows), allow(dead_code))]
fn now_unix_f64() -> f64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs_f64())
        .unwrap_or(0.0)
}

/// Finished audio segments of one layer in the ring, chronological.
/// The in-progress segment (grid end still in the future, header not
/// yet patched) and empty files are excluded.
pub fn read_audio_segments(
    ring_dir: &Path,
    kind: AudioTrackKind,
    segment_secs: u32,
    now_unix: u64,
) -> Vec<Segment> {
    let dir = ring_dir.join(kind.dir_name());
    let mut segments = Vec::new();
    if let Ok(entries) = std::fs::read_dir(&dir) {
        for entry in entries.flatten() {
            let path = entry.path();
            let Some(started_unix) = path
                .file_name()
                .and_then(|n| n.to_str())
                .and_then(parse_audio_segment_filename)
            else {
                continue;
            };
            if started_unix + u64::from(segment_secs) > now_unix {
                continue; // still being written
            }
            let has_audio = entry.metadata().map(|m| m.len() > 44).unwrap_or(false);
            if has_audio {
                segments.push(Segment {
                    path,
                    started_unix,
                    duration_secs: segment_secs,
                });
            }
        }
    }
    segments.sort_by_key(|s| s.started_unix);
    segments
}

/// Delete audio segments older than the ring window, all layers.
pub fn prune_audio(ring_dir: &Path, now_unix: u64, keep_secs: u32, segment_secs: u32) {
    for kind in AudioTrackKind::ALL {
        let dir = ring_dir.join(kind.dir_name());
        let mut segments = Vec::new();
        if let Ok(entries) = std::fs::read_dir(&dir) {
            for entry in entries.flatten() {
                let path = entry.path();
                if let Some(started_unix) = path
                    .file_name()
                    .and_then(|n| n.to_str())
                    .and_then(parse_audio_segment_filename)
                {
                    segments.push(Segment {
                        path,
                        started_unix,
                        duration_secs: segment_secs,
                    });
                }
            }
        }
        for path in segments_to_prune(&segments, now_unix, keep_secs) {
            let _ = std::fs::remove_file(path);
        }
    }
}

/// Writes one layer's WAV segments on the Unix grid.
///
/// Invariant: a closed segment file always holds exactly
/// `segment_secs * AUDIO_SAMPLE_RATE` frames representing
/// `[segment_start, segment_start + segment_secs)`, silence-padded at
/// the head when capture (re)starts mid-segment. That is what makes
/// the filename timestamp truthful for mux alignment.
#[cfg_attr(not(windows), allow(dead_code))]
struct SegmentWriter {
    dir: PathBuf,
    segment_secs: u32,
    file: Option<std::io::BufWriter<std::fs::File>>,
    segment_start: u64,
    frames_written: u64,
}

#[cfg_attr(not(windows), allow(dead_code))]
impl SegmentWriter {
    fn frames_per_segment(&self) -> u64 {
        u64::from(AUDIO_SAMPLE_RATE) * u64::from(self.segment_secs)
    }

    fn new(dir: PathBuf, segment_secs: u32, now: f64) -> std::io::Result<Self> {
        let mut writer = SegmentWriter {
            dir,
            segment_secs,
            file: None,
            segment_start: 0,
            frames_written: 0,
        };
        let start = aligned_segment_start(now.max(0.0) as u64, segment_secs);
        let pad = ((now - start as f64) * f64::from(AUDIO_SAMPLE_RATE)) as u64;
        writer.open_segment(start, pad.min(writer.frames_per_segment() - 1))?;
        Ok(writer)
    }

    fn open_segment(&mut self, start: u64, pad_frames: u64) -> std::io::Result<()> {
        std::fs::create_dir_all(&self.dir)?;
        let path = self.dir.join(audio_segment_filename(start));
        let mut file = std::io::BufWriter::new(std::fs::File::create(path)?);
        // Placeholder header (0 data bytes); patched on close.
        file.write_all(&wav_header(0, AUDIO_SAMPLE_RATE, AUDIO_CHANNELS))?;
        self.file = Some(file);
        self.segment_start = start;
        self.frames_written = 0;
        if pad_frames > 0 {
            self.write_silence(pad_frames)?;
        }
        Ok(())
    }

    fn write_silence(&mut self, mut frames: u64) -> std::io::Result<()> {
        const ZERO_CHUNK: [u8; 8192] = [0; 8192];
        let file = self.file.as_mut().expect("segment open");
        while frames > 0 {
            let chunk_frames = frames.min((ZERO_CHUNK.len() / AUDIO_BYTES_PER_FRAME) as u64);
            file.write_all(&ZERO_CHUNK[..chunk_frames as usize * AUDIO_BYTES_PER_FRAME])?;
            self.frames_written += chunk_frames;
            frames -= chunk_frames;
        }
        Ok(())
    }

    /// Append interleaved float32 frames, rotating on the grid.
    /// A packet straddling a boundary is split across segments.
    fn write(&mut self, mut bytes: &[u8], now: f64) -> std::io::Result<()> {
        while !bytes.is_empty() {
            let room_frames = self.frames_per_segment() - self.frames_written;
            let take = bytes
                .len()
                .min(room_frames as usize * AUDIO_BYTES_PER_FRAME);
            self.file
                .as_mut()
                .expect("segment open")
                .write_all(&bytes[..take])?;
            self.frames_written += (take / AUDIO_BYTES_PER_FRAME) as u64;
            bytes = &bytes[take..];
            if self.frames_written >= self.frames_per_segment() {
                let remaining_frames = (bytes.len() / AUDIO_BYTES_PER_FRAME) as u64;
                self.rotate(now, remaining_frames)?;
            }
        }
        Ok(())
    }

    /// When no packets arrive (nothing playing on a loopback layer),
    /// WASAPI may simply go quiet instead of delivering silent packets.
    /// Fill with silence up to wall-clock expectation (250 ms tolerance
    /// so buffered real packets are never double-counted) to keep the
    /// grid truthful.
    fn catch_up_silence(&mut self, now: f64) -> std::io::Result<()> {
        let expected = ((now - self.segment_start as f64) * f64::from(AUDIO_SAMPLE_RATE)) as i64;
        let missing = expected - self.frames_written as i64;
        if missing > i64::from(AUDIO_SAMPLE_RATE) / 4 {
            let frames = (missing as u64).min(self.frames_per_segment() - self.frames_written);
            self.write_silence(frames)?;
            if self.frames_written >= self.frames_per_segment() {
                self.rotate(now, 0)?;
            }
        }
        Ok(())
    }

    /// Close the current segment and open the next grid cell.
    /// `remaining_frames` is audio already in hand for the next cell
    /// (the tail of a boundary-straddling packet); the silence pad
    /// only fills wall-clock time not covered by it, so a straddling
    /// packet is never double-counted.
    fn rotate(&mut self, now: f64, remaining_frames: u64) -> std::io::Result<()> {
        self.close_current()?;
        let segment = u64::from(self.segment_secs);
        let mut next_start = self.segment_start + segment;
        if next_start + segment <= now.max(0.0) as u64 {
            // Fell a full segment behind (suspend, long stall): resync
            // to the current grid cell instead of writing backfill.
            next_start = aligned_segment_start(now.max(0.0) as u64, self.segment_secs);
        }
        // Pad if wall clock is already into the next cell (device clock
        // slow / packets late); if the device ran fast, pad nothing —
        // the nominal grid is ahead by at most the drift.
        let elapsed_frames = if now > next_start as f64 {
            ((now - next_start as f64) * f64::from(AUDIO_SAMPLE_RATE)) as u64
        } else {
            0
        };
        let pad = elapsed_frames.saturating_sub(remaining_frames);
        self.open_segment(next_start, pad.min(self.frames_per_segment() - 1))
    }

    /// Patch the WAV header with the real data size and close.
    fn close_current(&mut self) -> std::io::Result<()> {
        if let Some(mut file) = self.file.take() {
            file.flush()?;
            let data_bytes = (self.frames_written as usize * AUDIO_BYTES_PER_FRAME) as u32;
            file.seek(SeekFrom::Start(0))?;
            file.write_all(&wav_header(data_bytes, AUDIO_SAMPLE_RATE, AUDIO_CHANNELS))?;
            file.flush()?;
        }
        Ok(())
    }

    fn close(&mut self) {
        let _ = self.close_current();
    }
}

/// The three WASAPI capture threads (Windows) or an honest stub.
pub struct AudioCapture {
    /// Layers that actually started, for status messages.
    pub active_tracks: Vec<AudioTrackKind>,
    pub message: String,
    /// Game-layer capture mode for the current/next start.
    pub mode: GameAudioMode,
    /// PID the Game layer is isolated to, when known. The shell's
    /// foreground watcher updates it via `retarget_game`.
    pub game_pid: Option<u32>,
    #[cfg(windows)]
    ring_dir: Option<PathBuf>,
    #[cfg(windows)]
    segment_secs: u32,
    #[cfg(windows)]
    discord_pid: Option<u32>,
    #[cfg(windows)]
    threads: Vec<(AudioTrackKind, Arc<AtomicBool>, std::thread::JoinHandle<()>)>,
}

impl AudioCapture {
    pub fn new() -> Self {
        AudioCapture {
            active_tracks: Vec::new(),
            message: "audio capture is off".into(),
            mode: GameAudioMode::default(),
            game_pid: None,
            #[cfg(windows)]
            ring_dir: None,
            #[cfg(windows)]
            segment_secs: 10,
            #[cfg(windows)]
            discord_pid: None,
            #[cfg(windows)]
            threads: Vec::new(),
        }
    }

    pub fn running(&self) -> bool {
        !self.active_tracks.is_empty()
    }

    /// Primary + fallback source for the Game layer under the
    /// current mode. Isolated + known game PID: INCLUDE only that
    /// tree, falling back to the system source if activation fails.
    /// Otherwise the system source itself (exclude Discord, else
    /// plain render loopback).
    #[cfg(windows)]
    fn game_sources(
        &self,
    ) -> (
        windows_impl::TrackSource,
        Option<windows_impl::TrackSource>,
    ) {
        use windows_impl::TrackSource;
        let system = match self.discord_pid {
            Some(pid) => (
                TrackSource::ProcessLoopback {
                    pid,
                    include_tree: false,
                },
                Some(TrackSource::DefaultRenderLoopback),
            ),
            None => (TrackSource::DefaultRenderLoopback, None),
        };
        match (self.mode, self.game_pid) {
            (GameAudioMode::Isolated, Some(pid)) => (
                TrackSource::ProcessLoopback {
                    pid,
                    include_tree: true,
                },
                Some(system.0),
            ),
            _ => system,
        }
    }

    /// Spawn one layer thread and wait (bounded) for its startup
    /// verdict. On success the thread is registered; on failure it
    /// is joined and the error returned.
    #[cfg(windows)]
    fn spawn_track(
        &mut self,
        kind: AudioTrackKind,
        source: windows_impl::TrackSource,
        fallback: Option<windows_impl::TrackSource>,
    ) -> Result<(), String> {
        let ring_dir = self
            .ring_dir
            .clone()
            .ok_or("audio ring not configured")?;
        let segment_secs = self.segment_secs;
        let stop = Arc::new(AtomicBool::new(false));
        let (ready_tx, ready_rx) = mpsc::channel::<Result<(), String>>();
        let dir = ring_dir.join(kind.dir_name());
        let thread_stop = stop.clone();
        let handle = std::thread::Builder::new()
            .name(format!("savepoint-audio-{}", kind.dir_name()))
            .spawn(move || {
                windows_impl::run_track(
                    kind,
                    source,
                    fallback,
                    dir,
                    segment_secs,
                    thread_stop,
                    ready_tx,
                )
            })
            .map_err(|e| format!("could not spawn audio thread: {e}"))?;
        match ready_rx.recv_timeout(std::time::Duration::from_secs(3)) {
            Ok(Ok(())) => {
                if !self.active_tracks.contains(&kind) {
                    self.active_tracks.push(kind);
                    self.active_tracks.sort_by_key(|k| {
                        AudioTrackKind::ALL.iter().position(|a| a == k)
                    });
                }
                self.threads.push((kind, stop, handle));
                Ok(())
            }
            Ok(Err(e)) => {
                let _ = handle.join();
                Err(e)
            }
            Err(_) => {
                stop.store(true, Ordering::SeqCst);
                self.threads.push((kind, stop, handle));
                Err("timed out starting".into())
            }
        }
    }

    /// Point the Game layer at a newly detected game process
    /// (isolated mode). Restarts only that layer; Discord/Mic keep
    /// recording. No-op when the PID is unchanged, the mode is
    /// System, or audio is not running. Called by the shell's
    /// foreground watcher, off the UI thread.
    #[cfg(windows)]
    pub fn retarget_game(&mut self, pid: u32) {
        if self.mode != GameAudioMode::Isolated
            || self.game_pid == Some(pid)
            || self.ring_dir.is_none()
            || self.threads.is_empty()
        {
            self.game_pid = Some(pid);
            return;
        }
        self.game_pid = Some(pid);
        // Stop and join the old Game thread (it may already have
        // ended on its own when the previous game exited).
        let mut kept = Vec::new();
        for (kind, stop, handle) in self.threads.drain(..) {
            if kind == AudioTrackKind::Game {
                stop.store(true, Ordering::SeqCst);
                let _ = handle.join();
            } else {
                kept.push((kind, stop, handle));
            }
        }
        self.threads = kept;
        self.active_tracks.retain(|k| *k != AudioTrackKind::Game);
        let (source, fallback) = self.game_sources();
        match self.spawn_track(AudioTrackKind::Game, source, fallback) {
            Ok(()) => {
                self.message = format!(
                    "audio layers: {} (game isolated to its process)",
                    self.active_tracks
                        .iter()
                        .map(|k| k.title())
                        .collect::<Vec<_>>()
                        .join(" + ")
                );
            }
            Err(e) => {
                self.message = format!("game audio layer unavailable after retarget: {e}");
            }
        }
    }

    #[cfg(not(windows))]
    pub fn retarget_game(&mut self, pid: u32) {
        self.game_pid = Some(pid);
    }

    /// Start all layers that can start. A layer failing (no Discord,
    /// no mic, process loopback unsupported) is absent, not fatal;
    /// `Err` only when no layer at all could start.
    #[cfg(windows)]
    pub fn start(&mut self, ring_dir: &Path, segment_secs: u32) -> Result<String, String> {
        self.stop();
        self.ring_dir = Some(ring_dir.to_path_buf());
        self.segment_secs = segment_secs;
        self.discord_pid = windows_impl::find_discord_pid();

        let mut jobs: Vec<(
            AudioTrackKind,
            windows_impl::TrackSource,
            Option<windows_impl::TrackSource>,
        )> = Vec::new();
        let (game_source, game_fallback) = self.game_sources();
        jobs.push((AudioTrackKind::Game, game_source, game_fallback));
        if let Some(pid) = self.discord_pid {
            jobs.push((
                AudioTrackKind::Discord,
                windows_impl::TrackSource::ProcessLoopback {
                    pid,
                    include_tree: true,
                },
                None,
            ));
        }
        jobs.push((
            AudioTrackKind::Mic,
            windows_impl::TrackSource::DefaultCapture,
            None,
        ));

        let mut failures: Vec<String> = Vec::new();
        for (kind, source, fallback) in jobs {
            if let Err(e) = self.spawn_track(kind, source, fallback) {
                failures.push(format!("{}: {e}", kind.title()));
            }
        }
        let names: Vec<&str> = self.active_tracks.iter().map(|k| k.title()).collect();
        let isolation = match (self.mode, self.game_pid) {
            (GameAudioMode::Isolated, Some(_)) => " (game isolated to its process)",
            (GameAudioMode::Isolated, None) => {
                " (game layer: system until a game is detected)"
            }
            (GameAudioMode::System, _) => " (game layer: system minus Discord)",
        };
        self.message = if names.is_empty() {
            format!("no audio layers started ({})", failures.join("; "))
        } else if failures.is_empty() {
            format!("audio layers: {}{isolation}", names.join(" + "))
        } else {
            format!(
                "audio layers: {}{isolation} (unavailable: {})",
                names.join(" + "),
                failures.join("; ")
            )
        };
        if self.active_tracks.is_empty() {
            Err(self.message.clone())
        } else {
            Ok(self.message.clone())
        }
    }

    #[cfg(not(windows))]
    pub fn start(&mut self, _ring_dir: &Path, _segment_secs: u32) -> Result<String, String> {
        self.message =
            "audio capture needs Windows (WASAPI process loopback); clips will be silent here"
                .into();
        Err(self.message.clone())
    }

    pub fn stop(&mut self) {
        #[cfg(windows)]
        {
            for (_, stop, _) in &self.threads {
                stop.store(true, Ordering::SeqCst);
            }
            for (_, _, handle) in self.threads.drain(..) {
                // Threads wake at least every 200 ms (event timeout),
                // patch their WAV header, and exit.
                let _ = handle.join();
            }
        }
        self.active_tracks.clear();
        #[cfg(windows)]
        {
            self.ring_dir = None;
            self.discord_pid = None;
        }
        self.message = "audio capture is off".into();
    }
}

impl Default for AudioCapture {
    fn default() -> Self {
        Self::new()
    }
}

#[cfg(windows)]
mod windows_impl {
    use super::*;
    use wasapi::{AudioCaptureClient, AudioClient, Direction, Handle, SampleType, StreamMode, WaveFormat};

    #[derive(Clone, Copy)]
    pub enum TrackSource {
        /// WASAPI process loopback. `include_tree=true` captures only
        /// the target tree (Discord layer); `false` captures everything
        /// except the target tree (Game layer without Discord).
        ProcessLoopback { pid: u32, include_tree: bool },
        /// Loopback of the default render device (all system sound).
        DefaultRenderLoopback,
        /// Default capture device (microphone).
        DefaultCapture,
    }

    /// Root PID of a running Discord (stable/PTB/Canary), if any.
    /// Discord is a process tree of same-named executables; the root is
    /// the one whose parent is not itself Discord. Process loopback
    /// needs the root so INCLUDE/EXCLUDE cover the whole tree.
    pub fn find_discord_pid() -> Option<u32> {
        use windows::Win32::Foundation::CloseHandle;
        use windows::Win32::System::Diagnostics::ToolHelp::{
            CreateToolhelp32Snapshot, Process32FirstW, Process32NextW, PROCESSENTRY32W,
            TH32CS_SNAPPROCESS,
        };

        const DISCORD_EXES: [&str; 3] = ["discord.exe", "discordptb.exe", "discordcanary.exe"];
        let mut discord: Vec<(u32, u32)> = Vec::new(); // (pid, parent pid)
        unsafe {
            let snapshot = CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0).ok()?;
            let mut entry = PROCESSENTRY32W {
                dwSize: std::mem::size_of::<PROCESSENTRY32W>() as u32,
                ..Default::default()
            };
            if Process32FirstW(snapshot, &mut entry).is_ok() {
                loop {
                    let name_len = entry
                        .szExeFile
                        .iter()
                        .position(|&c| c == 0)
                        .unwrap_or(entry.szExeFile.len());
                    let name = String::from_utf16_lossy(&entry.szExeFile[..name_len]);
                    if DISCORD_EXES
                        .iter()
                        .any(|exe| name.eq_ignore_ascii_case(exe))
                    {
                        discord.push((entry.th32ProcessID, entry.th32ParentProcessID));
                    }
                    if Process32NextW(snapshot, &mut entry).is_err() {
                        break;
                    }
                }
            }
            let _ = CloseHandle(snapshot);
        }
        let pids: std::collections::HashSet<u32> = discord.iter().map(|(pid, _)| *pid).collect();
        let roots: Vec<u32> = discord
            .iter()
            .filter(|(_, parent)| !pids.contains(parent))
            .map(|(pid, _)| *pid)
            .collect();
        // Prefer the root with the most direct children (the real main
        // process over a stray updater/helper); tie-break lowest PID.
        roots.into_iter().max_by_key(|root| {
            let children = discord.iter().filter(|(_, parent)| parent == root).count();
            (children, std::cmp::Reverse(*root))
        })
    }

    /// Set up and start one WASAPI capture stream. COM must already be
    /// initialized (MTA) on the calling thread.
    fn open_stream(
        source: TrackSource,
    ) -> Result<(AudioClient, Handle, AudioCaptureClient), String> {
        let mut client = match source {
            TrackSource::ProcessLoopback { pid, include_tree } => {
                AudioClient::new_application_loopback_client(pid, include_tree)
                    .map_err(|e| format!("process loopback activation failed: {e}"))?
            }
            TrackSource::DefaultRenderLoopback => {
                AudioClient::new_default_device_client(Direction::Render)
                    .map_err(|e| format!("default render device failed: {e}"))?
            }
            TrackSource::DefaultCapture => {
                AudioClient::new_default_device_client(Direction::Capture)
                    .map_err(|e| format!("default capture device failed: {e}"))?
            }
        };
        let format = WaveFormat::new(
            32,
            32,
            SampleType::Float,
            AUDIO_SAMPLE_RATE as usize,
            AUDIO_CHANNELS as usize,
            None,
        );
        // Direction::Capture for every layer: render-device and process
        // loopback are capture streams on a render endpoint.
        client
            .initialize_client(
                &format,
                Direction::Capture,
                StreamMode::EventsShared {
                    autoconvert: true,
                    buffer_duration_hns: 200_000, // 20 ms
                },
                None,
            )
            .map_err(|e| format!("WASAPI initialize failed: {e}"))?;
        let event = client
            .set_get_eventhandle()
            .map_err(|e| format!("WASAPI event handle failed: {e}"))?;
        let capture = client
            .get_audiocaptureclient()
            .map_err(|e| format!("WASAPI capture client failed: {e}"))?;
        client
            .start_stream()
            .map_err(|e| format!("WASAPI start failed: {e}"))?;
        Ok((client, event, capture))
    }

    /// One layer's capture thread: owns its COM apartment, WASAPI
    /// stream and segment writer for its whole life.
    pub fn run_track(
        kind: AudioTrackKind,
        source: TrackSource,
        fallback: Option<TrackSource>,
        dir: PathBuf,
        segment_secs: u32,
        stop: Arc<AtomicBool>,
        ready: mpsc::Sender<Result<(), String>>,
    ) {
        if let Err(e) = wasapi::initialize_mta().ok() {
            let _ = ready.send(Err(format!("COM initialize failed: {e}")));
            return;
        }
        let opened = open_stream(source).or_else(|primary_error| match fallback {
            Some(fallback_source) => open_stream(fallback_source).map_err(|fallback_error| {
                format!("{primary_error}; fallback also failed: {fallback_error}")
            }),
            None => Err(primary_error),
        });
        let (client, event, capture) = match opened {
            Ok(opened) => opened,
            Err(e) => {
                let _ = ready.send(Err(e));
                unsafe { wasapi::deinitialize() };
                return;
            }
        };
        let mut writer = match SegmentWriter::new(dir, segment_secs, now_unix_f64()) {
            Ok(writer) => writer,
            Err(e) => {
                let _ = ready.send(Err(format!("could not open audio ring: {e}")));
                let _ = client.stop_stream();
                // COM objects must drop before deinitialize: dropping
                // them after the apartment is torn down is UB (the
                // wasapi crate's deinitialize safety contract).
                drop(capture);
                drop(event);
                drop(client);
                unsafe { wasapi::deinitialize() };
                return;
            }
        };
        let _ = ready.send(Ok(()));

        // 1 s of frames: far above any WASAPI packet (typically 10 ms),
        // so read_from_device never reports DataLengthTooShort.
        let mut buffer = vec![0u8; AUDIO_SAMPLE_RATE as usize * AUDIO_BYTES_PER_FRAME];
        while !stop.load(Ordering::SeqCst) {
            match event.wait_for_event(200) {
                Ok(()) => loop {
                    match capture.read_from_device(&mut buffer) {
                        Ok((0, _)) => break,
                        Ok((frames, _info)) => {
                            // Silent-flagged packets are already zeroed
                            // by the crate; discontinuity just means the
                            // grid padding absorbs the gap.
                            let bytes = frames as usize * AUDIO_BYTES_PER_FRAME;
                            if let Err(e) = writer.write(&buffer[..bytes], now_unix_f64()) {
                                eprintln!("Savepoint audio {}: write failed: {e}", kind.title());
                                stop.store(true, Ordering::SeqCst);
                                break;
                            }
                        }
                        Err(e) => {
                            // Device invalidated (unplugged, default
                            // changed hard, Discord exited): end the
                            // layer; saved segments stay valid.
                            eprintln!("Savepoint audio {}: capture ended: {e}", kind.title());
                            stop.store(true, Ordering::SeqCst);
                            break;
                        }
                    }
                },
                Err(_) => {
                    // Event timeout: layer may be silent with no packets
                    // at all. Keep the grid truthful with silence. The
                    // sleep also prevents a busy loop if the event
                    // handle itself ever errors immediately.
                    std::thread::sleep(std::time::Duration::from_millis(50));
                    if let Err(e) = writer.catch_up_silence(now_unix_f64()) {
                        eprintln!("Savepoint audio {}: write failed: {e}", kind.title());
                        break;
                    }
                }
            }
        }
        let _ = client.stop_stream();
        writer.close();
        // Drop every COM object before deinitialize (see the
        // writer-error path above): the last audio thread to stop
        // tears the MTA down, and dropping client/event/capture
        // after that is UB that can crash on capture stop/quit.
        drop(capture);
        drop(event);
        drop(client);
        unsafe { wasapi::deinitialize() };
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn writer_pads_rotates_and_patches_headers() {
        let dir = std::env::temp_dir().join(format!(
            "savepoint-audio-test-{}",
            std::process::id()
        ));
        let _ = std::fs::remove_dir_all(&dir);
        // Start 3 s into a 10 s grid cell: head must be silence-padded.
        let start = 1_700_000_003.0;
        let mut writer = SegmentWriter::new(dir.clone(), 10, start).expect("writer");
        assert_eq!(writer.segment_start, 1_700_000_000);
        assert_eq!(writer.frames_written, 3 * 48_000);
        // Feed the remaining 7 s plus 1 s into the next segment.
        let frames = vec![0u8; 8 * 48_000 * AUDIO_BYTES_PER_FRAME];
        writer.write(&frames, start + 8.0).expect("write");
        writer.close();

        let first = std::fs::read(dir.join("seg-1700000000.wav")).expect("first segment");
        assert_eq!(first.len(), 44 + 10 * 48_000 * AUDIO_BYTES_PER_FRAME);
        assert_eq!(
            u32::from_le_bytes(first[40..44].try_into().unwrap()) as usize,
            10 * 48_000 * AUDIO_BYTES_PER_FRAME
        );
        let second = std::fs::read(dir.join("seg-1700000010.wav")).expect("second segment");
        // 1 s of audio, header patched on close.
        assert_eq!(second.len(), 44 + 48_000 * AUDIO_BYTES_PER_FRAME);
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn read_and_prune_audio_segments() {
        let dir = std::env::temp_dir().join(format!(
            "savepoint-audio-prune-{}",
            std::process::id()
        ));
        let _ = std::fs::remove_dir_all(&dir);
        let game_dir = dir.join("audio-game");
        std::fs::create_dir_all(&game_dir).expect("mkdir");
        for start in [100u64, 110, 120] {
            std::fs::write(
                game_dir.join(audio_segment_filename(start)),
                vec![0u8; 100],
            )
            .expect("segment");
        }
        // At t=125 the 120 segment is still in progress: excluded.
        let segments = read_audio_segments(&dir, AudioTrackKind::Game, 10, 125);
        let starts: Vec<u64> = segments.iter().map(|s| s.started_unix).collect();
        assert_eq!(starts, vec![100, 110]);
        // Keep 15 s at t=125: segments ending <= 110 are pruned.
        prune_audio(&dir, 125, 15, 10);
        assert!(!game_dir.join("seg-100.wav").exists());
        assert!(game_dir.join("seg-110.wav").exists());
        let _ = std::fs::remove_dir_all(&dir);
    }
}
