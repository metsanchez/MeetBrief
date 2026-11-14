import { useState, useEffect } from "react";
import { invoke } from "@tauri-apps/api/core";
import type { AppConfig, MeetingType, AudioDevice } from "../types";
import {
  detectHostPlatform,
  obsidianConfigCandidates,
  pathBasename,
} from "../services/paths";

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
    const { homeDir, join, basename } = await import("@tauri-apps/api/path");
    const { readTextFile } = await import("@tauri-apps/plugin-fs");
    const home = await homeDir();
    const candidates = obsidianConfigCandidates(detectHostPlatform());

    let raw: string | null = null;
    for (const segments of candidates) {
      try {
        const configPath = await join(home, ...segments);
        raw = await readTextFile(configPath);
        break;
      } catch {
        /* sonraki aday */
      }
    }
    if (raw == null) return [];

    const data = JSON.parse(raw);
    if (!data?.vaults || typeof data.vaults !== "object") return [];

    const vaults: ObsidianVault[] = [];
    for (const v of Object.values(data.vaults) as { path?: string }[]) {
      if (!v?.path) continue;
      let name: string;
      try {
        name = await basename(v.path);
      } catch {
        name = pathBasename(v.path);
      }
      vaults.push({ name: name || v.path, path: v.path });
    }
    return vaults;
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

  useEffect(() => {
    detectObsidianVaults().then(setVaults);
    invoke<AudioDevice[]>("list_audio_devices")
      .then(setAudioDevices)
      .catch((e) => console.warn("Audio device listing failed:", e));
  }, []);

  function validate(): boolean {
    const errs: Record<string, string> = {};
    if (!draft.apiKey.trim()) {
      errs.apiKey = "API Key boş bırakılamaz";
    }
    if (!draft.apiBaseUrl.trim()) {
      errs.apiBaseUrl = "API URL boş bırakılamaz";
    } else {
      try {
        new URL(draft.apiBaseUrl);
      } catch {
        errs.apiBaseUrl = "Geçerli bir URL girin";
      }
    }
    setErrors(errs);
    return Object.keys(errs).length === 0;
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
        <div className="setting-section-title">API Yapılandırması</div>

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
            placeholder="Bearer token"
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
            className={errors.apiBaseUrl ? "input-error" : ""}
          />
          {errors.apiBaseUrl && <p className="setting-error">{errors.apiBaseUrl}</p>}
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
                ? `Notlar "${pathBasename(draft.obsidianVaultPath)}" vault'una otomatik kopyalanacak.`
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
              placeholder="…/Documents/ObsidianVault"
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
