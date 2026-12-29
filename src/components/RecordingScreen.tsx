import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import type { DragEvent } from "react";
import {
  Mic,
  MicOff,
  Pause,
  Play,
  Square,
  X,
  Radio,
  Sparkles,
  AlertTriangle,
  ShieldCheck,
  Keyboard,
  SlidersHorizontal,
  Upload,
  Globe,
  Monitor,
  FileText,
  CheckSquare,
  RotateCcw,
  Trash2,
  Wand2,
} from "lucide-react";
import { useRecording } from "../hooks/useRecording";
import { getLocalizedProviderDisplayName, useI18n } from "../i18n";
import { getProviderPreset } from "../services/providers";
import {
  isChatProviderReady,
  isTranscriptionProviderReady,
} from "../services/settingsApi";
import { localProviderNeedsChatModel } from "../services/config";
import { pickAudioFile } from "../services/dialog";
import {
  findOrphanedRecordings,
  discardOrphanedRecording,
} from "../services/recovery";
import { isMacPlatform } from "../utils/path";
import { BookmarkBar } from "./BookmarkBar";
import type {
  AppConfig,
  DetectedMeeting,
  MeetingType,
  OrphanedRecording,
  RecordingBookmark,
  SavedNote,
} from "../types";

const AUDIO_FILE_EXT_RE = /\.(wav|mp3|m4a|ogg|webm|flac|aac|mp4|opus)$/i;

const BUILTIN_MEETING_TYPE_KEYS: Array<
  | "general"
  | "detailed"
  | "keypoints"
  | "standup"
  | "planning"
  | "retrospective"
  | "one-on-one"
  | "client-call"
  | "tech-review"
> = [
  "general",
  "detailed",
  "keypoints",
  "standup",
  "planning",
  "retrospective",
  "one-on-one",
  "client-call",
  "tech-review",
];

