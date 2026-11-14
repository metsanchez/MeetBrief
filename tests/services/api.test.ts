import { describe, it, expect, vi, beforeEach } from "vitest";
import { MLPlatformClient } from "../../src/services/api";

const mockFetch = vi.fn();
global.fetch = mockFetch;

function sseResponse(text: string): Response {
  const payload = `data: ${JSON.stringify({
    choices: [{ delta: { content: text } }],
  })}\n\ndata: [DONE]\n\n`;
  return {
    ok: true,
    status: 200,
    body: {
      getReader() {
        let done = false;
        return {
          read: async () => {
            if (done) return { done: true, value: undefined };
            done = true;
            return {
              done: false,
              value: new TextEncoder().encode(payload),
            };
          },
          releaseLock() {},
        };
      },
    },
  } as unknown as Response;
}

describe("MLPlatformClient", () => {
  let client: MLPlatformClient;

  beforeEach(() => {
    vi.clearAllMocks();
    client = new MLPlatformClient({
      providerId: "custom-openai",
      baseUrl: "https://gateway.example.com/v1",
      apiKey: "test-api-key",
      chatModel: "test-chat-model",
      fetchImpl: mockFetch as unknown as typeof fetch,
    });
  });

  it("sends chat completion request with correct headers", async () => {
    mockFetch.mockResolvedValueOnce(sseResponse("response text"));

    const result = await client.chatCompletion("test-chat-model", [
      { role: "user", content: "hello" },
    ]);

    expect(mockFetch).toHaveBeenCalledWith(
      "https://gateway.example.com/v1/chat/completions",
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({
          Authorization: "Bearer test-api-key",
          "Content-Type": "application/json",
        }),
      })
    );
    expect(result).toBe("response text");
  });

  it(
    "retries on failure up to 3 times",
    async () => {
      vi.useFakeTimers();
      mockFetch
        .mockRejectedValueOnce(new Error("network error"))
        .mockRejectedValueOnce(new Error("network error"))
        .mockResolvedValueOnce(sseResponse("success"));

      const promise = client.chatCompletion("test-chat-model", [
        { role: "user", content: "hello" },
      ]);
      await vi.runAllTimersAsync();
      const result = await promise;

      expect(mockFetch).toHaveBeenCalledTimes(3);
      expect(result).toBe("success");
      vi.useRealTimers();
    },
    15_000
  );

  it(
    "throws after 3 failed retries",
    async () => {
      vi.useFakeTimers();
      mockFetch.mockRejectedValue(new Error("network error"));

      const promise = client.chatCompletion("test-chat-model", [
        { role: "user", content: "hello" },
      ]);
      const assertion = expect(promise).rejects.toThrow("network error");
      await vi.runAllTimersAsync();
      await assertion;

      expect(mockFetch).toHaveBeenCalledTimes(3);
      vi.useRealTimers();
    },
    15_000
  );
});
