import { DEFAULT_PROVIDER_ID, PROVIDER_PRESETS } from "./presets";
import { resolveDefaultFetch } from "../localDiscovery";
import type {
  ConnectionTestResult,
  ProviderId,
  ProviderPreset,
  ProviderRuntimeConfig,
  ResolvedProviderEndpoints,
} from "./types";

const PRESET_BY_ID = new Map<ProviderId, ProviderPreset>(
  PROVIDER_PRESETS.map((p) => [p.id, p])
);

/** FE Settings: tüm preset'ler (featured önce). */
export function listProviderPresets(): ProviderPreset[] {
  return [...PROVIDER_PRESETS].sort((a, b) => {
    if (a.featured === b.featured) return 0;
    return a.featured ? -1 : 1;
  });
}

export function getProviderPreset(id: string): ProviderPreset | undefined {
  return PRESET_BY_ID.get(id as ProviderId);
}

export function isProviderId(value: string): value is ProviderId {
  return PRESET_BY_ID.has(value as ProviderId);
}

export function normalizeProviderId(
  id: string | undefined | null
): ProviderId {
  if (id && isProviderId(id)) return id;
  return DEFAULT_PROVIDER_ID;
}

function stripTrailingSlash(url: string): string {
  return url.replace(/\/+$/, "");
}

function joinUrl(base: string, path: string): string {
  const b = stripTrailingSlash(base);
  const p = path.startsWith("/") ? path : `/${path}`;
  return `${b}${p}`;
}

function deriveTranscriptionFromChatUrl(chatUrl: string): string {
  if (chatUrl.includes("/chat/completions")) {
    return chatUrl.replace("/chat/completions", "/audio/transcriptions");
  }
  return joinUrl(chatUrl, "audio/transcriptions");
}

function buildAuthHeaders(
  preset: ProviderPreset,
  apiKey: string
): Record<string, string> {
  const key = apiKey.trim();
  const extraHeaders: Record<string, string> =
    preset.id === "openrouter"
      ? {
          "HTTP-Referer": "https://github.com/metsanchez/meetbrief",
          "X-Title": "MeetBrief",
        }
      : {};

  switch (preset.auth.style) {
    case "bearer":
      return { Authorization: `Bearer ${key}`, ...extraHeaders };
    case "api-key": {
      const header = preset.auth.headerName ?? "x-api-key";
      const headers: Record<string, string> = { [header]: key, ...extraHeaders };
      if (preset.adapter === "anthropic-messages") {
        headers["anthropic-version"] = "2023-06-01";
        headers["anthropic-dangerous-direct-browser-access"] = "true";
      }
      return headers;
    }
    case "azure-api-key": {
      const header = preset.auth.headerName ?? "api-key";
      return { [header]: key, ...extraHeaders };
    }
    case "token": {
      const header = preset.auth.headerName ?? "Authorization";
      return { [header]: `Token ${key}`, ...extraHeaders };
    }
    case "raw": {
      const header = preset.auth.headerName ?? "Authorization";
      return { [header]: key, ...extraHeaders };
    }
    case "none":
      return key ? { Authorization: `Bearer ${key}`, ...extraHeaders } : extraHeaders;
    default:
      return { Authorization: `Bearer ${key}`, ...extraHeaders };
  }
}

function withApiVersion(url: string, apiVersion: string | undefined): string {
  if (!apiVersion?.trim()) return url;
  const sep = url.includes("?") ? "&" : "?";
  return `${url}${sep}api-version=${encodeURIComponent(apiVersion.trim())}`;
}

/**
 * Preset + kullanıcı ayarlarından chat/transcription URL ve header üretir.
 * Settings FE ve MLPlatformClient bunu kullanır.
 */
