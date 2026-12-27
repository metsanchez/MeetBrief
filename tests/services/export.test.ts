import { describe, it, expect } from "vitest";
import {
  exportAsHtml,
  exportAsPlainText,
  exportAsSlackText,
  exportTranscriptAsSrt,
} from "../../src/services/export";

const sampleMd = `---
tags: ["Standup", "toplantı"]
type: standup
---

# Haftalık Sync

> [!abstract] Özet
> Lansman takvimi onaylandı.

- [ ] **Sunum** hazırla
- [x] Bütçe onayı

| Konu | Sahip |
| --- | --- |
| UI | Ali |
`;

describe("export service", () => {
  it("converts markdown to clean plain text without frontmatter", () => {
    const txt = exportAsPlainText(sampleMd);
    expect(txt).not.toContain("tags:");
    expect(txt).toContain("Haftalık Sync");
    expect(txt).toContain("Lansman takvimi onaylandı.");
    expect(txt).toContain("UI | Ali");
  });

  it("converts markdown to Slack mrkdwn format", () => {
    const slack = exportAsSlackText(sampleMd);
    expect(slack).toContain("*Haftalık Sync*");
    expect(slack).toContain("☐ *Sunum* hazırla");
    expect(slack).toContain("☑ Bütçe onayı");
  });

  it("generates escaped self-contained HTML with table and callout", () => {
    const html = exportAsHtml(
      sampleMd + "\n<script>alert(1)</script>",
      "Haftalık <Sync>"
    );
    expect(html).toContain("<!doctype html>");
    expect(html).toContain("<title>Haftalık &lt;Sync&gt;</title>");
    expect(html).toContain("<table>");
    expect(html).toContain("callout-abstract");
    expect(html).not.toContain("<script>alert(1)</script>");
    expect(html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
  });

  it("exports dual-stream and plain transcripts as valid SRT cues", () => {
    const dual = "--- Bölüm 1 ---\n\n[Karşı taraf]\nMerhaba\n\n[Ben]\nSelam\n\n--- Bölüm 2 ---\n\n[Karşı taraf]\nTeşekkürler";
    const srt = exportTranscriptAsSrt(dual, 5);
    expect(srt).toContain("1\n00:00:00,000 --> 00:02:30,000");
    expect(srt).toContain("[Karşı taraf]\nMerhaba");
    expect(srt).toContain("00:05:00,000 --> 00:10:00,000");

    const plainSrt = exportTranscriptAsSrt("Paragraf bir.\n\nParagraf iki.");
    expect(plainSrt).toContain("1\n00:00:00,000 --> 00:00:15,000\nParagraf bir.");
    expect(plainSrt).toContain("2\n00:00:15,000 --> 00:00:30,000\nParagraf iki.");
    expect(exportTranscriptAsSrt("   ")).toBe("");
  });
});
