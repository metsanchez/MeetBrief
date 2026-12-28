import type { DiscoveredLocalServer } from "../types";
import { normalizeProviderId, resolveProviderEndpoints } from "./providers";

const DEFAULT_TIMEOUT_MS = 1500;
const MODEL_FETCH_TIMEOUT_MS = 8000;

function normalizeModels(values: unknown[]): string[] {
  const unique = new Set<string>();
  for (const value of values) {
    if (typeof value === "string") {
      const trimmed = value.trim();
      if (trimmed) unique.add(trimmed);
    }
  }
  return Array.from(unique).sort((a, b) => a.localeCompare(b));
}

function extractOpenAIModelIds(payload: unknown): string[] {
  if (!payload || typeof payload !== "object") return [];
  const data = (payload as { data?: unknown }).data;
  if (!Array.isArray(data)) return [];
  return normalizeModels(
    data.map((entry) =>
      entry && typeof entry === "object"
        ? (entry as { id?: unknown }).id
        : entry
    )
  );
}

function extractOllamaModelNames(payload: unknown): string[] {
  if (!payload || typeof payload !== "object") return [];
  const models = (payload as { models?: unknown }).models;
  if (!Array.isArray(models)) return [];
  return normalizeModels(
    models.map((entry) =>
      entry && typeof entry === "object"
        ? (entry as { name?: unknown; model?: unknown }).name ??
          (entry as { model?: unknown }).model
        : entry
    )
  );
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit | undefined,
  fetchImpl: typeof fetch,
  timeoutMs: number
): Promise<Response | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetchImpl(url, {
      ...init,
      signal: controller.signal,
    });
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function probeOpenAIModels(
  url: string,
  fetchImpl: typeof fetch,
  timeoutMs: number
): Promise<string[] | null> {
  const response = await fetchWithTimeout(
    url,
    { method: "GET", headers: { Accept: "application/json" } },
    fetchImpl,
    timeoutMs
  );
  if (!response || !response.ok) return null;
  try {
    const json = await response.json();
    return extractOpenAIModelIds(json);
  } catch {
    return [];
  }
}

async function probeOllama(
  fetchImpl: typeof fetch,
  timeoutMs: number
): Promise<DiscoveredLocalServer | null> {
  const tagsRes = await fetchWithTimeout(
    "http://localhost:11434/api/tags",
    { method: "GET", headers: { Accept: "application/json" } },
    fetchImpl,
    timeoutMs
  );

  if (tagsRes && tagsRes.ok) {
    let models: string[] = [];
    try {
      const json = await tagsRes.json();
      models = extractOllamaModelNames(json);
    } catch {
      models = [];
    }
    return {
      id: "ollama",
      providerId: "ollama",
      name: "Ollama",
      baseUrl: "http://localhost:11434/v1",
      kind: "chat",
      models,
    };
  }

  const fallbackModels = await probeOpenAIModels(
    "http://localhost:11434/v1/models",
    fetchImpl,
    timeoutMs
  );
  if (fallbackModels === null) return null;

  return {
    id: "ollama",
    providerId: "ollama",
    name: "Ollama",
    baseUrl: "http://localhost:11434/v1",
    kind: "chat",
    models: fallbackModels,
  };
}

async function probeStandardLocalServer(
  target: {
    id: string;
    providerId: string;
    name: string;
    baseUrl: string;
    kind: DiscoveredLocalServer["kind"];
  },
  fetchImpl: typeof fetch,
  timeoutMs: number
): Promise<DiscoveredLocalServer | null> {
  const models = await probeOpenAIModels(
    `${target.baseUrl}/models`,
    fetchImpl,
    timeoutMs
  );
  if (models === null) return null;
  return {
    ...target,
    models,
  };
}

async function probeLocalWhisper(
  fetchImpl: typeof fetch,
  timeoutMs: number
): Promise<DiscoveredLocalServer | null> {
  const models = await probeOpenAIModels(
    "http://localhost:8000/v1/models",
    fetchImpl,
    timeoutMs
  );
  if (models !== null) {
    return {
      id: "local-whisper",
      providerId: "local-whisper",
      name: "Yerel Whisper / Speaches",
      baseUrl: "http://localhost:8000/v1",
      kind: "transcription",
      models,
    };
  }

  const healthRes = await fetchWithTimeout(
    "http://localhost:8000/health",
    { method: "GET" },
    fetchImpl,
    timeoutMs
  );
  if (!healthRes || !healthRes.ok) return null;

  return {
    id: "local-whisper",
    providerId: "local-whisper",
    name: "Yerel Whisper / Speaches",
    baseUrl: "http://localhost:8000/v1",
    kind: "transcription",
    models: [],
  };
}