export function resolveProviderEndpoints(
  config: ProviderRuntimeConfig
): ResolvedProviderEndpoints {
  const preset =
    getProviderPreset(config.providerId) ??
    getProviderPreset(DEFAULT_PROVIDER_ID)!;

  const base =
    (config.apiBaseUrl?.trim() || preset.baseUrl || "").trim();
  if (!base) {
    throw new Error(
      `${preset.displayName}: Base URL gerekli. Ayarlardan API Base URL girin.`
    );
  }

  const chatModel =
    config.chatModel?.trim() || preset.defaultModels.chat;
  const transcriptionModel =
    config.transcriptionModel?.trim() ||
    preset.defaultModels.transcription ||
    null;

  let chatUrl: string;
  let transcriptionUrl: string | null = null;

  if (preset.adapter === "anthropic-messages") {
    chatUrl = base.includes("/v1/messages")
      ? stripTrailingSlash(base)
      : joinUrl(base, "/v1/messages");
    transcriptionUrl = null;
  } else if (preset.adapter === "elevenlabs-stt") {
    transcriptionUrl = base.includes("/speech-to-text")
      ? stripTrailingSlash(base)
      : joinUrl(base, "/speech-to-text");
    chatUrl = transcriptionUrl;
  } else if (preset.adapter === "deepgram-stt") {
    transcriptionUrl = base.includes("/listen")
      ? stripTrailingSlash(base)
      : joinUrl(base, "/listen");
    chatUrl = transcriptionUrl;
  } else if (preset.adapter === "assemblyai-stt") {
    transcriptionUrl = base.includes("/transcript")
      ? stripTrailingSlash(base)
      : joinUrl(base, "/transcript");
    chatUrl = transcriptionUrl;
  } else if (preset.urlMode === "chat-completions") {
    chatUrl = stripTrailingSlash(base);
    transcriptionUrl = preset.capabilities.transcription
      ? deriveTranscriptionFromChatUrl(chatUrl)
      : null;
  } else {
    // root mode
    if (base.endsWith("/chat/completions")) {
      chatUrl = stripTrailingSlash(base);
      transcriptionUrl = preset.capabilities.transcription
        ? preset.id === "gemini"
          ? chatUrl
          : deriveTranscriptionFromChatUrl(chatUrl)
        : null;
    } else {
      chatUrl = joinUrl(base, "chat/completions");
      if (preset.id === "fireworks") {
        if (stripTrailingSlash(base) === stripTrailingSlash(preset.baseUrl)) {
          const isTurbo = (transcriptionModel ?? "").toLowerCase().includes("turbo");
          transcriptionUrl = isTurbo
            ? "https://audio-turbo.us-virginia-1.direct.fireworks.ai/v1/audio/transcriptions"
            : "https://audio-prod.us-virginia-1.direct.fireworks.ai/v1/audio/transcriptions";
        } else {
          transcriptionUrl = joinUrl(base, "audio/transcriptions");
        }
      } else {
        transcriptionUrl = preset.capabilities.transcription
          ? preset.id === "gemini"
            ? chatUrl
            : joinUrl(base, "audio/transcriptions")
          : null;
      }
    }
  }

  if (preset.requiresApiVersion) {
    const version = config.azureApiVersion?.trim() || "2024-06-01";
    chatUrl = withApiVersion(chatUrl, version);
    if (transcriptionUrl) {
      transcriptionUrl = withApiVersion(transcriptionUrl, version);
    }
  }

  return {
    preset,
    chatUrl,
    transcriptionUrl,
    headers: buildAuthHeaders(preset, config.apiKey),
    chatModel,
    transcriptionModel,
    adapter: preset.adapter,
  };
}

/** Anlaşılır HTTP / ağ hata mesajı. */
export function formatProviderError(
  context: string,
  error: unknown,
  statusCode?: number,
  body?: string
): string {
  if (statusCode !== undefined) {
    const snippet = (body ?? "").slice(0, 280).trim();
    if (statusCode === 401 || statusCode === 403) {
      return `${context}: Kimlik doğrulama başarısız (${statusCode}). API anahtarını ve sağlayıcıyı kontrol edin.${snippet ? ` — ${snippet}` : ""}`;
    }
    if (statusCode === 404) {
      const lower = snippet.toLowerCase();
      const isModelIssue =
        lower.includes("model") &&
        (lower.includes("no longer available") ||
          lower.includes("not found") ||
          lower.includes("does not exist") ||
          lower.includes("deprecated") ||
          lower.includes("not supported"));
      if (isModelIssue) {
        return `${context}: Seçili model bulunamadı veya kullanımdan kaldırıldı (404). Ayarlar'dan kullanılabilir bir model seçin.${snippet ? ` — ${snippet}` : ""}`;
      }
      return `${context}: Endpoint bulunamadı (404). Base URL / deployment yolunu kontrol edin.${snippet ? ` — ${snippet}` : ""}`;
    }
    if (statusCode === 429) {
      return `${context}: İstek limiti aşıldı (429). Bir süre sonra yeniden deneyin.`;
    }
    return `${context}: API hatası ${statusCode}${snippet ? ` — ${snippet}` : ""}`;
  }

  const err = error as { name?: string; message?: string };
  if (err?.name === "AbortError") {
    return `${context}: Zaman aşımı. Ağ veya sağlayıcı yanıt vermedi.`;
  }
  if (
    err?.message === "Load failed" ||
    err?.message === "Failed to fetch" ||
    err?.message?.includes("NetworkError")
  ) {
    return `${context}: Ağ bağlantısı kurulamadı. İnternet bağlantınızı ve Base URL'i kontrol edin.`;
  }
  return `${context}: ${err?.message ?? String(error)}`;
}

/**
 * Hafif bağlantı testi — modeller listesi veya küçük HEAD/GET.
 * OpenAI-compatible: GET {root}/models
 * Anthropic: GET /v1/models
 */
