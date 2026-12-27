import { useState, useEffect, useCallback, useRef } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { RecordingScreen } from "./components/RecordingScreen";
import { ProcessingScreen } from "./components/ProcessingScreen";
import { NotesListScreen } from "./components/NotesListScreen";
import { NoteDetailScreen } from "./components/NoteDetailScreen";
import { SettingsScreen } from "./components/SettingsScreen";
import type {
  AppConfig,
  DetectedMeeting,
  MeetingType,
  RecordingBookmark,
  SavedNote,
} from "./types";
import {
  DEFAULT_CONFIG,
  loadConfigWithMigration,
  saveConfigToDisk,
} from "./services/config";
import { getBasename } from "./utils/path";
import "./App.css";

const SHORTCUTS = [
  "CommandOrControl+Shift+R",
  "CommandOrControl+Shift+M",
  "CommandOrControl+Shift+P",
  "CommandOrControl+Shift+B",
] as const;

type Screen =
  | "recording"
  | "processing"
  | "notes"
  | "note-detail"
  | "settings";

export default function App() {
  const [screen, setScreen] = useState<Screen>("recording");
  const [config, setConfig] = useState<AppConfig>(DEFAULT_CONFIG);
  const [chunks, setChunks] = useState<string[]>([]);
  const [meetingTitle, setMeetingTitle] = useState("");
  const [meetingType, setMeetingType] = useState<MeetingType>("general");
  const [bookmarks, setBookmarks] = useState<RecordingBookmark[]>([]);
  const [preTranscribed, setPreTranscribed] = useState<Map<string, string>>(
    new Map()
  );
  const [selectedNote, setSelectedNote] = useState<SavedNote | null>(null);
  const [detectedMeetings, setDetectedMeetings] = useState<DetectedMeeting[]>([]);
  const [isRecording, setIsRecording] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);

  const completeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const notifiedAppsRef = useRef<Set<string>>(new Set());
  const isRecordingRef = useRef(false);
  const isProcessingRef = useRef(false);
  const notifyEnabledRef = useRef(true);

  isRecordingRef.current = isRecording;
  isProcessingRef.current = isProcessing;
  notifyEnabledRef.current = config.meetingDetectionNotifications !== false;

  const clearCompleteTimer = useCallback(() => {
    if (completeTimerRef.current) {
      clearTimeout(completeTimerRef.current);
      completeTimerRef.current = null;
    }
  }, []);

  const notifyMeetingDetected = useCallback(async (meeting: DetectedMeeting) => {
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
          title: "MeetBrief",
          body: `${meeting.app_name} açık görünüyor — MeetBrief ile kayda başlayabilirsiniz.`,
        });
      }
    } catch { /* notification non-critical */ }
  }, []);

  const checkMeetings = useCallback(async () => {
    let meetings: DetectedMeeting[] = [];
    try {
      const detected = await invoke<DetectedMeeting[]>("detect_active_meetings");
      if (Array.isArray(detected)) {
        meetings = detected;
      }
    } catch {
      try {
        const running = await invoke<boolean>("check_zoom_running");
        if (running) {
          meetings = [{ app_id: "zoom", app_name: "Zoom", badge: "Z" }];
        }
      } catch { /* non-critical */ }
    }

    setDetectedMeetings(meetings);

    const activeIds = new Set(meetings.map((m) => m.app_id));
    for (const prevId of Array.from(notifiedAppsRef.current)) {
      if (!activeIds.has(prevId)) {
        notifiedAppsRef.current.delete(prevId);
      }
    }

    if (
      notifyEnabledRef.current &&
      !isRecordingRef.current &&
      !isProcessingRef.current
    ) {
      for (const meeting of meetings) {
        if (!notifiedAppsRef.current.has(meeting.app_id)) {
          notifiedAppsRef.current.add(meeting.app_id);
          notifyMeetingDetected(meeting);
          break;
        }
      }
    }
  }, [notifyMeetingDetected]);

  useEffect(() => {
    loadConfig();
    registerGlobalShortcut();
    const meetingInterval = setInterval(checkMeetings, 10000);
    checkMeetings();

    const unlistenTray = listen<{ action: string }>("tray-action", (event) => {
      const { action } = event.payload;
      if (action === "start-recording") {
        window.dispatchEvent(new CustomEvent("start-recording"));
      } else if (action === "stop-recording") {
        window.dispatchEvent(new CustomEvent("stop-recording"));
      } else if (action === "toggle-mic") {
        window.dispatchEvent(new CustomEvent("toggle-mic-mute"));
      } else if (action === "toggle-pause") {
        window.dispatchEvent(new CustomEvent("toggle-pause"));
      }
    });

    return () => {
      clearInterval(meetingInterval);
      clearCompleteTimer();
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
        toastTimerRef.current = null;
      }
      unlistenTray.then((fn) => fn());
      unregisterGlobalShortcuts();
    };
  }, [clearCompleteTimer, checkMeetings]);

  async function unregisterGlobalShortcuts() {
    try {
      const { unregister } = await import("@tauri-apps/plugin-global-shortcut");
      await Promise.allSettled(SHORTCUTS.map((s) => unregister(s)));
    } catch { /* non-critical */ }
  }

  async function registerGlobalShortcut() {
    try {
      const { register, unregister } = await import(
        "@tauri-apps/plugin-global-shortcut"
      );
      await Promise.allSettled(SHORTCUTS.map((s) => unregister(s)));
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
      await register("CommandOrControl+Shift+P", (event) => {
        if (event.state === "Pressed") {
          window.dispatchEvent(new CustomEvent("toggle-pause"));
        }
      });
      await register("CommandOrControl+Shift+B", (event) => {
        if (event.state === "Pressed") {
          window.dispatchEvent(new CustomEvent("add-bookmark"));
        }
      });
    } catch (e) {
      console.warn("Global shortcut registration failed:", e);
    }
  }

  async function loadConfig() {
    const { homeDir } = await import("@tauri-apps/api/path");
    const { exists, readTextFile, writeTextFile, mkdir } = await import(
      "@tauri-apps/plugin-fs"
    );
    const loaded = await loadConfigWithMigration({
      homeDir,
      fs: { exists, readTextFile, writeTextFile, mkdir },
    });
    setConfig(loaded);
  }

  async function saveConfig(newConfig: AppConfig): Promise<boolean> {
    try {
      const { homeDir } = await import("@tauri-apps/api/path");
      const { writeTextFile, mkdir } = await import("@tauri-apps/plugin-fs");
      await saveConfigToDisk(newConfig, {
        homeDir,
        fs: { writeTextFile, mkdir },
      });
      setConfig(newConfig);
      return true;
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      showToast(`Ayarlar kaydedilemedi: ${msg}`);
      return false;
    }
  }

  const handleRecordingStopped = useCallback(
    (
      newChunks: string[],
      title: string,
      pre: Map<string, string>,
      type_: MeetingType,
      newBookmarks: RecordingBookmark[] = []
    ) => {
      setChunks(newChunks);
      setMeetingTitle(title);
      setPreTranscribed(pre);
      setMeetingType(type_);
      setBookmarks(newBookmarks);
      setIsProcessing(true);
      setScreen("processing");
      invoke("update_tray_state", {
        recording: false,
        micMuted: false,
        timerText: "",
        processing: true,
        paused: false,
      }).catch(() => {});
    },
    []
  );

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
          title: "MeetBrief",
          body: "Toplantı notları hazır!",
        });
      }
    } catch { /* notification non-critical */ }
    invoke("update_tray_state", {
      recording: false,
      micMuted: false,
      timerText: "",
      processing: false,
      paused: false,
    }).catch(() => {});
    clearCompleteTimer();
    completeTimerRef.current = setTimeout(() => {
      completeTimerRef.current = null;
      setIsProcessing(false);
      setScreen("notes");
    }, 1500);
  }

  function handleProcessingError(error: string) {
    console.error("Processing failed:", error);
  }

  const [toastMessage, setToastMessage] = useState<string | null>(null);

  function showToast(msg: string) {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    setToastMessage(msg);
    toastTimerRef.current = setTimeout(() => {
      toastTimerRef.current = null;
      setToastMessage(null);
    }, 3000);
  }

  async function handleDeleteNote(note: SavedNote) {
    try {
      const { remove, exists } = await import("@tauri-apps/plugin-fs");
      await remove(note.path);
      const transcriptPath = note.path.replace(/\.md$/, ".transcript.txt");
      try {
        if (await exists(transcriptPath)) {
          await remove(transcriptPath);
        }
      } catch { /* companion transcript cleanup is best-effort */ }
      setSelectedNote(null);
      setScreen("notes");
      showToast("Not silindi");
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      showToast(`Silinemedi: ${msg}`);
    }
  }

  return (
    <div className="app">
      <nav className="app-nav" role="tablist" aria-label="Ana navigasyon">
        <button
          role="tab"
          aria-selected={screen === "recording" || screen === "processing"}
          className={
            screen === "recording" || screen === "processing" ? "active" : ""
          }
          onClick={() => setScreen(isProcessing ? "processing" : "recording")}
        >
          <span className="nav-icon" aria-hidden="true">
            &#9679;
          </span>
          {isProcessing ? "İşleniyor" : "Kayıt"}
          {isRecording && screen !== "recording" && (
            <span
              className="nav-recording-dot"
              aria-label="Kayıt aktif"
              title="Kayıt devam ediyor"
            />
          )}
          {!isProcessing &&
            detectedMeetings.slice(0, 2).map((m) => (
              <span
                key={m.app_id}
                className={
                  m.app_id === "zoom"
                    ? "zoom-badge"
                    : `meeting-badge meeting-badge-${m.app_id}`
                }
                aria-label={`${m.app_name} açık`}
                title={`${m.app_name} çalışıyor`}
              >
                {m.badge}
              </span>
            ))}
        </button>
        <button
          role="tab"
          aria-selected={screen === "notes" || screen === "note-detail"}
          className={
            screen === "notes" || screen === "note-detail" ? "active" : ""
          }
          onClick={() => setScreen("notes")}
        >
          <span className="nav-icon" aria-hidden="true">
            &#9776;
          </span>
          Notlar
        </button>
        <button
          role="tab"
          aria-selected={screen === "settings"}
          className={screen === "settings" ? "active" : ""}
          onClick={() => setScreen("settings")}
        >
          <span className="nav-icon" aria-hidden="true">
            &#9881;
          </span>
          Ayarlar
        </button>
      </nav>

      <main className="app-content" role="tabpanel">
        <div style={{ display: screen === "recording" ? "block" : "none" }}>
          <RecordingScreen
            recordingsDir={config.recordingsDir}
            useLoopback={config.useLoopback}
            config={config}
            detectedMeetings={detectedMeetings}
            isProcessing={isProcessing}
            onRecordingChange={setIsRecording}
            onOpenSettings={() => setScreen("settings")}
            onRecordingStopped={handleRecordingStopped}
          />
        </div>
        {isProcessing && (
          <div style={{ display: screen === "processing" ? "block" : "none" }}>
            <ProcessingScreen
              chunks={chunks}
              meetingTitle={meetingTitle}
              meetingType={meetingType}
              bookmarks={bookmarks}
              config={config}
              preTranscribed={preTranscribed}
              onComplete={handleProcessingComplete}
              onError={handleProcessingError}
              onBack={() => {
                clearCompleteTimer();
                setIsProcessing(false);
                setScreen("recording");
                invoke("update_tray_state", {
                  recording: false,
                  micMuted: false,
                  timerText: "",
                  processing: false,
                  paused: false,
                }).catch(() => {});
              }}
              onViewNote={(notePath) => {
                clearCompleteTimer();
                const filename = getBasename(notePath);
                setSelectedNote({
                  filename,
                  title: filename
                    .replace(/^\d{4}-\d{2}-\d{2}_/, "")
                    .replace(/\.md$/, "")
                    .replace(/-/g, " "),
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

      <div
        className={`toast ${toastMessage ? "visible" : ""}`}
        role="status"
        aria-live="polite"
      >
        {toastMessage}
      </div>
    </div>
  );
}
