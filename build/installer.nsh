; Included by electron-builder's NSIS installer (see package.json → build.nsis.include).

!macro customUnInstall
  ; Remove the "start with Windows" entry the app registers (src/main/index.js → LOGIN_ITEM_NAME).
  ; Skipped during updates so an upgrade keeps the user's startup choice.
  ${ifNot} ${isUpdated}
    DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "Viberate"
  ${endIf}
!macroend
