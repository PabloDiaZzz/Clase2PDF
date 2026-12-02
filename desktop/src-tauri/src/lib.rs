mod engine;

use engine::{
    add_api_key, cancel_pipeline, clear_error_log, delete_api, list_apis, probe_audio_estimate,
    read_error_log, run_pipeline, scan_paths, test_apis, ActiveProcess,
};

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .manage(ActiveProcess::default())
        .setup(|_| {
            std::thread::spawn(engine::cleanup_legacy_appdata);
            Ok(())
        })
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_process::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .invoke_handler(tauri::generate_handler![
            list_apis,
            add_api_key,
            test_apis,
            delete_api,
            scan_paths,
            run_pipeline,
            cancel_pipeline,
            read_error_log,
            clear_error_log,
            probe_audio_estimate,
        ])
        .run(tauri::generate_context!())
        .expect("error while running Clase2PDF desktop");
}
