import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  copyFile,
  mkdir,
  readDir,
  readTextFile,
  writeTextFile,
  exists,
} from "@tauri-apps/plugin-fs";
import {
  StorageService,
  formatNoteAsMarkdown,
  sanitizeVaultFilename,
} from "../../src/services/storage";
import type { MeetingNote } from "../../src/types";

describe("StorageService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  const sampleNote: MeetingNote = {
    meeting_title: "Sprint Planning",
    date: "2026-04-10",
    duration: "30 dk",
    participants: ["Ali", "Ayşe"],
    summary: "Sprint hedefleri belirlendi.",
    topics: [
      {
        title: "API Tasarımı",
        timestamp: "02:30",
        discussion: "REST vs GraphQL tartışıldı.",
        decisions: ["GraphQL kullanılacak"],
        action_items: [
          { task: "Schema hazırla", assignee: "Ali", deadline: "15 Nisan" },
        ],
      },
    ],
    key_decisions: ["GraphQL kullanılacak"],
    open_questions: ["Auth stratejisi ne olacak?"],
    next_steps: ["Ali schema hazırlayacak"],
  };

  it("converts MeetingNote to Turkish Obsidian-ready Markdown by default", () => {
    const md = StorageService.noteToMarkdown(sampleNote);

    expect(md).toContain('title: "Sprint Planning"');
    expect(md).toContain("date: 2026-04-10");
    expect(md).toContain("language: tr");
    expect(md).toContain("# Sprint Planning");
    expect(md).toContain("**Katılımcılar:** Ali, Ayşe\n\n**Süre:** 30 dk");
    expect(md).toContain("**Süre:** 30 dk");
    expect(md).toContain("Ali, Ayşe");
    expect(md).toContain("> [!abstract] Özet");
    expect(md).toContain("Sprint hedefleri belirlendi.");
    expect(md).toContain("## Konular");
    expect(md).toContain("### 1. API Tasarımı");
    expect(md).toContain("GraphQL kullanılacak");
    expect(md).toContain("> - [ ] **Schema hazırla** — @Ali *(Vade: 15 Nisan)*");
    expect(md).toContain("> [!success] Önemli Kararlar");
    expect(md).toContain("> [!question] Açık Sorular");
    expect(md).toContain("> [!tip] Sonraki Adımlar");
  });

  it("formats MeetingNote with 100% English headings, frontmatter, action items and bookmarks when outputLanguage is en", () => {
    const enNote: MeetingNote = {
      meeting_title: "Q2 Launch Sync",
      date: "2026-04-15",
      duration: "25 min",
      participants: ["Maya", "Noah"],
      summary: "Confirmed v0.2.1 launch schedule.",
      topics: [
        {
          title: "Release Pipeline",
          timestamp: "04:10",
          discussion: "Reviewed Apple Silicon builds.",
          decisions: ["Run native macos-14 ARM64 build"],
          action_items: [
            { task: "Verify DMG checksum", assignee: "Maya", deadline: "Tuesday" },
            { task: "Update changelog", assignee: "Not specified", deadline: "Not specified" },
          ],
        },
      ],
      key_decisions: ["Ship v0.2.1 on Tuesday"],
      open_questions: ["Do we announce on Hacker News?"],
      next_steps: ["Publish GitHub release"],
    };

    const md = formatNoteAsMarkdown(enNote, "planning", ["release"], {
      outputLanguage: "en",
      bookmarks: [
        {
          id: "b1",
          timestampSeconds: 90,
          formattedTime: "00:01:30",
          kind: "highlight",
          text: "ARM64 build passed",
        },
      ],
    });

    expect(md).toContain("language: en");
    expect(md).toContain('"Planning"');
    expect(md).toContain('"meeting"');
    expect(md).toContain("**Participants:** Maya, Noah");
    expect(md).toContain(
      "**Participants:** Maya, Noah\n\n**Duration:** 25 min  ·  **Date:** 2026-04-15  ·  **Type:** Planning"
    );
    expect(md).toContain("**Duration:** 25 min  ·  **Date:** 2026-04-15  ·  **Type:** Planning");
    expect(md).toContain("> [!abstract] Executive Summary");
    expect(md).toContain("> [!success] Key Decisions");
    expect(md).toContain("## Topics");
    expect(md).toContain("> [!check] Decisions");
    expect(md).toContain("> [!todo] Action Items");
    expect(md).toContain("> - [ ] **Verify DMG checksum** — @Maya *(Due: Tuesday)*");
    expect(md).toContain("> - [ ] **Update changelog**\n");
    expect(md).toContain("> [!question] Open Questions");
    expect(md).toContain("> [!tip] Next Steps");
    expect(md).toContain("> [!note] Live Bookmarks");
    expect(md).toContain("**00:01:30** (Highlight): ARM64 build passed");
  });

  it("auto-detects English vs Turkish headings when outputLanguage is auto", () => {
    const enAuto = formatNoteAsMarkdown(
      {
        ...sampleNote,
        meeting_title: "Product Roadmap Review",
        summary: "The team agreed to launch the new workflow for enterprise users.",
        key_decisions: ["Launch in May"],
        topics: [],
      },
      "general",
      undefined,
      { outputLanguage: "auto" }
    );
    expect(enAuto).toContain("> [!abstract] Executive Summary");
    expect(enAuto).toContain("> [!success] Key Decisions");

    const trAuto = formatNoteAsMarkdown(sampleNote, "general", undefined, {
      outputLanguage: "auto",
    });
    expect(trAuto).toContain("> [!abstract] Özet");
    expect(trAuto).toContain("> [!success] Önemli Kararlar");
  });

  it("generates correct filename from note and sanitizes vault filenames", () => {
    const filename = StorageService.generateFilename(sampleNote);
    expect(filename).toBe("2026-04-10_sprint-planning.md");

    const enFallback = StorageService.generateFilename(
      { ...sampleNote, meeting_title: "!!!" },
      "en"
    );
    expect(enFallback).toBe("2026-04-10_meeting.md");

    expect(sanitizeVaultFilename("bad:name*with?chars.md")).toBe(
      "bad-name-with-chars.md"
    );
    expect(sanitizeVaultFilename("..")).toBe("meetbrief-note.md");
  });

  it("handles special characters in title for filename", () => {
    const note = { ...sampleNote, meeting_title: "API / Design & Review!" };
    const filename = StorageService.generateFilename(note);
    expect(filename).toBe("2026-04-10_api-design-review.md");
  });

  it("copies note to Obsidian vault under MeetBrief subfolder", async () => {
    const notePath = "/Users/alice/.meetbrief/notes/2026-04-10_sprint-planning.md";
    const vaultPath = "/Users/alice/ObsidianVault";

    await StorageService.copyToObsidian(notePath, vaultPath);

    expect(mkdir).toHaveBeenCalledWith(`${vaultPath}/MeetBrief`, {
      recursive: true,
    });
    expect(copyFile).toHaveBeenCalledWith(
      notePath,
      `${vaultPath}/MeetBrief/2026-04-10_sprint-planning.md`
    );
  });

  it("falls back to toplanti when title has only punctuation", () => {
    const note = { ...sampleNote, meeting_title: "!!! / ???" };
    expect(StorageService.generateFilename(note)).toBe("2026-04-10_toplanti.md");
  });

  it("copies note to Obsidian vault using Windows backslash paths", async () => {
    const notePath =
      "C:\\Users\\user\\.meetbrief\\notes\\2026-04-10_sprint-planning.md";
    const vaultPath = "C:\\Users\\user\\ObsidianVault\\";

    await StorageService.copyToObsidian(notePath, vaultPath);

    expect(mkdir).toHaveBeenCalledWith(
      "C:\\Users\\user\\ObsidianVault\\MeetBrief",
      {
        recursive: true,
      }
    );
    expect(copyFile).toHaveBeenCalledWith(
      notePath,
      "C:\\Users\\user\\ObsidianVault\\MeetBrief\\2026-04-10_sprint-planning.md"
    );
  });

  it("appends numeric suffix on filename collision in saveNote", async () => {
    vi.mocked(exists)
      .mockResolvedValueOnce(true)
      .mockResolvedValueOnce(true)
      .mockResolvedValueOnce(false);

    const path = await StorageService.saveNote(
      "/Users/alice/.meetbrief/notes",
      sampleNote
    );

    expect(path).toBe(
      "/Users/alice/.meetbrief/notes/2026-04-10_sprint-planning-3.md"
    );
    expect(writeTextFile).toHaveBeenCalledWith(
      path,
      expect.stringContaining("# Sprint Planning")
    );
  });

  it("parses CRLF frontmatter tags and sorts same-day notes deterministically", async () => {
    vi.mocked(readDir).mockResolvedValueOnce([
      {
        name: "2026-04-10_a-meeting.md",
        isFile: true,
        isDirectory: false,
        isSymlink: false,
      },
      {
        name: "2026-04-10_b-meeting.md",
        isFile: true,
        isDirectory: false,
        isSymlink: false,
      },
    ]);
    vi.mocked(readTextFile)
      .mockResolvedValueOnce(
        '---\r\ntags: ["Standup", "toplantı"]\r\ntype: standup\r\n---\r\n\r\n# A'
      )
      .mockResolvedValueOnce(
        '---\r\ntags: ["Planlama"]\r\ntype: planning\r\n---\r\n\r\n# B'
      );

    const notes = await StorageService.listNotes("/Users/alice/.meetbrief/notes");

    expect(notes.map((n) => n.filename)).toEqual([
      "2026-04-10_b-meeting.md",
      "2026-04-10_a-meeting.md",
    ]);
    expect(notes[0].tags).toEqual(["Planlama"]);
    expect(notes[1].tags).toEqual(["Standup", "toplantı"]);
  });

  it("renders custom template label and live bookmarks callout into markdown", () => {
    const md = StorageService.noteToMarkdown(sampleNote, "tpl-sales", undefined, {
      customTemplates: [
        {
          id: "tpl-sales",
          name: "Müşteri Görüşmesi",
          promptInstructions: "Bütçe odak.",
        },
      ],
      bookmarks: [
        {
          id: "bm-1",
          timestampSeconds: 75,
          formattedTime: "00:01:15",
          kind: "action",
          text: "Teklif gönder",
        },
      ],
    });

    expect(md).toContain("**Tür:** Müşteri Görüşmesi");
    expect(md).toContain("Müşteri Görüşmesi");
    expect(md).toContain("> [!note] Canlı Yer İmleri");
    expect(md).toContain("**00:01:15** (Aksiyon): Teklif gönder");
  });
});