export async function testProviderConnection(
  config: ProviderRuntimeConfig,
  fetchImpl?: typeof fetch
): Promise<ConnectionTestResult> {
  const effectiveFetch = resolveDefaultFetch(fetchImpl);
  const preset =
    getProviderPreset(config.providerId) ??
    getProviderPreset(DEFAULT_PROVIDER_ID)!;

  if (preset.auth.style !== "none" && !config.apiKey?.trim()) {
    return { ok: false, message: "API anahtarı boş." };
  }

  let resolved: ResolvedProviderEndpoints;
  try {
    resolved = resolveProviderEndpoints(config);
  } catch (e) {
    return { ok: false, message: (e as Error).message };
  }

  const probeUrl = deriveProbeUrl(resolved);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15_000);

  try {
    let response = await effectiveFetch(probeUrl, {
      method: "GET",
      headers: {
        ...resolved.headers,
        Accept: "application/json",
      },
      signal: controller.signal,
    });

    // Older Ollama builds or custom paths may expose /api/tags even when /v1/models returns 404.
    if (!response.ok && resolved.preset.id === "ollama") {
      const ollamaRoot = probeUrl.replace(/\/v1\/models\/?$/, "");
      if (ollamaRoot && ollamaRoot !== probeUrl) {
        try {
          const tagsResp = await effectiveFetch(`${ollamaRoot}/api/tags`, {
            method: "GET",
            headers: {
              ...resolved.headers,
              Accept: "application/json",
            },
            signal: controller.signal,
          });
          if (tagsResp.ok) {
            response = tagsResp;
          }
        } catch {
          // keep original response
        }
      }
    }

    clearTimeout(timer);

    if (response.ok) {
      return {
        ok: true,
        message: `${resolved.preset.displayName} bağlantısı başarılı.`,
        statusCode: response.status,
      };
    }

    // Bazı gateway'ler /models desteklemez; 404/405'te chat URL varlığı yeterli sayılmaz —
    // yine de kullanıcıya net mesaj ver.
    const body = await response.text().catch(() => "");
    if (response.status === 401 || response.status === 403) {
      return {
        ok: false,
        message: formatProviderError(
          "Bağlantı testi",
          null,
          response.status,
          body
        ),
        statusCode: response.status,
      };
    }

    // 404/405 on /models for local servers or custom gateways → soft success
    if (
      (response.status === 404 || response.status === 405) &&
      resolved.preset.isLocal
    ) {
      return {
        ok: true,
        message:
          "Yerel sunucuya erişildi (/models uç noktası yok); kayıt ile doğrulayın.",
        statusCode: response.status,
      };
    }

    if (
      (response.status === 404 || response.status === 405) &&
      resolved.preset.id === "custom-openai"
    ) {
      return {
        ok: true,
        message:
          "Özel gateway /models döndürmüyor; kimlik bilgisi gönderildi. Chat ile doğrulayın.",
        statusCode: response.status,
      };
    }

    return {
      ok: false,
      message: formatProviderError(
        "Bağlantı testi",
        null,
        response.status,
        body
      ),
      statusCode: response.status,
    };
  } catch (error) {
    clearTimeout(timer);
    return {
      ok: false,
      message: formatProviderError("Bağlantı testi", error),
    };
  }
}

function deriveProbeUrl(resolved: ResolvedProviderEndpoints): string {
  if (resolved.adapter === "anthropic-messages") {
    const base = resolved.chatUrl.replace(/\/v1\/messages\/?$/, "");
    return joinUrl(base || "https://api.anthropic.com", "/v1/models");
  }
  if (resolved.adapter === "elevenlabs-stt") {
    const base = (resolved.transcriptionUrl ?? resolved.chatUrl).replace(
      /\/speech-to-text\/?$/,
      ""
    );
    return joinUrl(base || "https://api.elevenlabs.io/v1", "/user");
  }
  if (resolved.adapter === "deepgram-stt") {
    const base = (resolved.transcriptionUrl ?? resolved.chatUrl).replace(
      /\/listen\/?$/,
      ""
    );
    return joinUrl(base || "https://api.deepgram.com/v1", "/projects");
  }
  if (resolved.adapter === "assemblyai-stt") {
    const base = (resolved.transcriptionUrl ?? resolved.chatUrl).replace(
      /\/transcript\/?$/,
      ""
    );
    return joinUrl(base || "https://api.assemblyai.com/v2", "/transcript?limit=1");
  }

  // chatUrl .../chat/completions(?api-version=...) → .../models(?api-version=...)
  if (resolved.chatUrl.includes("/chat/completions")) {
    return resolved.chatUrl.replace("/chat/completions", "/models");
  }
  return joinUrl(resolved.chatUrl, "models");
}

/** AppConfig benzeri nesneden runtime config çıkarır. */
export function runtimeConfigFromApp(config: {
  apiKey: string;
  apiBaseUrl?: string;
  providerId?: string;
  chatModel?: string;
  transcriptionModel?: string;
  azureApiVersion?: string;
}): ProviderRuntimeConfig {
  return {
    providerId: normalizeProviderId(config.providerId),
    apiKey: config.apiKey,
    apiBaseUrl: config.apiBaseUrl,
    chatModel: config.chatModel,
    transcriptionModel: config.transcriptionModel,
    azureApiVersion: config.azureApiVersion,
  };
}
