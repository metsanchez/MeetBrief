import { useState, useEffect, useCallback, useRef } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import {
  AlertCircle,
  Check,
  CheckSquare,
  FileText,
  Info,
  Loader2,
  Mic,
  Moon,
  Pause,
  Play,
  Search,
  SlidersHorizontal,
  Square,
  Sun,
  Wand2,
  X,
} from "lucide-react";
import { BrandMark } from "./components/BrandMark";
import { CommandPalette } from "./components/CommandPalette";
import { ActionItemsScreen } from "./components/ActionItemsScreen";
import { OnboardingModal } from "./components/OnboardingModal";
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
  ThemeMode,
  UiLanguage,
} from "./types";
import {
  I18nProvider,
  getDictionary,
  getLocalizedProviderDisplayName,
  resolveUiLanguage,
} from "./i18n";
import {
  DEFAULT_CONFIG,
  loadConfigWithMigration,
  localProviderNeedsChatModel,
  pickSingleDiscoveredChatModel,
  saveConfigToDisk,
} from "./services/config";
import { fetchProviderModelsDetailed } from "./services/localDiscovery";
import { loadAllActionItems } from "./services/actionItems";
import { pickAudioFile } from "./services/dialog";
import { StorageService } from "./services/storage";
import {
  getProviderPreset,
  isChatProviderReady,
  isTranscriptionProviderReady,
} from "./services/settingsApi";
import { getBasename, isMacPlatform } from "./utils/path";
import "./App.css";

const SHORTCUTS = [
  "CommandOrControl+Shift+R",
  "CommandOrControl+Shift+M",
  "CommandOrControl+Shift+P",
  "CommandOrControl+Shift+B",
] as const;

export type ToastTone = "info" | "success" | "error";

type Screen =
  | "recording"
  | "processing"
  | "notes"
  | "note-detail"
  | "actions"
  | "settings";

