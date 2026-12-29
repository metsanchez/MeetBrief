import { describe, it, expect } from "vitest";
import { render } from "@testing-library/react";
import { MarkdownRenderer } from "../../src/components/MarkdownRenderer";

const NBSP = "\u00a0";
const NBHYPHEN = "\u2011";

describe("Note metadata wrapping", () => {
  it("keeps English duration units, dates, and labels together", () => {
    const { container } = render(
      <MarkdownRenderer
        markdown={
          "**Participants:** Elif, Mert, Selin  ·  **Duration:** 38 min  ·  **Date:** 2026-12-28  ·  **Type:** Planning"
        }
        uiLanguage="en"
      />
    );

    const text = container.textContent ?? "";
    expect(text).toContain(`Duration:${NBSP}38${NBSP}min`);
    expect(text).toContain(`Date:${NBSP}2026${NBHYPHEN}12${NBHYPHEN}28`);
    expect(text).toContain(`Type:${NBSP}Planning`);
    expect(text).not.toContain("Duration: 38 min");
    expect(text).not.toContain("2026-12-28");
  });

  it("keeps Turkish duration units, dates, and labels together", () => {
    const { container } = render(
      <MarkdownRenderer
        markdown={
          "**Katılımcılar:** Elif, Mert, Selin  ·  **Süre:** 38 dk  ·  **Tarih:** 2026-12-28  ·  **Tür:** Planlama"
        }
        uiLanguage="tr"
      />
    );

    const text = container.textContent ?? "";
    expect(text).toContain(`Süre:${NBSP}38${NBSP}dk`);
    expect(text).toContain(`Tarih:${NBSP}2026${NBHYPHEN}12${NBHYPHEN}28`);
    expect(text).toContain(`Tür:${NBSP}Planlama`);
    expect(text).not.toContain("Süre: 38 dk");
    expect(text).not.toContain("2026-12-28");
  });

  it("still renders an older saved note that uses the previous action heading", () => {
    const { getByText } = render(
      <MarkdownRenderer
        markdown={[
          "> [!todo] Aksiyon Maddeleri",
          "> - [ ] **API dokümanı yaz** — Ali *(Cuma)*",
        ].join("\n")}
        uiLanguage="tr"
      />
    );

    expect(getByText("Aksiyon Maddeleri")).toBeInTheDocument();
    expect(getByText(/API dokümanı yaz/)).toBeInTheDocument();
  });
});
