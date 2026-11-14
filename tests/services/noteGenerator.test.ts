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
});
