use crate::audio::{self, AudioRecorder};
use crate::hardware::HardwareProfile;
use crate::local_ai::{self, DiscoveredLocalServer, LocalHttpRequest, LocalHttpResponse};
use crate::tray::{self, TrayStateHolder};
use crate::whisper_setup::{self, LocalWhisperStatus, WhisperServerState};
use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use tauri::{AppHandle, State};

pub struct RecorderState(pub Arc<Mutex<Option<AudioRecorder>>>);

static DETECT_IN_PROGRESS: AtomicBool = AtomicBool::new(false);

struct DetectGuard;

impl Drop for DetectGuard {
    fn drop(&mut self) {
        DETECT_IN_PROGRESS.store(false, Ordering::Release);
    }
}

#[tauri::command]
pub async fn list_audio_devices() -> Vec<audio::AudioDevice> {
    tauri::async_runtime::spawn_blocking(audio::list_audio_devices)
        .await
        .unwrap_or_default()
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
pub async fn start_recording(
    state: State<'_, RecorderState>,
    recordings_dir: String,
    meeting_name: String,
    use_loopback: Option<bool>,
    chunk_duration_secs: Option<u64>,
    input_device_name: Option<String>,
) -> Result<String, String> {
    let recorder_state = Arc::clone(&state.0);
    tauri::async_runtime::spawn_blocking(move || {
        {
            let guard = recorder_state.lock().unwrap_or_else(|e| e.into_inner());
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

        let mut guard = recorder_state.lock().unwrap_or_else(|e| e.into_inner());
        *guard = Some(recorder);

        Ok(dir.to_string_lossy().to_string())
    })
    .await
    .map_err(|e| format!("Recording task failed: {}", e))?
}

#[tauri::command]
pub async fn stop_recording(state: State<'_, RecorderState>) -> Result<Vec<String>, String> {
    let recorder_state = Arc::clone(&state.0);
    tauri::async_runtime::spawn_blocking(move || {
        let recorder = {
            let mut guard = recorder_state.lock().unwrap_or_else(|e| e.into_inner());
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
    })
    .await
    .map_err(|e| format!("Stop recording task failed: {}", e))?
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
    pub source: String,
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

fn has_desktop_zoom_us(padded: &str) -> bool {
    let needle = "zoom.us";
    let mut start = 0;
    while let Some(rel) = padded[start..].find(needle) {
        let idx = start + rel;
        let after = &padded[idx + needle.len()..];
        if !after.starts_with("/wc") && !after.starts_with("/j") {
            return true;
        }
        start = idx + needle.len();
    }
    false
}

fn has_desktop_microsoft_teams(padded: &str) -> bool {
    let needle = "microsoft teams";
    let mut start = 0;
    while let Some(rel) = padded[start..].find(needle) {
        let idx = start + rel;
        let before = &padded[..idx];
        let is_browser_title = before.ends_with("| ") || before.ends_with('|');
        if !is_browser_title {
            return true;
        }
        start = idx + needle.len();
    }
    false
}

fn match_meeting_processes(haystack_lower: &str) -> Vec<DetectedMeeting> {
    let mut found: Vec<DetectedMeeting> = Vec::new();
    let normalized = haystack_lower.replace("\r\n", "\n").replace('\r', "\n");
    let padded = format!("\n{}\n", normalized);

    let mut push_unique = |app_id: &str, app_name: &str, badge: &str, source: &str| {
        if !found.iter().any(|m| m.app_id == app_id) {
            found.push(DetectedMeeting {
                app_id: app_id.to_string(),
                app_name: app_name.to_string(),
                badge: badge.to_string(),
                source: source.to_string(),
            });
        }
    };

    // Desktop meeting apps
    let has_desktop_zoom = padded.contains("zoom.exe")
        || has_desktop_zoom_us(&padded)
        || padded.contains("\nzoom\n");
    if has_desktop_zoom {
        push_unique("zoom", "Zoom", "Z", "desktop");
    }

    let has_desktop_teams = padded.contains("ms-teams.exe")
        || padded.contains("teams.exe")
        || padded.contains("msteams")
        || has_desktop_microsoft_teams(&padded)
        || padded.contains("teams-for-linux");
    if has_desktop_teams {
        push_unique("teams", "Microsoft Teams", "T", "desktop");
    }

    if padded.contains("discord.exe")
        || padded.contains("discord helper")
        || padded.contains("\ndiscord\n")
    {
        push_unique("discord", "Discord", "D", "desktop");
    }

    if padded.contains("slack.exe")
        || padded.contains("slack helper")
        || padded.contains("\nslack\n")
    {
        push_unique("slack", "Slack", "S", "desktop");
    }

    let has_desktop_webex = padded.contains("ciscocollabhost.exe")
        || padded.contains("webexmta.exe")
        || padded.contains("ptoneclk.exe")
        || padded.contains("cisco webex")
        || padded.contains("\nwebex\n");
    if has_desktop_webex {
        push_unique("webex", "Webex", "W", "desktop");
    }

    if padded.contains("loom.exe") || padded.contains("\nloom\n") {
        push_unique("loom", "Loom", "L", "desktop");
    }

    // Browser-based meeting apps
    if padded.contains("google meet")
        || padded.contains("meet.google.com")
        || padded.contains("meet - ")
    {
        push_unique("meet", "Google Meet", "M", "browser");
    }

    if !has_desktop_zoom
        && (padded.contains("zoom.us/wc")
            || padded.contains("zoom.us/j")
            || padded.contains("zoom meeting"))
    {
        push_unique("zoom-web", "Zoom Web", "Z", "browser");
    }

    if !has_desktop_teams
        && (padded.contains("teams.microsoft.com")
            || padded.contains("teams.live.com")
            || padded.contains("| microsoft teams"))
    {
        push_unique("teams-web", "Teams Web", "T", "browser");
    }

    if padded.contains("meet.jit.si") || padded.contains("jitsi meet") {
        push_unique("jitsi", "Jitsi Meet", "J", "browser");
    }

    if padded.contains("whereby.com") || padded.contains("| whereby") {
        push_unique("whereby", "Whereby", "Wh", "browser");
    }

    if !has_desktop_webex && (padded.contains("webex.com") || padded.contains("webex meeting")) {
        push_unique("webex-web", "Webex Web", "W", "browser");
    }

    if padded.contains("app.chime.aws") || padded.contains("amazon chime") {
        push_unique("chime", "Amazon Chime", "Ch", "browser");
    }

    if padded.contains("bigbluebutton") {
        push_unique("bbb", "BigBlueButton", "B", "browser");
    }

    if padded.contains("app.gather.town") || padded.contains("gather town") {
        push_unique("gather", "Gather", "G", "browser");
    }

    found
}

#[cfg(target_os = "windows")]
fn utf16_cstr_to_lowercase(buf: &[u16]) -> String {
    let len = buf.iter().position(|&c| c == 0).unwrap_or(buf.len());
    String::from_utf16_lossy(&buf[..len]).to_ascii_lowercase()
}

#[cfg(target_os = "windows")]
fn collect_windows_processes_and_titles() -> String {
    use windows_sys::Win32::Foundation::{CloseHandle, HWND, INVALID_HANDLE_VALUE, LPARAM};
    use windows_sys::Win32::System::Diagnostics::ToolHelp::{
        CreateToolhelp32Snapshot, Process32FirstW, Process32NextW, PROCESSENTRY32W,
        TH32CS_SNAPPROCESS,
    };
    use windows_sys::Win32::System::Threading::GetCurrentProcessId;
    use windows_sys::Win32::UI::WindowsAndMessaging::{
        EnumWindows, GetWindowTextW, GetWindowThreadProcessId, IsWindowVisible,
    };

    let mut output = String::with_capacity(4096);

    unsafe {
        let snapshot = CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0);
        if snapshot != INVALID_HANDLE_VALUE {
            let mut entry: PROCESSENTRY32W = std::mem::zeroed();
            entry.dwSize = std::mem::size_of::<PROCESSENTRY32W>() as u32;
            if Process32FirstW(snapshot, &mut entry) != 0 {
                loop {
                    let exe = utf16_cstr_to_lowercase(&entry.szExeFile);
                    if !exe.is_empty() {
                        output.push_str(&exe);
                        output.push('\n');
                    }
                    if Process32NextW(snapshot, &mut entry) == 0 {
                        break;
                    }
                }
            }
            CloseHandle(snapshot);
        }

        struct EnumState {
            current_pid: u32,
            output: String,
        }

        unsafe extern "system" fn enum_windows_proc(hwnd: HWND, lparam: LPARAM) -> i32 {
            if IsWindowVisible(hwnd) == 0 {
                return 1;
            }
            let state = &mut *(lparam as *mut EnumState);
            let mut pid: u32 = 0;
            GetWindowThreadProcessId(hwnd, &mut pid);
            if pid == state.current_pid {
                return 1;
            }
            let mut buf = [0u16; 512];
            let len = GetWindowTextW(hwnd, buf.as_mut_ptr(), buf.len() as i32);
            if len > 0 {
                let title = String::from_utf16_lossy(&buf[..len as usize]).to_ascii_lowercase();
                if !title.is_empty() {
                    state.output.push_str(&title);
                    state.output.push('\n');
                }
            }
            1
        }

        let mut enum_state = EnumState {
            current_pid: GetCurrentProcessId(),
            output,
        };
        EnumWindows(Some(enum_windows_proc), &mut enum_state as *mut EnumState as LPARAM);
        enum_state.output
    }
}

#[cfg(target_os = "windows")]
fn is_windows_process_running(target_exe_lower: &str) -> bool {
    use windows_sys::Win32::Foundation::{CloseHandle, INVALID_HANDLE_VALUE};
    use windows_sys::Win32::System::Diagnostics::ToolHelp::{
        CreateToolhelp32Snapshot, Process32FirstW, Process32NextW, PROCESSENTRY32W,
        TH32CS_SNAPPROCESS,
    };

    unsafe {
        let snapshot = CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0);
        if snapshot == INVALID_HANDLE_VALUE {
            return false;
        }
        let mut found = false;
        let mut entry: PROCESSENTRY32W = std::mem::zeroed();
        entry.dwSize = std::mem::size_of::<PROCESSENTRY32W>() as u32;
        if Process32FirstW(snapshot, &mut entry) != 0 {
            loop {
                if utf16_cstr_to_lowercase(&entry.szExeFile) == target_exe_lower {
                    found = true;
                    break;
                }
                if Process32NextW(snapshot, &mut entry) == 0 {
                    break;
                }
            }
        }
        CloseHandle(snapshot);
        found
    }
}

#[tauri::command]
pub async fn detect_active_meetings() -> Vec<DetectedMeeting> {
    if DETECT_IN_PROGRESS.swap(true, Ordering::AcqRel) {
        return Vec::new();
    }

    tauri::async_runtime::spawn_blocking(|| {
        let _guard = DetectGuard;

        #[cfg(target_os = "windows")]
        {
            let text = collect_windows_processes_and_titles();
            if text.is_empty() {
                Vec::new()
            } else {
                match_meeting_processes(&text)
            }
        }

        #[cfg(not(target_os = "windows"))]
        {
            let mut text = String::new();

            if let Ok(output) = std::process::Command::new("ps")
                .args(["-A", "-o", "comm="])
                .output()
            {
                if output.status.success() {
                    text.push_str(&String::from_utf8_lossy(&output.stdout).to_ascii_lowercase());
                }
            }

            #[cfg(target_os = "macos")]
            {
                let script = r#"
tell application "System Events"
    set out to ""
    repeat with proc in {"Google Chrome", "Brave Browser", "Microsoft Edge", "Chromium", "Vivaldi", "Opera", "Arc", "Safari", "Firefox"}
        try
            if exists process proc then
                tell process proc
                    if (count of windows) > 0 then
                        set out to out & linefeed & (name of front window)
                    end if
                end tell
            end if
        end try
    end repeat
    return out
end tell
"#;
                if let Ok(output) = std::process::Command::new("osascript")
                    .args(["-e", script])
                    .output()
                {
                    if output.status.success() {
                        let titles = String::from_utf8_lossy(&output.stdout).to_ascii_lowercase();
                        if !titles.is_empty() {
                            text.push('\n');
                            text.push_str(&titles);
                        }
                    }
                }
            }

            #[cfg(target_os = "linux")]
            {
                if let Ok(output) = std::process::Command::new("wmctrl").arg("-l").output() {
                    if output.status.success() {
                        let titles = String::from_utf8_lossy(&output.stdout).to_ascii_lowercase();
                        if !titles.is_empty() {
                            text.push('\n');
                            text.push_str(&titles);
                        }
                    }
                }
            }

            if text.is_empty() {
                Vec::new()
            } else {
                match_meeting_processes(&text)
            }
        }
    })
    .await
    .unwrap_or_default()
}

#[tauri::command]
pub async fn check_zoom_running() -> bool {
    tauri::async_runtime::spawn_blocking(|| {
        #[cfg(target_os = "windows")]
        {
            is_windows_process_running("zoom.exe")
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
    })
    .await
    .unwrap_or(false)
}

#[tauri::command]
pub async fn discover_local_ai_servers(
    timeout_ms: Option<u64>,
    custom_ollama_host: Option<String>,
) -> Vec<DiscoveredLocalServer> {
    local_ai::discover_local_ai_servers(timeout_ms, custom_ollama_host).await
}

#[tauri::command]
pub async fn local_http_request(request: LocalHttpRequest) -> Result<LocalHttpResponse, String> {
    local_ai::execute_local_http_request(request).await
}

#[tauri::command]
pub async fn inspect_local_hardware() -> Result<HardwareProfile, String> {
    whisper_setup::inspect_local_hardware().await
}

#[tauri::command]
pub async fn get_local_whisper_status(
    state: State<'_, WhisperServerState>,
) -> Result<LocalWhisperStatus, String> {
    whisper_setup::get_local_whisper_status(&state).await
}

#[tauri::command]
pub async fn install_local_whisper_model(
    app: AppHandle,
    state: State<'_, WhisperServerState>,
    model_id: String,
) -> Result<LocalWhisperStatus, String> {
    whisper_setup::install_local_whisper_model(app, &state, model_id).await
}

#[tauri::command]
pub async fn start_local_whisper(
    app: AppHandle,
    state: State<'_, WhisperServerState>,
    model_id: String,
) -> Result<LocalWhisperStatus, String> {
    whisper_setup::start_local_whisper(app, &state, model_id).await
}

#[tauri::command]
pub async fn stop_local_whisper(
    state: State<'_, WhisperServerState>,
) -> Result<LocalWhisperStatus, String> {
    whisper_setup::stop_local_whisper(&state).await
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

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn sanitize_meeting_name_handles_traversal_and_forbidden_chars() {
        assert_eq!(sanitize_meeting_name("../secret"), "secret");
        assert_eq!(sanitize_meeting_name("..\\..\\etc\\passwd"), "etc-passwd");
        assert_eq!(sanitize_meeting_name("Q1 / Q2: Plan?"), "Q1-Q2-Plan");
        assert_eq!(sanitize_meeting_name("a*b\"c<d>e|f"), "a-b-c-d-e-f");
    }

    #[test]
    fn sanitize_meeting_name_fallbacks_and_truncates() {
        assert_eq!(sanitize_meeting_name(""), "toplanti");
        assert_eq!(sanitize_meeting_name("...---///"), "toplanti");
        assert_eq!(sanitize_meeting_name("   "), "toplanti");

        let long_name = "a".repeat(120);
        let sanitized = sanitize_meeting_name(&long_name);
        assert_eq!(sanitized.chars().count(), 80);
    }

    #[test]
    fn match_meeting_processes_detects_all_supported_apps_and_deduplicates() {
        let haystack = [
            "zoom.exe",
            "zoom.us",
            "zoom",
            "ms-teams.exe",
            "microsoft teams",
            "discord.exe",
            "discord helper",
            "slack.exe",
            "ciscocollabhost.exe",
            "google meet",
        ]
        .join("\n");

        let found = match_meeting_processes(&haystack);
        let ids: Vec<&str> = found.iter().map(|m| m.app_id.as_str()).collect();
        assert_eq!(
            ids,
            vec!["zoom", "teams", "discord", "slack", "webex", "meet"]
        );
    }

    #[test]
    fn match_meeting_processes_avoids_discord_false_positive_in_title() {
        let haystack = "notepad.exe,reading notes about discord community guidelines";
        let found = match_meeting_processes(haystack);
        assert!(
            found.is_empty(),
            "expected no match for unrelated title, got {:?}",
            found.iter().map(|m| &m.app_id).collect::<Vec<_>>()
        );
    }

    #[test]
    fn match_meeting_processes_detects_all_desktop_apps_with_source() {
        let haystack = [
            "zoom.exe",
            "ms-teams.exe",
            "discord.exe",
            "slack.exe",
            "webexmta.exe",
            "skype.exe",
            "loom.exe",
        ]
        .join("\r\n");

        let found = match_meeting_processes(&haystack);
        let summary: Vec<(&str, &str, &str, &str)> = found
            .iter()
            .map(|m| {
                (
                    m.app_id.as_str(),
                    m.app_name.as_str(),
                    m.badge.as_str(),
                    m.source.as_str(),
                )
            })
            .collect();
        assert_eq!(
            summary,
            vec![
                ("zoom", "Zoom", "Z", "desktop"),
                ("teams", "Microsoft Teams", "T", "desktop"),
                ("discord", "Discord", "D", "desktop"),
                ("slack", "Slack", "S", "desktop"),
                ("webex", "Webex", "W", "desktop"),
                ("loom", "Loom", "L", "desktop"),
            ]
        );
        assert!(
            !found.iter().any(|m| m.app_id == "skype"),
            "Skype was discontinued and should no longer be detected"
        );
    }

    #[test]
    fn match_meeting_processes_detects_browser_meetings_with_source() {
        let haystack = [
            "chrome.exe,meet.google.com/abc-defg-hij - google chrome",
            "chrome.exe,zoom.us/wc/123456/start - google chrome",
            "chrome.exe,general | microsoft teams - google chrome",
            "chrome.exe,meet.jit.si/standup - google chrome",
            "chrome.exe,team room | whereby - google chrome",
            "chrome.exe,webex meeting - google chrome",
            "chrome.exe,app.chime.aws/meetings/42 - google chrome",
            "chrome.exe,bigbluebutton - weekly sync - google chrome",
            "chrome.exe,app.gather.town/app/office - google chrome",
        ]
        .join("\n");

        let found = match_meeting_processes(&haystack);
        let summary: Vec<(&str, &str, &str, &str)> = found
            .iter()
            .map(|m| {
                (
                    m.app_id.as_str(),
                    m.app_name.as_str(),
                    m.badge.as_str(),
                    m.source.as_str(),
                )
            })
            .collect();
        assert_eq!(
            summary,
            vec![
                ("meet", "Google Meet", "M", "browser"),
                ("zoom-web", "Zoom Web", "Z", "browser"),
                ("teams-web", "Teams Web", "T", "browser"),
                ("jitsi", "Jitsi Meet", "J", "browser"),
                ("whereby", "Whereby", "Wh", "browser"),
                ("webex-web", "Webex Web", "W", "browser"),
                ("chime", "Amazon Chime", "Ch", "browser"),
                ("bbb", "BigBlueButton", "B", "browser"),
                ("gather", "Gather", "G", "browser"),
            ]
        );
    }

    #[test]
    fn match_meeting_processes_deduplicates_desktop_over_browser() {
        let haystack = [
            "zoom.us",
            "zoom.us/wc/999",
            "zoom.us/j/999",
            "zoom meeting",
            "ms-teams.exe",
            "teams.microsoft.com",
            "teams.live.com",
            "chat | microsoft teams",
            "cisco webex",
            "webex.com/meet/room",
            "webex meeting",
        ]
        .join("\n");

        let found = match_meeting_processes(&haystack);
        let summary: Vec<(&str, &str)> = found
            .iter()
            .map(|m| (m.app_id.as_str(), m.source.as_str()))
            .collect();
        assert_eq!(
            summary,
            vec![
                ("zoom", "desktop"),
                ("teams", "desktop"),
                ("webex", "desktop"),
            ]
        );
    }

    #[test]
    fn match_meeting_processes_avoids_ordinary_browser_title_false_positives() {
        let titles = [
            "Reading discord bot tutorial - Chrome",
            "Slack pricing page - Edge",
            "Zoom blog announcement - Chrome",
            "Skype history wikipedia - Firefox",
            "Loom weaving tutorial - Safari",
            "How to meet new friends - Chrome",
            "Discord API docs - Chrome",
        ];

        for title in titles {
            let found = match_meeting_processes(&title.to_ascii_lowercase());
            assert!(
                found.is_empty(),
                "expected no match for '{}', got {:?}",
                title,
                found.iter().map(|m| &m.app_id).collect::<Vec<_>>()
            );
        }
    }
}
