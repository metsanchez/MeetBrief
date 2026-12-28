import { describe, it, expect, vi, beforeEach } from "vitest";
import { TranscriptionService } from "../../src/services/transcription";
import { MLPlatformClient } from "../../src/services/api";

vi.mock("../../src/services/api");

describe("TranscriptionService", () => {
  let service: TranscriptionService;
  let mockClient: MLPlatformClient;

  beforeEach(() => {
    vi.clearAllMocks();
    mockClient = new MLPlatformClient("http://test", "key");
    service = new TranscriptionService(mockClient);
  });

  it("transcribes a single audio chunk and returns text", async () => {
    vi.mocked(mockClient.transcribeAudio).mockResolvedValueOnce(
      "Merhaba, bugünkü toplantıya hoş geldiniz."
    );

    const result = await service.transcribeChunks(["/path/chunk-000.wav"]);

    expect(result).toBe("Merhaba, bugünkü toplantıya hoş geldiniz.");
  });

  it("concatenates multiple chunks with separators", async () => {
    vi.mocked(mockClient.transcribeAudio)
      .mockResolvedValueOnce("Birinci bölüm.")
      .mockResolvedValueOnce("İkinci bölüm.");

    const result = await service.transcribeChunks([
      "/path/chunk-000.wav",
      "/path/chunk-001.wav",
    ]);

    expect(result).toBe("Birinci bölüm.\n\nİkinci bölüm.");
  });

  it("reports progress via callback", async () => {
    vi.mocked(mockClient.transcribeAudio)
      .mockResolvedValueOnce("A")
      .mockResolvedValueOnce("B");

    const progress = vi.fn();
    await service.transcribeChunks(
      ["/path/chunk-000.wav", "/path/chunk-001.wav"],
      progress
    );

    expect(progress).toHaveBeenCalledWith(1, 2);
    expect(progress).toHaveBeenCalledWith(2, 2);
  });

  it("parses Windows backslash paths and assembles dual-stream transcript", async () => {
    vi.mocked(mockClient.transcribeAudio)
      .mockResolvedValueOnce("Benim konuşmam.")
      .mockResolvedValueOnce("Karşı tarafın konuşması.");

    const result = await service.transcribeChunks([
      "C:\\Users\\user\\.meetbrief\\recordings\\test\\sys-000.wav",
      "C:\\Users\\user\\.meetbrief\\recordings\\test\\mic-000.wav",
    ]);

    expect(result).toContain("--- Bölüm 1 ---");
    expect(result).toContain("[Karşı taraf]\nKarşı tarafın konuşması.");
    expect(result).toContain("[Ben]\nBenim konuşmam.");
  });

  it("returns empty string for empty chunk list", async () => {
    const result = await service.transcribeChunks([]);
    expect(result).toBe("");
    expect(mockClient.transcribeAudio).not.toHaveBeenCalled();
  });

  it("stops before remaining batches when AbortSignal is aborted", async () => {
    const controller = new AbortController();
    let calls = 0;
    vi.mocked(mockClient.transcribeAudio).mockImplementation(async () => {
      calls++;
      if (calls === 5) {
        controller.abort();
      }
      return `chunk-${calls}`;
    });

    const paths = Array.from({ length: 7 }, (_, i) => `/path/chunk-00${i}.wav`);

    await expect(
      service.transcribeChunks(paths, undefined, undefined, controller.signal)
    ).rejects.toMatchObject({ name: "AbortError" });

    expect(calls).toBe(5);
  });

  it("transcribes imported standalone mp3 and m4a files forwarding filename", async () => {
    vi.mocked(mockClient.transcribeAudio)
      .mockResolvedValueOnce("MP3 içerik")
      .mockResolvedValueOnce("M4A içerik");

    const result = await service.transcribeChunks([
      "/imports/toplanti.mp3",
      "C:\\Users\\user\\Music\\gorusme.m4a",
    ]);

    expect(result).toContain("MP3 içerik");
    expect(result).toContain("M4A içerik");
    expect(mockClient.transcribeAudio).toHaveBeenNthCalledWith(
      1,
      expect.any(Uint8Array),
      undefined,
      undefined,
      undefined,
      "toplanti.mp3"
    );
    expect(mockClient.transcribeAudio).toHaveBeenNthCalledWith(
      2,
      expect.any(Uint8Array),
      undefined,
      undefined,
      undefined,
      "gorusme.m4a"
    );
  });
});
