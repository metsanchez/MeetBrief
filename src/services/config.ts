import type { AppConfig } from "../types";
import {
  DEFAULT_PROVIDER_ID,
  getProviderPreset,
  normalizeProviderId,
} from "./providers";

export const CONFIG_DIR_NAME = ".meetbrief";
export const TMP_FALLBACK_ROOT = "/tmp/meetbrief";

const defaultPreset = getProviderPreset(DEFAULT_PROVIDER_ID)!;

export const DEFAULT_CONFIG: AppConfig = {
  apiKey: "",
  providerId: DEFAULT_PROVIDER_ID,
  apiBaseUrl: defaultPreset.baseUrl,
  chatModel: defaultPreset.defaultModels.chat,
  transcriptionModel: defaultPreset.defaultModels.transcription,
  useSeparateTranscriptionProvider: true,
  transcriptionProviderId: DEFAULT_PROVIDER_ID,
  transcriptionApiKey: "",
  transcriptionApiBaseUrl: defaultPreset.baseUrl,
  notesDir: "",
  recordingsDir: "",
  useLoopback: true,
  liveTranscription: true,
};

export interface ConfigPaths {
  base: string;
  configDir: string;
  configPath: string;
  defaultNotesDir: string;
  defaultRecordingsDir: string;
}

export interface ConfigFsAdapter {
  exists: (path: string) => Promise<boolean>;
  readTextFile: (path: string) => Promise<string>;
  writeTextFile: (path: string, content: string) => Promise<void>;
  mkdir: (path: string, options?: { recursive?: boolean }) => Promise<void>;
}

export interface LoadConfigOptions {
  homeDir: () => Promise<string>;
  fs: ConfigFsAdapter;
  baseConfig?: AppConfig;
}

export interface SaveConfigOptions {
  homeDir: () => Promise<string>;
  fs: Pick<ConfigFsAdapter, "mkdir" | "writeTextFile">;
}

export function normalizeHomeBase(home: string): string {
  if (home.endsWith("/") || home.endsWith("\\")) {
    return home;
  }
  const sep = home.includes("\\") ? "\\" : "/";
  return `${home}${sep}`;
}

export function resolveConfigPaths(home: string): ConfigPaths {
  const base = normalizeHomeBase(home);
  const configDir = `${base}${CONFIG_DIR_NAME}`;
  return {
    base,
    configDir,
    configPath: `${configDir}/config.json`,
    defaultNotesDir: `${configDir}/notes`,
    defaultRecordingsDir: `${configDir}/recordings`,
  };
}

export function getTmpFallbackPaths(): {
  notesDir: string;
  recordingsDir: string;
} {
  return {
    notesDir: `${TMP_FALLBACK_ROOT}/notes`,
    recordingsDir: `${TMP_FALLBACK_ROOT}/recordings`,
  };
}

function parseConfigJson(raw: string): Partial<AppConfig> {
  const parsed: unknown = JSON.parse(raw);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("Invalid config JSON structure");
  }
  return parsed as Partial<AppConfig>;
}

/**
 * Ensures transcription (STT) provider fields are always independently populated.
 * Legacy configs with `useSeparateTranscriptionProvider: false/undefined` are
 * hydrated seamlessly:
 * - if `transcriptionProviderId` was already set, keep those STT fields;
 * - else if the main chat provider supports transcription, copy it over so
 *   existing users keep working with zero re-entry;
 * - otherwise fall back to `local-whisper`.
 */
