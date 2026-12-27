import { describe, it, expect, vi, beforeEach } from "vitest";
import { askNoteQuestion, reformatNoteContent } from "../../src/services/noteChat";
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

  it("sends note, transcript, history and question in askNoteQuestion", async () => {
    vi.mocked(mockClient.chatCompletion).mockResolvedValueOnce("Bütçe 50k olarak onaylandı.");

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
  });

  it.each([
    "executive-summary",
    "follow-up-email",
    "slack-update",
    "jira-tasks",
    "translate-en",
    "translate-tr",
  ] as const)("supports reformat kind %s", async (kind) => {
    vi.mocked(mockClient.chatCompletion).mockResolvedValueOnce(`output-${kind}`);

    const out = await reformatNoteContent(
      mockClient,
      { title: "Demo", noteMarkdown: "# Demo\nÖzet" },
      kind,
      { outputLanguage: "tr" }
    );

    expect(out).toBe(`output-${kind}`);
    expect(mockClient.chatCompletion).toHaveBeenCalledTimes(1);
  });
});