function noteFromPath(notePath: string): SavedNote {
  const filename = getBasename(notePath);
  return {
    filename,
    title: filename
      .replace(/^\d{4}-\d{2}-\d{2}_/, "")
      .replace(/\.md$/, "")
      .replace(/-/g, " "),
    date: filename.substring(0, 10),
    path: notePath,
  };
}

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
  const [cleanupSourceAudio, setCleanupSourceAudio] = useState(true);
  const [selectedNote, setSelectedNote] = useState<SavedNote | null>(null);
  const [recentNotes, setRecentNotes] = useState<SavedNote[]>([]);
  const [openTaskCount, setOpenTaskCount] = useState(0);
  const [detectedMeetings, setDetectedMeetings] = useState<DetectedMeeting[]>([]);
  const [isRecording, setIsRecording] = useState(false);
  const [recMeta, setRecMeta] = useState<{
    isPaused: boolean;
    formattedTime: string;
  }>({ isPaused: false, formattedTime: "00:00" });
  const [isProcessing, setIsProcessing] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [onboardingOpen, setOnboardingOpen] = useState(false);
  const [toast, setToast] = useState<{ message: string; tone: ToastTone } | null>(
    null
  );

  const isWebPreview =
    typeof window !== "undefined" && !("__TAURI_INTERNALS__" in window);

  const completeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const notifiedAppsRef = useRef<Set<string>>(new Set());
  const isRecordingRef = useRef(false);
  const isProcessingRef = useRef(false);
  const checkingMeetingsRef = useRef(false);
  const notifyEnabledRef = useRef(true);
  const configRef = useRef<AppConfig>(DEFAULT_CONFIG);

  isRecordingRef.current = isRecording;
  isProcessingRef.current = isProcessing;
  notifyEnabledRef.current = config.meetingDetectionNotifications !== false;
  configRef.current = config;

  const theme: ThemeMode = config.theme ?? "dark";
  const uiLanguage: UiLanguage = resolveUiLanguage(config.uiLanguage);
  const t = getDictionary(uiLanguage);
  const isMac = isMacPlatform();

  const chatPreset = getProviderPreset(config.providerId ?? "openai");
  const txPreset = config.useSeparateTranscriptionProvider
    ? getProviderPreset(config.transcriptionProviderId ?? "local-whisper")
    : chatPreset;
  const missingLocalChatModel = localProviderNeedsChatModel(config);
  const chatReady = isChatProviderReady(config) && !missingLocalChatModel;
  const txReady = isTranscriptionProviderReady(config);
  const providerReady = chatReady && txReady;
  const isLocalMode = Boolean(
    providerReady && chatPreset?.isLocal && (!txPreset || txPreset.isLocal)
  );
  const activeProviderLabel = chatPreset
    ? getLocalizedProviderDisplayName(
        chatPreset.id,
        chatPreset.displayName,
        uiLanguage
      )
    : config.providerId ?? "OpenAI";
  const providerChipLabel = !providerReady
    ? t.app.providerSetupNeeded
    : isLocalMode
    ? t.app.providerLocalMode
    : activeProviderLabel || t.app.providerReady;
  const providerChipTitle = !providerReady
    ? t.app.providerSetupTitle
    : isLocalMode
    ? t.app.providerLocalTitle
    : t.app.providerActiveTitle(activeProviderLabel);

  // Sync active theme attribute onto document root
  useEffect(() => {
    document.documentElement.dataset.theme = config.theme ?? "dark";
  }, [config.theme]);

  // Sync active UI language onto document root
  useEffect(() => {
    document.documentElement.lang = uiLanguage;
  }, [uiLanguage]);

  const refreshOverviewData = useCallback(async (notesDir: string) => {
    if (!notesDir) {
      setRecentNotes([]);
      setOpenTaskCount(0);
      return;
    }
    try {
      const notes = await StorageService.listNotes(notesDir);
      setRecentNotes(notes.slice(0, 3));
    } catch {
      setRecentNotes([]);
    }
    try {
      const items = await loadAllActionItems(notesDir);
      setOpenTaskCount(items.filter((item) => !item.checked).length);
    } catch {
      setOpenTaskCount(0);
    }
  }, []);

  useEffect(() => {
    void refreshOverviewData(config.notesDir);
  }, [config.notesDir, refreshOverviewData]);

  // Track live recording status metadata for floating mini pill
  useEffect(() => {
    function handleRecordingMeta(e: Event) {
      const detail = (
        e as CustomEvent<{
          isRecording?: boolean;
          isPaused?: boolean;
          formattedTime?: string;
        }>
      ).detail;
      if (!detail) return;
      setRecMeta({
        isPaused: Boolean(detail.isPaused),
        formattedTime: detail.formattedTime ?? "00:00",
      });
    }
    window.addEventListener("recording-meta", handleRecordingMeta);
    return () =>
      window.removeEventListener("recording-meta", handleRecordingMeta);
  }, []);

  useEffect(() => {
    if (!isRecording) {
      setRecMeta({ isPaused: false, formattedTime: "00:00" });
    }
  }, [isRecording]);

  // Global Cmd/Ctrl+K shortcut for Command Palette
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCommandOpen((prev) => !prev);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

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
        const currentDict = getDictionary(resolveUiLanguage(configRef.current.uiLanguage));
        sendNotification({
          title: "MeetBrief",
          body: currentDict.app.meetingNotificationBody(meeting.app_name),
        });
      }
    } catch { /* notification non-critical */ }
  }, []);

  const checkMeetings = useCallback(async () => {
    if (checkingMeetingsRef.current) return;
    checkingMeetingsRef.current = true;
    try {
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
    } finally {
      checkingMeetingsRef.current = false;
    }
  }, [notifyMeetingDetected]);

  useEffect(() => {
    loadConfig().catch((e) => console.warn("Config load failed:", e));
    registerGlobalShortcut();
    const initialMeetingTimer = setTimeout(checkMeetings, 1500);
    const meetingInterval = setInterval(checkMeetings, 10000);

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
      clearTimeout(initialMeetingTimer);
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
    setConfig((prev) => {
      const merged: AppConfig = {
        ...loaded,
        ...(prev.theme !== undefined && loaded.theme === undefined
          ? { theme: prev.theme }
          : {}),
        ...(prev.uiLanguage !== undefined && loaded.uiLanguage === undefined
          ? { uiLanguage: prev.uiLanguage }
          : {}),
      };
      return merged;
    });
    await resolveMissingLocalChatModel(loaded);
  }

  async function resolveMissingLocalChatModel(loaded: AppConfig) {
    if (!localProviderNeedsChatModel(loaded)) return;
    const dict = getDictionary(resolveUiLanguage(loaded.uiLanguage));
    let models: string[] = [];
    try {
      const result = await fetchProviderModelsDetailed({
        providerId: loaded.providerId ?? "ollama",
        apiKey: loaded.apiKey ?? "",
        apiBaseUrl: loaded.apiBaseUrl,
        role: "chat",
      });
      models = result.models;
    } catch {
      models = [];
    }

    const onlyModel = pickSingleDiscoveredChatModel(models);
    if (onlyModel) {
      const next: AppConfig = { ...loaded, chatModel: onlyModel };
      await saveConfig(next, {
        silent: true,
        successMessage: dict.app.localModelSelected(onlyModel),
      });
      showToast(dict.app.localModelSelected(onlyModel), "success");
      return;
    }

    showToast(
      models.length === 0 ? dict.app.localModelNone : dict.app.localModelChoose,
      "info"
    );
  }

  const showToast = useCallback((msg: string, tone: ToastTone = "info") => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    setToast({ message: msg, tone });
    toastTimerRef.current = setTimeout(() => {
      toastTimerRef.current = null;
      setToast(null);
    }, 3500);
  }, []);

  const dismissToast = useCallback(() => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    setToast(null);
  }, []);

  async function saveConfig(
    newConfig: AppConfig,
    options?: { silent?: boolean; successMessage?: string }
  ): Promise<boolean> {
    try {
      const { homeDir } = await import("@tauri-apps/api/path");
      const { writeTextFile, mkdir } = await import("@tauri-apps/plugin-fs");
      await saveConfigToDisk(newConfig, {
        homeDir,
        fs: { writeTextFile, mkdir },
      });
      setConfig(newConfig);
      if (!options?.silent) {
        const dict = getDictionary(resolveUiLanguage(newConfig.uiLanguage));
        const message =
          options?.successMessage ??
          (!isChatProviderReady(newConfig)
            ? dict.app.configSavedWithoutKey
            : dict.app.configSaved);
        showToast(message, "success");
      }
      return true;
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      const dict = getDictionary(resolveUiLanguage(newConfig.uiLanguage));
      showToast(dict.app.configSaveFailed(msg), "error");
      return false;
    }
  }

  const handleToggleTheme = useCallback(() => {
    const current = configRef.current;
    const nextTheme: ThemeMode = (current.theme ?? "dark") === "dark" ? "light" : "dark";
    const nextConfig: AppConfig = { ...current, theme: nextTheme };
    configRef.current = nextConfig;
    setConfig(nextConfig);
    const dict = getDictionary(resolveUiLanguage(nextConfig.uiLanguage));
    void saveConfig(nextConfig, {
      successMessage:
        nextTheme === "light"
          ? dict.app.themeLightEnabled
          : dict.app.themeDarkEnabled,
    });
  }, []);

  const handleSelectLanguage = useCallback((nextLang: UiLanguage) => {
    const current = configRef.current;
    if (resolveUiLanguage(current.uiLanguage) === nextLang && current.uiLanguage === nextLang) {
      return;
    }
    const nextConfig: AppConfig = { ...current, uiLanguage: nextLang };
    configRef.current = nextConfig;
    setConfig(nextConfig);
    const dict = getDictionary(nextLang);
    void saveConfig(nextConfig, {
      successMessage:
        nextLang === "en"
          ? dict.app.languageChangedEn
          : dict.app.languageChangedTr,
    });
  }, []);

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
      setCleanupSourceAudio(true);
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

  const handleImportAudioFiles = useCallback(
    (paths: string[], title: string, type: MeetingType) => {
      setChunks(paths);
      setMeetingTitle(title);
      setMeetingType(type);
      setBookmarks([]);
      setPreTranscribed(new Map());
      setCleanupSourceAudio(false);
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

  const handleImportAudioFromPalette = useCallback(async () => {
    const dict = getDictionary(resolveUiLanguage(configRef.current.uiLanguage));
    try {
      const path = await pickAudioFile();
      if (!path) return;
      const baseName =
        getBasename(path).replace(/\.[^.]+$/, "") ||
        dict.app.importedRecordingDefault;
      handleImportAudioFiles(
        [path],
        baseName,
        configRef.current.defaultMeetingType ?? "general"
      );
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      showToast(dict.app.filePickFailed(msg), "error");
    }
  }, [handleImportAudioFiles]);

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
        const dict = getDictionary(resolveUiLanguage(configRef.current.uiLanguage));
        sendNotification({
          title: "MeetBrief",
          body: dict.app.notesReadyNotification,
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
    void refreshOverviewData(configRef.current.notesDir);
    completeTimerRef.current = setTimeout(() => {
      completeTimerRef.current = null;
      setIsProcessing(false);
      setScreen("notes");
    }, 1500);
  }

  function handleProcessingError(error: string) {
    console.error("Processing failed:", error);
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
      void refreshOverviewData(configRef.current.notesDir);
      const dict = getDictionary(resolveUiLanguage(configRef.current.uiLanguage));
      showToast(dict.app.noteDeleted, "success");
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      const dict = getDictionary(resolveUiLanguage(configRef.current.uiLanguage));
      showToast(dict.app.noteDeleteFailed(msg), "error");
    }
  }

  const handlePaletteSelectNote = useCallback((note: SavedNote) => {
    setSelectedNote(note);
    setScreen("note-detail");
  }, []);

  const handleOpenNoteByPath = useCallback((notePath: string) => {
    setSelectedNote(noteFromPath(notePath));
    setScreen("note-detail");
  }, []);

  const handleToggleRecordingEvent = useCallback(() => {
    window.dispatchEvent(new CustomEvent("toggle-recording"));
  }, []);

  const handleStopRecordingEvent = useCallback(() => {
    window.dispatchEvent(new CustomEvent("stop-recording"));
  }, []);

  const handleTogglePauseEvent = useCallback(() => {
    window.dispatchEvent(new CustomEvent("toggle-pause"));
  }, []);

  const handleToggleMicMuteEvent = useCallback(() => {
    window.dispatchEvent(new CustomEvent("toggle-mic-mute"));
  }, []);

  return (
    <I18nProvider lang={uiLanguage} setLang={handleSelectLanguage}>
    <div className="app-shell">
      <aside className="app-rail">
        <div className="rail-brand">
          <BrandMark size={24} />
          <span className="rail-wordmark">MeetBrief</span>
        </div>

        <button
          type="button"
          className="rail-cmd-btn"
          onClick={() => setCommandOpen(true)}
          aria-label={t.app.openCommandPaletteAria}
        >
          <Search size={14} strokeWidth={1.75} aria-hidden="true" />
          <span className="rail-cmd-label">{t.app.commandsBtn}</span>
          <kbd className="rail-kbd">{isMac ? "⌘K" : "Ctrl K"}</kbd>
        </button>

        <nav className="rail-nav" role="tablist" aria-label={t.app.mainNavAria}>
          <button
            type="button"
            role="tab"
            aria-selected={screen === "recording" || screen === "processing"}
            className={
              screen === "recording" || screen === "processing" ? "active" : ""
            }
            onClick={() => setScreen(isProcessing ? "processing" : "recording")}
          >
            <span className="nav-icon" aria-hidden="true">
              {isProcessing ? (
                <Loader2 size={16} strokeWidth={1.75} className="nav-spin" />
              ) : (
                <Mic size={16} strokeWidth={1.75} />
              )}
            </span>
            <span className="nav-label">
              {isProcessing ? t.app.navProcessing : t.app.navRecording}
            </span>
            {isRecording && screen !== "recording" && (
              <span
                className="nav-recording-dot"
                aria-label={t.app.recordingActiveAria}
                title={t.app.recordingActiveTitle}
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
                  aria-label={t.app.meetingOpenAria(m.app_name)}
                  title={t.app.meetingRunningTitle(m.app_name)}
                >
                  {m.badge}
                </span>
              ))}
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={screen === "notes" || screen === "note-detail"}
            className={
              screen === "notes" || screen === "note-detail" ? "active" : ""
            }
            onClick={() => setScreen("notes")}
          >
            <span className="nav-icon" aria-hidden="true">
              <FileText size={16} strokeWidth={1.75} />
            </span>
            <span className="nav-label">{t.app.navNotes}</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={screen === "actions"}
            className={screen === "actions" ? "active" : ""}
            onClick={() => setScreen("actions")}
          >
            <span className="nav-icon" aria-hidden="true">
              <CheckSquare size={16} strokeWidth={1.75} />
            </span>
            <span className="nav-label">{t.app.navActions}</span>
            {openTaskCount > 0 && (
              <span
                className="rail-badge"
                aria-label={t.app.openTasksAria(openTaskCount)}
              >
                {openTaskCount > 99 ? "99+" : openTaskCount}
              </span>
            )}
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={screen === "settings"}
            className={screen === "settings" ? "active" : ""}
            onClick={() => setScreen("settings")}
          >
            <span className="nav-icon" aria-hidden="true">
              <SlidersHorizontal size={16} strokeWidth={1.75} />
            </span>
            <span className="nav-label">{t.app.navSettings}</span>
          </button>
        </nav>

        <div className="rail-footer">
          {isWebPreview && (
            <span className="web-preview-pill" role="status">
              {t.app.webPreview}
            </span>
          )}

          {(!chatReady || !txReady) && (
            <button
              type="button"
              className="rail-setup-btn"
              onClick={() => setOnboardingOpen(true)}
            >
              <Wand2 size={14} strokeWidth={1.75} aria-hidden="true" />
              <span>{t.app.startSetup}</span>
            </button>
          )}

          <div className="rail-footer-row">
            <button
              type="button"
              className={`rail-status-chip ${providerReady ? "ready" : "missing"}`}
              onClick={() => setScreen("settings")}
              title={providerChipTitle}
            >
              <span className="rail-status-dot" aria-hidden="true" />
              <span className="rail-status-text">{providerChipLabel}</span>
            </button>

            <div
              className="rail-lang-switch"
              role="group"
              aria-label={t.app.languageSwitchAria}
            >
              <button
                type="button"
                className={`rail-lang-btn ${uiLanguage === "en" ? "active" : ""}`}
                onClick={() => handleSelectLanguage("en")}
                aria-pressed={uiLanguage === "en"}
                title="English"
              >
                EN
              </button>
              <button
                type="button"
                className={`rail-lang-btn ${uiLanguage === "tr" ? "active" : ""}`}
                onClick={() => handleSelectLanguage("tr")}
                aria-pressed={uiLanguage === "tr"}
                title="Türkçe"
              >
                TR
              </button>
            </div>

            <button
              type="button"
              className="rail-theme-btn"
              onClick={handleToggleTheme}
              aria-label={t.app.toggleThemeAria}
              title={theme === "dark" ? t.app.switchToLight : t.app.switchToDark}
            >
              {theme === "dark" ? (
                <Sun size={16} strokeWidth={1.75} aria-hidden="true" />
              ) : (
                <Moon size={16} strokeWidth={1.75} aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      </aside>

      <main className="app-main" role="tabpanel">
        <div style={{ display: screen === "recording" ? "block" : "none" }}>
          <RecordingScreen
            recordingsDir={config.recordingsDir}
            useLoopback={config.useLoopback}
            config={config}
            detectedMeetings={detectedMeetings}
            isProcessing={isProcessing}
            recentNotes={recentNotes}
            openTaskCount={openTaskCount}
            onRecordingChange={setIsRecording}
            onOpenSettings={() => setScreen("settings")}
            onOpenActions={() => setScreen("actions")}
            onOpenOnboarding={() => setOnboardingOpen(true)}
            onSelectNote={handlePaletteSelectNote}
            onImportAudioFiles={handleImportAudioFiles}
            onRecordingStopped={handleRecordingStopped}
            onNotify={showToast}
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
              cleanupSourceAudio={cleanupSourceAudio}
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
                setSelectedNote(noteFromPath(notePath));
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
            onNotify={showToast}
            onNotesChanged={() => void refreshOverviewData(configRef.current.notesDir)}
          />
        )}
        {screen === "note-detail" && selectedNote && (
          <NoteDetailScreen
            note={selectedNote}
            config={config}
            onBack={() => setScreen("notes")}
            onDelete={handleDeleteNote}
            onNotify={showToast}
            onNoteUpdated={() => void refreshOverviewData(configRef.current.notesDir)}
          />
        )}
        {screen === "actions" && (
          <ActionItemsScreen
            notesDir={config.notesDir}
            onOpenNote={handleOpenNoteByPath}
            onCountChange={setOpenTaskCount}
            onNotify={showToast}
          />
        )}
        {screen === "settings" && (
          <SettingsScreen
            config={config}
            onSave={saveConfig}
            onOpenOnboarding={() => setOnboardingOpen(true)}
            onNotify={showToast}
          />
        )}
      </main>

      {isRecording && screen !== "recording" && (
        <div
          className={`floating-rec-pill ${recMeta.isPaused ? "paused" : ""}`}
          role="region"
          aria-label={t.app.floatingControlsAria}
        >
          <span className="floating-rec-dot" aria-hidden="true" />
          <span className="floating-rec-timer">{recMeta.formattedTime}</span>
          <span className="floating-rec-divider" aria-hidden="true" />
          <button
            type="button"
            className="floating-rec-btn"
            onClick={handleTogglePauseEvent}
            aria-label={
              recMeta.isPaused
                ? t.app.resumeRecordingAria
                : t.app.pauseRecordingAria
            }
            title={recMeta.isPaused ? t.app.resumeTitle : t.app.pauseTitle}
          >
            {recMeta.isPaused ? (
              <Play size={14} strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <Pause size={14} strokeWidth={1.75} aria-hidden="true" />
            )}
          </button>
          <button
            type="button"
            className="floating-rec-btn danger"
            onClick={handleStopRecordingEvent}
            aria-label={t.app.stopRecordingAria}
            title={t.app.stopTitle}
          >
            <Square size={12} strokeWidth={1.75} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="floating-rec-btn return"
            onClick={() => setScreen("recording")}
            aria-label={t.app.returnToStudio}
            title={t.app.returnToStudio}
          >
            <Mic size={13} strokeWidth={1.75} aria-hidden="true" />
            <span>{t.app.returnToStudio}</span>
          </button>
        </div>
      )}

      <OnboardingModal
        open={onboardingOpen}
        config={config}
        onSave={saveConfig}
        onClose={() => setOnboardingOpen(false)}
      />

      <CommandPalette
        open={commandOpen}
        onClose={() => setCommandOpen(false)}
        isRecording={isRecording}
        isProcessing={isProcessing}
        theme={theme}
        notesDir={config.notesDir}
        onNavigate={setScreen}
        onSelectNote={handlePaletteSelectNote}
        onToggleRecording={handleToggleRecordingEvent}
        onTogglePause={handleTogglePauseEvent}
        onToggleMicMute={handleToggleMicMuteEvent}
        onToggleTheme={handleToggleTheme}
        onToggleLanguage={() =>
          handleSelectLanguage(uiLanguage === "en" ? "tr" : "en")
        }
        onOpenActions={() => setScreen("actions")}
        onOpenOnboarding={() => setOnboardingOpen(true)}
        onImportAudio={handleImportAudioFromPalette}
      />

      <div
        className={`toast toast-${toast?.tone ?? "info"} ${toast ? "visible" : ""}`}
        role={toast?.tone === "error" ? "alert" : "status"}
        aria-live={toast?.tone === "error" ? "assertive" : "polite"}
      >
        {toast && (
          <>
            <span className="toast-icon" aria-hidden="true">
              {toast.tone === "success" ? (
                <Check size={14} strokeWidth={2.25} />
              ) : toast.tone === "error" ? (
                <AlertCircle size={14} strokeWidth={2} />
              ) : (
                <Info size={14} strokeWidth={2} />
              )}
            </span>
            <span className="toast-message">{toast.message}</span>
            <button
              type="button"
              className="toast-dismiss"
              onClick={dismissToast}
              aria-label={t.app.dismissNotificationAria}
            >
              <X size={13} strokeWidth={2} aria-hidden="true" />
            </button>
          </>
        )}
      </div>
    </div>
    </I18nProvider>
  );
}
