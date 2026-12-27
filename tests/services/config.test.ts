import { describe, it, expect, vi } from "vitest";
import {
  DEFAULT_CONFIG,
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
    expect(paths.legacyConfigPath).toBe(`${expectedBase}.zoomnotetaker/config.json`);
    expect(paths.configPath).not.toContain("\\/");
    expect(paths.legacyConfigPath).not.toContain("\\/");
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

  it("reads existing .meetbrief/config.json directly without reading legacy config", async () => {
    const newPath = "/Users/alice/.meetbrief/config.json";
    const legacyPath = "/Users/alice/.zoomnotetaker/config.json";
    const { fs, state } = createMemoryFs({
      [newPath]: JSON.stringify({
        apiKey: "sk-current",
        providerId: "openai",
        notesDir: "",
      }),
      [legacyPath]: JSON.stringify({ apiKey: "sk-legacy" }),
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

  it("migrates legacy .zoomnotetaker/config.json when .meetbrief/config.json does not exist", async () => {
    const legacyPath = "C:\\Users\\user\\.zoomnotetaker/config.json";
    const newPath = "C:\\Users\\user\\.meetbrief/config.json";
    const { fs, state } = createMemoryFs({
      [legacyPath]: JSON.stringify({
        apiKey: "sk-legacy-secret",
        providerId: "anthropic",
        chatModel: "claude-sonnet-4-20250514",
        notesDir: "D:\\MyNotes",
        recordingsDir: "",
        useLoopback: false,
      }),
    });

    const cfg = await loadConfigWithMigration({
      homeDir: async () => "C:\\Users\\user\\",
      fs,
    });

    expect(cfg.apiKey).toBe("sk-legacy-secret");
    expect(cfg.providerId).toBe("anthropic");
    expect(cfg.chatModel).toBe("claude-sonnet-4-20250514");
    expect(cfg.notesDir).toBe("D:\\MyNotes");
    expect(cfg.recordingsDir).toBe("C:\\Users\\user\\.meetbrief/recordings");
    expect(cfg.useLoopback).toBe(false);

    expect(fs.mkdir).toHaveBeenCalledWith("C:\\Users\\user\\.meetbrief", { recursive: true });
    expect(state.written).toHaveLength(1);
    expect(state.written[0].path).toBe(newPath);
    expect(JSON.parse(state.written[0].content)).toMatchObject({
      apiKey: "sk-legacy-secret",
      providerId: "anthropic",
      notesDir: "D:\\MyNotes",
      recordingsDir: "C:\\Users\\user\\.meetbrief/recordings",
    });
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
    "does NOT fall back to legacy or overwrite .meetbrief/config.json when it exists and $label",
    async ({ rawContent, readOverride }) => {
      const newPath = "/Users/alice/.meetbrief/config.json";
      const legacyPath = "/Users/alice/.zoomnotetaker/config.json";

      const { fs, state } = createMemoryFs(
        {
          [newPath]: rawContent,
          [legacyPath]: JSON.stringify({
            apiKey: "sk-legacy-should-not-load",
            providerId: "openai",
          }),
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
      expect(state.readPaths).not.toContain(legacyPath);
      expect(state.written).toHaveLength(0);
      expect(state.files[newPath]).toBe(rawContent);
    }
  );

  it("returns home defaults without writing when exists() throws on new config check", async () => {
    const { fs, state } = createMemoryFs(
      {
        "/Users/alice/.zoomnotetaker/config.json": JSON.stringify({ apiKey: "sk-legacy" }),
      },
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

  it("returns home defaults when exists() throws on legacy config check", async () => {
    const newPath = "/Users/alice/.meetbrief/config.json";
    const legacyPath = "/Users/alice/.zoomnotetaker/config.json";
    const { fs, state } = createMemoryFs(
      {},
      {
        exists: vi.fn(async (path: string) => {
          if (path === newPath) return false;
          if (path === legacyPath) throw new Error("EACCES: legacy dir unreadable");
          return false;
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
    expect(state.written).toHaveLength(0);
  });

  it.each([
    {
      label: "mkdir throws",
      overrides: {
        mkdir: vi.fn(async () => {
          throw new Error("EROFS: read-only file system");
        }),
      },
    },
    {
      label: "writeTextFile throws",
      overrides: {
        writeTextFile: vi.fn(async () => {
          throw new Error("ENOSPC: disk full");
        }),
      },
    },
  ])(
    "still returns migrated legacy config when $label during best-effort persistence",
    async ({ overrides }) => {
      const legacyPath = "/Users/alice/.zoomnotetaker/config.json";
      const { fs } = createMemoryFs(
        {
          [legacyPath]: JSON.stringify({
            apiKey: "sk-legacy-ok",
            notesDir: "",
            recordingsDir: "/Users/alice/CustomRecs",
          }),
        },
        overrides
      );

      const cfg = await loadConfigWithMigration({
        homeDir: async () => "/Users/alice",
        fs,
      });

      expect(cfg.apiKey).toBe("sk-legacy-ok");
      expect(cfg.notesDir).toBe("/Users/alice/.meetbrief/notes");
      expect(cfg.recordingsDir).toBe("/Users/alice/CustomRecs");
    }
  );

  it("falls back to home defaults when legacy .zoomnotetaker/config.json is corrupt", async () => {
    const legacyPath = "/Users/alice/.zoomnotetaker/config.json";
    const { fs, state } = createMemoryFs({
      [legacyPath]: "{corrupt-legacy-json",
    });

    const cfg = await loadConfigWithMigration({
      homeDir: async () => "/Users/alice",
      fs,
    });

    expect(cfg.apiKey).toBe("");
    expect(cfg.notesDir).toBe("/Users/alice/.meetbrief/notes");
    expect(cfg.recordingsDir).toBe("/Users/alice/.meetbrief/recordings");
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

  it("throws when homeDir returns empty string", async () => {
    const { fs } = createMemoryFs();
    await expect(
      saveConfigToDisk(DEFAULT_CONFIG, {
        homeDir: async () => "",
        fs,
      })
    ).rejects.toThrow(/Empty home directory/);
  });
});
