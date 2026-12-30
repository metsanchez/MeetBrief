import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor, act } from "@testing-library/react";
import { invoke } from "@tauri-apps/api/core";
import fs from "node:fs";
import path from "node:path";
import type {
  AppConfig,
  HardwareProfile,
  LocalWhisperProgress,
  LocalWhisperStatus,
} from "../../src/types";
import { LocalWhisperSetupCard } from "../../src/components/LocalWhisperSetupCard";
import { SettingsScreen } from "../../src/components/SettingsScreen";
import {
  getLocalizedProviderDisplayName,
  getLocalizedProviderNote,
} from "../../src/i18n";

let progressListener: ((event: { payload: LocalWhisperProgress }) => void) | null =
  null;
const unlistenMock = vi.fn();

vi.mock("@tauri-apps/api/event", () => ({
  listen: vi.fn(async (_event: string, cb: (e: { payload: LocalWhisperProgress }) => void) => {
    progressListener = cb;
    return unlistenMock;
  }),
}));

const nvidiaHardware: HardwareProfile = {
  os: "windows",
  arch: "x86_64",
  cpuName: "AMD Ryzen 7 7800X3D",
  cpuCores: 8,
  totalRamGb: 32,
  availableRamGb: 24,
  gpuName: "NVIDIA GeForce RTX 5060",
  gpuVendor: "nvidia",
  gpuVramGb: 8,
  hasCuda: true,
  hasMetal: false,
  freeDiskGb: 551,
  pythonAvailable: true,
  pythonVersion: "3.12.4",
  recommendedDevice: "cuda",
  recommendedComputeType: "float16",
  recommendations: [
    {
      id: "large-v3-turbo",
      name: "Whisper Large v3 Turbo",
      downloadSizeMb: 1620,
      minRamGb: 8,
      minVramGb: 6,
      speedTier: "fast",
      turkishQuality: "best",
      tier: "recommended",
      estimatedDevice: "NVIDIA CUDA (float16)",
      installed: false,
      reasonCode: "best_for_gpu",
    },
    {
      id: "medium",
      name: "Whisper Medium",
      downloadSizeMb: 1500,
      minRamGb: 6,
      minVramGb: 5,
      speedTier: "balanced",
      turkishQuality: "great",
      tier: "compatible",
      estimatedDevice: "NVIDIA CUDA (float16)",
      installed: false,
      reasonCode: "balanced_option",
    },
    {
      id: "small",
      name: "Whisper Small",
      downloadSizeMb: 480,
      minRamGb: 4,
      minVramGb: 2,
      speedTier: "fast",
      turkishQuality: "good",
      tier: "compatible",
      estimatedDevice: "NVIDIA CUDA (float16)",
      installed: false,
      reasonCode: "fast_lightweight",
    },
    {
      id: "base",
      name: "Whisper Base",
      downloadSizeMb: 145,
      minRamGb: 2,
      minVramGb: 1,
      speedTier: "ultra-fast",
      turkishQuality: "basic",
      tier: "compatible",
      estimatedDevice: "NVIDIA CUDA (float16)",
      installed: false,
      reasonCode: "fast_lightweight",
    },
    {
      id: "large-v3",
      name: "Whisper Large v3",
      downloadSizeMb: 3050,
      minRamGb: 12,
      minVramGb: 10,
      speedTier: "accurate",
      turkishQuality: "best",
      tier: "heavy",
      estimatedDevice: "NVIDIA CUDA (float16)",
      installed: false,
      reasonCode: "high_accuracy_gpu",
    },
  ],
};

