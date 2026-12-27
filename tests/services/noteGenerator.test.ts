import { describe, it, expect, vi, beforeEach } from "vitest";
import { NoteGeneratorService } from "../../src/services/noteGenerator";
import { MLPlatformClient } from "../../src/services/api";
import type { MeetingNote } from "../../src/types";

vi.mock("../../src/services/api");

describe("NoteGeneratorService", () => {
  let service: NoteGeneratorService;
  let mockClient: MLPlatformClient;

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

  beforeEach(() => {
    vi.clearAllMocks();
    mockClient = new MLPlatformClient("http://test", "key");
    Object.defineProperty(mockClient, "defaultChatModel", {
      get: () => "gpt-4o",
    });
    service = new NoteGeneratorService(mockClient);
  });

  it("sends transcript with configured chat model and returns structured note", async () => {
    vi.mocked(mockClient.chatCompletion).mockResolvedValueOnce(
      JSON.stringify(sampleNote)
    );

    const result = await service.generateNotes("Transcript text here...");

    expect(vi.mocked(mockClient.chatCompletion)).toHaveBeenCalledWith(
      "gpt-4o",
      expect.arrayContaining([
        expect.objectContaining({ role: "system" }),
        expect.objectContaining({
          role: "user",
          content: expect.stringContaining("Transcript text here..."),
        }),
      ]),
      undefined
    );
    expect(result.meeting_title).toBe("Sprint Planning");
    expect(result.topics).toHaveLength(1);
  });

  it("handles JSON wrapped in markdown code blocks", async () => {
    vi.mocked(mockClient.chatCompletion).mockResolvedValueOnce(
      "```json\n" + JSON.stringify(sampleNote) + "\n```"
    );

    const result = await service.generateNotes("Transcript...");
    expect(result.meeting_title).toBe("Sprint Planning");
  });

  it("injects custom template instructions, output language and bookmarks", async () => {
    vi.mocked(mockClient.chatCompletion).mockResolvedValueOnce(
      JSON.stringify(sampleNote)
    );

    await service.generateNotes(
      "Transcript...",
      "tpl-sales",
      undefined,
      undefined,
      {
        outputLanguage: "en",
        customTemplates: [
          {
            id: "tpl-sales",
            name: "Satış Görüşmesi",
            promptInstructions: "Bütçe ve karar vericileri vurgula.",
          },
        ],
        bookmarks: [
          {
            id: "bm1",
            timestampSeconds: 125,
            formattedTime: "00:02:05",
            kind: "decision",
            text: "Yıllık plan kabul edildi",
          },
        ],
      }
    );

    const messages = vi.mocked(mockClient.chatCompletion).mock.calls[0][1];
    expect(messages[0].content).toContain("Satış Görüşmesi");
    expect(messages[0].content).toContain("Bütçe ve karar vericileri vurgula.");
    expect(messages[0].content).toContain("İngilizce yaz");
    expect(messages[1].content).toContain("00:02:05");
    expect(messages[1].content).toContain("Yıllık plan kabul edildi");
  });
});
