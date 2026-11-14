import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  listProviderPresets,
  getProviderPreset,
  resolveProviderEndpoints,
  testProviderConnection,
  DEFAULT_PROVIDER_ID,
} from "../../src/services/providers";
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
    text: async () => text,
  } as unknown as Response;
}

describe("Provider Registry", () => {
  it("lists featured cloud presets before legacy", () => {
    const presets = listProviderPresets();
    expect(presets.length).toBeGreaterThanOrEqual(6);
    expect(presets[0].featured).toBe(true);
    expect(presets.some((p) => p.id === "legacy-openai")).toBe(true);
    expect(presets.find((p) => p.id === "legacy-openai")?.featured).toBe(
      false
    );
  });

  it("GEL-14 tip sözleşmesi: zorunlu preset’ler ve alanlar", () => {
    const requiredIds = [
      "openai",
      "anthropic",
      "gemini",
      "azure-openai",
      "openrouter",
      "custom-openai",
    ] as const;

    for (const id of requiredIds) {
      const preset = getProviderPreset(id);
      expect(preset, `preset eksik: ${id}`).toBeDefined();
      expect(preset!.id).toBe(id);
      expect(preset!.displayName.trim().length).toBeGreaterThan(0);
      expect(typeof preset!.capabilities.chat).toBe("boolean");
      expect(typeof preset!.capabilities.transcription).toBe("boolean");
      expect(preset!.auth.style).toMatch(/^(bearer|api-key|azure-api-key)$/);
      expect(typeof preset!.baseUrl).toBe("string");
      expect(preset!.defaultModels.chat.trim().length).toBeGreaterThan(0);
    }

    expect(getProviderPreset("openai")!.baseUrl).toContain("api.openai.com");
    expect(getProviderPreset("anthropic")!.auth.style).toBe("api-key");
    expect(getProviderPreset("gemini")!.baseUrl).toContain(
      "generativelanguage.googleapis.com"
    );
    expect(getProviderPreset("azure-openai")!.requiresApiVersion).toBe(true);
    expect(getProviderPreset("azure-openai")!.baseUrl).toBe("");
    expect(getProviderPreset("openrouter")!.baseUrl).toContain("openrouter.ai");
    expect(getProviderPreset("custom-openai")!.baseUrl).toBe("");
  });

  it("default provider is openai (not trendyol/legacy)", () => {
    expect(DEFAULT_PROVIDER_ID).toBe("openai");
    const preset = getProviderPreset(DEFAULT_PROVIDER_ID)!;
    expect(preset.baseUrl).toContain("api.openai.com");
    expect(preset.baseUrl.toLowerCase()).not.toContain("trendyol");
  });

  it("resolves OpenAI chat + transcription endpoints", () => {
    const resolved = resolveProviderEndpoints({
      providerId: "openai",
      apiKey: "sk-test",
    });
    expect(resolved.chatUrl).toBe(
      "https://api.openai.com/v1/chat/completions"
    );
    expect(resolved.transcriptionUrl).toBe(
      "https://api.openai.com/v1/audio/transcriptions"
    );
    expect(resolved.headers.Authorization).toBe("Bearer sk-test");
    expect(resolved.chatModel).toBe("gpt-4o");
  });

  it("resolves Anthropic messages endpoint with x-api-key", () => {
    const resolved = resolveProviderEndpoints({
      providerId: "anthropic",
      apiKey: "ant-key",
    });
    expect(resolved.adapter).toBe("anthropic-messages");
    expect(resolved.chatUrl).toBe("https://api.anthropic.com/v1/messages");
    expect(resolved.transcriptionUrl).toBeNull();
    expect(resolved.headers["x-api-key"]).toBe("ant-key");
    expect(resolved.headers["anthropic-version"]).toBe("2023-06-01");
  });

  it("resolves Gemini, OpenRouter, Azure and Custom presets", () => {
    const gemini = resolveProviderEndpoints({
      providerId: "gemini",
      apiKey: "gem-key",
    });
    expect(gemini.chatUrl).toContain(
      "generativelanguage.googleapis.com/v1beta/openai/chat/completions"
    );
    expect(gemini.headers.Authorization).toBe("Bearer gem-key");

    const openrouter = resolveProviderEndpoints({
      providerId: "openrouter",
      apiKey: "or-key",
    });
    expect(openrouter.chatUrl).toBe(
      "https://openrouter.ai/api/v1/chat/completions"
    );

    const azure = resolveProviderEndpoints({
      providerId: "azure-openai",
      apiKey: "az-key",
      apiBaseUrl:
        "https://example.openai.azure.com/openai/deployments/gpt-4o",
      azureApiVersion: "2024-06-01",
    });
    expect(azure.chatUrl).toContain("api-version=2024-06-01");
    expect(azure.headers["api-key"]).toBe("az-key");

    const custom = resolveProviderEndpoints({
      providerId: "custom-openai",
      apiKey: "custom-key",
      apiBaseUrl: "https://gateway.example.com/v1",
    });
    expect(custom.chatUrl).toBe(
      "https://gateway.example.com/v1/chat/completions"
    );
  });
});

