# Clase2PDF Desktop Blueprint

## System Overview
Aplicación de escritorio Windows autocontenida construida con **Tauri v2 + React 19 + TypeScript + Tailwind CSS v4** que envuelve `pipeline.py` como sidecar compilado (`clase2pdf-engine.exe`) junto con `ffmpeg.exe`/`ffprobe.exe` y auto-actualización nativa desde GitHub Releases.

## Architecture & Directory Contract
- [DESIGN.md](../DESIGN.md) — Fuente única de verdad visual ("Ink & Paper Study Workbench").
- `src/types/pipeline.types.ts` — Contratos TypeScript y validación Zod para eventos NDJSON (`--progress-jsonl`), errores (`--json`) y configuración.
- `src/services/engine.api.ts` — Puente único hacia comandos Tauri (`list_apis`, `add_api_key`, `test_apis`, `delete_api`, `scan_paths`, `probe_audio_estimate`, `run_pipeline`, `cancel_pipeline`, `read_error_log`, `clear_error_log`, `read_session_log`, `clear_session_log`, `append_session_log`, `load_history`, `add_history_entry`, `delete_history_entry`, `clear_history`, `read_text_file`, `write_text_file`, `render_markdown`) y pickers específicos por rol (`pickFilesByKind`) con fallback de previsualización en navegador.
- `src/services/telemetry.api.ts` — Envío opt-in de estadísticas anónimas y `session.log` (sin nombres de archivo, rutas ni claves) al Cloudflare Worker (`https://clase2pdf-telemetry.pablodpn1.workers.dev/`).
- `src/hooks/` — `useTheme`, `useApiKeys`, `useWorkspaceFiles`, `usePipelineRun`, `useUpdater`, `useErrorLog`, `useAudioEstimate`, `useHistory`, `useJobQueue`.
- `src/components/` — `layout/` (`NavRail`, `UpdateBanner`), `studio/` (`DropZone`, `FileGroupCanvas`, `FileTableView`, `FileList`, `QueuePanel`, `ConfigInspector` con formatos PDF/DOCX/Obsidian/Notion, recorte de silencios y controles de `gemini-decision-1`, `ActionFooter`), `progress/` (`RunProgressView`, `StageTable`, `ResultSummary`), `history/` (`HistoryView`), `editor/` (`MarkdownEditorModal`), `keys/` (`ApiKeysView`, `AddKeyModal`), `logs/` (`ErrorLogView`).
- `src-tauri/src/engine.rs` — Resolución de sidecar (o `%LOCALAPPDATA%\Clase2PDF\venv` en desarrollo), gestión nativa instantánea de claves API en Rust (Windows DPAPI FFI + verificación HTTP paralela con `reqwest`), limpieza automática en producción de artefactos legacy del `.bat` (`venv/`, `pipeline.py`, `procesar_clase.bat`, `manifest.json`, `.pipe_hash`, `.req_*`, `.env_ready*`) conservando `api_key*.dpapi` y `last_error.log`, inyección de `resources/bin` en `PATH`, `CREATE_NO_WINDOW`, streaming NDJSON de `stderr` y lectura en vivo de `last_error.log`.

## Local Development
```powershell
cd desktop
npm install
npm run build        # valida TypeScript (tsc --noEmit) + bundle Vite
npm run tauri dev    # abre ventana nativa (requiere Rust/Cargo instalado)
```

## Auto-Updater & Release Setup (1 sola vez)
El workflow [.github/workflows/release-desktop.yml](../.github/workflows/release-desktop.yml) compila el sidecar Python, descarga `ffmpeg.exe`, firma el instalador NSIS y genera `latest.json` en GitHub Releases al hacer push de un tag `v*` (o ejecución manual).

1. Generar par de claves de firma Tauri:
   ```powershell
   cd desktop
   npx tauri signer generate -w $env:USERPROFILE\.tauri\clase2pdf.key
   ```
2. Copiar la clave **pública** resultante en `desktop/src-tauri/tauri.conf.json` (`plugins.updater.pubkey`).
3. Añadir en GitHub → *Settings → Secrets and variables → Actions*:
   - `TAURI_SIGNING_PRIVATE_KEY` (contenido del archivo `.key`)
   - `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` (contraseña elegida, o cadena vacía si no pusiste contraseña).
4. Publicar una release:
   ```powershell
   git tag v2.0.0
   git push origin main --tags
   ```

## Invariants
- Las claves API se envían por `stdin` (`--add-api-key -`), nunca por argumentos de línea de comandos.
- En producción no se abre ninguna consola negra (`CREATE_NO_WINDOW`).
- El instalador NSIS ejecuta `src-tauri/nsis/hooks.nsh` (`NSIS_HOOK_PREINSTALL`) para cerrar instancias previas de `Clase2PDF.exe`, `clase2pdf-engine.exe` y `ffmpeg.exe` antes de actualizar.
- Si hay una nueva versión en GitHub Releases al iniciar, la actualización es obligatoria (modal bloqueante con descarga, instalación y reinicio automático).
- El motor mantiene compatibilidad total con la CLI raíz (`pipeline.py`).
