import { useState, useEffect } from "react";
import { invoke } from "@tauri-apps/api/core";

interface Props {
  onComplete: () => void;
}

export function OnboardingScreen({ onComplete }: Props) {
  const [micGranted, setMicGranted] = useState<boolean | null>(null);
  const [notifGranted, setNotifGranted] = useState<boolean | null>(null);
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    checkPermissions();
  }, []);

  async function checkPermissions() {
    try {
      const { isPermissionGranted } = await import("@tauri-apps/plugin-notification");
      const notif = await isPermissionGranted();
      setNotifGranted(notif);
    } catch {
      setNotifGranted(false);
    }

    try {
      const devices = await invoke<any[]>("list_audio_devices");
      setMicGranted(devices.length > 0);
    } catch {
      setMicGranted(false);
    }
  }

  async function requestPermissions() {
    setChecking(true);

    try {
      const { isPermissionGranted, requestPermission } = await import("@tauri-apps/plugin-notification");
      let permitted = await isPermissionGranted();
      if (!permitted) {
        const perm = await requestPermission();
        permitted = perm === "granted";
      }
      setNotifGranted(permitted);
    } catch {
      setNotifGranted(false);
    }

    try {
      const devices = await invoke<any[]>("list_audio_devices");
      setMicGranted(devices.length > 0);
      if (devices.length === 0) {
        // cpal üzerinden cihaz listelemek macOS'ta mikrofon izni tetikler
        await invoke("list_audio_devices");
        const retry = await invoke<any[]>("list_audio_devices");
        setMicGranted(retry.length > 0);
      }
    } catch {
      setMicGranted(false);
    }

    setChecking(false);
  }

  const allGranted = micGranted === true && notifGranted === true;

  return (
    <div className="onboarding-screen">
      <div className="onboarding-icon">&#127908;</div>
      <h1>ZoomInOut'a Hoş Geldiniz</h1>
      <p className="onboarding-subtitle">
        Toplantılarınızı kaydetmek ve not almak için birkaç sistem iznine ihtiyacımız var.
      </p>

      <div className="permission-list">
        <div className={`permission-item ${micGranted ? "granted" : ""}`}>
          <span className="permission-icon">&#127897;</span>
          <div className="permission-info">
            <strong>Mikrofon Erişimi</strong>
            <span>Toplantı seslerini kaydetmek için gerekli</span>
          </div>
          <span className="permission-status">
            {micGranted === null ? "..." : micGranted ? "✓" : "○"}
          </span>
        </div>

        <div className={`permission-item ${notifGranted ? "granted" : ""}`}>
          <span className="permission-icon">&#128276;</span>
          <div className="permission-info">
            <strong>Bildirimler</strong>
            <span>Notlar hazır olduğunda bilgi almak için</span>
          </div>
          <span className="permission-status">
            {notifGranted === null ? "..." : notifGranted ? "✓" : "○"}
          </span>
        </div>
      </div>

      {allGranted ? (
        <button className="btn-onboarding" onClick={onComplete}>
          Başlayalım
        </button>
      ) : (
        <button
          className="btn-onboarding"
          onClick={requestPermissions}
          disabled={checking}
        >
          {checking ? "Kontrol ediliyor..." : "İzinleri Ver"}
        </button>
      )}

      <button className="btn-skip" onClick={onComplete}>
        Şimdilik Atla
      </button>
    </div>
  );
}
