import { describe, it, expect } from "vitest";
import {
  countCheckboxes,
  parseMarkdownBlocks,
  stripFrontmatter,
  toggleCheckboxInMarkdown,
} from "../../src/utils/markdown";

describe("markdown utilities", () => {
  it("strips LF and CRLF YAML frontmatter while keeping original string", () => {
    const lf = "---\ntags: [\"a\"]\n---\n\n# Title";
    const crlf = "---\r\ntags: [\"a\"]\r\n---\r\n\r\n# Title";

    expect(stripFrontmatter(lf).body).toBe("# Title");
    expect(stripFrontmatter(crlf).body).toBe("# Title");
    expect(stripFrontmatter(lf).frontmatter).toBe("---\ntags: [\"a\"]\n---\n\n");
    expect(stripFrontmatter("# No FM").frontmatter).toBe("");
  });

  it("parses Obsidian callouts and GFM pipe tables while protecting fenced code blocks", () => {
    const md = [
      "# Başlık",
      "",
      "> [!todo] Aksiyonlar",
      "> - [ ] API dokümanı",
      "> - [x] Şema onayı",
      "",
      "| Görev | Sorumlu | Durum |",
      "| :--- | :---: | ---: |",
      "| Tasarım | Ali | Tamam |",
      "| Test | Ayşe | Bekliyor |",
      "",
      "```md",
      "> [!note] Kod içinde callout sayılmamalı",
      "- [ ] Sahte görev",
      "```",
    ].join("\n");

    const blocks = parseMarkdownBlocks(md);
    expect(blocks.some((b) => b.type === "callout")).toBe(true);
    expect(blocks.some((b) => b.type === "table")).toBe(true);

    const callout = blocks.find((b) => b.type === "callout")!;
    if (callout.type === "callout") {
      expect(callout.title).toBe("Aksiyonlar");
      expect(callout.className).toBe("callout-todo");
    }

    const table = blocks.find((b) => b.type === "table")!;
    if (table.type === "table") {
      expect(table.headers).toEqual(["Görev", "Sorumlu", "Durum"]);
      expect(table.alignments).toEqual(["left", "center", "right"]);
      expect(table.rows).toHaveLength(2);
    }

    // Only real tasks counted (fenced code block ignored)
    expect(countCheckboxes(md)).toEqual({ total: 2, checked: 1 });
  });

  it("toggles target checkbox inside normal lists and callouts without corrupting frontmatter or code blocks", () => {
    const raw = [
      "---",
      "tags: [\"toplantı\"]",
      "---",
      "",
      "> [!todo] Aksiyonlar",
      "> - [ ] İlk iş",
      "> - [x] İkinci iş",
      "",
      "```md",
      "- [ ] Kod örneği",
      "```",
      "",
      "- [ ] Üçüncü iş",
    ].join("\n");

    const toggledFirst = toggleCheckboxInMarkdown(raw, 0);
    expect(toggledFirst).toContain("> - [x] İlk iş");
    expect(toggledFirst).toContain("---\ntags: [\"toplantı\"]\n---");
    expect(toggledFirst).toContain("- [ ] Kod örneği");

    const toggledSecond = toggleCheckboxInMarkdown(toggledFirst, 1);
    expect(toggledSecond).toContain("> - [ ] İkinci iş");

    const toggledThird = toggleCheckboxInMarkdown(toggledSecond, 2);
    expect(toggledThird).toContain("- [x] Üçüncü iş");

    // Out-of-range index returns unchanged
    expect(toggleCheckboxInMarkdown(raw, 99)).toBe(raw);
    expect(toggleCheckboxInMarkdown(raw, -1)).toBe(raw);
  });
});
