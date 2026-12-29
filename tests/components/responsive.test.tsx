import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import fs from "node:fs";
import path from "node:path";
import { exists, readDir, readTextFile, writeTextFile } from "@tauri-apps/plugin-fs";
import { invoke } from "@tauri-apps/api/core";
import App from "../../src/App";
import { NoteDetailScreen } from "../../src/components/NoteDetailScreen";
import { ActionItemsScreen } from "../../src/components/ActionItemsScreen";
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

const STYLES_DIR = path.resolve(__dirname, "../../src/styles");
const readStyle = (name: string) =>
  fs.readFileSync(path.join(STYLES_DIR, name), "utf-8");

const baseConfig: AppConfig = {
  apiKey: "sk-test",
  apiBaseUrl: "https://api.openai.com/v1",
  providerId: "openai",
  chatModel: "gpt-4o",
  transcriptionModel: "gpt-4o-transcribe",
  notesDir: "/Users/alice/.meetbrief/notes",
  recordingsDir: "/Users/alice/.meetbrief/recordings",
  obsidianVaultPath: "/Users/alice/Obsidian",
  useLoopback: true,
  liveTranscription: true,
  theme: "dark",
};

describe("Desktop app responsive CSS contracts", () => {
  it("shell.css collapses rail cleanly, prevents narrow top-bar overflow, and uses opaque toast fills", () => {
    const css = readStyle("shell.css");
    expect(css).toMatch(/@media\s*\(max-width:\s*960px\)\s*and\s*\(min-width:\s*721px\)/);
    expect(css).toMatch(/@media\s*\(max-width:\s*720px\)/);
    expect(css).toMatch(/@media\s*\(max-width:\s*580px\)/);
    expect(css).toMatch(/\.rail-nav\s*\{[^}]*overflow-x:\s*auto/);
    expect(css).toMatch(/\.floating-rec-pill\s*\{[^}]*max-width:\s*calc\(100vw/);
    // Toast fills mix solid semantic color with --bg-elevated (not translucent *-soft)
    expect(css).toMatch(/\.toast-success\s*\{[^}]*color-mix\(in srgb,\s*var\(--success\)/);
    expect(css).toMatch(/\.toast-error\s*\{[^}]*color-mix\(in srgb,\s*var\(--danger\)/);
    expect(css).toMatch(/\.toast-info\s*\{[^}]*color-mix\(in srgb,\s*var\(--accent\)/);
  });

  it("settings.css collapses 2-column layout early enough for the sidebar rail and wraps segmented controls", () => {
    const css = readStyle("settings.css");
    // Must collapse before 980px so 768px/900px windows with 216px app-rail never crush settings-body
    expect(css).toMatch(/@media\s*\(max-width:\s*980px\)[\s\S]*?\.settings-layout\s*\{[^}]*grid-template-columns:\s*1fr/);
    expect(css).toMatch(/\.settings-segmented\s*\{[^}]*flex-wrap:\s*wrap/);
    expect(css).toMatch(/\.discovery-header\s*\{[^}]*flex-wrap:\s*wrap/);
    expect(css).toMatch(/\.discovery-grid\s*\{[^}]*minmax\(min\(/);
    expect(css).toMatch(/\.settings-kbd-group\s*\{[^}]*flex-wrap:\s*wrap/);
  });

  it("capture.css wraps banners safely, keeps alert content unstretched, and guards level meters", () => {
    const css = readStyle("capture.css");
    expect(css).toMatch(/\.config-warning-banner,\s*\.meeting-detect-banner,\s*\.capture-alert\s*\{[^}]*flex-wrap:\s*wrap/);
    expect(css).toMatch(/\.capture-alert-content\s*\{[^}]*min-width:\s*0/);
    expect(css).not.toMatch(/\.capture-alert-content\s*\{[^}]*flex:\s*1\s+1\s+220px/);
    expect(css).toMatch(/\.level-meter-row\s*\{[^}]*minmax\(0,\s*1fr\)/);
    expect(css).toMatch(/\.timer\s*\{[^}]*clamp\(/);
  });

  it("notes.css keeps split-view usable at the owner width, wraps detail toolbar cleanly, and prevents AI grid overflow", () => {
    const css = readStyle("notes.css");
    expect(css).toMatch(
      /\.note-detail-screen\s+\.detail-split-grid\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*1fr\)\s+minmax\(0,\s*1fr\)/
    );
    expect(css).not.toMatch(
      /@media\s*\(max-width:\s*1040px\)[\s\S]*?\.detail-split-grid\s*\{[^}]*grid-template-columns:\s*1fr/
    );
    expect(css).toMatch(/\.note-detail-screen\s+\.detail-header\s*\{[^}]*flex-wrap:\s*wrap/);
    expect(css).toMatch(/@media\s*\(max-width:\s*960px\)[\s\S]*?\.detail-action-divider\s*\{[^}]*display:\s*none/);
    expect(css).toMatch(/\.ai-panel\s+\.reformat-grid\s*\{[^}]*minmax\(min\(/);
  });

  it("actions.css expands search input when wrapped and guards source chip truncation", () => {
    const css = readStyle("actions.css");
    expect(css).toMatch(/@media\s*\(max-width:\s*920px\)[\s\S]*?\.actions-search\s*\{[^}]*max-width:\s*none/);
    expect(css).toMatch(/\.actions-filters\s*\{[^}]*flex-wrap:\s*wrap/);
    expect(css).toMatch(/\.action-source-chip\s*\{[^}]*min-width:\s*0/);
  });

  it("contains zero Turkish circumflex characters across all desktop stylesheets", () => {
    const files = fs.readdirSync(STYLES_DIR).filter((f) => f.endsWith(".css"));
    for (const file of files) {
      const content = readStyle(file);
      expect(content, `${file} must not contain circumflex characters`).not.toMatch(
        /[\u00e2\u00c2\u00ee\u00ce\u00fb\u00db]/
      );
    }
  });
});

describe("Desktop responsive component interactions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    document.documentElement.dataset.theme = "dark";
    vi.mocked(invoke).mockResolvedValue([]);
    vi.mocked(exists).mockResolvedValue(false);
    vi.mocked(readDir).mockResolvedValue([]);
    vi.mocked(readTextFile).mockResolvedValue("");
    vi.mocked(writeTextFile).mockResolvedValue(undefined);
  });

  it("renders shell navigation, toggles split view and export menu cleanly in NoteDetailScreen", async () => {
    const note: SavedNote = {
      filename: "2026-12-28_sync.md",
      title: "Q4 Planlama Toplantisi",
      date: "2026-12-28",
      path: "/notes/2026-12-28_sync.md",
    };

    vi.mocked(readTextFile).mockImplementation(async (p: string | URL) => {
      if (String(p).endsWith(".transcript.txt")) {
        return "[Ben]\nMerhaba";
      }
      return "# Q4 Planlama\n\n- [ ] Gorev 1";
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
      expect(screen.getByText("Q4 Planlama")).toBeInTheDocument();
    });

    const splitBtn = screen.getByRole("button", { name: "Yan yana görünümü değiştir" });
    fireEvent.click(splitBtn);
    expect(container.querySelector(".note-detail-screen.split-view")).toBeInTheDocument();
    expect(container.querySelector(".detail-split-grid")).toBeInTheDocument();

    const exportBtn = screen.getByRole("button", { name: "Dışa aktar" });
    fireEvent.click(exportBtn);
    expect(screen.getByRole("menu")).toBeInTheDocument();
    expect(container.querySelector(".export-dropdown")).toBeInTheDocument();
  });

  it("renders App shell and ActionItemsScreen toolbar controls cleanly", async () => {
    const { container } = render(<App />);
    expect(container.querySelector(".app-shell")).toBeInTheDocument();
    expect(container.querySelector(".app-rail")).toBeInTheDocument();
    expect(container.querySelector(".app-main")).toBeInTheDocument();

    render(<ActionItemsScreen notesDir="/notes" onOpenNote={vi.fn()} />);
    await waitFor(() => {
      expect(screen.getByRole("group", { name: "Görev filtresi" })).toBeInTheDocument();
    });
    expect(screen.getByRole("textbox", { name: "Görev ara" })).toBeInTheDocument();
  });
});
