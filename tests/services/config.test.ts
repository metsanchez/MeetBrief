import { describe, it, expect, vi } from "vitest";
import {
  DEFAULT_CONFIG,
  ensureSeparateTranscriptionConfig,
  getTmpFallbackPaths,
  loadConfigWithMigration,
  normalizeHomeBase,
  resolveConfigPaths,
  saveConfigToDisk,
  type ConfigFsAdapter,
} from "../../src/services/config";

interface MemoryFsState {
  files: Record<string, string>;
  dirs: string[];
  written: Array<{ path: string; content: string }>;
  readPaths: string[];
}

function createMemoryFs(
  initialFiles: Record<string, string> = {},
  overrides: Partial<ConfigFsAdapter> = {}
): { fs: ConfigFsAdapter; state: MemoryFsState } {
  const state: MemoryFsState = {
    files: { ...initialFiles },
    dirs: [],
    written: [],
    readPaths: [],
  };

  const fs: ConfigFsAdapter = {
    exists: vi.fn(async (path: string) => path in state.files),
    readTextFile: vi.fn(async (path: string) => {
      state.readPaths.push(path);
      if (!(path in state.files)) {
        throw new Error(`ENOENT: ${path}`);
      }
      return state.files[path];
    }),
    writeTextFile: vi.fn(async (path: string, content: string) => {
      state.files[path] = content;
      state.written.push({ path, content });
    }),
    mkdir: vi.fn(async (path: string) => {
      state.dirs.push(path);
    }),
    ...overrides,
  };

  return { fs, state };
}

describe("config path helpers", () => {
  it.each([
    { input: "/Users/alice", expected: "/Users/alice/" },
    { input: "/Users/alice/", expected: "/Users/alice/" },
    { input: "/", expected: "/" },
    { input: "C:\\Users\\user", expected: "C:\\Users\\user\\" },
    { input: "C:\\Users\\user\\", expected: "C:\\Users\\user\\" },
    { input: "C:\\", expected: "C:\\" },
    { input: "\\\\server\\share", expected: "\\\\server\\share\\" },
    { input: "\\\\server\\share\\", expected: "\\\\server\\share\\" },
  ])("normalizes home base $input -> $expected without mixed \\/", ({ input, expected }) => {
    const base = normalizeHomeBase(input);
    expect(base).toBe(expected);
    expect(base).not.toContain("\\/");
  });

  it.each([
    {
      label: "Unix home",
      home: "/home/alice",
      expectedBase: "/home/alice/",
      expectedConfigDir: "/home/alice/.meetbrief",
    },
    {
      label: "Windows home with trailing backslash",
      home: "C:\\Users\\user\\",
      expectedBase: "C:\\Users\\user\\",
      expectedConfigDir: "C:\\Users\\user\\.meetbrief",
    },
    {
      label: "Windows home without trailing backslash",
      home: "C:\\Users\\user",
      expectedBase: "C:\\Users\\user\\",
      expectedConfigDir: "C:\\Users\\user\\.meetbrief",
    },
  ])("resolves .meetbrief paths for $label", ({ home, expectedBase, expectedConfigDir }) => {
    const paths = resolveConfigPaths(home);

    expect(paths.base).toBe(expectedBase);
    expect(paths.configDir).toBe(expectedConfigDir);
    expect(paths.configPath).toBe(`${expectedConfigDir}/config.json`);
    expect(paths.defaultNotesDir).toBe(`${expectedConfigDir}/notes`);
    expect(paths.defaultRecordingsDir).toBe(`${expectedConfigDir}/recordings`);
    expect(paths.configPath).not.toContain("\\/");
  });

  it("returns /tmp/meetbrief fallback paths", () => {
    expect(getTmpFallbackPaths()).toEqual({
      notesDir: "/tmp/meetbrief/notes",
      recordingsDir: "/tmp/meetbrief/recordings",
    });
  });
});