const cpuHardware: HardwareProfile = {
  os: "macos",
  arch: "x86_64",
  cpuName: "Intel Core i5",
  cpuCores: 4,
  totalRamGb: 16,
  availableRamGb: 9,
  gpuName: undefined,
  gpuVendor: "none",
  gpuVramGb: undefined,
  hasCuda: false,
  hasMetal: false,
  freeDiskGb: 120,
  pythonAvailable: true,
  pythonVersion: "3.11.8",
  recommendedDevice: "cpu",
  recommendedComputeType: "int8",
  recommendations: [
    {
      id: "small",
      name: "Whisper Small",
      downloadSizeMb: 480,
      minRamGb: 4,
      minVramGb: 0,
      speedTier: "balanced",
      turkishQuality: "good",
      tier: "recommended",
      estimatedDevice: "CPU (int8)",
      installed: false,
      reasonCode: "best_for_cpu",
    },
    {
      id: "base",
      name: "Whisper Base",
      downloadSizeMb: 145,
      minRamGb: 2,
      minVramGb: 0,
      speedTier: "ultra-fast",
      turkishQuality: "basic",
      tier: "compatible",
      estimatedDevice: "CPU (int8)",
      installed: false,
      reasonCode: "fast_lightweight",
    },
    {
      id: "large-v3",
      name: "Whisper Large v3",
      downloadSizeMb: 3050,
      minRamGb: 16,
      minVramGb: 0,
      speedTier: "accurate",
      turkishQuality: "best",
      tier: "unsupported",
      estimatedDevice: "CPU (int8)",
      installed: false,
      reasonCode: "low_ram",
    },
  ],
};

const idleStatus: LocalWhisperStatus = {
  venvReady: false,
  running: false,
  managedByApp: false,
  activeModel: undefined,
  baseUrl: "http://127.0.0.1:8000/v1",
  device: undefined,
  computeType: undefined,
  installedModels: [],
  pythonAvailable: true,
};

const runningTurboStatus: LocalWhisperStatus = {
  venvReady: true,
  running: true,
  managedByApp: true,
  activeModel: "large-v3-turbo",
  baseUrl: "http://127.0.0.1:8000/v1",
  device: "cuda",
  computeType: "float16",
  installedModels: ["large-v3-turbo"],
  pythonAvailable: true,
};

const baseConfig: AppConfig = {
  apiKey: "",
  apiBaseUrl: "http://localhost:11434/v1",
  providerId: "ollama",
  chatModel: "qwen3.5:9b",
  notesDir: "/Users/alice/.meetbrief/notes",
  recordingsDir: "/Users/alice/.meetbrief/recordings",
  useLoopback: true,
  liveTranscription: true,
  uiLanguage: "en",
};

