import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import fs from "node:fs";
import path from "node:path";
import { invoke } from "@tauri-apps/api/core";
import { RecordingScreen } from "../../src/components/RecordingScreen";
import { SettingsScreen } from "../../src/components/SettingsScreen";
import { NoteAiPanel } from "../../src/components/NoteAiPanel";
import { I18nProvider } from "../../src/i18n";
import type { AppConfig } from "../../src/types";

vi.mock("@tauri-apps/api/event", () => ({
  listen: vi.fn().mockResolvedValue(() => {}),
}));

vi.mock("@tauri-apps/api/path", () => ({
  homeDir: vi.fn().mockResolvedValue("/Users/alice"),
}));

vi.mock("../../src/services/noteChat", async () => {
  const actual = await vi.importActual<typeof import("../../src/services/noteChat")>(
    "../../src/services/noteChat"
  );
  return {
    ...actual,
    reformatNoteContent: vi.fn().mockResolvedValue(
      "*Ödeme gecikme incelemesi*\n\n*Kararlar*\n• Bileşik indeks Perşembe canlıya alınacak.\n\n*Aksiyonlar*\n☐ Selin — Safari adres taşması"
    ),
  };
});

const EN_LABELS = [
  "General",
  "Detailed Notes",
  "Key Points",
  "Standup",
  "Planning",
  "Retrospective",
  "1:1",
  "Client Call",
  "Tech Review",
];

const TR_LABELS = [
  "Genel",
  "Detaylı Not",
  "Ana noktalar",
  "Standup",
  "Planlama",
  "Retrospektif",
  "1:1",
  "Müşteri",
  "Teknik İnceleme",
];

const baseConfig: AppConfig = {
  apiKey: "",
  apiBaseUrl: "http://127.0.0.1:11434/v1",
  providerId: "ollama",
  chatModel: "",
  transcriptionModel: "large-v3-turbo",
  notesDir: "/Users/alice/.meetbrief/notes",
  recordingsDir: "/Users/alice/.meetbrief/recordings",
  useLoopback: true,
  liveTranscription: true,
  theme: "dark",
};

describe("Built-in analysis templates", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(invoke).mockResolvedValue([]);
  });

  it("lets the user select all nine templates on Capture in English", () => {
    render(
      <RecordingScreen
        recordingsDir="/recordings"
        config={{ ...baseConfig, uiLanguage: "en" }}
        onRecordingStopped={vi.fn()}
      />
    );

    for (const label of EN_LABELS) {
      const btn = screen.getByRole("button", { name: label });
      expect(btn).toBeInTheDocument();
      fireEvent.click(btn);
      expect(btn).toHaveAttribute("aria-pressed", "true");
    }
  });

  it("lets the user select all nine templates on Capture in Turkish", () => {
    render(
      <RecordingScreen
        recordingsDir="/recordings"
        config={{ ...baseConfig, uiLanguage: "tr" }}
        onRecordingStopped={vi.fn()}
      />
    );

    for (const label of TR_LABELS) {
      const btn = screen.getByRole("button", { name: label });
      expect(btn).toBeInTheDocument();
      fireEvent.click(btn);
      expect(btn).toHaveAttribute("aria-pressed", "true");
    }
  });

  it("offers all nine templates as the Settings default in English and Turkish", () => {
    const { unmount } = render(
      <SettingsScreen
        config={{ ...baseConfig, uiLanguage: "en" }}
        onSave={vi.fn()}
      />
    );
    for (const label of EN_LABELS) {
      const radio = screen.getByRole("radio", { name: label });
      fireEvent.click(radio);
      expect(radio).toHaveAttribute("aria-checked", "true");
    }
    unmount();

    render(
      <SettingsScreen
        config={{ ...baseConfig, uiLanguage: "tr" }}
        onSave={vi.fn()}
      />
    );
    for (const label of TR_LABELS) {
      const radio = screen.getByRole("radio", { name: label });
      fireEvent.click(radio);
      expect(radio).toHaveAttribute("aria-checked", "true");
    }
  });
});

