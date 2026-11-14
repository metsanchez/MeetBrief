import { useState, useEffect, useCallback } from "react";
import { useRecording } from "../hooks/useRecording";
import type { AppConfig, MeetingType } from "../types";

const MEETING_TYPES: { value: MeetingType; label: string }[] = [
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
  onRecordingStopped: (
    chunks: string[],
    title: string,
    preTranscribed: Map<string, string>,
    meetingType: MeetingType
  ) => void;
}

export function RecordingScreen({
  recordingsDir,
  useLoopback = true,
  config,
  onRecordingStopped,
}: Props) {
  const {
    isRecording,
    formattedTime,
    meetingTitle,
    error,
    micMuted,
    bgTranscribed,
    audioLevel,
    setMeetingTitle,
    startRecording,
    stopRecording,
    cancelRecording,
    toggleMicMute,
  } = useRecording(recordingsDir, useLoopback, config);

  const [meetingType, setMeetingType] = useState<MeetingType>(
    config.defaultMeetingType ?? "general"
  );

  const [emptyWarning, setEmptyWarning] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);

  const handleCancel = useCallback(async () => {
    if (!confirmCancel) {
      setConfirmCancel(true);
      setTimeout(() => setConfirmCancel(false), 3000);
      return;
    }
    await cancelRecording();
    setConfirmCancel(false);
  }, [confirmCancel, cancelRecording]);

  const handleStop = useCallback(async () => {
    const { chunks, preTranscribed } = await stopRecording();
    if (chunks.length > 0) {
      onRecordingStopped(chunks, meetingTitle, preTranscribed, meetingType);
    } else {
      setEmptyWarning(true);
      setTimeout(() => setEmptyWarning(false), 4000);
    }
  }, [stopRecording, onRecordingStopped, meetingTitle, meetingType]);

  useEffect(() => {
    function onToggleRecording() {
      if (isRecording) {
        handleStop();
      } else {
        startRecording();
      }
    }
    function onToggleMicMute() {
      if (isRecording) toggleMicMute();
    }
    window.addEventListener("toggle-recording", onToggleRecording);
    window.addEventListener("toggle-mic-mute", onToggleMicMute);
    return () => {
      window.removeEventListener("toggle-recording", onToggleRecording);
      window.removeEventListener("toggle-mic-mute", onToggleMicMute);
    };
  }, [isRecording, handleStop, startRecording, toggleMicMute]);

  const barCount = 16;

  return (
    <div className={`screen recording-screen ${isRecording ? "is-recording" : "is-idle"}`}>
      <div className="recording-atmosphere" aria-hidden="true">
        <div className="aperture aperture-outer" />
        <div className="aperture aperture-mid" />
        <div className="aperture aperture-inner" />
        <div className="atmosphere-glow" />
      </div>

      <header className="recording-hero">
        <h1 className="brand-mark">ZoomInOut</h1>
        <p className="hero-tagline">Toplantıyı yakala, notu netleştir.</p>
      </header>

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

          <div className="meeting-type-selector" role="group" aria-label="Toplantı türü">
            {MEETING_TYPES.map((mt) => (
              <button
                key={mt.value}
                className={`meeting-type-btn ${meetingType === mt.value ? "active" : ""}`}
                onClick={() => setMeetingType(mt.value)}
                aria-pressed={meetingType === mt.value}
              >
                {mt.label}
              </button>
            ))}
          </div>

          <div className="hero-cta">
            <button
              onClick={startRecording}
              className="btn-record"
              aria-label="Kaydı başlat"
            >
              <span className="record-pulse-ring" aria-hidden="true" />
              <span className="record-icon" aria-hidden="true" />
              Kaydı Başlat
            </button>
          </div>
        </div>
      ) : (
        <div className="recording-active">
          <div className="recording-indicator" role="status">
            <span className="recording-dot" aria-hidden="true" />
            <span>Kayıt</span>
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
              const variance = Math.sin(i * 0.7 + Date.now() * 0.001) * 0.3 + 0.7;
              const height = Math.max(4, (audioLevel / 100) * 36 * variance);
              return (
                <div
                  key={i}
                  className="waveform-bar-live"
                  style={{ height: `${height}px` }}
                />
              );
            })}
          </div>

          <div className="recording-controls">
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
          <span className="shortcut-keys"><kbd>⌘</kbd><kbd>⇧</kbd><kbd>R</kbd></span>
          <span className="shortcut-label">{isRecording ? "Kaydı durdur" : "Kaydı başlat"}</span>
        </div>
        {isRecording && (
          <div className="shortcut-row">
            <span className="shortcut-keys"><kbd>⌘</kbd><kbd>⇧</kbd><kbd>M</kbd></span>
            <span className="shortcut-label">Mikrofonu sustur/aç</span>
          </div>
        )}
      </div>
    </div>
  );
}
