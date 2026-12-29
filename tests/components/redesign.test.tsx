import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { exists, readDir, readTextFile, writeTextFile } from "@tauri-apps/plugin-fs";
import { invoke } from "@tauri-apps/api/core";
import App from "../../src/App";
import { I18nProvider } from "../../src/i18n";
import { NoteDetailScreen } from "../../src/components/NoteDetailScreen";
import { NotesListScreen } from "../../src/components/NotesListScreen";
import { SettingsScreen } from "../../src/components/SettingsScreen";
import { ActionItemsScreen } from "../../src/components/ActionItemsScreen";
import { OnboardingModal } from "../../src/components/OnboardingModal";
import type { AppConfig, SavedNote } from "../../src/types";

vi.mock("@tauri-apps/api/event", () => ({
  listen: vi.fn().mockResolvedValue(() => {}),
}));

vi.mock("@tauri-apps/api/path", () => ({
  homeDir: vi.fn().mockResolvedValue("/Users/alice"),
}));

vi.mock("@tauri-apps/plugin-global-shortcut", () => ({
  register: vi.fn().mockResolvedValue(undefined),
  unregister: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@tauri-apps/plugin-notification", () => ({
  isPermissionGranted: vi.fn().mockResolvedValue(false),
  requestPermission: vi.fn().mockResolvedValue("denied"),
  sendNotification: vi.fn(),
}));

const baseConfig: AppConfig = {
  apiKey: "sk-test",
  apiBaseUrl: "https://api.openai.com/v1",
  providerId: "openai",
  chatModel: "gpt-4o",
  transcriptionModel: "gpt-4o-transcribe",
  notesDir: "/Users/alice/.meetbrief/notes",
  recordingsDir: "/Users/alice/.meetbrief/recordings",
  useLoopback: true,
  liveTranscription: true,
  theme: "dark",
};

