mod audio;
mod commands;
mod hardware;
mod local_ai;
mod tray;
mod whisper_setup;

use commands::RecorderState;
use std::sync::{Arc, Mutex};
use tray::TrayStateHolder;
use whisper_setup::WhisperServerState;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(
            tauri_plugin_global_shortcut::Builder::new().build(),
        )
        .plugin(tauri_plugin_notification::init())
        .manage(RecorderState(Arc::new(Mutex::new(None))))
        .manage(TrayStateHolder(Mutex::new(tray::TrayState::default())))
        .manage(WhisperServerState::default())
        .setup(|app| {
            tray::create_tray(&app.handle())?;
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::list_audio_devices,
            commands::start_recording,
            commands::stop_recording,
            commands::is_recording,
            commands::toggle_pause_recording,
            commands::is_recording_paused,
            commands::get_completed_chunks,
            commands::toggle_mic_mute,
            commands::is_mic_muted,
            commands::get_audio_level,
            commands::get_audio_levels,
            commands::check_zoom_running,
            commands::detect_active_meetings,
            commands::discover_local_ai_servers,
            commands::local_http_request,
            commands::inspect_local_hardware,
            commands::get_local_whisper_status,
            commands::install_local_whisper_model,
            commands::start_local_whisper,
            commands::stop_local_whisper,
            commands::update_tray_state,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
