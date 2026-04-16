import { useState, useEffect } from "react";
import { invoke } from "@tauri-apps/api/core";
import type { AppConfig, MeetingType, AudioDevice } from "../types";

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
  const [vaultsLoading, setVaultsLoading] = useState(false);
  const [audioDevices, setAudioDevices] = useState<AudioDevice[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [apiTestState, setApiTestState] = useState<"idle" | "testing" | "success" | "error">("idle");
  const [apiTestMessage, setApiTestMessage] = useState("");
  const [autostart, setAutostart] = useState(false);

  const refreshVaults = () => {
    setVaultsLoading(true);
    detectObsidianVaults()
      .then(setVaults)
      .finally(() => setVaultsLoading(false));
  };

  useEffect(() => {
    refreshVaults();
    invoke<AudioDevice[]>("list_audio_devices")
      .then(setAudioDevices)
      .catch((e) => console.warn("Audio device listing failed:", e));
    import("@tauri-apps/plugin-autostart").then(({ isEnabled }) =>
      isEnabled().then(setAutostart).catch(() => {})
    );
  }, []);

  const toggleAutostart = async () => {
    try {
      const { enable, disable } = await import("@tauri-apps/plugin-autostart");
      if (autostart) {
        await disable();
        setAutostart(false);
      } else {
        await enable();
        setAutostart(true);
      }
    } catch (e) {
      console.warn("Autostart toggle failed:", e);
    }
  };

  const testApiConnection = async () => {
    if (!draft.apiKey.trim() || !draft.apiBaseUrl.trim()) {
      setApiTestState("error");
      setApiTestMessage("API Key ve URL alanlarını doldurun");
      return;
    }

    setApiTestState("testing");
    setApiTestMessage("");

    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 15_000);

      const response = await fetch(draft.apiBaseUrl, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${draft.apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "anthropic/claude-sonnet-4-6",
          messages: [{ role: "user", content: "Merhaba, bu bir test mesajıdır. Sadece 'OK' yaz." }],
          max_tokens: 10,
        }),
        signal: controller.signal,
      });

      clearTimeout(timer);

      if (response.ok) {
        setApiTestState("success");
        setApiTestMessage("Bağlantı başarılı");
      } else if (response.status === 401 || response.status === 403) {
        setApiTestState("error");
        setApiTestMessage(`Yetkilendirme hatası (${response.status}) — API Key geçersiz`);
      } else {
        setApiTestState("error");
        setApiTestMessage(`API hatası: ${response.status} ${response.statusText}`);
      }
    } catch (err) {
      const error = err as Error;
      if (error.name === "AbortError") {
        setApiTestState("error");
        setApiTestMessage("Bağlantı zaman aşımına uğradı (15s)");
      } else {
        setApiTestState("error");
        setApiTestMessage("Bağlantı kurulamadı — URL'i kontrol edin");
      }
    }
  };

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

        <div className="setting-group">
          <button
            onClick={testApiConnection}
            disabled={apiTestState === "testing"}
            className={`btn-api-test ${apiTestState !== "idle" ? `api-test-${apiTestState}` : ""}`}
          >
            {apiTestState === "testing" ? (
              <><span className="spinner-small" /> Bağlantı test ediliyor…</>
            ) : apiTestState === "success" ? (
              "Bağlantı Başarılı"
            ) : apiTestState === "error" ? (
              "Tekrar Dene"
            ) : (
              "Bağlantıyı Test Et"
            )}
          </button>
          {apiTestMessage && (
            <p className={`setting-${apiTestState === "success" ? "success" : "error"}`}>
              {apiTestMessage}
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
            <div className="setting-label-row">
              <label htmlFor="settings-obsidian-vault">Vault Seçin</label>
              <button
                className="btn-inline-action"
                onClick={refreshVaults}
                disabled={vaultsLoading}
                title="Vault listesini yenile"
              >
                <span className={`refresh-icon ${vaultsLoading ? "spinning" : ""}`}>&#x21bb;</span>
              </button>
            </div>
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
            <div className="setting-label-row">
              <label htmlFor="settings-obsidian">Vault Yolu (opsiyonel)</label>
              <button
                className="btn-inline-action"
                onClick={refreshVaults}
                disabled={vaultsLoading}
                title="Vault listesini yenile"
              >
                <span className={`refresh-icon ${vaultsLoading ? "spinning" : ""}`}>&#x21bb;</span>
              </button>
            </div>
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

      <div className="setting-section">
        <div className="setting-section-title">Sistem</div>

        <div className="setting-group">
          <div className="toggle-row">
            <div>
              <label>Giriş'te Otomatik Başlat</label>
              <p className="setting-hint" style={{ marginTop: 2 }}>
                macOS oturumu açıldığında ZoomInOut otomatik başlar.
              </p>
            </div>
            <button
              className={`toggle-switch ${autostart ? "active" : ""}`}
              onClick={toggleAutostart}
              role="switch"
              aria-checked={autostart}
            >
              <span className="toggle-knob" />
            </button>
          </div>
        </div>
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
