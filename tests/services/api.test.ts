import { describe, it, expect, vi, beforeEach } from "vitest";
import { MLPlatformClient } from "../../src/services/api";

const mockFetch = vi.fn();
global.fetch = mockFetch;

describe("MLPlatformClient", () => {
  let client: MLPlatformClient;

  beforeEach(() => {
    vi.clearAllMocks();
    client = new MLPlatformClient(
      "https://mlplatform.gcp.trendyol.com/piper/genai/chat/completions",
      "test-api-key"
    );
  });

  it("sends chat completion request with correct headers", async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        choices: [{ message: { content: "response text" } }],
      }),
    });

    const result = await client.chatCompletion(
      "anthropic/claude-sonnet-4-6",
      [{ role: "user", content: "hello" }]
    );

    expect(mockFetch).toHaveBeenCalledWith(
      "https://mlplatform.gcp.trendyol.com/piper/genai/chat/completions",
      expect.objectContaining({
        method: "POST",
        headers: {
          Authorization: "Bearer test-api-key",
          "Content-Type": "application/json",
        },
      })
    );
    expect(result).toBe("response text");
  });

  it("retries on failure up to 3 times", async () => {
    mockFetch
      .mockRejectedValueOnce(new Error("network error"))
      .mockRejectedValueOnce(new Error("network error"))
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          choices: [{ message: { content: "success" } }],
        }),
      });

    const result = await client.chatCompletion(
      "anthropic/claude-sonnet-4-6",
      [{ role: "user", content: "hello" }]
    );

    expect(mockFetch).toHaveBeenCalledTimes(3);
    expect(result).toBe("success");
  });

  it("throws after 3 failed retries", async () => {
    mockFetch.mockRejectedValue(new Error("network error"));

    await expect(
      client.chatCompletion("anthropic/claude-sonnet-4-6", [
        { role: "user", content: "hello" },
      ])
    ).rejects.toThrow("network error");

    expect(mockFetch).toHaveBeenCalledTimes(3);
  });
});