describe("MeetBrief redesign integration", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    document.documentElement.dataset.theme = "dark";
    document.documentElement.lang = "";
    window.history.replaceState({}, "", "/");
    vi.mocked(invoke).mockResolvedValue([]);
    vi.mocked(exists).mockResolvedValue(false);
    vi.mocked(readDir).mockResolvedValue([]);
    vi.mocked(readTextFile).mockResolvedValue("");
    vi.mocked(writeTextFile).mockResolvedValue(undefined);
  });

  afterEach(() => {
    document.documentElement.lang = "";
    window.history.replaceState({}, "", "/");
    vi.unstubAllGlobals();
  });

  it("renders left sidebar rail, toggles dark/light theme, and opens/closes CommandPalette with Ctrl+K / Escape", async () => {
    render(<App />);

    // Left rail tabs exist
    expect(screen.getByRole("tab", { name: /Kayıt/i })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /Notlar/i })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /Ayarlar/i })).toBeInTheDocument();

    // Theme toggle flips dataset.theme
    const themeToggle = screen.getByRole("button", { name: "Temayı değiştir" });
    expect(document.documentElement.dataset.theme).toBe("dark");
    fireEvent.click(themeToggle);
    await waitFor(() => {
      expect(document.documentElement.dataset.theme).toBe("light");
    });

    // Open CommandPalette via Ctrl+K
    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    expect(screen.getByRole("dialog", { name: "Komutlar" })).toBeInTheDocument();

    // Close via Escape
    fireEvent.keyDown(screen.getByRole("dialog", { name: "Komutlar" }), {
      key: "Escape",
    });
    await waitFor(() => {
      expect(screen.queryByRole("dialog", { name: "Komutlar" })).not.toBeInTheDocument();
    });

    // Re-open and navigate to Notes via CommandPalette action
    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    const paletteInput = screen.getByRole("dialog", { name: "Komutlar" }).querySelector("input")!;
    fireEvent.change(paletteInput, { target: { value: "Notlar" } });
    fireEvent.keyDown(paletteInput, { key: "Enter" });

    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "Toplantı Notları" })).toBeInTheDocument();
    });
  });

  it("renders speaker-attributed transcript segments and Lucide callout cards in NoteDetailScreen", async () => {
    const note: SavedNote = {
      filename: "2026-12-27_sync.md",
      title: "Haftalık Sync",
      date: "2026-12-27",
      path: "/notes/2026-12-27_sync.md",
    };

    const transcript = [
      "--- Bölüm 1 ---",
      "",
      "[Karşı taraf]",
      "Yeni tasarımı beğendim.",
      "",
      "[Ben]",
      "Teşekkürler, ışık temasını da ekledik.",
    ].join("\n");

    vi.mocked(readTextFile).mockImplementation(async (path: string | URL) => {
      const p = String(path);
      if (p.endsWith("sync.md")) {
        return "# Sync\n\n> [!abstract] Özet\n> Tasarım onaylandı.";
      }
      if (p.endsWith("sync.transcript.txt")) {
        return transcript;
      }
      return "";
    });
    vi.mocked(exists).mockResolvedValue(true);

    const { container } = render(
      <NoteDetailScreen
        note={note}
        config={baseConfig}
        onBack={vi.fn()}
        onDelete={vi.fn()}
      />
    );

    await waitFor(() => {
      expect(screen.getByText("Tasarım onaylandı.")).toBeInTheDocument();
    });
    expect(container.querySelector(".md-callout.callout-abstract")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Transkript" }));
    expect(screen.getByText("Bölüm 1")).toBeInTheDocument();
    expect(screen.getByText("Karşı taraf")).toBeInTheDocument();
    expect(screen.getByText("Ben")).toBeInTheDocument();
    expect(screen.getByText("Yeni tasarımı beğendim.")).toBeInTheDocument();
    expect(screen.getByText("Teşekkürler, ışık temasını da ekledik.")).toBeInTheDocument();
  });

  it("updates draft.theme from SettingsScreen visual theme cards and saves", async () => {
    const onSave = vi.fn().mockResolvedValue(true);
    render(<SettingsScreen config={baseConfig} onSave={onSave} />);

    const lightRadio = screen.getByRole("radio", { name: /Editöryal Açık/i });
    fireEvent.click(lightRadio);
    expect(lightRadio).toHaveAttribute("aria-checked", "true");

    fireEvent.click(screen.getByRole("button", { name: "Ayarları kaydet" }));
    await waitFor(() => {
      expect(onSave).toHaveBeenCalledTimes(1);
    });
    expect((onSave.mock.calls[0][0] as AppConfig).theme).toBe("light");
  });

  it("renders ActionItemsScreen, filters open/completed items and toggles checkboxes to disk", async () => {
    const raw = "# Plan\n\n> [!todo] Görevler\n> - [ ] Teklif hazırla\n> - [x] Mail gönder";
    vi.mocked(readDir).mockResolvedValueOnce([
      { name: "2026-12-28_plan.md", isFile: true, isDirectory: false, isSymlink: false },
    ]);
    vi.mocked(readTextFile).mockResolvedValue(raw);

    const onCountChange = vi.fn();
    render(
      <ActionItemsScreen
        notesDir="/notes"
        onOpenNote={vi.fn()}
        onCountChange={onCountChange}
      />
    );

    await waitFor(() => {
      expect(screen.getByText("Teklif hazırla")).toBeInTheDocument();
    });
    expect(onCountChange).toHaveBeenCalledWith(1);

    fireEvent.click(screen.getByRole("checkbox"));
    await waitFor(() => {
      expect(writeTextFile).toHaveBeenCalledWith(
        "/notes/2026-12-28_plan.md",
        expect.stringContaining("> - [x] Teklif hazırla")
      );
    });

    fireEvent.click(screen.getByRole("button", { name: /^Tamamlanan\s*\d+$/i }));
    expect(screen.getByText("Mail gönder")).toBeInTheDocument();
  });

  it("opens OnboardingModal, switches to Local mode and closes cleanly", () => {
    const onClose = vi.fn();
    render(
      <OnboardingModal
        open={true}
        config={baseConfig}
        onSave={vi.fn()}
        onClose={onClose}
      />
    );

    expect(screen.getByRole("dialog", { name: "Hızlı kurulum sihirbazı" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /%100 Yerel & Çevrimdışı/i }));
    expect(screen.getByRole("button", { name: /Yerel Sunucuları Tara/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Şimdi Değil" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("renders pin button on NotesListScreen and persists toggleNotePinned", async () => {
    vi.mocked(readDir).mockResolvedValueOnce([
      { name: "2026-12-28_pinned-test.md", isFile: true, isDirectory: false, isSymlink: false },
    ]);
    vi.mocked(readTextFile).mockResolvedValue("---\ntags: [\"toplantı\"]\n---\n\n# Pin Test");

    render(<NotesListScreen notesDir="/notes" onSelectNote={vi.fn()} />);

    await waitFor(() => {
      expect(screen.getByText("pinned test")).toBeInTheDocument();
    });

    const pinBtn = screen.getByRole("button", { name: "Notu sabitle" });
    fireEvent.click(pinBtn);
    await waitFor(() => {
      expect(writeTextFile).toHaveBeenCalledWith(
        "/notes/2026-12-28_pinned-test.md",
        expect.stringContaining("pinned: true")
      );
    });
  });

  it("switches App UI to English via sidebar EN toggle, supports ?lang=en override, and renders Notes, Tasks & Onboarding in English", async () => {
    render(<App />);

    // Default TR sidebar
    expect(screen.getByRole("tab", { name: /Kayıt/i })).toBeInTheDocument();

    // Click EN language toggle in sidebar footer
    fireEvent.click(screen.getByRole("button", { name: "EN" }));

    await waitFor(() => {
      expect(document.documentElement.lang).toBe("en");
      expect(screen.getByRole("tab", { name: /Capture/i })).toBeInTheDocument();
      expect(screen.getByRole("tab", { name: /Notes/i })).toBeInTheDocument();
      expect(screen.getByRole("tab", { name: /Tasks/i })).toBeInTheDocument();
      expect(screen.getByRole("tab", { name: /Settings/i })).toBeInTheDocument();
    });

    // Open CommandPalette in EN mode
    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    expect(screen.getByRole("dialog", { name: "Commands" })).toBeInTheDocument();
    fireEvent.keyDown(screen.getByRole("dialog", { name: "Commands" }), {
      key: "Escape",
    });

    // Navigate to Notes & Tasks tabs in EN mode
    fireEvent.click(screen.getByRole("tab", { name: /Notes/i }));
    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "Meeting Notes" })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("tab", { name: /Tasks/i }));
    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "Tasks" })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /Copy Open Tasks/i })).toBeInTheDocument();
    });

    // Verify OnboardingModal in EN mode
    render(
      <I18nProvider lang="en">
        <OnboardingModal
          open={true}
          config={{ ...baseConfig, uiLanguage: "en" }}
          onSave={vi.fn()}
          onClose={vi.fn()}
        />
      </I18nProvider>
    );
    expect(
      screen.getByRole("dialog", { name: "Quick setup wizard" })
    ).toBeInTheDocument();
    expect(screen.getByText("Quick Setup Wizard")).toBeInTheDocument();
    expect(screen.getByText(/100% Local & Offline/i)).toBeInTheDocument();
  });

  it("selects the only discovered local model when saved config has a local provider and no model", async () => {
    window.history.replaceState({}, "", "/?lang=en");
    vi.mocked(exists).mockImplementation(async (p) =>
      String(p).replace(/\\/g, "/").endsWith("/.meetbrief/config.json")
    );
    vi.mocked(readTextFile).mockImplementation(async (p) => {
      if (String(p).replace(/\\/g, "/").endsWith("/.meetbrief/config.json")) {
        return JSON.stringify({
          providerId: "ollama",
          apiBaseUrl: "http://localhost:11434/v1",
          apiKey: "",
          notesDir: "/Users/alice/.meetbrief/notes",
          recordingsDir: "/Users/alice/.meetbrief/recordings",
          uiLanguage: "en",
          theme: "light",
        });
      }
      return "";
    });
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes("/api/tags")) {
          return {
            ok: true,
            status: 200,
            json: async () => ({ models: [{ name: "llama3.1:8b" }] }),
          };
        }
        if (url.includes("/api/ps")) {
          return {
            ok: true,
            status: 200,
            json: async () => ({ models: [{ name: "llama3.1:8b" }] }),
          };
        }
        return { ok: false, status: 404, json: async () => ({}) };
      })
    );

    render(<App />);

    await waitFor(() => {
      const saved = vi.mocked(writeTextFile).mock.calls.find((call) =>
        String(call[0]).replace(/\\/g, "/").endsWith("/.meetbrief/config.json")
      );
      expect(saved?.[1]).toContain("llama3.1:8b");
    });
  });

  it("tells the user to open Settings when a local provider has no saved model and discovery finds none", async () => {
    window.history.replaceState({}, "", "/?lang=en");
    vi.mocked(exists).mockImplementation(async (p) =>
      String(p).replace(/\\/g, "/").endsWith("/.meetbrief/config.json")
    );
    vi.mocked(readTextFile).mockImplementation(async (p) => {
      if (String(p).replace(/\\/g, "/").endsWith("/.meetbrief/config.json")) {
        return JSON.stringify({
          providerId: "ollama",
          apiBaseUrl: "http://localhost:11434/v1",
          apiKey: "",
          notesDir: "/Users/alice/.meetbrief/notes",
          recordingsDir: "/Users/alice/.meetbrief/recordings",
          uiLanguage: "en",
          theme: "light",
        });
      }
      return "";
    });
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: false,
        status: 503,
        json: async () => ({}),
      }))
    );

    render(<App />);

    await waitFor(() => {
      expect(
        screen.getByText(/No local chat model was found/i)
      ).toBeInTheDocument();
    });
    expect(screen.getAllByText(/Open Settings/i).length).toBeGreaterThan(0);
  });

  it("honors ?lang=en query parameter override on initial load", async () => {
    window.history.replaceState({}, "", "/?lang=en");
    render(<App />);

    await waitFor(() => {
      expect(document.documentElement.lang).toBe("en");
      expect(screen.getByRole("tab", { name: /Capture/i })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /Start recording/i })).toBeInTheDocument();
    });
  });
});
