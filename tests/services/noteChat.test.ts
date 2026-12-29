import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  REFORMAT_OPTIONS_EN,
  REFORMAT_OPTIONS_TR,
  askNoteQuestion,
  getReformatOptions,
  reformatNoteContent,
} from "../../src/services/noteChat";
import { MLPlatformClient } from "../../src/services/api";

vi.mock("../../src/services/api");

describe("noteChat service", () => {
  let mockClient: MLPlatformClient;

  beforeEach(() => {
    vi.clearAllMocks();
    mockClient = new MLPlatformClient("http://test", "key");
    Object.defineProperty(mockClient, "defaultChatModel", {
      get: () => "gpt-4o",
    });
  });

  it("exposes localized EN and TR reformat options for all 6 presets", () => {
    expect(getReformatOptions("en")).toEqual(REFORMAT_OPTIONS_EN);
    expect(getReformatOptions("tr")).toEqual(REFORMAT_OPTIONS_TR);
    expect(REFORMAT_OPTIONS_EN).toHaveLength(6);
    expect(REFORMAT_OPTIONS_TR).toHaveLength(6);

    const enCombined = REFORMAT_OPTIONS_EN.map(
      (o) => `${o.label} ${o.description}`
    ).join(" ");
    expect(enCombined).toContain("Executive Brief");
    expect(enCombined).toContain("Jira / Linear Tickets");
    expect(enCombined).not.toMatch(/[ğüşıöçĞÜŞİÖÇ]/);
  });

  it("sends note, transcript, history and question in askNoteQuestion (TR and EN)", async () => {
    vi.mocked(mockClient.chatCompletion).mockResolvedValueOnce(
      "Bütçe 50k olarak onaylandı."
    );

    const result = await askNoteQuestion(
      mockClient,
      {
        title: "Q2 Planlama",
        noteMarkdown: "# Q2\nBütçe konuşuldu.",
        transcript: "[Karşı taraf] Bütçe 50k olacak.",
      },
      [{ id: "1", role: "user", content: "Önceki soru" }],
      "Bütçe ne kadar?"
    );

    expect(result).toBe("Bütçe 50k olarak onaylandı.");
    const call = vi.mocked(mockClient.chatCompletion).mock.calls[0];
    expect(call[0]).toBe("gpt-4o");
    const messages = call[1];
    expect(messages[0].role).toBe("system");
    expect(messages[0].content).toContain("Q2 Planlama");
    expect(messages[0].content).toContain("Bütçe 50k olacak.");
    expect(messages[1]).toEqual({ role: "user", content: "Önceki soru" });
    expect(messages[2]).toEqual({ role: "user", content: "Bütçe ne kadar?" });

    vi.mocked(mockClient.chatCompletion).mockResolvedValueOnce(
      "Budget was approved at $50k."
    );
    const enResult = await askNoteQuestion(
      mockClient,
      {
        title: "Q2 Planning",
        noteMarkdown: "# Q2\nBudget approved at $50k.",
      },
      [],
      "What was the approved budget?",
      { outputLanguage: "en" }
    );
    expect(enResult).toBe("Budget was approved at $50k.");
    const enSystem = vi.mocked(mockClient.chatCompletion).mock.calls[1][1][0]
      .content;
    expect(enSystem).toContain("Never fabricate facts");
    expect(enSystem).toContain("Meeting Title: Q2 Planning");
  });

  it.each([
    ["executive-summary", "Top 5 Takeaways", "Öne Çıkan 5 Madde"],
    ["follow-up-email", "Subject:", "Konu:"],
    ["slack-update", "Slack mrkdwn", "Slack mrkdwn"],
    ["jira-tasks", "Acceptance Criteria", "Kabul Kriterleri"],
    ["translate-en", "professional English", "professional English"],
    ["translate-tr", "profesyonel Türkçeye", "profesyonel Türkçeye"],
  ] as const)(
    "supports reformat kind %s with crisp EN & TR prompts",
    async (kind, enMarker, trMarker) => {
      vi.mocked(mockClient.chatCompletion).mockResolvedValueOnce(
        `en-${kind}`
      );
      const enOut = await reformatNoteContent(
        mockClient,
        { title: "Demo", noteMarkdown: "# Demo\nSummary" },
        kind,
        { outputLanguage: "en" }
      );
      expect(enOut).toBe(`en-${kind}`);
      const enUserPrompt =
        vi.mocked(mockClient.chatCompletion).mock.calls.at(-1)![1][1].content;
      expect(enUserPrompt).toContain(enMarker);

      vi.mocked(mockClient.chatCompletion).mockResolvedValueOnce(
        `tr-${kind}`
      );
      const trOut = await reformatNoteContent(
        mockClient,
        { title: "Demo", noteMarkdown: "# Demo\nÖzet" },
        kind,
        { outputLanguage: "tr" }
      );
      expect(trOut).toBe(`tr-${kind}`);
      const trUserPrompt =
        vi.mocked(mockClient.chatCompletion).mock.calls.at(-1)![1][1].content;
      expect(trUserPrompt).toContain(trMarker);
    }
  );
});
