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
import type { AppConfig, DiscoveredLocalServer, ThemeMode } from "../types";
import {
  scanLocalAiServers,
  fetchProviderModelsDetailed,
} from "../services/localDiscovery";
import {
  applyProviderSelection,
  applyTranscriptionProviderSelection,
  getProviderPreset,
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

const LOCAL_PROVIDERS: { key: string; label: string; providerId: string }[] = [
  { key: "ollama", label: "Ollama", providerId: "ollama" },
  { key: "lm-studio", label: "LM Studio", providerId: "lm-studio" },
  { key: "local-whisper", label: "Yerel Whisper", providerId: "local-whisper" },
];

const STEP_LABELS: { step: WizardStep; label: string }[] = [
  { step: 1, label: "Mod & Sağlayıcı" },
  { step: 2, label: "Bağlantı Testi" },
  { step: 3, label: "Tema & Bitir" },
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
  const modelsReqRef = useRef(0);
  const draftRef = useRef(draft);
  draftRef.current = draft;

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

  const handleSelectCloudChip = useCallback((chip: CloudChip) => {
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
      return next;
    });
  }, []);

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
        return applyProviderSelection(prev, item.providerId);
      });
    },
    []
  );

  const handleModeChange = useCallback(
    (nextMode: SetupMode) => {
      setMode(nextMode);
      setTestOk(null);
      setTestMessage("");
      if (nextMode === "local") {
        handleSelectLocalChip(LOCAL_PROVIDERS[0]);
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
    const firstModel = server.models[0];

    setDraft((prev) => {
      if (server.kind === "transcription") {
        return {
          ...prev,
          useSeparateTranscriptionProvider: true,
          transcriptionProviderId: server.providerId,
          transcriptionApiBaseUrl: server.baseUrl,
          transcriptionModel: firstModel || prev.transcriptionModel || "whisper-1",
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
            ? `${existing} mevcut değil — otomatik olarak ${best} seçildi.`
            : `${result.models.length} model yüklendi.`
        );
      } else {
        setModelsHint(`${result.models.length} kullanılabilir model yüklendi.`);
      }
    } finally {
      if (reqId === modelsReqRef.current) setFetchingModels(false);
    }
  }, [isLocalWhisperOnly]);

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
        ? await testTranscriptionConnection(draft)
        : await testSettingsConnection(draft);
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
  }, [draft, isLocalWhisperOnly, loadOnboardingModels]);

  const handleFinish = useCallback(async () => {
    setSaveError(null);
    setSaving(true);
    try {
      const nextConfig: AppConfig = {
        ...draft,
        onboardingDismissed: true,
      };
      const result = await onSave(nextConfig);
      if (result !== false) {
        onClose();
      } else {
        setSaveError(
          "Ayarlar kaydedilemedi. Lütfen disk izinlerini kontrol edip tekrar deneyin."
        );
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setSaveError(`Ayarlar kaydedilemedi: ${msg}`);
    } finally {
      setSaving(false);
    }
  }, [draft, onSave, onClose]);

  if (!open) return null;

  const activeTheme: ThemeMode = draft.theme === "light" ? "light" : "dark";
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
        aria-label="Hızlı kurulum sihirbazı"
      >
        <div className="onboarding-header">
          <div>
            <h2>Hızlı Kurulum Sihirbazı</h2>
            <p className="settings-hint">
              MeetBrief&apos;i birkaç saniyede bulut veya tamamen yerel olarak hazırlayın.
            </p>
          </div>
          <button
            type="button"
            className="capture-btn-icon-dismiss"
            onClick={onClose}
            aria-label="Kurulum sihirbazını kapat"
          >
            <X size={16} strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>

        <div className="onboarding-steps" role="list" aria-label="Kurulum adımları">
          {STEP_LABELS.map((item) => {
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
                  <strong>Bulut AI</strong>
                  <span>En yüksek hız ve doğruluk — OpenAI, Groq, Anthropic ve daha fazlası.</span>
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
                  <strong>%100 Yerel &amp; Çevrimdışı</strong>
                  <span>Veriler cihazınızdan çıkmaz. Ollama, LM Studio veya Yerel Whisper.</span>
                </div>
              </button>
            </div>

            {mode === "cloud" ? (
              <div className="settings-group">
                <label>Sağlayıcı Seçin</label>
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
                <label>Yerel Sunucu Seçin</label>
                <div className="onboarding-provider-grid">
                  {LOCAL_PROVIDERS.map((item) => (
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
                      {scanning ? "Taranıyor…" : "Yerel Sunucuları Tara"}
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
                            <strong>{srv.name}</strong>
                            <span className="settings-hint">{srv.baseUrl}</span>
                          </div>
                          <span className="onboarding-provider-chip active">
                            {isPicked
                              ? "Seçildi"
                              : `${srv.models.length} model`}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {scanDone && discovered.length === 0 && (
                  <p className="settings-hint">
                    Açık yerel sunucu algılanamadı. Ollama veya LM Studio&apos;yu başlatıp tekrar tarayabilir ya da manuel devam edebilirsiniz.
                  </p>
                )}
              </div>
            )}
          </div>
        )}

        {step === 2 && (
          <div className="onboarding-body">
            {requiresApiKey && (
              <div className="settings-group">
                <label htmlFor="onboarding-api-key">API Key</label>
                <input
                  id="onboarding-api-key"
                  type="password"
                  className="settings-input mono"
                  value={draft.apiKey}
                  onChange={(e) => {
                    setDraft({ ...draft, apiKey: e.target.value });
                    setTestOk(null);
                    setTestMessage("");
                  }}
                  placeholder="API anahtarınızı yapıştırın"
                />
              </div>
            )}

            <div className="settings-group">
              <label htmlFor="onboarding-base-url">Base URL</label>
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
                {isLocalWhisperOnly ? "Transkripsiyon Modeli" : "Model"}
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
                        {currentModelValue} (mevcut)
                      </option>
                    )}
                  {availableModels.map((model) => (
                    <option key={model} value={model}>
                      {model}
                    </option>
                  ))}
                  <option value={CUSTOM_MODEL_OPTION}>
                    Özel model adı gir...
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
                  placeholder={
                    isLocalWhisperOnly
                      ? activePreset?.defaultModels.transcription
                      : activePreset?.defaultModels.chat
                  }
                />
              )}
              {fetchingModels && (
                <p className="settings-hint">Kullanılabilir modeller yükleniyor…</p>
              )}
              {!fetchingModels && modelsHint && (
                <p className="settings-hint">{modelsHint}</p>
              )}
            </div>

            {activePreset?.capabilities.transcription === false && (
              <p className="settings-hint">
                Not: {activePreset.displayName} yalnızca metin üretimini destekler. Ses transkripsiyonu için kurulum sonrasında Ayarlar &gt; Yapay Zeka bölümünden ayrı bir sağlayıcı (örn. Groq veya Yerel Whisper) seçebilirsiniz.
              </p>
            )}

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
                <span>{testing ? "Test ediliyor…" : "Bağlantıyı Test Et"}</span>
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
              <label>Görünüm Teması</label>
              <div className="onboarding-mode-grid">
                <button
                  type="button"
                  className={`onboarding-mode-card ${activeTheme === "dark" ? "active" : ""}`}
                  onClick={() => setDraft({ ...draft, theme: "dark" })}
                  aria-pressed={activeTheme === "dark"}
                >
                  <Moon size={20} strokeWidth={1.75} aria-hidden="true" />
                  <div>
                    <strong>Studio Koyu</strong>
                    <span>Yüksek kontrastlı, göz yormayan stüdyo atmosferi.</span>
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
                    <strong>Editöryal Açık</strong>
                    <span>Gündüz kullanımı için ferah, kağıt hissi veren yüzeyler.</span>
                  </div>
                </button>
              </div>
            </div>

            <div className="settings-group">
              <label>Özet</label>
              <p className="settings-hint">
                Sağlayıcı: <strong>{activePreset?.displayName ?? draft.providerId}</strong>
                {currentModelValue ? ` (${currentModelValue})` : ""} · Mod:{" "}
                <strong>
                  {mode === "local" ? "%100 Yerel & Çevrimdışı" : "Bulut AI"}
                </strong>
                . Tüm ayarları daha sonra Ayarlar ekranından değiştirebilirsiniz.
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
            Şimdi Değil
          </button>

          <div className="settings-test-row">
            {step > 1 && (
              <button
                type="button"
                className="settings-btn-secondary"
                onClick={() => setStep((s) => (s - 1) as WizardStep)}
              >
                <ArrowLeft size={14} strokeWidth={1.75} aria-hidden="true" />
                <span>Geri</span>
              </button>
            )}

            {step < 3 ? (
              <button
                type="button"
                className="settings-save-btn"
                onClick={() => setStep((s) => (s + 1) as WizardStep)}
              >
                <span>İleri</span>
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
                <span>{saving ? "Kaydediliyor…" : "Stüdyoya Geç"}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
