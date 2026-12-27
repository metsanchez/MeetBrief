import type { AppConfig } from "../types";
import { DEFAULT_PROVIDER_ID, getProviderPreset } from "./providers";

export const CONFIG_DIR_NAME = ".meetbrief";
export const LEGACY_CONFIG_DIR_NAME = ".zoomnotetaker";
export const TMP_FALLBACK_ROOT = "/tmp/meetbrief";

const defaultPreset = getProviderPreset(DEFAULT_PROVIDER_ID)!;

export const DEFAULT_CONFIG: AppConfig = {
  apiKey: "",
  providerId: DEFAULT_PROVIDER_ID,
  apiBaseUrl: defaultPreset.baseUrl,
  chatModel: defaultPreset.defaultModels.chat,
  transcriptionModel: defaultPreset.defaultModels.transcription,
  notesDir: "",
  recordingsDir: "",
  useLoopback: true,
  liveTranscription: true,
};

export interface ConfigPaths {
  base: string;
  configDir: string;
  configPath: string;
  legacyConfigDir: string;
  legacyConfigPath: string;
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
  const legacyConfigDir = `${base}${LEGACY_CONFIG_DIR_NAME}`;
  return {
    base,
    configDir,
    configPath: `${configDir}/config.json`,
    legacyConfigDir,
    legacyConfigPath: `${legacyConfigDir}/config.json`,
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

function withResolvedDirs(
  baseConfig: AppConfig,
  parsed: Partial<AppConfig>,
  paths: ConfigPaths
): AppConfig {
  return {
    ...baseConfig,
    ...parsed,
    notesDir: parsed.notesDir || paths.defaultNotesDir,
    recordingsDir: parsed.recordingsDir || paths.defaultRecordingsDir,
  };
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
      // Do NOT fall back to legacy config or overwrite the existing file
      return homeDefaults;
    }
  }

  try {
    const legacyExists = await options.fs.exists(paths.legacyConfigPath);
    if (!legacyExists) {
      return homeDefaults;
    }

    const legacyRaw = await options.fs.readTextFile(paths.legacyConfigPath);
    const parsedLegacy = parseConfigJson(legacyRaw);
    const migrated = withResolvedDirs(baseConfig, parsedLegacy, paths);

    try {
      await options.fs.mkdir(paths.configDir, { recursive: true });
      await options.fs.writeTextFile(
        paths.configPath,
        JSON.stringify(migrated, null, 2)
      );
    } catch {
      // Best-effort persistence; return migrated config even if write fails
    }

    return migrated;
  } catch {
    return homeDefaults;
  }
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
