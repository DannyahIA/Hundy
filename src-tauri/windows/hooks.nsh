; Hundy NSIS installer hooks (wired in tauri.conf.json:
; bundle.windows.nsis.installerHooks).
;
; Two jobs live here:
;
; 1. Kill locking processes (the original reason for this file).
;    The capture buffer auto-starts with the app, so a bundled
;    ffmpeg.exe is normally running out of $INSTDIR\ffmpeg and
;    holding its DLLs (avcodec-*.dll etc.) open. The auto-updater
;    closes Hundy itself, but versions before this hook did not
;    stop the ffmpeg child on that path, and Windows does not kill
;    children when a parent exits. The orphaned ffmpeg then made the
;    installer fail with "Error opening file for writing:
;    ...\Hundy\ffmpeg\avcodec-62.dll" even though the app was
;    visibly closed.
;
;    The app now stops capture before updating and on every exit
;    (src-tauri/src/lib.rs: stop_capture_for_exit), but the installer
;    is the only piece that can rescue an update *from* an older,
;    already-installed version, an orphan left by a crash, or a
;    one-shot ffmpeg job (clip assembly, share compression) still
;    running when the installer starts. So before copying or removing
;    any file, terminate Hundy and ffmpeg processes whose image
;    lives under $INSTDIR. Path-scoping matters: an unrelated ffmpeg
;    (another app's render, a user's own job) is never touched.
;    Hundy goes first so its buffer guard cannot revive ffmpeg in
;    the gap between the two kills, and the hook polls until no
;    locking process remains (bounded) instead of sleeping a fixed
;    moment: Stop-Process returning is not the DLL handle being gone.
;
;    The lookup goes through CIM (Win32_Process.ExecutablePath), NOT
;    Get-Process .Path. This installer is a 32-bit NSIS process, so
;    the PowerShell it launches is 32-bit too, and .Path (backed by
;    Process.MainModule) comes back empty for 64-bit processes --
;    which both Hundy.exe and the bundled ffmpeg.exe are. The
;    first version of this hook filtered on .Path, matched nothing,
;    and silently no-oped: updating 0.2.0 -> 0.4.0 still died on
;    avcodec-62.dll with the app visibly closed and only the orphan
;    ffmpeg holding it. ExecutablePath comes from the WMI service
;    and is correct across bitness; Stop-Process by PID terminates a
;    64-bit process from 32-bit PowerShell fine (same user).
;
;    The install path is apostrophe-escaped before it enters the
;    PowerShell single-quoted string, so a username like O'Brien no
;    longer breaks the command. The MSI installer has no equivalent
;    hook; manual MSI installs rely on the app-side exit stop plus
;    Windows Installer's own close-the-app prompt.
;
; 2. The approved installer prototype (design system, "3 - Installer")
;    as far as stock Tauri NSIS allows WITHOUT forking Tauri's whole
;    installer.nsi template. A forked template must be re-synced with
;    every tauri-bundler release and owns the silent/passive/update
;    argument handling; breaking the updater for poster type is a bad
;    trade, and it cannot be compile-tested off Windows. So:
;    - Welcome/finish posters: sidebar.bmp (bundle.windows.nsis.
;      sidebarImage) + the MUI page texts defined below. Tauri
;      includes this hooks file before its page definitions, so
;      top-level MUI_* defines here are the ones MUI2 sees; each is
;      guarded with !undef so a future template that defines the
;      same name first cannot fail the build with "already defined".
;    - Terms step: bundle.licenseFile (windows/LICENSE.rtf, generated
;      from docs/TERMS.md + docs/PRIVACY.md by
;      scripts/generate-installer-license.py). NSIS shows it as the
;      license page right after Welcome; the only way forward is the
;      "I Agree" button, before the folder page and before any file
;      is copied. Silent/passive updater runs skip pages, as before.
;    - Folder & options: the stock directory page (text below) plus
;      the finish page's own checkboxes -- "Open Hundy when done"
;      (MUI_FINISHPAGE_RUN, text set in NSIS_HOOK_PREFINISHPAGE) and
;      Tauri's desktop-shortcut checkbox. "Start with Windows" is
;      deliberately NOT switched on here: the app owns that choice
;      (tray/Settings, off by default, Run key is the source of
;      truth), and stock NSIS has no options page to ask on. The
;      finish text says where to turn it on instead of faking a
;      switch. A Start Menu shortcut is always created by Tauri.
;    - Installing: native MUI progress + DetailPrint lines. The
;      prototype's lighting squares and Anton percentage need a
;      custom page (forked template); the squares live in the
;      sidebar/header art instead. Named limit, not faked.
;    - Uninstall data question: Tauri's uninstall confirm page
;      already carries an unchecked-by-default "Delete the
;      application data" checkbox -- unchecked is the prototype's
;      "Keep my endings" default, checked deletes
;      $APPDATA\dev.dannyahia.hundy (diary, shelf, settings,
;      capture ring, legacy clips). Finished clips live outside app
;      data (Videos\Hundy, or the folder chosen in Settings), so
;      POSTUNINSTALL asks about that folder separately, only when
;      app data was actually deleted, defaulting to keep. Silent
;      uninstalls never delete clips; /DELETEAPPDATA covers app
;      data only. The confirm-page text below spells both choices
;      out in the prototype's words.
;
; Data locations (src-tauri/src/lib.rs): diary/wishlist/settings/ring
; in %APPDATA%\dev.dannyahia.hundy; finished clips in
; %USERPROFILE%\Videos\Hundy unless Settings clips_dir overrides.

