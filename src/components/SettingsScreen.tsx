import { useState, useEffect, useRef } from "react";
import { invoke } from "@tauri-apps/api/core";
import type {
  AppConfig,
  AudioDevice,
  CustomTemplate,
  MeetingType,
  OutputLanguage,
  TranscriptionLanguage,
} from "../types";
import {
  applyProviderSelection,
  applyTranscriptionProviderSelection,
  getProviderPreset,
  listChatProviders,
  listTranscriptionProviders,
  testSettingsConnection,
  testTranscriptionConnection,
  validateProviderSettings,
  validateTranscriptionSettings,
} from "../services/settingsApi";
import { pickDirectory } from "../services/dialog";
import { normalizeHomeBase } from "../services/config";
import { getBasename } from "../utils/path";

interface Props {
  config: AppConfig;
  onSave: (config: AppConfig) => Promise<boolean> | boolean | void;
}

interface ObsidianVault {
  name: string;
  path: string;
}

const BUILTIN_MEETING_TYPES: { value: MeetingType; label: string }[] = [
  { value: "general", label: "Genel" },
  { value: "standup", label: "Standup" },
  { value: "retrospective", label: "Retrospektif" },
  { value: "one-on-one", label: "1:1" },
  { value: "planning", label: "Planlama" },
];

const TRANSCRIPTION_LANGUAGES: { value: TranscriptionLanguage; label: string }[] = [
  { value: "tr", label: "Türkçe" },
  { value: "auto", label: "Otomatik Algıla" },
  { value: "en", label: "English" },
  { value: "de", label: "Deutsch" },
  { value: "fr", label: "Français" },
  { value: "es", label: "Español" },
];

const OUTPUT_LANGUAGES: { value: OutputLanguage; label: string }[] = [
  { value: "tr", label: "Türkçe" },
  { value: "en", label: "English" },
  { value: "auto", label: "Transkript Dilinde" },
];

async function detectObsidianVaults(): Promise<ObsidianVault[]> {
  try {
    const { homeDir } = await import("@tauri-apps/api/path");
    const { readTextFile } = await import("@tauri-apps/plugin-fs");
    const home = await homeDir();
    const base = normalizeHomeBase(home);
    const candidates = [
      `${base}Library/Application Support/obsidian/obsidian.json`,
      `${base}AppData/Roaming/obsidian/obsidian.json`,
      `${base}.config/obsidian/obsidian.json`,
    ];

    for (const configPath of candidates) {
      try {
        const raw = await readTextFile(configPath);
        const data = JSON.parse(raw);

        if (!data?.vaults || typeof data.vaults !== "object") continue;

        const vaults = Object.values(data.vaults)
          .filter((v: any) => v?.path)
          .map((v: any) => ({
            name: getBasename(v.path) || v.path,
            path: v.path,
          }));
        if (vaults.length > 0) return vaults;
      } catch {
        // try next platform path
      }
    }
    return [];
  } catch {
    return [];
  }
}

