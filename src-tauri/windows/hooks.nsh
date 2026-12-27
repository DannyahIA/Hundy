; Savepoint NSIS installer hooks (wired in tauri.conf.json:
; bundle.windows.nsis.installerHooks).
;
; Why this exists: the capture buffer auto-starts with the app, so a
; bundled ffmpeg.exe is normally running out of $INSTDIR\ffmpeg and
; holding its DLLs (avcodec-*.dll etc.) open. The auto-updater
; closes Savepoint itself, but versions before this hook did not
; stop the ffmpeg child on that path, and Windows does not kill
; children when a parent exits. The orphaned ffmpeg then made the
; installer fail with "Error opening file for writing:
; ...\Savepoint\ffmpeg\avcodec-62.dll" even though the app was
; visibly closed.
;
; The app now stops capture before updating and on every exit
; (src-tauri/src/lib.rs: stop_capture_for_exit), but the installer
; is the only piece that can rescue an update *from* an older,
; already-installed version, an orphan left by a crash, or a
; one-shot ffmpeg job (clip assembly, share compression) still
; running when the installer starts. So before copying or removing
; any file, terminate Savepoint and ffmpeg processes whose image
; lives under $INSTDIR. Path-scoping matters: an unrelated ffmpeg
; (another app's render, a user's own job) is never touched.
; Savepoint goes first so its buffer guard cannot revive ffmpeg in
; the gap between the two kills.
;
; Known limit: the install path is interpolated into a PowerShell
; single-quoted string, so a path containing an apostrophe (e.g. a
; Windows username like O'Brien) makes the PowerShell command fail
; silently and the hook becomes a no-op, falling back to the
; app-side stop. The MSI installer has no equivalent hook; manual
; MSI installs rely on the app-side exit stop plus Windows
; Installer's own close-the-app prompt.

!macro SAVEPOINT_KILL_LOCKING_PROCESSES
  DetailPrint "Stopping Savepoint capture processes..."
  nsExec::ExecToLog `powershell.exe -NoProfile -NonInteractive -ExecutionPolicy Bypass -Command "Get-Process -Name Savepoint,ffmpeg -ErrorAction SilentlyContinue | Where-Object Path -Like '$INSTDIR\*' | Stop-Process -Force -ErrorAction SilentlyContinue"`
  Pop $0
  ; Give Windows a moment to release the DLL handles before the
  ; installer starts overwriting files.
  Sleep 750
!macroend

!macro NSIS_HOOK_PREINSTALL
  !insertmacro SAVEPOINT_KILL_LOCKING_PROCESSES
!macroend

!macro NSIS_HOOK_PREUNINSTALL
  !insertmacro SAVEPOINT_KILL_LOCKING_PROCESSES
!macroend
