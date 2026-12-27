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

fn sanitize_meeting_name(name: &str) -> String {
    let mut sanitized = String::new();
    for ch in name.chars() {
        if ch.is_control()
            || matches!(ch, '/' | '\\' | ':' | '*' | '?' | '"' | '<' | '>' | '|')
            || ch.is_whitespace()
        {
            if !sanitized.ends_with('-') {
                sanitized.push('-');
            }
        } else {
            sanitized.push(ch);
        }
    }

    while sanitized.contains("..") {
        sanitized = sanitized.replace("..", "-");
    }
    while sanitized.contains("--") {
        sanitized = sanitized.replace("--", "-");
    }

    let trimmed = sanitized.trim_matches(|c: char| c == '.' || c == '-' || c.is_whitespace());
    let truncated: String = trimmed.chars().take(80).collect();
    let final_name = truncated.trim_matches(|c: char| c == '.' || c == '-' || c.is_whitespace());

    if final_name.is_empty() || final_name == "." || final_name == ".." {
        "toplanti".to_string()
    } else {
        final_name.to_string()
    }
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
    {
        let guard = state.0.lock().unwrap_or_else(|e| e.into_inner());
        if guard.as_ref().map_or(false, |r| r.is_recording()) {
            return Err("Already recording".into());
        }
    }

    let chunk_dur = chunk_duration_secs.unwrap_or(600);
    let safe_name = sanitize_meeting_name(&meeting_name);
    eprintln!(
        "start_recording called: dir={}, name={} (sanitized={}), loopback={:?}, chunk_duration={}s, input_device={:?}",
        recordings_dir, meeting_name, safe_name, use_loopback, chunk_dur, input_device_name
    );

    let base = if recordings_dir.is_empty() {
        let home = std::env::var("HOME")
            .or_else(|_| std::env::var("USERPROFILE"))
            .map(PathBuf::from)
            .unwrap_or_else(|_| std::env::temp_dir());
        home.join(".meetbrief").join("recordings")
    } else {
        PathBuf::from(&recordings_dir)
    };

    let dir = base.join(&safe_name);
    eprintln!("Recording to: {:?}", dir);

    let loopback = use_loopback.unwrap_or(true);
    let device_name = input_device_name.filter(|s| !s.is_empty());
    let recorder = AudioRecorder::new(dir.clone(), chunk_dur, loopback, device_name);
    recorder.start()?;

    let mut guard = state.0.lock().unwrap_or_else(|e| e.into_inner());
    *guard = Some(recorder);

    Ok(dir.to_string_lossy().to_string())
}

