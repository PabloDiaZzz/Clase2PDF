use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::collections::HashMap;
use std::path::{Path, PathBuf};
use std::process::Stdio;
use std::sync::{Arc, OnceLock};
use std::time::Duration;
use tauri::{AppHandle, Emitter, Manager, State};
use tokio::io::{AsyncBufReadExt, BufReader};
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
    #[serde(default)]
    pub formats: Vec<String>,
    #[serde(default = "default_true")]
    pub trim_silence: bool,
    #[serde(default = "default_true")]
    pub quality_judge: bool,
    #[serde(default = "default_true")]
    pub disambiguate_terms: bool,
    #[serde(default = "default_true")]
    pub filter_filler: bool,
    #[serde(default = "default_true")]
    pub extract_notices: bool,
    #[serde(default)]
    pub extra_instructions: Option<String>,
}

fn default_true() -> bool {
    true
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AudioEstimate {
    pub total_duration_sec: f64,
    pub estimated_chunks: u32,
    pub estimated_minutes: u32,
    pub durations: HashMap<String, f64>,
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

const FFMPEG_BUNDLE_TAG: &str = "btbn-latest-v1";
const FFMPEG_ZIP_URL: &str =
    "https://github.com/BtbN/FFmpeg-Builds/releases/download/latest/ffmpeg-master-latest-win64-gpl.zip";

static FFMPEG_LOCK: OnceLock<Mutex<()>> = OnceLock::new();

fn local_ffmpeg_bin_dir(app: &AppHandle) -> Option<PathBuf> {
    app.path().app_local_data_dir().ok().map(|d| d.join("bin"))
}

fn has_valid_ffmpeg(dir: &Path) -> bool {
    if !dir.join("ffmpeg.exe").is_file() || !dir.join("ffprobe.exe").is_file() {
        return false;
    }
    let ver_path = dir.join("ffmpeg.version");
    std::fs::read_to_string(ver_path)
        .map(|v| v.trim() == FFMPEG_BUNDLE_TAG)
        .unwrap_or(false)
}

fn has_bundled_ffmpeg(app: &AppHandle) -> bool {
    if let Ok(res_dir) = app.path().resource_dir() {
        for dir in [res_dir.join("resources").join("bin"), res_dir.join("bin")] {
            if dir.join("ffmpeg.exe").is_file() && dir.join("ffprobe.exe").is_file() {
                return true;
            }
        }
    }
    false
}

pub async fn ensure_ffmpeg_ready(app: &AppHandle) -> Result<PathBuf, String> {
    let local_bin = local_ffmpeg_bin_dir(app)
        .ok_or_else(|| "No se pudo resolver el directorio local de datos para FFmpeg.".to_string())?;
    if has_valid_ffmpeg(&local_bin) {
        return Ok(local_bin);
    }

    let lock = FFMPEG_LOCK.get_or_init(|| Mutex::new(()));
    let _guard = lock.lock().await;
    if has_valid_ffmpeg(&local_bin) {
        return Ok(local_bin);
    }

    std::fs::create_dir_all(&local_bin)
        .map_err(|e| format!("Error creando carpeta bin local para FFmpeg: {e}"))?;

    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(300))
        .build()
        .map_err(|e| format!("Error inicializando cliente HTTP para FFmpeg: {e}"))?;

    let download_res: Result<(), String> = async {
        let resp = client
            .get(FFMPEG_ZIP_URL)
            .send()
            .await
            .map_err(|e| format!("Error descargando FFmpeg: {e}"))?;
        if !resp.status().is_success() {
            return Err(format!("Error HTTP {} descargando FFmpeg.", resp.status()));
        }
        let bytes = resp
            .bytes()
            .await
            .map_err(|e| format!("Error leyendo descarga de FFmpeg: {e}"))?;

        let tmp_root = std::env::temp_dir().join(format!("clase2pdf_ffmpeg_{}", std::process::id()));
        let zip_path = tmp_root.with_extension("zip");
        let _ = std::fs::remove_dir_all(&tmp_root);
        let _ = std::fs::remove_file(&zip_path);
        std::fs::write(&zip_path, &bytes)
            .map_err(|e| format!("Error guardando zip temporal de FFmpeg: {e}"))?;

        let ps_cmd = format!(
            "Expand-Archive -LiteralPath '{}' -DestinationPath '{}' -Force; \
             $ff = Get-ChildItem -Path '{}' -Recurse -Filter 'ffmpeg.exe' | Select-Object -First 1; \
             $fp = Get-ChildItem -Path '{}' -Recurse -Filter 'ffprobe.exe' | Select-Object -First 1; \
             if (-not $ff -or -not $fp) {{ throw 'ffmpeg.exe o ffprobe.exe no encontrados en el archivo' }}; \
             Copy-Item -LiteralPath $ff.FullName -Destination '{}' -Force; \
             Copy-Item -LiteralPath $fp.FullName -Destination '{}' -Force",
            zip_path.display(),
            tmp_root.display(),
            tmp_root.display(),
            tmp_root.display(),
            local_bin.join("ffmpeg.exe.tmp").display(),
            local_bin.join("ffprobe.exe.tmp").display(),
        );

        let mut cmd = Command::new("powershell.exe");
        cmd.args(["-NoProfile", "-NonInteractive", "-WindowStyle", "Hidden", "-Command", &ps_cmd]);
        cmd.stdout(Stdio::piped()).stderr(Stdio::piped()).stdin(Stdio::null());
        #[cfg(windows)]
        {
            cmd.creation_flags(CREATE_NO_WINDOW);
        }
        let out = cmd
            .output()
            .await
            .map_err(|e| format!("Error ejecutando PowerShell para extraer FFmpeg: {e}"))?;

        let _ = std::fs::remove_dir_all(&tmp_root);
        let _ = std::fs::remove_file(&zip_path);

        if !out.status.success() {
            let stderr = String::from_utf8_lossy(&out.stderr).trim().to_string();
            return Err(format!("Error extrayendo FFmpeg: {stderr}"));
        }

        std::fs::rename(local_bin.join("ffmpeg.exe.tmp"), local_bin.join("ffmpeg.exe"))
            .map_err(|e| format!("Error instalando ffmpeg.exe: {e}"))?;
        std::fs::rename(local_bin.join("ffprobe.exe.tmp"), local_bin.join("ffprobe.exe"))
            .map_err(|e| format!("Error instalando ffprobe.exe: {e}"))?;
        std::fs::write(local_bin.join("ffmpeg.version"), FFMPEG_BUNDLE_TAG)
            .map_err(|e| format!("Error guardando versión de FFmpeg: {e}"))?;
        Ok(())
    }
    .await;

    match download_res {
        Ok(()) => {
            append_session_log_raw(&format!("ffmpeg_ready tag={FFMPEG_BUNDLE_TAG}"));
            Ok(local_bin)
        }
        Err(err) => {
            if has_bundled_ffmpeg(app) {
                append_session_log_raw(&format!("ffmpeg_download_fallback reason={err}"));
                Ok(local_bin)
            } else {
                Err(err)
            }
        }
    }
}

pub fn spawn_ffmpeg_prefetch(app: AppHandle) {
    tauri::async_runtime::spawn(async move {
        if let Err(err) = ensure_ffmpeg_ready(&app).await {
            append_session_log_raw(&format!("ffmpeg_prefetch_err={err}"));
        }
    });
}

fn build_engine_command(app: &AppHandle, extra_args: &[String]) -> Result<Command, String> {
    let (program, mut base_args) = resolve_engine_program(app)?;
    base_args.extend(extra_args.iter().cloned());

    let mut cmd = Command::new(&program);
    cmd.args(&base_args);
    cmd.env("PYTHONIOENCODING", "utf-8");
    cmd.env("PYTHONUNBUFFERED", "1");

    let mut path_parts: Vec<PathBuf> = Vec::new();
    if let Some(local_bin) = local_ffmpeg_bin_dir(app) {
        if local_bin.join("ffmpeg.exe").is_file() {
            path_parts.push(local_bin);
        }
    }
    if let Ok(res_dir) = app.path().resource_dir() {
        let bin_dir = res_dir.join("resources").join("bin");
        let alt_bin_dir = res_dir.join("bin");
        if bin_dir.exists() {
            path_parts.push(bin_dir);
        }
        if alt_bin_dir.exists() {
            path_parts.push(alt_bin_dir);
        }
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

    #[cfg(windows)]
    {
        cmd.creation_flags(CREATE_NO_WINDOW);
    }

    Ok(cmd)
}

#[cfg(windows)]
mod win_dpapi {
    use std::ffi::c_void;
    use std::ptr::{null, null_mut};

    #[repr(C)]
    struct DataBlob {
        cb_data: u32,
        pb_data: *mut u8,
    }

    #[link(name = "crypt32")]
    extern "system" {
        fn CryptProtectData(
            data_in: *const DataBlob,
            data_descr: *const u16,
            optional_entropy: *const DataBlob,
            reserved: *mut c_void,
            prompt_struct: *mut c_void,
            flags: u32,
            data_out: *mut DataBlob,
        ) -> i32;

        fn CryptUnprotectData(
            data_in: *const DataBlob,
            data_descr: *mut *mut u16,
            optional_entropy: *const DataBlob,
            reserved: *mut c_void,
            prompt_struct: *mut c_void,
            flags: u32,
            data_out: *mut DataBlob,
        ) -> i32;
    }

    #[link(name = "kernel32")]
    extern "system" {
        fn LocalFree(hmem: *mut c_void) -> *mut c_void;
    }

    pub fn protect(data: &[u8]) -> Result<Vec<u8>, String> {
        let mut in_buf = data.to_vec();
        let in_blob = DataBlob {
            cb_data: u32::try_from(in_buf.len()).map_err(|_| "Clave demasiado larga.".to_string())?,
            pb_data: in_buf.as_mut_ptr(),
        };
        let mut out_blob = DataBlob {
            cb_data: 0,
            pb_data: null_mut(),
        };
        let ok = unsafe {
            CryptProtectData(
                &in_blob,
                null(),
                null(),
                null_mut(),
                null_mut(),
                0,
                &mut out_blob,
            )
        };
        if ok == 0 {
            return Err("No se pudo cifrar la clave con DPAPI.".to_string());
        }
        let result = unsafe {
            std::slice::from_raw_parts(out_blob.pb_data, out_blob.cb_data as usize).to_vec()
        };
        unsafe {
            LocalFree(out_blob.pb_data.cast::<c_void>());
        }
        Ok(result)
    }

    pub fn unprotect(data: &[u8]) -> Result<Vec<u8>, String> {
        let mut in_buf = data.to_vec();
        let in_blob = DataBlob {
            cb_data: u32::try_from(in_buf.len()).map_err(|_| "Archivo DPAPI corrupto.".to_string())?,
            pb_data: in_buf.as_mut_ptr(),
        };
        let mut out_blob = DataBlob {
            cb_data: 0,
            pb_data: null_mut(),
        };
        let ok = unsafe {
            CryptUnprotectData(
                &in_blob,
                null_mut(),
                null(),
                null_mut(),
                null_mut(),
                0,
                &mut out_blob,
            )
        };
        if ok == 0 {
            return Err("No se pudo descifrar la clave con DPAPI.".to_string());
        }
        let result = unsafe {
            std::slice::from_raw_parts(out_blob.pb_data, out_blob.cb_data as usize).to_vec()
        };
        unsafe {
            LocalFree(out_blob.pb_data.cast::<c_void>());
        }
        Ok(result)
    }
}

#[cfg(not(windows))]
mod win_dpapi {
    pub fn protect(data: &[u8]) -> Result<Vec<u8>, String> {
        Ok(data.to_vec())
    }
    pub fn unprotect(data: &[u8]) -> Result<Vec<u8>, String> {
        Ok(data.to_vec())
    }
}

fn sanitize_api_key(raw: &str) -> String {
    raw.trim()
        .trim_matches(|c| c == '"' || c == '\'')
        .split_whitespace()
        .collect::<Vec<_>>()
        .join("")
}

fn is_valid_api_key_format(key: &str) -> bool {
    key.len() >= 20 && key.bytes().all(|b| b.is_ascii_graphic())
}

fn mask_api_key(key: &str) -> String {
    if key.len() >= 10 {
        format!("{}...{}", &key[..4], &key[key.len() - 4..])
    } else {
        "****".to_string()
    }
}

fn api_key_path(dir: &Path, slot: u64) -> PathBuf {
    if slot <= 1 {
        dir.join("api_key.dpapi")
    } else {
        dir.join(format!("api_key_{slot}.dpapi"))
    }
}

fn read_saved_api_keys_native() -> Vec<(u64, PathBuf, String)> {
    let Some(dir) = runtime_appdata_dir() else {
        return Vec::new();
    };
    if !dir.is_dir() {
        return Vec::new();
    }

    let mut candidates: Vec<(u64, PathBuf)> = Vec::new();
    let primary = dir.join("api_key.dpapi");
    if primary.is_file() {
        candidates.push((1, primary));
    }
    if let Ok(entries) = std::fs::read_dir(&dir) {
        for entry in entries.flatten() {
            let p = entry.path();
            if !p.is_file() {
                continue;
            }
            let Some(name) = p.file_name().and_then(|n| n.to_str()) else {
                continue;
            };
            if let Some(rest) = name.strip_prefix("api_key_").and_then(|s| s.strip_suffix(".dpapi")) {
                if let Ok(slot) = rest.parse::<u64>() {
                    if slot >= 2 {
                        candidates.push((slot, p));
                    }
                }
            }
        }
    }
    candidates.sort_by_key(|(slot, _)| *slot);

    let mut valid = Vec::new();
    for (slot, path) in candidates {
        let Ok(raw_bytes) = std::fs::read(&path) else {
            continue;
        };
        let Ok(plain) = win_dpapi::unprotect(&raw_bytes) else {
            continue;
        };
        let Ok(text) = String::from_utf8(plain) else {
            continue;
        };
        let key = sanitize_api_key(&text);
        if is_valid_api_key_format(&key) {
            valid.push((slot, path, key));
        }
    }
    valid
}

async fn test_single_api_key_http(client: &reqwest::Client, key: &str) -> (bool, String) {
    let resp = client
        .get("https://generativelanguage.googleapis.com/v1beta/models?pageSize=1")
        .header("x-goog-api-key", key)
        .send()
        .await;

    match resp {
        Ok(r) if r.status().is_success() => (true, String::new()),
        Ok(r) => {
            let status = r.status();
            let body = r.text().await.unwrap_or_default();
            if let Ok(val) = serde_json::from_str::<Value>(&body) {
                if let Some(msg) = val
                    .get("error")
                    .and_then(|e| e.get("message"))
                    .and_then(Value::as_str)
                {
                    let short: String = msg.lines().next().unwrap_or(msg).chars().take(180).collect();
                    return (false, format!("{status}: {short}"));
                }
            }
            (false, format!("HTTP {status}"))
        }
        Err(e) => {
            let short: String = e.to_string().chars().take(180).collect();
            (false, short)
        }
    }
}

#[tauri::command]
pub async fn list_apis() -> Result<Vec<ApiKeyEntry>, String> {
    let saved = read_saved_api_keys_native();
    Ok(saved
        .into_iter()
        .map(|(slot, _, key)| ApiKeyEntry {
            slot,
            masked: mask_api_key(&key),
        })
        .collect())
}

#[tauri::command]
pub async fn add_api_key(key: String, verify: bool) -> Result<AddApiKeyResponse, String> {
    let cleaned = sanitize_api_key(&key);
    if !is_valid_api_key_format(&cleaned) {
        return Err("La clave de API no es válida (vacía, muy corta o con espacios).".to_string());
    }

    let existing = read_saved_api_keys_native();
    for (slot, _, ex_key) in &existing {
        if ex_key == &cleaned {
            return Ok(AddApiKeyResponse {
                slot: *slot,
                total_keys: existing.len() as u64,
            });
        }
    }

    if verify {
        let client = reqwest::Client::builder()
            .timeout(std::time::Duration::from_secs(8))
            .build()
            .map_err(|e| format!("No se pudo crear cliente HTTP: {e}"))?;
        let (ok, err_msg) = test_single_api_key_http(&client, &cleaned).await;
        if !ok {
            return Err(format!("La clave no pasó la verificación online: {err_msg}"));
        }
    }

    let dir = runtime_appdata_dir().ok_or("No se encontró LOCALAPPDATA.")?;
    std::fs::create_dir_all(&dir).map_err(|e| format!("No se pudo crear carpeta de claves: {e}"))?;

    let slot = if !existing.iter().any(|(s, _, _)| *s == 1) {
        1
    } else {
        existing.iter().map(|(s, _, _)| *s).max().unwrap_or(1) + 1
    };

    let encrypted = win_dpapi::protect(cleaned.as_bytes())?;
    let target = api_key_path(&dir, slot);
    std::fs::write(&target, encrypted).map_err(|e| format!("No se pudo guardar la clave: {e}"))?;

    Ok(AddApiKeyResponse {
        slot,
        total_keys: (existing.len() + 1) as u64,
    })
}

#[tauri::command]
pub async fn test_apis() -> Result<Vec<ApiTestResult>, String> {
    let saved = read_saved_api_keys_native();
    if saved.is_empty() {
        return Ok(Vec::new());
    }

    let client = reqwest::Client::builder()
        .timeout(std::time::Duration::from_secs(8))
        .build()
        .map_err(|e| format!("No se pudo crear cliente HTTP: {e}"))?;

    let mut tasks = Vec::with_capacity(saved.len());
    for (slot, _, key) in saved {
        let cli = client.clone();
        tasks.push(tokio::spawn(async move {
            let masked = mask_api_key(&key);
            let (ok, error) = test_single_api_key_http(&cli, &key).await;
            ApiTestResult {
                slot,
                masked,
                ok,
                error,
            }
        }));
    }

    let mut results = Vec::with_capacity(tasks.len());
    for handle in tasks {
        if let Ok(item) = handle.await {
            results.push(item);
        }
    }
    results.sort_by_key(|r| r.slot);
    Ok(results)
}

#[tauri::command]
pub async fn delete_api(slot: u64) -> Result<(), String> {
    let saved = read_saved_api_keys_native();
    let Some((_, path, _)) = saved.into_iter().find(|(s, _, _)| *s == slot) else {
        return Err(format!("No existe la API {slot}."));
    };
    if path.exists() {
        std::fs::remove_file(path).map_err(|e| format!("No se pudo eliminar la clave: {e}"))?;
    }
    Ok(())
}

fn classify_file(path: &Path) -> Option<DroppedFile> {
    let name = path.file_name()?.to_string_lossy().to_string();
    if name.starts_with("~$") || name.starts_with("APUNTES_") || name.starts_with("TRANSCRIPCION_") {
        return None;
    }
    let ext = path.extension()?.to_string_lossy().to_lowercase();
    let kind = match ext.as_str() {
        "mp3" | "mp4" | "m4a" | "aac" | "mka" | "wav" | "ogg" | "opus" | "flac" | "webm" | "wma" | "mkv" | "mov" => "audio",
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

fn natural_cmp(a: &str, b: &str) -> std::cmp::Ordering {
    let mut ia = a.chars().peekable();
    let mut ib = b.chars().peekable();
    loop {
        match (ia.peek(), ib.peek()) {
            (None, None) => return std::cmp::Ordering::Equal,
            (None, Some(_)) => return std::cmp::Ordering::Less,
            (Some(_), None) => return std::cmp::Ordering::Greater,
            (Some(ca), Some(cb)) if ca.is_ascii_digit() && cb.is_ascii_digit() => {
                let mut na = String::new();
                while let Some(&c) = ia.peek() {
                    if c.is_ascii_digit() {
                        na.push(c);
                        ia.next();
                    } else {
                        break;
                    }
                }
                let mut nb = String::new();
                while let Some(&c) = ib.peek() {
                    if c.is_ascii_digit() {
                        nb.push(c);
                        ib.next();
                    } else {
                        break;
                    }
                }
                let ta = na.trim_start_matches('0');
                let tb = nb.trim_start_matches('0');
                let ord = ta.len().cmp(&tb.len()).then_with(|| ta.cmp(tb)).then_with(|| na.len().cmp(&nb.len()));
                if ord != std::cmp::Ordering::Equal {
                    return ord;
                }
            }
            (Some(_), Some(_)) => {
                let ca = ia.next().unwrap().to_lowercase();
                let cb = ib.next().unwrap().to_lowercase();
                let ord = ca.cmp(cb);
                if ord != std::cmp::Ordering::Equal {
                    return ord;
                }
            }
        }
    }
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
    out.sort_by(|a, b| natural_cmp(&a.name, &b.name));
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

    let run_meta = format!(
        "ui_run_start mode={} audios={} docs={} base_notes={} formats={} chunk_min={} max_workers={} trim_silence={} no_decisions={} quality_judge={} disambiguate={} filter_filler={} extract_notices={} has_extra_instr={}",
        config.mode,
        config.audios.len(),
        config.docs.len(),
        config.base_notes.len(),
        if config.formats.is_empty() { "pdf".to_string() } else { config.formats.join("+") },
        config.chunk_minutes,
        config.max_workers,
        config.trim_silence,
        config.no_decisions,
        config.quality_judge,
        config.disambiguate_terms,
        config.filter_filler,
        config.extract_notices,
        config.extra_instructions.as_ref().map(|s| !s.trim().is_empty()).unwrap_or(false),
    );
    append_session_log_raw(&run_meta);

    let mut args: Vec<String> = Vec::new();
    let effective_folder = config
        .folder
        .as_ref()
        .map(|s| s.trim())
        .filter(|s| !s.is_empty())
        .map(|s| s.to_string())
        .or_else(|| {
            config.audios.first().and_then(|first| {
                Path::new(first)
                    .parent()
                    .filter(|p| !p.as_os_str().is_empty())
                    .map(|p| p.to_string_lossy().into_owned())
            })
        });
    if let Some(folder) = effective_folder {
        args.push(folder);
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
    } else {
        args.push("--no-docs".into());
    }
    if !config.base_notes.is_empty() {
        args.push("--base-notes".into());
        args.extend(config.base_notes);
    } else {
        args.push("--no-base-notes".into());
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
    if !config.formats.is_empty() {
        args.push("--formats".into());
        args.extend(config.formats);
    }
    if !config.trim_silence {
        args.push("--no-trim-silence".into());
    }
    if !config.quality_judge {
        args.push("--no-quality-judge".into());
    }
    if !config.disambiguate_terms {
        args.push("--no-disambiguate".into());
    }
    if !config.filter_filler {
        args.push("--no-filter-filler".into());
    }
    if !config.extract_notices {
        args.push("--no-extract-notices".into());
    }
    if let Some(extra) = config.extra_instructions.as_ref().map(|s| s.trim()).filter(|s| !s.is_empty()) {
        args.push("--extra-instructions".into());
        args.push(extra.to_string());
    }

    if let Some(local_bin) = local_ffmpeg_bin_dir(&app) {
        if !has_valid_ffmpeg(&local_bin) {
            let _ = app.emit(
                "pipeline:event",
                serde_json::json!({
                    "event": "progress",
                    "description": "Descargando FFmpeg (solo la primera vez o actualización)...",
                    "completed": 0,
                    "total": 1
                }),
            );
        }
    }
    ensure_ffmpeg_ready(&app).await?;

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
                let json_line = stdout_text
                    .lines()
                    .rev()
                    .map(str::trim)
                    .find(|l| l.starts_with('{'))
                    .unwrap_or_else(|| stdout_text.trim());
                if let Ok(val) = serde_json::from_str::<Value>(json_line) {
                    if let Some(data) = val.get("data") {
                        append_session_log_raw("ui_run_end status=ok");
                        let _ = app_handle.emit("pipeline:done", data);
                        return;
                    }
                }
                append_session_log_raw("ui_run_end status=error code=INVALID_OUTPUT");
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
                let json_line = stdout_text
                    .lines()
                    .rev()
                    .map(str::trim)
                    .find(|l| l.starts_with('{'))
                    .unwrap_or_else(|| stdout_text.trim());
                if let Ok(val) = serde_json::from_str::<Value>(json_line) {
                    if let Some(err) = val.get("error") {
                        let code = err.get("code").and_then(Value::as_str).unwrap_or("ERROR");
                        append_session_log_raw(&format!("ui_run_end status=error code={code}"));
                        let _ = app_handle.emit(
                            "pipeline:error",
                            PipelineErrorPayload {
                                code: code.into(),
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
                append_session_log_raw("ui_run_end status=error code=PROCESS_FAILED");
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
                append_session_log_raw(&format!("ui_run_end status=error code=WAIT_ERROR detail={e}"));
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
                append_session_log_raw("ui_run_end status=cancelled");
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

fn unix_ms_now() -> u64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

pub fn append_session_log_raw(line: &str) {
    let Some(dir) = runtime_appdata_dir() else {
        return;
    };
    if std::fs::create_dir_all(&dir).is_err() {
        return;
    }
    let path = dir.join("session.log");
    let clean = line.replace('\r', " ").replace('\n', " ");
    let entry = format!("[{}] {}\n", unix_ms_now(), clean.trim());
    if let Ok(mut fh) = std::fs::OpenOptions::new().create(true).append(true).open(path) {
        use std::io::Write;
        let _ = fh.write_all(entry.as_bytes());
    }
}

pub fn reset_session_logs_on_startup() {
    let Some(dir) = runtime_appdata_dir() else {
        return;
    };
    let _ = std::fs::create_dir_all(&dir);
    let err_path = dir.join("last_error.log");
    if err_path.is_file() {
        let prev_path = dir.join("prev_error.log");
        let _ = std::fs::remove_file(&prev_path);
        if std::fs::rename(&err_path, &prev_path).is_err() {
            let _ = std::fs::remove_file(&err_path);
        }
    }
    let session_path = dir.join("session.log");
    let header = format!(
        "[{}] session_start app_version={} os={}\n",
        unix_ms_now(),
        env!("CARGO_PKG_VERSION"),
        std::env::consts::OS
    );
    let _ = std::fs::write(session_path, header);
}

fn read_log_file_tail(file_name: &str) -> Result<ErrorLogPayload, String> {
    let Some(dir) = runtime_appdata_dir() else {
        return Ok(ErrorLogPayload {
            exists: false,
            path: String::new(),
            content: String::new(),
            updated_at_ms: None,
        });
    };
    let log_path = dir.join(file_name);
    let path_str = log_path.to_string_lossy().into_owned();
    if !log_path.is_file() {
        return Ok(ErrorLogPayload {
            exists: false,
            path: path_str,
            content: String::new(),
            updated_at_ms: None,
        });
    }

    let bytes = std::fs::read(&log_path).map_err(|e| format!("No se pudo leer {file_name}: {e}"))?;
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
pub async fn read_error_log() -> Result<ErrorLogPayload, String> {
    read_log_file_tail("last_error.log")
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

#[tauri::command]
pub async fn read_session_log() -> Result<ErrorLogPayload, String> {
    read_log_file_tail("session.log")
}

#[tauri::command]
pub async fn clear_session_log() -> Result<(), String> {
    if let Some(dir) = runtime_appdata_dir() {
        let _ = std::fs::create_dir_all(&dir);
        let session_path = dir.join("session.log");
        let header = format!(
            "[{}] session_cleared app_version={}\n",
            unix_ms_now(),
            env!("CARGO_PKG_VERSION")
        );
        std::fs::write(session_path, header).map_err(|e| format!("No se pudo limpiar session.log: {e}"))?;
    }
    Ok(())
}

#[tauri::command]
pub async fn append_session_log(line: String) -> Result<(), String> {
    append_session_log_raw(&line);
    Ok(())
}

fn resolve_ffprobe_path(app: &AppHandle) -> PathBuf {
    if let Some(local_bin) = local_ffmpeg_bin_dir(app) {
        let candidate = local_bin.join("ffprobe.exe");
        if candidate.is_file() {
            return candidate;
        }
    }
    if let Ok(res_dir) = app.path().resource_dir() {
        for candidate in [
            res_dir.join("resources").join("bin").join("ffprobe.exe"),
            res_dir.join("bin").join("ffprobe.exe"),
        ] {
            if candidate.is_file() {
                return candidate;
            }
        }
    }
    PathBuf::from("ffprobe")
}

#[tauri::command]
pub async fn probe_audio_estimate(
    app: AppHandle,
    paths: Vec<String>,
    chunk_minutes: u32,
    key_count: u32,
) -> Result<AudioEstimate, String> {
    if paths.is_empty() {
        return Ok(AudioEstimate {
            total_duration_sec: 0.0,
            estimated_chunks: 0,
            estimated_minutes: 0,
            durations: HashMap::new(),
        });
    }

    let ffprobe_bin = resolve_ffprobe_path(&app);
    let mut tasks = Vec::with_capacity(paths.len());
    for p in paths {
        let bin = ffprobe_bin.clone();
        tasks.push(tokio::spawn(async move {
            let mut cmd = Command::new(bin);
            cmd.args([
                "-v",
                "error",
                "-show_entries",
                "format=duration",
                "-of",
                "default=noprint_wrappers=1:nokey=1",
                &p,
            ]);
            cmd.stdout(Stdio::piped()).stderr(Stdio::null()).stdin(Stdio::null());
            #[cfg(windows)]
            {
                cmd.creation_flags(CREATE_NO_WINDOW);
            }
            let Ok(out) = cmd.output().await else {
                return (p, 0.0_f64);
            };
            let txt = String::from_utf8_lossy(&out.stdout);
            let dur = txt.trim().parse::<f64>().unwrap_or(0.0).max(0.0);
            (p, dur)
        }));
    }

    let mut total_sec = 0.0_f64;
    let mut file_count = 0_u32;
    let mut durations = HashMap::new();
    for handle in tasks {
        file_count += 1;
        if let Ok((path, dur)) = handle.await {
            total_sec += dur;
            durations.insert(path, (dur * 10.0).round() / 10.0);
        }
    }

    let chunk_sec = f64::from(chunk_minutes.max(5)) * 60.0;
    let chunks_from_dur = if total_sec > 0.0 {
        (total_sec / chunk_sec).ceil() as u32
    } else {
        file_count
    };
    let estimated_chunks = chunks_from_dur.max(file_count);
    let workers = key_count.clamp(1, 3) as f64;
    let waves = (f64::from(estimated_chunks) / workers).ceil();
    let est_secs = (total_sec / 60.0) * 1.2 + waves * 35.0 + 25.0;
    let estimated_minutes = (est_secs / 60.0).ceil().max(1.0) as u32;

    Ok(AudioEstimate {
        total_duration_sec: (total_sec * 10.0).round() / 10.0,
        estimated_chunks,
        estimated_minutes,
        durations,
    })
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct HistoryEntry {
    pub id: String,
    pub created_at_ms: u64,
    pub title: String,
    pub mode: String,
    pub output_dir: String,
    pub outputs: Vec<String>,
    pub markdowns: Vec<String>,
    pub audio_count: u32,
    pub audio_duration_sec: f64,
    pub elapsed_sec: f64,
}

fn history_file_path() -> Result<PathBuf, String> {
    let dir = runtime_appdata_dir().ok_or("No se encontró LOCALAPPDATA.")?;
    std::fs::create_dir_all(&dir).map_err(|e| format!("No se pudo crear carpeta de datos: {e}"))?;
    Ok(dir.join("history.json"))
}

fn read_history_list() -> Vec<HistoryEntry> {
    let Ok(path) = history_file_path() else {
        return Vec::new();
    };
    let Ok(raw) = std::fs::read_to_string(path) else {
        return Vec::new();
    };
    serde_json::from_str::<Vec<HistoryEntry>>(&raw).unwrap_or_default()
}

fn write_history_list(items: &[HistoryEntry]) -> Result<(), String> {
    let path = history_file_path()?;
    let json = serde_json::to_string_pretty(items).map_err(|e| format!("Error serializando historial: {e}"))?;
    std::fs::write(path, json).map_err(|e| format!("No se pudo guardar history.json: {e}"))
}

#[tauri::command]
pub async fn load_history() -> Result<Vec<HistoryEntry>, String> {
    Ok(read_history_list())
}

#[tauri::command]
pub async fn add_history_entry(entry: HistoryEntry) -> Result<Vec<HistoryEntry>, String> {
    let mut items = read_history_list();
    items.retain(|item| item.id != entry.id);
    items.insert(0, entry);
    if items.len() > 50 {
        items.truncate(50);
    }
    write_history_list(&items)?;
    Ok(items)
}

#[tauri::command]
pub async fn delete_history_entry(id: String) -> Result<Vec<HistoryEntry>, String> {
    let mut items = read_history_list();
    items.retain(|item| item.id != id);
    write_history_list(&items)?;
    Ok(items)
}

#[tauri::command]
pub async fn clear_history() -> Result<(), String> {
    let path = history_file_path()?;
    if path.is_file() {
        std::fs::remove_file(path).map_err(|e| format!("No se pudo borrar history.json: {e}"))?;
    }
    Ok(())
}

#[tauri::command]
pub async fn read_pdf_bytes(path: String) -> Result<Vec<u8>, String> {
    let p = PathBuf::from(&path);
    let ext_ok = p
        .extension()
        .and_then(|e| e.to_str())
        .map(|e| e.eq_ignore_ascii_case("pdf"))
        .unwrap_or(false);
    if !ext_ok {
        return Err("Solo se permite previsualizar archivos .pdf.".to_string());
    }
    let meta = std::fs::metadata(&p).map_err(|e| format!("No se pudo acceder al PDF: {e}"))?;
    if meta.len() > 30 * 1024 * 1024 {
        return Err("El PDF supera 30 MB; ábrelo con el visor del sistema.".to_string());
    }
    std::fs::read(&p).map_err(|e| format!("No se pudo leer el PDF: {e}"))
}

#[tauri::command]
pub async fn read_text_file(path: String) -> Result<String, String> {
    std::fs::read_to_string(&path).map_err(|e| format!("No se pudo leer {path}: {e}"))
}

#[tauri::command]
pub async fn write_text_file(path: String, content: String) -> Result<(), String> {
    std::fs::write(&path, content).map_err(|e| format!("No se pudo guardar {path}: {e}"))
}

#[tauri::command]
pub async fn render_markdown(
    app: AppHandle,
    md_path: String,
    output_dir: String,
    formats: Vec<String>,
) -> Result<Vec<String>, String> {
    append_session_log_raw(&format!(
        "ui_render_md formats={}",
        if formats.is_empty() { "pdf".to_string() } else { formats.join("+") }
    ));

    let mut args = vec![
        "--render-md".into(),
        md_path,
        "--output-dir".into(),
        output_dir,
        "--json".into(),
    ];
    if !formats.is_empty() {
        args.push("--formats".into());
        args.extend(formats);
    }

    let mut cmd = build_engine_command(&app, &args)?;
    cmd.stdout(Stdio::piped()).stderr(Stdio::piped()).stdin(Stdio::null());
    let out = cmd.output().await.map_err(|e| format!("Error lanzando render_markdown: {e}"))?;
    let stdout_text = String::from_utf8_lossy(&out.stdout).to_string();
    if !out.status.success() {
        let stderr_text = String::from_utf8_lossy(&out.stderr).to_string();
        return Err(if stderr_text.trim().is_empty() {
            "Error exportando el Markdown.".to_string()
        } else {
            stderr_text.trim().to_string()
        });
    }
    let json_line = stdout_text
        .lines()
        .rev()
        .map(str::trim)
        .find(|l| l.starts_with('{'))
        .unwrap_or_else(|| stdout_text.trim());
    let val = serde_json::from_str::<Value>(json_line)
        .map_err(|e| format!("Respuesta JSON inválida: {e}"))?;
    let outputs = val
        .get("data")
        .and_then(|d| d.get("outputs"))
        .and_then(Value::as_array)
        .cloned()
        .unwrap_or_default()
        .into_iter()
        .filter_map(|v| v.as_str().map(ToString::to_string))
        .collect();
    Ok(outputs)
}
