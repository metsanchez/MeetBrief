import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  formatProviderError,
  inferAudioMimeType,
  listProviderPresets,
  getProviderPreset,
  resolveProviderEndpoints,
  testProviderConnection,
  DEFAULT_PROVIDER_ID,
} from "../../src/services/providers";
import { assemblyaiTranscribe } from "../../src/services/providers/sttAdapters";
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
    expect(resolved.chatModel).toBe("gpt-6.2-sol");
  });

  it("does not invent a local chat model when config has none", () => {
    const resolved = resolveProviderEndpoints({
      providerId: "ollama",
      apiKey: "",
      apiBaseUrl: "http://127.0.0.1:11434/v1",
    });
    expect(resolved.chatModel).toBe("");
  });

  it("keeps a saved local chat model when resolving endpoints", () => {
    const resolved = resolveProviderEndpoints({
      providerId: "ollama",
      apiKey: "",
      apiBaseUrl: "http://127.0.0.1:11434/v1",
      chatModel: "llama3.1:8b",
    });
    expect(resolved.chatModel).toBe("llama3.1:8b");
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

/**
 * GEL-16 kabul matrisi: en az 2 cloud + 1 custom endpoint senaryosu.
 * Mevcut smoke testlerini genişleten uçtan uca client doğrulamaları.
 */
describe("GEL-16 — provider/client suite", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("cloud #1 OpenAI: chat SSE + models probe başarılı", async () => {
    mockFetch
      .mockResolvedValueOnce(sseResponse("openai-ok"))
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        text: async () => JSON.stringify({ data: [] }),
      });

    const client = new MLPlatformClient({
      providerId: "openai",
      baseUrl: "https://api.openai.com/v1",
      apiKey: "sk-live",
      fetchImpl: mockFetch as unknown as typeof fetch,
    });

    const chat = await client.chatCompletion(undefined, [
      { role: "user", content: "ping" },
    ]);
    expect(chat).toBe("openai-ok");
    expect(mockFetch.mock.calls[0][0]).toBe(
      "https://api.openai.com/v1/chat/completions"
    );
    const chatBody = JSON.parse(mockFetch.mock.calls[0][1].body);
    expect(chatBody).toMatchObject({
      model: "gpt-6.2-sol",
      stream: true,
      messages: [{ role: "user", content: "ping" }],
    });

    const probe = await client.testConnection();
    expect(probe.ok).toBe(true);
    expect(probe.message).toMatch(/OpenAI/i);
    expect(mockFetch.mock.calls[1][0]).toBe(
      "https://api.openai.com/v1/models"
    );
  });

  it("cloud #2 Anthropic: Messages adapter + kimlik başlıkları", async () => {
    const payload = `data: ${JSON.stringify({
      type: "content_block_delta",
      delta: { type: "text_delta", text: "anthropic-ok" },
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
      apiKey: "ant-live",
      fetchImpl: mockFetch as unknown as typeof fetch,
    });

    expect(client.resolved.adapter).toBe("anthropic-messages");
    expect(client.defaultTranscriptionModel).toBeNull();

    const chat = await client.chatCompletion(undefined, [
      { role: "system", content: "kurallar" },
      { role: "user", content: "merhaba" },
    ]);
    expect(chat).toBe("anthropic-ok");

    const [url, init] = mockFetch.mock.calls[0];
    expect(url).toBe("https://api.anthropic.com/v1/messages");
    expect(init.headers["x-api-key"]).toBe("ant-live");
    expect(init.headers["anthropic-version"]).toBe("2023-06-01");
    const body = JSON.parse(init.body);
    expect(body.system).toBe("kurallar");
    expect(body.messages).toEqual([{ role: "user", content: "merhaba" }]);

    await expect(
      client.transcribeAudio(new Uint8Array([1, 2, 3]))
    ).rejects.toThrow(/Transkripsiyon|desteklemiyor/i);
  });

  it("custom endpoint: chat + soft 404 soft-success + transkripsiyon", async () => {
    mockFetch
      .mockResolvedValueOnce(sseResponse("gateway-ok"))
      .mockResolvedValueOnce({
        ok: false,
        status: 404,
        text: async () => "no models",
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        text: async () => "  transcript text  ",
      });

    const client = new MLPlatformClient({
      providerId: "custom-openai",
      baseUrl: "https://llm.corp.example/v1",
      apiKey: "corp-key",
      chatModel: "corp/chat-v1",
      transcriptionModel: "corp/whisper",
      fetchImpl: mockFetch as unknown as typeof fetch,
    });

    const chat = await client.chatCompletion(undefined, [
      { role: "user", content: "status" },
    ]);
    expect(chat).toBe("gateway-ok");
    expect(mockFetch.mock.calls[0][0]).toBe(
      "https://llm.corp.example/v1/chat/completions"
    );
    expect(JSON.parse(mockFetch.mock.calls[0][1].body).model).toBe(
      "corp/chat-v1"
    );

    const probe = await client.testConnection();
    expect(probe.ok).toBe(true);
    expect(probe.message).toMatch(/Özel gateway/i);
    expect(mockFetch.mock.calls[1][0]).toBe(
      "https://llm.corp.example/v1/models"
    );

    const text = await client.transcribeAudio(new Uint8Array([9, 9]));
    expect(text).toBe("transcript text");
    expect(mockFetch.mock.calls[2][0]).toBe(
      "https://llm.corp.example/v1/audio/transcriptions"
    );
    expect(mockFetch.mock.calls[2][1].headers.Authorization).toBe(
      "Bearer corp-key"
    );
  });

  it("ek cloud: Gemini OpenAI-uyumlu chat", async () => {
    mockFetch.mockResolvedValueOnce(sseResponse("gemini-ok"));

    const client = new MLPlatformClient({
      providerId: "gemini",
      baseUrl:
        "https://generativelanguage.googleapis.com/v1beta/openai",
      apiKey: "gem-key",
      fetchImpl: mockFetch as unknown as typeof fetch,
    });

    const chat = await client.chatCompletion(undefined, [
      { role: "user", content: "hi" },
    ]);
    expect(chat).toBe("gemini-ok");
    expect(mockFetch.mock.calls[0][0]).toContain(
      "generativelanguage.googleapis.com/v1beta/openai/chat/completions"
    );
    expect(JSON.parse(mockFetch.mock.calls[0][1].body).model).toBe(
      "gemini-3.8-flash"
    );
  });

  it("ek cloud: Azure OpenAI api-key + api-version", async () => {
    mockFetch.mockResolvedValueOnce(sseResponse("azure-ok"));

    const client = new MLPlatformClient({
      providerId: "azure-openai",
      baseUrl:
        "https://demo.openai.azure.com/openai/deployments/gpt-4o",
      apiKey: "az-key",
      azureApiVersion: "2024-06-01",
      fetchImpl: mockFetch as unknown as typeof fetch,
    });

    const chat = await client.chatCompletion(undefined, [
      { role: "user", content: "hi" },
    ]);
    expect(chat).toBe("azure-ok");
    expect(String(mockFetch.mock.calls[0][0])).toContain(
      "api-version=2024-06-01"
    );
    expect(mockFetch.mock.calls[0][1].headers["api-key"]).toBe("az-key");
  });
});

describe("Local/offline presets, Groq & split transcription client", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("includes groq, ollama, lm-studio and local-whisper featured presets", () => {
    for (const id of ["groq", "ollama", "lm-studio", "local-whisper"]) {
      const preset = getProviderPreset(id);
      expect(preset).toBeDefined();
      expect(preset!.featured).toBe(true);
    }
    expect(getProviderPreset("ollama")!.auth.style).toBe("none");
    expect(getProviderPreset("local-whisper")!.auth.style).toBe("none");
    expect(getProviderPreset("local-whisper")!.capabilities.transcription).toBe(true);
  });

  it("omits Authorization header for auth:none local providers and passes connection test", async () => {
    mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 404,
      text: async () => "not found",
    });

    const resolved = resolveProviderEndpoints({
      providerId: "local-whisper",
      apiKey: "",
    });
    expect(resolved.headers.Authorization).toBeUndefined();
    expect(resolved.transcriptionUrl).toBe(
      "http://localhost:8000/v1/audio/transcriptions"
    );

    const probe = await testProviderConnection(
      { providerId: "local-whisper", apiKey: "" },
      mockFetch as unknown as typeof fetch
    );
    expect(probe.ok).toBe(true);
    expect(probe.message).toMatch(/Yerel sunucuya erişildi/i);
  });

  it("creates split transcription client via forTranscriptionFromAppConfig and honors auto language", async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      text: async () => "auto transcript",
    });

    const txClient = MLPlatformClient.forTranscriptionFromAppConfig({
      providerId: "anthropic",
      apiKey: "ant-key",
      apiBaseUrl: "https://api.anthropic.com",
      useSeparateTranscriptionProvider: true,
      transcriptionProviderId: "groq",
      transcriptionApiKey: "gsk-test",
      transcriptionApiBaseUrl: "https://api.groq.com/openai/v1",
      transcriptionModel: "whisper-large-v3-turbo",
      transcriptionLanguage: "auto",
    });

    expect(txClient.resolved.preset.id).toBe("groq");
    expect(txClient.matchesTranscriptionConfig({
      providerId: "anthropic",
      apiKey: "ant-key",
      apiBaseUrl: "https://api.anthropic.com",
      useSeparateTranscriptionProvider: true,
      transcriptionProviderId: "groq",
      transcriptionApiKey: "gsk-test",
      transcriptionApiBaseUrl: "https://api.groq.com/openai/v1",
      transcriptionModel: "whisper-large-v3-turbo",
      transcriptionLanguage: "auto",
    })).toBe(true);

    const clientWithMock = new MLPlatformClient({
      providerId: "groq",
      baseUrl: "https://api.groq.com/openai/v1",
      apiKey: "gsk-test",
      transcriptionModel: "whisper-large-v3-turbo",
      transcriptionLanguage: "auto",
      fetchImpl: mockFetch as unknown as typeof fetch,
    });
    const text = await clientWithMock.transcribeAudio(new Uint8Array([1, 2, 3]));
    expect(text).toBe("auto transcript");
    const formData = mockFetch.mock.calls[0][1].body as FormData;
    expect(formData.get("language")).toBeNull();
  });

  it("includes deepseek, mistral, together, xai, llama-cpp and jan presets", () => {
    for (const id of ["deepseek", "mistral", "together", "xai", "llama-cpp", "jan"]) {
      const preset = getProviderPreset(id);
      expect(preset, `preset eksik: ${id}`).toBeDefined();
      expect(preset!.featured).toBe(true);
    }
    expect(getProviderPreset("llama-cpp")!.auth.style).toBe("none");
    expect(getProviderPreset("jan")!.auth.style).toBe("none");
    expect(getProviderPreset("together")!.capabilities.transcription).toBe(true);
  });
});

describe("Comprehensive 21-provider matrix: URLs, auth headers, chat SSE, transcription & Gemini multimodal", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  const ALL_21_PROVIDERS = [
    {
      id: "openai",
      apiKey: "sk-openai",
      expectedChatUrl: "https://api.openai.com/v1/chat/completions",
      expectedTxUrl: "https://api.openai.com/v1/audio/transcriptions",
      expectedHeaders: { Authorization: "Bearer sk-openai" },
    },
    {
      id: "anthropic",
      apiKey: "ant-key",
      expectedChatUrl: "https://api.anthropic.com/v1/messages",
      expectedTxUrl: null,
      expectedHeaders: {
        "x-api-key": "ant-key",
        "anthropic-version": "2023-06-01",
        "anthropic-dangerous-direct-browser-access": "true",
      },
    },
    {
      id: "gemini",
      apiKey: "gem-key",
      expectedChatUrl: "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
      expectedTxUrl: "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
      expectedHeaders: { Authorization: "Bearer gem-key" },
    },
    {
      id: "openrouter",
      apiKey: "or-key",
      expectedChatUrl: "https://openrouter.ai/api/v1/chat/completions",
      expectedTxUrl: "https://openrouter.ai/api/v1/audio/transcriptions",
      expectedHeaders: {
        Authorization: "Bearer or-key",
        "HTTP-Referer": "https://github.com/metsanchez/meetbrief",
        "X-Title": "MeetBrief",
      },
    },
    {
      id: "azure-openai",
      apiKey: "az-key",
      apiBaseUrl: "https://myres.openai.azure.com/openai/deployments/dep1",
      azureApiVersion: "2024-06-01",
      expectedChatUrl:
        "https://myres.openai.azure.com/openai/deployments/dep1/chat/completions?api-version=2024-06-01",
      expectedTxUrl:
        "https://myres.openai.azure.com/openai/deployments/dep1/audio/transcriptions?api-version=2024-06-01",
      expectedHeaders: { "api-key": "az-key" },
    },
    {
      id: "groq",
      apiKey: "gsk-key",
      expectedChatUrl: "https://api.groq.com/openai/v1/chat/completions",
      expectedTxUrl: "https://api.groq.com/openai/v1/audio/transcriptions",
      expectedHeaders: { Authorization: "Bearer gsk-key" },
    },
    {
      id: "deepseek",
      apiKey: "ds-key",
      expectedChatUrl: "https://api.deepseek.com/v1/chat/completions",
      expectedTxUrl: null,
      expectedHeaders: { Authorization: "Bearer ds-key" },
    },
    {
      id: "mistral",
      apiKey: "ms-key",
      expectedChatUrl: "https://api.mistral.ai/v1/chat/completions",
      expectedTxUrl: "https://api.mistral.ai/v1/audio/transcriptions",
      expectedHeaders: { Authorization: "Bearer ms-key" },
    },
    {
      id: "together",
      apiKey: "tg-key",
      expectedChatUrl: "https://api.together.xyz/v1/chat/completions",
      expectedTxUrl: "https://api.together.xyz/v1/audio/transcriptions",
      expectedHeaders: { Authorization: "Bearer tg-key" },
    },
    {
      id: "xai",
      apiKey: "xai-key",
      expectedChatUrl: "https://api.x.ai/v1/chat/completions",
      expectedTxUrl: null,
      expectedHeaders: { Authorization: "Bearer xai-key" },
    },
    {
      id: "elevenlabs",
      apiKey: "el-key",
      expectedChatUrl: "https://api.elevenlabs.io/v1/speech-to-text",
      expectedTxUrl: "https://api.elevenlabs.io/v1/speech-to-text",
      expectedHeaders: { "xi-api-key": "el-key" },
    },
    {
      id: "deepgram",
      apiKey: "dg-key",
      expectedChatUrl: "https://api.deepgram.com/v1/listen",
      expectedTxUrl: "https://api.deepgram.com/v1/listen",
      expectedHeaders: { Authorization: "Token dg-key" },
    },
    {
      id: "assemblyai",
      apiKey: "aai-key",
      expectedChatUrl: "https://api.assemblyai.com/v2/transcript",
      expectedTxUrl: "https://api.assemblyai.com/v2/transcript",
      expectedHeaders: { Authorization: "aai-key" },
    },
    {
      id: "fireworks",
      apiKey: "fw-key",
      expectedChatUrl: "https://api.fireworks.ai/inference/v1/chat/completions",
      expectedTxUrl:
        "https://audio-turbo.us-virginia-1.direct.fireworks.ai/v1/audio/transcriptions",
      expectedHeaders: { Authorization: "Bearer fw-key" },
    },
    {
      id: "ollama",
      apiKey: "",
      expectedChatUrl: "http://localhost:11434/v1/chat/completions",
      expectedTxUrl: null,
      expectedHeaders: {},
    },
    {
      id: "lm-studio",
      apiKey: "",
      expectedChatUrl: "http://localhost:1234/v1/chat/completions",
      expectedTxUrl: null,
      expectedHeaders: {},
    },
    {
      id: "llama-cpp",
      apiKey: "",
      expectedChatUrl: "http://localhost:9931/v1/chat/completions",
      expectedTxUrl: null,
      expectedHeaders: {},
    },
    {
      id: "jan",
      apiKey: "",
      expectedChatUrl: "http://localhost:1337/v1/chat/completions",
      expectedTxUrl: null,
      expectedHeaders: {},
    },
    {
      id: "local-whisper",
      apiKey: "",
      expectedChatUrl: "http://localhost:8000/v1/chat/completions",
      expectedTxUrl: "http://localhost:8000/v1/audio/transcriptions",
      expectedHeaders: {},
    },
    {
      id: "custom-openai",
      apiKey: "cust-key",
      apiBaseUrl: "https://my-gw.example.com/v1/",
      expectedChatUrl: "https://my-gw.example.com/v1/chat/completions",
      expectedTxUrl: "https://my-gw.example.com/v1/audio/transcriptions",
      expectedHeaders: { Authorization: "Bearer cust-key" },
    },
    {
      id: "legacy-openai",
      apiKey: "leg-key",
      apiBaseUrl: "https://legacy.example.com/v1/chat/completions",
      expectedChatUrl: "https://legacy.example.com/v1/chat/completions",
      expectedTxUrl: "https://legacy.example.com/v1/audio/transcriptions",
      expectedHeaders: { Authorization: "Bearer leg-key" },
    },
  ] as const;

  it("covers all 21 registered providers with exact URLs and auth headers", () => {
    const allPresets = listProviderPresets();
    expect(allPresets).toHaveLength(21);
    expect(ALL_21_PROVIDERS).toHaveLength(21);

    for (const entry of ALL_21_PROVIDERS) {
      const resolved = resolveProviderEndpoints({
        providerId: entry.id,
        apiKey: entry.apiKey,
        apiBaseUrl: "apiBaseUrl" in entry ? entry.apiBaseUrl : undefined,
        azureApiVersion:
          "azureApiVersion" in entry ? entry.azureApiVersion : undefined,
      });

      expect(resolved.chatUrl, `chatUrl mismatch for ${entry.id}`).toBe(
        entry.expectedChatUrl
      );
      expect(resolved.transcriptionUrl, `txUrl mismatch for ${entry.id}`).toBe(
        entry.expectedTxUrl
      );
      expect(resolved.headers, `headers mismatch for ${entry.id}`).toEqual(
        entry.expectedHeaders
      );
    }
  });

  it("supports optional bearer key on local no-auth providers and defaults blank Azure api-version", () => {
    const ollamaWithKey = resolveProviderEndpoints({
      providerId: "ollama",
      apiKey: "opt-local-token",
    });
    expect(ollamaWithKey.headers).toEqual({
      Authorization: "Bearer opt-local-token",
    });

    const azureBlankVer = resolveProviderEndpoints({
      providerId: "azure-openai",
      apiKey: "az-key",
      apiBaseUrl: "https://res.openai.azure.com/openai/deployments/gpt4",
      azureApiVersion: "   ",
    });
    expect(azureBlankVer.chatUrl).toContain("api-version=2024-06-01");
  });

  it("preserves Azure api-version on connection test probe and falls back to /api/tags for Ollama", async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      text: async () => JSON.stringify({ data: [] }),
    });

    const azRes = await testProviderConnection(
      {
        providerId: "azure-openai",
        apiKey: "az-key",
        apiBaseUrl: "https://res.openai.azure.com/openai/deployments/gpt4",
        azureApiVersion: "2024-10-21",
      },
      mockFetch as unknown as typeof fetch
    );
    expect(azRes.ok).toBe(true);
    expect(mockFetch.mock.calls[0][0]).toBe(
      "https://res.openai.azure.com/openai/deployments/gpt4/models?api-version=2024-10-21"
    );

    mockFetch
      .mockResolvedValueOnce({
        ok: false,
        status: 404,
        text: async () => "not found",
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        text: async () => JSON.stringify({ models: [{ name: "qwen3.5:9b" }] }),
      });

    const ollamaRes = await testProviderConnection(
      {
        providerId: "ollama",
        apiKey: "",
        apiBaseUrl: "http://127.0.0.1:11434/v1",
      },
      mockFetch as unknown as typeof fetch
    );
    expect(ollamaRes.ok).toBe(true);
    expect(mockFetch.mock.calls[1][0]).toBe("http://127.0.0.1:11434/v1/models");
    expect(mockFetch.mock.calls[2][0]).toBe("http://127.0.0.1:11434/api/tags");
  });

  it("streams chat completions across all OpenAI-compatible chat providers and handles non-streaming JSON fallback", async () => {
    const openaiCompatChatIds = ALL_21_PROVIDERS.filter((p) => {
      const preset = getProviderPreset(p.id);
      return preset?.capabilities.chat && preset.adapter === "openai-compatible";
    });

    for (const entry of openaiCompatChatIds) {
      mockFetch.mockResolvedValueOnce(sseResponse(`reply-${entry.id}`));
      const client = new MLPlatformClient({
        providerId: entry.id,
        baseUrl: "apiBaseUrl" in entry ? entry.apiBaseUrl : "",
        apiKey: entry.apiKey,
        azureApiVersion:
          "azureApiVersion" in entry ? entry.azureApiVersion : undefined,
        fetchImpl: mockFetch as unknown as typeof fetch,
      });

      const out = await client.chatCompletion(undefined, [
        { role: "user", content: "merhaba" },
      ]);
      expect(out).toBe(`reply-${entry.id}`);
    }

    // Local server returning plain JSON instead of SSE
    const jsonPayload = JSON.stringify({
      choices: [{ message: { content: "plain json completion" } }],
    });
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
              return { done: false, value: new TextEncoder().encode(jsonPayload) };
            },
            releaseLock() {},
          };
        },
      },
    } as unknown as Response);

    const localClient = new MLPlatformClient({
      providerId: "ollama",
      baseUrl: "http://127.0.0.1:11434/v1",
      apiKey: "",
      chatModel: "qwen3.5:9b",
      fetchImpl: mockFetch as unknown as typeof fetch,
    });
    const plain = await localClient.chatCompletion(undefined, [
      { role: "user", content: "ozetle" },
    ]);
    expect(plain).toBe("plain json completion");
  });

  it("transcribes via Gemini multimodal input_audio JSON path with language and custom vocabulary", async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      text: async () =>
        JSON.stringify({
          choices: [{ message: { content: "  Merhaba MeetBrief ekibi  " } }],
        }),
    });

    const client = new MLPlatformClient({
      providerId: "gemini",
      baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai",
      apiKey: "gem-test-key",
      transcriptionModel: "gemini-2.5-flash",
      transcriptionLanguage: "tr",
      customVocabulary: "MeetBrief, Kubernetes",
      fetchImpl: mockFetch as unknown as typeof fetch,
    });

    const audio = new Uint8Array([82, 73, 70, 70]); // "RIFF"
    const text = await client.transcribeAudio(
      audio,
      30_000,
      undefined,
      undefined,
      "meeting.mp3"
    );

    expect(text).toBe("Merhaba MeetBrief ekibi");
    expect(mockFetch).toHaveBeenCalledTimes(1);
    const [url, init] = mockFetch.mock.calls[0];
    expect(url).toBe(
      "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions"
    );
    expect(init.headers.Authorization).toBe("Bearer gem-test-key");
    expect(init.headers["Content-Type"]).toBe("application/json");

    const body = JSON.parse(init.body);
    expect(body.model).toBe("gemini-2.5-flash");
    expect(body.stream).toBe(false);
    expect(body.messages[0].content[0].text).toContain("tr");
    expect(body.messages[0].content[0].text).toContain("MeetBrief, Kubernetes");
    expect(body.messages[0].content[1]).toEqual({
      type: "input_audio",
      input_audio: {
        data: btoa("RIFF"),
        format: "mp3",
      },
    });
  });

  it("parses JSON {text} response from Local Whisper multipart upload as well as plain text", async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      text: async () => JSON.stringify({ text: "  Yerel Whisper metni  " }),
    });

    const client = new MLPlatformClient({
      providerId: "local-whisper",
      baseUrl: "http://127.0.0.1:8000/v1",
      apiKey: "",
      transcriptionModel: "whisper-1",
      transcriptionLanguage: "tr",
      customVocabulary: "MeetBrief",
      fetchImpl: mockFetch as unknown as typeof fetch,
    });

    const result = await client.transcribeAudio(
      new Uint8Array([1, 2, 3, 4]),
      30_000,
      undefined,
      undefined,
      "clip.ogg"
    );
    expect(result).toBe("Yerel Whisper metni");
    const [url, init] = mockFetch.mock.calls[0];
    expect(url).toBe("http://127.0.0.1:8000/v1/audio/transcriptions");
    expect(init.headers.Authorization).toBeUndefined();
    const form = init.body as FormData;
    expect(form.get("model")).toBe("whisper-1");
    expect(form.get("language")).toBe("tr");
    expect(form.get("prompt")).toBe("MeetBrief");
    expect(form.get("response_format")).toBe("text");
    const file = form.get("file") as File;
    expect(file.type).toBe("audio/ogg");
  });

  it("formats retired/missing model 404 distinctly and fails fast without retries", async () => {
    const retiredBody = JSON.stringify({
      error: {
        code: 404,
        message: "This model models/gemini-2.0-flash is no longer available.",
      },
    });

    const msg = formatProviderError("Chat", null, 404, retiredBody);
    expect(msg).toContain("Seçili model bulunamadı veya kullanımdan kaldırıldı (404)");

    const endpointMsg = formatProviderError("Chat", null, 404, "Not Found");
    expect(endpointMsg).toContain("Endpoint bulunamadı (404)");

    mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 404,
      text: async () => retiredBody,
    });

    const client = new MLPlatformClient({
      providerId: "gemini",
      baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai",
      apiKey: "gem-test-key",
      chatModel: "gemini-2.0-flash",
      fetchImpl: mockFetch as unknown as typeof fetch,
    });

    await expect(
      client.chatCompletion(undefined, [{ role: "user", content: "hi" }])
    ).rejects.toThrow("Seçili model bulunamadı veya kullanımdan kaldırıldı (404)");
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it("keeps cloud preset defaults and leaves local chat models empty until fetch", () => {
    expect(getProviderPreset("openai")?.defaultModels.chat).toBe("gpt-6.2-sol");
    expect(getProviderPreset("openai")?.defaultModels.transcription).toBe("gpt-4o-transcribe");
    expect(getProviderPreset("anthropic")?.defaultModels.chat).toBe("claude-sonnet-5-6");
    expect(getProviderPreset("gemini")?.defaultModels.chat).toBe("gemini-3.8-flash");
    expect(getProviderPreset("gemini")?.defaultModels.transcription).toBe("gemini-3.8-flash");
    expect(getProviderPreset("openrouter")?.defaultModels.chat).toBe("anthropic/claude-sonnet-5-6");
    expect(getProviderPreset("groq")?.defaultModels.chat).toBe("openai/gpt-oss-120b");
    expect(getProviderPreset("groq")?.defaultModels.transcription).toBe("whisper-large-v3-turbo");
    expect(getProviderPreset("deepseek")?.defaultModels.chat).toBe("deepseek-flash");
    expect(getProviderPreset("mistral")?.defaultModels.chat).toBe("mistral-large-latest");
    expect(getProviderPreset("mistral")?.defaultModels.transcription).toBe("voxtral-mini-latest");
    expect(getProviderPreset("mistral")?.capabilities.transcription).toBe(true);
    expect(getProviderPreset("elevenlabs")?.defaultModels.transcription).toBe("scribe_v2");
    expect(getProviderPreset("deepgram")?.defaultModels.transcription).toBe("nova-3");
    expect(getProviderPreset("assemblyai")?.defaultModels.transcription).toBe("universal");
    expect(getProviderPreset("fireworks")?.defaultModels.chat).toBe(
      "accounts/fireworks/models/llama-v3p3-70b-instruct"
    );
    expect(getProviderPreset("fireworks")?.defaultModels.transcription).toBe("whisper-v3-turbo");
    expect(getProviderPreset("xai")?.defaultModels.chat).toBe("grok-4.7");
    expect(getProviderPreset("ollama")?.defaultModels.chat).toBe("");
    expect(getProviderPreset("jan")?.defaultModels.chat).toBe("");
    expect(getProviderPreset("lm-studio")?.defaultModels.chat).toBe("");
    expect(getProviderPreset("llama-cpp")?.defaultModels.chat).toBe("");
    expect(getProviderPreset("local-whisper")?.defaultModels.transcription).toBe("");
  });
});

describe("Cloud STT integrations: ElevenLabs, Deepgram, AssemblyAI, Mistral Voxtral & Fireworks", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("infers MIME types including .aac, .mp4, and .opus", () => {
    expect(inferAudioMimeType("clip.wav")).toBe("audio/wav");
    expect(inferAudioMimeType("clip.mp3")).toBe("audio/mpeg");
    expect(inferAudioMimeType("clip.m4a")).toBe("audio/mp4");
    expect(inferAudioMimeType("clip.mp4")).toBe("audio/mp4");
    expect(inferAudioMimeType("clip.aac")).toBe("audio/aac");
    expect(inferAudioMimeType("clip.ogg")).toBe("audio/ogg");
    expect(inferAudioMimeType("clip.opus")).toBe("audio/opus");
    expect(inferAudioMimeType("clip.webm")).toBe("audio/webm");
    expect(inferAudioMimeType("clip.flac")).toBe("audio/flac");
  });

  it("ElevenLabs: xi-api-key auth, FormData model_id/language_code, {text} parsing, 401 fail-fast & /v1/user probe", async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      text: async () => JSON.stringify({ text: "  ElevenLabs Scribe metni  " }),
    });

    const client = new MLPlatformClient({
      providerId: "elevenlabs",
      baseUrl: "https://api.elevenlabs.io/v1",
      apiKey: "xi-secret",
      transcriptionLanguage: "tr",
      fetchImpl: mockFetch as unknown as typeof fetch,
    });

    const text = await client.transcribeAudio(
      new Uint8Array([1, 2, 3]),
      30_000,
      undefined,
      undefined,
      "meeting.opus"
    );
    expect(text).toBe("ElevenLabs Scribe metni");

    const [url, init] = mockFetch.mock.calls[0];
    expect(url).toBe("https://api.elevenlabs.io/v1/speech-to-text");
    expect(init.headers).toEqual({ "xi-api-key": "xi-secret" });
    expect(init.headers["anthropic-version"]).toBeUndefined();
    const form = init.body as FormData;
    expect(form.get("model_id")).toBe("scribe_v2");
    expect(form.get("tag_audio_events")).toBe("false");
    expect(form.get("language_code")).toBe("tr");
    expect((form.get("file") as File).type).toBe("audio/opus");

    // language = auto omits language_code
    mockFetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      text: async () => JSON.stringify({ text: "auto ok" }),
    });
    const autoClient = new MLPlatformClient({
      providerId: "elevenlabs",
      baseUrl: "https://api.elevenlabs.io/v1",
      apiKey: "xi-secret",
      transcriptionLanguage: "auto",
      fetchImpl: mockFetch as unknown as typeof fetch,
    });
    expect(await autoClient.transcribeAudio(new Uint8Array([1]))).toBe("auto ok");
    const autoForm = mockFetch.mock.calls[1][1].body as FormData;
    expect(autoForm.get("language_code")).toBeNull();

    // 401 fails fast without retrying
    mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 401,
      text: async () => "invalid xi-api-key",
    });
    await expect(
      client.transcribeAudio(new Uint8Array([1, 2]))
    ).rejects.toThrow("401");
    expect(mockFetch).toHaveBeenCalledTimes(3);

    // /v1/user connection test
    mockFetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      text: async () => JSON.stringify({ subscription: {} }),
    });
    const probe = await testProviderConnection(
      { providerId: "elevenlabs", apiKey: "xi-secret" },
      mockFetch as unknown as typeof fetch
    );
    expect(probe.ok).toBe(true);
    expect(mockFetch.mock.calls[3][0]).toBe("https://api.elevenlabs.io/v1/user");
    expect(mockFetch.mock.calls[3][1].headers["xi-api-key"]).toBe("xi-secret");
  });

  it("Deepgram: Authorization Token auth, raw body + MIME, query params (language/detect_language/keyterm), response parsing & /v1/projects probe", async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({
        results: {
          channels: [{ alternatives: [{ transcript: "  Deepgram Nova-3 metni  " }] }],
        },
      }),
    });

    const terms = Array.from({ length: 22 }, (_, i) => `Term${i + 1}`).join(", ");
    const client = new MLPlatformClient({
      providerId: "deepgram",
      baseUrl: "https://api.deepgram.com/v1",
      apiKey: "dg-secret",
      transcriptionLanguage: "tr",
      customVocabulary: terms,
      fetchImpl: mockFetch as unknown as typeof fetch,
    });

    const result = await client.transcribeAudio(
      new Uint8Array([4, 5, 6]),
      30_000,
      undefined,
      undefined,
      "call.aac"
    );
    expect(result).toBe("Deepgram Nova-3 metni");

    const [rawUrl, init] = mockFetch.mock.calls[0];
    const parsedUrl = new URL(String(rawUrl));
    expect(parsedUrl.origin + parsedUrl.pathname).toBe("https://api.deepgram.com/v1/listen");
    expect(parsedUrl.searchParams.get("model")).toBe("nova-3");
    expect(parsedUrl.searchParams.get("smart_format")).toBe("true");
    expect(parsedUrl.searchParams.get("punctuate")).toBe("true");
    expect(parsedUrl.searchParams.get("language")).toBe("tr");
    expect(parsedUrl.searchParams.get("detect_language")).toBeNull();
    expect(parsedUrl.searchParams.getAll("keyterm")).toHaveLength(20);
    expect(init.headers.Authorization).toBe("Token dg-secret");
    expect(init.headers["Content-Type"]).toBe("audio/aac");
    expect(init.body).toBeInstanceOf(Blob);

    // auto language -> detect_language=true, non-nova-3 -> no keyterm
    mockFetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({
        results: { channels: [{ alternatives: [{ transcript: "auto dg" }] }] },
      }),
    });
    const autoClient = new MLPlatformClient({
      providerId: "deepgram",
      baseUrl: "https://api.deepgram.com/v1",
      apiKey: "dg-secret",
      transcriptionModel: "nova-2",
      transcriptionLanguage: "auto",
      customVocabulary: "MeetBrief",
      fetchImpl: mockFetch as unknown as typeof fetch,
    });
    expect(await autoClient.transcribeAudio(new Uint8Array([1]))).toBe("auto dg");
    const parsedAutoUrl = new URL(String(mockFetch.mock.calls[1][0]));
    expect(parsedAutoUrl.searchParams.get("detect_language")).toBe("true");
    expect(parsedAutoUrl.searchParams.get("language")).toBeNull();
    expect(parsedAutoUrl.searchParams.getAll("keyterm")).toHaveLength(0);

    // /v1/projects connection test
    mockFetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      text: async () => JSON.stringify({ projects: [] }),
    });
    const probe = await testProviderConnection(
      { providerId: "deepgram", apiKey: "dg-secret" },
      mockFetch as unknown as typeof fetch
    );
    expect(probe.ok).toBe(true);
    expect(mockFetch.mock.calls[2][0]).toBe("https://api.deepgram.com/v1/projects");
    expect(mockFetch.mock.calls[2][1].headers.Authorization).toBe("Token dg-secret");
  });

  it("AssemblyAI: raw Authorization header, 3-step upload -> transcript -> poll, error status & /v2/transcript?limit=1 probe", async () => {
    vi.useFakeTimers();
    mockFetch
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ upload_url: "https://cdn.assemblyai.com/upload/123" }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ id: "tx-abc" }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ status: "queued" }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ status: "processing" }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ status: "completed", text: "  AssemblyAI final metin  " }),
      });

    const client = new MLPlatformClient({
      providerId: "assemblyai",
      baseUrl: "https://api.assemblyai.com/v2",
      apiKey: "aai-secret",
      transcriptionLanguage: "auto",
      customVocabulary: "MeetBrief, Tauri",
      fetchImpl: mockFetch as unknown as typeof fetch,
    });

    const txPromise = client.transcribeAudio(new Uint8Array([7, 8, 9]));
    await vi.runAllTimersAsync();
    const transcript = await txPromise;
    vi.useRealTimers();

    expect(transcript).toBe("AssemblyAI final metin");
    expect(mockFetch).toHaveBeenCalledTimes(5);

    expect(mockFetch.mock.calls[0][0]).toBe("https://api.assemblyai.com/v2/upload");
    expect(mockFetch.mock.calls[0][1].headers).toEqual({
      Authorization: "aai-secret",
      "Content-Type": "application/octet-stream",
    });

    expect(mockFetch.mock.calls[1][0]).toBe("https://api.assemblyai.com/v2/transcript");
    const createBody = JSON.parse(mockFetch.mock.calls[1][1].body);
    expect(createBody).toEqual({
      audio_url: "https://cdn.assemblyai.com/upload/123",
      speech_model: "universal",
      language_detection: true,
      word_boost: ["MeetBrief", "Tauri"],
    });

    expect(mockFetch.mock.calls[2][0]).toBe("https://api.assemblyai.com/v2/transcript/tx-abc");
    expect(mockFetch.mock.calls[4][0]).toBe("https://api.assemblyai.com/v2/transcript/tx-abc");

    // status: "error" throws clear error
    mockFetch.mockClear();
    mockFetch
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ upload_url: "https://cdn.assemblyai.com/upload/err" }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ id: "tx-err" }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ status: "error", error: "Audio file could not be decoded" }),
      });

    const endpoints = resolveProviderEndpoints({
      providerId: "assemblyai",
      apiKey: "aai-secret",
      transcriptionLanguage: undefined,
    });
    const controller = new AbortController();
    await expect(
      assemblyaiTranscribe(endpoints, new Uint8Array([1]), {
        signal: controller.signal,
        model: "universal",
        language: "en",
        fetchImpl: mockFetch as unknown as typeof fetch,
        pollIntervalMs: 1,
      })
    ).rejects.toThrow("Audio file could not be decoded");

    // /v2/transcript?limit=1 connection test
    mockFetch.mockClear();
    mockFetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      text: async () => JSON.stringify({ transcripts: [] }),
    });
    const probe = await testProviderConnection(
      { providerId: "assemblyai", apiKey: "aai-secret" },
      mockFetch as unknown as typeof fetch
    );
    expect(probe.ok).toBe(true);
    expect(mockFetch.mock.calls[0][0]).toBe(
      "https://api.assemblyai.com/v2/transcript?limit=1"
    );
    expect(mockFetch.mock.calls[0][1].headers.Authorization).toBe("aai-secret");
  });

  it("Mistral Voxtral STT: multipart upload with voxtral-mini-latest", async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      text: async () => JSON.stringify({ text: "Voxtral sonucu" }),
    });

    const client = new MLPlatformClient({
      providerId: "mistral",
      baseUrl: "https://api.mistral.ai/v1",
      apiKey: "ms-secret",
      transcriptionLanguage: "tr",
      fetchImpl: mockFetch as unknown as typeof fetch,
    });

    const result = await client.transcribeAudio(
      new Uint8Array([1, 2, 3]),
      30_000,
      undefined,
      undefined,
      "voice.mp4"
    );
    expect(result).toBe("Voxtral sonucu");
    const [url, init] = mockFetch.mock.calls[0];
    expect(url).toBe("https://api.mistral.ai/v1/audio/transcriptions");
    expect(init.headers.Authorization).toBe("Bearer ms-secret");
    const form = init.body as FormData;
    expect(form.get("model")).toBe("voxtral-mini-latest");
    expect((form.get("file") as File).type).toBe("audio/mp4");
  });

  it("Fireworks AI: turbo vs prod direct audio endpoints, custom base URL, and chat endpoint", async () => {
    const turboEndpoints = resolveProviderEndpoints({
      providerId: "fireworks",
      apiKey: "fw-key",
    });
    expect(turboEndpoints.chatUrl).toBe(
      "https://api.fireworks.ai/inference/v1/chat/completions"
    );
    expect(turboEndpoints.transcriptionUrl).toBe(
      "https://audio-turbo.us-virginia-1.direct.fireworks.ai/v1/audio/transcriptions"
    );

    const prodEndpoints = resolveProviderEndpoints({
      providerId: "fireworks",
      apiKey: "fw-key",
      transcriptionModel: "whisper-v3",
    });
    expect(prodEndpoints.transcriptionUrl).toBe(
      "https://audio-prod.us-virginia-1.direct.fireworks.ai/v1/audio/transcriptions"
    );

    const customEndpoints = resolveProviderEndpoints({
      providerId: "fireworks",
      apiKey: "fw-key",
      apiBaseUrl: "https://my-fireworks-proxy.example.com/v1",
    });
    expect(customEndpoints.transcriptionUrl).toBe(
      "https://my-fireworks-proxy.example.com/v1/audio/transcriptions"
    );

    mockFetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      text: async () => JSON.stringify({ text: "Fireworks Whisper metni" }),
    });
    const client = new MLPlatformClient({
      providerId: "fireworks",
      baseUrl: "https://api.fireworks.ai/inference/v1",
      apiKey: "fw-key",
      fetchImpl: mockFetch as unknown as typeof fetch,
    });
    expect(await client.transcribeAudio(new Uint8Array([1, 2]), 30_000, "whisper-v3")).toBe(
      "Fireworks Whisper metni"
    );
    expect(mockFetch.mock.calls[0][0]).toBe(
      "https://audio-prod.us-virginia-1.direct.fireworks.ai/v1/audio/transcriptions"
    );
  });
});
