import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Cpu,
  Download,
  HardDrive,
  Loader2,
  MemoryStick,
  Play,
  RefreshCw,
  Sparkles,
  Square,
  Terminal,
  Zap,
} from "lucide-react";
import type {
  HardwareProfile,
  LocalModelRecommendation,
  LocalWhisperProgress,
  LocalWhisperStatus,
  UiLanguage,
} from "../types";
import { useI18n } from "../i18n";
import {
  getLocalWhisperStatus,
  inspectLocalHardware,
  installLocalWhisperModel,
  isLocalWhisperAvailable,
  startLocalWhisper,
  stopLocalWhisper,
  subscribeLocalWhisperProgress,
} from "../services/localWhisper";

const DEFAULT_VISIBLE_MODELS = 4;

export interface LocalWhisperSetupCardProps {
  lang?: UiLanguage;
  activeTranscriptionProviderId?: string;
  activeTranscriptionModel?: string;
  onConfigured: (payload: {
    baseUrl: string;
    model: string;
    status: LocalWhisperStatus;
    action: "installed" | "started";
  }) => void | Promise<void>;
  onStopped?: (status: LocalWhisperStatus) => void;
  onNotify?: (message: string, tone?: "info" | "success" | "error") => void;
}

function formatSize(mb: number): string {
  if (mb >= 1000) {
    return `${(mb / 1000).toFixed(1)} GB`;
  }
  return `${Math.round(mb)} MB`;
}

function formatGb(gb: number): string {
  if (!Number.isFinite(gb) || gb <= 0) return "0 GB";
  return gb >= 10 ? `${Math.round(gb)} GB` : `${gb.toFixed(1)} GB`;
}

function getPythonInstallCommand(os?: string): string {
  const normalized = (os ?? "").toLowerCase();
  if (normalized.includes("mac") || normalized.includes("darwin")) {
    return "brew install python@3.12";
  }
  if (normalized.includes("linux")) {
    return "sudo apt install python3 python3-venv";
  }
  return "winget install Python.Python.3.12";
}

function shortGpuLabel(hw: HardwareProfile, appleLabel: string, cpuOnlyLabel: string): string {
  if (hw.gpuVendor === "apple" || hw.hasMetal) {
    if (hw.gpuVramGb && hw.gpuVramGb > 0) {
      return `${appleLabel} · ${formatGb(hw.gpuVramGb)}`;
    }
    return appleLabel;
  }
  if (hw.gpuName && hw.gpuName.trim()) {
    const cleaned = hw.gpuName
      .replace(/NVIDIA\s+GeForce\s+/i, "")
      .replace(/NVIDIA\s+/i, "")
      .trim();
    if (hw.gpuVramGb && hw.gpuVramGb > 0) {
      return `${cleaned} · ${Math.round(hw.gpuVramGb)} GB VRAM`;
    }
    return cleaned;
  }
  return cpuOnlyLabel;
}

function extractErrorMessage(err: unknown): string {
  if (err instanceof Error) return err.message;
  if (typeof err === "string") return err;
  return String(err);
}