; --- Page texts (prototype wording) ---------------------------------
; Bone ground, Night ink: a Night ground would leave the finish
; page's native checkboxes black-on-black (MUI_TEXTCOLOR does not
; reach them). The poster darkness is in the sidebar bitmap.

!ifdef MUI_BGCOLOR
  !undef MUI_BGCOLOR
!endif
!define MUI_BGCOLOR F4F2EC
!ifdef MUI_TEXTCOLOR
  !undef MUI_TEXTCOLOR
!endif
!define MUI_TEXTCOLOR 050807

!ifdef MUI_WELCOMEPAGE_TITLE
  !undef MUI_WELCOMEPAGE_TITLE
!endif
!define MUI_WELCOMEPAGE_TITLE "Every ending, kept."
!define MUI_WELCOMEPAGE_TITLE_3LINES
!ifdef MUI_WELCOMEPAGE_TEXT
  !undef MUI_WELCOMEPAGE_TEXT
!endif
!define MUI_WELCOMEPAGE_TEXT "Hundy keeps the moment you finish a game - score, review and the ending clip - in a diary that's yours. This installs it on this PC, for you only.\r\n\r\nAccount: Optional - later, in Settings. No admin needed.\r\n\r\nNext is the Terms of Use and Privacy Policy: installing means you accept them.\r\n\r\nFree - by Daniel Tavares"

!ifdef MUI_LICENSEPAGE_TEXT_TOP
  !undef MUI_LICENSEPAGE_TEXT_TOP
!endif
!define MUI_LICENSEPAGE_TEXT_TOP "Terms of Use and Privacy Policy. Please read both - the Portuguese text is the main one, English mirrors it."
!ifdef MUI_LICENSEPAGE_TEXT_BOTTOM
  !undef MUI_LICENSEPAGE_TEXT_BOTTOM
!endif
!define MUI_LICENSEPAGE_TEXT_BOTTOM "Click I Agree to accept the Terms of Use and Privacy Policy and continue. If you do not agree, click Cancel - nothing has been installed yet."

!ifdef MUI_DIRECTORYPAGE_TEXT_TOP
  !undef MUI_DIRECTORYPAGE_TEXT_TOP
!endif
!define MUI_DIRECTORYPAGE_TEXT_TOP "Folder & options. Just the app goes here: your diary and clips live separately, under your user folder - reinstalling never touches them. No admin needed, this installs for you only. Shortcuts and opening Hundy when done are choices on the last page; Start with Windows lives in Settings (capture has to be running before the ending happens)."
!ifdef MUI_DIRECTORYPAGE_TEXT_DESTINATION
  !undef MUI_DIRECTORYPAGE_TEXT_DESTINATION
!endif
!define MUI_DIRECTORYPAGE_TEXT_DESTINATION "Install folder"

!ifdef MUI_INSTFILESPAGE_FINISHHEADER_TEXT
  !undef MUI_INSTFILESPAGE_FINISHHEADER_TEXT
