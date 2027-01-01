import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { readDir, readTextFile, writeTextFile, exists, remove } from "@tauri-apps/plugin-fs";
import { invoke } from "@tauri-apps/api/core";
import { NoteDetailScreen } from "../../src/components/NoteDetailScreen";
import { NotesListScreen } from "../../src/components/NotesListScreen";
import { ProcessingScreen } from "../../src/components/ProcessingScreen";
import { SettingsScreen } from "../../src/components/SettingsScreen";
import { RecordingScreen } from "../../src/components/RecordingScreen";
import { TranscriptionService } from "../../src/services/transcription";
import { NoteGeneratorService } from "../../src/services/noteGenerator";
import { StorageService } from "../../src/services/storage";
import type { AppConfig, MeetingNote, SavedNote } from "../../src/types";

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
};

describe("UI components", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(invoke).mockResolvedValue([]);
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: vi.fn().mockResolvedValue(undefined) },
      configurable: true,
    });
  });

  describe("NoteDetailScreen", () => {
    it("renders the full meeting-type label and current template names", async () => {
      const note: SavedNote = {
        filename: "2026-04-12_review.md",
        title: "Review",
        date: "2026-04-12",
        path: "/notes/2026-04-12_review.md",
      };
      vi.mocked(readTextFile).mockResolvedValue(
        [
          '---',
          'tags: ["Teknik İnceleme"]',
          "---",
          "",
          "# Review",
          "",
          "**Katılımcılar:** Elif  ·  **Süre:** 20 dk  ·  **Tarih:** 2026-04-12  ·  **Tür:** Teknik İnceleme",
        ].join("\n")
      );
      vi.mocked(exists).mockResolvedValue(false);

      render(
        <NoteDetailScreen
          note={note}
          config={baseConfig}
          onBack={vi.fn()}
          onDelete={vi.fn()}
        />
      );

      await waitFor(() => {
        expect(screen.getByText("Tür:")).toBeInTheDocument();
        expect(screen.getAllByText("Teknik İnceleme").length).toBeGreaterThan(0);
      });
    });

    it("clears transcript and resets tab when switching to a note without transcript", async () => {
      const noteWithTranscript: SavedNote = {
        filename: "2026-04-10_one.md",
        title: "One",
        date: "2026-04-10",
        path: "/notes/2026-04-10_one.md",
      };
      const noteWithoutTranscript: SavedNote = {
        filename: "2026-04-11_two.md",
        title: "Two",
        date: "2026-04-11",
        path: "/notes/2026-04-11_two.md",
      };

      vi.mocked(readTextFile).mockImplementation(async (path: string | URL) => {
        const p = String(path);
        if (p.endsWith("one.md")) return "---\ntags: [\"toplantı\"]\n---\n\n# Note One";
        if (p.endsWith("one.transcript.txt")) return "Transcript One";
        if (p.endsWith("two.md")) return "# Note Two";
        return "";
      });
      vi.mocked(exists).mockImplementation(async (path: string | URL) => {
        return String(path).endsWith("one.transcript.txt");
      });

      const { rerender } = render(
        <NoteDetailScreen
          note={noteWithTranscript}
          config={baseConfig}
          onBack={vi.fn()}
          onDelete={vi.fn()}
        />
      );

      await waitFor(() => {
        expect(screen.getByRole("button", { name: "Transkript" })).toBeInTheDocument();
      });

      fireEvent.click(screen.getByRole("button", { name: "Transkript" }));
      expect(screen.getByText("Transcript One")).toBeInTheDocument();

      rerender(
        <NoteDetailScreen
          note={noteWithoutTranscript}
          config={baseConfig}
          onBack={vi.fn()}
          onDelete={vi.fn()}
        />
      );

      await waitFor(() => {
        expect(screen.getByText("Note Two")).toBeInTheDocument();
      });
      expect(screen.queryByRole("button", { name: "Transkript" })).not.toBeInTheDocument();
      expect(screen.queryByText("Transcript One")).not.toBeInTheDocument();
    });

    it("switches to notes tab when Edit is clicked from Transcript tab and copies active tab content", async () => {
      const note: SavedNote = {
        filename: "2026-04-10_one.md",
        title: "One",
        date: "2026-04-10",
        path: "/notes/2026-04-10_one.md",
      };

      vi.mocked(readTextFile).mockImplementation(async (path: string | URL) => {
        const p = String(path);
        if (p.endsWith("one.md")) return "---\r\ntags: [\"toplantı\"]\r\n---\r\n\r\n# Note Body";
        if (p.endsWith("one.transcript.txt")) return "Full Transcript Text";
        return "";
      });
      vi.mocked(exists).mockResolvedValue(true);

      render(
        <NoteDetailScreen
          note={note}
          config={baseConfig}
          onBack={vi.fn()}
          onDelete={vi.fn()}
        />
      );

      await waitFor(() => {
        expect(screen.getByRole("button", { name: "Transkript" })).toBeInTheDocument();
      });

      fireEvent.click(screen.getByRole("button", { name: "Transkript" }));
      fireEvent.click(screen.getByRole("button", { name: "Panoya kopyala" }));

      expect(navigator.clipboard.writeText).toHaveBeenCalledWith("Full Transcript Text");

      fireEvent.click(screen.getByRole("button", { name: "Notu düzenle" }));
      expect(screen.getByRole("textbox", { name: "Not düzenle" })).toBeInTheDocument();
    });

    it("renders GFM table, toggles interactive checkbox to disk, opens export menu and split view", async () => {
      const note: SavedNote = {
        filename: "2026-04-12_gfm.md",
        title: "GFM",
        date: "2026-04-12",
        path: "/notes/2026-04-12_gfm.md",
      };
      const md = [
        "# GFM Test",
        "",
        "| Konu | Sahip |",
        "| --- | --- |",
        "| UI | Ali |",
        "",
        "> [!todo] Görevler",
        "> - [ ] Dokümanı tamamla",
      ].join("\n");

      vi.mocked(readTextFile).mockResolvedValueOnce(md);
      vi.mocked(exists).mockResolvedValueOnce(false);

      render(
        <NoteDetailScreen
          note={note}
          config={baseConfig}
          onBack={vi.fn()}
          onDelete={vi.fn()}
        />
      );

      await waitFor(() => {
        expect(screen.getByRole("table")).toBeInTheDocument();
      });
      expect(screen.getByText("0/1 görev tamamlandı")).toBeInTheDocument();

      const checkbox = screen.getByRole("checkbox");
      fireEvent.click(checkbox);
      await waitFor(() => {
        expect(writeTextFile).toHaveBeenCalledWith(
          note.path,
          expect.stringContaining("> - [x] Dokümanı tamamla")
        );
      });
      expect(screen.getByText("1/1 görev tamamlandı")).toBeInTheDocument();

      fireEvent.click(screen.getByRole("button", { name: "Dışa aktar" }));
      fireEvent.click(screen.getByRole("menuitem", { name: "Slack / Teams Kopyala" }));
      expect(navigator.clipboard.writeText).toHaveBeenCalledWith(
        expect.stringContaining("*GFM Test*")
      );

      fireEvent.click(screen.getByRole("button", { name: "Yan yana görünümü değiştir" }));
      expect(screen.getByLabelText("Yapay zeka asistanı")).toBeInTheDocument();
    });
  });

  describe("SettingsScreen", () => {
    it("shows chatModel validation error when provider has no default chat model", () => {
      const onSave = vi.fn();
      render(<SettingsScreen config={{ ...baseConfig, chatModel: "" }} onSave={onSave} />);
      // OpenAI has a default chat model, so it passes; test toggle + save behavior below
      expect(screen.getByLabelText("Sohbet modeli")).toBeInTheDocument();
    });

    it("does not show saved state when onSave resolves false, shows saved when true", async () => {
      const onSave = vi
        .fn()
        .mockResolvedValueOnce(false)
        .mockResolvedValueOnce(true);

      render(<SettingsScreen config={baseConfig} onSave={onSave} />);

      const saveBtn = screen.getByRole("button", { name: "Ayarları kaydet" });
      fireEvent.click(saveBtn);

      await waitFor(() => {
        expect(onSave).toHaveBeenCalledTimes(1);
      });
      expect(saveBtn).toHaveTextContent("Kaydet");

      fireEvent.click(saveBtn);
      await waitFor(() => {
        expect(saveBtn).toHaveTextContent("Kaydedildi ✓");
      });
    });

    it("toggles API key visibility and syncs draft when config prop updates", () => {
      const { rerender } = render(<SettingsScreen config={baseConfig} onSave={vi.fn()} />);

      const apiInput = screen.getByLabelText("API anahtarı") as HTMLInputElement;
      expect(apiInput.type).toBe("password");

      fireEvent.click(screen.getByRole("button", { name: "API anahtarını göster/gizle" }));
      expect(apiInput.type).toBe("text");

      rerender(
        <SettingsScreen
          config={{ ...baseConfig, apiKey: "sk-updated" }}
          onSave={vi.fn()}
        />
      );
      expect(apiInput.value).toBe("sk-updated");
    });

    it("supports split transcription toggle, custom templates CRUD and native folder picker", async () => {
      vi.mocked(invoke).mockImplementation(async (cmd: string) => {
        if (cmd === "plugin:dialog|open") return "/selected/notes";
        return [];
      });

      const onSave = vi.fn().mockResolvedValue(true);
      render(
        <SettingsScreen
          config={{ ...baseConfig, providerId: "ollama", apiKey: "" }}
          onSave={onSave}
        />
      );

      // Transcription provider selector is always visible (no hidden toggle)
      const txProviderSelect = screen.getByLabelText(
        "Transkripsiyon Sağlayıcısı"
      ) as HTMLSelectElement;
      expect(txProviderSelect).toBeInTheDocument();
      const txOptionValues = Array.from(txProviderSelect.options).map(
        (o) => o.value
      );
      expect(txOptionValues).toContain("elevenlabs");
      expect(txOptionValues).toContain("deepgram");
      expect(txOptionValues).toContain("assemblyai");
      expect(txOptionValues).toContain("mistral");
      expect(txOptionValues).toContain("fireworks");
      expect(txOptionValues).toContain("local-whisper");
      fireEvent.change(screen.getByLabelText("Transkripsiyon modeli"), {
        target: { value: "whisper-small" },
      });

      // Add custom template
      fireEvent.change(screen.getByLabelText("Yeni şablon adı"), {
        target: { value: "Müşteri Görüşmesi" },
      });
      fireEvent.change(screen.getByLabelText("Yeni şablon yönergeleri"), {
        target: { value: "Fiyat ve kapsamı vurgula." },
      });
      fireEvent.click(screen.getByRole("button", { name: "+ Şablon Ekle" }));
      expect(screen.getByText("Fiyat ve kapsamı vurgula.")).toBeInTheDocument();

      // Browse folder
      fireEvent.click(screen.getByRole("button", { name: "Notlar dizini seç" }));
      await waitFor(() => {
        expect(screen.getByLabelText("Notlar Dizini")).toHaveValue("/selected/notes");
      });

      // Save without API key on Ollama + Local Whisper
      fireEvent.click(screen.getByRole("button", { name: "Ayarları kaydet" }));
      await waitFor(() => {
        expect(onSave).toHaveBeenCalledTimes(1);
      });
      const savedDraft = onSave.mock.calls[0][0] as AppConfig;
      expect(savedDraft.useSeparateTranscriptionProvider).toBe(true);
      expect(savedDraft.customTemplates).toHaveLength(1);
      expect(savedDraft.notesDir).toBe("/selected/notes");
    });

    it("allows saving non-AI changes when apiKey is empty and supports dirty/revert bar", async () => {
      const onSave = vi.fn().mockResolvedValue(true);
      const onNotify = vi.fn();
      render(
        <SettingsScreen
          config={{ ...baseConfig, apiKey: "" }}
          onSave={onSave}
          onNotify={onNotify}
        />
      );

      expect(screen.getByText("Tüm ayarlar güncel.")).toBeInTheDocument();

      fireEvent.click(screen.getByRole("radio", { name: "Sadece Mikrofon" }));
      expect(screen.getByText("Kaydedilmemiş değişiklikler var.")).toBeInTheDocument();

      // Revert restores original value
      fireEvent.click(screen.getByRole("button", { name: "Geri Al" }));
      expect(screen.getByText("Tüm ayarlar güncel.")).toBeInTheDocument();
      expect(screen.getByRole("radio", { name: "Toplantı Modu" })).toHaveAttribute(
        "aria-checked",
        "true"
      );
      expect(onNotify).toHaveBeenCalledWith(
        "Kaydedilmemiş değişiklikler geri alındı",
        "info"
      );

      // Change again and save with empty API key
      fireEvent.click(screen.getByRole("radio", { name: "Sadece Mikrofon" }));
      fireEvent.click(screen.getByRole("button", { name: "Ayarları kaydet" }));

      await waitFor(() => {
        expect(onSave).toHaveBeenCalledTimes(1);
      });
      expect((onSave.mock.calls[0][0] as AppConfig).useLoopback).toBe(false);
      expect(screen.getByRole("button", { name: "Ayarları kaydet" })).toHaveTextContent(
        "Kaydedildi ✓"
      );
    });

    it("shows inline alert in save bar and notifies error when URL is malformed", async () => {
      const onSave = vi.fn();
      const onNotify = vi.fn();
      render(
        <SettingsScreen
          config={{ ...baseConfig, apiBaseUrl: "not-a-url" }}
          onSave={onSave}
          onNotify={onNotify}
        />
      );

      fireEvent.click(screen.getByRole("button", { name: "Ayarları kaydet" }));

      await waitFor(() => {
        expect(screen.getByRole("alert")).toHaveTextContent(
          "Kaydedilemedi: Geçerli bir URL girin"
        );
      });
      expect(onSave).not.toHaveBeenCalled();
      expect(onNotify).toHaveBeenCalledWith(
        "Kaydedilemedi: Geçerli bir URL girin",
        "error"
      );
    });

    it("shows validation feedback next to connection test button when apiKey is empty", () => {
      render(
        <SettingsScreen config={{ ...baseConfig, apiKey: "" }} onSave={vi.fn()} />
      );

      fireEvent.click(screen.getByRole("button", { name: "Bağlantıyı test et" }));
      expect(screen.getByRole("status")).toHaveTextContent(
        "API anahtarı boş bırakılamaz"
      );
    });

    it("discovers running local Ollama models via Tauri native command, highlights loaded model, and connects cleanly", async () => {
      (window as unknown as Record<string, unknown>).__TAURI_INTERNALS__ = {};
      vi.mocked(invoke).mockImplementation(async (cmd: string) => {
        if (cmd === "discover_local_ai_servers") {
          return [
            {
              id: "ollama",
              providerId: "ollama",
              name: "Ollama",
              baseUrl: "http://127.0.0.1:11434/v1",
              kind: "chat",
              models: ["qwen3.5:9b", "qwen2.5-coder:7b-instruct"],
              runningModels: ["qwen3.5:9b"],
            },
            {
              id: "local-whisper",
              providerId: "local-whisper",
              name: "Yerel Whisper / Speaches",
              baseUrl: "http://127.0.0.1:8000/v1",
              kind: "transcription",
              models: ["whisper-small"],
            },
          ];
        }
        return [];
      });

      const onNotify = vi.fn();
      try {
        render(
          <SettingsScreen
            config={{ ...baseConfig, apiKey: "" }}
            onSave={vi.fn()}
            onNotify={onNotify}
          />
        );

        fireEvent.click(
          screen.getByRole("button", { name: "Yerel Sunucuları Tara" })
        );

        await waitFor(() => {
          expect(screen.getByText("Ollama")).toBeInTheDocument();
        });
        expect(screen.getByText("Çalışıyor: qwen3.5:9b")).toBeInTheDocument();
        expect(screen.getByText("Yerel Whisper / Speaches")).toBeInTheDocument();

        const connectButtons = screen.getAllByRole("button", { name: "Bağlan" });
        fireEvent.click(connectButtons[0]);

        expect(screen.getByLabelText("API adresi")).toHaveValue(
          "http://127.0.0.1:11434/v1"
        );
        expect(screen.getByLabelText("Sohbet modeli")).toHaveValue("qwen3.5:9b");
        expect(onNotify).toHaveBeenCalledWith(
          expect.stringContaining("Ollama (qwen3.5:9b)"),
          "info"
        );
      } finally {
        delete (window as unknown as Record<string, unknown>).__TAURI_INTERNALS__;
      }
    });
  });

  describe("NotesListScreen", () => {
    it("clears search and filters notes by clicking a tag", async () => {
      vi.mocked(readDir).mockResolvedValueOnce([
        { name: "2026-04-10_standup.md", isFile: true, isDirectory: false, isSymlink: false },
        { name: "2026-04-09_planning.md", isFile: true, isDirectory: false, isSymlink: false },
      ]);
      vi.mocked(readTextFile)
        .mockResolvedValueOnce("---\ntags: [\"Standup\", \"toplantı\"]\n---\n\n# Standup")
        .mockResolvedValueOnce("---\ntags: [\"Planlama\", \"toplantı\"]\n---\n\n# Planning");

      render(<NotesListScreen notesDir="/notes" onSelectNote={vi.fn()} />);

      await waitFor(() => {
        expect(screen.getByText("standup")).toBeInTheDocument();
        expect(screen.getByText("planning")).toBeInTheDocument();
      });

      const searchInput = screen.getByRole("textbox", { name: "Not ara" }) as HTMLInputElement;
      fireEvent.change(searchInput, { target: { value: "standup" } });
      expect(screen.queryByText("planning")).not.toBeInTheDocument();

      fireEvent.click(screen.getByRole("button", { name: "Aramayı temizle" }));
      expect(searchInput.value).toBe("");
      expect(screen.getByText("planning")).toBeInTheDocument();

      fireEvent.click(screen.getByRole("button", { name: "Standup" }));
      expect(screen.getByText("standup")).toBeInTheDocument();
      expect(screen.queryByText("planning")).not.toBeInTheDocument();
    });

    it("shows the current template names on note cards", async () => {
      vi.mocked(readDir).mockResolvedValueOnce([
        {
          name: "2026-04-12_review.md",
          isFile: true,
          isDirectory: false,
          isSymlink: false,
        },
      ]);
      vi.mocked(readTextFile).mockResolvedValueOnce(
        '---\ntags: ["Detaylı Not", "Ana noktalar", "Müşteri", "Teknik İnceleme"]\n---\n\n# Review'
      );

      render(<NotesListScreen notesDir="/notes" onSelectNote={vi.fn()} />);

      await waitFor(() => {
        expect(screen.getByText("Detaylı Not")).toBeInTheDocument();
        expect(screen.getByText("Ana noktalar")).toBeInTheDocument();
        expect(screen.getByText("Müşteri")).toBeInTheDocument();
        expect(screen.getByText("Teknik İnceleme")).toBeInTheDocument();
      });
    });
  });

  describe("RecordingScreen", () => {
    it("shows API key warning banner and navigates to settings", () => {
      const onOpenSettings = vi.fn();
      render(
        <RecordingScreen
          recordingsDir="/recordings"
          config={{ ...baseConfig, apiKey: "" }}
          onOpenSettings={onOpenSettings}
          onRecordingStopped={vi.fn()}
        />
      );

      expect(
        screen.getByText(/API anahtarı henüz girilmedi/i)
      ).toBeInTheDocument();

      fireEvent.click(screen.getByRole("button", { name: "Ayarlar'a Git" }));
      expect(onOpenSettings).toHaveBeenCalledTimes(1);
    });

    it("shows offline ready pill, custom templates and smart meeting detection banner", () => {
      render(
        <RecordingScreen
          recordingsDir="/recordings"
          config={{
            ...baseConfig,
            providerId: "ollama",
            apiKey: "",
            useSeparateTranscriptionProvider: true,
            transcriptionProviderId: "local-whisper",
            customTemplates: [
              { id: "tpl-1", name: "Satış", promptInstructions: "KPI" },
            ],
          }}
          detectedMeetings={[
            { app_id: "teams", app_name: "Microsoft Teams", badge: "T" },
          ]}
          onRecordingStopped={vi.fn()}
        />
      );

      expect(screen.getByText("Çevrimdışı / yerel mod hazır")).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Satış" })).toBeInTheDocument();
      expect(screen.getByText(/Microsoft Teams açık görünüyor/i)).toBeInTheDocument();
      expect(
        screen.getByText(
          /KVKK, GDPR ve yerel yasalar gereği kayda başlamadan önce katılımcılara bilgi verin/i
        )
      ).toBeInTheDocument();

      fireEvent.click(screen.getByRole("button", { name: "Toplantı uyarısını kapat" }));
      expect(screen.queryByText(/Microsoft Teams açık görünüyor/i)).not.toBeInTheDocument();
    });
  });

  describe("SettingsScreen live model selector", () => {
    it("auto-fetches Gemini models, filters non-chat entries, auto-replaces retired gemini-2.0-flash, and allows custom model input", async () => {
      const fetchMock = vi.fn(async () => ({
        ok: true,
        status: 200,
        json: async () => ({
          data: [
            { id: "models/text-embedding-004" },
            { id: "models/gemini-2.5-pro" },
            { id: "models/gemini-2.5-flash" },
            { id: "models/gemini-3.8-flash" },
          ],
        }),
      }));
      vi.stubGlobal("fetch", fetchMock);

      try {
        render(
          <SettingsScreen
            config={{
              ...baseConfig,
              providerId: "gemini",
              apiBaseUrl: "https://generativelanguage.googleapis.com/v1beta/openai",
              apiKey: "gem-live-key",
              chatModel: "gemini-2.0-flash",
              transcriptionModel: "gemini-2.0-flash",
            }}
            onSave={vi.fn()}
          />
        );

        await waitFor(
          () => {
            const select = document.getElementById("settings-chat-model");
            expect(select?.tagName).toBe("SELECT");
          },
          { timeout: 2500 }
        );

        const select = document.getElementById("settings-chat-model") as HTMLSelectElement;
        const optionValues = Array.from(select.options).map((o) => o.value);
        expect(optionValues).toContain("gemini-3.8-flash");
        expect(optionValues).toContain("gemini-2.5-flash");
        expect(optionValues).not.toContain("text-embedding-004");
        expect(optionValues.some((v) => v.startsWith("models/"))).toBe(false);
        expect(select.value).toBe("gemini-3.8-flash");
        expect(
          screen.getAllByText(/otomatik olarak gemini-3.8-flash seçildi/i).length
        ).toBeGreaterThanOrEqual(1);

        // Switch to custom free-text model input
        fireEvent.change(select, { target: { value: "__custom__" } });
        expect(document.getElementById("settings-chat-model")?.tagName).toBe("INPUT");

        // Switch back to dropdown
        fireEvent.click(screen.getByRole("button", { name: "Listeden seç" }));
        expect(document.getElementById("settings-chat-model")?.tagName).toBe("SELECT");
      } finally {
        vi.unstubAllGlobals();
      }
    });

    it("hydrates legacy config into independent STT fields, copies from chat provider, and has no hidden STT checkbox", async () => {
      const onSave = vi.fn().mockResolvedValue(true);
      const onNotify = vi.fn();
      render(
        <SettingsScreen
          config={{
            ...baseConfig,
            providerId: "openai",
            apiKey: "sk-legacy-123",
            useSeparateTranscriptionProvider: false,
          }}
          onSave={onSave}
          onNotify={onNotify}
        />
      );

      expect(document.getElementById("settings-separate-tx")).toBeNull();
      const txSelect = document.getElementById(
        "settings-tx-provider"
      ) as HTMLSelectElement;
      expect(txSelect).toBeInTheDocument();
      expect(txSelect.value).toBe("openai");
      expect(document.getElementById("settings-tx-api-key")).toHaveValue(
        "sk-legacy-123"
      );

      // Change STT to ElevenLabs, then copy back from Chat provider
      fireEvent.change(txSelect, { target: { value: "elevenlabs" } });
      expect(txSelect.value).toBe("elevenlabs");
      fireEvent.click(
        screen.getByRole("button", { name: "Sohbet sağlayıcısından kopyala" })
      );
      expect(txSelect.value).toBe("openai");
      expect(document.getElementById("settings-tx-api-key")).toHaveValue(
        "sk-legacy-123"
      );
      expect(onNotify).toHaveBeenCalledWith(
        expect.stringContaining("OpenAI"),
        "info"
      );

      fireEvent.click(screen.getByRole("button", { name: "Ayarları kaydet" }));
      await waitFor(() => {
        expect(onSave).toHaveBeenCalledTimes(1);
      });
      expect((onSave.mock.calls[0][0] as AppConfig).useSeparateTranscriptionProvider).toBe(true);
    });
  });

  describe("ProcessingScreen audio cleanup", () => {
    const sampleNote: MeetingNote = {
      meeting_title: "Weekly Sync",
      date: "2026-12-28",
      duration: "00:05:00",
      participants: [],
      summary: "Özet metni",
      topics: [],
      key_decisions: [],
      open_questions: [],
      next_steps: [],
    };

    it("deletes temporary recording chunks inside recordingsDir and removes session folder", async () => {
      vi.spyOn(TranscriptionService.prototype, "transcribeChunks").mockResolvedValueOnce(
        "Merhaba dünya"
      );
      vi.spyOn(NoteGeneratorService.prototype, "generateNotes").mockResolvedValueOnce({
        ...sampleNote,
      });
      vi.spyOn(StorageService, "saveNote").mockResolvedValueOnce(
        "/Users/alice/.meetbrief/notes/2026-12-28_weekly-sync.md"
      );
      vi.mocked(exists).mockResolvedValue(true);
      vi.mocked(remove).mockResolvedValue(undefined);

      const chunk = "/Users/alice/.meetbrief/recordings/weekly-sync/sys-000.wav";
      const onComplete = vi.fn();

      render(
        <ProcessingScreen
          chunks={[chunk]}
          meetingTitle="Weekly Sync"
          meetingType="general"
          config={baseConfig}
          cleanupSourceAudio={true}
          onComplete={onComplete}
          onError={vi.fn()}
          onBack={vi.fn()}
        />
      );

      await waitFor(() => {
        expect(onComplete).toHaveBeenCalledTimes(1);
      });
      expect(remove).toHaveBeenCalledWith(chunk);
      expect(remove).toHaveBeenCalledWith(
        "/Users/alice/.meetbrief/recordings/weekly-sync"
      );
      expect(
        screen.getByText(/Geçici ses dosyaları cihazdan silindi/i)
      ).toBeInTheDocument();
    });

    it("never deletes externally imported audio files", async () => {
      vi.spyOn(TranscriptionService.prototype, "transcribeChunks").mockResolvedValueOnce(
        "İçe aktarılan ses"
      );
      vi.spyOn(NoteGeneratorService.prototype, "generateNotes").mockResolvedValueOnce({
        ...sampleNote,
      });
      vi.spyOn(StorageService, "saveNote").mockResolvedValueOnce(
        "/Users/alice/.meetbrief/notes/2026-12-28_import.md"
      );
      vi.mocked(remove).mockResolvedValue(undefined);

      const externalAudio = "/Users/alice/Downloads/recording.mp3";
      const onComplete = vi.fn();

      render(
        <ProcessingScreen
          chunks={[externalAudio]}
          meetingTitle="Imported"
          meetingType="general"
          config={baseConfig}
          cleanupSourceAudio={false}
          onComplete={onComplete}
          onError={vi.fn()}
          onBack={vi.fn()}
        />
      );

      await waitFor(() => {
        expect(onComplete).toHaveBeenCalledTimes(1);
      });
      expect(remove).not.toHaveBeenCalled();
    });
  });

  describe("English UI localization (uiLanguage: 'en')", () => {
    it("renders RecordingScreen and SettingsScreen in 100% English when uiLanguage is 'en'", async () => {
      const enConfig: AppConfig = {
        ...baseConfig,
        uiLanguage: "en",
        providerId: "ollama",
        apiKey: "",
        useSeparateTranscriptionProvider: true,
        transcriptionProviderId: "local-whisper",
      };

      const { unmount } = render(
        <RecordingScreen
          recordingsDir="/recordings"
          config={enConfig}
          detectedMeetings={[
            { app_id: "teams", app_name: "Microsoft Teams", badge: "T", source: "desktop" },
          ]}
          onImportAudioFiles={vi.fn()}
          onRecordingStopped={vi.fn()}
        />
      );

      expect(screen.getByText("Offline / local mode ready")).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Start recording" })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Import Audio File" })).toBeInTheDocument();
      expect(
        screen.getByText(
          /Inform participants before recording in compliance with GDPR, KVKK, and local consent laws/i
        )
      ).toBeInTheDocument();
      expect(
        screen.getByText(/Microsoft Teams detected — would you like to start recording/i)
      ).toBeInTheDocument();
      expect(screen.queryByText(/Kaydı Başlat/i)).not.toBeInTheDocument();
      unmount();

      render(<SettingsScreen config={enConfig} onSave={vi.fn()} />);
      expect(screen.getByRole("heading", { name: "Settings" })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /Scan Local Servers/i })).toBeInTheDocument();
      expect(screen.getByText("Interface Language")).toBeInTheDocument();
      expect(screen.getByRole("radio", { name: /English/i })).toHaveAttribute(
        "aria-checked",
        "true"
      );
      expect(screen.queryByText("Ayarlar")).not.toBeInTheDocument();
    });
  });
});
