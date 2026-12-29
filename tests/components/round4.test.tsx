import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import fs from "node:fs";
import path from "node:path";
import { invoke } from "@tauri-apps/api/core";
import { NoteAiPanel } from "../../src/components/NoteAiPanel";
import { SettingsScreen } from "../../src/components/SettingsScreen";
import { I18nProvider, getDictionary } from "../../src/i18n";
import type { AppConfig } from "../../src/types";
import {
  destinationTextToNoteMarkdown,
  slackMrkdwnToMarkdown,
} from "../../src/utils/transformMarkup";

vi.mock("../../src/services/noteChat", async () => {
  const actual = await vi.importActual<typeof import("../../src/services/noteChat")>(
    "../../src/services/noteChat"
  );
  return {
    ...actual,
    reformatNoteContent: vi.fn(),
    askNoteQuestion: vi.fn(),
  };
});

import {
  askNoteQuestion,
  reformatNoteContent,
} from "../../src/services/noteChat";

const panelConfig: AppConfig = {
  apiKey: "",
  apiBaseUrl: "http://127.0.0.1:11434/v1",
  providerId: "ollama",
  chatModel: "saved-local-model",
  transcriptionModel: "large-v3-turbo",
  notesDir: "/Users/alice/.meetbrief/notes",
  recordingsDir: "/Users/alice/.meetbrief/recordings",
  useLoopback: true,
  liveTranscription: true,
  theme: "dark",
  uiLanguage: "en",
};

const settingsConfig: AppConfig = {
  ...panelConfig,
  providerId: "openai",
  apiKey: "sk-test",
  apiBaseUrl: "https://api.openai.com/v1",
  chatModel: "gpt-4o",
  transcriptionModel: "gpt-4o-transcribe",
};

describe("Round 4 layout contracts", () => {
  const stylesDir = path.resolve(__dirname, "../../src/styles");
  const readStyle = (name: string) =>
    fs.readFileSync(path.join(stylesDir, name), "utf-8");

  it("keeps transform card descriptions visible at the owner and default window heights", () => {
    const notes = readStyle("notes.css");
    expect(notes).not.toMatch(
      /@media\s*\(max-height:\s*800px\)[\s\S]*?\.reformat-btn-desc\s*\{[^}]*display:\s*none/
    );
  });

  it("keeps split view in two columns at the owner width of 1014px", () => {
    const notes = readStyle("notes.css");
    expect(notes).not.toMatch(
      /@media\s*\(max-width:\s*1040px\)[\s\S]*?\.detail-split-grid\s*\{[^}]*grid-template-columns:\s*1fr/
    );
    expect(notes).toMatch(
      /\.note-detail-screen\s+\.detail-split-grid\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*1fr\)\s+minmax\(0,\s*1fr\)/
    );
    expect(notes).toMatch(
      /\.note-detail-screen\.split-view\s+\.ai-panel\s+\.reformat-grid\s*\{[^}]*grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\)/
    );
  });

  it("gives the settings scroller room so a focused field can sit above the save bar", () => {
    const settings = readStyle("settings.css");
    expect(settings).toMatch(/\.settings-layout\s*\{[^}]*scroll-padding-bottom:\s*\d+px/);
    expect(settings).toMatch(
      /\.settings-layout\s+(input|select|textarea)[\s\S]*scroll-margin-bottom:\s*\d+px/
    );
  });
});