!endif
!define MUI_INSTFILESPAGE_FINISHHEADER_TEXT "Installed"
!ifdef MUI_INSTFILESPAGE_FINISHHEADER_SUBTEXT
  !undef MUI_INSTFILESPAGE_FINISHHEADER_SUBTEXT
!endif
!define MUI_INSTFILESPAGE_FINISHHEADER_SUBTEXT "Every ending, kept. Your diary was not touched by this."

!ifdef MUI_UNCONFIRMPAGE_TEXT_TOP
  !undef MUI_UNCONFIRMPAGE_TEXT_TOP
!endif
!define MUI_UNCONFIRMPAGE_TEXT_TOP "Remove Hundy? The app goes either way. Your endings are a separate question - diary, scores and clips on this PC. Leave the delete-application-data box unchecked to keep my endings: diary, scores and clips stay, reinstall any time and they're back. Check it to delete everything: app, diary and every clip on this PC (you will be asked about the clips folder). Synced posts stay on your account until you delete them there. Keeping your endings is the default."
!ifdef MUI_UNCONFIRMPAGE_TEXT_LOCATION
  !undef MUI_UNCONFIRMPAGE_TEXT_LOCATION
!endif
!define MUI_UNCONFIRMPAGE_TEXT_LOCATION "Hundy is installed in:"

!ifdef MUI_UNFINISHPAGE_TITLE
  !undef MUI_UNFINISHPAGE_TITLE
!endif
!define MUI_UNFINISHPAGE_TITLE "Hundy removed."
!ifdef MUI_UNFINISHPAGE_TEXT
  !undef MUI_UNFINISHPAGE_TEXT
!endif
!define MUI_UNFINISHPAGE_TEXT "The app is gone from this PC. Your endings were kept unless you chose to delete them - reinstall any time and they're back.\r\n\r\nEvery ending, kept."

; Clips folder captured in PREUNINSTALL (settings.json is deleted
; with app data before POSTUNINSTALL could read it).
Var HundyClipsDir
; $INSTDIR with apostrophes doubled, safe inside a PowerShell
; single-quoted string.
Var HundyInstDirPs
; Pre-rename install folder ($LOCALAPPDATA\Savepoint), escaped the
; same way. The 0.5.0 rename release must kill and clean the old
; install: the updater runs this setup over a Savepoint install,
; and productName Hundy installs to a new folder.
Var HundyOldInstDirPs

!macro HUNDY_KILL_LOCKING_PROCESSES
  DetailPrint "Stopping Hundy capture processes..."
  Push $R1
  Push $R2
  Push $R3
  StrCpy $HundyInstDirPs ""
  StrLen $R1 $INSTDIR
  StrCpy $R2 0
  ${DoWhile} $R2 < $R1
    StrCpy $R3 $INSTDIR 1 $R2
    ${If} $R3 == "'"
      StrCpy $HundyInstDirPs "$HundyInstDirPs''"
    ${Else}
      StrCpy $HundyInstDirPs "$HundyInstDirPs$R3"
    ${EndIf}
    IntOp $R2 $R2 + 1
  ${Loop}
  StrCpy $HundyOldInstDirPs ""
  StrCpy $R1 "$LOCALAPPDATA\Savepoint"
  StrLen $R2 $R1
  Push $R4
  StrCpy $R4 0
  ${DoWhile} $R4 < $R2
    StrCpy $R3 $R1 1 $R4
    ${If} $R3 == "'"
      StrCpy $HundyOldInstDirPs "$HundyOldInstDirPs''"
    ${Else}
      StrCpy $HundyOldInstDirPs "$HundyOldInstDirPs$R3"
    ${EndIf}
    IntOp $R4 $R4 + 1
  ${Loop}
  Pop $R4
  Pop $R3
  Pop $R2
  Pop $R1
  ; CIM lookup, not Get-Process .Path (empty for 64-bit processes
  ; seen from this 32-bit installer -- see header). PowerShell
  ; variables are written $$name so NSIS passes a literal $name;
  ; $HundyInstDirPs is the one NSIS variable meant to expand.
  ; Hundy is stopped before ffmpeg in every pass so the buffer
  ; guard cannot revive ffmpeg between kills, and the loop polls
  ; (24 x 250 ms, ~6 s bound) until nothing under $INSTDIR remains,
  ; so file copying starts only after the DLL handles are gone.
  nsExec::ExecToLog `powershell.exe -NoProfile -NonInteractive -ExecutionPolicy Bypass -Command "$$prefixes = @('$HundyInstDirPs', '$HundyOldInstDirPs') | ForEach-Object { $$_.TrimEnd('\') + '\' }; for ($$i = 0; $$i -lt 24; $$i++) { $$procs = @(Get-CimInstance Win32_Process -Filter 'Name=''Hundy.exe'' OR Name=''Savepoint.exe'' OR Name=''ffmpeg.exe''' -ErrorAction SilentlyContinue | Where-Object { $$path = $$_.ExecutablePath; $$path -and ($$prefixes | Where-Object { $$path.StartsWith($$_, [StringComparison]::OrdinalIgnoreCase) }) }); if ($$procs.Count -eq 0) { break }; $$procs | Sort-Object { if ($$_.Name -eq 'ffmpeg.exe') { 1 } else { 0 } } | ForEach-Object { Stop-Process -Id $$_.ProcessId -Force -ErrorAction SilentlyContinue }; Start-Sleep -Milliseconds 250 }"`
  Pop $0
