import { invoke } from "@tauri-apps/api/core";

export interface DirectoryDialogOptions {
  title?: string;
  defaultPath?: string;
}

export interface SaveDialogFilter {
  name: string;
  extensions: string[];
}

export interface SaveDialogOptions {
  title?: string;
  defaultPath?: string;
  filters?: SaveDialogFilter[];
}

export async function pickDirectory(
  options: DirectoryDialogOptions = {}
): Promise<string | null> {
  const result = await invoke<string | string[] | null>("plugin:dialog|open", {
    options: {
      directory: true,
      multiple: false,
      title: options.title,
      defaultPath: options.defaultPath || undefined,
    },
  });

  if (Array.isArray(result)) {
    return result[0] ?? null;
  }
  return typeof result === "string" && result.trim() ? result : null;
}

export async function pickSavePath(
  options: SaveDialogOptions = {}
): Promise<string | null> {
  const result = await invoke<string | null>("plugin:dialog|save", {
    options: {
      title: options.title,
      defaultPath: options.defaultPath || undefined,
      filters: options.filters,
    },
  });

  return typeof result === "string" && result.trim() ? result : null;
}

export async function pickAudioFile(): Promise<string | null> {
  const result = await invoke<string | string[] | null>("plugin:dialog|open", {
    options: {
      multiple: false,
      directory: false,
      title: "Ses dosyası seç",
      filters: [
        {
          name: "Ses Dosyaları",
          extensions: ["wav", "mp3", "m4a", "ogg", "webm", "flac"],
        },
      ],
    },
  });

  if (Array.isArray(result)) {
    return result[0] ?? null;
  }
  return typeof result === "string" && result.trim() ? result : null;
}