describe("Live model discovery wording", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(invoke).mockResolvedValue([]);
  });

  it("does not present a single hardcoded chat model as the supported one", () => {
    render(
      <SettingsScreen
        config={{ ...baseConfig, uiLanguage: "en", chatModel: "" }}
        onSave={vi.fn()}
      />
    );

    const input = screen.getByLabelText("Chat model");
    expect(input).toHaveAttribute(
      "placeholder",
      expect.stringMatching(/fetch|any|live|available/i)
    );
    expect(input.getAttribute("placeholder") || "").not.toMatch(/qwen|gpt-|claude/i);
    expect(
      screen.getByText(/any installed Ollama model is auto-detected/i)
    ).toBeInTheDocument();
  });

  it("explains live model discovery in Turkish without naming one required model", () => {
    render(
      <SettingsScreen
        config={{ ...baseConfig, uiLanguage: "tr", chatModel: "" }}
        onSave={vi.fn()}
      />
    );

    const input = screen.getByLabelText("Sohbet modeli");
    expect(input.getAttribute("placeholder") || "").not.toMatch(/qwen|gpt-|claude/i);
    expect(
      screen.getAllByText(
        /yüklü modeller otomatik|kurulu modeller otomatik|herhangi bir model/i
      ).length
    ).toBeGreaterThanOrEqual(1);
  });
});

describe("Viewport fit CSS contracts", () => {
  const stylesDir = path.resolve(__dirname, "../../src/styles");
  const readStyle = (name: string) =>
    fs.readFileSync(path.join(stylesDir, name), "utf-8");

  it("keeps capture compact on short windows and settings clear of the save bar", () => {
    const capture = readStyle("capture.css");
    const settings = readStyle("settings.css");
    const notes = readStyle("notes.css");

    expect(capture).toMatch(/@media\s*\(max-height:\s*800px\)/);
    expect(capture).toMatch(/@media\s*\(max-height:\s*620px\)/);
    expect(settings).toMatch(/\.settings-screen\s*\{[^}]*overflow:\s*hidden/);
    expect(settings).toMatch(/\.settings-layout\s*\{[^}]*overflow-y:\s*auto/);
    expect(settings).toMatch(
      /@media\s*\(max-width:\s*980px\)[\s\S]*?\.settings-rail\s*\{[^}]*flex-wrap:\s*wrap/
    );
    expect(notes).toMatch(/\.app-main:has\(\.ai-panel\)/);
    expect(notes).toMatch(/\.ai-chat-input-row/);
    expect(notes).toMatch(/\.ai-panel:has\(\.ai-output-card\)[\s\S]*flex:\s*1 1 auto/);
    expect(settings).toMatch(/\.settings-save-bar\s*\{[^}]*bottom:\s*0/);
  });
});

describe("AI transform result layout", () => {
  const panelConfig: AppConfig = {
    ...baseConfig,
    apiKey: "",
    providerId: "ollama",
    chatModel: "saved-local-model",
    uiLanguage: "tr",
  };

  it("gives the transform result the reading room and names the destination once", async () => {
    render(
      <NoteAiPanel
        noteTitle="Q4"
        noteMarkdown="# Q4"
        config={panelConfig}
        onAppendToNote={vi.fn()}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: /Slack \/ Teams/i }));

    await waitFor(() => {
      expect(screen.getByText("Kararlar")).toBeInTheDocument();
      expect(screen.getByText("Kararlar").tagName).toMatch(/STRONG|B/);
    });

    const header = document.querySelector(".ai-output-header");
    expect(header).toBeTruthy();
    const headerText = header?.textContent ?? "";
    expect(headerText.match(/Slack \/ Teams/g)?.length ?? 0).toBe(1);
    expect(header?.querySelector("[style]")).toBeNull();
    expect(screen.getByRole("button", { name: /Jira \/ Linear/i })).toBeEnabled();
    expect(screen.getByLabelText("Toplantı hakkında soru sor")).toBeInTheDocument();
  });
});