describe("loadConfigWithMigration", () => {
  it.each([
    { label: "homeDir rejects", homeDir: async () => { throw new Error("no home"); } },
    { label: "homeDir returns empty string", homeDir: async () => "" },
  ])("falls back to /tmp/meetbrief when $label", async ({ homeDir }) => {
    const { fs } = createMemoryFs();
    const cfg = await loadConfigWithMigration({ homeDir, fs });

    expect(cfg.notesDir).toBe("/tmp/meetbrief/notes");
    expect(cfg.recordingsDir).toBe("/tmp/meetbrief/recordings");
    expect(fs.exists).not.toHaveBeenCalled();
  });

  it("returns .meetbrief defaults on fresh install without writing", async () => {
    const { fs, state } = createMemoryFs();
    const cfg = await loadConfigWithMigration({
      homeDir: async () => "/Users/alice",
      fs,
    });

    expect(cfg.notesDir).toBe("/Users/alice/.meetbrief/notes");
    expect(cfg.recordingsDir).toBe("/Users/alice/.meetbrief/recordings");
    expect(cfg.providerId).toBe(DEFAULT_CONFIG.providerId);
    expect(state.written).toHaveLength(0);
  });

  it("reads existing .meetbrief/config.json directly", async () => {
    const newPath = "/Users/alice/.meetbrief/config.json";
    const { fs, state } = createMemoryFs({
      [newPath]: JSON.stringify({
        apiKey: "sk-current",
        providerId: "openai",
        notesDir: "",
      }),
    });

    const cfg = await loadConfigWithMigration({
      homeDir: async () => "/Users/alice",
      fs,
    });

    expect(cfg.apiKey).toBe("sk-current");
    expect(cfg.notesDir).toBe("/Users/alice/.meetbrief/notes");
    expect(cfg.recordingsDir).toBe("/Users/alice/.meetbrief/recordings");
    expect(state.readPaths).toEqual([newPath]);
    expect(state.written).toHaveLength(0);
  });

  it("normalizes unknown providerId, whitespace dirs, and non-string apiKey/apiBaseUrl safely", async () => {
    const cfgPath = "/Users/alice/.meetbrief/config.json";
    const { fs } = createMemoryFs({
      [cfgPath]: JSON.stringify({
        providerId: "retired-unknown-provider",
        transcriptionProviderId: "bad-tx-id",
        apiKey: null,
        apiBaseUrl: 12345,
        notesDir: "   ",
        recordingsDir: "",
      }),
    });

    const cfg = await loadConfigWithMigration({
      homeDir: async () => "/Users/alice",
      fs,
    });

    expect(cfg.providerId).toBe(DEFAULT_CONFIG.providerId);
    expect(cfg.transcriptionProviderId).toBe(DEFAULT_CONFIG.providerId);
    expect(cfg.apiKey).toBe("");
    expect(cfg.apiBaseUrl).toBe(DEFAULT_CONFIG.apiBaseUrl);
    expect(cfg.notesDir).toBe("/Users/alice/.meetbrief/notes");
    expect(cfg.recordingsDir).toBe("/Users/alice/.meetbrief/recordings");
  });

  it("preserves valid uiLanguage (en/tr) and discards invalid uiLanguage values", async () => {
    const cfgPath = "/Users/alice/.meetbrief/config.json";

    const { fs: fsEn } = createMemoryFs({
      [cfgPath]: JSON.stringify({ uiLanguage: "en" }),
    });
    const cfgEn = await loadConfigWithMigration({
      homeDir: async () => "/Users/alice",
      fs: fsEn,
    });
    expect(cfgEn.uiLanguage).toBe("en");

    const { fs: fsInvalid } = createMemoryFs({
      [cfgPath]: JSON.stringify({ uiLanguage: "fr" }),
    });
    const cfgInvalid = await loadConfigWithMigration({
      homeDir: async () => "/Users/alice",
      fs: fsInvalid,
    });
    expect(cfgInvalid.uiLanguage).toBeUndefined();
  });

  it.each([
    {
      label: "readTextFile throws",
      rawContent: "unused",
      readOverride: async () => {
        throw new Error("EACCES: permission denied");
      },
    },
    {
      label: "JSON.parse fails on corrupted file",
      rawContent: "{not valid json",
      readOverride: undefined,
    },
    {
      label: "JSON parses to non-object (array)",
      rawContent: "[]",
      readOverride: undefined,
    },
  ])(
    "returns home defaults without overwriting .meetbrief/config.json when it exists and $label",
    async ({ rawContent, readOverride }) => {
      const newPath = "/Users/alice/.meetbrief/config.json";

      const { fs, state } = createMemoryFs(
        {
          [newPath]: rawContent,
        },
        readOverride ? { readTextFile: vi.fn(readOverride) } : {}
      );

      const cfg = await loadConfigWithMigration({
        homeDir: async () => "/Users/alice",
        fs,
      });

      expect(cfg.apiKey).toBe("");
      expect(cfg.notesDir).toBe("/Users/alice/.meetbrief/notes");
      expect(cfg.recordingsDir).toBe("/Users/alice/.meetbrief/recordings");
      expect(state.written).toHaveLength(0);
      expect(state.files[newPath]).toBe(rawContent);
    }
  );

  it("returns home defaults without writing when exists() throws on config check", async () => {
    const { fs, state } = createMemoryFs(
      {},
      {
        exists: vi.fn(async () => {
          throw new Error("EIO: fs unavailable");
        }),
      }
    );

    const cfg = await loadConfigWithMigration({
      homeDir: async () => "/Users/alice",
      fs,
    });

    expect(cfg.apiKey).toBe("");
    expect(cfg.notesDir).toBe("/Users/alice/.meetbrief/notes");
    expect(cfg.recordingsDir).toBe("/Users/alice/.meetbrief/recordings");
    expect(state.readPaths).toHaveLength(0);
    expect(state.written).toHaveLength(0);
  });
});

