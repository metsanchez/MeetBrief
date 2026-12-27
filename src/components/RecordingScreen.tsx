import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import { useRecording } from "../hooks/useRecording";
import { getProviderPreset } from "../services/providers";
import {
  isChatProviderReady,
  isTranscriptionProviderReady,
} from "../services/settingsApi";
import { isMacPlatform } from "../utils/path";
import { BookmarkBar } from "./BookmarkBar";
import type {
  AppConfig,
  DetectedMeeting,
  MeetingType,
  RecordingBookmark,
} from "../types";

const BUILTIN_MEETING_TYPES: { value: MeetingType; label: string }[] = [
  { value: "general", label: "Genel" },
  { value: "standup", label: "Standup" },
  { value: "retrospective", label: "Retrospektif" },
  { value: "one-on-one", label: "1:1" },
  { value: "planning", label: "Planlama" },
];

interface Props {
  recordingsDir: string;
  useLoopback?: boolean;
  config: AppConfig;
  detectedMeetings?: DetectedMeeting[];
  isProcessing?: boolean;
  onRecordingChange?: (recording: boolean) => void;
  onOpenSettings?: () => void;
  onRecordingStopped: (
    chunks: string[],
    title: string,
    preTranscribed: Map<string, string>,
    meetingType: MeetingType,
    bookmarks: RecordingBookmark[]
  ) => void;
}

