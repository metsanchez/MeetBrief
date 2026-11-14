import { useState, useEffect } from "react";
import { invoke } from "@tauri-apps/api/core";
import type { AppConfig, MeetingType, AudioDevice } from "../types";
import {
  getProviderPreset,
  listProviderPresets,
  testProviderConnection,
  runtimeConfigFromApp,
} from "../services/providers";

interface Props {
  config: AppConfig;
  onSave: (config: AppConfig) => void;
}

interface ObsidianVault {
  name: string;
  path: string;
}

const MEETING_TYPES: { value: MeetingType; label: string }[] = [
  { value: "general", label: "Genel" },
  { value: "standup", label: "Standup" },
  { value: "retrospective", label: "Retrospektif" },
  { value: "one-on-one", label: "1:1" },
  { value: "planning", label: "Planlama" },
];

async function detectObsidianVaults(): Promise<ObsidianVault[]> {
  try {
    const { homeDir } = await import("@tauri-apps/api/path");
    const { readTextFile } = await import("@tauri-apps/plugin-fs");
    const home = await homeDir();
    const base = home.endsWith("/") ? home : `${home}/`;
    const configPath = `${base}Library/Application Support/obsidian/obsidian.json`;
    const raw = await readTextFile(configPath);
    const data = JSON.parse(raw);

    if (!data?.vaults || typeof data.vaults !== "object") return [];

    return Object.values(data.vaults)
      .filter((v: any) => v?.path)
      .map((v: any) => ({
        name: v.path.split("/").pop() || v.path,
        path: v.path,
      }));
  } catch {
    return [];
  }
}