!macroend

!macro NSIS_HOOK_PREINSTALL
  DetailPrint "Installing Hundy - your diary is not touched by this"
  !insertmacro HUNDY_KILL_LOCKING_PROCESSES
!macroend

!macro NSIS_HOOK_POSTINSTALL
  ; Rename transition (0.5.0): remove the pre-rename Savepoint
  ; install so the machine does not keep two apps, two shortcut
  ; sets and an autostart ghost. Only the install folder and its
  ; registrations go; old app data (%APPDATA%\dev.dannyahia.
  ; savepoint) and Videos\Savepoint clips are left on disk.
  ${If} $INSTDIR != "$LOCALAPPDATA\Savepoint"
  ${AndIf} ${FileExists} "$LOCALAPPDATA\Savepoint\Savepoint.exe"
    DetailPrint "Removing the old Savepoint install..."
    RMDir /r "$LOCALAPPDATA\Savepoint"
    Delete "$DESKTOP\Savepoint.lnk"
    Delete "$SMPROGRAMS\Savepoint.lnk"
    DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\Savepoint"
    nsExec::ExecToLog `powershell.exe -NoProfile -NonInteractive -ExecutionPolicy Bypass -Command "try { $$v = (Get-ItemProperty -Path 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Run' -Name Savepoint -ErrorAction Stop).Savepoint; if ($$v -like '*\Savepoint\*') { Remove-ItemProperty -Path 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Run' -Name Savepoint } } catch {}"`
    Pop $0
  ${EndIf}
  DetailPrint "Installed. Capture arms when Hundy opens - press Ctrl+Alt+F9 at the ending."
  DetailPrint "Start with Windows is off until you turn it on in Settings or the tray menu."
!macroend

; Inserted right before the finish page is created (tauri-bundler
; >= 2.11; on older bundlers this macro is simply never inserted and
; the stock finish texts show). Only title/text/run-label are
; redefined -- the Run and desktop-shortcut checkboxes themselves,
; and their defaults, stay Tauri's.
!macro NSIS_HOOK_PREFINISHPAGE
  !ifdef MUI_FINISHPAGE_TITLE
    !undef MUI_FINISHPAGE_TITLE
  !endif
  !define MUI_FINISHPAGE_TITLE "You're kept."
  !ifdef MUI_FINISHPAGE_TEXT
    !undef MUI_FINISHPAGE_TEXT
  !endif
  !define MUI_FINISHPAGE_TEXT "Hundy is on this PC. Finish something - press Ctrl+Alt+F9 at the ending and keep it forever.\r\n\r\nCapture: armed once Hundy is open. Hotkey: Ctrl+Alt+F9. Account: later, in Settings.\r\n\r\nRecommended: turn on Start with Windows in Settings - capture has to be running before the ending happens."
  !ifdef MUI_FINISHPAGE_RUN_TEXT
    !undef MUI_FINISHPAGE_RUN_TEXT
  !endif
  !define MUI_FINISHPAGE_RUN_TEXT "Open Hundy when done - straight into your diary"
