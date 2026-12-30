import { invoke } from "@tauri-apps/api/core";
import type { DiscoveredLocalServer } from "../types";
import { normalizeProviderId, resolveProviderEndpoints } from "./providers";

const DEFAULT_TIMEOUT_MS = 2500;
const MODEL_FETCH_TIMEOUT_MS = 8000;

interface LocalHttpResponse {
  status: number;
  headers: Record<string, string>;
  body: string;
}

export interface ScanLocalServersOptions {
  customOllamaHost?: string;
}

export function isTauriRuntime(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof (window as unknown as Record<string, unknown>).__TAURI_INTERNALS__ !==
      "undefined"
  );
}

export function isLoopbackUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "http:") return false;
    const host = parsed.hostname.toLowerCase();
    return (
      host === "localhost" ||
      host === "127.0.0.1" ||
      host === "::1" ||
      host === "[::1]" ||
      /^127\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(host)
    );
  } catch {
    return false;
  }
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

async function blobToBytes(blob: Blob): Promise<Uint8Array> {
  if (typeof blob.arrayBuffer === "function") {
    return new Uint8Array(await blob.arrayBuffer());
  }
  return new Promise<Uint8Array>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (reader.result instanceof ArrayBuffer) {
        resolve(new Uint8Array(reader.result));
      } else {
        resolve(new Uint8Array(0));
      }
    };
    reader.onerror = () => reject(reader.error ?? new Error("Blob read failed"));
    reader.readAsArrayBuffer(blob);
  });
}

