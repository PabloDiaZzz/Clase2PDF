!macro _CLASE2PDF_STOP_OWN_PROCESSES
  nsExec::Exec `taskkill /F /T /IM "clase2pdf-desktop.exe"`
  nsExec::Exec `taskkill /F /T /IM "Clase2PDF.exe"`
  nsExec::Exec `taskkill /F /T /IM "clase2pdf-engine.exe"`
  nsExec::Exec `powershell.exe -NoProfile -NonInteractive -WindowStyle Hidden -Command "$$d = ('$INSTDIR'.TrimEnd('\') + '\'); Get-CimInstance Win32_Process | Where-Object { $$_.ExecutablePath -and $$_.ExecutablePath.StartsWith($$d, [System.StringComparison]::OrdinalIgnoreCase) } | ForEach-Object { Stop-Process -Id $$_.ProcessId -Force -ErrorAction SilentlyContinue }"`
  Sleep 800
!macroend

!macro NSIS_HOOK_PREINSTALL
  !insertmacro _CLASE2PDF_STOP_OWN_PROCESSES
!macroend

!macro NSIS_HOOK_PREUNINSTALL
  !insertmacro _CLASE2PDF_STOP_OWN_PROCESSES
!macroend