describe("Adapter smoke — OpenAI cloud", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("sends OpenAI-compatible chat with bearer auth", async () => {
    mockFetch.mockResolvedValueOnce(sseResponse("hello openai"));

    const client = new MLPlatformClient({
      providerId: "openai",
      baseUrl: "https://api.openai.com/v1",
      apiKey: "sk-test",
      fetchImpl: mockFetch as unknown as typeof fetch,
    });

    const result = await client.chatCompletion("gpt-4o", [
      { role: "user", content: "hi" },
    ]);

    expect(result).toBe("hello openai");
    expect(mockFetch).toHaveBeenCalledWith(
      "https://api.openai.com/v1/chat/completions",
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({
          Authorization: "Bearer sk-test",
        }),
      })
    );
  });
});

describe("Adapter smoke — Anthropic cloud", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("sends Anthropic Messages API chat", async () => {
    const payload = `data: ${JSON.stringify({
      type: "content_block_delta",
      delta: { type: "text_delta", text: "merhaba" },
    })}\n\ndata: ${JSON.stringify({ type: "message_stop" })}\n\n`;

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
              return {
                done: false,
                value: new TextEncoder().encode(payload),
              };
            },
            releaseLock() {},
          };
        },
      },
    });

    const client = new MLPlatformClient({
      providerId: "anthropic",
      baseUrl: "https://api.anthropic.com",
      apiKey: "ant-key",
      fetchImpl: mockFetch as unknown as typeof fetch,
    });

    const result = await client.chatCompletion(undefined, [
      { role: "system", content: "sys" },
      { role: "user", content: "hi" },
    ]);

    expect(result).toBe("merhaba");
    const [, init] = mockFetch.mock.calls[0];
    expect(mockFetch.mock.calls[0][0]).toBe(
      "https://api.anthropic.com/v1/messages"
    );
    expect(init.headers["x-api-key"]).toBe("ant-key");
    const body = JSON.parse(init.body);
    expect(body.system).toBe("sys");
    expect(body.messages).toEqual([{ role: "user", content: "hi" }]);
  });
});

describe("Adapter smoke — Custom OpenAI-compatible", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("uses custom base URL and configurable models", async () => {
    mockFetch.mockResolvedValueOnce(sseResponse("custom ok"));

    const client = new MLPlatformClient({
      providerId: "custom-openai",
      baseUrl: "https://gateway.example.com/v1",
      apiKey: "custom-key",
      chatModel: "my-org/special-model",
      fetchImpl: mockFetch as unknown as typeof fetch,
    });

    const result = await client.chatCompletion(undefined, [
      { role: "user", content: "ping" },
    ]);

    expect(result).toBe("custom ok");
    expect(mockFetch.mock.calls[0][0]).toBe(
      "https://gateway.example.com/v1/chat/completions"
    );
    const body = JSON.parse(mockFetch.mock.calls[0][1].body);
    expect(body.model).toBe("my-org/special-model");
  });

  it("connection test reports auth failure clearly", async () => {
    mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 401,
      text: async () => "invalid api key",
    });

    const result = await testProviderConnection(
      {
        providerId: "openai",
        apiKey: "bad",
        apiBaseUrl: "https://api.openai.com/v1",
      },
      mockFetch as unknown as typeof fetch
    );

    expect(result.ok).toBe(false);
    expect(result.message).toMatch(/Kimlik doğrulama/i);
  });
});

describe("Production path — no hardcoded Trendyol default", () => {
  it("openai preset and DEFAULT_PROVIDER_ID exclude trendyol host", () => {
    const all = listProviderPresets();
    for (const p of all) {
      if (p.featured) {
        expect(p.baseUrl.toLowerCase()).not.toContain("trendyol");
      }
    }
    expect(getProviderPreset("openai")!.baseUrl).not.toMatch(/trendyol/i);
  });
});