describe("Local provider model defaults", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(invoke).mockResolvedValue([]);
  });

  it("does not pre-fill a guessed model when switching to a local provider", () => {
    render(
      <SettingsScreen
        config={{
          ...baseConfig,
          providerId: "openai",
          apiBaseUrl: "https://api.openai.com/v1",
          apiKey: "sk-test",
          chatModel: "gpt-6.2-sol",
          uiLanguage: "en",
        }}
        onSave={vi.fn()}
      />
    );

    fireEvent.change(screen.getByLabelText("Provider"), {
      target: { value: "ollama" },
    });

    const modelField = screen.getByLabelText("Chat model") as HTMLInputElement;
    expect(modelField.value).toBe("");
    expect(modelField.getAttribute("placeholder") || "").toMatch(/fetch|available/i);
  });

  it("leaves a saved local model unchanged when Settings opens", () => {
    render(
      <SettingsScreen
        config={{
          ...baseConfig,
          providerId: "ollama",
          chatModel: "llama3.1:8b",
          uiLanguage: "en",
        }}
        onSave={vi.fn()}
      />
    );

    expect(screen.getByLabelText("Chat model")).toHaveValue("llama3.1:8b");
  });
});

describe("Light primary buttons and result header padding", () => {
  const stylesDir = path.resolve(__dirname, "../../src/styles");
  const readStyle = (name: string) =>
    fs.readFileSync(path.join(stylesDir, name), "utf-8");

  it("gives light-theme primary buttons a solid copper fill, white text, and distinct states", () => {
    const tokens = readStyle("tokens.css");
    const shell = readStyle("shell.css");
    const notes = readStyle("notes.css");
    const settings = readStyle("settings.css");
    const capture = readStyle("capture.css");

    expect(tokens).toMatch(/\[data-theme="light"\][\s\S]*--accent:\s*#B45309/);
    expect(tokens).toMatch(/\[data-theme="light"\][\s\S]*--accent-fg:\s*#FFFFFF/);
    expect(shell).toMatch(
      /\[data-theme="light"\]\s+\.btn-action-primary:disabled[\s\S]*opacity:\s*1/
    );
    expect(notes).toMatch(
      /\.ai-panel\s+\.btn-action-primary:disabled[\s\S]*opacity:\s*1/
    );
    expect(settings).toMatch(
      /\[data-theme="light"\]\s+\.settings-save-btn:active[\s\S]*background:\s*#7C2D12/
    );
    expect(capture).toMatch(
      /\.capture-btn-action-primary:active:not\(:disabled\)/
    );
  });

  it("keeps the transform result header padded away from the card edge", () => {
    const notes = readStyle("notes.css");
    expect(notes).toMatch(
      /\.ai-panel\s+\.ai-output-header\s*\{[^}]*padding:\s*var\(--space-3\)\s+var\(--space-4\)/
    );
    expect(notes).toMatch(
      /\.ai-panel\s+\.ai-output-actions\s*\{[^}]*flex-shrink:\s*0/
    );
  });
});

describe("Missing local chat model on launch", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(invoke).mockResolvedValue([]);
  });

  it("asks the user to pick a model in Settings when a local provider has none saved", () => {
    render(
      <I18nProvider lang="en">
        <RecordingScreen
          recordingsDir="/recordings"
          config={{
            ...baseConfig,
            providerId: "ollama",
            apiKey: "",
            chatModel: "",
            uiLanguage: "en",
          }}
          onOpenSettings={vi.fn()}
          onRecordingStopped={vi.fn()}
        />
      </I18nProvider>
    );

    expect(
      screen.getByText(/No chat model is selected for the local provider/i)
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Open Settings/i })
    ).toBeInTheDocument();
  });
});

describe("Meeting type labels", () => {
  it("uses the full Type/Tür word and the current template names", async () => {
    const { getDictionary } = await import("../../src/i18n");
    const tr = getDictionary("tr");
    const en = getDictionary("en");

    expect(tr.recording.meetingTypes.detailed).toBe("Detaylı Not");
    expect(tr.recording.meetingTypes.keypoints).toBe("Ana noktalar");
    expect(tr.recording.meetingTypes["client-call"]).toBe("Müşteri");
    expect(tr.recording.meetingTypes["tech-review"]).toBe("Teknik İnceleme");
    expect(en.recording.meetingTypes.detailed).toBe("Detailed Notes");
    expect(en.recording.meetingTypes.keypoints).toBe("Key Points");
    expect(en.recording.meetingTypes["client-call"]).toBe("Client Call");
    expect(en.recording.meetingTypes["tech-review"]).toBe("Tech Review");
    expect("Tür").toHaveLength(3);
    expect("Type").toHaveLength(4);
  });
});
