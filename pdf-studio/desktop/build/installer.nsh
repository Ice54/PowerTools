!macro customInstall
  ; Register Windows Explorer right-click context menu entry for .pdf files (per-user, no admin required)
  WriteRegStr HKCU "Software\Classes\SystemFileAssociations\.pdf\shell\PDFStudio" "" "Open with PDF Studio (PowerTools)"
  WriteRegStr HKCU "Software\Classes\SystemFileAssociations\.pdf\shell\PDFStudio" "Icon" "$INSTDIR\PDF Studio.exe,0"
  WriteRegStr HKCU "Software\Classes\SystemFileAssociations\.pdf\shell\PDFStudio\command" "" '"$INSTDIR\PDF Studio.exe" "%1"'
!macroend

!macro customUnInstall
  DeleteRegKey HKCU "Software\Classes\SystemFileAssociations\.pdf\shell\PDFStudio"
!macroend

