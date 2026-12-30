import { invoke } from "@tauri-apps/api/core";
import type {
  HardwareProfile,
  LocalWhisperProgress,
  LocalWhisperStatus,
} from "../types";

export const LOCAL_WHISPER_PROGRESS_EVENT = "local-whisper-progress";

export function isLocalWhisperAvailable(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof (window as unknown as Record<string, unknown>).__TAURI_INTERNALS__ !==
      "undefined"
  );
}

function isHardwareProfile(value: unknown): value is HardwareProfile {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const candidate = value as Partial<HardwareProfile>;
  return Array.isArray(candidate.recommendations);
}

function isLocalWhisperStatus(value: unknown): value is LocalWhisperStatus {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const candidate = value as Partial<LocalWhisperStatus>;
  return (
    typeof candidate.running === "boolean" &&
    typeof candidate.baseUrl === "string"
  );
}

export async function inspectLocalHardware(): Promise<HardwareProfile | null> {
  if (!isLocalWhisperAvailable()) return null;
  try {
    const result = await invoke<unknown>("inspect_local_hardware");
    return isHardwareProfile(result) ? result : null;
  } catch (err) {
    console.warn("inspect_local_hardware failed:", err);
    return null;
  }
}

export async function getLocalWhisperStatus(): Promise<LocalWhisperStatus | null> {
  if (!isLocalWhisperAvailable()) return null;
  try {
    const result = await invoke<unknown>("get_local_whisper_status");
    return isLocalWhisperStatus(result) ? result : null;
  } catch (err) {
    console.warn("get_local_whisper_status failed:", err);
    return null;
  }
}

export async function installLocalWhisperModel(
  modelId: string
): Promise<LocalWhisperStatus> {
  if (!isLocalWhisperAvailable()) {
    throw new Error("TAURI_RUNTIME_REQUIRED");
  }
  return invoke<LocalWhisperStatus>("install_local_whisper_model", { modelId });
}

export async function startLocalWhisper(
  modelId: string
): Promise<LocalWhisperStatus> {
  if (!isLocalWhisperAvailable()) {
    throw new Error("TAURI_RUNTIME_REQUIRED");
  }
  return invoke<LocalWhisperStatus>("start_local_whisper", { modelId });
}

export async function stopLocalWhisper(): Promise<LocalWhisperStatus> {
  if (!isLocalWhisperAvailable()) {
    throw new Error("TAURI_RUNTIME_REQUIRED");
  }
  return invoke<LocalWhisperStatus>("stop_local_whisper");
}

export async function subscribeLocalWhisperProgress(
  callback: (progress: LocalWhisperProgress) => void
): Promise<() => void> {
  if (!isLocalWhisperAvailable()) {
    return () => {};
  }
  try {
    const { listen } = await import("@tauri-apps/api/event");
    const unlisten = await listen<LocalWhisperProgress>(
      LOCAL_WHISPER_PROGRESS_EVENT,
      (event) => {
        if (event && event.payload) {
          callback(event.payload);
        }
      }
    );
    return unlisten;
  } catch (err) {
    console.warn("Failed to subscribe to local-whisper-progress:", err);
    return () => {};
  }
}