describe("saveConfigToDisk", () => {
  it("writes config JSON to .meetbrief/config.json", async () => {
    const { fs, state } = createMemoryFs();
    const toSave = {
      ...DEFAULT_CONFIG,
      apiKey: "sk-test-123",
      notesDir: "C:\\Users\\user\\.meetbrief/notes",
      recordingsDir: "C:\\Users\\user\\.meetbrief/recordings",
    };

    const savedPath = await saveConfigToDisk(toSave, {
      homeDir: async () => "C:\\Users\\user\\",
      fs,
    });

    expect(savedPath).toBe("C:\\Users\\user\\.meetbrief/config.json");
    expect(fs.mkdir).toHaveBeenCalledWith("C:\\Users\\user\\.meetbrief", { recursive: true });
    expect(state.written).toHaveLength(1);
    expect(state.written[0].path).toBe("C:\\Users\\user\\.meetbrief/config.json");
    expect(JSON.parse(state.written[0].content)).toEqual(toSave);
  });

  it("detects a local provider whose saved config has no chat model", async () => {
    const { localProviderNeedsChatModel, pickSingleDiscoveredChatModel } =
      await import("../../src/services/config");

    expect(
      localProviderNeedsChatModel({
        ...DEFAULT_CONFIG,
        providerId: "ollama",
        chatModel: "",
      })
    ).toBe(true);
    expect(
      localProviderNeedsChatModel({
        ...DEFAULT_CONFIG,
        providerId: "ollama",
        chatModel: "llama3.1:8b",
      })
    ).toBe(false);
    expect(
      localProviderNeedsChatModel({
        ...DEFAULT_CONFIG,
        providerId: "openai",
        apiKey: "sk-test",
        chatModel: "",
      })
    ).toBe(false);
    expect(pickSingleDiscoveredChatModel(["llama3.1:8b"])).toBe("llama3.1:8b");
    expect(pickSingleDiscoveredChatModel(["a", "b"])).toBeNull();
    expect(pickSingleDiscoveredChatModel([])).toBeNull();
  });

  it("does not inherit a cloud default model when a saved local provider omits chatModel", async () => {
    const { fs } = createMemoryFs({
      "/Users/alice/.meetbrief/config.json": JSON.stringify({
        providerId: "ollama",
        apiBaseUrl: "http://localhost:11434/v1",
        apiKey: "",
      }),
    });
    const cfg = await loadConfigWithMigration({
      homeDir: async () => "/Users/alice",
      fs,
    });
    expect(cfg.providerId).toBe("ollama");
    expect(cfg.chatModel ?? "").toBe("");
  });

  it("throws when homeDir returns empty string", async () => {
    const { fs } = createMemoryFs();
    await expect(
      saveConfigToDisk(DEFAULT_CONFIG, {
        homeDir: async () => "",
        fs,
      })
    ).rejects.toThrow(/Empty home directory/);
  });

  it("hydrates legacy configs via ensureSeparateTranscriptionConfig for STT-capable and chat-only providers", () => {
    const fromOpenAi = ensureSeparateTranscriptionConfig({
      ...DEFAULT_CONFIG,
      providerId: "openai",
      apiKey: "sk-legacy",
      apiBaseUrl: "https://api.openai.com/v1",
      useSeparateTranscriptionProvider: false,
      transcriptionProviderId: undefined,
      transcriptionApiKey: undefined,
      transcriptionApiBaseUrl: undefined,
    });
    expect(fromOpenAi.useSeparateTranscriptionProvider).toBe(true);
    expect(fromOpenAi.transcriptionProviderId).toBe("openai");
    expect(fromOpenAi.transcriptionApiKey).toBe("sk-legacy");

    const fromAnthropic = ensureSeparateTranscriptionConfig({
      ...DEFAULT_CONFIG,
      providerId: "anthropic",
      apiKey: "sk-ant-legacy",
      apiBaseUrl: "https://api.anthropic.com",
      useSeparateTranscriptionProvider: false,
      transcriptionProviderId: undefined,
      transcriptionApiKey: undefined,
      transcriptionApiBaseUrl: undefined,
      transcriptionModel: undefined,
    });
    expect(fromAnthropic.useSeparateTranscriptionProvider).toBe(true);
    expect(fromAnthropic.transcriptionProviderId).toBe("local-whisper");
    expect(fromAnthropic.transcriptionApiKey).toBe("");
    expect(fromAnthropic.transcriptionModel).toBe("");
  });
});