#[tauri::command]
pub fn stop_recording(state: State<RecorderState>) -> Result<Vec<String>, String> {
    let recorder = {
        let mut guard = state.0.lock().unwrap_or_else(|e| e.into_inner());
        guard.take()
    };

    match recorder {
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
    let guard = state.0.lock().unwrap_or_else(|e| e.into_inner());
    guard.as_ref().map_or(false, |r| r.is_recording())
}

#[tauri::command]
pub fn get_completed_chunks(state: State<RecorderState>) -> Vec<String> {
    let guard = state.0.lock().unwrap_or_else(|e| e.into_inner());
    guard.as_ref().map_or_else(Vec::new, |r| r.get_completed_chunks())
}

#[tauri::command]
pub fn toggle_mic_mute(state: State<RecorderState>) -> Result<bool, String> {
    let guard = state.0.lock().unwrap_or_else(|e| e.into_inner());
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
    let guard = state.0.lock().unwrap_or_else(|e| e.into_inner());
    guard.as_ref().map_or(false, |r| r.is_mic_muted())
}

#[derive(serde::Serialize, Clone)]
pub struct DetectedMeeting {
    pub app_id: String,
    pub app_name: String,
    pub badge: String,
}

#[tauri::command]
pub fn toggle_pause_recording(state: State<RecorderState>) -> Result<bool, String> {
    let guard = state.0.lock().unwrap_or_else(|e| e.into_inner());
    match guard.as_ref() {
        Some(recorder) => {
            let new_state = !recorder.is_paused();
            recorder.set_paused(new_state);
            Ok(new_state)
        }
        None => Err("No active recording".into()),
    }
}

#[tauri::command]
pub fn is_recording_paused(state: State<RecorderState>) -> bool {
    let guard = state.0.lock().unwrap_or_else(|e| e.into_inner());
    guard.as_ref().map_or(false, |r| r.is_paused())
}

#[tauri::command]
pub fn get_audio_level(state: State<RecorderState>) -> u32 {
    let guard = state.0.lock().unwrap_or_else(|e| e.into_inner());
    guard.as_ref().map_or(0, |r| r.get_audio_level())
}

#[tauri::command]
pub fn get_audio_levels(state: State<RecorderState>) -> audio::AudioLevels {
    let guard = state.0.lock().unwrap_or_else(|e| e.into_inner());
    guard.as_ref().map_or(
        audio::AudioLevels {
            system: 0,
            mic: 0,
            peak: 0,
        },
        |r| r.get_audio_levels(),
    )
}

fn match_meeting_processes(haystack_lower: &str) -> Vec<DetectedMeeting> {
    let mut found: Vec<DetectedMeeting> = Vec::new();
    let padded = format!("\n{}\n", haystack_lower);

    let mut push_unique = |app_id: &str, app_name: &str, badge: &str| {
        if !found.iter().any(|m| m.app_id == app_id) {
            found.push(DetectedMeeting {
                app_id: app_id.to_string(),
                app_name: app_name.to_string(),
                badge: badge.to_string(),
            });
        }
    };

    if padded.contains("zoom.exe") || padded.contains("zoom.us") || padded.contains("\nzoom\n") {
        push_unique("zoom", "Zoom", "Z");
    }
    if padded.contains("ms-teams.exe")
        || padded.contains("teams.exe")
        || padded.contains("msteams")
        || padded.contains("microsoft teams")
        || padded.contains("teams-for-linux")
    {
        push_unique("teams", "Microsoft Teams", "T");
    }
    if padded.contains("discord.exe")
        || padded.contains("discord helper")
        || padded.contains("\ndiscord\n")
    {
        push_unique("discord", "Discord", "D");
    }
    if padded.contains("slack.exe")
        || padded.contains("slack helper")
        || padded.contains("\nslack\n")
    {
        push_unique("slack", "Slack", "S");
    }
    if padded.contains("ciscocollabhost.exe")
        || padded.contains("webexmta.exe")
        || padded.contains("ptoneclk.exe")
        || padded.contains("cisco webex")
        || padded.contains("\nwebex\n")
    {
        push_unique("webex", "Webex", "W");
    }
    if padded.contains("google meet") || padded.contains("meet - ") {
        push_unique("meet", "Google Meet", "M");
    }

    found
}

#[tauri::command]
pub fn detect_active_meetings() -> Vec<DetectedMeeting> {
    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x08000000;
        match std::process::Command::new("tasklist")
            .args(["/V", "/FO", "CSV", "/NH"])
            .creation_flags(CREATE_NO_WINDOW)
            .output()
        {
            Ok(output) if output.status.success() => {
                let text = String::from_utf8_lossy(&output.stdout).to_ascii_lowercase();
                match_meeting_processes(&text)
            }
            _ => Vec::new(),
        }
    }

    #[cfg(not(target_os = "windows"))]
    {
        match std::process::Command::new("ps")
            .args(["-A", "-o", "comm="])
            .output()
        {
            Ok(output) if output.status.success() => {
                let text = String::from_utf8_lossy(&output.stdout).to_ascii_lowercase();
                match_meeting_processes(&text)
            }
            _ => Vec::new(),
        }
    }
}

#[tauri::command]
pub fn check_zoom_running() -> bool {
    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x08000000;
        match std::process::Command::new("tasklist")
            .args(["/FI", "IMAGENAME eq Zoom.exe", "/NH"])
            .creation_flags(CREATE_NO_WINDOW)
            .output()
        {
            Ok(output) => {
                output.status.success()
                    && String::from_utf8_lossy(&output.stdout)
                        .to_ascii_lowercase()
                        .contains("zoom.exe")
            }
            Err(_) => false,
        }
    }

    #[cfg(target_os = "macos")]
    {
        match std::process::Command::new("pgrep")
            .arg("-x")
            .arg("zoom.us")
            .output()
        {
            Ok(output) => output.status.success(),
            Err(_) => false,
        }
    }

    #[cfg(not(any(target_os = "windows", target_os = "macos")))]
    {
        match std::process::Command::new("pgrep")
            .arg("-x")
            .arg("zoom")
            .output()
        {
            Ok(output) => output.status.success(),
            Err(_) => false,
        }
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
    paused: Option<bool>,
) {
    {
        let mut state = tray_state.0.lock().unwrap_or_else(|e| e.into_inner());
        state.recording = recording;
        state.mic_muted = mic_muted;
        state.timer_text = timer_text;
        state.processing = processing;
        state.paused = paused.unwrap_or(false);
    }
    tray::update_tray(&app);
}