export function RecordingScreen({
  recordingsDir,
  useLoopback = true,
  config,
  detectedMeetings = [],
  isProcessing = false,
  onRecordingChange,
  onOpenSettings,
  onRecordingStopped,
}: Props) {
  const {
    isRecording,
    isPaused,
    formattedTime,
    meetingTitle,
    error,
    micMuted,
    bgTranscribed,
    audioLevel,
    audioLevels,
    bookmarks,
    setMeetingTitle,
    startRecording,
    stopRecording,
    cancelRecording,
    togglePause,
    toggleMicMute,
    addBookmark,
    removeBookmark,
    updateBookmarkText,
  } = useRecording(recordingsDir, useLoopback, config);

  const [meetingType, setMeetingType] = useState<MeetingType>(
    config.defaultMeetingType ?? "general"
  );
  const [emptyWarning, setEmptyWarning] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [dismissedMeetingIds, setDismissedMeetingIds] = useState<string[]>([]);
  const [wavePhase, setWavePhase] = useState(0);

  const hasManualMeetingTypeRef = useRef(false);
  const emptyWarningTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const confirmCancelTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const isMac = isMacPlatform();
  const chatPreset = getProviderPreset(config.providerId ?? "openai");
  const txPreset = config.useSeparateTranscriptionProvider
    ? getProviderPreset(config.transcriptionProviderId ?? "local-whisper")
    : chatPreset;

  const chatReady = isChatProviderReady(config);
  const txReady = isTranscriptionProviderReady(config);
  const isOfflineMode = Boolean(chatPreset?.isLocal && (!txPreset || txPreset.isLocal) && chatReady && txReady);

  const meetingTypes = useMemo(() => {
    const custom = (config.customTemplates ?? []).map((t) => ({
      value: t.id as MeetingType,
      label: t.name,
    }));
    return [...BUILTIN_MEETING_TYPES, ...custom];
  }, [config.customTemplates]);

  const visibleMeetings = useMemo(
    () => detectedMeetings.filter((m) => !dismissedMeetingIds.includes(m.app_id)),
    [detectedMeetings, dismissedMeetingIds]
  );

  // Drop dismissed IDs once the app closes so future launches notify again
  useEffect(() => {
    const activeIds = new Set(detectedMeetings.map((m) => m.app_id));
    setDismissedMeetingIds((prev) => {
      const next = prev.filter((id) => activeIds.has(id));
      return next.length === prev.length ? prev : next;
    });
  }, [detectedMeetings]);

  useEffect(() => {
    onRecordingChange?.(isRecording);
  }, [isRecording, onRecordingChange]);

  useEffect(() => {
    if (!hasManualMeetingTypeRef.current && !isRecording) {
      setMeetingType(config.defaultMeetingType ?? "general");
    }
  }, [config.defaultMeetingType, isRecording]);

  useEffect(() => {
    if (isRecording && !isPaused) {
      setWavePhase((p) => p + 1);
    }
  }, [audioLevel, isRecording, isPaused]);

  useEffect(() => {
    return () => {
      if (emptyWarningTimerRef.current) clearTimeout(emptyWarningTimerRef.current);
      if (confirmCancelTimerRef.current) clearTimeout(confirmCancelTimerRef.current);
    };
  }, []);

  const handleCancel = useCallback(async () => {
    if (!confirmCancel) {
      setConfirmCancel(true);
      if (confirmCancelTimerRef.current) clearTimeout(confirmCancelTimerRef.current);
      confirmCancelTimerRef.current = setTimeout(() => {
        confirmCancelTimerRef.current = null;
        setConfirmCancel(false);
      }, 3000);
      return;
    }
    if (confirmCancelTimerRef.current) {
      clearTimeout(confirmCancelTimerRef.current);
      confirmCancelTimerRef.current = null;
    }
    await cancelRecording();
    hasManualMeetingTypeRef.current = false;
    setMeetingType(config.defaultMeetingType ?? "general");
    setConfirmCancel(false);
  }, [confirmCancel, cancelRecording, config.defaultMeetingType]);

  const handleStop = useCallback(async () => {
    const currentType = meetingType;
    const currentTitle = meetingTitle;
    const { chunks, preTranscribed, bookmarks: savedBookmarks } =
      await stopRecording();
    hasManualMeetingTypeRef.current = false;
    setMeetingType(config.defaultMeetingType ?? "general");
    if (chunks.length > 0) {
      onRecordingStopped(
        chunks,
        currentTitle,
        preTranscribed,
        currentType,
        savedBookmarks
      );
    } else {
      setEmptyWarning(true);
      if (emptyWarningTimerRef.current) clearTimeout(emptyWarningTimerRef.current);
      emptyWarningTimerRef.current = setTimeout(() => {
        emptyWarningTimerRef.current = null;
        setEmptyWarning(false);
      }, 4000);
    }
  }, [
    stopRecording,
    onRecordingStopped,
    meetingTitle,
    meetingType,
    config.defaultMeetingType,
  ]);

  useEffect(() => {
    function onToggleRecording() {
      if (isProcessing) return;
      if (isRecording) {
        handleStop();
      } else {
        startRecording();
      }
    }
    function onStartRecordingEvent() {
      if (isProcessing || isRecording) return;
      startRecording();
    }
    function onStopRecordingEvent() {
      if (isProcessing || !isRecording) return;
      handleStop();
    }
    function onToggleMicMute() {
      if (isProcessing || !isRecording) return;
      toggleMicMute();
    }
    function onTogglePause() {
      if (isProcessing || !isRecording) return;
      togglePause();
    }
    function onAddBookmark() {
      if (isProcessing || !isRecording) return;
      addBookmark("highlight", "");
    }

    window.addEventListener("toggle-recording", onToggleRecording);
    window.addEventListener("start-recording", onStartRecordingEvent);
    window.addEventListener("stop-recording", onStopRecordingEvent);
    window.addEventListener("toggle-mic-mute", onToggleMicMute);
    window.addEventListener("toggle-pause", onTogglePause);
    window.addEventListener("add-bookmark", onAddBookmark);
    return () => {
      window.removeEventListener("toggle-recording", onToggleRecording);
      window.removeEventListener("start-recording", onStartRecordingEvent);
      window.removeEventListener("stop-recording", onStopRecordingEvent);
      window.removeEventListener("toggle-mic-mute", onToggleMicMute);
      window.removeEventListener("toggle-pause", onTogglePause);
      window.removeEventListener("add-bookmark", onAddBookmark);
    };
  }, [
    isProcessing,
    isRecording,
    handleStop,
    startRecording,
    toggleMicMute,
    togglePause,
    addBookmark,
  ]);

  const warningMessage = !chatReady
    ? "API anahtarı henüz girilmedi — not üretimi için Ayarlar'dan yapılandırın."
    : !txReady
      ? config.useSeparateTranscriptionProvider
        ? "Transkripsiyon sağlayıcısı hazır değil. Ayarlar'dan API anahtarını veya URL'yi kontrol edin."
        : `${chatPreset?.displayName ?? "Seçili sağlayıcı"} ses transkripsiyonunu desteklemiyor. Ayarlar'dan ayrı bir transkripsiyon sağlayıcısı seçin.`
      : null;

  const barCount = 16;

  return (
    <div className="screen recording-screen">
      <h1>MeetBrief</h1>

      {!isRecording && isOfflineMode && (
        <div className="offline-mode-pill" role="status">
          Çevrimdışı / yerel mod hazır
        </div>
      )}

      {!isRecording && warningMessage && (
        <div className="config-warning-banner" role="alert">
          <span>{warningMessage}</span>
          {onOpenSettings && (
            <button
              type="button"
              className="btn-warning-link"
              onClick={onOpenSettings}
            >
              Ayarlar&apos;a Git
            </button>
          )}
        </div>
      )}

      {!isRecording && visibleMeetings.length > 0 && (
        <div className="meeting-detect-banner" role="status">
          <span>
            {visibleMeetings.map((m) => m.app_name).join(", ")} açık görünüyor — kayda başlamak ister misiniz?
          </span>
          <div className="meeting-detect-actions">
            <button
              type="button"
              className="btn-action btn-action-primary"
              onClick={startRecording}
            >
              Kaydı Başlat
            </button>
            <button
              type="button"
              className="btn-action"
              onClick={() =>
                setDismissedMeetingIds((prev) => [
                  ...prev,
                  ...visibleMeetings.map((m) => m.app_id),
                ])
              }
              aria-label="Toplantı uyarısını kapat"
            >
              Kapat
            </button>
          </div>
        </div>
      )}

      {error && (
        <div className="error-message" role="alert">
          <p>Hata: {error}</p>
        </div>
      )}

      {emptyWarning && (
        <div className="error-message" role="alert">
          <p>Kayıtta ses algılanamadı. Lütfen ses kaynağını kontrol edip tekrar deneyin.</p>
        </div>
      )}

      {!isRecording ? (
        <div className="recording-idle">
          <input
            type="text"
            placeholder="Toplantı adı (opsiyonel)"
            value={meetingTitle}
            onChange={(e) => setMeetingTitle(e.target.value)}
            className="meeting-title-input"
            aria-label="Toplantı adı"
          />

          <div className="meeting-type-selector">
            {meetingTypes.map((mt) => (
              <button
                key={mt.value}
                className={`meeting-type-btn ${meetingType === mt.value ? "active" : ""}`}
                onClick={() => {
                  hasManualMeetingTypeRef.current = true;
                  setMeetingType(mt.value);
                }}
                aria-pressed={meetingType === mt.value}
              >
                {mt.label}
              </button>
            ))}
          </div>

          <button
            onClick={startRecording}
            className="btn-record"
            aria-label="Kaydı başlat"
          >
            <span className="record-icon" aria-hidden="true" />
            Kaydı Başlat
          </button>
        </div>
      ) : (
        <div className="recording-active">
          <div
            className={`recording-indicator ${isPaused ? "paused" : ""}`}
            role="status"
          >
            <span className="recording-dot" aria-hidden="true" />
            <span>{isPaused ? "Duraklatıldı" : "Kayıt"}</span>
          </div>

          <div className="timer" aria-live="off" aria-label="Kayıt süresi">
            {formattedTime}
          </div>

          {bgTranscribed > 0 && (
            <div className="bg-status" role="status">
              <span className="bg-status-dot" aria-hidden="true" />
              {bgTranscribed} bölüm işlendi
            </div>
          )}

          <div className="waveform" aria-hidden="true">
            {Array.from({ length: barCount }).map((_, i) => {
              const envelope = Math.sin(((i + 0.5) / barCount) * Math.PI);
              const shimmer = Math.sin(i * 0.8 + wavePhase * 0.45) * 0.25 + 0.75;
              const height = isPaused
                ? 4
                : Math.max(4, (audioLevel / 100) * 40 * envelope * shimmer);
              return (
                <div
                  key={i}
                  className="waveform-bar-live"
                  style={{ height: `${height}px` }}
                />
              );
            })}
          </div>

          <div className="dual-level-meters" aria-label="Ses seviyeleri">
            {useLoopback && (
              <div className="level-meter-row">
                <span className="level-meter-label">Sistem Sesi</span>
                <div className="level-meter-track">
                  <div
                    className="level-meter-fill level-meter-fill-sys"
                    style={{ width: `${Math.min(100, audioLevels.system)}%` }}
                  />
                </div>
                <span className="level-meter-value">{audioLevels.system}%</span>
              </div>
            )}
            <div className="level-meter-row">
              <span className="level-meter-label">Mikrofon</span>
              <div className="level-meter-track">
                <div
                  className={`level-meter-fill level-meter-fill-mic ${micMuted ? "muted" : ""}`}
                  style={{
                    width: `${micMuted ? 0 : Math.min(100, audioLevels.mic)}%`,
                  }}
                />
              </div>
              <span className="level-meter-value">
                {micMuted ? "Kapalı" : `${audioLevels.mic}%`}
              </span>
            </div>
          </div>

          <div className="recording-controls">
            <button
              onClick={togglePause}
              className={`btn-pause ${isPaused ? "paused" : ""}`}
              aria-label={isPaused ? "Kaydı devam ettir" : "Kaydı duraklat"}
              aria-pressed={isPaused}
            >
              {isPaused ? "▶ Devam Et" : "⏸ Duraklat"}
            </button>
            <button
              onClick={toggleMicMute}
              className={`btn-mute ${micMuted ? "muted" : ""}`}
              aria-label={micMuted ? "Mikrofonu aç" : "Mikrofonu kapat"}
              aria-pressed={micMuted}
            >
              {micMuted ? "◼ Mikrofon Kapalı" : "● Mikrofon Açık"}
            </button>
            <button
              onClick={handleStop}
              className="btn-stop"
              aria-label="Kaydı bitir"
            >
              ◻ Kaydı Bitir
            </button>
          </div>

          <BookmarkBar
            bookmarks={bookmarks}
            currentFormattedTime={formattedTime}
            onAdd={addBookmark}
            onRemove={removeBookmark}
            onUpdateText={updateBookmarkText}
          />

          <button
            onClick={handleCancel}
            className={`btn-cancel ${confirmCancel ? "confirming" : ""}`}
            aria-label="Kaydı iptal et"
          >
            {confirmCancel ? "Emin misin? Kayıt silinecek" : "✕ Kaydı İptal Et"}
          </button>
        </div>
      )}

      <div className="shortcuts-panel" aria-label="Klavye kısayolları">
        <div className="shortcuts-title">Kısayollar</div>
        <div className="shortcut-row">
          <span className="shortcut-keys">
            {isMac ? (
              <><kbd>⌘</kbd><kbd>⇧</kbd><kbd>R</kbd></>
            ) : (
              <><kbd>Ctrl</kbd><kbd>Shift</kbd><kbd>R</kbd></>
            )}
          </span>
          <span className="shortcut-label">
            {isRecording ? "Kaydı durdur" : "Kaydı başlat"}
          </span>
        </div>
        {isRecording && (
          <>
            <div className="shortcut-row">
              <span className="shortcut-keys">
                {isMac ? (
                  <><kbd>⌘</kbd><kbd>⇧</kbd><kbd>P</kbd></>
                ) : (
                  <><kbd>Ctrl</kbd><kbd>Shift</kbd><kbd>P</kbd></>
                )}
              </span>
              <span className="shortcut-label">Duraklat / devam et</span>
            </div>
            <div className="shortcut-row">
              <span className="shortcut-keys">
                {isMac ? (
                  <><kbd>⌘</kbd><kbd>⇧</kbd><kbd>M</kbd></>
                ) : (
                  <><kbd>Ctrl</kbd><kbd>Shift</kbd><kbd>M</kbd></>
                )}
              </span>
              <span className="shortcut-label">Mikrofonu sustur/aç</span>
            </div>
            <div className="shortcut-row">
              <span className="shortcut-keys">
                {isMac ? (
                  <><kbd>⌘</kbd><kbd>⇧</kbd><kbd>B</kbd></>
                ) : (
                  <><kbd>Ctrl</kbd><kbd>Shift</kbd><kbd>B</kbd></>
                )}
              </span>
              <span className="shortcut-label">Hızlı yer imi ekle</span>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
