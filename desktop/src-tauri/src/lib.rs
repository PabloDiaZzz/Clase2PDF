mod engine;

use engine::{
    add_api_key, add_history_entry, append_session_log, cancel_pipeline, clear_error_log,
    clear_history, clear_session_log, delete_api, delete_history_entry, list_apis, load_history,
    probe_audio_estimate, read_error_log, read_pdf_bytes, read_session_log, read_text_file,
    render_markdown, run_pipeline, scan_paths, test_apis, write_text_file, ActiveProcess,
};

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .manage(ActiveProcess::default())
        .setup(|app| {
            engine::reset_session_logs_on_startup();
            std::thread::spawn(engine::cleanup_legacy_appdata);
            engine::spawn_ffmpeg_prefetch(app.handle().clone());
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
            read_session_log,
            clear_session_log,
            append_session_log,
            probe_audio_estimate,
            load_history,
            add_history_entry,
            delete_history_entry,
            clear_history,
            read_text_file,
            write_text_file,
            read_pdf_bytes,
            render_markdown,
        ])
        .run(tauri::generate_context!())
        .expect("error while running Clase2PDF desktop");
}
