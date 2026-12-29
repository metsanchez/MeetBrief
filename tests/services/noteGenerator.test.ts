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

  it("handles JSON wrapped in markdown code blocks and strips <think> tags", async () => {
    vi.mocked(mockClient.chatCompletion).mockResolvedValueOnce(
      "<think>Let me analyze the transcript carefully.</think>\n```json\n" +
        JSON.stringify(sampleNote) +
        "\n```"
    );

    const result = await service.generateNotes("Transcript...");
    expect(result.meeting_title).toBe("Sprint Planning");
    expect(result.key_decisions).toEqual(["GraphQL kullanılacak"]);
  });

  it("builds native English prompt with custom template, anti-hallucination rules and localized bookmarks", async () => {
    vi.mocked(mockClient.chatCompletion).mockResolvedValueOnce(
      JSON.stringify(sampleNote)
    );

    await service.generateNotes(
      "[Self] We should launch Friday.\n[Other] Agreed.",
      "tpl-sales",
      undefined,
      undefined,
      {
        outputLanguage: "en",
        customTemplates: [
          {
            id: "tpl-sales",
            name: "Sales Discovery",
            promptInstructions: "Highlight budget and decision makers.",
          },
        ],
        bookmarks: [
          {
            id: "bm1",
            timestampSeconds: 125,
            formattedTime: "00:02:05",
            kind: "decision",
            text: "Annual plan approved",
          },
        ],
      }
    );

    const messages = vi.mocked(mockClient.chatCompletion).mock.calls[0][1];
    expect(messages[0].content).toContain("ZERO HALLUCINATIONS");
    expect(messages[0].content).toContain("[Self]");
    expect(messages[0].content).toContain("[Other]");
    expect(messages[0].content).toContain("Sales Discovery");
    expect(messages[0].content).toContain("Highlight budget and decision makers.");
    expect(messages[0].content).toContain("natural English");
    expect(messages[1].content).toContain("00:02:05");
    expect(messages[1].content).toContain("(Decision)");
    expect(messages[1].content).toContain("Annual plan approved");
  });

  it("builds Turkish and Auto prompts with speaker attribution and template additions", async () => {
    vi.mocked(mockClient.chatCompletion).mockResolvedValue(
      JSON.stringify(sampleNote)
    );

    await service.generateNotes("[Ben] Merhaba\n[Karşı taraf] Selam", "standup", undefined, undefined, {
      outputLanguage: "tr",
      bookmarks: [
        {
          id: "bm2",
          timestampSeconds: 60,
          formattedTime: "00:01:00",
          kind: "action",
          text: "Testleri çalıştır",
        },
      ],
    });

    const trMessages = vi.mocked(mockClient.chatCompletion).mock.calls[0][1];
    expect(trMessages[0].content).toContain("HALÜSİNASYON YASAK");
    expect(trMessages[0].content).toContain("[Ben]");
    expect(trMessages[0].content).toContain("[Karşı taraf]");
    expect(trMessages[0].content).toContain("Standup");
    expect(trMessages[1].content).toContain("(Aksiyon)");

    await service.generateNotes("Mixed transcript", "planning", undefined, undefined, {
      outputLanguage: "auto",
    });

    const autoMessages = vi.mocked(mockClient.chatCompletion).mock.calls[1][1];
    expect(autoMessages[0].content).toContain("dominant language");
  });

  it("repairs malformed JSON with smart quotes, trailing commas, unescaped newlines and truncated nested brackets", async () => {
    const brokenJson = `{\n  “meeting_title”: “Q3 Roadmap”,\n  "duration": "45 min",\n  "participants": ["Ada", "Linus",],\n  "summary": "Line one\nLine two",\n  "topics": [\n    {\n      "title": "Launch",\n      "timestamp": "05:00",\n      "discussion": "Discussed rollout",\n      "decisions": ["Ship beta"],\n      "action_items": [\n        { "task": "Publish docs", "assignee": "Ada", "deadline": "Friday"`;

    vi.mocked(mockClient.chatCompletion).mockResolvedValueOnce(brokenJson);

    const result = await service.generateNotes("Transcript...", "general", undefined, undefined, {
      outputLanguage: "en",
    });

    expect(result.meeting_title).toBe("Q3 Roadmap");
    expect(result.participants).toEqual(["Ada", "Linus"]);
    expect(result.summary).toBe("Line one\nLine two");
    expect(result.topics).toHaveLength(1);
    expect(result.topics[0].action_items[0]).toEqual({
      task: "Publish docs",
      assignee: "Ada",
      deadline: "Friday",
    });
  });

  it("falls back to structured Markdown parser when a small local model returns Markdown instead of JSON", async () => {
    const mdResponse = [
      "# Q2 Launch Review",
      "",
      "**Participants:** Maya, Noah",
      "**Duration:** 25 min",
      "",
      "## Executive Summary",
      "The team aligned on shipping v0.2.1 next Tuesday after QA signoff.",
      "",
      "## Key Decisions",
      "- Freeze new features on Monday",
      "- Publish both EN and TR release notes",
      "",
      "## Topics",
      "### 1. Release Checklist",
      "*03:15*",
      "Verified installers for macOS and Windows.",
      "- [ ] **Upload notarized DMG** — @Maya *(Due: Tuesday)*",
      "",
      "## Open Questions",
      "- Do we need a blog post for v0.2.1?",
      "",
      "## Next Steps",
      "- [ ] Run final smoke tests on Apple Silicon",
    ].join("\n");

    vi.mocked(mockClient.chatCompletion).mockResolvedValueOnce(mdResponse);

    const result = await service.generateNotes("Transcript...", "general", undefined, undefined, {
      outputLanguage: "en",
    });

    expect(result.meeting_title).toBe("Q2 Launch Review");
    expect(result.participants).toEqual(["Maya", "Noah"]);
    expect(result.duration).toBe("25 min");
    expect(result.summary).toContain("v0.2.1");
    expect(result.key_decisions).toEqual([
      "Freeze new features on Monday",
      "Publish both EN and TR release notes",
    ]);
    expect(result.topics).toHaveLength(1);
    expect(result.topics[0].title).toBe("Release Checklist");
    expect(result.topics[0].timestamp).toBe("03:15");
    expect(result.topics[0].action_items[0]).toEqual({
      task: "Upload notarized DMG",
      assignee: "Maya",
      deadline: "Tuesday",
    });
    expect(result.open_questions).toEqual(["Do we need a blog post for v0.2.1?"]);
    expect(result.next_steps).toEqual(["Run final smoke tests on Apple Silicon"]);
  });

  it("normalizes string-based action items and comma-separated participants", async () => {
    vi.mocked(mockClient.chatCompletion).mockResolvedValueOnce(
      JSON.stringify({
        meeting_title: "Quick Sync",
        participants: "Elif, Can",
        summary: "Kısa değerlendirme yapıldı.",
        topics: [
          {
            title: "Tasarım",
            discussion: "Kartlar gözden geçirildi.",
            action_items: ["Figma linkini paylaş"],
          },
        ],
      })
    );

    const result = await service.generateNotes("Transcript...");
    expect(result.participants).toEqual(["Elif", "Can"]);
    expect(result.topics[0].action_items).toEqual([
      {
        task: "Figma linkini paylaş",
        assignee: "Belirtilmedi",
        deadline: "Belirtilmedi",
      },
    ]);
  });

  it("throws a clear localized error on unparseable non-markdown garbage", async () => {
    vi.mocked(mockClient.chatCompletion).mockResolvedValueOnce("??? not valid output");

    await expect(
      service.generateNotes("Transcript...", "general", undefined, undefined, {
        outputLanguage: "en",
      })
    ).rejects.toThrow(/Could not parse valid JSON/);
  });
});
