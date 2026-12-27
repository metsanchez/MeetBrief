import { useState, useEffect, useCallback, useRef } from "react";
import { invoke } from "@tauri-apps/api/core";
import { readFile } from "@tauri-apps/plugin-fs";
import type {
  AppConfig,
  AudioLevels,
  BookmarkKind,
  RecordingBookmark,
  RecordingState,
} from "../types";
import { MLPlatformClient } from "../services/api";
import { getBasename, getDirname, sanitizeFilenamePart } from "../utils/path";

const ZERO_LEVELS: AudioLevels = { system: 0, mic: 0, peak: 0 };

export function useRecording(
  recordingsDir: string,
  useLoopback: boolean = true,
  config?: AppConfig
) {
  const [state, setState] = useState<RecordingState>({
    isRecording: false,
    startTime: null,
    elapsedSeconds: 0,
    meetingTitle: "",
  });
  const [isPaused, setIsPaused] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [micMuted, setMicMuted] = useState(false);
  const [bgTranscribed, setBgTranscribed] = useState(0);
  const [audioLevels, setAudioLevels] = useState<AudioLevels>(ZERO_LEVELS);
  const [bookmarks, setBookmarks] = useState<RecordingBookmark[]>([]);

  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const levelRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const pollingRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const preTranscribedRef = useRef<Map<string, string>>(new Map());
  const transcribingSetRef = useRef<Set<string>>(new Set());
  const configRef = useRef(config);
  const clientRef = useRef<MLPlatformClient | null>(null);
  const bookmarksRef = useRef<RecordingBookmark[]>([]);
  const elapsedRef = useRef(0);
  const isPausedRef = useRef(false);

  configRef.current = config;
  bookmarksRef.current = bookmarks;
  elapsedRef.current = state.elapsedSeconds;
  isPausedRef.current = isPaused;

  const formatTime = useCallback((seconds: number): string => {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    return `${h.toString().padStart(2, "0")}:${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  }, []);

  const liveEnabled = config?.liveTranscription ?? false;

  const syncTray = useCallback(
    (
      recording: boolean,
      muted: boolean,
      timer: string,
      processing = false,
      paused = false
    ) => {
      invoke("update_tray_state", {
        recording,
        micMuted: muted,
        timerText: timer,
        processing,
        paused,
      }).catch(() => {});
    },
    []
  );

  // Elapsed timer freezes accurately when paused
  useEffect(() => {
    if (state.isRecording && !isPaused) {
      timerRef.current = setInterval(() => {
        setState((prev) => ({
          ...prev,
          elapsedSeconds: prev.elapsedSeconds + 1,
        }));
      }, 1000);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [state.isRecording, isPaused]);

  useEffect(() => {
    if (state.isRecording) {
      syncTray(true, micMuted, formatTime(state.elapsedSeconds), false, isPaused);
    }
  }, [state.isRecording, state.elapsedSeconds, micMuted, isPaused, syncTray, formatTime]);

  useEffect(() => {
    if (state.isRecording && !isPaused) {
      levelRef.current = setInterval(async () => {
        try {
          const levels = await invoke<AudioLevels>("get_audio_levels");
          if (levels && typeof levels.peak === "number") {
            setAudioLevels(levels);
            return;
          }
        } catch {
          // fallback to legacy single-channel command
        }
        try {
          const level = await invoke<number>("get_audio_level");
          setAudioLevels({ system: 0, mic: level, peak: level });
        } catch { /* non-critical */ }
      }, 100);
    } else {
      setAudioLevels(ZERO_LEVELS);
    }
    return () => {
      if (levelRef.current) clearInterval(levelRef.current);
    };
  }, [state.isRecording, isPaused]);

  useEffect(() => {
    if (state.isRecording && liveEnabled && !isPaused) {
      pollingRef.current = setInterval(() => {
        pollAndTranscribe();
      }, 5000);
    }
    return () => {
      if (pollingRef.current) clearInterval(pollingRef.current);
    };
  }, [state.isRecording, liveEnabled, isPaused]);

  function getTranscriptionClient(): MLPlatformClient {
    const cfg = configRef.current;
    const next = {
      apiKey: cfg?.apiKey ?? "",
      apiBaseUrl: cfg?.apiBaseUrl ?? "",
      providerId: cfg?.providerId,
      chatModel: cfg?.chatModel,
      transcriptionModel: cfg?.transcriptionModel,
      azureApiVersion: cfg?.azureApiVersion,
      useSeparateTranscriptionProvider: cfg?.useSeparateTranscriptionProvider,
      transcriptionProviderId: cfg?.transcriptionProviderId,
      transcriptionApiKey: cfg?.transcriptionApiKey,
      transcriptionApiBaseUrl: cfg?.transcriptionApiBaseUrl,
      transcriptionAzureApiVersion: cfg?.transcriptionAzureApiVersion,
      transcriptionLanguage: cfg?.transcriptionLanguage,
    };
    if (!clientRef.current || !clientRef.current.matchesTranscriptionConfig(next)) {
      clientRef.current = MLPlatformClient.forTranscriptionFromAppConfig(next);
    }
    return clientRef.current;
  }

  async function pollAndTranscribe() {
    if (isPausedRef.current) return;
    try {
      const completed = await invoke<string[]>("get_completed_chunks");
      if (completed.length === 0) return;

      const newChunks = completed.filter(
        (p) => !preTranscribedRef.current.has(p) && !transcribingSetRef.current.has(p)
      );
      if (newChunks.length === 0) return;

      console.log(
        `[BgTranscribe] ${completed.length} tamamlanan chunk, ${newChunks.length} yeni, ${preTranscribedRef.current.size} zaten transkribe edildi`
      );

      const client = getTranscriptionClient();

      for (const chunkPath of newChunks) {
        transcribingSetRef.current.add(chunkPath);
        const filename = getBasename(chunkPath) || chunkPath;
        console.log(`[BgTranscribe] Başlatılıyor: ${filename}`);

        readFile(chunkPath)
          .then((bytes) => {
            console.log(
              `[BgTranscribe] ${filename} okundu (${(bytes.byteLength / 1024).toFixed(0)}KB), API'ye gönderiliyor...`
            );
            return client.transcribeAudio(new Uint8Array(bytes));
          })
          .then((text) => {
            preTranscribedRef.current.set(chunkPath, text);
            setBgTranscribed(preTranscribedRef.current.size);
            transcribingSetRef.current.delete(chunkPath);
            console.log(
              `[BgTranscribe] ✓ ${filename} tamamlandı (${text.length} karakter)`
            );
          })
          .catch((err) => {
            console.error(`[BgTranscribe] ✗ ${filename} başarısız:`, err);
            transcribingSetRef.current.delete(chunkPath);
          });
      }
    } catch (err) {
      console.error("[BgTranscribe] Polling hatası:", err);
    }
  }

  const setMeetingTitle = useCallback((title: string) => {
    setState((prev) => ({ ...prev, meetingTitle: title }));
  }, []);

  const addBookmark = useCallback(
    (kind: BookmarkKind, text = "") => {
      const sec = elapsedRef.current;
      const bm: RecordingBookmark = {
        id: `bm-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        timestampSeconds: sec,
        formattedTime: formatTime(sec),
        kind,
        text,
      };
      setBookmarks((prev) => [...prev, bm]);
    },
    [formatTime]
  );

  const removeBookmark = useCallback((id: string) => {
    setBookmarks((prev) => prev.filter((b) => b.id !== id));
  }, []);

  const updateBookmarkText = useCallback((id: string, text: string) => {
    setBookmarks((prev) =>
      prev.map((b) => (b.id === id ? { ...b, text } : b))
    );
  }, []);

  const startRecording = useCallback(async () => {
    try {
      setError(null);
      preTranscribedRef.current = new Map();
      transcribingSetRef.current = new Set();
      setBgTranscribed(0);
      setBookmarks([]);
      setIsPaused(false);
      setAudioLevels(ZERO_LEVELS);

      const fallbackName = `toplanti-${new Date().toISOString().slice(0, 16).replace(/[T:]/g, "-")}`;
      const meetingName = sanitizeFilenamePart(state.meetingTitle, fallbackName);

      const chunkDurationSecs = configRef.current?.liveTranscription ? 300 : 600;
      await invoke("start_recording", {
        recordingsDir,
        meetingName,
        useLoopback: useLoopback,
        chunkDurationSecs,
        inputDeviceName: configRef.current?.selectedInputDevice || null,
      });

      setState((prev) => ({
        ...prev,
        isRecording: true,
        startTime: Date.now(),
        elapsedSeconds: 0,
      }));
      syncTray(true, false, "00:00:00", false, false);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setError(msg);
      console.error("Recording start failed:", e);
    }
  }, [recordingsDir, state.meetingTitle, useLoopback, syncTray]);

  const stopRecording = useCallback(async (): Promise<{
    chunks: string[];
    preTranscribed: Map<string, string>;
    bookmarks: RecordingBookmark[];
  }> => {
    try {
      setError(null);
      if (pollingRef.current) clearInterval(pollingRef.current);

      const chunks = await invoke<string[]>("stop_recording");
      const savedBookmarks = [...bookmarksRef.current];
      setState((prev) => ({
        ...prev,
        isRecording: false,
        startTime: null,
        elapsedSeconds: 0,
        meetingTitle: "",
      }));
      setIsPaused(false);
      setMicMuted(false);
      setAudioLevels(ZERO_LEVELS);
      setBookmarks([]);
      if (timerRef.current) clearInterval(timerRef.current);

      const result = new Map(preTranscribedRef.current);
      preTranscribedRef.current = new Map();
      setBgTranscribed(0);
      syncTray(false, false, "", false, false);

      return { chunks, preTranscribed: result, bookmarks: savedBookmarks };
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setError(msg);
      console.error("Recording stop failed:", e);
      setIsPaused(false);
      syncTray(false, false, "", false, false);
      return { chunks: [], preTranscribed: new Map(), bookmarks: [] };
    }
  }, [syncTray]);

  const togglePause = useCallback(async () => {
    try {
      const nextPaused = await invoke<boolean>("toggle_pause_recording");
      setIsPaused(nextPaused);
      if (nextPaused) {
        setAudioLevels(ZERO_LEVELS);
      }
    } catch (e) {
      console.error("Pause toggle failed:", e);
    }
  }, []);

  const toggleMicMute = useCallback(async () => {
    try {
      const newState = await invoke<boolean>("toggle_mic_mute");
      setMicMuted(newState);
    } catch (e) {
      console.error("Mic mute toggle failed:", e);
    }
  }, []);

  const cancelRecording = useCallback(async () => {
    try {
      if (pollingRef.current) clearInterval(pollingRef.current);
      if (timerRef.current) clearInterval(timerRef.current);

      const chunks = await invoke<string[]>("stop_recording");

      const { remove, exists } = await import("@tauri-apps/plugin-fs");
      for (const chunkPath of chunks) {
        try { await remove(chunkPath); } catch { /* best-effort */ }
      }
      if (chunks.length > 0) {
        const dir = getDirname(chunks[0]);
        if (dir) {
          try {
            if (await exists(dir)) await remove(dir);
          } catch { /* best-effort */ }
        }
      }

      setState((prev) => ({
        ...prev,
        isRecording: false,
        elapsedSeconds: 0,
        startTime: null,
        meetingTitle: "",
      }));
      setIsPaused(false);
      setMicMuted(false);
      setAudioLevels(ZERO_LEVELS);
      setBookmarks([]);
      preTranscribedRef.current = new Map();
      transcribingSetRef.current = new Set();
      setBgTranscribed(0);
      syncTray(false, false, "", false, false);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setError(msg);
      setIsPaused(false);
      syncTray(false, false, "", false, false);
    }
  }, [syncTray]);

  return {
    ...state,
    isPaused,
    error,
    micMuted,
    bgTranscribed,
    audioLevel: audioLevels.peak,
    audioLevels,
    bookmarks,
    formattedTime: formatTime(state.elapsedSeconds),
    setMeetingTitle,
    startRecording,
    stopRecording,
    cancelRecording,
    togglePause,
    toggleMicMute,
    addBookmark,
    removeBookmark,
    updateBookmarkText,
    syncTray,
  };
}