export function ensureSeparateTranscriptionConfig(
  config: AppConfig
): AppConfig {
  const mainPreset = getProviderPreset(normalizeProviderId(config.providerId));

  if (
    config.useSeparateTranscriptionProvider === true &&
    config.transcriptionProviderId?.trim()
  ) {
    const txPreset = getProviderPreset(
      normalizeProviderId(config.transcriptionProviderId)
    );
    return {
      ...config,
      useSeparateTranscriptionProvider: true,
      transcriptionProviderId: txPreset?.id ?? normalizeProviderId(config.transcriptionProviderId),
      transcriptionApiKey: config.transcriptionApiKey ?? "",
      transcriptionApiBaseUrl:
        config.transcriptionApiBaseUrl !== undefined &&
        config.transcriptionApiBaseUrl !== ""
          ? config.transcriptionApiBaseUrl
          : txPreset?.baseUrl ?? "",
    };
  }

  if (config.transcriptionProviderId?.trim()) {
    const txId = normalizeProviderId(config.transcriptionProviderId);
    const txPreset = getProviderPreset(txId);
    return {
      ...config,
      useSeparateTranscriptionProvider: true,
      transcriptionProviderId: txPreset?.id ?? txId,
      transcriptionApiKey: config.transcriptionApiKey ?? "",
      transcriptionApiBaseUrl:
        config.transcriptionApiBaseUrl?.trim()
          ? config.transcriptionApiBaseUrl
          : txPreset?.baseUrl ?? "",
      transcriptionModel:
        config.transcriptionModel !== undefined
          ? config.transcriptionModel
          : txPreset?.defaultModels.transcription ?? "",
      transcriptionAzureApiVersion:
        config.transcriptionAzureApiVersion ??
        (txPreset?.requiresApiVersion
          ? config.azureApiVersion ?? "2024-06-01"
          : undefined),
    };
  }

  if (mainPreset?.capabilities.transcription === true) {
    return {
      ...config,
      useSeparateTranscriptionProvider: true,
      transcriptionProviderId: mainPreset.id,
      transcriptionApiKey: config.transcriptionApiKey ?? config.apiKey ?? "",
      transcriptionApiBaseUrl:
        config.transcriptionApiBaseUrl?.trim()
          ? config.transcriptionApiBaseUrl
          : config.apiBaseUrl?.trim() || mainPreset.baseUrl,
      transcriptionModel:
        config.transcriptionModel !== undefined
          ? config.transcriptionModel
          : mainPreset.defaultModels.transcription ?? "",
      transcriptionAzureApiVersion:
        config.transcriptionAzureApiVersion ?? config.azureApiVersion,
    };
  }

  const fallbackPreset = getProviderPreset("local-whisper");
  return {
    ...config,
    useSeparateTranscriptionProvider: true,
    transcriptionProviderId: "local-whisper",
    transcriptionApiKey: config.transcriptionApiKey ?? "",
    transcriptionApiBaseUrl:
      config.transcriptionApiBaseUrl?.trim() ||
      fallbackPreset?.baseUrl ||
      "http://localhost:8000/v1",
    transcriptionModel: config.transcriptionModel ?? "",
  };
}

function withResolvedDirs(
  baseConfig: AppConfig,
  parsed: Partial<AppConfig>,
  paths: ConfigPaths
): AppConfig {
  const providerId =
    parsed.providerId !== undefined
      ? normalizeProviderId(
          typeof parsed.providerId === "string" ? parsed.providerId : undefined
        )
      : baseConfig.providerId;

  const hasExplicitTxProvider = parsed.transcriptionProviderId !== undefined;
  const transcriptionProviderId = hasExplicitTxProvider
    ? normalizeProviderId(
        typeof parsed.transcriptionProviderId === "string"
          ? parsed.transcriptionProviderId
          : undefined
      )
    : undefined;

  const notesDir =
    typeof parsed.notesDir === "string" && parsed.notesDir.trim()
      ? parsed.notesDir.trim()
      : paths.defaultNotesDir;

  const recordingsDir =
    typeof parsed.recordingsDir === "string" && parsed.recordingsDir.trim()
      ? parsed.recordingsDir.trim()
      : paths.defaultRecordingsDir;

  const uiLanguage =
    parsed.uiLanguage === "en" || parsed.uiLanguage === "tr"
      ? parsed.uiLanguage
      : baseConfig.uiLanguage;

  const { uiLanguage: _rawUiLanguage, ...restParsed } = parsed;

  const merged: AppConfig = {
    ...baseConfig,
    ...restParsed,
    providerId,
    transcriptionProviderId,
    ...(uiLanguage !== undefined ? { uiLanguage } : {}),
    apiKey: typeof parsed.apiKey === "string" ? parsed.apiKey : baseConfig.apiKey,
    apiBaseUrl:
      typeof parsed.apiBaseUrl === "string"
        ? parsed.apiBaseUrl
        : baseConfig.apiBaseUrl,
    chatModel: resolveSavedChatModel(parsed, providerId, baseConfig),
    transcriptionModel: resolveSavedTranscriptionModel(
      parsed,
      providerId,
      transcriptionProviderId,
      baseConfig
    ),
    notesDir,
    recordingsDir,
  };

  // Preserve explicit invalid/legacy transcriptionProviderId normalization while
  // ensuring STT config is always hydrated and independent.
  if (!hasExplicitTxProvider && !parsed.useSeparateTranscriptionProvider) {
    return ensureSeparateTranscriptionConfig({
      ...merged,
      useSeparateTranscriptionProvider: false,
      transcriptionProviderId: undefined,
      transcriptionApiKey:
        typeof parsed.transcriptionApiKey === "string"
          ? parsed.transcriptionApiKey
          : undefined,
      transcriptionApiBaseUrl:
        typeof parsed.transcriptionApiBaseUrl === "string"
          ? parsed.transcriptionApiBaseUrl
          : undefined,
    });
  }

  return ensureSeparateTranscriptionConfig(merged);
}

