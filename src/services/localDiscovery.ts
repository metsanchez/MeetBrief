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

export async function fetchProviderModels(
  config: {
    providerId?: string;
    apiKey: string;
    apiBaseUrl?: string;
    azureApiVersion?: string;
  },
  fetchImpl?: typeof fetch
): Promise<string[]> {
  const resolvedFetch = resolveDefaultFetch(fetchImpl);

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
            if (merged.length > 0) return merged;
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
            const v1Ids = extractOpenAIModelIds(await v1Res.json());
            const merged = mergeRunningModelsFirst(running, v1Ids);
            if (merged.length > 0) return merged;
          } catch {
            // continue to fallback
          }
        }

        if (running.length > 0) return running;
      }

      return [];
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
      resolvedFetch,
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