export function SettingsScreen({ config, onSave }: Props) {
  const [draft, setDraft] = useState<AppConfig>({ ...config });
  const [saved, setSaved] = useState(false);
  const [showApiKey, setShowApiKey] = useState(false);
  const [showTxApiKey, setShowTxApiKey] = useState(false);
  const [vaults, setVaults] = useState<ObsidianVault[]>([]);
  const [audioDevices, setAudioDevices] = useState<AudioDevice[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [connectionMsg, setConnectionMsg] = useState("");
  const [connectionOk, setConnectionOk] = useState<boolean | null>(null);
  const [testing, setTesting] = useState(false);
  const [txConnectionMsg, setTxConnectionMsg] = useState("");
  const [txConnectionOk, setTxConnectionOk] = useState<boolean | null>(null);
  const [txTesting, setTxTesting] = useState(false);
  const [newTplName, setNewTplName] = useState("");
  const [newTplInstructions, setNewTplInstructions] = useState("");
  const savedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const chatPresets = listChatProviders();
  const txPresets = listTranscriptionProviders();
  const activePreset = getProviderPreset(draft.providerId ?? "openai");
  const activeTxPreset = getProviderPreset(
    draft.transcriptionProviderId ?? "local-whisper"
  );
  const allMeetingTypes = [
    ...BUILTIN_MEETING_TYPES,
    ...(draft.customTemplates ?? []).map((t) => ({ value: t.id, label: t.name })),
  ];

  useEffect(() => {
    setDraft({ ...config });
  }, [config]);

  useEffect(() => {
    detectObsidianVaults().then(setVaults);
    invoke<AudioDevice[]>("list_audio_devices")
      .then(setAudioDevices)
      .catch((e) => console.warn("Audio device listing failed:", e));

    return () => {
      if (savedTimerRef.current) clearTimeout(savedTimerRef.current);
    };
  }, []);

  function applyProvider(providerId: string) {
    setDraft((prev) => applyProviderSelection(prev, providerId));
    setConnectionMsg("");
    setConnectionOk(null);
    setErrors((p) => {
      const next = { ...p };
      delete next.apiKey;
      delete next.apiBaseUrl;
      delete next.chatModel;
      return next;
    });
  }

  function applyTxProvider(providerId: string) {
    setDraft((prev) => applyTranscriptionProviderSelection(prev, providerId));
    setTxConnectionMsg("");
    setTxConnectionOk(null);
    setErrors((p) => {
      const next = { ...p };
      delete next.transcriptionApiKey;
      delete next.transcriptionApiBaseUrl;
      delete next.transcriptionModel;
      return next;
    });
  }

  function handleToggleSeparateTx(enabled: boolean) {
    setDraft((prev) => {
      if (!enabled) {
        return { ...prev, useSeparateTranscriptionProvider: false };
      }
      const nextProvider = prev.transcriptionProviderId ?? "local-whisper";
      return applyTranscriptionProviderSelection(
        { ...prev, useSeparateTranscriptionProvider: true },
        nextProvider
      );
    });
    setTxConnectionMsg("");
    setTxConnectionOk(null);
  }

  function validate(): boolean {
    const main = validateProviderSettings(draft);
    const tx = validateTranscriptionSettings(draft);
    setErrors({ ...main.errors, ...tx.errors });
    return main.ok && tx.ok;
  }

  async function handleTestConnection() {
    const main = validateProviderSettings(draft);
    setErrors((prev) => ({ ...prev, ...main.errors }));
    if (!main.ok) return;
    setTesting(true);
    setConnectionMsg("");
    setConnectionOk(null);
    try {
      const result = await testSettingsConnection(draft);
      setConnectionOk(result.ok);
      setConnectionMsg(result.message);
    } catch (e) {
      setConnectionOk(false);
      setConnectionMsg((e as Error).message);
    } finally {
      setTesting(false);
    }
  }

  async function handleTestTxConnection() {
    const tx = validateTranscriptionSettings({
      ...draft,
      useSeparateTranscriptionProvider: true,
    });
    setErrors((prev) => ({ ...prev, ...tx.errors }));
    if (!tx.ok) return;
    setTxTesting(true);
    setTxConnectionMsg("");
    setTxConnectionOk(null);
    try {
      const result = await testTranscriptionConnection(draft);
      setTxConnectionOk(result.ok);
      setTxConnectionMsg(result.message);
    } catch (e) {
      setTxConnectionOk(false);
      setTxConnectionMsg((e as Error).message);
    } finally {
      setTxTesting(false);
    }
  }

  async function handleBrowseDir(
    field: "notesDir" | "recordingsDir" | "obsidianVaultPath",
    title: string
  ) {
    try {
      const selected = await pickDirectory({
        title,
        defaultPath: draft[field] || undefined,
      });
      if (selected) {
        setDraft((prev) => ({ ...prev, [field]: selected }));
      }
    } catch (e) {
      console.warn("Directory picker failed:", e);
    }
  }

  function handleAddTemplate() {
    const name = newTplName.trim();
    const promptInstructions = newTplInstructions.trim();
    if (!name || !promptInstructions) return;
    const id = `custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const nextTpl: CustomTemplate = { id, name, promptInstructions };
    setDraft((prev) => ({
      ...prev,
      customTemplates: [...(prev.customTemplates ?? []), nextTpl],
    }));
    setNewTplName("");
    setNewTplInstructions("");
  }

  function handleDeleteTemplate(id: string) {
    setDraft((prev) => ({
      ...prev,
      customTemplates: (prev.customTemplates ?? []).filter((t) => t.id !== id),
      defaultMeetingType:
        prev.defaultMeetingType === id ? "general" : prev.defaultMeetingType,
    }));
  }

  const handleSave = async () => {
    if (!validate()) return;
    const result = await onSave(draft);
    if (result !== false) {
      setSaved(true);
      if (savedTimerRef.current) clearTimeout(savedTimerRef.current);
      savedTimerRef.current = setTimeout(() => {
        savedTimerRef.current = null;
        setSaved(false);
      }, 2000);
    }
  };

  return (
    <div className="screen settings-screen">
      <h1>Ayarlar</h1>

      <div className="setting-section">
        <div className="setting-section-title">Kayıt &amp; Algılama Yapılandırması</div>

        <div className="setting-group">
          <label id="record-mode-label">Kayıt Modu</label>
          <div className="segmented-control" role="radiogroup" aria-labelledby="record-mode-label">
            <button
              role="radio"
              aria-checked={draft.useLoopback}
              className={`segmented-btn ${draft.useLoopback ? "active" : ""}`}
              onClick={() => setDraft({ ...draft, useLoopback: true })}
            >
              Toplantı Modu
            </button>
            <button
              role="radio"
              aria-checked={!draft.useLoopback}
              className={`segmented-btn ${!draft.useLoopback ? "active" : ""}`}
              onClick={() => setDraft({ ...draft, useLoopback: false })}
            >
              Sadece Mikrofon
            </button>
          </div>
          <p className="setting-hint">
            {draft.useLoopback
              ? "Hem karşı tarafın sesini (sistem sesi) hem de sizin sesinizi (mikrofon) aynı anda yakalar."
              : "Yalnızca mikrofon kaydı — sadece kendi sesiniz kaydedilir."}
          </p>
        </div>

        {audioDevices.filter((d) => !d.is_loopback).length > 0 && (
          <div className="setting-group">
            <label htmlFor="settings-input-device">Mikrofon</label>
            <select
              id="settings-input-device"
              value={draft.selectedInputDevice || ""}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  selectedInputDevice: e.target.value || undefined,
                })
              }
              className="setting-select"
            >
              <option value="">Varsayılan Mikrofon</option>
              {audioDevices
                .filter((d) => !d.is_loopback)
                .map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}{d.is_default ? " (varsayılan)" : ""}
                  </option>
                ))}
            </select>
            <p className="setting-hint">
              Kayıtta kullanılacak mikrofon cihazını seçin.
            </p>
          </div>
        )}

        <div className="setting-group">
          <label id="transcription-mode-label">Transkripsiyon Modu</label>
          <div className="segmented-control" role="radiogroup" aria-labelledby="transcription-mode-label">
            <button
              role="radio"
              aria-checked={draft.liveTranscription}
              className={`segmented-btn ${draft.liveTranscription ? "active" : ""}`}
              onClick={() => setDraft({ ...draft, liveTranscription: true })}
            >
              Arka Plan (Hızlı)
            </button>
            <button
              role="radio"
              aria-checked={!draft.liveTranscription}
              className={`segmented-btn ${!draft.liveTranscription ? "active" : ""}`}
              onClick={() => setDraft({ ...draft, liveTranscription: false })}
            >
              Klasik
            </button>
          </div>
          <p className="setting-hint">
            {draft.liveTranscription
              ? "Kayıt sırasında chunk'lar arka planda transkribe edilir. Toplantı bitince sadece not üretimi beklenir."
              : "Tüm transkripsiyon ve not üretimi toplantı bittikten sonra yapılır."}
          </p>
        </div>

        <div className="setting-group">
          <label id="default-meeting-type-label">Varsayılan Toplantı Türü</label>
          <div className="segmented-control segmented-wrap" role="radiogroup" aria-labelledby="default-meeting-type-label">
            {allMeetingTypes.map((mt) => (
              <button
                key={mt.value}
                role="radio"
                aria-checked={(draft.defaultMeetingType ?? "general") === mt.value}
                className={`segmented-btn ${(draft.defaultMeetingType ?? "general") === mt.value ? "active" : ""}`}
                onClick={() => setDraft({ ...draft, defaultMeetingType: mt.value })}
              >
                {mt.label}
              </button>
            ))}
          </div>
          <p className="setting-hint">
            Not üretiminde kullanılacak varsayılan toplantı şablonu.
          </p>
        </div>

        <div className="setting-group">
          <label className="setting-checkbox-row" htmlFor="settings-meeting-notify">
            <input
              id="settings-meeting-notify"
              type="checkbox"
              checked={draft.meetingDetectionNotifications !== false}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  meetingDetectionNotifications: e.target.checked,
                })
              }
            />
            <span>Toplantı uygulaması algılandığında bildirim gönder</span>
          </label>
          <p className="setting-hint">
            Zoom, Microsoft Teams, Discord, Slack, Webex veya Google Meet açıldığında tek seferlik hatırlatma gösterir.
          </p>
        </div>
      </div>

      <div className="setting-section">
        <div className="setting-section-title">Dil &amp; Özel Şablonlar</div>

        <div className="setting-row-2">
          <div className="setting-group">
            <label htmlFor="settings-tx-lang">Transkripsiyon Dili</label>
            <select
              id="settings-tx-lang"
              value={draft.transcriptionLanguage ?? "tr"}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  transcriptionLanguage: e.target.value as TranscriptionLanguage,
                })
              }
              className="setting-select"
            >
              {TRANSCRIPTION_LANGUAGES.map((l) => (
                <option key={l.value} value={l.value}>
                  {l.label}
                </option>
              ))}
            </select>
          </div>

          <div className="setting-group">
            <label htmlFor="settings-output-lang">Not Çıktı Dili</label>
            <select
              id="settings-output-lang"
              value={draft.outputLanguage ?? "tr"}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  outputLanguage: e.target.value as OutputLanguage,
                })
              }
              className="setting-select"
            >
              {OUTPUT_LANGUAGES.map((l) => (
                <option key={l.value} value={l.value}>
                  {l.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="setting-group">
          <label>Özel Toplantı Şablonları</label>
          {(draft.customTemplates ?? []).length > 0 && (
            <ul className="template-list">
              {(draft.customTemplates ?? []).map((tpl) => (
                <li key={tpl.id} className="template-card">
                  <div className="template-card-body">
                    <span className="template-card-name">{tpl.name}</span>
                    <p className="template-card-desc">{tpl.promptInstructions}</p>
                  </div>
                  <button
                    type="button"
                    className="btn-action btn-action-danger"
                    onClick={() => handleDeleteTemplate(tpl.id)}
                    aria-label={`${tpl.name} şablonunu sil`}
                  >
                    Sil
                  </button>
                </li>
              ))}
            </ul>
          )}

          <div className="template-form">
            <input
              type="text"
              value={newTplName}
              onChange={(e) => setNewTplName(e.target.value)}
              placeholder="Şablon adı (örn. Müşteri Görüşmesi)"
              aria-label="Yeni şablon adı"
            />
            <textarea
              value={newTplInstructions}
              onChange={(e) => setNewTplInstructions(e.target.value)}
              placeholder="AI için özel yönergeler (örn. Müşteri beklentileri, bütçe ve sonraki adımları vurgula)"
              aria-label="Yeni şablon yönergeleri"
              rows={2}
            />
            <button
              type="button"
              className="btn-secondary"
              onClick={handleAddTemplate}
              disabled={!newTplName.trim() || !newTplInstructions.trim()}
            >
              + Şablon Ekle
            </button>
          </div>
        </div>
      </div>

      <div className="setting-section">
        <div className="setting-section-title">API Yapılandırması — Not Üretimi (Chat)</div>

        <div className="setting-group">
          <label htmlFor="settings-provider">Sağlayıcı</label>
          <select
            id="settings-provider"
            value={draft.providerId ?? "openai"}
            onChange={(e) => applyProvider(e.target.value)}
            className="setting-select"
          >
            {chatPresets.map((p) => (
              <option key={p.id} value={p.id}>
                {p.displayName}
                {!p.featured ? " (legacy)" : ""}
              </option>
            ))}
          </select>
          {activePreset?.notes && (
            <p className="setting-hint">{activePreset.notes}</p>
          )}
        </div>

        <div className="setting-group">
          <label htmlFor="settings-api-key">
            API Key{activePreset?.auth.style === "none" ? " (opsiyonel)" : ""}
          </label>
          <div className="input-with-toggle">
            <input
              id="settings-api-key"
              type={showApiKey ? "text" : "password"}
              value={draft.apiKey}
              onChange={(e) => {
                setDraft({ ...draft, apiKey: e.target.value });
                if (errors.apiKey) setErrors((p) => ({ ...p, apiKey: "" }));
              }}
              placeholder={
                activePreset?.auth.style === "none"
                  ? "Yerel sunucu için gerekmez"
                  : "API anahtarı"
              }
              className={errors.apiKey ? "input-error" : ""}
            />
            <button
              type="button"
              className="btn-toggle-secret"
              onClick={() => setShowApiKey((v) => !v)}
              aria-label="API anahtarını göster/gizle"
              aria-pressed={showApiKey}
            >
              {showApiKey ? "Gizle" : "Göster"}
            </button>
          </div>
          {errors.apiKey && <p className="setting-error">{errors.apiKey}</p>}
        </div>

        <div className="setting-group">
          <label htmlFor="settings-api-url">API Base URL</label>
          <input
            id="settings-api-url"
            type="text"
            value={draft.apiBaseUrl}
            onChange={(e) => {
              setDraft({ ...draft, apiBaseUrl: e.target.value });
              if (errors.apiBaseUrl) setErrors((p) => ({ ...p, apiBaseUrl: "" }));
            }}
            placeholder={activePreset?.baseUrl || "https://..."}
            className={errors.apiBaseUrl ? "input-error" : ""}
          />
          {errors.apiBaseUrl && <p className="setting-error">{errors.apiBaseUrl}</p>}
        </div>

        <div className="setting-group">
          <label htmlFor="settings-chat-model">Chat modeli</label>
          <input
            id="settings-chat-model"
            type="text"
            value={draft.chatModel ?? ""}
            onChange={(e) => {
              setDraft({ ...draft, chatModel: e.target.value || undefined });
              if (errors.chatModel) setErrors((p) => ({ ...p, chatModel: "" }));
            }}
            placeholder={activePreset?.defaultModels.chat}
            className={errors.chatModel ? "input-error" : ""}
          />
          {errors.chatModel && <p className="setting-error">{errors.chatModel}</p>}
        </div>

        {!draft.useSeparateTranscriptionProvider &&
          activePreset?.capabilities.transcription !== false && (
            <div className="setting-group">
              <label htmlFor="settings-transcription-model">
                Transkripsiyon modeli
              </label>
              <input
                id="settings-transcription-model"
                type="text"
                value={draft.transcriptionModel ?? ""}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    transcriptionModel: e.target.value || undefined,
                  })
                }
                placeholder={activePreset?.defaultModels.transcription}
              />
            </div>
          )}

        {activePreset?.requiresApiVersion && (
          <div className="setting-group">
            <label htmlFor="settings-azure-version">Azure API version</label>
            <input
              id="settings-azure-version"
              type="text"
              value={draft.azureApiVersion ?? "2024-06-01"}
              onChange={(e) =>
                setDraft({ ...draft, azureApiVersion: e.target.value })
              }
            />
          </div>
        )}

        <div className="setting-group">
          <button
            type="button"
            className="btn-secondary"
            onClick={handleTestConnection}
            disabled={testing}
            aria-label="Bağlantıyı test et"
          >
            {testing ? "Test ediliyor…" : "Bağlantıyı test et"}
          </button>
          {connectionMsg && (
            <p
              className={connectionOk ? "setting-success" : "setting-error"}
              role="status"
            >
              {connectionMsg}
            </p>
          )}
        </div>

        <div className="split-provider-box">
          <label className="setting-checkbox-row" htmlFor="settings-separate-tx">
            <input
              id="settings-separate-tx"
              type="checkbox"
              checked={Boolean(draft.useSeparateTranscriptionProvider)}
              onChange={(e) => handleToggleSeparateTx(e.target.checked)}
            />
            <span>Transkripsiyon için ayrı sağlayıcı kullan (örn. Anthropic + Groq / Ollama + Yerel Whisper)</span>
          </label>

          {draft.useSeparateTranscriptionProvider && (
            <div className="split-provider-fields">
              <div className="setting-group">
                <label htmlFor="settings-tx-provider">Transkripsiyon Sağlayıcısı</label>
                <select
                  id="settings-tx-provider"
                  value={draft.transcriptionProviderId ?? "local-whisper"}
                  onChange={(e) => applyTxProvider(e.target.value)}
                  className="setting-select"
                >
                  {txPresets.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.displayName}
                    </option>
                  ))}
                </select>
                {activeTxPreset?.notes && (
                  <p className="setting-hint">{activeTxPreset.notes}</p>
                )}
              </div>

              <div className="setting-group">
                <label htmlFor="settings-tx-api-key">
                  Transkripsiyon API Key
                  {activeTxPreset?.auth.style === "none" ? " (opsiyonel)" : ""}
                </label>
                <div className="input-with-toggle">
                  <input
                    id="settings-tx-api-key"
                    type={showTxApiKey ? "text" : "password"}
                    value={draft.transcriptionApiKey ?? ""}
                    onChange={(e) => {
                      setDraft({ ...draft, transcriptionApiKey: e.target.value });
                      if (errors.transcriptionApiKey) {
                        setErrors((p) => ({ ...p, transcriptionApiKey: "" }));
                      }
                    }}
                    placeholder={
                      activeTxPreset?.auth.style === "none"
                        ? "Yerel sunucu için gerekmez"
                        : "Transkripsiyon API anahtarı"
                    }
                    className={errors.transcriptionApiKey ? "input-error" : ""}
                  />
                  <button
                    type="button"
                    className="btn-toggle-secret"
                    onClick={() => setShowTxApiKey((v) => !v)}
                    aria-label="Transkripsiyon API anahtarını göster/gizle"
                    aria-pressed={showTxApiKey}
                  >
                    {showTxApiKey ? "Gizle" : "Göster"}
                  </button>
                </div>
                {errors.transcriptionApiKey && (
                  <p className="setting-error">{errors.transcriptionApiKey}</p>
                )}
              </div>

              <div className="setting-group">
                <label htmlFor="settings-tx-api-url">Transkripsiyon Base URL</label>
                <input
                  id="settings-tx-api-url"
                  type="text"
                  value={draft.transcriptionApiBaseUrl ?? ""}
                  onChange={(e) => {
                    setDraft({
                      ...draft,
                      transcriptionApiBaseUrl: e.target.value,
                    });
                    if (errors.transcriptionApiBaseUrl) {
                      setErrors((p) => ({ ...p, transcriptionApiBaseUrl: "" }));
                    }
                  }}
                  placeholder={activeTxPreset?.baseUrl || "http://localhost:8000/v1"}
                  className={errors.transcriptionApiBaseUrl ? "input-error" : ""}
                />
                {errors.transcriptionApiBaseUrl && (
                  <p className="setting-error">{errors.transcriptionApiBaseUrl}</p>
                )}
              </div>

              <div className="setting-group">
                <label htmlFor="settings-tx-model">Transkripsiyon modeli</label>
                <input
                  id="settings-tx-model"
                  type="text"
                  value={draft.transcriptionModel ?? ""}
                  onChange={(e) => {
                    setDraft({
                      ...draft,
                      transcriptionModel: e.target.value || undefined,
                    });
                    if (errors.transcriptionModel) {
                      setErrors((p) => ({ ...p, transcriptionModel: "" }));
                    }
                  }}
                  placeholder={activeTxPreset?.defaultModels.transcription}
                  className={errors.transcriptionModel ? "input-error" : ""}
                />
                {errors.transcriptionModel && (
                  <p className="setting-error">{errors.transcriptionModel}</p>
                )}
              </div>

              {activeTxPreset?.requiresApiVersion && (
                <div className="setting-group">
                  <label htmlFor="settings-tx-azure-version">
                    Transkripsiyon Azure API version
                  </label>
                  <input
                    id="settings-tx-azure-version"
                    type="text"
                    value={draft.transcriptionAzureApiVersion ?? "2024-06-01"}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        transcriptionAzureApiVersion: e.target.value,
                      })
                    }
                  />
                </div>
              )}

              <button
                type="button"
                className="btn-secondary"
                onClick={handleTestTxConnection}
                disabled={txTesting}
                aria-label="Transkripsiyon bağlantısını test et"
              >
                {txTesting ? "Test ediliyor…" : "Transkripsiyon Bağlantısını Test Et"}
              </button>
              {txConnectionMsg && (
                <p
                  className={txConnectionOk ? "setting-success" : "setting-error"}
                  role="status"
                >
                  {txConnectionMsg}
                </p>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="setting-section">
        <div className="setting-section-title">Dosya Yolları</div>

        <div className="setting-group">
          <label htmlFor="settings-notes-dir">Notlar Dizini</label>
          <div className="input-with-browse">
            <input
              id="settings-notes-dir"
              type="text"
              value={draft.notesDir}
              onChange={(e) => setDraft({ ...draft, notesDir: e.target.value })}
            />
            <button
              type="button"
              className="btn-browse"
              onClick={() => handleBrowseDir("notesDir", "Notlar dizinini seç")}
              aria-label="Notlar dizini seç"
            >
              Gözat...
            </button>
          </div>
        </div>

        <div className="setting-group">
          <label htmlFor="settings-recordings-dir">Kayıtlar Dizini</label>
          <div className="input-with-browse">
            <input
              id="settings-recordings-dir"
              type="text"
              value={draft.recordingsDir}
              onChange={(e) =>
                setDraft({ ...draft, recordingsDir: e.target.value })
              }
            />
            <button
              type="button"
              className="btn-browse"
              onClick={() =>
                handleBrowseDir("recordingsDir", "Kayıtlar dizinini seç")
              }
              aria-label="Kayıtlar dizini seç"
            >
              Gözat...
            </button>
          </div>
        </div>
      </div>

      <div className="setting-section">
        <div className="setting-section-title">Obsidian Entegrasyonu</div>

        {vaults.length > 0 ? (
          <div className="setting-group">
            <label htmlFor="settings-obsidian-vault">Vault Seçin</label>
            <select
              id="settings-obsidian-vault"
              value={draft.obsidianVaultPath || ""}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  obsidianVaultPath: e.target.value || undefined,
                })
              }
              className="setting-select"
            >
              <option value="">Kapalı — Obsidian&apos;a gönderme</option>
              {vaults.map((v) => (
                <option key={v.path} value={v.path}>
                  {v.name}
                </option>
              ))}
            </select>
            <p className="setting-hint">
              {draft.obsidianVaultPath
                ? `Notlar "${getBasename(draft.obsidianVaultPath)}" vault'una otomatik kopyalanacak.`
                : "Bir vault seçerseniz notlar otomatik olarak Obsidian'a kopyalanır."}
            </p>
          </div>
        ) : (
          <div className="setting-group">
            <label htmlFor="settings-obsidian">Vault Yolu (opsiyonel)</label>
            <div className="input-with-browse">
              <input
                id="settings-obsidian"
                type="text"
                value={draft.obsidianVaultPath || ""}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    obsidianVaultPath: e.target.value || undefined,
                  })
                }
                placeholder="/Users/.../ObsidianVault"
              />
              <button
                type="button"
                className="btn-browse"
                onClick={() =>
                  handleBrowseDir("obsidianVaultPath", "Obsidian Vault seç")
                }
                aria-label="Obsidian Vault seç"
              >
                Gözat...
              </button>
            </div>
            <p className="setting-hint">
              Obsidian kurulu değil veya vault bulunamadı. Manuel yol girebilir veya seçebilirsiniz.
            </p>
          </div>
        )}
      </div>

      <button
        onClick={handleSave}
        className={`btn-save ${saved ? "saved" : ""}`}
        aria-label="Ayarları kaydet"
      >
        {saved ? "Kaydedildi ✓" : "Kaydet"}
      </button>
    </div>
  );
}