describe("Round 4 AI panel behaviour", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: vi.fn().mockResolvedValue(undefined) },
      configurable: true,
    });
  });

  afterEach(() => {
    vi.mocked(askNoteQuestion).mockReset();
    vi.mocked(reformatNoteContent).mockReset();
  });

  it("does not leave an ellipsis bubble after stopping a chat answer before any text streamed", async () => {
    vi.mocked(askNoteQuestion).mockImplementation(
      (_client, _ctx, _history, _q, opts) =>
        new Promise((_resolve, reject) => {
          opts?.signal?.addEventListener("abort", () => {
            const err = new Error("İşlem iptal edildi");
            err.name = "AbortError";
            reject(err);
          });
        })
    );

    render(
      <NoteAiPanel
        noteTitle="Q4"
        noteMarkdown="# Q4"
        config={panelConfig}
        onAppendToNote={vi.fn()}
      />
    );

    fireEvent.change(screen.getByLabelText("Ask a question about this meeting"), {
      target: { value: "What was decided?" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Ask" }));

    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Stop" })).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole("button", { name: "Stop" }));

    await waitFor(() => {
      expect(screen.queryByText("...")).not.toBeInTheDocument();
    });
  });

  it("keeps a partial chat answer on screen when the reply later fails", async () => {
    vi.mocked(askNoteQuestion).mockImplementation(
      async (_client, _ctx, _history, _q, opts) => {
        opts?.onStream?.("The index ships Thursday.");
        throw new Error("provider exploded");
      }
    );

    render(
      <NoteAiPanel
        noteTitle="Q4"
        noteMarkdown="# Q4"
        config={panelConfig}
        onAppendToNote={vi.fn()}
      />
    );

    fireEvent.change(screen.getByLabelText("Ask a question about this meeting"), {
      target: { value: "What was decided?" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Ask" }));

    await waitFor(() => {
      expect(screen.getByText("The index ships Thursday.")).toBeInTheDocument();
    });
  });

  it("shows a plain translated transform error and keeps the raw detail off the screen", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(reformatNoteContent).mockRejectedValue(
      new Error('API 500: {"error":{"message":"raw provider body xyz"}}')
    );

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
      expect(
        screen.getByText(/Could not finish that transform/i)
      ).toBeInTheDocument();
    });
    expect(screen.queryByText(/raw provider body xyz/)).not.toBeInTheDocument();
    expect(spy).toHaveBeenCalled();
    spy.mockRestore();
  });

  it("renders Slack bold in the result, copies the destination text, and appends readable Markdown", async () => {
    vi.mocked(reformatNoteContent).mockResolvedValue(
      "*Checkout latency review*\n\n*Decisions*\n• Index ships Thursday."
    );
    const onAppend = vi.fn().mockResolvedValue(undefined);

    render(
      <NoteAiPanel
        noteTitle="Q4"
        noteMarkdown="# Q4"
        config={panelConfig}
        onAppendToNote={onAppend}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: /Slack \/ Teams/i }));

    await waitFor(() => {
      expect(screen.getByText("Decisions")).toBeInTheDocument();
    });
    expect(screen.getByText("Decisions").tagName).toMatch(/STRONG|B/);

    fireEvent.click(screen.getByRole("button", { name: "Copy" }));
    await waitFor(() => {
      expect(navigator.clipboard.writeText).toHaveBeenCalledWith(
        "*Checkout latency review*\n\n*Decisions*\n• Index ships Thursday."
      );
    });

    fireEvent.click(screen.getByRole("button", { name: "Append to Note" }));
    await waitFor(() => {
      expect(onAppend).toHaveBeenCalled();
    });
    const appended = String(onAppend.mock.calls[0][0]);
    expect(appended).toContain("**Decisions**");
    expect(appended).not.toMatch(/(^|[^*])\*Decisions\*(?!\*)/);
  });
});

describe("Round 4 settings focus", () => {
  beforeEach(() => {
    vi.mocked(invoke).mockResolvedValue([]);
  });

  it("scrolls a focused settings field into view above the save bar", async () => {
    const scrollIntoView = vi.fn();
    HTMLElement.prototype.scrollIntoView = scrollIntoView;

    render(
      <I18nProvider lang="en">
        <SettingsScreen config={settingsConfig} onSave={vi.fn()} />
      </I18nProvider>
    );

    const apiKey = document.getElementById("settings-api-key");
    expect(apiKey).toBeTruthy();
    apiKey!.focus();
    fireEvent.focusIn(apiKey!);

    await waitFor(() => {
      expect(scrollIntoView).toHaveBeenCalled();
    });
  });
});

describe("Round 4 Turkish wording", () => {
  it("uses natural Turkish labels and drops Command Palette wording", () => {
    const tr = getDictionary("tr");
    const en = getDictionary("en");

    expect(tr.recording.meetingTypes.keypoints).toBe("Ana noktalar");
    expect(tr.actions.subtitle).not.toMatch(/aksiyon madde/i);
    expect(tr.settings.secAiTitle).not.toMatch(/API Yapılandırması/);
    expect(tr.settings.secAiTitle).not.toMatch(/\(Chat\)/);
    expect(en.settings.shortcutPalette).not.toMatch(/Command Palette/i);
    expect(tr.settings.shortcutPalette).not.toMatch(/Komut Paleti/i);
    expect(tr.palette.dialogAria).not.toMatch(/palet/i);
    expect(en.palette.dialogAria).not.toMatch(/palette/i);
    expect(tr.app.openCommandPaletteAria).not.toMatch(/palet/i);
    expect(en.app.openCommandPaletteAria).not.toMatch(/palette/i);
  });
});

describe("Transform markup helpers", () => {
  it("turns Slack bold into Markdown bold and leaves destination copy unchanged", () => {
    expect(slackMrkdwnToMarkdown("*Decisions*")).toBe("**Decisions**");
    expect(
      destinationTextToNoteMarkdown(
        "slack-update",
        "*Decisions*\n• Index ships Thursday."
      )
    ).toBe("**Decisions**\n\n- Index ships Thursday.");
  });
});
