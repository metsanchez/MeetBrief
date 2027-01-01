import { useState, useEffect, useCallback, useRef } from "react";
import {
  Cloud,
  Cpu,
  Radar,
  Check,
  AlertCircle,
  ArrowRight,
  ArrowLeft,
  X,
  Sun,
  Moon,
  Plug,
  Loader2,
} from "lucide-react";
import type {
  AppConfig,
  DiscoveredLocalServer,
  ThemeMode,
  UiLanguage,
} from "../types";
import {
  getLocalizedProviderDisplayName,
  getLocalizedServerName,
  useI18n,
} from "../i18n";
import {
  scanLocalAiServers,
  fetchProviderModelsDetailed,
} from "../services/localDiscovery";
import {
  applyProviderSelection,
  applyTranscriptionProviderSelection,
  getProviderPreset,
  listTranscriptionProviders,
  normalizeProviderId,
  testSettingsConnection,
  testTranscriptionConnection,
} from "../services/settingsApi";

interface Props {
  open: boolean;
  config: AppConfig;
  onSave: (next: AppConfig) => Promise<boolean> | boolean | void;
  onClose: () => void;
}

type SetupMode = "cloud" | "local";
type WizardStep = 1 | 2 | 3;

const CUSTOM_MODEL_OPTION = "__custom__";

interface CloudChip {
  key: string;
  label: string;
  providerId: string;
  baseUrlOverride?: string;
  modelOverride?: string;
}

const CLOUD_PROVIDERS: CloudChip[] = [
  { key: "openai", label: "OpenAI", providerId: "openai" },
  { key: "groq", label: "Groq", providerId: "groq" },
  { key: "anthropic", label: "Anthropic", providerId: "anthropic" },
  { key: "gemini", label: "Gemini", providerId: "gemini" },
  { key: "deepseek", label: "DeepSeek", providerId: "deepseek" },
  { key: "openrouter", label: "OpenRouter", providerId: "openrouter" },
];

const LOCAL_PROVIDER_IDS: { key: string; providerId: string }[] = [
  { key: "ollama", providerId: "ollama" },
  { key: "lm-studio", providerId: "lm-studio" },
  { key: "local-whisper", providerId: "local-whisper" },
];

function inferInitialMode(config: AppConfig): SetupMode {
  const preset = getProviderPreset(config.providerId ?? "openai");
  return preset?.isLocal ? "local" : "cloud";
}

function inferSelectedChip(config: AppConfig): string {
  const pid = config.providerId ?? "openai";
  if (
    pid === "custom-openai" &&
    config.apiBaseUrl?.toLowerCase().includes("deepseek")
  ) {
    return "deepseek";
  }
  return pid;
}

