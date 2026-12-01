mod engine;

use engine::{
    add_api_key, cancel_pipeline, delete_api, list_apis, run_pipeline, scan_paths, test_apis,
    ActiveProcess,
};

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .manage(ActiveProcess::default())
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
        ])
        .run(tauri::generate_context!())
        .expect("error while running Clase2PDF desktop");
}
