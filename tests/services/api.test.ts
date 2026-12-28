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

  it.each([400, 401, 403, 404, 422])(
    "fails fast without retrying on HTTP %i for chat",
    async (status) => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status,
        text: async () => "client error",
      });

      await expect(
        client.chatCompletion("test-chat-model", [{ role: "user", content: "hello" }])
      ).rejects.toThrow(String(status));

      expect(mockFetch).toHaveBeenCalledTimes(1);
    }
  );

  it.each([429, 500, 502, 503])(
    "retries transient HTTP %i errors for chat completion",
    async (status) => {
      vi.useFakeTimers();
      mockFetch
        .mockResolvedValueOnce({
          ok: false,
          status,
          text: async () => "temporary error",
        })
        .mockResolvedValueOnce(sseResponse(`recovered-${status}`));

      const promise = client.chatCompletion("test-chat-model", [
        { role: "user", content: "hello" },
      ]);
      await vi.runAllTimersAsync();
      const result = await promise;

      expect(mockFetch).toHaveBeenCalledTimes(2);
      expect(result).toBe(`recovered-${status}`);
      vi.useRealTimers();
    },
    15_000
  );

  it(
    "retries transient 503 on transcription and fails fast on 401",
    async () => {
      vi.useFakeTimers();
      mockFetch
        .mockResolvedValueOnce({
          ok: false,
          status: 503,
          text: async () => "service unavailable",
        })
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          text: async () => "transkript ok",
        });

      const txPromise = client.transcribeAudio(new Uint8Array([1, 2, 3]));
      await vi.runAllTimersAsync();
      expect(await txPromise).toBe("transkript ok");
      expect(mockFetch).toHaveBeenCalledTimes(2);
      vi.useRealTimers();

      mockFetch.mockClear();
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 401,
        text: async () => "bad key",
      });
      await expect(
        client.transcribeAudio(new Uint8Array([1, 2, 3]))
      ).rejects.toThrow("401");
      expect(mockFetch).toHaveBeenCalledTimes(1);
    },
    15_000
  );

  it("aborts immediately without retrying when external AbortSignal is aborted", async () => {
    const controller = new AbortController();
    controller.abort();

    await expect(
      client.chatCompletion(
        "test-chat-model",
        [{ role: "user", content: "hello" }],
        undefined,
        30_000,
        controller.signal
      )
    ).rejects.toMatchObject({ name: "AbortError" });

    expect(mockFetch).not.toHaveBeenCalled();
  });

  it("parses SSE data lines without space and flushes trailing buffer without newline", async () => {
    const payload = `data:${JSON.stringify({
      choices: [{ delta: { content: "ilk " } }],
    })}\ndata:${JSON.stringify({
      choices: [{ delta: { content: "son" } }],
    })}`;
    mockFetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      body: {
        getReader() {
          let done = false;
          return {
            read: async () => {
              if (done) return { done: true, value: undefined };
              done = true;
              return { done: false, value: new TextEncoder().encode(payload) };
            },
            releaseLock() {},
          };
        },
      },
    } as unknown as Response);

    const result = await client.chatCompletion("test-chat-model", [
      { role: "user", content: "hello" },
    ]);

    expect(result).toBe("ilk son");
  });
});
