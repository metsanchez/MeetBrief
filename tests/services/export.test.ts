import { describe, it, expect, vi } from "vitest";
import {
  exportAsHtml,
  exportAsJiraText,
  exportAsPlainText,
  exportAsSlackText,
  exportTranscriptAsSrt,
  printNoteAsPdf,
} from "../../src/services/export";

const sampleMd = `---
tags: ["Standup", "toplantı"]
type: standup
---

# Haftalık Sync

> [!abstract] Özet
> Lansman takvimi onaylandı. [Doküman](https://example.com/spec) ve [Kötü](javascript:alert(1)).

1. Birinci adım
2. İkinci adım

- [ ] **Sunum** hazırla — @Ali *(Vade: Cuma)*
- [x] Bütçe onayı

\`\`\`ts
const x = 1 < 2 && 3 > 0;
\`\`\`

| Konu | Sahip |
| :--- | ---: |
| UI | Ali |
`;

describe("export service", () => {
  it("converts markdown to clean plain text without frontmatter or raw markdown tokens", () => {
    const txt = exportAsPlainText(sampleMd);
    expect(txt).not.toContain("tags:");
    expect(txt).not.toContain("```");
    expect(txt).not.toContain("**Sunum**");
    expect(txt).toContain("Haftalık Sync");
    expect(txt).toContain("Lansman takvimi onaylandı.");
    expect(txt).toContain("Doküman (https://example.com/spec)");
    expect(txt).not.toContain("javascript:alert");
    expect(txt).toContain("[ ] Sunum hazırla");
    expect(txt).toContain("[x] Bütçe onayı");
    expect(txt).toContain("const x = 1 < 2 && 3 > 0;");
    expect(txt).toContain("UI | Ali");
  });

  it("converts markdown to Slack mrkdwn with safe links, checkboxes and preserved code blocks", () => {
    const slack = exportAsSlackText(sampleMd);
    expect(slack).toContain("*Haftalık Sync*");
    expect(slack).toContain("☐ *Sunum* hazırla");
    expect(slack).toContain("☑ Bütçe onayı");
    expect(slack).toContain("<https://example.com/spec|Doküman>");
    expect(slack).not.toContain("javascript:alert");
    expect(slack).toContain("```\nconst x = 1 < 2 && 3 > 0;\n```");
  });

  it("exports Jira / Linear tickets cleanly in EN and TR", () => {
    const jiraTr = exportAsJiraText(sampleMd, "Haftalık Sync", {
      language: "tr",
    });
    expect(jiraTr).toContain("### [1] Sunum");
    expect(jiraTr).toContain("**Sorumlu:** @Ali");
    expect(jiraTr).toContain("**Vade:** Cuma");
    expect(jiraTr).toContain("**Kabul Kriterleri:**");

    const jiraEn = exportAsJiraText(
      "# Launch\n\n> [!todo] Action Items\n> - [ ] **Ship DMG** — @Maya *(Due: Tuesday)*",
      "Launch",
      { language: "en" }
    );
    expect(jiraEn).toContain("### [1] Ship DMG");
    expect(jiraEn).toContain("**Owner:** @Maya");
    expect(jiraEn).toContain("**Due Date:** Tuesday");
    expect(jiraEn).toContain("**Acceptance Criteria:**");

    const noTaskJira = exportAsJiraText("# Notes\nJust discussion.", "Notes", {
      language: "en",
    });
    expect(noTaskJira).toContain("**Description:**");
    expect(noTaskJira).toContain("Just discussion.");
  });

  it("generates escaped self-contained HTML with lang, code blocks, lists, safe links, tables, callouts and print styles", () => {
    const html = exportAsHtml(
      sampleMd + "\n<script>alert(1)</script>",
      "Haftalık <Sync>",
      { language: "tr" }
    );
    expect(html).toContain("<!doctype html>");
    expect(html).toContain('<html lang="tr">');
    expect(html).toContain("<title>Haftalık &lt;Sync&gt;</title>");
    expect(html).toContain("<table>");
    expect(html).toContain("callout-abstract");
    expect(html).toContain("<ol>");
    expect(html).toContain('class="language-ts"');
    expect(html).toContain("const x = 1 &lt; 2 &amp;&amp; 3 &gt; 0;");
    expect(html).toContain('href="https://example.com/spec"');
    expect(html).not.toContain("javascript:alert");
    expect(html).not.toContain("<script>alert(1)</script>");
    expect(html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
    expect(html).toContain("print-color-adjust: exact");
    expect(html).toContain("MeetBrief ile oluşturuldu");

    const enHtml = exportAsHtml("# Weekly Sync\n\n> [!abstract]\n> All good.", "Weekly Sync", {
      language: "en",
    });
    expect(enHtml).toContain('<html lang="en">');
    expect(enHtml).toContain("Executive Summary");
    expect(enHtml).toContain("Generated with MeetBrief");
  });

  it("prints note as PDF via iframe and cleans up on afterprint", () => {
    vi.useFakeTimers();
    const printSpy = vi.fn();
    const focusSpy = vi.fn();
    const origCreate = document.createElement.bind(document);
    vi.spyOn(document, "createElement").mockImplementation((tag: string) => {
      const el = origCreate(tag);
      if (tag === "iframe") {
        Object.defineProperty(el, "contentWindow", {
          configurable: true,
          value: {
            document: {
              open: vi.fn(),
              write: vi.fn(),
              close: vi.fn(),
            },
            focus: focusSpy,
            print: printSpy,
            addEventListener: vi.fn((evt: string, cb: () => void) => {
              if (evt === "afterprint") {
                setTimeout(cb, 200);
              }
            }),
            removeEventListener: vi.fn(),
          },
        });
      }
      return el;
    });

    try {
      const ok = printNoteAsPdf("# Report\nDone", "Report", { language: "en" });
      expect(ok).toBe(true);
      expect(document.querySelectorAll("iframe").length).toBe(1);

      vi.advanceTimersByTime(150);
      expect(focusSpy).toHaveBeenCalledTimes(1);
      expect(printSpy).toHaveBeenCalledTimes(1);

      vi.advanceTimersByTime(250);
      expect(document.querySelectorAll("iframe").length).toBe(0);
    } finally {
      vi.restoreAllMocks();
      vi.useRealTimers();
    }
  });

  it("exports Turkish sections, English sections, and plain transcripts as valid monotonic SRT cues", () => {
    const dualTr =
      "--- Bölüm 1 ---\n\n[Karşı taraf]\nMerhaba\n\n[Ben]\nSelam\n\n--- Bölüm 2 ---\n\n[Karşı taraf]\nTeşekkürler";
    const srtTr = exportTranscriptAsSrt(dualTr, 5);
    expect(srtTr).toContain("1\n00:00:00,000 --> 00:02:30,000");
    expect(srtTr).toContain("[Karşı taraf]\nMerhaba");
    expect(srtTr).toContain("00:05:00,000 --> 00:10:00,000");

    const dualEn =
      "--- Section 1 ---\n\n[Other]\nWelcome everyone.\n\n[Self]\nThanks for joining.\n\n--- Section 2 ---\n\n[Other]\nLet's review the roadmap.";
    const srtEn = exportTranscriptAsSrt(dualEn, 5);
    expect(srtEn).toContain("1\n00:00:00,000 --> 00:02:30,000\n[Other]\nWelcome everyone.");
    expect(srtEn).toContain("2\n00:02:30,000 --> 00:05:00,000\n[Self]\nThanks for joining.");
    expect(srtEn).toContain("3\n00:05:00,000 --> 00:10:00,000\n[Other]\nLet's review the roadmap.");

    const plainSrt = exportTranscriptAsSrt("Paragraf bir.\n\nParagraf iki.");
    expect(plainSrt).toContain("1\n00:00:00,000 --> 00:00:15,000\nParagraf bir.");
    expect(plainSrt).toContain("2\n00:00:15,000 --> 00:00:30,000\nParagraf iki.");
    expect(exportTranscriptAsSrt("   ")).toBe("");
  });
});