const WAVEFORM_BAR_COUNT = 24;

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
  onImportAudioFiles?: (
    paths: string[],
    title: string,
    meetingType: MeetingType
  ) => void;
  recentNotes?: SavedNote[];
  openTaskCount?: number;
  onSelectNote?: (note: SavedNote) => void;
  onOpenActions?: () => void;
  onOpenOnboarding?: () => void;
  onNotify?: (message: string, tone?: "info" | "success" | "error") => void;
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
  onImportAudioFiles,
  recentNotes = [],
  openTaskCount = 0,
  onSelectNote,
  onOpenActions,
  onOpenOnboarding,
  onNotify,
}: Props) {
  const { lang, t } = useI18n(config.uiLanguage);
  const {
    isRecording,
    isPaused,
    formattedTime,
    meetingTitle,
    error,
    micMuted,
    bgTranscribed,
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
  const [orphaned, setOrphaned] = useState<OrphanedRecording[]>([]);
  const [dropActive, setDropActive] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);

  const hasManualMeetingTypeRef = useRef(false);
  const emptyWarningTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const confirmCancelTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dragDepthRef = useRef(0);

  const isMac = isMacPlatform();
  const chatPreset = getProviderPreset(config.providerId ?? "openai");
  const txPreset = config.useSeparateTranscriptionProvider
    ? getProviderPreset(config.transcriptionProviderId ?? "local-whisper")
    : chatPreset;

  const missingLocalChatModel = localProviderNeedsChatModel(config);
  const chatReady = isChatProviderReady(config) && !missingLocalChatModel;
  const txReady = isTranscriptionProviderReady(config);
  const isOfflineMode = Boolean(
    chatPreset?.isLocal && (!txPreset || txPreset.isLocal) && chatReady && txReady
  );

  const meetingTypes = useMemo(() => {
    const builtins = BUILTIN_MEETING_TYPE_KEYS.map((key) => ({
      value: key as MeetingType,
      label: t.recording.meetingTypes[key],
    }));
    const custom = (config.customTemplates ?? []).map((tpl) => ({
      value: tpl.id as MeetingType,
      label: tpl.name,
    }));
    return [...builtins, ...custom];
  }, [config.customTemplates, t.recording.meetingTypes]);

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
    window.dispatchEvent(
      new CustomEvent("recording-meta", {
        detail: { isRecording, isPaused, formattedTime },
      })
    );
  }, [isRecording, isPaused, formattedTime]);

  useEffect(() => {
    if (isRecording || !recordingsDir) return;
    let cancelled = false;
    findOrphanedRecordings(recordingsDir)
      .then((found) => {
        if (!cancelled) setOrphaned(Array.isArray(found) ? found : []);
      })
      .catch(() => {
        if (!cancelled) setOrphaned([]);
      });
    return () => {
      cancelled = true;
    };
  }, [recordingsDir, isRecording]);

  useEffect(() => {
    if (!hasManualMeetingTypeRef.current && !isRecording) {
      setMeetingType(config.defaultMeetingType ?? "general");
    }
  }, [config.defaultMeetingType, isRecording]);

  useEffect(() => {
    if (isRecording && !isPaused) {
      setWavePhase((p) => (p + 1) % 10000);
    }
  }, [audioLevels.peak, isRecording, isPaused]);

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
    onNotify?.(t.recording.recordingCancelled, "info");
  }, [
    confirmCancel,
    cancelRecording,
    config.defaultMeetingType,
    onNotify,
    t.recording.recordingCancelled,
  ]);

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
      onNotify?.(t.recording.bookmarkAdded, "info");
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
    onNotify,
    t.recording.bookmarkAdded,
  ]);

  const handleImportAudioClick = useCallback(async () => {
    if (!onImportAudioFiles) return;
    setImportError(null);
    try {
      const selected = await pickAudioFile();
      if (selected) {
        onImportAudioFiles([selected], meetingTitle.trim(), meetingType);
      }
    } catch {
      setImportError(t.recording.audioSelectError);
    }
  }, [
    onImportAudioFiles,
    meetingTitle,
    meetingType,
    t.recording.audioSelectError,
  ]);

  const handleRecoverOrphaned = useCallback(
    (rec: OrphanedRecording) => {
      const title =
        rec.name || meetingTitle.trim() || t.recording.recoveredMeetingDefault;
      setOrphaned((prev) => prev.filter((item) => item.dirPath !== rec.dirPath));
      onRecordingStopped(rec.chunks, title, new Map(), meetingType, []);
    },
    [
      onRecordingStopped,
      meetingTitle,
      meetingType,
      t.recording.recoveredMeetingDefault,
    ]
  );

  const handleDiscardOrphaned = useCallback(
    async (rec: OrphanedRecording) => {
      setOrphaned((prev) => prev.filter((item) => item.dirPath !== rec.dirPath));
      try {
        await discardOrphanedRecording(rec);
        onNotify?.(t.recording.orphanedDeleted, "info");
      } catch {
        setOrphaned((prev) =>
          prev.some((item) => item.dirPath === rec.dirPath)
            ? prev
            : [rec, ...prev]
        );
        onNotify?.(t.recording.orphanedDeleteFailed, "error");
      }
    },
    [onNotify, t.recording.orphanedDeleted, t.recording.orphanedDeleteFailed]
  );

  const handleDragEnter = useCallback(
    (e: DragEvent<HTMLDivElement>) => {
      if (isRecording || !onImportAudioFiles) return;
      e.preventDefault();
      dragDepthRef.current += 1;
      setDropActive(true);
    },
    [isRecording, onImportAudioFiles]
  );

  const handleDragOver = useCallback(
    (e: DragEvent<HTMLDivElement>) => {
      if (isRecording || !onImportAudioFiles) return;
      e.preventDefault();
    },
    [isRecording, onImportAudioFiles]
  );

  const handleDragLeave = useCallback(
    (e: DragEvent<HTMLDivElement>) => {
      if (isRecording || !onImportAudioFiles) return;
      e.preventDefault();
      dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
      if (dragDepthRef.current === 0) {
        setDropActive(false);
      }
    },
    [isRecording, onImportAudioFiles]
  );

  const handleDrop = useCallback(
    (e: DragEvent<HTMLDivElement>) => {
      if (isRecording || !onImportAudioFiles) return;
      e.preventDefault();
      dragDepthRef.current = 0;
      setDropActive(false);
      setImportError(null);

      const files = Array.from(e.dataTransfer?.files ?? []);
      if (files.length === 0) return;

      const paths = files
        .map((file) => (file as File & { path?: string }).path)
        .filter(
          (p): p is string =>
            typeof p === "string" && p.length > 0 && AUDIO_FILE_EXT_RE.test(p)
        );

      if (paths.length > 0) {
        onImportAudioFiles(paths, meetingTitle.trim(), meetingType);
      } else {
        setImportError(t.recording.dropPathError);
      }
    },
    [
      isRecording,
      onImportAudioFiles,
      meetingTitle,
      meetingType,
      t.recording.dropPathError,
    ]
  );

  const localizedChatProviderName = chatPreset
    ? getLocalizedProviderDisplayName(chatPreset.id, chatPreset.displayName, lang)
    : t.recording.selectedProviderFallback;

  const warningMessage = missingLocalChatModel
    ? t.recording.warnNoLocalModel
    : !chatReady
    ? t.recording.warnNoApiKey
    : !txReady
      ? config.useSeparateTranscriptionProvider
        ? t.recording.warnTxNotReady
        : t.recording.warnNoTxSupport(localizedChatProviderName)
      : null;

  const peakLevel = Math.max(0, Math.min(100, audioLevels.peak));
  const systemLevel = Math.round(Math.max(0, Math.min(100, audioLevels.system)));
  const micLevel = micMuted
    ? 0
    : Math.round(Math.max(0, Math.min(100, audioLevels.mic)));

  const hasBanners =
    (!isRecording &&
      (isOfflineMode ||
        warningMessage ||
        visibleMeetings.length > 0 ||
        orphaned.length > 0)) ||
    Boolean(error) ||
    Boolean(importError) ||
    emptyWarning;

  const visibleRecentNotes = recentNotes.slice(0, 3);
  const showQuickStrip =
    !isRecording && (visibleRecentNotes.length > 0 || openTaskCount > 0);

  return (
    <div
      className={`screen recording-screen ${dropActive ? "dropzone-active" : ""}`}
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      <header className="capture-header">
        <div className="capture-brand-row">
          <span className="capture-brand-mark" aria-hidden="true">
            <Sparkles size={15} strokeWidth={1.75} aria-hidden={true} />
          </span>
          <h1>MeetBrief</h1>
        </div>
        {!isRecording && (
          <p className="capture-subtitle">
            {t.recording.subtitle}
          </p>
        )}
      </header>

      {hasBanners && (
        <div className="capture-banners">
          {!isRecording && isOfflineMode && (
            <div className="offline-mode-pill" role="status">
              <ShieldCheck size={14} strokeWidth={1.75} aria-hidden={true} />
              <span>{t.recording.offlineReady}</span>
            </div>
          )}

          {!isRecording &&
            orphaned.map((rec) => (
              <div key={rec.dirPath} className="recovery-card" role="status">
                <div className="recovery-card-content">
                  <RotateCcw
                    size={16}
                    strokeWidth={1.75}
                    className="recovery-card-icon"
                    aria-hidden="true"
                  />
                  <div className="recovery-card-text">
                    <strong>{t.recording.orphanedFound}</strong>
                    <span>
                      {rec.name || t.recording.unnamedRecording} ·{" "}
                      {t.recording.audioChunksCount(rec.chunks.length)}
                    </span>
                  </div>
                </div>
                <div className="recovery-card-actions">
                  <button
                    type="button"
                    className="capture-btn-action capture-btn-action-primary"
                    onClick={() => handleRecoverOrphaned(rec)}
                  >
                    {t.recording.recoverAndProcess}
                  </button>
                  <button
                    type="button"
                    className="capture-btn-action"
                    onClick={() => handleDiscardOrphaned(rec)}
                  >
                    <Trash2 size={13} strokeWidth={1.75} aria-hidden="true" />
                    <span>{t.common.delete}</span>
                  </button>
                </div>
              </div>
            ))}

          {!isRecording && warningMessage && (
            <div className="config-warning-banner" role="alert">
              <div className="config-warning-content">
                <AlertTriangle
                  size={16}
                  strokeWidth={1.75}
                  className="config-warning-icon"
                  aria-hidden={true}
                />
                <span>{warningMessage}</span>
              </div>
              <div className="config-warning-actions">
                {onOpenOnboarding && (
                  <button
                    type="button"
                    className="btn-warning-link"
                    onClick={onOpenOnboarding}
                  >
                    <Wand2 size={13} strokeWidth={1.75} aria-hidden="true" />
                    <span>{t.recording.setupBtn}</span>
                  </button>
                )}
                {onOpenSettings && (
                  <button
                    type="button"
                    className="btn-warning-link"
                    onClick={onOpenSettings}
                  >
                    <SlidersHorizontal
                      size={13}
                      strokeWidth={1.75}
                      aria-hidden={true}
                    />
                    <span>{t.recording.goToSettings}</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {!isRecording && visibleMeetings.length > 0 && (
            <div className="meeting-detect-banner" role="status">
              <div className="meeting-detect-content">
                <Radio
                  size={16}
                  strokeWidth={1.75}
                  className="meeting-detect-icon"
                  aria-hidden={true}
                />
                <div className="meeting-detect-text">
                  <span>
                    {t.recording.meetingsDetected(
                      visibleMeetings.map((m) => m.app_name).join(", ")
                    )}
                  </span>
                  <div className="meeting-source-tags">
                    {visibleMeetings.map((m) =>
                      m.source === "browser" ? (
                        <span key={m.app_id} className="meeting-source-tag">
                          <Globe size={11} strokeWidth={1.75} aria-hidden="true" />
                          <span>{t.recording.sourceBrowser}</span>
                        </span>
                      ) : m.source === "desktop" ? (
                        <span key={m.app_id} className="meeting-source-tag">
                          <Monitor size={11} strokeWidth={1.75} aria-hidden="true" />
                          <span>{t.recording.sourceDesktop}</span>
                        </span>
                      ) : null
                    )}
                  </div>
                </div>
              </div>
              <div className="meeting-detect-actions">
                <button
                  type="button"
                  className="capture-btn-action capture-btn-action-primary"
                  onClick={startRecording}
                >
                  {t.recording.startRecording}
                </button>
                <button
                  type="button"
                  className="capture-btn-icon-dismiss"
                  onClick={() =>
                    setDismissedMeetingIds((prev) => [
                      ...prev,
                      ...visibleMeetings.map((m) => m.app_id),
                    ])
                  }
                  aria-label={t.recording.dismissMeetingBannerAria}
                >
                  <X size={15} strokeWidth={1.75} aria-hidden={true} />
                </button>
              </div>
            </div>
          )}

          {error && (
            <div className="capture-alert" role="alert">
              <div className="capture-alert-content">
                <AlertTriangle
                  size={16}
                  strokeWidth={1.75}
                  className="capture-alert-icon"
                  aria-hidden={true}
                />
                <p>{t.recording.errorPrefix(error)}</p>
              </div>
            </div>
          )}

          {importError && (
            <div className="capture-alert" role="alert">
              <div className="capture-alert-content">
                <AlertTriangle
                  size={16}
                  strokeWidth={1.75}
                  className="capture-alert-icon"
                  aria-hidden="true"
                />
                <p>{importError}</p>
              </div>
            </div>
          )}

          {emptyWarning && (
            <div className="capture-alert" role="alert">
              <div className="capture-alert-content">
                <AlertTriangle
                  size={16}
                  strokeWidth={1.75}
                  className="capture-alert-icon"
                  aria-hidden={true}
                />
                <p>
                  {t.recording.emptyAudioWarning}
                </p>
              </div>
            </div>
          )}
        </div>
      )}

      {!isRecording ? (
        <div className="recording-idle">
          <div className="meeting-title-field">
            <input
              type="text"
              placeholder={t.recording.meetingTitlePlaceholder}
              value={meetingTitle}
              onChange={(e) => setMeetingTitle(e.target.value)}
              className="meeting-title-input"
              aria-label={t.recording.meetingTitleAria}
            />
          </div>

          <div className="meeting-type-group">
            <span className="meeting-type-caption">{t.recording.templateCaption}</span>
            <div className="meeting-type-selector">
              {meetingTypes.map((mt) => (
                <button
                  key={mt.value}
                  type="button"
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
          </div>

          <div className="record-ring-stage">
            <div className="record-ring-halo">
              <button
                type="button"
                onClick={startRecording}
                className="btn-record"
                aria-label={t.recording.startRecordingAria}
              >
                <Mic size={30} strokeWidth={1.75} aria-hidden={true} />
                <span className="btn-record-label">{t.recording.startRecording}</span>
              </button>
            </div>
          </div>

          {onImportAudioFiles && (
            <button
              type="button"
              className="btn-import-audio"
              onClick={handleImportAudioClick}
            >
              <Upload size={14} strokeWidth={1.75} aria-hidden="true" />
              <span>{t.recording.importAudioBtn}</span>
            </button>
          )}

          <p
            className="recording-consent-note"
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              gap: "6px",
              margin: "4px 0 0",
              maxWidth: "460px",
              textAlign: "center",
              fontSize: "12px",
              lineHeight: 1.45,
              color: "var(--text-tertiary)",
            }}
          >
            <ShieldCheck
              size={13}
              strokeWidth={1.75}
              style={{ flexShrink: 0 }}
              aria-hidden={true}
            />
            <span>
              {t.recording.consentReminder}
            </span>
          </p>
        </div>
      ) : (
        <div className="recording-active">
          <div className="recording-console">
            <div className="recording-status-row">
              <div
                className={`recording-indicator ${isPaused ? "paused" : ""}`}
                role="status"
              >
                <span className="recording-dot" aria-hidden="true" />
                <span>
                  {isPaused ? t.recording.statusPaused : t.recording.statusRecording}
                </span>
              </div>

              {bgTranscribed > 0 && (
                <div className="bg-status" role="status">
                  <span className="bg-status-dot" aria-hidden="true" />
                  <span>{t.recording.chunksProcessed(bgTranscribed)}</span>
                </div>
              )}
            </div>

            {meetingTitle.trim() && (
              <p className="capture-active-title">{meetingTitle.trim()}</p>
            )}

            <div className="timer" aria-live="off" aria-label={t.recording.recordingDurationAria}>
              {formattedTime}
            </div>

            <div
              className={`waveform ${isPaused ? "paused" : ""}`}
              aria-hidden="true"
            >
              {Array.from({ length: WAVEFORM_BAR_COUNT }).map((_, i) => {
                // Symmetric distance from center for crisp mirrored bell envelope
                const center = (WAVEFORM_BAR_COUNT - 1) / 2;
                const distFromCenter = Math.abs(i - center);
                const normalized = distFromCenter / center;
                const envelope = Math.cos(normalized * (Math.PI / 2)) ** 0.85;
                const shimmer =
                  Math.sin(distFromCenter * 0.95 + wavePhase * 0.45) * 0.24 + 0.76;
                const height = isPaused
                  ? 4
                  : Math.max(4, (peakLevel / 100) * 44 * envelope * shimmer);
                return (
                  <div
                    key={i}
                    className="waveform-bar-live"
                    style={{ height: `${height}px` }}
                  />
                );
              })}
            </div>

            <div className="dual-level-meters" aria-label={t.recording.audioLevelsAria}>
              {useLoopback && (
                <div className="level-meter-row">
                  <span className="level-meter-label">
                    <Radio size={13} strokeWidth={1.75} aria-hidden={true} />
                    <span>{t.recording.systemAudio}</span>
                  </span>
                  <div
                    className="level-meter-track"
                    role="meter"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={systemLevel}
                    aria-label={t.recording.systemAudioLevelAria}
                  >
                    <div className="level-meter-ticks" aria-hidden="true">
                      <span />
                      <span />
                      <span />
                    </div>
                    <div
                      className="level-meter-fill level-meter-fill-sys"
                      style={{ width: `${systemLevel}%` }}
                    />
                  </div>
                  <span className="level-meter-value">{systemLevel}%</span>
                </div>
              )}
              <div className="level-meter-row">
                <span className="level-meter-label">
                  {micMuted ? (
                    <MicOff size={13} strokeWidth={1.75} aria-hidden={true} />
                  ) : (
                    <Mic size={13} strokeWidth={1.75} aria-hidden={true} />
                  )}
                  <span>{t.recording.microphone}</span>
                </span>
                <div
                  className="level-meter-track"
                  role="meter"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={micLevel}
                  aria-label={t.recording.micLevelAria}
                >
                  <div className="level-meter-ticks" aria-hidden="true">
                    <span />
                    <span />
                    <span />
                  </div>
                  <div
                    className={`level-meter-fill level-meter-fill-mic ${micMuted ? "muted" : ""}`}
                    style={{ width: `${micLevel}%` }}
                  />
                </div>
                <span className={`level-meter-value ${micMuted ? "muted" : ""}`}>
                  {micMuted ? t.recording.micOff : `${micLevel}%`}
                </span>
              </div>
            </div>

            <div className="recording-controls">
              <button
                type="button"
                onClick={togglePause}
                className={`btn-pause ${isPaused ? "paused" : ""}`}
                aria-label={isPaused ? t.recording.resumeAria : t.recording.pauseAria}
                aria-pressed={isPaused}
              >
                {isPaused ? (
                  <>
                    <Play size={15} strokeWidth={1.75} aria-hidden={true} />
                    <span>{t.recording.resumeBtn}</span>
                  </>
                ) : (
                  <>
                    <Pause size={15} strokeWidth={1.75} aria-hidden={true} />
                    <span>{t.recording.pauseBtn}</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={toggleMicMute}
                className={`btn-mute ${micMuted ? "muted" : ""}`}
                aria-label={micMuted ? t.recording.unmuteAria : t.recording.muteAria}
                aria-pressed={micMuted}
              >
                {micMuted ? (
                  <>
                    <MicOff size={15} strokeWidth={1.75} aria-hidden={true} />
                    <span>{t.recording.micMutedBtn}</span>
                  </>
                ) : (
                  <>
                    <Mic size={15} strokeWidth={1.75} aria-hidden={true} />
                    <span>{t.recording.micActiveBtn}</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={handleStop}
                className="btn-stop"
                aria-label={t.recording.stopAria}
              >
                <Square size={14} strokeWidth={1.75} aria-hidden={true} />
                <span>{t.recording.stopBtn}</span>
              </button>
            </div>
          </div>

          <BookmarkBar
            bookmarks={bookmarks}
            currentFormattedTime={formattedTime}
            onAdd={addBookmark}
            onRemove={removeBookmark}
            onUpdateText={updateBookmarkText}
          />

          <button
            type="button"
            onClick={handleCancel}
            className={`btn-cancel ${confirmCancel ? "confirming" : ""}`}
            aria-label={t.recording.cancelAria}
          >
            <X size={14} strokeWidth={1.75} aria-hidden={true} />
            <span>
              {confirmCancel ? t.recording.cancelConfirm : t.recording.cancelBtn}
            </span>
          </button>
        </div>
      )}

      {showQuickStrip && (
        <div className="studio-quick-strip" aria-label={t.recording.quickStripAria}>
          {visibleRecentNotes.map((note) => (
            <button
              key={note.path}
              type="button"
              className="quick-note-pill"
              onClick={() => onSelectNote?.(note)}
              disabled={!onSelectNote}
              title={note.title}
            >
              <FileText size={13} strokeWidth={1.75} aria-hidden="true" />
              <span className="quick-note-title">{note.title}</span>
            </button>
          ))}
          {openTaskCount > 0 && (
            <button
              type="button"
              className="quick-tasks-pill"
              onClick={() => onOpenActions?.()}
              disabled={!onOpenActions}
            >
              <CheckSquare size={13} strokeWidth={1.75} aria-hidden="true" />
              <span>{t.recording.openTaskCountLabel(openTaskCount)}</span>
            </button>
          )}
        </div>
      )}

      <div className="shortcuts-panel" aria-label={t.recording.shortcutsAria}>
        <span className="shortcuts-title">
          <Keyboard size={13} strokeWidth={1.75} aria-hidden={true} />
          <span>{t.recording.shortcutsTitle}</span>
        </span>
        <div className="shortcut-row">
          <span className="shortcut-keys">
            {isMac ? (
              <>
                <kbd>⌘</kbd>
                <kbd>⇧</kbd>
                <kbd>R</kbd>
              </>
            ) : (
              <>
                <kbd>Ctrl</kbd>
                <kbd>Shift</kbd>
                <kbd>R</kbd>
              </>
            )}
          </span>
          <span className="shortcut-label">
            {isRecording ? t.recording.shortcutStop : t.recording.shortcutStart}
          </span>
        </div>
        {isRecording && (
          <>
            <div className="shortcut-row">
              <span className="shortcut-keys">
                {isMac ? (
                  <>
                    <kbd>⌘</kbd>
                    <kbd>⇧</kbd>
                    <kbd>P</kbd>
                  </>
                ) : (
                  <>
                    <kbd>Ctrl</kbd>
                    <kbd>Shift</kbd>
                    <kbd>P</kbd>
                  </>
                )}
              </span>
              <span className="shortcut-label">{t.recording.shortcutPause}</span>
            </div>
            <div className="shortcut-row">
              <span className="shortcut-keys">
                {isMac ? (
                  <>
                    <kbd>⌘</kbd>
                    <kbd>⇧</kbd>
                    <kbd>M</kbd>
                  </>
                ) : (
                  <>
                    <kbd>Ctrl</kbd>
                    <kbd>Shift</kbd>
                    <kbd>M</kbd>
                  </>
                )}
              </span>
              <span className="shortcut-label">{t.recording.shortcutMute}</span>
            </div>
            <div className="shortcut-row">
              <span className="shortcut-keys">
                {isMac ? (
                  <>
                    <kbd>⌘</kbd>
                    <kbd>⇧</kbd>
                    <kbd>B</kbd>
                  </>
                ) : (
                  <>
                    <kbd>Ctrl</kbd>
                    <kbd>Shift</kbd>
                    <kbd>B</kbd>
                  </>
                )}
              </span>
              <span className="shortcut-label">{t.recording.shortcutBookmark}</span>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
