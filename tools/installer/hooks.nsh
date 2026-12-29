; Additions to Tauri's installer: the parts of the app that Tauri does not know about.

!ifndef EYECARE_DATA
  !define EYECARE_DATA "$LOCALAPPDATA\AdaptiveEyeCare" ; settings and totals, see eyecare/platforms/windows/__init__.py
!endif
!ifndef EYECARE_RUN_NAME
  !define EYECARE_RUN_NAME "AdaptiveEyeCare" ; the sign-in entry, see eyecare/platforms/windows/integration.py
!endif
!define EYECARE_RUN "Software\Microsoft\Windows\CurrentVersion\Run"

; The background part and the screen helper end a few seconds after the window does.
; Until then their files cannot be replaced or deleted.
!macro WaitUntilFree file
  !define WaitID ${__LINE__}
  StrCpy $1 0
  wait_${WaitID}:
    IfFileExists "${file}" 0 free_${WaitID}
    ClearErrors
    FileOpen $0 "${file}" a
    IfErrors 0 close_${WaitID}
    IntOp $1 $1 + 1
    IntCmp $1 60 free_${WaitID} 0 free_${WaitID} ; 30 s
    Sleep 500
    Goto wait_${WaitID}
  close_${WaitID}:
    FileClose $0
  free_${WaitID}:
  ClearErrors
  !undef WaitID
!macroend

!macro StopApp
  !insertmacro CheckIfAppIsRunning "$INSTDIR\${MAINBINARYNAME}.exe" "${PRODUCTNAME}"
  !insertmacro WaitUntilFree "$INSTDIR\native\capture.exe"
  !insertmacro WaitUntilFree "$INSTDIR\native\input.dll"
  !insertmacro WaitUntilFree "$INSTDIR\native\media.dll"
  !insertmacro WaitUntilFree "$INSTDIR\runtime\python.exe"
!macroend

!macro NSIS_HOOK_PREINSTALL
  !insertmacro StopApp
!macroend

!macro NSIS_HOOK_PREUNINSTALL
  !insertmacro StopApp
!macroend

!macro NSIS_HOOK_POSTUNINSTALL
  ${If} $UpdateMode <> 1
    ; The sign-in entry, unless it starts another copy of the app.
    ReadRegStr $0 HKCU "${EYECARE_RUN}" "${EYECARE_RUN_NAME}"
    ${If} $0 == '"$INSTDIR\${MAINBINARYNAME}.exe" --tray'
    ${OrIf} $0 == '$INSTDIR\${MAINBINARYNAME}.exe --tray'
      DeleteRegValue HKCU "${EYECARE_RUN}" "${EYECARE_RUN_NAME}"
    ${EndIf}
    ${If} $DeleteAppDataCheckboxState = 1
      RmDir /r "${EYECARE_DATA}"
    ${EndIf}
  ${EndIf}
!macroend