export function OnboardingModal({ open, config, onSave, onClose }: Props) {
  const [step, setStep] = useState<WizardStep>(1);
  const [mode, setMode] = useState<SetupMode>(() => inferInitialMode(config));
  const [draft, setDraft] = useState<AppConfig>({ ...config });
  const [selectedChip, setSelectedChip] = useState<string>(() =>
    inferSelectedChip(config)
  );
  const [scanning, setScanning] = useState(false);
  const [scanDone, setScanDone] = useState(false);
  const [discovered, setDiscovered] = useState<DiscoveredLocalServer[]>([]);
  const [selectedLocalServerId, setSelectedLocalServerId] = useState<
    string | null
  >(null);
  const [testing, setTesting] = useState(false);
  const [testOk, setTestOk] = useState<boolean | null>(null);
  const [testMessage, setTestMessage] = useState("");
  const [availableModels, setAvailableModels] = useState<string[]>([]);
  const [fetchingModels, setFetchingModels] = useState(false);
  const [modelsHint, setModelsHint] = useState("");
  const [customModelMode, setCustomModelMode] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [txCustomized, setTxCustomized] = useState(false);
  const modelsReqRef = useRef(0);
  const draftRef = useRef(draft);
  draftRef.current = draft;

  const { lang, t } = useI18n(draft.uiLanguage ?? config.uiLanguage);

  const txPresets = listTranscriptionProviders();

  const localProviders = LOCAL_PROVIDER_IDS.map((item) => ({
    ...item,
    label:
      item.providerId === "local-whisper"
        ? t.onboarding.localWhisperChip
        : item.providerId === "lm-studio"
          ? "LM Studio"
          : "Ollama",
  }));

  const stepLabels: { step: WizardStep; label: string }[] = [
    { step: 1, label: t.onboarding.steps[1] },
    { step: 2, label: t.onboarding.steps[2] },
    { step: 3, label: t.onboarding.steps[3] },
  ];

  useEffect(() => {
    if (!open) return;
    setStep(1);
    setMode(inferInitialMode(config));
    setDraft({ ...config });
    setSelectedChip(inferSelectedChip(config));
    setScanning(false);
    setScanDone(false);
    setDiscovered([]);
    setSelectedLocalServerId(null);
    setTesting(false);
    setTestOk(null);
    setTestMessage("");
    setAvailableModels([]);
    setFetchingModels(false);
    setModelsHint("");
    setCustomModelMode(false);
    setSaving(false);
    setSaveError(null);
    setTxCustomized(false);
  }, [open, config]);

  useEffect(() => {
    if (!open) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  const handleSelectCloudChip = useCallback(
    (chip: CloudChip) => {
      setSelectedChip(chip.key);
      setSelectedLocalServerId(null);
      setTestOk(null);
      setTestMessage("");
      setDraft((prev) => {
        const next = applyProviderSelection(prev, chip.providerId);
        if (chip.baseUrlOverride) {
          next.apiBaseUrl = chip.baseUrlOverride;
        }
        if (chip.modelOverride) {
          next.chatModel = chip.modelOverride;
        }
        next.useSeparateTranscriptionProvider = true;
        if (!txCustomized) {
          const chosenPreset = getProviderPreset(chip.providerId);
          if (chosenPreset?.capabilities.transcription) {
            next.transcriptionProviderId = chosenPreset.id;
            next.transcriptionApiKey = next.apiKey ?? "";
            next.transcriptionApiBaseUrl =
              next.apiBaseUrl || chosenPreset.baseUrl;
            next.transcriptionModel =
              chosenPreset.defaultModels.transcription ?? "";
          } else {
            next.transcriptionProviderId = "local-whisper";
            next.transcriptionApiKey = "";
            next.transcriptionApiBaseUrl =
              getProviderPreset("local-whisper")?.baseUrl ||
              "http://localhost:8000/v1";
            next.transcriptionModel = "";
          }
        }
        return next;
      });
    },
    [txCustomized]
  );

  const handleSelectLocalChip = useCallback(
    (item: { key: string; providerId: string }) => {
      setSelectedChip(item.key);
      setSelectedLocalServerId(null);
      setTestOk(null);
      setTestMessage("");
      setDraft((prev) => {
        if (item.providerId === "local-whisper") {
          return applyTranscriptionProviderSelection(
            { ...prev, useSeparateTranscriptionProvider: true },
            "local-whisper"
          );
        }
        const next = applyProviderSelection(prev, item.providerId);
        next.useSeparateTranscriptionProvider = true;
        if (!txCustomized) {
          next.transcriptionProviderId = "local-whisper";
          next.transcriptionApiKey = "";
          next.transcriptionApiBaseUrl =
            getProviderPreset("local-whisper")?.baseUrl ||
            "http://localhost:8000/v1";
          next.transcriptionModel = "";
        }
        return next;
      });
    },
    [txCustomized]
  );

  const handleModeChange = useCallback(
    (nextMode: SetupMode) => {
      setMode(nextMode);
      setTestOk(null);
      setTestMessage("");
      if (nextMode === "local") {
        handleSelectLocalChip(LOCAL_PROVIDER_IDS[0]);
      } else {
        handleSelectCloudChip(CLOUD_PROVIDERS[0]);
      }
    },
    [handleSelectCloudChip, handleSelectLocalChip]
  );

  const handleScanLocal = useCallback(async () => {
    setScanning(true);
    setScanDone(false);
    try {
      const servers = await scanLocalAiServers();
      setDiscovered(servers);
    } catch {
      setDiscovered([]);
    } finally {
      setScanning(false);
      setScanDone(true);
    }
  }, []);

  const handlePickDiscovered = useCallback((server: DiscoveredLocalServer) => {
    setSelectedLocalServerId(server.id);
    setTestOk(null);
    setTestMessage("");
    const firstModel = server.runningModels?.[0] ?? server.models[0];

    setDraft((prev) => {
      if (server.kind === "transcription") {
        return {
          ...prev,
          useSeparateTranscriptionProvider: true,
          transcriptionProviderId: server.providerId,
          transcriptionApiBaseUrl: server.baseUrl,
          transcriptionModel: firstModel || prev.transcriptionModel || "",
        };
      }
      const next = applyProviderSelection(prev, server.providerId);
      next.apiBaseUrl = server.baseUrl;
      if (firstModel) {
        next.chatModel = firstModel;
      }
      return next;
    });
    setSelectedChip(server.providerId);
  }, []);

  const isLocalWhisperOnly =
    mode === "local" && selectedChip === "local-whisper";
  const activePreset = getProviderPreset(
    isLocalWhisperOnly
      ? draft.transcriptionProviderId ?? "local-whisper"
      : draft.providerId ?? "openai"
  );
  const requiresApiKey = activePreset ? activePreset.auth.style !== "none" : true;
  const activeProviderDisplayName = activePreset
    ? getLocalizedProviderDisplayName(
        activePreset.id,
        activePreset.displayName,
        lang
      )
    : draft.providerId ?? "OpenAI";

  const loadOnboardingModels = useCallback(async () => {
    const current = draftRef.current;
    const reqId = ++modelsReqRef.current;
    const providerId = isLocalWhisperOnly
      ? current.transcriptionProviderId ?? "local-whisper"
      : current.providerId ?? "openai";
    const apiBaseUrl = isLocalWhisperOnly
      ? current.transcriptionApiBaseUrl
      : current.apiBaseUrl;
    const apiKey = isLocalWhisperOnly
      ? current.transcriptionApiKey ?? ""
      : current.apiKey;
    const role = isLocalWhisperOnly ? "transcription" : "chat";

    setFetchingModels(true);
    try {
      const result = await fetchProviderModelsDetailed({
        providerId,
        apiKey,
        apiBaseUrl,
        role,
      });
      if (reqId !== modelsReqRef.current) return;
      if (result.models.length === 0) {
        setAvailableModels([]);
        setModelsHint(result.error || "");
        return;
      }
      setAvailableModels(result.models);
      setCustomModelMode(false);
      const best = result.models[0];
      const existing = (
        isLocalWhisperOnly ? current.transcriptionModel : current.chatModel
      )?.trim();
      if (!existing || !result.models.includes(existing)) {
        setDraft((prev) =>
          isLocalWhisperOnly
            ? { ...prev, transcriptionModel: best }
            : { ...prev, chatModel: best }
        );
        setModelsHint(
          existing
            ? t.onboarding.modelAutoReplaced(existing, best)
            : t.onboarding.modelsLoadedSimple(result.models.length)
        );
      } else {
        setModelsHint(t.onboarding.modelsLoadedAvailable(result.models.length));
      }
    } finally {
      if (reqId === modelsReqRef.current) setFetchingModels(false);
    }
  }, [isLocalWhisperOnly, t.onboarding]);

  useEffect(() => {
    if (!open || step !== 2) return;
    const baseUrl = isLocalWhisperOnly
      ? draft.transcriptionApiBaseUrl
      : draft.apiBaseUrl;
    const apiKey = isLocalWhisperOnly
      ? draft.transcriptionApiKey ?? ""
      : draft.apiKey;
    if (requiresApiKey && !apiKey.trim()) return;
    if (!baseUrl?.trim()) return;

    const timer = setTimeout(() => {
      void loadOnboardingModels();
    }, 500);
    return () => clearTimeout(timer);
  }, [
    open,
    step,
    isLocalWhisperOnly,
    requiresApiKey,
    draft.providerId,
    draft.transcriptionProviderId,
    draft.apiBaseUrl,
    draft.transcriptionApiBaseUrl,
    draft.apiKey,
    draft.transcriptionApiKey,
    loadOnboardingModels,
  ]);

  const handleTestConnection = useCallback(async () => {
    setTesting(true);
    setTestOk(null);
    setTestMessage("");
    try {
      const result = isLocalWhisperOnly
        ? await testTranscriptionConnection(draft, undefined, lang)
        : await testSettingsConnection(draft, undefined, lang);
      setTestOk(result.ok);
      setTestMessage(result.message);
      if (result.ok) {
        void loadOnboardingModels();
      }
    } catch (e) {
      setTestOk(false);
      setTestMessage((e as Error).message);
    } finally {
      setTesting(false);
    }
  }, [draft, isLocalWhisperOnly, lang, loadOnboardingModels]);

  const handleFinish = useCallback(async () => {
    setSaveError(null);
    setSaving(true);
    try {
      const chatId = normalizeProviderId(draft.providerId);
      const txId = normalizeProviderId(
        draft.transcriptionProviderId ?? "local-whisper"
      );
      const sameAsChat = txId === chatId;
      const nextConfig: AppConfig = {
        ...draft,
        useSeparateTranscriptionProvider: true,
        transcriptionProviderId: txId,
        transcriptionApiKey:
          sameAsChat && !draft.transcriptionApiKey?.trim()
            ? draft.apiKey
            : draft.transcriptionApiKey ?? "",
        transcriptionApiBaseUrl:
          sameAsChat && !draft.transcriptionApiBaseUrl?.trim()
            ? draft.apiBaseUrl
            : draft.transcriptionApiBaseUrl ||
              getProviderPreset(txId)?.baseUrl ||
              "",
        onboardingDismissed: true,
      };
      const result = await onSave(nextConfig);
      if (result !== false) {
        onClose();
      } else {
        setSaveError(t.onboarding.saveFailedDisk);
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setSaveError(t.settings.saveFailedWithMsg(msg));
    } finally {
      setSaving(false);
    }
  }, [draft, onSave, onClose, t.onboarding.saveFailedDisk, t.settings]);

  if (!open) return null;

  const activeTheme: ThemeMode = draft.theme === "light" ? "light" : "dark";
  const activeUiLang: UiLanguage = lang;
  const currentModelValue = isLocalWhisperOnly
    ? draft.transcriptionModel ?? ""
    : draft.chatModel ?? "";
  const currentBaseUrlValue = isLocalWhisperOnly
    ? draft.transcriptionApiBaseUrl ?? ""
    : draft.apiBaseUrl ?? "";

  return (
    <div
      className="onboarding-overlay"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="onboarding-dialog"
        role="dialog"
        aria-modal="true"
        aria-label={t.onboarding.dialogAria}
      >
        <div className="onboarding-header">
          <div>
            <h2>{t.onboarding.title}</h2>
            <p className="settings-hint">{t.onboarding.subtitle}</p>
          </div>
          <button
            type="button"
            className="capture-btn-icon-dismiss"
            onClick={onClose}
            aria-label={t.onboarding.closeAria}
          >
            <X size={16} strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>

        <div
          className="onboarding-steps"
          role="list"
          aria-label={t.onboarding.stepsAria}
        >
          {stepLabels.map((item) => {
            const isActive = step === item.step;
            const isDone = step > item.step;
            return (
              <div
                key={item.step}
                role="listitem"
                className={`onboarding-step ${isActive ? "active" : ""} ${isDone ? "done" : ""}`}
              >
                <span className="onboarding-step-index" aria-hidden="true">
                  {isDone ? <Check size={12} strokeWidth={2.25} /> : item.step}
                </span>
                <span>{item.label}</span>
              </div>
            );
          })}
        </div>

        {step === 1 && (
          <div className="onboarding-body">
            <div className="onboarding-mode-grid">
              <button
                type="button"
                className={`onboarding-mode-card ${mode === "cloud" ? "active" : ""}`}
                onClick={() => handleModeChange("cloud")}
                aria-pressed={mode === "cloud"}
              >
                <Cloud size={20} strokeWidth={1.75} aria-hidden="true" />
                <div>
                  <strong>{t.onboarding.cloudTitle}</strong>
                  <span>{t.onboarding.cloudDesc}</span>
                </div>
              </button>

              <button
                type="button"
                className={`onboarding-mode-card ${mode === "local" ? "active" : ""}`}
                onClick={() => handleModeChange("local")}
                aria-pressed={mode === "local"}
              >
                <Cpu size={20} strokeWidth={1.75} aria-hidden="true" />
                <div>
                  <strong>{t.onboarding.localTitle}</strong>
                  <span>{t.onboarding.localDesc}</span>
                </div>
              </button>
            </div>

            {mode === "cloud" ? (
              <div className="settings-group">
                <label>{t.onboarding.selectProviderLabel}</label>
                <div className="onboarding-provider-grid">
                  {CLOUD_PROVIDERS.map((chip) => (
                    <button
                      key={chip.key}
                      type="button"
                      className={`onboarding-provider-chip ${selectedChip === chip.key ? "active" : ""}`}
                      onClick={() => handleSelectCloudChip(chip)}
                      aria-pressed={selectedChip === chip.key}
                    >
                      {chip.label}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="settings-group">
                <label>{t.onboarding.selectLocalLabel}</label>
                <div className="onboarding-provider-grid">
                  {localProviders.map((item) => (
                    <button
                      key={item.key}
                      type="button"
                      className={`onboarding-provider-chip ${selectedChip === item.key ? "active" : ""}`}
                      onClick={() => handleSelectLocalChip(item)}
                      aria-pressed={selectedChip === item.key}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>

                <div className="settings-test-row">
                  <button
                    type="button"
                    className="settings-btn-secondary"
                    onClick={handleScanLocal}
                    disabled={scanning}
                  >
                    {scanning ? (
                      <Loader2
                        size={14}
                        strokeWidth={1.75}
                        className="timeline-spinner"
                        aria-hidden="true"
                      />
                    ) : (
                      <Radar size={14} strokeWidth={1.75} aria-hidden="true" />
                    )}
                    <span>
                      {scanning
                        ? t.settings.scanning
                        : t.settings.scanLocalServers}
                    </span>
                  </button>
                </div>

                {discovered.length > 0 && (
                  <div className="discovery-list">
                    {discovered.map((srv) => {
                      const isPicked = selectedLocalServerId === srv.id;
                      return (
                        <button
                          key={srv.id}
                          type="button"
                          className={`discovery-card ${isPicked ? "active" : ""}`}
                          onClick={() => handlePickDiscovered(srv)}
                        >
                          <div>
                            <strong>
                              {getLocalizedServerName(
                                srv.providerId,
                                srv.name,
                                lang
                              )}
                            </strong>
                            <span className="settings-hint">{srv.baseUrl}</span>
                          </div>
                          <span className="onboarding-provider-chip active">
                            {isPicked
                              ? t.settings.selected
                              : t.common.modelCount(srv.models.length)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {scanDone && discovered.length === 0 && (
                  <p className="settings-hint">{t.onboarding.scanNotFound}</p>
                )}
              </div>
            )}
          </div>
        )}

        {step === 2 && (
          <div className="onboarding-body">
            {requiresApiKey && (
              <div className="settings-group">
                <label htmlFor="onboarding-api-key">
                  {t.settings.apiKeyLabel}
                </label>
                <input
                  id="onboarding-api-key"
                  type="password"
                  className="settings-input mono"
                  value={draft.apiKey}
                  onChange={(e) => {
                    const nextKey = e.target.value;
                    setDraft((prev) => {
                      const sameAsChat =
                        normalizeProviderId(prev.transcriptionProviderId) ===
                        normalizeProviderId(prev.providerId);
                      return {
                        ...prev,
                        apiKey: nextKey,
                        ...(sameAsChat
                          ? { transcriptionApiKey: nextKey }
                          : {}),
                      };
                    });
                    setTestOk(null);
                    setTestMessage("");
                  }}
                  placeholder={t.onboarding.apiKeyPlaceholder}
                />
              </div>
            )}

            <div className="settings-group">
              <label htmlFor="onboarding-base-url">
                {t.onboarding.baseUrlLabel}
              </label>
              <input
                id="onboarding-base-url"
                type="text"
                className="settings-input mono"
                value={currentBaseUrlValue}
                onChange={(e) => {
                  const val = e.target.value;
                  setDraft((prev) =>
                    isLocalWhisperOnly
                      ? { ...prev, transcriptionApiBaseUrl: val }
                      : { ...prev, apiBaseUrl: val }
                  );
                  setTestOk(null);
                  setTestMessage("");
                }}
                placeholder={activePreset?.baseUrl || "https://..."}
              />
            </div>

            <div className="settings-group">
              <label htmlFor="onboarding-model">
                {isLocalWhisperOnly
                  ? t.onboarding.txModelLabel
                  : t.onboarding.modelLabel}
              </label>
              {availableModels.length > 0 && !customModelMode ? (
                <select
                  id="onboarding-model"
                  className="settings-select mono"
                  value={
                    currentModelValue && availableModels.includes(currentModelValue)
                      ? currentModelValue
                      : currentModelValue || availableModels[0]
                  }
                  onChange={(e) => {
                    if (e.target.value === CUSTOM_MODEL_OPTION) {
                      setCustomModelMode(true);
                      return;
                    }
                    const val = e.target.value;
                    setDraft((prev) =>
                      isLocalWhisperOnly
                        ? { ...prev, transcriptionModel: val || undefined }
                        : { ...prev, chatModel: val || undefined }
                    );
                  }}
                >
                  {currentModelValue &&
                    !availableModels.includes(currentModelValue) && (
                      <option value={currentModelValue}>
                        {currentModelValue}
                        {t.settings.currentModelSuffix}
                      </option>
                    )}
                  {availableModels.map((model) => (
                    <option key={model} value={model}>
                      {model}
                    </option>
                  ))}
                  <option value={CUSTOM_MODEL_OPTION}>
                    {t.settings.customModelOption}
                  </option>
                </select>
              ) : (
                <input
                  id="onboarding-model"
                  type="text"
                  className="settings-input mono"
                  value={currentModelValue}
                  onChange={(e) => {
                    const val = e.target.value;
                    setDraft((prev) =>
                      isLocalWhisperOnly
                        ? { ...prev, transcriptionModel: val || undefined }
                        : { ...prev, chatModel: val || undefined }
                    );
                  }}
                  placeholder={t.settings.chatModelPlaceholder}
                />
              )}
              {fetchingModels && (
                <p className="settings-hint">{t.onboarding.loadingModels}</p>
              )}
              {!fetchingModels && modelsHint && (
                <p className="settings-hint">{modelsHint}</p>
              )}
            </div>

            {activePreset?.capabilities.transcription === false && (
              <p className="settings-hint">
                {t.onboarding.textOnlyProviderNote(activeProviderDisplayName)}
              </p>
            )}

            {!isLocalWhisperOnly && (() => {
              const selectedTxId = normalizeProviderId(
                draft.transcriptionProviderId ?? "local-whisper"
              );
              const selectedTxPreset = getProviderPreset(selectedTxId);
              const txSameAsChat =
                selectedTxId === normalizeProviderId(draft.providerId);
              const txNeedsOwnKey =
                !txSameAsChat &&
                selectedTxPreset &&
                selectedTxPreset.auth.style !== "none";
              return (
                <>
                  <div className="settings-group">
                    <label htmlFor="onboarding-tx-provider">
                      {t.onboarding.txProviderLabel}
                    </label>
                    <select
                      id="onboarding-tx-provider"
                      className="settings-select"
                      value={selectedTxId}
                      onChange={(e) => {
                        const nextTxId = e.target.value;
                        setTxCustomized(true);
                        setDraft((prev) => {
                          const next = applyTranscriptionProviderSelection(
                            { ...prev, useSeparateTranscriptionProvider: true },
                            nextTxId
                          );
                          if (
                            normalizeProviderId(nextTxId) ===
                            normalizeProviderId(prev.providerId)
                          ) {
                            next.transcriptionApiKey = prev.apiKey ?? "";
                            next.transcriptionApiBaseUrl =
                              prev.apiBaseUrl ||
                              getProviderPreset(nextTxId)?.baseUrl ||
                              "";
                          }
                          return next;
                        });
                      }}
                    >
                      {txPresets.map((p) => (
                        <option key={p.id} value={p.id}>
                          {getLocalizedProviderDisplayName(
                            p.id,
                            p.displayName,
                            lang
                          )}
                        </option>
                      ))}
                    </select>
                    <p className="settings-hint">
                      {txSameAsChat
                        ? t.onboarding.txSameAsChatHint
                        : t.onboarding.txProviderHint}
                    </p>
                  </div>

                  {txNeedsOwnKey && (
                    <div className="settings-group">
                      <label htmlFor="onboarding-tx-api-key">
                        {t.onboarding.txApiKeyLabel}
                      </label>
                      <input
                        id="onboarding-tx-api-key"
                        type="password"
                        className="settings-input mono"
                        value={draft.transcriptionApiKey ?? ""}
                        onChange={(e) =>
                          setDraft((prev) => ({
                            ...prev,
                            transcriptionApiKey: e.target.value,
                          }))
                        }
                        placeholder={t.onboarding.apiKeyPlaceholder}
                      />
                    </div>
                  )}
                </>
              );
            })()}

            <div className="settings-test-row">
              <button
                type="button"
                className="settings-btn-secondary"
                onClick={handleTestConnection}
                disabled={testing}
              >
                {testing ? (
                  <Loader2
                    size={14}
                    strokeWidth={1.75}
                    className="timeline-spinner"
                    aria-hidden="true"
                  />
                ) : (
                  <Plug size={14} strokeWidth={1.75} aria-hidden="true" />
                )}
                <span>
                  {testing ? t.settings.testing : t.onboarding.testConnection}
                </span>
              </button>

              {testMessage && (
                <p
                  className={testOk ? "settings-success" : "settings-error"}
                  role="status"
                >
                  {testOk ? (
                    <Check size={14} strokeWidth={2} aria-hidden="true" />
                  ) : (
                    <AlertCircle size={14} strokeWidth={2} aria-hidden="true" />
                  )}{" "}
                  {testMessage}
                </p>
              )}
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="onboarding-body">
            <div className="settings-group">
              <label>{t.onboarding.uiLanguageLabel}</label>
              <div
                className="settings-segmented"
                role="radiogroup"
                aria-label={t.onboarding.uiLanguageLabel}
              >
                <button
                  type="button"
                  role="radio"
                  aria-checked={activeUiLang === "en"}
                  className={`settings-segmented-btn ${activeUiLang === "en" ? "active" : ""}`}
                  onClick={() => setDraft({ ...draft, uiLanguage: "en" })}
                >
                  English
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={activeUiLang === "tr"}
                  className={`settings-segmented-btn ${activeUiLang === "tr" ? "active" : ""}`}
                  onClick={() => setDraft({ ...draft, uiLanguage: "tr" })}
                >
                  Türkçe
                </button>
              </div>
            </div>

            <div className="settings-group">
              <label>{t.onboarding.themeLabel}</label>
              <div className="onboarding-mode-grid">
                <button
                  type="button"
                  className={`onboarding-mode-card ${activeTheme === "dark" ? "active" : ""}`}
                  onClick={() => setDraft({ ...draft, theme: "dark" })}
                  aria-pressed={activeTheme === "dark"}
                >
                  <Moon size={20} strokeWidth={1.75} aria-hidden="true" />
                  <div>
                    <strong>{t.settings.themes.dark.label}</strong>
                    <span>{t.onboarding.darkDesc}</span>
                  </div>
                </button>

                <button
                  type="button"
                  className={`onboarding-mode-card ${activeTheme === "light" ? "active" : ""}`}
                  onClick={() => setDraft({ ...draft, theme: "light" })}
                  aria-pressed={activeTheme === "light"}
                >
                  <Sun size={20} strokeWidth={1.75} aria-hidden="true" />
                  <div>
                    <strong>{t.settings.themes.light.label}</strong>
                    <span>{t.onboarding.lightDesc}</span>
                  </div>
                </button>
              </div>
            </div>

            <div className="settings-group">
              <label>{t.onboarding.summaryLabel}</label>
              <p className="settings-hint">
                {t.onboarding.summaryProvider}:{" "}
                <strong>{activeProviderDisplayName}</strong>
                {currentModelValue ? ` (${currentModelValue})` : ""} ·{" "}
                {t.onboarding.summaryMode}:{" "}
                <strong>
                  {mode === "local"
                    ? t.onboarding.localTitle
                    : t.onboarding.cloudTitle}
                </strong>
                . {t.onboarding.summaryNote}
              </p>
            </div>
            {saveError && (
              <p className="settings-error" role="alert">
                {saveError}
              </p>
            )}
          </div>
        )}

        <div className="onboarding-footer">
          <button
            type="button"
            className="settings-btn-secondary"
            onClick={onClose}
          >
            {t.onboarding.notNow}
          </button>

          <div className="settings-test-row">
            {step > 1 && (
              <button
                type="button"
                className="settings-btn-secondary"
                onClick={() => setStep((s) => (s - 1) as WizardStep)}
              >
                <ArrowLeft size={14} strokeWidth={1.75} aria-hidden="true" />
                <span>{t.common.back}</span>
              </button>
            )}

            {step < 3 ? (
              <button
                type="button"
                className="settings-save-btn"
                onClick={() => setStep((s) => (s + 1) as WizardStep)}
              >
                <span>{t.common.next}</span>
                <ArrowRight size={14} strokeWidth={1.75} aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                className="settings-save-btn"
                onClick={handleFinish}
                disabled={saving}
              >
                <Check size={15} strokeWidth={2} aria-hidden="true" />
                <span>{saving ? t.common.saving : t.onboarding.finishBtn}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
