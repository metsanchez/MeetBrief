import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  applyProviderSelection,
  applyTranscriptionProviderSelection,
  createClientFromSettings,
  getSuggestedModels,
  isChatProviderReady,
  isTranscriptionProviderReady,
  listChatProviders,
  listProvidersForSettings,
  listTranscriptionProviders,
  previewResolvedSettings,
  testSettingsConnection,
  validateProviderSettings,
  validateTranscriptionSettings,
} from "../../src/services/settingsApi";

const mockFetch = vi.fn();

describe("Settings API yüzeyi", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("sağlayıcı listesini featured önce döner", () => {
    const list = listProvidersForSettings();
    expect(list.length).toBeGreaterThanOrEqual(6);
    expect(list[0].featured).toBe(true);
    expect(list.some((p) => p.id === "openai")).toBe(true);
    expect(list.some((p) => p.id === "anthropic")).toBe(true);
  });

  it("sağlayıcı seçiminde model/baseUrl preset'ten gelir (hardcode yok)", () => {
    const next = applyProviderSelection(
      {
        apiKey: "k",
        apiBaseUrl: "https://old.example/v1",
        providerId: "openai",
        chatModel: "old-model",
      },
      "anthropic"
    );

    expect(next.providerId).toBe("anthropic");
    expect(next.apiBaseUrl).toBe("https://api.anthropic.com");
    expect(next.chatModel).toBe("claude-sonnet-5-6");
    expect(next.transcriptionModel).toBeUndefined();
  });

  it("önerilen modelleri sağlayıcıya göre döner", () => {
    const openai = getSuggestedModels("openai");
    expect(openai.chat).toBe("gpt-6.2-sol");
    expect(openai.transcription).toBe("gpt-4o-transcribe");
    expect(openai.supportsTranscription).toBe(true);

    const anthropic = getSuggestedModels("anthropic");
    expect(anthropic.supportsTranscription).toBe(false);
    expect(anthropic.transcription).toBeUndefined();
  });

  it("boş API key ve custom URL için anlaşılır hata verir", () => {
    const emptyKey = validateProviderSettings({
      apiKey: "  ",
      apiBaseUrl: "https://api.openai.com/v1",
      providerId: "openai",
    });
    expect(emptyKey.ok).toBe(false);
    expect(emptyKey.errors.apiKey).toMatch(/API anahtarı/i);

    const customNoUrl = validateProviderSettings({
      apiKey: "sk",
      apiBaseUrl: "",
      providerId: "custom-openai",
    });
    expect(customNoUrl.ok).toBe(false);
    expect(customNoUrl.errors.apiBaseUrl).toMatch(/API adresi/i);
  });

  it("uses the same Turkish field names as the Settings screen", () => {
    const emptyKey = validateProviderSettings({
      apiKey: "  ",
      apiBaseUrl: "https://api.openai.com/v1",
      providerId: "openai",
    });
    expect(emptyKey.errors.apiKey).toBe("API anahtarı boş bırakılamaz");

    const customNoUrl = validateProviderSettings({
      apiKey: "sk",
      apiBaseUrl: "",
      providerId: "custom-openai",
    });
    expect(customNoUrl.errors.apiBaseUrl).toBe("API adresi boş bırakılamaz");

    const emptyModel = validateProviderSettings({
      apiKey: "",
      apiBaseUrl: "http://127.0.0.1:11434/v1",
      providerId: "ollama",
      chatModel: "",
    });
    expect(emptyModel.errors.chatModel).toBe("Sohbet modeli gerekli");

    const tx = validateTranscriptionSettings({
      apiKey: "sk",
      apiBaseUrl: "https://api.openai.com/v1",
      providerId: "openai",
      chatModel: "saved-chat-model",
      transcriptionModel: "",
      notesDir: "/notes",
      recordingsDir: "/recordings",
      useLoopback: true,
      liveTranscription: true,
      useSeparateTranscriptionProvider: true,
      transcriptionProviderId: "openai",
      transcriptionApiKey: "",
      transcriptionApiBaseUrl: "https://api.openai.com/v1",
    });
    expect(tx.errors.transcriptionApiKey).toBe(
      "Transkripsiyon API anahtarı boş bırakılamaz"
    );
    expect(
      [
        emptyKey.errors.apiKey,
        customNoUrl.errors.apiBaseUrl,
        emptyModel.errors.chatModel,
        tx.errors.transcriptionApiKey,
      ].join(" ")
    ).not.toMatch(/[âÂîÎûÛ]/);
  });

  it("bağlantı testi auth hatasını Türkçe mesajla döner", async () => {
    mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 401,
      text: async () => "invalid api key",
    });

    const result = await testSettingsConnection(
      {
        apiKey: "bad",
        apiBaseUrl: "https://api.openai.com/v1",
        providerId: "openai",
      },
      mockFetch as unknown as typeof fetch
    );

    expect(result.ok).toBe(false);
    expect(result.message).toMatch(/Kimlik doğrulama/i);
  });

  it("createClientFromSettings provider-agnostic client üretir", () => {
    const client = createClientFromSettings({
      apiKey: "sk",
      apiBaseUrl: "https://api.openai.com/v1",
      providerId: "openai",
      chatModel: "gpt-4o-mini",
    });

    expect(client.defaultChatModel).toBe("gpt-4o-mini");
    expect(client.resolved.preset.id).toBe("openai");
  });

  it("transkripsiyon modeli yoksa hardcode fallback kullanmaz", async () => {
    const client = createClientFromSettings({
      apiKey: "ant",
      apiBaseUrl: "https://api.anthropic.com",
      providerId: "anthropic",
    });

    await expect(
      client.transcribeAudio(new Uint8Array([1, 2, 3]))
    ).rejects.toThrow(/Transkripsiyon/i);
  });

  it("previewResolvedSettings chat endpointini çözer", () => {
    const resolved = previewResolvedSettings({
      apiKey: "sk",
      apiBaseUrl: "",
      providerId: "openai",
    });
    expect(resolved.chatUrl).toBe(
      "https://api.openai.com/v1/chat/completions"
    );
    expect(resolved.chatModel).toBe("gpt-6.2-sol");
  });

  it("local Ollama ve Local Whisper API anahtarı olmadan geçerli ve hazır sayılır", () => {
    expect(
      validateProviderSettings({
        apiKey: "",
        apiBaseUrl: "http://localhost:11434/v1",
        providerId: "ollama",
        chatModel: "llama3.1:8b",
      }).ok
    ).toBe(true);
    expect(
      validateProviderSettings({
        apiKey: "",
        apiBaseUrl: "http://localhost:11434/v1",
        providerId: "ollama",
      }).ok
    ).toBe(false);

    const cfg = applyTranscriptionProviderSelection(
      {
        apiKey: "",
        apiBaseUrl: "http://localhost:11434/v1",
        providerId: "ollama",
        chatModel: "llama3.1:8b",
        notesDir: "",
        recordingsDir: "",
        useLoopback: true,
        liveTranscription: false,
        useSeparateTranscriptionProvider: true,
      },
      "local-whisper"
    );

    expect(cfg.transcriptionProviderId).toBe("local-whisper");
    expect(cfg.transcriptionApiBaseUrl).toBe("http://localhost:8000/v1");
    expect(cfg.transcriptionModel).toBe("");
    expect(validateTranscriptionSettings(cfg).ok).toBe(false);
    expect(
      validateTranscriptionSettings({
        ...cfg,
        transcriptionModel: "whisper-small",
      }).ok
    ).toBe(true);
    expect(isChatProviderReady(cfg)).toBe(true);
    expect(isTranscriptionProviderReady(cfg)).toBe(true);

    expect(listChatProviders().some((p) => p.id === "local-whisper")).toBe(false);
    expect(listTranscriptionProviders().some((p) => p.id === "anthropic")).toBe(false);
  });
});
