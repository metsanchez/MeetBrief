import { useState, useEffect, useCallback, useRef } from "react";
import { invoke } from "@tauri-apps/api/core";
import { readFile } from "@tauri-apps/plugin-fs";
import type { RecordingState, AppConfig } from "../types";
import { MLPlatformClient } from "../services/api";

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
  const [error, setError] = useState<string | null>(null);
  const [micMuted, setMicMuted] = useState(false);
  const [bgTranscribed, setBgTranscribed] = useState(0);
  const [audioLevel, setAudioLevel] = useState(0);

  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const levelRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const pollingRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const preTranscribedRef = useRef<Map<string, string>>(new Map());
  const transcribingSetRef = useRef<Set<string>>(new Set());
  const configRef = useRef(config);
  const clientRef = useRef<MLPlatformClient | null>(null);

  configRef.current = config;

  const formatTime = useCallback((seconds: number): string => {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    return `${h.toString().padStart(2, "0")}:${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  }, []);

  const liveEnabled = config?.liveTranscription ?? false;

  const syncTray = useCallback((recording: boolean, muted: boolean, timer: string, processing = false) => {
    invoke("update_tray_state", {
      recording,
      micMuted: muted,
      timerText: timer,
      processing,
    }).catch(() => {});
  }, []);

  useEffect(() => {
    if (state.isRecording && state.startTime) {
      timerRef.current = setInterval(() => {
        setState((prev) => {
          const elapsed = Math.floor((Date.now() - prev.startTime!) / 1000);
          return { ...prev, elapsedSeconds: elapsed };
        });
      }, 1000);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [state.isRecording, state.startTime]);

  useEffect(() => {
    if (state.isRecording) {
      syncTray(true, micMuted, formatTime(state.elapsedSeconds));
    }
  }, [state.isRecording, state.elapsedSeconds, micMuted, syncTray]);

  useEffect(() => {
    if (state.isRecording) {
      levelRef.current = setInterval(async () => {
        try {
          const level = await invoke<number>("get_audio_level");
          setAudioLevel(level);
        } catch { /* non-critical */ }
      }, 100);
    } else {
      setAudioLevel(0);
    }
    return () => {
      if (levelRef.current) clearInterval(levelRef.current);
    };
  }, [state.isRecording]);

  useEffect(() => {
    if (state.isRecording && liveEnabled) {
      pollingRef.current = setInterval(() => {
        pollAndTranscribe();
      }, 5000);
    }
    return () => {
      if (pollingRef.current) clearInterval(pollingRef.current);
    };
  }, [state.isRecording, liveEnabled]);

  function getClient(): MLPlatformClient {
    const cfg = configRef.current;
    const next = {
      apiKey: cfg?.apiKey ?? "",
      apiBaseUrl: cfg?.apiBaseUrl ?? "",
      providerId: cfg?.providerId,
      chatModel: cfg?.chatModel,
      transcriptionModel: cfg?.transcriptionModel,
      azureApiVersion: cfg?.azureApiVersion,
    };
    if (!clientRef.current || !clientRef.current.matchesAppConfig(next)) {
      clientRef.current = MLPlatformClient.fromAppConfig(next);
    }
    return clientRef.current;
  }

  async function pollAndTranscribe() {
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

      const client = getClient();

      for (const chunkPath of newChunks) {
        transcribingSetRef.current.add(chunkPath);
        const filename = chunkPath.split("/").pop() ?? chunkPath;
        console.log(`[BgTranscribe] Başlatılıyor: ${filename}`);

        readFile(chunkPath)
          .then((bytes) => {
            console.log(`[BgTranscribe] ${filename} okundu (${(bytes.byteLength / 1024).toFixed(0)}KB), API'ye gönderiliyor...`);
            return client.transcribeAudio(new Uint8Array(bytes));
          })
          .then((text) => {
            preTranscribedRef.current.set(chunkPath, text);
            setBgTranscribed(preTranscribedRef.current.size);
            transcribingSetRef.current.delete(chunkPath);
            console.log(`[BgTranscribe] ✓ ${filename} tamamlandı (${text.length} karakter)`);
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

  const startRecording = useCallback(async () => {
    try {
      setError(null);
      preTranscribedRef.current = new Map();
      transcribingSetRef.current = new Set();
      setBgTranscribed(0);

      const meetingName =
        state.meetingTitle ||
        `toplanti-${new Date().toISOString().slice(0, 16).replace(/[T:]/g, "-")}`;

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
      syncTray(true, false, "00:00:00");
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setError(msg);
      console.error("Recording start failed:", e);
    }
  }, [recordingsDir, state.meetingTitle, useLoopback, syncTray]);

  const stopRecording = useCallback(async (): Promise<{
    chunks: string[];
    preTranscribed: Map<string, string>;
  }> => {
    try {
      setError(null);
      if (pollingRef.current) clearInterval(pollingRef.current);

      const chunks = await invoke<string[]>("stop_recording");
      setState((prev) => ({
        ...prev,
        isRecording: false,
      }));
      setMicMuted(false);
      if (timerRef.current) clearInterval(timerRef.current);

      const result = new Map(preTranscribedRef.current);
      preTranscribedRef.current = new Map();
      setBgTranscribed(0);
      syncTray(false, false, "");

      return { chunks, preTranscribed: result };
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setError(msg);
      console.error("Recording stop failed:", e);
      syncTray(false, false, "");
      return { chunks: [], preTranscribed: new Map() };
    }
  }, [syncTray]);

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
        const dir = chunks[0].substring(0, chunks[0].lastIndexOf("/"));
        try {
          if (await exists(dir)) await remove(dir);
        } catch { /* best-effort */ }
      }

      setState((prev) => ({ ...prev, isRecording: false, elapsedSeconds: 0, startTime: null }));
      setMicMuted(false);
      preTranscribedRef.current = new Map();
      transcribingSetRef.current = new Set();
      setBgTranscribed(0);
      syncTray(false, false, "");
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setError(msg);
      syncTray(false, false, "");
    }
  }, [syncTray]);

  return {
    ...state,
    error,
    micMuted,
    bgTranscribed,
    audioLevel,
    formattedTime: formatTime(state.elapsedSeconds),
    setMeetingTitle,
    startRecording,
    stopRecording,
    cancelRecording,
    toggleMicMute,
    syncTray,
  };
}
