use tauri::{
    image::Image,
    menu::{Menu, MenuItem, PredefinedMenuItem},
    tray::TrayIconBuilder,
    AppHandle, Emitter, Manager,
};
use std::sync::Mutex;

#[derive(Clone, serde::Serialize)]
struct TrayPayload {
    action: String,
}

pub struct TrayState {
    pub recording: bool,
    pub paused: bool,
    pub mic_muted: bool,
    pub timer_text: String,
    pub processing: bool,
}

impl Default for TrayState {
    fn default() -> Self {
        Self {
            recording: false,
            paused: false,
            mic_muted: false,
            timer_text: String::new(),
            processing: false,
        }
    }
}

pub struct TrayStateHolder(pub Mutex<TrayState>);

fn make_circle_icon(r: u8, g: u8, b: u8) -> Vec<u8> {
    const SIZE: u32 = 22;
    const CENTER: f32 = 11.0;
    const RADIUS: f32 = 7.0;
    let mut rgba = vec![0u8; (SIZE * SIZE * 4) as usize];

    for y in 0..SIZE {
        for x in 0..SIZE {
            let dx = x as f32 - CENTER;
            let dy = y as f32 - CENTER;
            let dist = (dx * dx + dy * dy).sqrt();

            if dist <= RADIUS {
                let alpha = if dist > RADIUS - 1.0 {
                    ((RADIUS - dist) * 255.0) as u8
                } else {
                    255
                };
                let idx = ((y * SIZE + x) * 4) as usize;
                rgba[idx] = r;
                rgba[idx + 1] = g;
                rgba[idx + 2] = b;
                rgba[idx + 3] = alpha;
            }
        }
    }
    rgba
}

fn idle_icon() -> Image<'static> {
    let data = make_circle_icon(160, 160, 160);
    Image::new_owned(data, 22, 22)
}

fn recording_icon() -> Image<'static> {
    let data = make_circle_icon(239, 68, 68);
    Image::new_owned(data, 22, 22)
}

fn paused_icon() -> Image<'static> {
    let data = make_circle_icon(245, 158, 11);
    Image::new_owned(data, 22, 22)
}

fn processing_icon() -> Image<'static> {
    let data = make_circle_icon(99, 102, 241);
    Image::new_owned(data, 22, 22)
}

pub fn create_tray(app: &AppHandle) -> Result<(), Box<dyn std::error::Error>> {
    let menu = build_menu(app, &TrayState::default())?;

    let _tray = TrayIconBuilder::with_id("main-tray")
        .icon(idle_icon())
        .tooltip("MeetBrief")
        .menu(&menu)
        .show_menu_on_left_click(true)
        .on_menu_event(|app, event| {
            handle_menu_event(app, &event.id().0);
        })
        .build(app)?;

    Ok(())
}

fn build_menu(
    app: &AppHandle,
    state: &TrayState,
) -> Result<Menu<tauri::Wry>, Box<dyn std::error::Error>> {
    let menu = Menu::new(app)?;

    if state.processing {
        let processing_item =
            MenuItem::with_id(app, "processing", "⏳ İşleniyor...", false, None::<&str>)?;
        menu.append(&processing_item)?;
    } else if state.recording {
        let pause_label = if state.paused {
            "▶ Kaydı Devam Ettir"
        } else {
            "⏸ Kaydı Duraklat"
        };
        let pause_item =
            MenuItem::with_id(app, "toggle-pause", pause_label, true, None::<&str>)?;
        menu.append(&pause_item)?;

        let stop_item =
            MenuItem::with_id(app, "stop-recording", "⏹ Kaydı Durdur", true, None::<&str>)?;
        menu.append(&stop_item)?;

        let mic_label = if state.mic_muted {
            "🔇 Mikrofon: Kapalı"
        } else {
            "🎙 Mikrofon: Açık"
        };
        let mic_item =
            MenuItem::with_id(app, "toggle-mic", mic_label, true, None::<&str>)?;
        menu.append(&mic_item)?;

        if !state.timer_text.is_empty() {
            let timer_item = MenuItem::with_id(
                app,
                "timer",
                &format!("⏱ {}", state.timer_text),
                false,
                None::<&str>,
            )?;
            menu.append(&timer_item)?;
        }
    } else {
        let start_item =
            MenuItem::with_id(app, "start-recording", "⏺ Kaydı Başlat", true, None::<&str>)?;
        menu.append(&start_item)?;
    }

    let sep = PredefinedMenuItem::separator(app)?;
    menu.append(&sep)?;

    let show_item =
        MenuItem::with_id(app, "show-window", "Pencereyi Göster", true, None::<&str>)?;
    menu.append(&show_item)?;

    let quit_item =
        MenuItem::with_id(app, "quit", "Çıkış", true, None::<&str>)?;
    menu.append(&quit_item)?;

    Ok(menu)
}

fn emit_tray_action(app: &AppHandle, action: &str) {
    if let Some(win) = app.get_webview_window("main") {
        let _ = win.show();
        let _ = win.set_focus();
        let _ = win.emit("tray-action", TrayPayload { action: action.into() });
    } else {
        eprintln!("[Tray] Window 'main' not found, cannot emit '{}'", action);
    }
}

fn handle_menu_event(app: &AppHandle, id: &str) {
    eprintln!("[Tray] Menu event: {}", id);
    match id {
        "start-recording" | "stop-recording" | "toggle-mic" | "toggle-pause" => {
            emit_tray_action(app, id);
        }
        "show-window" => {
            if let Some(win) = app.get_webview_window("main") {
                let _ = win.show();
                let _ = win.set_focus();
            }
        }
        "quit" => {
            app.exit(0);
        }
        _ => {}
    }
}

pub fn update_tray(app: &AppHandle) {
    let tray_state = app.state::<TrayStateHolder>();

    let snapshot = match tray_state.0.lock() {
        Ok(s) => TrayState {
            recording: s.recording,
            paused: s.paused,
            mic_muted: s.mic_muted,
            timer_text: s.timer_text.clone(),
            processing: s.processing,
        },
        Err(e) => {
            eprintln!("[Tray] Failed to lock state: {}", e);
            return;
        }
    };

    let tray = match app.tray_by_id("main-tray") {
        Some(t) => t,
        None => {
            eprintln!("[Tray] Tray icon 'main-tray' not found");
            return;
        }
    };

    let icon = if snapshot.processing {
        processing_icon()
    } else if snapshot.recording && snapshot.paused {
        paused_icon()
    } else if snapshot.recording {
        recording_icon()
    } else {
        idle_icon()
    };
    let _ = tray.set_icon(Some(icon));

    let _ = tray.set_title(None::<&str>);

    let tooltip = if snapshot.processing {
        "MeetBrief — İşleniyor...".to_string()
    } else if snapshot.recording && snapshot.paused {
        if snapshot.timer_text.is_empty() {
            "MeetBrief — Duraklatıldı".to_string()
        } else {
            format!("MeetBrief — Duraklatıldı ({})", snapshot.timer_text)
        }
    } else if snapshot.recording {
        if snapshot.timer_text.is_empty() {
            "MeetBrief — Kayıtta".to_string()
        } else {
            format!("MeetBrief — Kayıtta ({})", snapshot.timer_text)
        }
    } else {
        "MeetBrief".to_string()
    };
    let _ = tray.set_tooltip(Some(&tooltip));

    match build_menu(app, &snapshot) {
        Ok(menu) => { let _ = tray.set_menu(Some(menu)); }
        Err(e) => eprintln!("[Tray] Failed to build menu: {}", e),
    }
}
