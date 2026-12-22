; Custom NSIS hooks for Mugen Premium
; Offers "Launch Mugen Premium at startup" on finish and respects user data on uninstall.

!macro customInstall
  ; No forced registry write; handled via finish page checkbox or in-app setting
!macroend

!macro customFinishPage
  !define MUI_FINISHPAGE_RUN "$INSTDIR\Mugen Premium.exe"
  !define MUI_FINISHPAGE_RUN_TEXT "Launch Mugen Premium"
  !define MUI_FINISHPAGE_SHOWREADME ""
  !define MUI_FINISHPAGE_SHOWREADME_TEXT "Launch Mugen Premium automatically when Windows starts"
  !define MUI_FINISHPAGE_SHOWREADME_NOTCHECKED
  !define MUI_FINISHPAGE_SHOWREADME_FUNCTION EnableMugenStartup
!macroend

Function EnableMugenStartup
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "Mugen Premium" '"$INSTDIR\Mugen Premium.exe" --hidden'
FunctionEnd

!macro customUnInstall
  DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "Mugen Premium"
!macroend
