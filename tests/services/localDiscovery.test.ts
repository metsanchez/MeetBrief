import { describe, it, expect, vi, afterEach } from "vitest";
import { invoke } from "@tauri-apps/api/core";
import {
  createTauriLoopbackFetch,
  fetchProviderModels,
  fetchProviderModelsDetailed,
  filterAndRankModelsForRole,
  isLoopbackUrl,
  isTauriRuntime,
  normalizeOllamaRoot,
  normalizeProviderModelId,
  scanLocalAiServers,
} from "../../src/services/localDiscovery";

function jsonResponse(data: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => data,
    text: async () => JSON.stringify(data),
  } as unknown as Response;
}

function malformedJsonResponse(raw = "{not-json", status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => {
      throw new SyntaxError("Unexpected token");
    },
    text: async () => raw,
  } as unknown as Response;
}

describe("localDiscovery service", () => {
  afterEach(() => {
    delete (window as unknown as Record<string, unknown>).__TAURI_INTERNALS__;
    vi.clearAllMocks();
  });

  it("identifies loopback URLs strictly and normalizes Ollama host formats", () => {
    expect(isLoopbackUrl("http://localhost:11434/api/tags")).toBe(true);
    expect(isLoopbackUrl("http://127.0.0.1:8000/v1/audio/transcriptions")).toBe(true);
    expect(isLoopbackUrl("http://[::1]:1234/v1/models")).toBe(true);

    expect(isLoopbackUrl("https://localhost:11434/api/tags")).toBe(false);
    expect(isLoopbackUrl("https://api.openai.com/v1/models")).toBe(false);
    expect(isLoopbackUrl("http://192.168.1.50:11434/api/tags")).toBe(false);
    expect(isLoopbackUrl("not-a-url")).toBe(false);

    expect(normalizeOllamaRoot("http://localhost:11434/v1")).toBe("http://localhost:11434");
    expect(normalizeOllamaRoot("0.0.0.0:11435")).toBe("http://127.0.0.1:11435");
    expect(normalizeOllamaRoot(":11436")).toBe("http://127.0.0.1:11436");
    expect(normalizeOllamaRoot("[::]:11437")).toBe("http://127.0.0.1:11437");
    expect(normalizeOllamaRoot("http://127.0.0.1:11438/api/tags")).toBe("http://127.0.0.1:11438");
    expect(normalizeOllamaRoot("")).toBeNull();
  });

  it("discovers all simultaneous local servers (Ollama with /api/ps running model, LM Studio, llama.cpp 9931 & 8080, Jan, Local Whisper)", async () => {
    const mockFetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url === "http://localhost:11434/api/tags") {
        return jsonResponse({
          models: [
            { name: "qwen2.5-coder:7b-instruct" },
            { name: "llama3.1:8b" },
            { name: "qwen3.5:9b" },
            { name: "llama3.1:8b" },
          ],
        });
      }
      if (url === "http://localhost:11434/api/ps") {
        return jsonResponse({
          models: [{ name: "qwen3.5:9b" }],
        });
      }
      if (url === "http://localhost:1234/v1/models") {
        return jsonResponse({ data: [{ id: "mistral-7b" }] });
      }
      if (url === "http://localhost:9931/v1/models") {
        return jsonResponse({ data: [{ id: "llama-cpp-local" }] });
      }
      if (url === "http://localhost:8080/v1/models") {
        return jsonResponse({}, 404);
      }
      if (url === "http://localhost:8080/health") {
        return jsonResponse({ status: "ok" }, 200);
      }
      if (url === "http://localhost:1337/v1/models") {
        return jsonResponse({ data: [{ id: "jan-llama3" }] });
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

    expect(found.map((s) => s.id)).toEqual([
      "ollama",
      "lm-studio",
      "llama-cpp-9931",
      "llama-cpp-8080",
      "jan",
      "local-whisper",
    ]);

    const ollama = found.find((s) => s.id === "ollama")!;
    expect(ollama.baseUrl).toBe("http://localhost:11434/v1");
    expect(ollama.runningModels).toEqual(["qwen3.5:9b"]);
    // Running model must appear first, followed by sorted remaining models
    expect(ollama.models).toEqual([
      "qwen3.5:9b",
      "llama3.1:8b",
      "qwen2.5-coder:7b-instruct",
    ]);

    const whisper = found.find((s) => s.id === "local-whisper")!;
    expect(whisper.kind).toBe("transcription");
    expect(whisper.models).toEqual([]);
  });

  it("falls back to 127.0.0.1 when localhost fails and falls back to /v1/models when /api/tags returns 404", async () => {
    const mockFetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.startsWith("http://localhost:")) {
        throw new Error("IPv6 ::1 connection refused");
      }
      if (url === "http://127.0.0.1:11434/api/tags") {
        return jsonResponse({}, 404);
      }
      if (url === "http://127.0.0.1:11434/api/ps") {
        return jsonResponse({ models: [{ model: "deepseek-r1:8b" }] });
      }
      if (url === "http://127.0.0.1:11434/v1/models") {
        return jsonResponse({
          data: [{ id: "gemma3:4b" }, { id: "deepseek-r1:8b" }],
        });
      }
      if (url === "http://127.0.0.1:8000/v1/models") {
        return jsonResponse({ data: [{ id: "whisper-small" }] });
      }
      throw new Error("ECONNREFUSED");
    }) as unknown as typeof fetch;

    const found = await scanLocalAiServers(mockFetch, 500);
    const ollama = found.find((s) => s.id === "ollama")!;
    expect(ollama).toBeDefined();
    expect(ollama.baseUrl).toBe("http://127.0.0.1:11434/v1");
    expect(ollama.runningModels).toEqual(["deepseek-r1:8b"]);
    expect(ollama.models).toEqual(["deepseek-r1:8b", "gemma3:4b"]);

    const whisper = found.find((s) => s.id === "local-whisper")!;
    expect(whisper).toBeDefined();
    expect(whisper.baseUrl).toBe("http://127.0.0.1:8000/v1");
    expect(whisper.models).toEqual(["whisper-small"]);
  });

  it("discovers Ollama on a custom host/port and handles malformed JSON & empty model lists cleanly", async () => {
    const mockFetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url === "http://127.0.0.1:11435/api/tags") {
        return malformedJsonResponse("{broken");
      }
      if (url === "http://127.0.0.1:11435/api/ps") {
        return jsonResponse({ models: [] });
      }
      throw new Error("ECONNREFUSED");
    }) as unknown as typeof fetch;

    const found = await scanLocalAiServers(mockFetch, 500, {
      customOllamaHost: "0.0.0.0:11435",
    });

    expect(found).toHaveLength(1);
    expect(found[0].id).toBe("ollama");
    expect(found[0].baseUrl).toBe("http://127.0.0.1:11435/v1");
    expect(found[0].models).toEqual([]);
    expect(found[0].runningModels).toBeUndefined();
  });

  it("uses native Rust Tauri command when __TAURI_INTERNALS__ is present and falls back if invoke fails", async () => {
    (window as unknown as Record<string, unknown>).__TAURI_INTERNALS__ = {};
    expect(isTauriRuntime()).toBe(true);

    vi.mocked(invoke).mockResolvedValueOnce([
      {
        id: "ollama",
        providerId: "ollama",
        name: "Ollama",
        baseUrl: "http://127.0.0.1:11434/v1",
        kind: "chat",
        models: ["qwen2.5-coder:7b-instruct", "qwen3.5:9b"],
        runningModels: ["qwen3.5:9b"],
      },
    ]);

    const found = await scanLocalAiServers(undefined, 2000, {
      customOllamaHost: "http://127.0.0.1:11434/v1",
    });

    expect(invoke).toHaveBeenCalledWith("discover_local_ai_servers", {
      timeoutMs: 2000,
      customOllamaHost: "http://127.0.0.1:11434/v1",
    });
    expect(found).toHaveLength(1);
    expect(found[0].runningModels).toEqual(["qwen3.5:9b"]);
    expect(found[0].models).toEqual(["qwen3.5:9b", "qwen2.5-coder:7b-instruct"]);

    // When native invoke throws, gracefully falls back to browser fetch
    vi.mocked(invoke).mockRejectedValueOnce(new Error("command unavailable"));
    const originalFetch = globalThis.fetch;
    globalThis.fetch = vi.fn().mockRejectedValue(new Error("offline")) as unknown as typeof fetch;
    try {
      const fallbackFound = await scanLocalAiServers(undefined, 200);
      expect(fallbackFound).toEqual([]);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it("routes loopback HTTP requests through Rust local_http_request and leaves remote URLs on standard fetch", async () => {
    const remoteFetch = vi.fn(async () => jsonResponse({ data: [{ id: "gpt-4o" }] })) as unknown as typeof fetch;
    const proxyFetch = createTauriLoopbackFetch(remoteFetch);

    // Remote HTTPS goes straight to standard fetch
    const remoteResp = await proxyFetch("https://api.openai.com/v1/models", {
      method: "GET",
      headers: { Authorization: "Bearer sk-test" },
    });
    expect(remoteResp.ok).toBe(true);
    expect(remoteFetch).toHaveBeenCalledTimes(1);
    expect(invoke).not.toHaveBeenCalled();

    // Localhost JSON POST goes through Rust local_http_request and streams SSE response
    const sseBody = `data: ${JSON.stringify({ choices: [{ delta: { content: "yerel yanit" } }] })}\n\ndata: [DONE]\n\n`;
    vi.mocked(invoke).mockResolvedValueOnce({
      status: 200,
      headers: { "content-type": "text/event-stream" },
      body: sseBody,
    });

    const localResp = await proxyFetch("http://localhost:11434/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ model: "qwen3.5:9b", messages: [], stream: true }),
    });
    expect(localResp.ok).toBe(true);
    expect(invoke).toHaveBeenCalledWith("local_http_request", {
      request: expect.objectContaining({
        url: "http://localhost:11434/v1/chat/completions",
        method: "POST",
        headers: { "Content-Type": "application/json" },
      }),
    });
    expect(await localResp.text()).toBe(sseBody);

    // Localhost FormData POST serializes multipart as bodyBase64 for Local Whisper
    vi.mocked(invoke).mockResolvedValueOnce({
      status: 200,
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ text: "ses metni" }),
    });
    const form = new FormData();
    form.append("model", "whisper-1");
    form.append("file", new Blob([new Uint8Array([1, 2, 3])], { type: "audio/wav" }), "audio.wav");

    const uploadResp = await proxyFetch("http://127.0.0.1:8000/v1/audio/transcriptions", {
      method: "POST",
      body: form,
    });
    expect(uploadResp.ok).toBe(true);
    const callArg = vi.mocked(invoke).mock.calls[1][1] as {
      request: { headers: Record<string, string>; bodyBase64?: string };
    };
    expect(callArg.request.headers["Content-Type"]).toMatch(/^multipart\/form-data; boundary=/);
    expect(typeof callArg.request.bodyBase64).toBe("string");
    expect(atob(callArg.request.bodyBase64!)).toContain('name="model"');
    expect(atob(callArg.request.bodyBase64!)).toContain('filename="audio.wav"');
  });

  it("handles aborted AbortSignal cleanly on timeouts and returns empty array when offline", async () => {
    const hangingFetch = vi.fn(
      (_input: RequestInfo | URL, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => {
            const err = new Error("Timeout");
            err.name = "AbortError";
            reject(err);
          });
        })
    ) as unknown as typeof fetch;

    const found = await scanLocalAiServers(hangingFetch, 30);
    expect(found).toEqual([]);
  });

  it("fetches models from Ollama (/api/tags + /api/ps + /v1/models fallback), Azure (preserving api-version), Anthropic, and OpenAI", async () => {
    const ollamaFetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith("/api/tags")) {
        return jsonResponse({ models: [{ name: "gemma3" }, { name: "deepseek-r1" }] });
      }
      if (url.endsWith("/api/ps")) {
        return jsonResponse({ models: [{ name: "gemma3" }] });
      }
      return jsonResponse({}, 404);
    }) as unknown as typeof fetch;

    const ollamaModels = await fetchProviderModels(
      { providerId: "ollama", apiKey: "", apiBaseUrl: "http://localhost:11434/v1" },
      ollamaFetch
    );
    // Running model first
    expect(ollamaModels).toEqual(["gemma3", "deepseek-r1"]);

    const azureFetch = vi.fn(async (input: RequestInfo | URL) => {
      expect(String(input)).toBe(
        "https://demo.openai.azure.com/openai/deployments/gpt-4o/models?api-version=2024-06-01"
      );
      return jsonResponse({ data: [{ id: "gpt-4o" }] });
    }) as unknown as typeof fetch;

    const azureModels = await fetchProviderModels(
      {
        providerId: "azure-openai",
        apiKey: "az-key",
        apiBaseUrl: "https://demo.openai.azure.com/openai/deployments/gpt-4o",
        azureApiVersion: "2024-06-01",
      },
      azureFetch
    );
    expect(azureModels).toEqual(["gpt-4o"]);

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

  it("strips Gemini models/ prefix, filters non-chat models, ranks newest flash first, and reports fetch errors cleanly", async () => {
    expect(normalizeProviderModelId("models/gemini-3.8-flash", "gemini")).toBe(
      "gemini-3.8-flash"
    );

    const geminiFetch = vi.fn(async () =>
      jsonResponse({
        data: [
          { id: "models/text-embedding-004" },
          { id: "models/imagen-3.0-generate-002" },
          { id: "models/veo-2.0-generate" },
          { id: "models/aqa" },
          { id: "models/gemini-2.5-pro" },
          { id: "models/gemini-2.5-flash" },
          { id: "models/gemini-3.8-flash" },
        ],
      })
    ) as unknown as typeof fetch;

    const chatResult = await fetchProviderModelsDetailed(
      {
        providerId: "gemini",
        apiKey: "gem-key",
        apiBaseUrl: "https://generativelanguage.googleapis.com/v1beta/openai",
        role: "chat",
      },
      geminiFetch
    );
    expect(chatResult.error).toBeUndefined();
    expect(chatResult.models).toEqual([
      "gemini-3.8-flash",
      "gemini-2.5-flash",
      "gemini-2.5-pro",
    ]);

    expect(
      filterAndRankModelsForRole(
        [
          "whisper-1",
          "gpt-4o-transcribe",
          "gpt-4o-mini",
          "gpt-4o",
          "gpt-5-mini",
          "gpt-5",
          "gpt-6.2-sol",
          "gpt-6-luna",
          "text-embedding-3-large",
        ],
        "openai",
        "chat"
      )
    ).toEqual([
      "gpt-6.2-sol",
      "gpt-6-luna",
      "gpt-5",
      "gpt-4o",
      "gpt-5-mini",
      "gpt-4o-mini",
    ]);

    expect(
      filterAndRankModelsForRole(
        ["llama-3.3-70b-versatile", "openai/gpt-oss-120b", "mixtral-8x7b-32768"],
        "groq",
        "chat"
      ).slice(0, 2)
    ).toEqual(["openai/gpt-oss-120b", "llama-3.3-70b-versatile"]);

    expect(
      filterAndRankModelsForRole(
        ["llama-3.3-70b-versatile", "whisper-large-v3-turbo", "whisper-large-v3"],
        "groq",
        "transcription"
      )
    ).toEqual(["whisper-large-v3-turbo", "whisper-large-v3"]);

    expect(
      filterAndRankModelsForRole(
        [
          "claude-3-5-haiku-20241022",
          "claude-sonnet-4-20250514",
          "claude-fable-5-2",
          "claude-opus-5-6",
          "claude-sonnet-5-6",
        ],
        "anthropic",
        "chat"
      ).slice(0, 3)
    ).toEqual(["claude-sonnet-5-6", "claude-opus-5-6", "claude-fable-5-2"]);

    expect(
      filterAndRankModelsForRole(
        ["gemini-2.5-flash", "gemini-3.8-flash", "gemini-4-flash"],
        "gemini",
        "chat"
      )
    ).toEqual(["gemini-4-flash", "gemini-3.8-flash", "gemini-2.5-flash"]);

    const unauthFetch = vi.fn(async () => jsonResponse({ error: "bad key" }, 401)) as unknown as typeof fetch;
    const unauthRes = await fetchProviderModelsDetailed(
      { providerId: "gemini", apiKey: "bad", role: "chat" },
      unauthFetch
    );
    expect(unauthRes.models).toEqual([]);
    expect(unauthRes.error).toContain("401");

    const netErrFetch = vi.fn().mockRejectedValue(new Error("offline")) as unknown as typeof fetch;
    const netErrRes = await fetchProviderModelsDetailed(
      { providerId: "openai", apiKey: "sk-test", role: "chat" },
      netErrFetch
    );
    expect(netErrRes.models).toEqual([]);
    expect(netErrRes.error).toContain("yanıt alınamadı");
  });

  it("discovers models for ElevenLabs, Deepgram, AssemblyAI, Fireworks STT, and ranks Mistral Voxtral for transcription", async () => {
    // ElevenLabs: probes /v1/models with xi-api-key and merges scribe* models
    const elFetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      expect(String(input)).toBe("https://api.elevenlabs.io/v1/models");
      expect((init?.headers as Record<string, string>)["xi-api-key"]).toBe("xi-key");
      return jsonResponse([
        { model_id: "eleven_multilingual_v2" },
        { model_id: "scribe_v1" },
        { model_id: "scribe_v2" },
        { model_id: "scribe_v2_realtime" },
      ]);
    }) as unknown as typeof fetch;
    const elRes = await fetchProviderModelsDetailed(
      { providerId: "elevenlabs", apiKey: "xi-key", role: "transcription" },
      elFetch
    );
    expect(elRes.error).toBeUndefined();
    expect(elRes.models).toEqual(["scribe_v2", "scribe_v1", "scribe_v2_realtime"]);

    // Deepgram: validates via /v1/projects with Token auth and handles 401
    const dgOkFetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      expect(String(input)).toBe("https://api.deepgram.com/v1/projects");
      expect((init?.headers as Record<string, string>).Authorization).toBe("Token dg-key");
      return jsonResponse({ projects: [{ project_id: "p1" }] });
    }) as unknown as typeof fetch;
    const dgOk = await fetchProviderModelsDetailed(
      { providerId: "deepgram", apiKey: "dg-key", role: "transcription" },
      dgOkFetch
    );
    expect(dgOk.models).toEqual([
      "nova-3",
      "nova-3-general",
      "nova-2",
      "nova-2-meeting",
      "whisper-large",
    ]);

    const dgBadFetch = vi.fn(async () => jsonResponse({}, 401)) as unknown as typeof fetch;
    const dgBad = await fetchProviderModelsDetailed(
      { providerId: "deepgram", apiKey: "bad", role: "transcription" },
      dgBadFetch
    );
    expect(dgBad.models).toEqual([]);
    expect(dgBad.error).toContain("401");

    // AssemblyAI: validates via /v2/transcript?limit=1 with raw Authorization and handles 401
    const aaiOkFetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      expect(String(input)).toBe("https://api.assemblyai.com/v2/transcript?limit=1");
      expect((init?.headers as Record<string, string>).Authorization).toBe("aai-key");
      return jsonResponse({ transcripts: [] });
    }) as unknown as typeof fetch;
    const aaiOk = await fetchProviderModelsDetailed(
      { providerId: "assemblyai", apiKey: "aai-key", role: "transcription" },
      aaiOkFetch
    );
    expect(aaiOk.models).toEqual(["universal", "slam-1", "best", "nano"]);

    const aaiBadFetch = vi.fn(async () => jsonResponse({}, 401)) as unknown as typeof fetch;
    const aaiBad = await fetchProviderModelsDetailed(
      { providerId: "assemblyai", apiKey: "bad", role: "transcription" },
      aaiBadFetch
    );
    expect(aaiBad.models).toEqual([]);
    expect(aaiBad.error).toContain("401");

    // Fireworks transcription role: prioritizes whisper-v3-turbo, whisper-v3 (even if /models omits them)
    const fwLlmOnlyFetch = vi.fn(async () =>
      jsonResponse({ data: [{ id: "accounts/fireworks/models/llama-v3p3-70b-instruct" }] })
    ) as unknown as typeof fetch;
    const fwRes = await fetchProviderModelsDetailed(
      { providerId: "fireworks", apiKey: "fw-key", role: "transcription" },
      fwLlmOnlyFetch
    );
    expect(fwRes.models).toEqual(["whisper-v3-turbo", "whisper-v3"]);

    expect(
      filterAndRankModelsForRole(
        ["whisper-v3", "accounts/fireworks/models/llama-v3p3-70b-instruct", "whisper-v3-turbo"],
        "fireworks",
        "transcription"
      )
    ).toEqual(["whisper-v3-turbo", "whisper-v3"]);

    // Mistral transcription role: prioritizes voxtral* models
    expect(
      filterAndRankModelsForRole(
        [
          "mistral-large-latest",
          "voxtral-small-2507",
          "voxtral-mini-2507",
          "voxtral-mini-latest",
        ],
        "mistral",
        "transcription"
      )
    ).toEqual([
      "voxtral-mini-latest",
      "voxtral-mini-2507",
      "voxtral-small-2507",
    ]);
  });
});
