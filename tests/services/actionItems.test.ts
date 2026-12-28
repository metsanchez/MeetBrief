import { describe, it, expect, vi, beforeEach } from "vitest";
import { readDir, readTextFile, writeTextFile } from "@tauri-apps/plugin-fs";
import {
  extractActionItemsFromNote,
  formatOpenActionItemsMarkdown,
  loadAllActionItems,
  toggleGlobalActionItem,
} from "../../src/services/actionItems";
import type { SavedNote } from "../../src/types";

describe("actionItems service", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("extracts action items with assignee, deadline and exact checkboxIndex while skipping fenced code blocks", () => {
    const note: SavedNote = {
      filename: "2026-12-28_sprint.md",
      title: "Sprint Plan",
      date: "2026-12-28",
      path: "/notes/2026-12-28_sprint.md",
      content: [
        "---",
        "tags: [\"Planlama\"]",
        "---",
        "",
        "> [!todo] Aksiyon Maddeleri",
        "> - [ ] **API dokümanı yaz** — Ali *(Cuma)*",
        "> - [x] **Tasarım onayı** — Ayşe *(Dün)*",
        "",
        "```md",
        "- [ ] Kod örneği sayılmamalı",
        "```",
        "",
        "- [ ] Basit görev",
      ].join("\n"),
    };

    const items = extractActionItemsFromNote(note);
    expect(items).toHaveLength(3);
    expect(items[0]).toMatchObject({
      checkboxIndex: 0,
      checked: false,
      task: "API dokümanı yaz",
      assignee: "Ali",
      deadline: "Cuma",
    });
    expect(items[1]).toMatchObject({
      checkboxIndex: 1,
      checked: true,
      task: "Tasarım onayı",
      assignee: "Ayşe",
      deadline: "Dün",
    });
    expect(items[2]).toMatchObject({
      checkboxIndex: 2,
      checked: false,
      task: "Basit görev",
    });
  });

  it("loads items across notes, toggles target checkbox on disk and formats open items markdown", async () => {
    const raw = "# Sync\n\n> [!todo] Görevler\n> - [ ] Rapor gönder\n> - [x] Bilet aç";
    vi.mocked(readDir).mockResolvedValueOnce([
      { name: "2026-12-28_sync.md", isFile: true, isDirectory: false, isSymlink: false },
    ]);
    vi.mocked(readTextFile).mockResolvedValue(raw);

    const items = await loadAllActionItems("/notes");
    expect(items).toHaveLength(2);

    const newChecked = await toggleGlobalActionItem(items[0]);
    expect(newChecked).toBe(true);
    expect(writeTextFile).toHaveBeenCalledWith(
      "/notes/2026-12-28_sync.md",
      expect.stringContaining("> - [x] Rapor gönder")
    );

    const md = formatOpenActionItemsMarkdown(items);
    expect(md).toContain("sync");
    expect(md).toContain("Rapor gönder");
    expect(md).not.toContain("Bilet aç");
  });
});
