mod audio;
mod commands;
mod tray;

use commands::RecorderState;
use std::sync::Mutex;
use tray::TrayStateHolder;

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
        .plugin(tauri_plugin_autostart::init(
            tauri_plugin_autostart::MacosLauncher::AppleScript,
            None,
        ))
        .manage(RecorderState(Mutex::new(None)))
        .manage(TrayStateHolder(Mutex::new(tray::TrayState::default())))
        .setup(|app| {
            tray::create_tray(&app.handle())?;
            Ok(())
        })
        .on_window_event(|window, event| {
            if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                api.prevent_close();
                let _ = window.hide();
            }
        })
        .invoke_handler(tauri::generate_handler![
            commands::list_audio_devices,
            commands::start_recording,
            commands::stop_recording,
            commands::is_recording,
            commands::get_completed_chunks,
            commands::toggle_mic_mute,
            commands::is_mic_muted,
            commands::get_audio_level,
            commands::check_zoom_running,
            commands::update_tray_state,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