export function SettingsScreen({ config, onSave }: Props) {
  const [draft, setDraft] = useState<AppConfig>({ ...config });
  const [saved, setSaved] = useState(false);
  const [vaults, setVaults] = useState<ObsidianVault[]>([]);
  const [audioDevices, setAudioDevices] = useState<AudioDevice[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [connectionMsg, setConnectionMsg] = useState<string>("");
  const [connectionOk, setConnectionOk] = useState<boolean | null>(null);
  const [testing, setTesting] = useState(false);

  const presets = listProviderPresets();
  const activePreset = getProviderPreset(draft.providerId ?? "openai");

  useEffect(() => {
    detectObsidianVaults().then(setVaults);
    invoke<AudioDevice[]>("list_audio_devices")
      .then(setAudioDevices)
      .catch((e) => console.warn("Audio device listing failed:", e));
  }, []);

  function applyProvider(providerId: string) {
    const preset = getProviderPreset(providerId);
    if (!preset) return;
    setDraft((prev) => ({
      ...prev,
      providerId: preset.id,
      apiBaseUrl: preset.baseUrl || prev.apiBaseUrl,
      chatModel: preset.defaultModels.chat,
      transcriptionModel: preset.defaultModels.transcription,
      azureApiVersion:
        preset.requiresApiVersion
          ? prev.azureApiVersion || "2024-06-01"
          : undefined,
    }));
    setConnectionMsg("");
    setConnectionOk(null);
  }

  function validate(): boolean {
    const errs: Record<string, string> = {};
    if (!draft.apiKey.trim()) {
      errs.apiKey = "API Key boş bırakılamaz";
    }
    const needsUrl =
      !activePreset?.baseUrl ||
      activePreset.id === "custom-openai" ||
      activePreset.id === "azure-openai" ||
      activePreset.id === "legacy-openai";
    if (needsUrl && !draft.apiBaseUrl.trim()) {
      errs.apiBaseUrl = "API URL boş bırakılamaz";
    } else if (draft.apiBaseUrl.trim()) {
      try {
        new URL(draft.apiBaseUrl);
      } catch {
        errs.apiBaseUrl = "Geçerli bir URL girin";
      }
    }
    setErrors(errs);
    return Object.keys(errs).length === 0;
  }

  async function handleTestConnection() {
    if (!validate()) return;
    setTesting(true);
    setConnectionMsg("");
    setConnectionOk(null);
    try {
      const result = await testProviderConnection(runtimeConfigFromApp(draft));
      setConnectionOk(result.ok);
      setConnectionMsg(result.message);
    } catch (e) {
      setConnectionOk(false);
      setConnectionMsg((e as Error).message);
    } finally {
      setTesting(false);
    }
  }

  const handleSave = () => {
    if (!validate()) return;
    onSave(draft);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <div className="screen settings-screen">
      <h1>Ayarlar</h1>

      <div className="setting-section">
        <div className="setting-section-title">Kayıt Yapılandırması</div>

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
            {MEETING_TYPES.map((mt) => (
              <button
                key={mt.value}
                role="radio"
                aria-checked={draft.defaultMeetingType === mt.value}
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
      </div>

      <div className="setting-section">
        <div className="setting-section-title">AI Sağlayıcı</div>

        <div className="setting-group">
          <label id="settings-provider-label">Sağlayıcı seçin</label>
          <div
            className="provider-grid"
            role="radiogroup"
            aria-labelledby="settings-provider-label"
          >
            {presets.map((p) => {
              const selected = (draft.providerId ?? "openai") === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  className={`provider-card ${selected ? "selected" : ""} ${p.featured ? "" : "legacy"}`}
                  onClick={() => applyProvider(p.id)}
                >
                  <span className="provider-card-name">{p.displayName}</span>
                  <span className="provider-card-meta">
                    {p.capabilities.transcription ? "Chat + Transkripsiyon" : "Yalnızca chat"}
                    {!p.featured ? " · Legacy" : ""}
                  </span>
                </button>
              );
            })}
          </div>
          {activePreset?.notes && (
            <p className="setting-hint">{activePreset.notes}</p>
          )}
        </div>

        <div className="setting-section-title setting-subsection">Bağlantı</div>

        <div className="setting-group">
          <label htmlFor="settings-api-key">API Key</label>
          <input
            id="settings-api-key"
            type="password"
            value={draft.apiKey}
            onChange={(e) => {
              setDraft({ ...draft, apiKey: e.target.value });
              if (errors.apiKey) setErrors((p) => ({ ...p, apiKey: "" }));
            }}
            placeholder="API anahtarı"
            className={errors.apiKey ? "input-error" : ""}
          />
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
            onChange={(e) =>
              setDraft({ ...draft, chatModel: e.target.value || undefined })
            }
            placeholder={activePreset?.defaultModels.chat}
          />
        </div>

        {activePreset?.capabilities.transcription !== false && (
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
            className="btn-save"
            onClick={handleTestConnection}
            disabled={testing}
            aria-label="Bağlantıyı test et"
          >
            {testing ? "Test ediliyor…" : "Bağlantıyı test et"}
          </button>
          {connectionMsg && (
            <p
              className={connectionOk ? "setting-hint" : "setting-error"}
              role="status"
            >
              {connectionMsg}
            </p>
          )}
        </div>
      </div>

      <div className="setting-section">
        <div className="setting-section-title">Dosya Yolları</div>

        <div className="setting-group">
          <label htmlFor="settings-notes-dir">Notlar Dizini</label>
          <input
            id="settings-notes-dir"
            type="text"
            value={draft.notesDir}
            onChange={(e) => setDraft({ ...draft, notesDir: e.target.value })}
          />
        </div>

        <div className="setting-group">
          <label htmlFor="settings-recordings-dir">Kayıtlar Dizini</label>
          <input
            id="settings-recordings-dir"
            type="text"
            value={draft.recordingsDir}
            onChange={(e) =>
              setDraft({ ...draft, recordingsDir: e.target.value })
            }
          />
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
              <option value="">Kapalı — Obsidian'a gönderme</option>
              {vaults.map((v) => (
                <option key={v.path} value={v.path}>
                  {v.name}
                </option>
              ))}
            </select>
            <p className="setting-hint">
              {draft.obsidianVaultPath
                ? `Notlar "${draft.obsidianVaultPath.split("/").pop()}" vault'una otomatik kopyalanacak.`
                : "Bir vault seçerseniz notlar otomatik olarak Obsidian'a kopyalanır."}
            </p>
          </div>
        ) : (
          <div className="setting-group">
            <label htmlFor="settings-obsidian">Vault Yolu (opsiyonel)</label>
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
            <p className="setting-hint">
              Obsidian kurulu değil veya vault bulunamadı. Manuel yol girebilirsiniz.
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