function resolveSavedChatModel(
  parsed: Partial<AppConfig>,
  providerId: string | undefined,
  baseConfig: AppConfig
): string | undefined {
  if (typeof parsed.chatModel === "string") {
    return parsed.chatModel;
  }
  const preset = getProviderPreset(normalizeProviderId(providerId));
  if (preset?.isLocal && !preset.defaultModels.chat.trim()) {
    return "";
  }
  return baseConfig.chatModel;
}

function resolveSavedTranscriptionModel(
  parsed: Partial<AppConfig>,
  providerId: string | undefined,
  transcriptionProviderId: string | undefined,
  baseConfig: AppConfig
): string | undefined {
  if (typeof parsed.transcriptionModel === "string") {
    return parsed.transcriptionModel;
  }
  const txId = transcriptionProviderId ?? providerId;
  const preset = getProviderPreset(normalizeProviderId(txId));
  if (
    preset?.isLocal &&
    !(preset.defaultModels.transcription ?? "").trim()
  ) {
    return "";
  }
  if (!preset?.capabilities.transcription) {
    return "";
  }
  return baseConfig.transcriptionModel;
}

export function localProviderNeedsChatModel(config: AppConfig): boolean {
  const preset = getProviderPreset(normalizeProviderId(config.providerId));
  if (!preset?.isLocal || !preset.capabilities.chat) return false;
  if (preset.defaultModels.chat.trim()) return false;
  return !config.chatModel?.trim();
}

export function pickSingleDiscoveredChatModel(
  models: readonly string[]
): string | null {
  const unique: string[] = [];
  const seen = new Set<string>();
  for (const raw of models) {
    const name = raw.trim();
    if (!name || seen.has(name)) continue;
    seen.add(name);
    unique.push(name);
  }
  return unique.length === 1 ? unique[0] : null;
}

export async function loadConfigWithMigration(
  options: LoadConfigOptions
): Promise<AppConfig> {
  const baseConfig = options.baseConfig ?? DEFAULT_CONFIG;

  let home: string;
  try {
    home = await options.homeDir();
    if (!home) {
      throw new Error("Empty home directory");
    }
  } catch {
    return {
      ...baseConfig,
      ...getTmpFallbackPaths(),
    };
  }

  const paths = resolveConfigPaths(home);
  const homeDefaults: AppConfig = {
    ...baseConfig,
    notesDir: paths.defaultNotesDir,
    recordingsDir: paths.defaultRecordingsDir,
  };

  let newConfigExists = false;
  try {
    newConfigExists = await options.fs.exists(paths.configPath);
  } catch {
    return homeDefaults;
  }

  if (newConfigExists) {
    try {
      const raw = await options.fs.readTextFile(paths.configPath);
      const parsed = parseConfigJson(raw);
      return withResolvedDirs(baseConfig, parsed, paths);
    } catch {
      return homeDefaults;
    }
  }

  return homeDefaults;
}

export async function saveConfigToDisk(
  newConfig: AppConfig,
  options: SaveConfigOptions
): Promise<string> {
  const home = await options.homeDir();
  if (!home) {
    throw new Error("Empty home directory");
  }
  const paths = resolveConfigPaths(home);
  await options.fs.mkdir(paths.configDir, { recursive: true });
  await options.fs.writeTextFile(
    paths.configPath,
    JSON.stringify(newConfig, null, 2)
  );
  return paths.configPath;
}