export function LocalWhisperSetupCard({
  lang: propLang,
  onConfigured,
  onStopped,
  onNotify,
}: LocalWhisperSetupCardProps) {
  const { t } = useI18n(propLang);
  const copy = t.settings.localWhisper;
  const available = isLocalWhisperAvailable();

  const [hardware, setHardware] = useState<HardwareProfile | null>(null);
  const [status, setStatus] = useState<LocalWhisperStatus | null>(null);
  const [loading, setLoading] = useState(available);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busyModelId, setBusyModelId] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<"install" | "start" | "stop" | null>(
    null
  );
  const [progress, setProgress] = useState<LocalWhisperProgress | null>(null);
  const [opError, setOpError] = useState<string | null>(null);
  const [pythonMissingError, setPythonMissingError] = useState(false);
  const [showAllModels, setShowAllModels] = useState(false);
  const [copiedCmd, setCopiedCmd] = useState(false);
  const [justConfiguredModel, setJustConfiguredModel] = useState<string | null>(
    null
  );

  const mountedRef = useRef(true);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const loadSnapshot = useCallback(async () => {
    if (!isLocalWhisperAvailable()) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setLoadError(null);
    try {
      const [hw, st] = await Promise.all([
        inspectLocalHardware(),
        getLocalWhisperStatus(),
      ]);
      if (!mountedRef.current) return;
      setHardware(hw);
      setStatus(st);
      if (hw?.pythonAvailable || st?.pythonAvailable || st?.running) {
        setPythonMissingError(false);
      }
      if (st?.error === "PYTHON_NOT_FOUND") {
        setPythonMissingError(true);
      }
      if (!hw && !st) {
        setLoadError(copy.loadError);
      }
    } catch {
      if (!mountedRef.current) return;
      setLoadError(copy.loadError);
    } finally {
      if (mountedRef.current) {
        setLoading(false);
      }
    }
  }, [copy.loadError]);

  useEffect(() => {
    mountedRef.current = true;
    void loadSnapshot();

    let unlisten: (() => void) | null = null;
    let cancelled = false;
    void subscribeLocalWhisperProgress((evt) => {
      if (!mountedRef.current) return;
      setProgress(evt);
      if (evt.stage === "error" && evt.detail?.includes("PYTHON_NOT_FOUND")) {
        setPythonMissingError(true);
      }
    }).then((fn) => {
      if (cancelled) {
        fn();
      } else {
        unlisten = fn;
      }
    });

    return () => {
      mountedRef.current = false;
      cancelled = true;
      if (unlisten) unlisten();
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, [loadSnapshot]);

  const installedSet = useMemo(() => {
    const set = new Set<string>(
      Array.isArray(status?.installedModels) ? status.installedModels : []
    );
    const recs = Array.isArray(hardware?.recommendations)
      ? hardware.recommendations
      : [];
    for (const rec of recs) {
      if (rec.installed) set.add(rec.id);
    }
    return set;
  }, [hardware, status]);

  const visibleModels = useMemo(() => {
    const list = Array.isArray(hardware?.recommendations)
      ? hardware.recommendations
      : [];
    if (showAllModels || list.length <= DEFAULT_VISIBLE_MODELS) {
      return list;
    }
    const top = list.slice(0, DEFAULT_VISIBLE_MODELS);
    const activeId = status?.activeModel;
    if (activeId && !top.some((m) => m.id === activeId)) {
      const activeRec = list.find((m) => m.id === activeId);
      if (activeRec) {
        return [...top.slice(0, DEFAULT_VISIBLE_MODELS - 1), activeRec];
      }
    }
    return top;
  }, [hardware, showAllModels, status?.activeModel]);

  const isBusy = busyAction !== null;
  const totalModels = Array.isArray(hardware?.recommendations)
    ? hardware.recommendations.length
    : 0;
  const hasHiddenModels = totalModels > DEFAULT_VISIBLE_MODELS;
  const showPythonGuide =
    pythonMissingError ||
    status?.error === "PYTHON_NOT_FOUND" ||
    (hardware !== null && !hardware.pythonAvailable && !status?.running);
  const pythonInstallCmd = getPythonInstallCommand(hardware?.os);

  function getSpeedLabel(tier: string): string {
    switch (tier) {
      case "ultra-fast":
        return copy.speedUltraFast;
      case "fast":
        return copy.speedFast;
      case "balanced":
        return copy.speedBalanced;
      case "accurate":
        return copy.speedAccurate;
      default:
        return tier;
    }
  }

  function getQualityLabel(tier: string): string {
    switch (tier) {
      case "basic":
        return copy.qualityBasic;
      case "good":
        return copy.qualityGood;
      case "great":
        return copy.qualityGreat;
      case "best":
        return copy.qualityBest;
      default:
        return tier;
    }
  }

  function getTierLabel(tier: string): string {
    switch (tier) {
      case "recommended":
        return copy.tierRecommended;
      case "compatible":
        return copy.tierCompatible;
      case "heavy":
        return copy.tierHeavy;
      case "unsupported":
        return copy.tierUnsupported;
      default:
        return tier;
    }
  }

  async function handleCopyPythonCommand() {
    try {
      await navigator.clipboard.writeText(pythonInstallCmd);
      setCopiedCmd(true);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => {
        if (mountedRef.current) setCopiedCmd(false);
      }, 2000);
    } catch {
      // ignore clipboard denial in sandboxed environments
    }
  }

  async function handleActivateModel(rec: LocalModelRecommendation) {
    if (isBusy) return;
    const alreadyInstalled = installedSet.has(rec.id) || rec.installed;
    const canFastStart = Boolean(status?.venvReady && alreadyInstalled);
    const mode: "start" | "install" = canFastStart ? "start" : "install";

    setOpError(null);
    setPythonMissingError(false);
    setJustConfiguredModel(null);
    setBusyModelId(rec.id);
    setBusyAction(mode);
    setProgress({
      modelId: rec.id,
      stage: mode === "start" ? "starting_server" : "checking",
      percent: mode === "start" ? 60 : 5,
    });

    try {
      const nextStatus =
        mode === "start"
          ? await startLocalWhisper(rec.id)
          : await installLocalWhisperModel(rec.id);
      if (!mountedRef.current) return;
      setStatus(nextStatus);
      setProgress({
        modelId: rec.id,
        stage: "ready",
        percent: 100,
      });
      const resolvedModel = nextStatus.activeModel || rec.id;
      setJustConfiguredModel(resolvedModel);
      await onConfigured({
        baseUrl: nextStatus.baseUrl || "http://127.0.0.1:8000/v1",
        model: resolvedModel,
        status: nextStatus,
        action: mode === "start" ? "started" : "installed",
      });
      // Refresh hardware snapshot so installed badges stay accurate
      const refreshedHw = await inspectLocalHardware();
      if (mountedRef.current && refreshedHw) {
        setHardware(refreshedHw);
      }
    } catch (err) {
      if (!mountedRef.current) return;
      const rawMsg = extractErrorMessage(err);
      if (rawMsg.includes("PYTHON_NOT_FOUND")) {
        setPythonMissingError(true);
        setOpError(null);
      } else {
        const display = rawMsg || copy.installErrorFallback;
        setOpError(display);
        onNotify?.(display, "error");
      }
      setProgress(null);
    } finally {
      if (mountedRef.current) {
        setBusyModelId(null);
        setBusyAction(null);
      }
    }
  }

  async function handleStopServer() {
    if (isBusy) return;
    setOpError(null);
    setJustConfiguredModel(null);
    setBusyAction("stop");
    try {
      const nextStatus = await stopLocalWhisper();
      if (!mountedRef.current) return;
      setStatus(nextStatus);
      setProgress(null);
      onStopped?.(nextStatus);
      onNotify?.(copy.stoppedToast, "info");
    } catch (err) {
      if (!mountedRef.current) return;
      const display = extractErrorMessage(err) || copy.installErrorFallback;
      setOpError(display);
      onNotify?.(display, "error");
    } finally {
      if (mountedRef.current) {
        setBusyAction(null);
      }
    }
  }

  function renderStatusPill() {
    if (isBusy) {
      return (
        <span className="lw-status-pill is-working" role="status">
          <Loader2
            size={12}
            strokeWidth={2}
            className="timeline-spinner"
            aria-hidden="true"
          />
          <span>{copy.statusWorking}</span>
        </span>
      );
    }
    if (status?.running) {
      const activeName = status.activeModel || "whisper";
      return (
        <span className="lw-status-pill is-running" role="status">
          <span className="lw-status-dot" aria-hidden="true" />
          <span>{copy.statusRunning(activeName, status.device)}</span>
        </span>
      );
    }
    if (showPythonGuide) {
      return (
        <span className="lw-status-pill is-warning" role="status">
          <AlertTriangle size={12} strokeWidth={2} aria-hidden="true" />
          <span>{copy.statusPythonRequired}</span>
        </span>
      );
    }
    if (status?.venvReady && installedSet.size > 0) {
      return (
        <span className="lw-status-pill is-ready" role="status">
          <span>{copy.statusReadyToStart}</span>
        </span>
      );
    }
    return (
      <span className="lw-status-pill is-idle" role="status">
        <span>{copy.statusReadyToInstall}</span>
      </span>
    );
  }

  if (!available) {
    return (
      <section
        className="lw-card lw-card-compact"
        aria-label={copy.ariaRegion}
      >
        <div className="lw-header">
          <div className="lw-title-block">
            <span className="lw-icon-badge" aria-hidden="true">
              <Zap size={15} strokeWidth={2} />
            </span>
            <div className="lw-title-text">
              <h3 className="lw-title">{copy.title}</h3>
              <p className="lw-subtitle">{copy.desktopOnlyHint}</p>
            </div>
          </div>
        </div>
      </section>
    );
  }

  const stageText = progress
    ? copy.stages[progress.stage] ?? progress.stage
    : "";
  const clampedPercent = Math.max(
    0,
    Math.min(100, Math.round(progress?.percent ?? 0))
  );

  return (
    <section className="lw-card" aria-label={copy.ariaRegion}>
      <div className="lw-header">
        <div className="lw-title-block">
          <span className="lw-icon-badge" aria-hidden="true">
            <Zap size={16} strokeWidth={2} />
          </span>
          <div className="lw-title-text">
            <div className="lw-title-row">
              <h3 className="lw-title">{copy.title}</h3>
              {renderStatusPill()}
            </div>
            <p className="lw-subtitle">{copy.subtitle}</p>
          </div>
        </div>

        <button
          type="button"
          className="settings-btn-secondary lw-rescan-btn"
          onClick={() => void loadSnapshot()}
          disabled={loading || isBusy}
        >
          <RefreshCw
            size={13}
            strokeWidth={1.85}
            className={loading ? "timeline-spinner" : ""}
            aria-hidden="true"
          />
          <span>{loading ? copy.scanning : copy.rescan}</span>
        </button>
      </div>

      {/* Hardware Summary Strip */}
      {hardware && (
        <div className="lw-hw-strip" aria-label="Hardware profile">
          <div className="lw-hw-chip" title={hardware.cpuName}>
            <Cpu size={13} strokeWidth={1.8} aria-hidden="true" />
            <span className="lw-hw-chip-label">{copy.cpuLabel}</span>
            <strong className="lw-hw-chip-val">
              {copy.coresShort(hardware.cpuCores)}
            </strong>
          </div>

          <div className="lw-hw-chip">
            <MemoryStick size={13} strokeWidth={1.8} aria-hidden="true" />
            <span className="lw-hw-chip-label">{copy.ramLabel}</span>
            <strong className="lw-hw-chip-val">
              {formatGb(hardware.totalRamGb)}
            </strong>
          </div>

          <div
            className={`lw-hw-chip ${hardware.hasCuda || hardware.hasMetal ? "is-accel" : ""}`}
            title={hardware.gpuName || copy.cpuOnly}
          >
            <Sparkles size={13} strokeWidth={1.8} aria-hidden="true" />
            <span className="lw-hw-chip-label">{copy.gpuLabel}</span>
            <strong className="lw-hw-chip-val">
              {shortGpuLabel(hardware, copy.appleSilicon, copy.cpuOnly)}
            </strong>
          </div>

          <div className="lw-hw-chip">
            <HardDrive size={13} strokeWidth={1.8} aria-hidden="true" />
            <span className="lw-hw-chip-label">{copy.diskLabel}</span>
            <strong className="lw-hw-chip-val">
              {copy.freeShort(Math.round(hardware.freeDiskGb))}
            </strong>
          </div>

          <div
            className={`lw-hw-chip ${hardware.pythonAvailable ? "is-ok" : "is-warn"}`}
          >
            <Terminal size={13} strokeWidth={1.8} aria-hidden="true" />
            <strong className="lw-hw-chip-val">
              {hardware.pythonAvailable
                ? copy.pythonReady(hardware.pythonVersion)
                : copy.pythonMissing}
            </strong>
          </div>
        </div>
      )}

      {loading && !hardware && (
        <div className="lw-loading-row" role="status">
          <Loader2
            size={15}
            strokeWidth={2}
            className="timeline-spinner"
            aria-hidden="true"
          />
          <span>{copy.loadingHardware}</span>
        </div>
      )}

      {loadError && !loading && (
        <p className="settings-error" role="alert">
          {loadError}
        </p>
      )}

      {/* Friendly Python Not Found Guidance */}
      {showPythonGuide && (
        <div className="lw-python-card" role="status">
          <div className="lw-python-head">
            <AlertTriangle size={16} strokeWidth={2} aria-hidden="true" />
            <strong>{copy.pythonTitle}</strong>
          </div>
          <p className="lw-python-body">{copy.pythonBody}</p>
          <div className="lw-python-cmd-row">
            <span className="lw-python-cmd-label">{copy.pythonCommandLabel}</span>
            <div className="lw-python-cmd-box">
              <code className="mono">{pythonInstallCmd}</code>
              <button
                type="button"
                className="lw-copy-btn"
                onClick={() => void handleCopyPythonCommand()}
                aria-label={copy.copyCommand}
              >
                {copiedCmd ? (
                  <>
                    <Check size={12} strokeWidth={2.25} aria-hidden="true" />
                    <span>{copy.copied}</span>
                  </>
                ) : (
                  <>
                    <Copy size={12} strokeWidth={1.85} aria-hidden="true" />
                    <span>{copy.copyCommand}</span>
                  </>
                )}
              </button>
            </div>
          </div>
          <div className="lw-python-footer">
            <p className="settings-hint">{copy.pythonDownloadTip}</p>
            <button
              type="button"
              className="settings-btn-secondary"
              onClick={() => void loadSnapshot()}
              disabled={loading}
            >
              <RefreshCw size={13} strokeWidth={1.85} aria-hidden="true" />
              <span>{copy.pythonRecheck}</span>
            </button>
          </div>
        </div>
      )}

      {/* Live Install / Startup Progress */}
      {progress && (busyAction === "install" || busyAction === "start") && (
        <div className="lw-progress-box" aria-live="polite">
          <div className="lw-progress-header">
            <span className="lw-progress-stage">
              <Loader2
                size={13}
                strokeWidth={2}
                className="timeline-spinner"
                aria-hidden="true"
              />
              <span>{stageText}</span>
            </span>
            <span className="lw-progress-pct mono">{clampedPercent}%</span>
          </div>
          <div
            className="lw-progress-track"
            role="progressbar"
            aria-label={copy.ariaProgress}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={clampedPercent}
          >
            <div
              className="lw-progress-fill"
              style={{ width: `${clampedPercent}%` }}
            />
          </div>
          {progress.detail && (
            <p className="lw-progress-detail mono">{progress.detail}</p>
          )}
        </div>
      )}

      {/* Auto-configured confirmation banner */}
      {justConfiguredModel && !isBusy && (
        <div className="lw-success-banner" role="status">
          <Check size={14} strokeWidth={2.5} aria-hidden="true" />
          <span>{copy.configuredNotice(justConfiguredModel)}</span>
        </div>
      )}

      {/* Non-Python error message */}
      {opError && (
        <p className="settings-error" role="alert">
          {opError}
        </p>
      )}

      {/* Hardware-Scored Model Grid */}
      {visibleModels.length > 0 && (
        <div className="lw-models-grid">
          {visibleModels.map((model) => {
            const isRecommended = model.tier === "recommended";
            const isUnsupported = model.tier === "unsupported";
            const isInstalled = installedSet.has(model.id) || model.installed;
            const isActive = Boolean(
              status?.running && status?.activeModel === model.id
            );
            const isThisBusy = busyModelId === model.id;
            const reasonText =
              copy.reasons[model.reasonCode] ?? model.reasonCode;
            const actionLabel = isThisBusy
              ? busyAction === "start"
                ? copy.starting
                : copy.installing
              : isInstalled && status?.running && !isActive
                ? copy.switchAndEnable
                : isInstalled && status?.venvReady
                  ? copy.startAndEnable
                  : copy.installAndEnable;

            return (
              <div
                key={model.id}
                className={[
                  "lw-model-card",
                  isRecommended ? "is-recommended" : "",
                  isActive ? "is-active" : "",
                  isUnsupported ? "is-unsupported" : "",
                ]
                  .filter(Boolean)
                  .join(" ")}
              >
                <div className="lw-model-top">
                  <div className="lw-model-name-wrap">
                    <strong className="lw-model-name">{model.name}</strong>
                    <span className="lw-model-id mono">{model.id}</span>
                  </div>
                  <div className="lw-model-badges">
                    {isActive && (
                      <span className="lw-badge is-active">
                        {copy.activeBadge}
                      </span>
                    )}
                    {!isActive && isInstalled && (
                      <span className="lw-badge is-installed">
                        {copy.installedBadge}
                      </span>
                    )}
                    <span className={`lw-badge is-tier-${model.tier}`}>
                      {getTierLabel(model.tier)}
                    </span>
                  </div>
                </div>

                <p className="lw-model-reason">{reasonText}</p>

                <div className="lw-model-specs">
                  <span className="lw-spec-chip">
                    <span className="lw-spec-k">{copy.sizeLabel}</span>
                    <span className="lw-spec-v mono">
                      {formatSize(model.downloadSizeMb)}
                    </span>
                  </span>
                  <span className="lw-spec-chip">
                    <span className="lw-spec-k">{copy.speedLabel}</span>
                    <span className="lw-spec-v">
                      {getSpeedLabel(model.speedTier)}
                    </span>
                  </span>
                  <span className="lw-spec-chip">
                    <span className="lw-spec-k">{copy.turkishLabel}</span>
                    <span className="lw-spec-v">
                      {getQualityLabel(model.turkishQuality)}
                    </span>
                  </span>
                  <span className="lw-spec-chip">
                    <span className="lw-spec-k">{copy.deviceLabel}</span>
                    <span className="lw-spec-v mono">
                      {model.estimatedDevice}
                    </span>
                  </span>
                </div>

                <div className="lw-model-actions">
                  {isActive ? (
                    <>
                      <span className="lw-active-label">
                        <Check size={14} strokeWidth={2.5} aria-hidden="true" />
                        <span>{copy.activeButton}</span>
                      </span>
                      <button
                        type="button"
                        className="settings-btn-danger lw-stop-btn"
                        onClick={() => void handleStopServer()}
                        disabled={isBusy}
                      >
                        {busyAction === "stop" ? (
                          <Loader2
                            size={13}
                            strokeWidth={2}
                            className="timeline-spinner"
                            aria-hidden="true"
                          />
                        ) : (
                          <Square size={11} fill="currentColor" aria-hidden="true" />
                        )}
                        <span>
                          {busyAction === "stop"
                            ? copy.stopping
                            : copy.stopServer}
                        </span>
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      className={
                        isRecommended ? "lw-btn-primary" : "settings-btn-secondary lw-btn-block"
                      }
                      onClick={() => void handleActivateModel(model)}
                      disabled={isBusy || isUnsupported}
                    >
                      {isThisBusy ? (
                        <Loader2
                          size={14}
                          strokeWidth={2}
                          className="timeline-spinner"
                          aria-hidden="true"
                        />
                      ) : isInstalled && status?.venvReady ? (
                        <Play size={13} strokeWidth={2} aria-hidden="true" />
                      ) : (
                        <Download size={13} strokeWidth={2} aria-hidden="true" />
                      )}
                      <span>{actionLabel}</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {hasHiddenModels && (
        <div className="lw-toggle-wrap">
          <button
            type="button"
            className="lw-toggle-btn"
            onClick={() => setShowAllModels((v) => !v)}
          >
            {showAllModels ? (
              <>
                <ChevronUp size={14} strokeWidth={2} aria-hidden="true" />
                <span>{copy.showFewerModels}</span>
              </>
            ) : (
              <>
                <ChevronDown size={14} strokeWidth={2} aria-hidden="true" />
                <span>{copy.showAllModels(totalModels)}</span>
              </>
            )}
          </button>
        </div>
      )}
    </section>
  );
}
