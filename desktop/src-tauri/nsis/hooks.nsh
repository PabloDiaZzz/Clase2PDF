!macro NSIS_HOOK_PREINSTALL
  nsExec::ExecToLog 'taskkill /F /T /IM "Clase2PDF.exe"'
  nsExec::ExecToLog 'taskkill /F /T /IM "clase2pdf-engine.exe"'
  nsExec::ExecToLog 'taskkill /F /T /IM "ffmpeg.exe"'
  nsExec::ExecToLog 'taskkill /F /T /IM "ffprobe.exe"'
  Sleep 800
!macroend

!macro NSIS_HOOK_PREUNINSTALL
  nsExec::ExecToLog 'taskkill /F /T /IM "Clase2PDF.exe"'
  nsExec::ExecToLog 'taskkill /F /T /IM "clase2pdf-engine.exe"'
  nsExec::ExecToLog 'taskkill /F /T /IM "ffmpeg.exe"'
  nsExec::ExecToLog 'taskkill /F /T /IM "ffprobe.exe"'
  Sleep 800
!macroend
