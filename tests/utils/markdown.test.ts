import { describe, it, expect } from "vitest";
import {
  countCheckboxes,
  getCalloutDefaultTitle,
  parseFrontmatterMetadata,
  parseMarkdownBlocks,
  sanitizeUrl,
  stripFrontmatter,
  toggleCheckboxInMarkdown,
} from "../../src/utils/markdown";

describe("markdown utilities", () => {
  it("strips LF and CRLF YAML frontmatter while keeping original string", () => {
    const lf = '---\ntags: ["a"]\n---\n\n# Title';
    const crlf = '---\r\ntags: ["a"]\r\n---\r\n\r\n# Title';

    expect(stripFrontmatter(lf).body).toBe("# Title");
    expect(stripFrontmatter(crlf).body).toBe("# Title");
    expect(stripFrontmatter(lf).frontmatter).toBe('---\ntags: ["a"]\n---\n\n');
    expect(stripFrontmatter("# No FM").frontmatter).toBe("");
  });

  it("parses frontmatter metadata and body fallback duration/participants", () => {
    const raw = [
      "---",
      'title: "Weekly Sync"',
      "date: 2026-04-12",
      'duration: "35 min"',
      "type: standup",
      'tags: ["Standup", "meeting"]',
      "pinned: true",
      "---",
      "",
      "# Weekly Sync",
      "**Participants:** Maya, Noah",
    ].join("\n");

    const meta = parseFrontmatterMetadata(raw);
    expect(meta).toEqual({
      title: "Weekly Sync",
      date: "2026-04-12",
      duration: "35 min",
      type: "standup",
      tags: ["Standup", "meeting"],
      participants: ["Maya", "Noah"],
      pinned: true,
    });
  });

  it("sanitizes URLs cleanly, blocking javascript: and data: protocols", () => {
    expect(sanitizeUrl("https://example.com/path?a=1")).toBe(
      "https://example.com/path?a=1"
    );
    expect(sanitizeUrl("mailto:hi@example.com")).toBe("mailto:hi@example.com");
    expect(sanitizeUrl("#section-1")).toBe("#section-1");
    expect(sanitizeUrl("javascript:alert(1)")).toBeNull();
    expect(sanitizeUrl("  JaVaScRiPt:alert(1)")).toBeNull();
    expect(sanitizeUrl("data:text/html,<script>alert(1)</script>")).toBeNull();
    expect(sanitizeUrl("vbscript:msgbox(1)")).toBeNull();
  });

  it("parses Obsidian callouts with localized EN/TR default titles and GFM tables while protecting code blocks", () => {
    const md = [
      "# Başlık",
      "",
      "> [!todo]",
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

    const blocksTr = parseMarkdownBlocks(md, "tr");
    const calloutTr = blocksTr.find((b) => b.type === "callout")!;
    if (calloutTr.type === "callout") {
      expect(calloutTr.title).toBe("Aksiyon Maddeleri");
      expect(calloutTr.className).toBe("callout-todo");
    }

    const blocksEn = parseMarkdownBlocks(md, "en");
    const calloutEn = blocksEn.find((b) => b.type === "callout")!;
    if (calloutEn.type === "callout") {
      expect(calloutEn.title).toBe("Action Items");
    }

    expect(getCalloutDefaultTitle("abstract", "en")).toBe("Executive Summary");
    expect(getCalloutDefaultTitle("abstract", "tr")).toBe("Özet");

    const table = blocksTr.find((b) => b.type === "table")!;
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
      'tags: ["toplantı"]',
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
    expect(toggledFirst).toContain('---\ntags: ["toplantı"]\n---');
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
