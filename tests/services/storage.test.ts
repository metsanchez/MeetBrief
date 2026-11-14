import { describe, it, expect } from "vitest";
import { StorageService } from "../../src/services/storage";
import { pathBasename } from "../../src/services/paths";
import type { MeetingNote } from "../../src/types";

describe("StorageService", () => {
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

  it("converts MeetingNote to Markdown format", () => {
    const md = StorageService.noteToMarkdown(sampleNote);

    expect(md).toContain("# Sprint Planning");
    expect(md).toContain("**Süre:** 30 dk");
    expect(md).toContain("Ali, Ayşe");
    expect(md).toContain("Sprint hedefleri belirlendi.");
    expect(md).toContain("### 1. API Tasarımı");
    expect(md).toContain("GraphQL kullanılacak");
    expect(md).toContain("Schema hazırla");
    expect(md).toContain("Önemli Kararlar");
    expect(md).toContain("Açık Sorular");
    expect(md).toContain("Sonraki Adımlar");
  });

  it("generates correct filename from note", () => {
    const filename = StorageService.generateFilename(sampleNote);
    expect(filename).toBe("2026-04-10_sprint-planning.md");
  });

  it("handles special characters in title for filename", () => {
    const note = { ...sampleNote, meeting_title: "Q2 / Planlama & Review!" };
    const filename = StorageService.generateFilename(note);
    expect(filename).toBe("2026-04-10_q2-planlama-review.md");
  });

  it("extracts note filename from Windows vault source paths", () => {
    const winPath =
      "C:\\Users\\me\\.zoomnotetaker\\notes\\2026-04-10_sprint-planning.md";
    expect(pathBasename(winPath)).toBe("2026-04-10_sprint-planning.md");
  });
});
