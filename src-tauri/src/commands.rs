use crate::audio::{self, AudioRecorder};
use crate::tray::{self, TrayStateHolder};
use std::path::PathBuf;
use std::sync::Mutex;
use tauri::{AppHandle, State};

pub struct RecorderState(pub Mutex<Option<AudioRecorder>>);

#[tauri::command]
pub fn list_audio_devices() -> Vec<audio::AudioDevice> {
    audio::list_audio_devices()
}

#[tauri::command]
pub fn start_recording(
    state: State<RecorderState>,
    recordings_dir: String,
    meeting_name: String,
    use_loopback: Option<bool>,
    chunk_duration_secs: Option<u64>,
    input_device_name: Option<String>,
) -> Result<String, String> {
    let chunk_dur = chunk_duration_secs.unwrap_or(600);
    eprintln!(
        "start_recording called: dir={}, name={}, loopback={:?}, chunk_duration={}s, input_device={:?}",
        recordings_dir, meeting_name, use_loopback, chunk_dur, input_device_name
    );

    let base = if recordings_dir.is_empty() {
        let home = std::env::var("HOME").unwrap_or_else(|_| "/tmp".to_string());
        PathBuf::from(home)
            .join(".zoomnotetaker")
            .join("recordings")
    } else {
        PathBuf::from(&recordings_dir)
    };

    let dir = base.join(&meeting_name);
    eprintln!("Recording to: {:?}", dir);

    let loopback = use_loopback.unwrap_or(true);
    let device_name = input_device_name.filter(|s| !s.is_empty());
    let recorder = AudioRecorder::new(dir.clone(), chunk_dur, loopback, device_name);
    recorder.start()?;

    let mut guard = state.0.lock().map_err(|e| e.to_string())?;
    *guard = Some(recorder);

    Ok(dir.to_string_lossy().to_string())
}

#[tauri::command]
pub fn stop_recording(state: State<RecorderState>) -> Result<Vec<String>, String> {
    let guard = state.0.lock().map_err(|e| e.to_string())?;
    match guard.as_ref() {
        Some(recorder) => {
            let chunks = recorder.stop()?;
            Ok(chunks
                .iter()
                .map(|p| p.to_string_lossy().to_string())
                .collect())
        }
        None => Err("No active recording".into()),
    }
}

#[tauri::command]
pub fn is_recording(state: State<RecorderState>) -> bool {
    let guard = state.0.lock().unwrap();
    guard.as_ref().map_or(false, |r| r.is_recording())
}

#[tauri::command]
pub fn get_completed_chunks(state: State<RecorderState>) -> Vec<String> {
    let guard = state.0.lock().unwrap();
    guard.as_ref().map_or_else(Vec::new, |r| r.get_completed_chunks())
}

#[tauri::command]
pub fn toggle_mic_mute(state: State<RecorderState>) -> Result<bool, String> {
    let guard = state.0.lock().map_err(|e| e.to_string())?;
    match guard.as_ref() {
        Some(recorder) => {
            let new_state = !recorder.is_mic_muted();
            recorder.set_mic_muted(new_state);
            Ok(new_state)
        }
        None => Err("No active recording".into()),
    }
}

#[tauri::command]
pub fn is_mic_muted(state: State<RecorderState>) -> bool {
    let guard = state.0.lock().unwrap();
    guard.as_ref().map_or(false, |r| r.is_mic_muted())
}

#[tauri::command]
pub fn get_audio_level(state: State<RecorderState>) -> u32 {
    let guard = state.0.lock().unwrap();
    guard.as_ref().map_or(0, |r| r.get_audio_level())
}

#[tauri::command]
pub fn check_zoom_running() -> bool {
    match std::process::Command::new("pgrep")
        .arg("-x")
        .arg("zoom.us")
        .output()
    {
        Ok(output) => output.status.success(),
        Err(_) => false,
    }
}

#[tauri::command]
pub fn update_tray_state(
    app: AppHandle,
    tray_state: State<TrayStateHolder>,
    recording: bool,
    mic_muted: bool,
    timer_text: String,
    processing: bool,
) {
    {
        let mut state = tray_state.0.lock().unwrap();
        state.recording = recording;
        state.mic_muted = mic_muted;
        state.timer_text = timer_text;
        state.processing = processing;
    }
    tray::update_tray(&app);
}
