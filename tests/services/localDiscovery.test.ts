import { describe, it, expect, vi } from "vitest";
import {
  fetchProviderModels,
  scanLocalAiServers,
} from "../../src/services/localDiscovery";

function jsonResponse(data: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => data,
  } as unknown as Response;
}

describe("localDiscovery service", () => {
  it("discovers reachable Ollama, LM Studio, llama.cpp, Jan and Local Whisper servers and ignores unreachable ports", async () => {
    const mockFetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url === "http://localhost:11434/api/tags") {
        return jsonResponse({ models: [{ name: "qwen2.5" }, { name: "llama3.1" }, { name: "llama3.1" }] });
      }
      if (url === "http://localhost:1234/v1/models") {
        return jsonResponse({ data: [{ id: "mistral-7b" }] });
      }
      if (url === "http://localhost:8000/v1/models") {
        return jsonResponse({ data: [] }, 404);
      }
      if (url === "http://localhost:8000/health") {
        return jsonResponse({ status: "ok" }, 200);
      }
      throw new Error("ECONNREFUSED");
    }) as unknown as typeof fetch;

    const found = await scanLocalAiServers(mockFetch, 500);

    expect(found.map((s) => s.providerId)).toEqual(
      expect.arrayContaining(["ollama", "lm-studio", "local-whisper"])
    );
    expect(found.some((s) => s.providerId === "llama-cpp")).toBe(false);
    expect(found.some((s) => s.providerId === "jan")).toBe(false);

    const ollama = found.find((s) => s.id === "ollama")!;
    expect(ollama.models).toEqual(["llama3.1", "qwen2.5"]);
    expect(ollama.baseUrl).toBe("http://localhost:11434/v1");

    const whisper = found.find((s) => s.id === "local-whisper")!;
    expect(whisper.kind).toBe("transcription");
    expect(whisper.models).toEqual([]);
  });

  it("returns empty array cleanly when no local servers respond", async () => {
    const mockFetch = vi.fn().mockRejectedValue(new Error("offline")) as unknown as typeof fetch;
    const found = await scanLocalAiServers(mockFetch, 200);
    expect(found).toEqual([]);
  });

  it("fetches sorted unique models from Ollama native tags and OpenAI-compatible endpoints", async () => {
    const ollamaFetch = vi.fn(async (input: RequestInfo | URL) => {
      if (String(input).endsWith("/api/tags")) {
        return jsonResponse({ models: [{ name: "gemma3" }, { name: "deepseek-r1" }] });
      }
      return jsonResponse({}, 404);
    }) as unknown as typeof fetch;

    const ollamaModels = await fetchProviderModels(
      { providerId: "ollama", apiKey: "", apiBaseUrl: "http://localhost:11434/v1" },
      ollamaFetch
    );
    expect(ollamaModels).toEqual(["deepseek-r1", "gemma3"]);

    const openaiFetch = vi.fn(async () =>
      jsonResponse({ data: [{ id: "gpt-4o-mini" }, { id: "gpt-4o" }, { id: "gpt-4o" }] })
    ) as unknown as typeof fetch;

    const openaiModels = await fetchProviderModels(
      { providerId: "openai", apiKey: "sk-test", apiBaseUrl: "https://api.openai.com/v1" },
      openaiFetch
    );
    expect(openaiModels).toEqual(["gpt-4o", "gpt-4o-mini"]);

    const failFetch = vi.fn().mockRejectedValue(new Error("network")) as unknown as typeof fetch;
    expect(
      await fetchProviderModels({ providerId: "openai", apiKey: "sk-test" }, failFetch)
    ).toEqual([]);
  });
});