!macroend

!macro NSIS_HOOK_PREUNINSTALL
  ; Remember where finished clips live before anything is removed:
  ; the folder chosen in Settings (settings.json clips_dir), else
  ; the default Videos\Hundy. Same apostrophe limit as the kill
  ; hook: on failure this falls back to the default folder.
  StrCpy $HundyClipsDir ""
  Delete "$TEMP\hundy-clips-dir.txt"
  nsExec::ExecToLog `powershell.exe -NoProfile -NonInteractive -ExecutionPolicy Bypass -Command "try { $s = Get-Content -Raw -LiteralPath '$APPDATA\dev.dannyahia.hundy\settings.json' | ConvertFrom-Json; if ($s.clips_dir) { [IO.File]::WriteAllText('$TEMP\hundy-clips-dir.txt', [string]$s.clips_dir) } } catch {}"`
  Pop $0
  ${If} ${FileExists} "$TEMP\hundy-clips-dir.txt"
    FileOpen $1 "$TEMP\hundy-clips-dir.txt" r
    FileRead $1 $HundyClipsDir
    FileClose $1
    Delete "$TEMP\hundy-clips-dir.txt"
  ${EndIf}
  ${If} $HundyClipsDir == ""
    StrCpy $HundyClipsDir "$VIDEOS\Hundy"
  ${EndIf}
  !insertmacro HUNDY_KILL_LOCKING_PROCESSES
!macroend

!macro NSIS_HOOK_POSTUNINSTALL
  ; Drop the "Start with Windows" Run entry if it points into the
  ; folder just removed, so Windows does not keep launching a ghost.
  ; Path-scoped like the kill hook; an entry pointing elsewhere (a
  ; second install) is left alone.
  nsExec::ExecToLog `powershell.exe -NoProfile -NonInteractive -ExecutionPolicy Bypass -Command "try { $v = (Get-ItemProperty -Path 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Run' -Name Hundy -ErrorAction Stop).Hundy; if ($v -like '*$INSTDIR*') { Remove-ItemProperty -Path 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Run' -Name Hundy } } catch {}"`
  Pop $0
  ; The clips question. Only reached as a question when the user
  ; checked "Delete the application data" on the confirm page (app
  ; data is gone) -- keeping endings, the default, asks nothing and
  ; deletes nothing. Finished clips sit outside app data, so they
  ; get their own explicit Yes, defaulting to No. Silent uninstalls
  ; never delete clips. Guards refuse broad folders outright: a
  ; custom clips_dir of e.g. the whole Videos folder is never
  ; recursively deleted from here.
  ${IfNot} ${FileExists} "$APPDATA\dev.dannyahia.hundy\*.*"
    ${If} ${FileExists} "$HundyClipsDir\*.*"
    ${AndIf} $HundyClipsDir != $PROFILE
    ${AndIf} $HundyClipsDir != $VIDEOS
    ${AndIf} $HundyClipsDir != $DOCUMENTS
    ${AndIf} $HundyClipsDir != $INSTDIR
      StrLen $2 $HundyClipsDir
      ${If} $2 > 3
        ${If} ${Silent}
          DetailPrint "Clips kept at $HundyClipsDir (silent uninstall never deletes clips)."
        ${Else}
          MessageBox MB_YESNO|MB_DEFBUTTON2|MB_ICONEXCLAMATION "Delete everything?$\n$\nApp, diary and every clip on this PC. Synced posts stay on your account until you delete them there.$\n$\nYour clips folder is outside the app data:$\n$HundyClipsDir$\n$\nYes deletes that folder too. No keeps my endings - clips stay, reinstall any time and they're back.$\n$\nKeeping your endings is the default." IDYES hundy_delete_clips
          DetailPrint "Clips kept at $HundyClipsDir."
          Goto hundy_clips_done
          hundy_delete_clips:
            DetailPrint "Deleting clips folder $HundyClipsDir..."
            RMDir /r "$HundyClipsDir"
          hundy_clips_done:
        ${EndIf}
      ${EndIf}
    ${EndIf}
  ${EndIf}
!macroend