async function serializeFormData(
  formData: FormData
): Promise<{ contentType: string; bytes: Uint8Array }> {
  const boundary = `----MeetBriefBoundary${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
  const encoder = new TextEncoder();
  const chunks: Uint8Array[] = [];

  for (const [key, value] of formData.entries()) {
    const safeKey = key.replace(/"/g, "%22");
    if (typeof value === "string") {
      chunks.push(
        encoder.encode(
          `--${boundary}\r\nContent-Disposition: form-data; name="${safeKey}"\r\n\r\n${value}\r\n`
        )
      );
    } else {
      const filename =
        ("name" in value && typeof value.name === "string" && value.name) ||
        "blob";
      const safeName = filename.replace(/"/g, "%22");
      const contentType = value.type || "application/octet-stream";
      chunks.push(
        encoder.encode(
          `--${boundary}\r\nContent-Disposition: form-data; name="${safeKey}"; filename="${safeName}"\r\nContent-Type: ${contentType}\r\n\r\n`
        )
      );
      const fileBytes = await blobToBytes(value);
      chunks.push(fileBytes);
      chunks.push(encoder.encode("\r\n"));
    }
  }

  chunks.push(encoder.encode(`--${boundary}--\r\n`));

  const totalLength = chunks.reduce((sum, c) => sum + c.byteLength, 0);
  const merged = new Uint8Array(totalLength);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }

  return {
    contentType: `multipart/form-data; boundary=${boundary}`,
    bytes: merged,
  };
}

function normalizeRequestHeaders(
  headersInit: HeadersInit | undefined
): Record<string, string> {
  const out: Record<string, string> = {};
  if (!headersInit) return out;
  if (headersInit instanceof Headers) {
    headersInit.forEach((value, key) => {
      out[key] = value;
    });
    return out;
  }
  if (Array.isArray(headersInit)) {
    for (const [key, value] of headersInit) {
      out[key] = value;
    }
    return out;
  }
  for (const [key, value] of Object.entries(headersInit)) {
    if (value !== undefined) {
      out[key] = String(value);
    }
  }
  return out;
}

function buildSyntheticResponse(payload: LocalHttpResponse): Response {
  const encoded = new TextEncoder().encode(payload.body);
  const headers = new Headers(payload.headers);
  const bodyStream =
    typeof ReadableStream !== "undefined"
      ? new ReadableStream<Uint8Array>({
          start(controller) {
            if (encoded.byteLength > 0) {
              controller.enqueue(encoded);
            }
            controller.close();
          },
        })
      : ({
          getReader() {
            let done = false;
            return {
              read: async () => {
                if (done) return { done: true, value: undefined };
                done = true;
                return { done: false, value: encoded };
              },
              releaseLock() {},
            };
          },
        } as unknown as ReadableStream<Uint8Array>);

  return {
    ok: payload.status >= 200 && payload.status < 300,
    status: payload.status,
    statusText: "",
    headers,
    body: bodyStream,
    text: async () => payload.body,
    json: async () => JSON.parse(payload.body),
  } as unknown as Response;
}

/**
 * Returns a fetch implementation that routes localhost/loopback HTTP requests
 * through Rust's `local_http_request` command inside Tauri to eliminate WebView2
 * Origin/CORS 403 rejections (e.g., Ollama rejecting `Origin: http://tauri.localhost`).
 */
export function createTauriLoopbackFetch(
  fallbackFetch: typeof fetch = fetch
): typeof fetch {
  return (async (
    input: RequestInfo | URL,
    init?: RequestInit
  ): Promise<Response> => {
    const url =
      typeof input === "string"
        ? input
        : input instanceof URL
          ? input.toString()
          : input.url;

    if (!isLoopbackUrl(url)) {
      return fallbackFetch(input, init);
    }

    if (init?.signal?.aborted) {
      const err = new Error("Aborted");
      err.name = "AbortError";
      throw err;
    }

    const method = (init?.method || "GET").toUpperCase();
    const headers = normalizeRequestHeaders(init?.headers);
    let body: string | undefined;
    let bodyBase64: string | undefined;

    if (typeof init?.body === "string") {
      body = init.body;
    } else if (typeof FormData !== "undefined" && init?.body instanceof FormData) {
      const serialized = await serializeFormData(init.body);
      headers["Content-Type"] = serialized.contentType;
      bodyBase64 = bytesToBase64(serialized.bytes);
    } else if (init?.body instanceof Uint8Array) {
      bodyBase64 = bytesToBase64(init.body);
    } else if (init?.body instanceof ArrayBuffer) {
      bodyBase64 = bytesToBase64(new Uint8Array(init.body));
    } else if (typeof Blob !== "undefined" && init?.body instanceof Blob) {
      bodyBase64 = bytesToBase64(await blobToBytes(init.body));
    }

    const invokePromise = invoke<LocalHttpResponse>("local_http_request", {
      request: {
        url,
        method,
        headers,
        body,
        bodyBase64,
        timeoutMs: 300_000,
      },
    });

    const responsePayload = init?.signal
      ? await new Promise<LocalHttpResponse>((resolve, reject) => {
          const onAbort = () => {
            const err = new Error("Aborted");
            err.name = "AbortError";
            reject(err);
          };
          init.signal!.addEventListener("abort", onAbort, { once: true });
          invokePromise.then(
            (res) => {
              init.signal?.removeEventListener("abort", onAbort);
              resolve(res);
            },
            (err) => {
              init.signal?.removeEventListener("abort", onAbort);
              reject(err);
            }
          );
        })
      : await invokePromise;

    return buildSyntheticResponse(responsePayload);
  }) as typeof fetch;
}

export function resolveDefaultFetch(explicitFetch?: typeof fetch): typeof fetch {
  if (explicitFetch) return explicitFetch;
  if (isTauriRuntime()) {
    return createTauriLoopbackFetch(globalThis.fetch);
  }
  return globalThis.fetch;
}

function normalizeModels(values: unknown[], stripModelsPrefix = false): string[] {
  const unique = new Set<string>();
  for (const value of values) {
    if (typeof value === "string") {
      const normalized = stripModelsPrefix
        ? normalizeProviderModelId(value, "gemini")
        : value.trim();
      if (normalized) unique.add(normalized);
    }
  }
  return Array.from(unique).sort((a, b) => a.localeCompare(b));
}

export function normalizeProviderModelId(
  rawId: string,
  providerId?: string
): string {
  const trimmed = rawId.trim();
  if (!trimmed) return "";
  if (
    (providerId === "gemini" || trimmed.startsWith("models/")) &&
    trimmed.startsWith("models/")
  ) {
    return trimmed.slice("models/".length).trim();
  }
  return trimmed;
}

const NON_CHAT_MODEL_RE =
  /(?:^|[-_/:.])(embedding|text-embedding|imagen|veo|aqa|tts|whisper|transcribe|moderation|omni-moderation|dall-e|rerank|babbage|davinci)(?:$|[-_/:.])|realtime/i;

const TRANSCRIPTION_MODEL_RE =
  /(transcribe|whisper|voxtral|large-v3-turbo|large-v3|distil-whisper)/i;

const LOCAL_STT_FALLBACK_RE = /(medium|small|base|tiny)/i;

function extractVersionScore(id: string): number {
  // Support both dot (3.8, 6.2) and hyphen (5-6) minor versions while ignoring 8-digit dates
  const m = id.match(/(\d+)(?:[.-](\d{1,2})(?!\d))?/);
  if (!m) return 0;
  const major = Number(m[1] || 0);
  const minor = Number(m[2] || 0);
  return major * 100 + minor;
}

function scoreGeminiModel(id: string): number {
  const lower = id.toLowerCase();
  let score = extractVersionScore(lower) * 10;
  if (!lower.startsWith("gemini-")) score -= 10000;
  if (lower.startsWith("gemini-4")) score += 120;
  if (lower === "gemini-3.8-flash") score += 90;
  if (lower.includes("flash-lite")) score += 20;
  else if (lower.includes("flash")) score += 50;
  else if (lower.includes("pro")) score += 35;
  if (/(preview|exp|experimental)/i.test(lower)) score -= 8;
  if (/(thinking|audio|image|vision|learnlm)/i.test(lower)) score -= 12;
  return score;
}

function scoreOpenAiChatModel(id: string): number {
  const lower = id.toLowerCase();
  if (lower === "gpt-6.2-sol") return 1400;
  if (lower === "gpt-6.3-astra") return 1390;
  if (lower === "gpt-6-luna") return 1360;
  if (/^gpt-6(?:[-.]|$)/.test(lower)) {
    const ver = extractVersionScore(lower);
    const penalty = /(mini|nano|codex|audio)/i.test(lower) ? 100 : 0;
    return 1200 + ver - penalty;
  }
  if (lower === "gpt-5") return 990;
  if (/^gpt-5(?:[-.]|$)/.test(lower) && !/(mini|nano|codex)/i.test(lower)) return 960;
  if (lower === "gpt-4.1") return 950;
  if (/^gpt-4\.1(?:[-.]|$)/.test(lower) && !/(mini|nano)/i.test(lower)) return 940;
  if (lower === "gpt-4o") return 930;
  if (/^gpt-4o(?:[-.]|$)/.test(lower) && !/(mini|audio)/i.test(lower)) return 920;
  if (/^gpt-5-mini/.test(lower)) return 860;
  if (/^gpt-4o-mini/.test(lower)) return 850;
  if (/^gpt-4\.1-mini/.test(lower)) return 840;
  return extractVersionScore(lower);
}

function scoreAnthropicChatModel(id: string): number {
  const lower = id.toLowerCase();
  const ver = extractVersionScore(lower);
  if (lower === "claude-sonnet-5-6") return 1400;
  if (lower === "claude-opus-5-6") return 1350;
  if (lower === "claude-fable-5-2") return 1300;
  if (lower.includes("sonnet")) return 600 + ver;
  if (lower.includes("opus")) return 520 + ver;
  if (lower.includes("fable")) return 480 + ver;
  if (lower.includes("haiku")) return 350 + ver;
  return ver;
}

function scoreGroqChatModel(id: string): number {
  const lower = id.toLowerCase();
  if (lower === "openai/gpt-oss-120b") return 1100;
  if (lower.includes("gpt-oss-120b")) return 1080;
  if (lower === "llama-3.3-70b-versatile") return 1000;
  if (lower.startsWith("llama-3.3")) return 920;
  if (lower.startsWith("llama-3")) return 860;
  if (lower.startsWith("qwen")) return 820;
  if (lower.startsWith("mixtral")) return 780;
  return 0;
}

export function filterAndRankModelsForRole(
  models: string[],
  providerId: string | undefined,
  role: "chat" | "transcription"
): string[] {
  const pid = (providerId || "").toLowerCase();
  const seen = new Set<string>();
  const cleaned: string[] = [];
  for (const raw of models) {
    const id = normalizeProviderModelId(raw, pid);
    if (id && !seen.has(id)) {
      seen.add(id);
      cleaned.push(id);
    }
  }
  if (cleaned.length === 0) return [];

  // Preserve order for local LLM servers (running models from /api/ps are already first)
  if (
    role === "chat" &&
    (pid === "ollama" || pid === "lm-studio" || pid === "llama-cpp" || pid === "jan")
  ) {
    return cleaned;
  }

  if (role === "transcription") {
    if (pid === "gemini") {
      const geminiOnly = cleaned.filter(
        (id) => id.toLowerCase().startsWith("gemini-") && !NON_CHAT_MODEL_RE.test(id)
      );
      const base = geminiOnly.length > 0 ? geminiOnly : cleaned;
      return [...base].sort((a, b) => scoreGeminiModel(b) - scoreGeminiModel(a) || a.localeCompare(b));
    }

    if (pid === "elevenlabs") {
      const rankEleven = (x: string) => {
        const l = x.toLowerCase();
        if (l === "scribe_v2") return 100;
        if (l === "scribe_v1") return 90;
        if (l.startsWith("scribe")) return 80;
        return 10;
      };
      const scribes = cleaned.filter((id) => id.toLowerCase().includes("scribe"));
      const base = scribes.length > 0 ? scribes : cleaned;
      return [...base].sort((a, b) => rankEleven(b) - rankEleven(a) || a.localeCompare(b));
    }

    if (pid === "deepgram") {
      const rankDg = (x: string) => {
        const l = x.toLowerCase();
        if (l === "nova-3") return 100;
        if (l.startsWith("nova-3")) return 95;
        if (l === "nova-2") return 85;
        if (l.startsWith("nova-2")) return 80;
        if (l.includes("whisper")) return 60;
        return 40;
      };
      return [...cleaned].sort((a, b) => rankDg(b) - rankDg(a) || a.localeCompare(b));
    }

    if (pid === "assemblyai") {
      const order = ["universal", "slam-1", "best", "nano"];
      const rankAai = (x: string) => {
        const idx = order.indexOf(x.toLowerCase());
        return idx === -1 ? 0 : 100 - idx;
      };
      return [...cleaned].sort((a, b) => rankAai(b) - rankAai(a) || a.localeCompare(b));
    }

    const sttMatches = cleaned.filter((id) => TRANSCRIPTION_MODEL_RE.test(id));
    if (sttMatches.length > 0) {
      return [...sttMatches].sort((a, b) => {
        const rank = (x: string) => {
          const l = x.toLowerCase();
          if (l === "voxtral-mini-latest") return 110;
          if (l === "voxtral-small-latest") return 106;
          if (l.startsWith("voxtral-mini")) return 103;
          if (l.startsWith("voxtral-small")) return 101;
          if (l.includes("voxtral")) return 99;
          if (l.includes("whisper-v3-turbo")) return 100;
          if (l.includes("large-v3-turbo")) return 100;
          if (l.includes("gpt-4o-transcribe")) return 95;
          if (l.includes("whisper-v3")) return 90;
          if (l.includes("large-v3")) return 90;
          if (l.includes("whisper-1")) return 85;
          if (l.includes("distil-whisper")) return 80;
          if (l.includes("whisper")) return 70;
          return 50;
        };
        return rank(b) - rank(a) || a.localeCompare(b);
      });
    }

    if (pid === "local-whisper") {
      const localMatches = cleaned.filter((id) => LOCAL_STT_FALLBACK_RE.test(id));
      if (localMatches.length > 0) return localMatches;
    }

    return cleaned;
  }

  // role === "chat"
  const filtered = cleaned.filter((id) => !NON_CHAT_MODEL_RE.test(id));
  const pool = filtered.length > 0 ? filtered : cleaned;

  if (pid === "gemini") {
    const geminiPreferred = pool.filter((id) => id.toLowerCase().startsWith("gemini-"));
    const base = geminiPreferred.length > 0 ? geminiPreferred : pool;
    return [...base].sort((a, b) => scoreGeminiModel(b) - scoreGeminiModel(a) || a.localeCompare(b));
  }
  if (pid === "openai") {
    return [...pool].sort((a, b) => scoreOpenAiChatModel(b) - scoreOpenAiChatModel(a) || a.localeCompare(b));
  }
  if (pid === "anthropic") {
    return [...pool].sort((a, b) => scoreAnthropicChatModel(b) - scoreAnthropicChatModel(a) || a.localeCompare(b));
  }
  if (pid === "groq") {
    return [...pool].sort((a, b) => scoreGroqChatModel(b) - scoreGroqChatModel(a) || a.localeCompare(b));
  }

  return pool;
}

export function pickBestModel(
  models: string[],
  providerId: string | undefined,
  role: "chat" | "transcription"
): string | undefined {
  const ranked = filterAndRankModelsForRole(models, providerId, role);
  return ranked[0];
}

function mergeRunningModelsFirst(
  running: string[],
  installed: string[]
): string[] {
  const ordered: string[] = [];
  const seen = new Set<string>();
  for (const model of [...running, ...installed]) {
    const trimmed = model.trim();
    if (trimmed && !seen.has(trimmed)) {
      seen.add(trimmed);
      ordered.push(trimmed);
    }
  }
  return ordered;
}

function extractOpenAIModelIds(payload: unknown, providerId?: string): string[] {
  if (!payload || typeof payload !== "object") return [];
  const data = (payload as { data?: unknown }).data;
  if (!Array.isArray(data)) return [];
  return normalizeModels(
    data.map((entry) =>
      entry && typeof entry === "object"
        ? (entry as { id?: unknown }).id
        : entry
    ),
    providerId === "gemini"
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

function stripTrailingSlash(url: string): string {
  return url.replace(/\/+$/, "");
}

export function normalizeOllamaRoot(raw?: string): string | null {
  const trimmed = raw?.trim();
  if (!trimmed) return null;

  let candidate = trimmed;
  if (!/^https?:\/\//i.test(candidate)) {
    candidate = candidate.startsWith(":")
      ? `http://127.0.0.1${candidate}`
      : `http://${candidate}`;
  }

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null;
    }
    const lowerHost = parsed.hostname.toLowerCase();
    if (lowerHost === "0.0.0.0" || lowerHost === "::" || lowerHost === "[::]") {
      parsed.hostname = "127.0.0.1";
    }
    const cleanPath = stripTrailingSlash(parsed.pathname).replace(
      /\/(?:v1|api\/tags|api\/ps)(?:\/.*)?$/i,
      ""
    );
    return `${parsed.protocol}//${parsed.host}${cleanPath}`;
  } catch {
    return null;
  }
}

function buildLocalhostFallbackUrls(root: string): string[] {
  const clean = stripTrailingSlash(root);
  const candidates = [clean];
  try {
    const parsed = new URL(clean);
    if (parsed.hostname.toLowerCase() === "localhost") {
      const ipv4 = new URL(clean);
      ipv4.hostname = "127.0.0.1";
      candidates.push(stripTrailingSlash(ipv4.toString()));
    } else if (parsed.hostname === "127.0.0.1") {
      const lh = new URL(clean);
      lh.hostname = "localhost";
      candidates.push(stripTrailingSlash(lh.toString()));
    }
  } catch {
    // ignore invalid URL
  }
  return Array.from(new Set(candidates));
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

async function probeOllamaRoot(
  root: string,
  fetchImpl: typeof fetch,
  timeoutMs: number
): Promise<DiscoveredLocalServer | null> {
  const cleanRoot = stripTrailingSlash(root);
  const [tagsRes, psRes] = await Promise.all([
    fetchWithTimeout(
      `${cleanRoot}/api/tags`,
      { method: "GET", headers: { Accept: "application/json" } },
      fetchImpl,
      timeoutMs
    ),
    fetchWithTimeout(
      `${cleanRoot}/api/ps`,
      { method: "GET", headers: { Accept: "application/json" } },
      fetchImpl,
      timeoutMs
    ),
  ]);

  let runningModels: string[] = [];
  if (psRes && psRes.ok) {
    try {
      const psJson = await psRes.json();
      runningModels = extractOllamaModelNames(psJson);
    } catch {
      runningModels = [];
    }
  }

  if (tagsRes && tagsRes.ok) {
    let installed: string[] = [];
    try {
      const json = await tagsRes.json();
      installed = extractOllamaModelNames(json);
    } catch {
      installed = [];
    }
    const models = mergeRunningModelsFirst(runningModels, installed);
    return {
      id: "ollama",
      providerId: "ollama",
      name: "Ollama",
      baseUrl: `${cleanRoot}/v1`,
      kind: "chat",
      models,
      ...(runningModels.length > 0 ? { runningModels } : {}),
    };
  }

  const fallbackModels = await probeOpenAIModels(
    `${cleanRoot}/v1/models`,
    fetchImpl,
    timeoutMs
  );
  if (fallbackModels !== null) {
    const models = mergeRunningModelsFirst(runningModels, fallbackModels);
    return {
      id: "ollama",
      providerId: "ollama",
      name: "Ollama",
      baseUrl: `${cleanRoot}/v1`,
      kind: "chat",
      models,
      ...(runningModels.length > 0 ? { runningModels } : {}),
    };
  }

  if (runningModels.length > 0) {
    return {
      id: "ollama",
      providerId: "ollama",
      name: "Ollama",
      baseUrl: `${cleanRoot}/v1`,
      kind: "chat",
      models: runningModels,
      runningModels,
    };
  }

  return null;
}

async function probeOllama(
  fetchImpl: typeof fetch,
  timeoutMs: number,
  customOllamaHost?: string
): Promise<DiscoveredLocalServer | null> {
  const roots: string[] = [];
  const pushUnique = (root: string | null) => {
    if (root && !roots.includes(root)) {
      roots.push(root);
    }
  };

  pushUnique(normalizeOllamaRoot(customOllamaHost));
  pushUnique("http://localhost:11434");
  pushUnique("http://127.0.0.1:11434");

  for (const root of roots) {
    const found = await probeOllamaRoot(root, fetchImpl, timeoutMs);
    if (found) return found;
  }
  return null;
}

async function probeStandardLocalServer(
  target: {
    id: string;
    providerId: string;
    name: string;
    root: string;
    kind: DiscoveredLocalServer["kind"];
    allowHealthFallback?: boolean;
  },
  fetchImpl: typeof fetch,
  timeoutMs: number
): Promise<DiscoveredLocalServer | null> {
  for (const root of buildLocalhostFallbackUrls(target.root)) {
    const models = await probeOpenAIModels(
      `${root}/v1/models`,
      fetchImpl,
      timeoutMs
    );
    if (models !== null) {
      return {
        id: target.id,
        providerId: target.providerId,
        name: target.name,
        baseUrl: `${root}/v1`,
        kind: target.kind,
        models,
      };
    }

    if (target.allowHealthFallback) {
      const healthRes = await fetchWithTimeout(
        `${root}/health`,
        { method: "GET" },
        fetchImpl,
        timeoutMs
      );
      if (healthRes && healthRes.ok) {
        return {
          id: target.id,
          providerId: target.providerId,
          name: target.name,
          baseUrl: `${root}/v1`,
          kind: target.kind,
          models: [],
        };
      }
    }
  }
  return null;
}

async function probeLocalWhisper(
  fetchImpl: typeof fetch,
  timeoutMs: number
): Promise<DiscoveredLocalServer | null> {
  return probeStandardLocalServer(
    {
      id: "local-whisper",
      providerId: "local-whisper",
      name: "Yerel Whisper / Speaches",
      root: "http://localhost:8000",
      kind: "transcription",
      allowHealthFallback: true,
    },
    fetchImpl,
    timeoutMs
  );
}

function sanitizeDiscoveredServer(
  server: DiscoveredLocalServer
): DiscoveredLocalServer {
  const runningModels = normalizeModels(server.runningModels ?? []);
  const installed = normalizeModels(server.models ?? []);
  const models = mergeRunningModelsFirst(runningModels, installed);
  return {
    id: server.id,
    providerId: server.providerId,
    name: server.name,
    baseUrl: server.baseUrl,
    kind: server.kind,
    models,
    ...(runningModels.length > 0 ? { runningModels } : {}),
  };
}

export async function scanLocalAiServers(
  fetchImpl?: typeof fetch,
  timeoutMs = DEFAULT_TIMEOUT_MS,
  options?: ScanLocalServersOptions
): Promise<DiscoveredLocalServer[]> {
  // In Tauri desktop runtime, use native Rust discovery to avoid WebView2 CORS/403
  // and IPv6 localhost resolution delays.
  if (!fetchImpl && isTauriRuntime()) {
    try {
      const nativeServers = await invoke<DiscoveredLocalServer[]>(
        "discover_local_ai_servers",
        {
          timeoutMs,
          customOllamaHost: options?.customOllamaHost || undefined,
        }
      );
      if (Array.isArray(nativeServers)) {
        return nativeServers.map(sanitizeDiscoveredServer);
      }
    } catch (error) {
      console.warn(
        "[localDiscovery] Native Rust discovery failed, falling back to fetch:",
        error
      );
    }
  }

  const resolvedFetch = resolveDefaultFetch(fetchImpl);
  const results = await Promise.all([
    probeOllama(resolvedFetch, timeoutMs, options?.customOllamaHost),
    probeStandardLocalServer(
      {
        id: "lm-studio",
        providerId: "lm-studio",
        name: "LM Studio",
        root: "http://localhost:1234",
        kind: "chat",
      },
      resolvedFetch,
      timeoutMs
    ),
    probeStandardLocalServer(
      {
        id: "llama-cpp-9931",
        providerId: "llama-cpp",
        name: "llama.cpp",
        root: "http://localhost:9931",
        kind: "chat",
        allowHealthFallback: true,
      },
      resolvedFetch,
      timeoutMs
    ),
    probeStandardLocalServer(
      {
        id: "llama-cpp-8080",
        providerId: "llama-cpp",
        name: "llama.cpp",
        root: "http://localhost:8080",
        kind: "chat",
        allowHealthFallback: true,
      },
      resolvedFetch,
      timeoutMs
    ),
    probeStandardLocalServer(
      {
        id: "jan",
        providerId: "jan",
        name: "Jan",
        root: "http://localhost:1337",
        kind: "chat",
      },
      resolvedFetch,
      timeoutMs
    ),
    probeLocalWhisper(resolvedFetch, timeoutMs),
  ]);

  return results.filter(
    (server): server is DiscoveredLocalServer => server !== null
  );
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

export interface FetchProviderModelsConfig {
  providerId?: string;
  apiKey: string;
  apiBaseUrl?: string;
  azureApiVersion?: string;
  role?: "chat" | "transcription";
}

export interface FetchProviderModelsResult {
  models: string[];
  error?: string;
}

const CURATED_ELEVENLABS_STT_MODELS = ["scribe_v2", "scribe_v1"];
const CURATED_DEEPGRAM_STT_MODELS = [
  "nova-3",
  "nova-3-general",
  "nova-2",
  "nova-2-meeting",
  "whisper-large",
];
const CURATED_ASSEMBLYAI_STT_MODELS = ["universal", "slam-1", "best", "nano"];
const CURATED_FIREWORKS_STT_MODELS = ["whisper-v3-turbo", "whisper-v3"];

function extractElevenLabsScribeIds(payload: unknown): string[] {
  const rawList = Array.isArray(payload)
    ? payload
    : payload && typeof payload === "object" && Array.isArray((payload as { data?: unknown }).data)
      ? (payload as { data: unknown[] }).data
      : payload && typeof payload === "object" && Array.isArray((payload as { models?: unknown }).models)
        ? (payload as { models: unknown[] }).models
        : [];

  const extracted: string[] = [];
  for (const item of rawList) {
    if (typeof item === "string") {
      if (item.toLowerCase().includes("scribe")) extracted.push(item.trim());
    } else if (item && typeof item === "object") {
      const obj = item as { model_id?: unknown; id?: unknown };
      const id =
        typeof obj.model_id === "string"
          ? obj.model_id.trim()
          : typeof obj.id === "string"
            ? obj.id.trim()
            : "";
      if (id && id.toLowerCase().includes("scribe")) {
        extracted.push(id);
      }
    }
  }
  return extracted;
}

export async function fetchProviderModelsDetailed(
  config: FetchProviderModelsConfig,
  fetchImpl?: typeof fetch
): Promise<FetchProviderModelsResult> {
  const resolvedFetch = resolveDefaultFetch(fetchImpl);
  const pid = config.providerId ?? "openai";
  const normalizedPid = pid.toLowerCase();
  const applyRole = (raw: string[]): string[] =>
    config.role ? filterAndRankModelsForRole(raw, pid, config.role) : raw;

  try {
    if (config.providerId === "ollama") {
      const normalizedRoot =
        normalizeOllamaRoot(config.apiBaseUrl) || "http://localhost:11434";
      const headers: Record<string, string> = { Accept: "application/json" };
      if (config.apiKey.trim()) {
        headers.Authorization = `Bearer ${config.apiKey.trim()}`;
      }

      for (const root of buildLocalhostFallbackUrls(normalizedRoot)) {
        const [tagsRes, psRes] = await Promise.all([
          fetchWithTimeout(
            `${root}/api/tags`,
            { method: "GET", headers },
            resolvedFetch,
            MODEL_FETCH_TIMEOUT_MS
          ),
          fetchWithTimeout(
            `${root}/api/ps`,
            { method: "GET", headers },
            resolvedFetch,
            MODEL_FETCH_TIMEOUT_MS
          ),
        ]);

        let running: string[] = [];
        if (psRes && psRes.ok) {
          try {
            running = extractOllamaModelNames(await psRes.json());
          } catch {
            running = [];
          }
        }

        if (tagsRes && tagsRes.ok) {
          try {
            const installed = extractOllamaModelNames(await tagsRes.json());
            const merged = mergeRunningModelsFirst(running, installed);
            if (merged.length > 0) return { models: applyRole(merged) };
          } catch {
            // fall through to /v1/models
          }
        }

        const v1Res = await fetchWithTimeout(
          `${root}/v1/models`,
          { method: "GET", headers },
          resolvedFetch,
          MODEL_FETCH_TIMEOUT_MS
        );
        if (v1Res && v1Res.ok) {
          try {
            const v1Ids = extractOpenAIModelIds(await v1Res.json(), pid);
            const merged = mergeRunningModelsFirst(running, v1Ids);
            if (merged.length > 0) return { models: applyRole(merged) };
          } catch {
            // continue to fallback
          }
        }

        if (running.length > 0) return { models: applyRole(running) };
      }

      return { models: [], error: "Ollama sunucusundan model listesi alınamadı." };
    }

    const resolved = resolveProviderEndpoints({
      providerId: normalizeProviderId(config.providerId),
      apiKey: config.apiKey,
      apiBaseUrl: config.apiBaseUrl,
      azureApiVersion: config.azureApiVersion,
    });

    if (normalizedPid === "elevenlabs") {
      if (!config.apiKey.trim()) {
        return { models: [...CURATED_ELEVENLABS_STT_MODELS] };
      }
      const base = (resolved.transcriptionUrl ?? resolved.chatUrl).replace(
        /\/speech-to-text\/?$/,
        ""
      );
      const response = await fetchWithTimeout(
        `${stripTrailingSlash(base || "https://api.elevenlabs.io/v1")}/models`,
        {
          method: "GET",
          headers: {
            ...resolved.headers,
            Accept: "application/json",
          },
        },
        resolvedFetch,
        MODEL_FETCH_TIMEOUT_MS
      );
      if (!response) {
        return {
          models: [],
          error: "Sağlayıcıdan yanıt alınamadı (zaman aşımı veya ağ hatası).",
        };
      }
      if (response.status === 401 || response.status === 403) {
        return {
          models: [],
          error: `Kimlik doğrulama başarısız (${response.status}). API anahtarını kontrol edin.`,
        };
      }
      if (response.ok) {
        try {
          const json = await response.json();
          const discovered = extractElevenLabsScribeIds(json);
          const merged = Array.from(
            new Set([...CURATED_ELEVENLABS_STT_MODELS, ...discovered])
          );
          return {
            models: filterAndRankModelsForRole(merged, "elevenlabs", "transcription"),
          };
        } catch {
          return { models: [...CURATED_ELEVENLABS_STT_MODELS] };
        }
      }
      return { models: [...CURATED_ELEVENLABS_STT_MODELS] };
    }

    if (normalizedPid === "deepgram") {
      if (config.apiKey.trim()) {
        const base = (resolved.transcriptionUrl ?? resolved.chatUrl).replace(
          /\/listen\/?$/,
          ""
        );
        const response = await fetchWithTimeout(
          `${stripTrailingSlash(base || "https://api.deepgram.com/v1")}/projects`,
          {
            method: "GET",
            headers: {
              ...resolved.headers,
              Accept: "application/json",
            },
          },
          resolvedFetch,
          MODEL_FETCH_TIMEOUT_MS
        );
        if (!response) {
          return {
            models: [],
            error: "Sağlayıcıdan yanıt alınamadı (zaman aşımı veya ağ hatası).",
          };
        }
        if (!response.ok) {
          if (response.status === 401 || response.status === 403) {
            return {
              models: [],
              error: `Kimlik doğrulama başarısız (${response.status}). API anahtarını kontrol edin.`,
            };
          }
          return {
            models: [],
            error: `Model listesi alınamadı (HTTP ${response.status}).`,
          };
        }
      }
      return { models: [...CURATED_DEEPGRAM_STT_MODELS] };
    }

    if (normalizedPid === "assemblyai") {
      if (config.apiKey.trim()) {
        const base = (resolved.transcriptionUrl ?? resolved.chatUrl).replace(
          /\/transcript\/?$/,
          ""
        );
        const response = await fetchWithTimeout(
          `${stripTrailingSlash(base || "https://api.assemblyai.com/v2")}/transcript?limit=1`,
          {
            method: "GET",
            headers: {
              ...resolved.headers,
              Accept: "application/json",
            },
          },
          resolvedFetch,
          MODEL_FETCH_TIMEOUT_MS
        );
        if (!response) {
          return {
            models: [],
            error: "Sağlayıcıdan yanıt alınamadı (zaman aşımı veya ağ hatası).",
          };
        }
        if (!response.ok) {
          if (response.status === 401 || response.status === 403) {
            return {
              models: [],
              error: `Kimlik doğrulama başarısız (${response.status}). API anahtarını kontrol edin.`,
            };
          }
          return {
            models: [],
            error: `Model listesi alınamadı (HTTP ${response.status}).`,
          };
        }
      }
      return { models: [...CURATED_ASSEMBLYAI_STT_MODELS] };
    }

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
      resolvedFetch,
      MODEL_FETCH_TIMEOUT_MS
    );
    if (!response) {
      return { models: [], error: "Sağlayıcıdan yanıt alınamadı (zaman aşımı veya ağ hatası)." };
    }
    if (!response.ok) {
      if (response.status === 401 || response.status === 403) {
        return {
          models: [],
          error: `Kimlik doğrulama başarısız (${response.status}). API anahtarını kontrol edin.`,
        };
      }
      return {
        models: [],
        error: `Model listesi alınamadı (HTTP ${response.status}).`,
      };
    }

    const json = await response.json();
    const ids = extractOpenAIModelIds(json, pid);
    if (normalizedPid === "fireworks" && config.role === "transcription") {
      const hasWhisper = ids.some((id) => TRANSCRIPTION_MODEL_RE.test(id));
      return {
        models: hasWhisper
          ? applyRole(ids)
          : [...CURATED_FIREWORKS_STT_MODELS],
      };
    }
    if (ids.length > 0) return { models: applyRole(ids) };
    const ollamaNames = extractOllamaModelNames(json);
    return { models: applyRole(ollamaNames) };
  } catch (e) {
    return {
      models: [],
      error: (e instanceof Error ? e.message : String(e)) || "Modeller alınamadı.",
    };
  }
}

export async function fetchProviderModels(
  config: FetchProviderModelsConfig,
  fetchImpl?: typeof fetch
): Promise<string[]> {
  const result = await fetchProviderModelsDetailed(config, fetchImpl);
  return result.models;
}