export async function scanLocalAiServers(
  fetchImpl: typeof fetch = fetch,
  timeoutMs = DEFAULT_TIMEOUT_MS
): Promise<DiscoveredLocalServer[]> {
  const results = await Promise.all([
    probeOllama(fetchImpl, timeoutMs),
    probeStandardLocalServer(
      {
        id: "lm-studio",
        providerId: "lm-studio",
        name: "LM Studio",
        baseUrl: "http://localhost:1234/v1",
        kind: "chat",
      },
      fetchImpl,
      timeoutMs
    ),
    probeStandardLocalServer(
      {
        id: "llama-cpp-9931",
        providerId: "llama-cpp",
        name: "llama.cpp",
        baseUrl: "http://localhost:9931/v1",
        kind: "chat",
      },
      fetchImpl,
      timeoutMs
    ),
    probeStandardLocalServer(
      {
        id: "llama-cpp-8080",
        providerId: "llama-cpp",
        name: "llama.cpp",
        baseUrl: "http://localhost:8080/v1",
        kind: "chat",
      },
      fetchImpl,
      timeoutMs
    ),
    probeStandardLocalServer(
      {
        id: "jan",
        providerId: "jan",
        name: "Jan",
        baseUrl: "http://localhost:1337/v1",
        kind: "chat",
      },
      fetchImpl,
      timeoutMs
    ),
    probeLocalWhisper(fetchImpl, timeoutMs),
  ]);

  return results.filter((server): server is DiscoveredLocalServer => server !== null);
}

function stripTrailingSlash(url: string): string {
  return url.replace(/\/+$/, "");
}

function deriveModelsUrl(chatUrl: string, adapter: string): string {
  if (adapter === "anthropic-messages") {
    const base = stripTrailingSlash(chatUrl).replace(/\/v1\/messages$/, "");
    return `${stripTrailingSlash(base || "https://api.anthropic.com")}/v1/models`;
  }
  if (chatUrl.includes("/chat/completions")) {
    return chatUrl.replace("/chat/completions", "/models");
  }
  return `${stripTrailingSlash(chatUrl)}/models`;
}

export async function fetchProviderModels(
  config: {
    providerId?: string;
    apiKey: string;
    apiBaseUrl?: string;
    azureApiVersion?: string;
  },
  fetchImpl: typeof fetch = fetch
): Promise<string[]> {
  try {
    if (config.providerId === "ollama") {
      const rawBase = stripTrailingSlash(
        config.apiBaseUrl?.trim() || "http://localhost:11434/v1"
      );
      const root = rawBase.replace(/\/v1(?:\/.*)?$/, "");
      const headers: Record<string, string> = { Accept: "application/json" };
      if (config.apiKey.trim()) {
        headers.Authorization = `Bearer ${config.apiKey.trim()}`;
      }

      const tagsRes = await fetchWithTimeout(
        `${root}/api/tags`,
        { method: "GET", headers },
        fetchImpl,
        MODEL_FETCH_TIMEOUT_MS
      );
      if (tagsRes && tagsRes.ok) {
        try {
          const json = await tagsRes.json();
          const names = extractOllamaModelNames(json);
          if (names.length > 0) return names;
        } catch {
          // fall through to /v1/models
        }
      }

      const v1Res = await fetchWithTimeout(
        `${root}/v1/models`,
        { method: "GET", headers },
        fetchImpl,
        MODEL_FETCH_TIMEOUT_MS
      );
      if (!v1Res || !v1Res.ok) return [];
      const v1Json = await v1Res.json();
      return extractOpenAIModelIds(v1Json);
    }

    const resolved = resolveProviderEndpoints({
      providerId: normalizeProviderId(config.providerId),
      apiKey: config.apiKey,
      apiBaseUrl: config.apiBaseUrl,
      azureApiVersion: config.azureApiVersion,
    });

    const modelsUrl = deriveModelsUrl(resolved.chatUrl, resolved.adapter);
    const response = await fetchWithTimeout(
      modelsUrl,
      {
        method: "GET",
        headers: {
          ...resolved.headers,
          Accept: "application/json",
        },
      },
      fetchImpl,
      MODEL_FETCH_TIMEOUT_MS
    );
    if (!response || !response.ok) return [];

    const json = await response.json();
    const ids = extractOpenAIModelIds(json);
    if (ids.length > 0) return ids;
    return extractOllamaModelNames(json);
  } catch {
    return [];
  }
}
