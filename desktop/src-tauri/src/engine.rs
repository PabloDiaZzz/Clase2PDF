use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::path::{Path, PathBuf};
use std::process::Stdio;
use std::sync::Arc;
use tauri::{AppHandle, Emitter, Manager, State};
use tokio::io::{AsyncBufReadExt, AsyncWriteExt, BufReader};
use tokio::process::{Child, Command};
use tokio::sync::Mutex;

#[cfg(windows)]
const CREATE_NO_WINDOW: u32 = 0x0800_0000;

#[derive(Default)]
pub struct ActiveProcess(pub Arc<Mutex<Option<Child>>>);

#[derive(Debug, Serialize)]
pub struct ApiKeyEntry {
    pub slot: u64,
    pub masked: String,
}

#[derive(Debug, Serialize)]
pub struct AddApiKeyResponse {
    pub slot: u64,
    #[serde(rename = "totalKeys")]
    pub total_keys: u64,
}

#[derive(Debug, Serialize)]
pub struct ApiTestResult {
    pub slot: u64,
    pub masked: String,
    pub ok: bool,
    pub error: String,
}

#[derive(Debug, Serialize)]
pub struct DroppedFile {
    pub path: String,
    pub name: String,
    pub kind: String,
    #[serde(rename = "sizeBytes")]
    pub size_bytes: Option<u64>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PipelineRunConfig {
    pub folder: Option<String>,
    pub mode: String,
    pub output_dir: Option<String>,
    pub audios: Vec<String>,
    pub docs: Vec<String>,
    pub base_notes: Vec<String>,
    pub keep_md: bool,
    pub model: Option<String>,
    pub max_workers: u32,
    pub chunk_minutes: u32,
    pub no_decisions: bool,
    pub triage_threshold: f64,
    pub no_cleanup: bool,
    pub force_retranscribe: bool,
}

#[derive(Debug, Clone, Serialize)]
pub struct PipelineErrorPayload {
    pub code: String,
    pub message: String,
    pub fix: String,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ErrorLogPayload {
    pub exists: bool,
    pub path: String,
    pub content: String,
    pub updated_at_ms: Option<u64>,
}

fn runtime_appdata_dir() -> Option<PathBuf> {
    std::env::var_os("LOCALAPPDATA").map(|p| PathBuf::from(p).join("Clase2PDF"))
}

fn is_bundled_sidecar() -> bool {
    if let Ok(exe_path) = std::env::current_exe() {
        if let Some(exe_dir) = exe_path.parent() {
            return exe_dir.join("clase2pdf-engine.exe").exists()
                || exe_dir.join("clase2pdf-engine-x86_64-pc-windows-msvc.exe").exists();
        }
    }
    false
}

/// Removes legacy .bat bootstrapper artifacts when running the self-contained .exe.
/// Keeps `api_key*.dpapi`, `last_error.log`, and the desktop app itself intact.
pub fn cleanup_legacy_appdata() {
    if !is_bundled_sidecar() {
        return;
    }
    let Some(dir) = runtime_appdata_dir() else {
        return;
    };
    if !dir.exists() {
        return;
    }

    let venv_dir = dir.join("venv");
    if venv_dir.is_dir() {
        let _ = std::fs::remove_dir_all(venv_dir);
    }

    const LEGACY_FILES: &[&str] = &[
        "pipeline.py",
        "procesar_clase.bat",
        "manifest.json",
        ".pipe_hash",
        ".req_pkgs",
        ".req_hash_want",
        ".req_hash_done",
    ];
    for name in LEGACY_FILES {
        let target = dir.join(name);
        if target.is_file() {
            let _ = std::fs::remove_file(target);
        }
    }

    if let Ok(entries) = std::fs::read_dir(&dir) {
        for entry in entries.flatten() {
            let name = entry.file_name();
            if name.to_string_lossy().starts_with(".env_ready") {
                let p = entry.path();
                if p.is_file() {
                    let _ = std::fs::remove_file(p);
                }
            }
        }
    }
}

fn resolve_engine_program(app: &AppHandle) -> Result<(PathBuf, Vec<String>), String> {
    if let Ok(exe_path) = std::env::current_exe() {
        if let Some(exe_dir) = exe_path.parent() {
            let sidecar = exe_dir.join("clase2pdf-engine.exe");
            if sidecar.exists() {
                return Ok((sidecar, Vec::new()));
            }
            let triplet = exe_dir.join("clase2pdf-engine-x86_64-pc-windows-msvc.exe");
            if triplet.exists() {
                return Ok((triplet, Vec::new()));
            }
        }
    }

    if let Some(local_app_data) = std::env::var_os("LOCALAPPDATA") {
        let venv_py = PathBuf::from(local_app_data)
            .join("Clase2PDF")
            .join("venv")
            .join("Scripts")
            .join("python.exe");
        let repo_script = PathBuf::from(env!("CARGO_MANIFEST_DIR"))
            .join("..")
            .join("..")
            .join("pipeline.py");
        if venv_py.exists() && repo_script.exists() {
            return Ok((venv_py, vec![repo_script.to_string_lossy().into_owned()]));
        }
        let cached_script = PathBuf::from(std::env::var_os("LOCALAPPDATA").unwrap_or_default())
            .join("Clase2PDF")
            .join("pipeline.py");
        if venv_py.exists() && cached_script.exists() {
            return Ok((venv_py, vec![cached_script.to_string_lossy().into_owned()]));
        }
    }

    let _ = app;
    Err("No se encontró el motor clase2pdf-engine.exe ni el entorno local de pipeline.py.".to_string())
}

fn build_engine_command(app: &AppHandle, extra_args: &[String]) -> Result<Command, String> {
    let (program, mut base_args) = resolve_engine_program(app)?;
    base_args.extend(extra_args.iter().cloned());

    let mut cmd = Command::new(&program);
    cmd.args(&base_args);
    cmd.env("PYTHONIOENCODING", "utf-8");
    cmd.env("PYTHONUNBUFFERED", "1");

    if let Ok(res_dir) = app.path().resource_dir() {
        let bin_dir = res_dir.join("resources").join("bin");
        let alt_bin_dir = res_dir.join("bin");
        let mut path_parts: Vec<PathBuf> = Vec::new();
        if bin_dir.exists() {
            path_parts.push(bin_dir);
        }
        if alt_bin_dir.exists() {
            path_parts.push(alt_bin_dir);
        }
        if !path_parts.is_empty() {
            let current_path = std::env::var_os("PATH").unwrap_or_default();
            let mut joined = std::env::join_paths(path_parts).unwrap_or_default();
            if !current_path.is_empty() {
                joined.push(";");
                joined.push(current_path);
            }
            cmd.env("PATH", joined);
        }
    }

    #[cfg(windows)]
    {
        cmd.creation_flags(CREATE_NO_WINDOW);
    }

    Ok(cmd)
}

fn parse_cli_error(stdout_text: &str, stderr_text: &str) -> String {
    if let Ok(val) = serde_json::from_str::<Value>(stdout_text.trim()) {
        if let Some(err) = val.get("error") {
            let msg = err.get("message").and_then(Value::as_str).unwrap_or("Error");
            let fix = err.get("fix").and_then(Value::as_str).unwrap_or("");
            return if fix.is_empty() {
                msg.to_string()
            } else {
                format!("{msg} {fix}")
            };
        }
    }
    let fallback = stderr_text.trim();
    if fallback.is_empty() {
        "El motor devolvió un error inesperado.".to_string()
    } else {
        fallback.to_string()
    }
}

async fn run_json_command(
    app: &AppHandle,
    args: Vec<String>,
    stdin_payload: Option<String>,
) -> Result<Value, String> {
    let mut cmd = build_engine_command(app, &args)?;
    cmd.stdout(Stdio::piped()).stderr(Stdio::piped());
    if stdin_payload.is_some() {
        cmd.stdin(Stdio::piped());
    } else {
        cmd.stdin(Stdio::null());
    }

    let mut child = cmd.spawn().map_err(|e| format!("No se pudo iniciar el motor: {e}"))?;
    if let Some(payload) = stdin_payload {
        if let Some(mut stdin) = child.stdin.take() {
            let _ = stdin.write_all(payload.as_bytes()).await;
            let _ = stdin.shutdown().await;
        }
    }

    let out = child
        .wait_with_output()
        .await
        .map_err(|e| format!("Error esperando al motor: {e}"))?;
    let stdout_text = String::from_utf8_lossy(&out.stdout).to_string();
    let stderr_text = String::from_utf8_lossy(&out.stderr).to_string();

    if !out.status.success() {
        return Err(parse_cli_error(&stdout_text, &stderr_text));
    }

    serde_json::from_str::<Value>(stdout_text.trim())
        .map_err(|e| format!("Respuesta JSON inválida del motor: {e}"))
}

#[tauri::command]
pub async fn list_apis(app: AppHandle) -> Result<Vec<ApiKeyEntry>, String> {
    let val = run_json_command(&app, vec!["--list-apis".into(), "--json".into()], None).await?;
    let keys = val
        .get("data")
        .and_then(|d| d.get("keys"))
        .and_then(Value::as_array)
        .cloned()
        .unwrap_or_default();

    Ok(keys
        .into_iter()
        .filter_map(|item| {
            Some(ApiKeyEntry {
                slot: item.get("slot")?.as_u64()?,
                masked: item.get("masked")?.as_str()?.to_string(),
            })
        })
        .collect())
}

#[tauri::command]
pub async fn add_api_key(app: AppHandle, key: String, verify: bool) -> Result<AddApiKeyResponse, String> {
    let mut args = vec!["--add-api-key".into(), "-".into(), "--json".into()];
    if !verify {
        args.push("--no-verify-key".into());
    }
    let val = run_json_command(&app, args, Some(key)).await?;
    let data = val.get("data").ok_or("Respuesta sin datos.")?;
    Ok(AddApiKeyResponse {
        slot: data.get("slot").and_then(Value::as_u64).unwrap_or(1),
        total_keys: data.get("total_keys").and_then(Value::as_u64).unwrap_or(1),
    })
}

#[tauri::command]
pub async fn test_apis(app: AppHandle) -> Result<Vec<ApiTestResult>, String> {
    let mut cmd = build_engine_command(&app, &["--test-apis".into(), "--json".into()])?;
    cmd.stdout(Stdio::piped()).stderr(Stdio::piped()).stdin(Stdio::null());
    let out = cmd.output().await.map_err(|e| format!("Error probando claves: {e}"))?;
    let stdout_text = String::from_utf8_lossy(&out.stdout).to_string();

    if let Ok(val) = serde_json::from_str::<Value>(stdout_text.trim()) {
        if let Some(results) = val.get("data").and_then(|d| d.get("results")).and_then(Value::as_array) {
            return Ok(results
                .iter()
                .filter_map(|item| {
                    Some(ApiTestResult {
                        slot: item.get("slot")?.as_u64()?,
                        masked: item.get("masked")?.as_str()?.to_string(),
                        ok: item.get("ok")?.as_bool()?,
                        error: item.get("error").and_then(Value::as_str).unwrap_or("").to_string(),
                    })
                })
                .collect());
        }
    }

    Err(parse_cli_error(
        &stdout_text,
        &String::from_utf8_lossy(&out.stderr),
    ))
}

#[tauri::command]
pub async fn delete_api(app: AppHandle, slot: u64) -> Result<(), String> {
    let _ = run_json_command(
        &app,
        vec!["--delete-api".into(), slot.to_string(), "--json".into()],
        None,
    )
    .await?;
    Ok(())
}

fn classify_file(path: &Path) -> Option<DroppedFile> {
    let name = path.file_name()?.to_string_lossy().to_string();
    if name.starts_with("~$") || name.starts_with("APUNTES_") || name.starts_with("TRANSCRIPCION_") {
        return None;
    }
    let ext = path.extension()?.to_string_lossy().to_lowercase();
    let kind = match ext.as_str() {
        "mp3" | "wav" | "m4a" | "ogg" | "flac" | "aac" | "wma" | "webm" => "audio",
        "pdf" | "docx" | "txt" | "md" => {
            if name.to_lowercase().starts_with("apuntes") {
                "base_notes"
            } else {
                "doc"
            }
        }
        _ => return None,
    };
    let size_bytes = std::fs::metadata(path).ok().map(|m| m.len());
    Some(DroppedFile {
        path: path.to_string_lossy().into_owned(),
        name,
        kind: kind.to_string(),
        size_bytes,
    })
}

#[tauri::command]
pub async fn scan_paths(paths: Vec<String>) -> Result<Vec<DroppedFile>, String> {
    let mut out = Vec::new();
    for raw in paths {
        let p = PathBuf::from(&raw);
        if p.is_dir() {
            let entries = std::fs::read_dir(&p).map_err(|e| format!("No se pudo leer {raw}: {e}"))?;
            for entry in entries.flatten() {
                let child = entry.path();
                if child.is_file() {
                    if let Some(classified) = classify_file(&child) {
                        out.push(classified);
                    }
                }
            }
        } else if p.is_file() {
            if let Some(classified) = classify_file(&p) {
                out.push(classified);
            }
        }
    }
    out.sort_by(|a, b| a.name.to_lowercase().cmp(&b.name.to_lowercase()));
    Ok(out)
}

#[tauri::command]
pub async fn run_pipeline(
    app: AppHandle,
    state: State<'_, ActiveProcess>,
    config: PipelineRunConfig,
) -> Result<(), String> {
    {
        let guard = state.0.lock().await;
        if guard.is_some() {
            return Err("Ya hay un proceso de Clase2PDF en ejecución.".to_string());
        }
    }

    let mut args: Vec<String> = Vec::new();
    if let Some(folder) = config.folder.as_ref().filter(|s| !s.trim().is_empty()) {
        args.push(folder.clone());
    }
    args.push("--mode".into());
    args.push(config.mode);
    args.push("--progress-jsonl".into());
    args.push("--json".into());

    if let Some(out_dir) = config.output_dir.as_ref().filter(|s| !s.trim().is_empty()) {
        args.push("--output-dir".into());
        args.push(out_dir.clone());
    }
    if !config.audios.is_empty() {
        args.push("--audios".into());
        args.extend(config.audios);
    }
    if !config.docs.is_empty() {
        args.push("--docs".into());
        args.extend(config.docs);
    }
    if !config.base_notes.is_empty() {
        args.push("--base-notes".into());
        args.extend(config.base_notes);
    }
    if config.keep_md {
        args.push("--keep-md".into());
    }
    if let Some(model) = config.model.as_ref().filter(|s| !s.trim().is_empty()) {
        args.push("--model".into());
        args.push(model.clone());
    }
    args.push("--max-workers".into());
    args.push(config.max_workers.to_string());
    args.push("--chunk-minutes".into());
    args.push(config.chunk_minutes.to_string());
    if config.no_decisions {
        args.push("--no-decisions".into());
    } else {
        args.push("--triage-threshold".into());
        args.push(format!("{:.2}", config.triage_threshold));
    }
    if config.no_cleanup {
        args.push("--no-cleanup".into());
    }
    if config.force_retranscribe {
        args.push("--force-retranscribe".into());
    }

    let mut cmd = build_engine_command(&app, &args)?;
    cmd.stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .stdin(Stdio::null());

    let mut child = cmd
        .spawn()
        .map_err(|e| format!("No se pudo lanzar el motor: {e}"))?;
    let stdout = child.stdout.take();
    let stderr = child.stderr.take();

    {
        let mut guard = state.0.lock().await;
        *guard = Some(child);
    }

    let active_arc = state.0.clone();
    let app_handle = app.clone();

    tokio::spawn(async move {
        let stderr_task = tokio::spawn({
            let app_ev = app_handle.clone();
            async move {
                let mut raw_lines = Vec::new();
                if let Some(err_stream) = stderr {
                    let mut reader = BufReader::new(err_stream).lines();
                    while let Ok(Some(line)) = reader.next_line().await {
                        let trimmed = line.trim();
                        if trimmed.is_empty() {
                            continue;
                        }
                        if let Ok(json_ev) = serde_json::from_str::<Value>(trimmed) {
                            let _ = app_ev.emit("pipeline:event", json_ev);
                        } else {
                            raw_lines.push(trimmed.to_string());
                        }
                    }
                }
                raw_lines.join("\n")
            }
        });

        let stdout_task = tokio::spawn(async move {
            let mut text = String::new();
            if let Some(out_stream) = stdout {
                let mut reader = BufReader::new(out_stream);
                let _ = tokio::io::AsyncReadExt::read_to_string(&mut reader, &mut text).await;
            }
            text
        });

        let status = loop {
            let exit_opt = {
                let mut guard = active_arc.lock().await;
                if let Some(ch) = guard.as_mut() {
                    match ch.try_wait() {
                        Ok(Some(st)) => {
                            *guard = None;
                            Some(Ok(st))
                        }
                        Ok(None) => None,
                        Err(e) => {
                            *guard = None;
                            Some(Err(e))
                        }
                    }
                } else {
                    break None;
                }
            };
            if let Some(res) = exit_opt {
                break Some(res);
            }
            tokio::time::sleep(std::time::Duration::from_millis(120)).await;
        };

        let stderr_tail = stderr_task.await.unwrap_or_default();
        let stdout_text = stdout_task.await.unwrap_or_default();

        match status {
            Some(Ok(exit)) if exit.success() => {
                if let Ok(val) = serde_json::from_str::<Value>(stdout_text.trim()) {
                    if let Some(data) = val.get("data") {
                        let _ = app_handle.emit("pipeline:done", data);
                        return;
                    }
                }
                let _ = app_handle.emit(
                    "pipeline:error",
                    PipelineErrorPayload {
                        code: "INVALID_OUTPUT".into(),
                        message: "El proceso terminó pero no devolvió el resumen JSON.".into(),
                        fix: "Comprueba la carpeta de salida.".into(),
                    },
                );
            }
            Some(Ok(_)) => {
                if let Ok(val) = serde_json::from_str::<Value>(stdout_text.trim()) {
                    if let Some(err) = val.get("error") {
                        let _ = app_handle.emit(
                            "pipeline:error",
                            PipelineErrorPayload {
                                code: err.get("code").and_then(Value::as_str).unwrap_or("ERROR").into(),
                                message: err
                                    .get("message")
                                    .and_then(Value::as_str)
                                    .unwrap_or("Error en el procesamiento.")
                                    .into(),
                                fix: err.get("fix").and_then(Value::as_str).unwrap_or("").into(),
                            },
                        );
                        return;
                    }
                }
                let _ = app_handle.emit(
                    "pipeline:error",
                    PipelineErrorPayload {
                        code: "PROCESS_FAILED".into(),
                        message: if stderr_tail.is_empty() {
                            "El proceso falló.".into()
                        } else {
                            stderr_tail
                        },
                        fix: "Vuelve a intentarlo; el progreso guardado se conserva.".into(),
                    },
                );
            }
            Some(Err(e)) => {
                let _ = app_handle.emit(
                    "pipeline:error",
                    PipelineErrorPayload {
                        code: "WAIT_ERROR".into(),
                        message: format!("Error supervisando el proceso: {e}"),
                        fix: "Vuelve a ejecutar.".into(),
                    },
                );
            }
            None => {
                let _ = app_handle.emit(
                    "pipeline:error",
                    PipelineErrorPayload {
                        code: "CANCELLED".into(),
                        message: "Proceso cancelado por el usuario.".into(),
                        fix: "El progreso intermedio se conserva en .clase_pipeline.".into(),
                    },
                );
            }
        }
    });

    Ok(())
}

#[tauri::command]
pub async fn cancel_pipeline(state: State<'_, ActiveProcess>) -> Result<(), String> {
    let mut guard = state.0.lock().await;
    if let Some(mut child) = guard.take() {
        let _ = child.kill().await;
    }
    Ok(())
}

#[tauri::command]
pub async fn read_error_log() -> Result<ErrorLogPayload, String> {
    let Some(dir) = runtime_appdata_dir() else {
        return Ok(ErrorLogPayload {
            exists: false,
            path: String::new(),
            content: String::new(),
            updated_at_ms: None,
        });
    };
    let log_path = dir.join("last_error.log");
    let path_str = log_path.to_string_lossy().into_owned();
    if !log_path.is_file() {
        return Ok(ErrorLogPayload {
            exists: false,
            path: path_str,
            content: String::new(),
            updated_at_ms: None,
        });
    }

    let bytes = std::fs::read(&log_path).map_err(|e| format!("No se pudo leer last_error.log: {e}"))?;
    const MAX_BYTES: usize = 200 * 1024;
    let slice = if bytes.len() > MAX_BYTES {
        &bytes[bytes.len() - MAX_BYTES..]
    } else {
        &bytes[..]
    };
    let content = String::from_utf8_lossy(slice).into_owned();
    let updated_at_ms = std::fs::metadata(&log_path)
        .ok()
        .and_then(|m| m.modified().ok())
        .and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok())
        .map(|d| d.as_millis() as u64);

    Ok(ErrorLogPayload {
        exists: true,
        path: path_str,
        content,
        updated_at_ms,
    })
}

#[tauri::command]
pub async fn clear_error_log() -> Result<(), String> {
    if let Some(dir) = runtime_appdata_dir() {
        let log_path = dir.join("last_error.log");
        if log_path.is_file() {
            std::fs::remove_file(log_path).map_err(|e| format!("No se pudo borrar last_error.log: {e}"))?;
        }
    }
    Ok(())
}
