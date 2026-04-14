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
});