describe("LocalWhisperSetupCard & One-Click Local Whisper UX", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    progressListener = null;
    (window as unknown as Record<string, unknown>).__TAURI_INTERNALS__ = {};
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: vi.fn().mockResolvedValue(undefined) },
      configurable: true,
    });
  });

  afterEach(() => {
    delete (window as unknown as Record<string, unknown>).__TAURI_INTERNALS__;
  });

  it("displays NVIDIA CUDA hardware specs, recommends large-v3-turbo, and toggles Show all models", async () => {
    vi.mocked(invoke).mockImplementation(async (cmd: string) => {
      if (cmd === "inspect_local_hardware") return nvidiaHardware;
      if (cmd === "get_local_whisper_status") return idleStatus;
      return [];
    });

    render(
      <LocalWhisperSetupCard lang="en" onConfigured={vi.fn()} />
    );

    await waitFor(() => {
      expect(screen.getByText("RTX 5060 · 8 GB VRAM")).toBeInTheDocument();
    });

    expect(screen.getByText("8c")).toBeInTheDocument();
    expect(screen.getByText("32 GB")).toBeInTheDocument();
    expect(screen.getByText("551 GB free")).toBeInTheDocument();
    expect(screen.getByText("Python 3.12.4")).toBeInTheDocument();
    expect(screen.getByText("Whisper Large v3 Turbo")).toBeInTheDocument();
    expect(screen.getByText("Recommended")).toBeInTheDocument();
    expect(screen.getByText("1.6 GB")).toBeInTheDocument();
    expect(screen.getByText("Best")).toBeInTheDocument();

    // 5th model hidden by default
    expect(screen.queryByText("Whisper Large v3")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Show all models \(5\)/i }));
    expect(screen.getByText("Whisper Large v3")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Show fewer/i }));
    expect(screen.queryByText("Whisper Large v3")).not.toBeInTheDocument();
  });

  it("displays CPU-only hardware profile recommending Whisper Small and disables unsupported models", async () => {
    vi.mocked(invoke).mockImplementation(async (cmd: string) => {
      if (cmd === "inspect_local_hardware") return cpuHardware;
      if (cmd === "get_local_whisper_status") return idleStatus;
      return [];
    });

    render(
      <LocalWhisperSetupCard lang="en" onConfigured={vi.fn()} />
    );

    await waitFor(() => {
      expect(screen.getByText("CPU only")).toBeInTheDocument();
    });

    expect(screen.getByText("Whisper Small")).toBeInTheDocument();
    expect(
      screen.getByText("Best balance of speed and quality on CPU.")
    ).toBeInTheDocument();
    expect(screen.getByText("Unsupported")).toBeInTheDocument();

    const installBtns = screen.getAllByRole("button", {
      name: /Install & Enable/i,
    });
    // Last card is unsupported Large v3
    expect(installBtns[installBtns.length - 1]).toBeDisabled();
  });

  it("runs 1-click Install & Enable in SettingsScreen, shows live progress, auto-configures and auto-saves, then stops cleanly", async () => {
    let resolveInstall!: (status: LocalWhisperStatus) => void;
    const installPromise = new Promise<LocalWhisperStatus>((resolve) => {
      resolveInstall = resolve;
    });

    vi.mocked(invoke).mockImplementation(async (cmd: string) => {
      if (cmd === "inspect_local_hardware") return nvidiaHardware;
      if (cmd === "get_local_whisper_status") return idleStatus;
      if (cmd === "install_local_whisper_model") return installPromise;
      if (cmd === "stop_local_whisper") {
        return {
          ...runningTurboStatus,
          running: false,
          activeModel: undefined,
        };
      }
      return [];
    });

    const onSave = vi.fn().mockResolvedValue(true);
    const onNotify = vi.fn();

    render(
      <SettingsScreen
        config={baseConfig}
        onSave={onSave}
        onNotify={onNotify}
      />
    );

    await waitFor(() => {
      expect(screen.getByText("Whisper Large v3 Turbo")).toBeInTheDocument();
    });

    const installButtons = screen.getAllByRole("button", {
      name: /Install & Enable/i,
    });
    fireEvent.click(installButtons[0]);

    // Emit live progress event
    await waitFor(() => {
      expect(progressListener).not.toBeNull();
    });
    act(() => {
      progressListener?.({
        payload: {
          modelId: "large-v3-turbo",
          stage: "downloading_model",
          percent: 65,
          detail: "models--mobiuslabsgmbh--faster-whisper-large-v3-turbo",
        },
      });
    });

    const progressbar = await screen.findByRole("progressbar");
    expect(progressbar).toHaveAttribute("aria-valuenow", "65");
    expect(
      screen.getByText("Downloading and verifying model…")
    ).toBeInTheDocument();

    // Complete install
    await act(async () => {
      resolveInstall(runningTurboStatus);
    });

    await waitFor(() => {
      expect(onSave).toHaveBeenCalledTimes(1);
    });

    const savedCfg = onSave.mock.calls[0][0] as AppConfig;
    expect(savedCfg.useSeparateTranscriptionProvider).toBe(true);
    expect(savedCfg.transcriptionProviderId).toBe("local-whisper");
    expect(savedCfg.transcriptionApiBaseUrl).toBe("http://127.0.0.1:8000/v1");
    expect(savedCfg.transcriptionModel).toBe("large-v3-turbo");

    expect(onNotify).toHaveBeenCalledWith(
      "Local Whisper (large-v3-turbo) installed, started, and enabled automatically.",
      "success"
    );
    expect(screen.getByText("Running: large-v3-turbo · CUDA")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Stop Server/i })).toBeInTheDocument();

    // Stop server
    fireEvent.click(screen.getByRole("button", { name: /Stop Server/i }));
    await waitFor(() => {
      expect(invoke).toHaveBeenCalledWith("stop_local_whisper");
    });
    expect(onNotify).toHaveBeenCalledWith(
      "Local Whisper server stopped.",
      "info"
    );
  });

  it("shows friendly Python guidance with copyable command on PYTHON_NOT_FOUND", async () => {
    vi.mocked(invoke).mockImplementation(async (cmd: string) => {
      if (cmd === "inspect_local_hardware") {
        return {
          ...nvidiaHardware,
          pythonAvailable: false,
          pythonVersion: undefined,
        };
      }
      if (cmd === "get_local_whisper_status") {
        return {
          ...idleStatus,
          pythonAvailable: false,
          error: "PYTHON_NOT_FOUND",
        };
      }
      if (cmd === "install_local_whisper_model") {
        throw new Error("PYTHON_NOT_FOUND");
      }
      return [];
    });

    render(<LocalWhisperSetupCard lang="tr" onConfigured={vi.fn()} />);

    await waitFor(() => {
      expect(screen.getByText("Python 3.10+ gerekli")).toBeInTheDocument();
    });

    expect(
      screen.getByText("winget install Python.Python.3.12")
    ).toBeInTheDocument();
    expect(screen.getByText(/python\.org\/downloads/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Kopyala" }));
    await waitFor(() => {
      expect(navigator.clipboard.writeText).toHaveBeenCalledWith(
        "winget install Python.Python.3.12"
      );
    });
  });

  it("localizes cleanly in TR with zero circumflexes and EN with zero Turkish bleed", async () => {
    vi.mocked(invoke).mockImplementation(async (cmd: string) => {
      if (cmd === "inspect_local_hardware") return nvidiaHardware;
      if (cmd === "get_local_whisper_status") return idleStatus;
      return [];
    });

    const { container, unmount } = render(
      <LocalWhisperSetupCard lang="tr" onConfigured={vi.fn()} />
    );

    await waitFor(() => {
      expect(
        screen.getByText("Tek Tıkla Yerel Whisper Kurulumu")
      ).toBeInTheDocument();
    });
    expect(screen.getByText("Önerilen")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: /Kur ve Etkinleştir/i }).length).toBeGreaterThan(0);
    expect(container.textContent ?? "").not.toMatch(/[\u00e2\u00c2\u00ee\u00ce\u00fb\u00db]/);
    unmount();

    const enRender = render(
      <LocalWhisperSetupCard lang="en" onConfigured={vi.fn()} />
    );
    await waitFor(() => {
      expect(
        screen.getByText("One-Click Local Whisper Setup")
      ).toBeInTheDocument();
    });
    const enText = enRender.container.textContent ?? "";
    expect(enText).not.toMatch(
      /Önerilen|Kur ve Etkinleştir|Türkçe Kalite|Çalışıyor|Donanımı Yeniden Tara|Yetersiz Donanım/
    );
  });

  it("localizes new cloud STT provider names and notes in EN and TR with zero circumflexes", () => {
    const providerIds = [
      "elevenlabs",
      "deepgram",
      "assemblyai",
      "fireworks",
      "mistral",
    ];
    for (const id of providerIds) {
      const enName = getLocalizedProviderDisplayName(id, id, "en");
      const enNote = getLocalizedProviderNote(id, undefined, "en");
      const trNote = getLocalizedProviderNote(id, undefined, "tr");
      expect(enName.length).toBeGreaterThan(0);
      expect(enNote).toBeTruthy();
      expect(trNote).toBeTruthy();
      expect(trNote!).not.toMatch(/[\u00e2\u00c2\u00ee\u00ce\u00fb\u00db]/);
    }
    expect(getLocalizedProviderNote("mistral", undefined, "en")).toMatch(/Voxtral/i);
    expect(getLocalizedProviderNote("mistral", undefined, "tr")).toMatch(/Voxtral/i);
    expect(getLocalizedProviderNote("elevenlabs", undefined, "en")).toMatch(/Scribe/i);
    expect(getLocalizedProviderNote("deepgram", undefined, "en")).toMatch(/Nova/i);
    expect(getLocalizedProviderNote("assemblyai", undefined, "en")).toMatch(/Universal/i);
    expect(getLocalizedProviderNote("fireworks", undefined, "en")).toMatch(/Whisper/i);
  });

  it("keeps zero Turkish circumflex characters in all modified source files", () => {
    const root = path.resolve(__dirname, "../..");
    const files = [
      "src/i18n/index.ts",
      "src/components/LocalWhisperSetupCard.tsx",
      "src/components/SettingsScreen.tsx",
      "src/services/localWhisper.ts",
      "src/styles/settings.css",
    ];
    for (const rel of files) {
      const content = fs.readFileSync(path.join(root, rel), "utf-8");
      expect(content, `${rel} must not contain circumflex characters`).not.toMatch(
        /[\u00e2\u00c2\u00ee\u00ce\u00fb\u00db]/
      );
    }
  });
});
