import { useState, useEffect, useCallback } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { RecordingScreen } from "./components/RecordingScreen";
import { ProcessingScreen } from "./components/ProcessingScreen";
import { NotesListScreen } from "./components/NotesListScreen";
import { NoteDetailScreen } from "./components/NoteDetailScreen";
import { SettingsScreen } from "./components/SettingsScreen";
import { OnboardingScreen } from "./components/OnboardingScreen";
import type { AppConfig, SavedNote, MeetingType } from "./types";
import "./App.css";

type Screen =
  | "recording"
  | "processing"
  | "notes"
  | "note-detail"
  | "settings";

const DEFAULT_CONFIG: AppConfig = {
  apiKey: "",
  apiBaseUrl:
    "https://mlplatform.gcp.trendyol.com/piper/genai/chat/completions",
  notesDir: "",
  recordingsDir: "",
  useLoopback: true,
  liveTranscription: true,
};

export default function App() {
  const [screen, setScreen] = useState<Screen>("recording");
  const [config, setConfig] = useState<AppConfig>(DEFAULT_CONFIG);
  const [chunks, setChunks] = useState<string[]>([]);
  const [meetingTitle, setMeetingTitle] = useState("");
  const [meetingType, setMeetingType] = useState<MeetingType>("general");
  const [preTranscribed, setPreTranscribed] = useState<Map<string, string>>(new Map());
  const [selectedNote, setSelectedNote] = useState<SavedNote | null>(null);
  const [zoomRunning, setZoomRunning] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(false);

  useEffect(() => {
    loadConfig();
    registerGlobalShortcut();
    const zoomInterval = setInterval(checkZoom, 10000);
    checkZoom();

    const unlistenTray = listen<{ action: string }>("tray-action", (event) => {
      const { action } = event.payload;
      if (action === "start-recording") {
        window.dispatchEvent(new CustomEvent("toggle-recording"));
      } else if (action === "stop-recording") {
        window.dispatchEvent(new CustomEvent("toggle-recording"));
      } else if (action === "toggle-mic") {
        window.dispatchEvent(new CustomEvent("toggle-mic-mute"));
      }
    });

    return () => {
      clearInterval(zoomInterval);
      unlistenTray.then((fn) => fn());
    };
  }, []);

  async function checkZoom() {
    try {
      const running = await invoke<boolean>("check_zoom_running");
      setZoomRunning(running);
    } catch { /* non-critical */ }
  }

  async function registerGlobalShortcut() {
    try {
      const { register } = await import("@tauri-apps/plugin-global-shortcut");
      await register("CommandOrControl+Shift+R", (event) => {
        if (event.state === "Pressed") {
          window.dispatchEvent(new CustomEvent("toggle-recording"));
        }
      });
      await register("CommandOrControl+Shift+M", (event) => {
        if (event.state === "Pressed") {
          window.dispatchEvent(new CustomEvent("toggle-mic-mute"));
        }
      });
    } catch (e) {
      console.warn("Global shortcut registration failed:", e);
    }
  }

  async function loadConfig() {
    let isFirstLaunch = false;
    try {
      const { homeDir } = await import("@tauri-apps/api/path");
      const { readTextFile } = await import("@tauri-apps/plugin-fs");
      const home = await homeDir();
      const base = home.endsWith("/") ? home : `${home}/`;
      const configPath = `${base}.zoomnotetaker/config.json`;
      const raw = await readTextFile(configPath);
      setConfig({ ...DEFAULT_CONFIG, ...JSON.parse(raw) });
    } catch {
      isFirstLaunch = true;
      try {
        const { homeDir } = await import("@tauri-apps/api/path");
        const home = await homeDir();
        const base = home.endsWith("/") ? home : `${home}/`;
        setConfig({
          ...DEFAULT_CONFIG,
          notesDir: `${base}.zoomnotetaker/notes`,
          recordingsDir: `${base}.zoomnotetaker/recordings`,
        });
      } catch {
        setConfig({
          ...DEFAULT_CONFIG,
          notesDir: "/tmp/zoomnotetaker/notes",
          recordingsDir: "/tmp/zoomnotetaker/recordings",
        });
      }
    }
    if (isFirstLaunch) {
      setShowOnboarding(true);
    }
  }

  async function saveConfig(newConfig: AppConfig): Promise<boolean> {
    try {
      const { homeDir } = await import("@tauri-apps/api/path");
      const { writeTextFile, mkdir } = await import("@tauri-apps/plugin-fs");
      const home = await homeDir();
      const base = home.endsWith("/") ? home : `${home}/`;
      const dir = `${base}.zoomnotetaker`;
      await mkdir(dir, { recursive: true });
      await writeTextFile(
        `${dir}/config.json`,
        JSON.stringify(newConfig, null, 2)
      );
      setConfig(newConfig);
      return true;
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      showToast(`Ayarlar kaydedilemedi: ${msg}`);
      return false;
    }
  }

  const handleRecordingStopped = useCallback((
    newChunks: string[],
    title: string,
    pre: Map<string, string>,
    type_: MeetingType
  ) => {
    setChunks(newChunks);
    setMeetingTitle(title);
    setPreTranscribed(pre);
    setMeetingType(type_);
    setIsProcessing(true);
    setScreen("processing");
    invoke("update_tray_state", {
      recording: false, micMuted: false, timerText: "", processing: true,
    }).catch(() => {});
  }, []);

  async function handleProcessingComplete(_notePath: string) {
    try {
      const { sendNotification, isPermissionGranted, requestPermission } =
        await import("@tauri-apps/plugin-notification");
      let permitted = await isPermissionGranted();
      if (!permitted) {
        const perm = await requestPermission();
        permitted = perm === "granted";
      }
      if (permitted) {
        sendNotification({
          title: "ZoomInOut",
          body: "Toplantı notları hazır!",
        });
      }
    } catch { /* notification non-critical */ }
    invoke("update_tray_state", {
      recording: false, micMuted: false, timerText: "", processing: false,
    }).catch(() => {});
    setTimeout(() => {
      setIsProcessing(false);
      setScreen("notes");
    }, 1500);
  }

  function handleProcessingError(error: string) {
    console.error("Processing failed:", error);
  }

  const [toastMessage, setToastMessage] = useState<string | null>(null);

  function showToast(msg: string) {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  }

  async function handleDeleteNote(note: SavedNote) {
    try {
      const { remove } = await import("@tauri-apps/plugin-fs");
      await remove(note.path);
      setSelectedNote(null);
      setScreen("notes");
      showToast("Not silindi");
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      showToast(`Silinemedi: ${msg}`);
    }
  }

  if (showOnboarding) {
    return (
      <div className="app">
        <OnboardingScreen onComplete={() => setShowOnboarding(false)} />
      </div>
    );
  }

  return (
    <div className="app">
      <nav className="app-nav" role="tablist" aria-label="Ana navigasyon">
        <button
          role="tab"
          aria-selected={screen === "recording" || screen === "processing"}
          className={screen === "recording" || screen === "processing" ? "active" : ""}
          onClick={() => setScreen(isProcessing ? "processing" : "recording")}
        >
          <span className="nav-icon" aria-hidden="true">&#9679;</span>
          {isProcessing ? "İşleniyor" : "Kayıt"}
          {zoomRunning && !isProcessing && <span className="zoom-badge" aria-label="Zoom açık" title="Zoom çalışıyor">Z</span>}
        </button>
        <button
          role="tab"
          aria-selected={screen === "notes" || screen === "note-detail"}
          className={screen === "notes" || screen === "note-detail" ? "active" : ""}
          onClick={() => setScreen("notes")}
        >
          <span className="nav-icon" aria-hidden="true">&#9776;</span>
          Notlar
        </button>
        <button
          role="tab"
          aria-selected={screen === "settings"}
          className={screen === "settings" ? "active" : ""}
          onClick={() => setScreen("settings")}
        >
          <span className="nav-icon" aria-hidden="true">&#9881;</span>
          Ayarlar
        </button>
      </nav>

      <main className="app-content" role="tabpanel">
        <div style={{ display: screen === "recording" ? "block" : "none" }}>
          <RecordingScreen
            recordingsDir={config.recordingsDir}
            useLoopback={config.useLoopback}
            config={config}
            onRecordingStopped={handleRecordingStopped}
          />
        </div>
        {isProcessing && (
          <div style={{ display: screen === "processing" ? "block" : "none" }}>
            <ProcessingScreen
              chunks={chunks}
              meetingTitle={meetingTitle}
              meetingType={meetingType}
              config={config}
              preTranscribed={preTranscribed}
              onComplete={handleProcessingComplete}
              onError={handleProcessingError}
              onBack={() => {
                setIsProcessing(false);
                setScreen("recording");
                invoke("update_tray_state", {
                  recording: false, micMuted: false, timerText: "", processing: false,
                }).catch(() => {});
              }}
              onViewNote={(notePath) => {
                const filename = notePath.split("/").pop() ?? "";
                setSelectedNote({
                  filename,
                  title: filename.replace(/^\d{4}-\d{2}-\d{2}_/, "").replace(/\.md$/, "").replace(/-/g, " "),
                  date: filename.substring(0, 10),
                  path: notePath,
                });
                setIsProcessing(false);
                setScreen("note-detail");
              }}
            />
          </div>
        )}
        {screen === "notes" && (
          <NotesListScreen
            notesDir={config.notesDir}
            onSelectNote={(note) => {
              setSelectedNote(note);
              setScreen("note-detail");
            }}
          />
        )}
        {screen === "note-detail" && selectedNote && (
          <NoteDetailScreen
            note={selectedNote}
            config={config}
            onBack={() => setScreen("notes")}
            onDelete={handleDeleteNote}
          />
        )}
        {screen === "settings" && (
          <SettingsScreen config={config} onSave={saveConfig} />
        )}
      </main>

      <div className={`toast ${toastMessage ? "visible" : ""}`} role="status" aria-live="polite">
        {toastMessage}
      </div>
    </div>
  );
}
