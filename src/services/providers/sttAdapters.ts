import { inferAudioMimeType, parseTranscriptionResponseText } from "./openaiCompatible";
import { formatProviderError } from "./registry";
import type { ResolvedProviderEndpoints } from "./types";

export interface SttTranscribeOptions {
  signal: AbortSignal;
  model: string;
  language?: string;
  filename?: string;
  prompt?: string;
  fetchImpl?: typeof fetch;
  pollIntervalMs?: number;
}

function createAbortError(): Error {
  const err = new Error("Aborted");
  err.name = "AbortError";
  return err;
}

function sleepWithAbort(ms: number, signal: AbortSignal): Promise<void> {
  if (signal.aborted) {
    return Promise.reject(createAbortError());
  }
  return new Promise((resolve, reject) => {
    const onAbort = () => {
      clearTimeout(timer);
      reject(createAbortError());
    };
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    signal.addEventListener("abort", onAbort, { once: true });
  });
}

function splitCommaTerms(prompt?: string, maxTerms?: number): string[] {
  const trimmed = prompt?.trim();
  if (!trimmed) return [];
  const terms = trimmed
    .split(",")
    .map((term) => term.trim())
    .filter(Boolean);
  return maxTerms ? terms.slice(0, maxTerms) : terms;
}

/**
 * ElevenLabs Scribe STT adapter (`POST /v1/speech-to-text`, multipart FormData).
 */
export async function elevenlabsTranscribe(
  endpoints: ResolvedProviderEndpoints,
  audioBytes: Uint8Array,
  options: SttTranscribeOptions
): Promise<string> {
  if (!endpoints.transcriptionUrl) {
    throw new Error(
      `${endpoints.preset.displayName}: Bu sağlayıcı transkripsiyon desteklemiyor.`
    );
  }

  const fetchImpl = options.fetchImpl ?? fetch;
  const filename = options.filename?.trim() || "audio.wav";
  const blob = new Blob([audioBytes], { type: inferAudioMimeType(filename) });

  const formData = new FormData();
  formData.append("file", blob, filename);
  formData.append("model_id", options.model || "scribe_v2");
  formData.append("tag_audio_events", "false");
  if (options.language && options.language !== "auto") {
    formData.append("language_code", options.language);
  }

  const response = await fetchImpl(endpoints.transcriptionUrl, {
    method: "POST",
    headers: {
      ...endpoints.headers,
    },
    body: formData,
    signal: options.signal,
  });

  if (!response.ok) {
    const errorBody = await response.text().catch(() => "");
    throw new Error(
      formatProviderError("Transkripsiyon", null, response.status, errorBody)
    );
  }

  const raw = await response.text();
  return parseTranscriptionResponseText(raw);
}

/**
 * Deepgram Nova STT adapter (`POST /v1/listen`, raw binary body + query params).
 */
export async function deepgramTranscribe(
  endpoints: ResolvedProviderEndpoints,
  audioBytes: Uint8Array,
  options: SttTranscribeOptions
): Promise<string> {
  if (!endpoints.transcriptionUrl) {
    throw new Error(
      `${endpoints.preset.displayName}: Bu sağlayıcı transkripsiyon desteklemiyor.`
    );
  }

  const fetchImpl = options.fetchImpl ?? fetch;
  const filename = options.filename?.trim() || "audio.wav";
  const mime = inferAudioMimeType(filename);
  const model = options.model || "nova-3";

  const url = new URL(endpoints.transcriptionUrl);
  url.searchParams.set("model", model);
  url.searchParams.set("smart_format", "true");
  url.searchParams.set("punctuate", "true");

  if (options.language && options.language !== "auto") {
    url.searchParams.set("language", options.language);
  } else {
    url.searchParams.set("detect_language", "true");
  }

  if (model.toLowerCase().startsWith("nova-3")) {
    for (const term of splitCommaTerms(options.prompt, 20)) {
      url.searchParams.append("keyterm", term);
    }
  }

  const response = await fetchImpl(url.toString(), {
    method: "POST",
    headers: {
      ...endpoints.headers,
      "Content-Type": mime,
    },
    body: new Blob([audioBytes], { type: mime }),
    signal: options.signal,
  });

  if (!response.ok) {
    const errorBody = await response.text().catch(() => "");
    throw new Error(
      formatProviderError("Transkripsiyon", null, response.status, errorBody)
    );
  }

  const json = (await response.json()) as {
    results?: {
      channels?: Array<{
        alternatives?: Array<{ transcript?: unknown }>;
      }>;
    };
  };
  const transcript = json?.results?.channels?.[0]?.alternatives?.[0]?.transcript;
  return typeof transcript === "string" ? transcript.trim() : "";
}

/**
 * AssemblyAI Universal STT adapter (upload -> create transcript -> poll).
 */
export async function assemblyaiTranscribe(
  endpoints: ResolvedProviderEndpoints,
  audioBytes: Uint8Array,
  options: SttTranscribeOptions
): Promise<string> {
  if (!endpoints.transcriptionUrl) {
    throw new Error(
      `${endpoints.preset.displayName}: Bu sağlayıcı transkripsiyon desteklemiyor.`
    );
  }

  const fetchImpl = options.fetchImpl ?? fetch;
  const root = endpoints.transcriptionUrl.replace(/\/transcript\/?$/, "");

  // Step 1: Upload raw audio bytes
  const uploadRes = await fetchImpl(`${root}/upload`, {
    method: "POST",
    headers: {
      ...endpoints.headers,
      "Content-Type": "application/octet-stream",
    },
    body: new Blob([audioBytes], { type: "application/octet-stream" }),
    signal: options.signal,
  });

  if (!uploadRes.ok) {
    const errorBody = await uploadRes.text().catch(() => "");
    throw new Error(
      formatProviderError("Transkripsiyon", null, uploadRes.status, errorBody)
    );
  }

  const uploadJson = (await uploadRes.json()) as { upload_url?: unknown };
  const uploadUrl =
    typeof uploadJson?.upload_url === "string" ? uploadJson.upload_url : "";
  if (!uploadUrl) {
    throw new Error("Transkripsiyon: AssemblyAI upload_url döndürmedi.");
  }

  // Step 2: Create transcript job
  const model = options.model?.trim();
  const wordBoost = splitCommaTerms(options.prompt);
  const createPayload = {
    audio_url: uploadUrl,
    ...(model && model !== "default" ? { speech_model: model } : {}),
    ...(options.language && options.language !== "auto"
      ? { language_code: options.language }
      : { language_detection: true }),
    ...(wordBoost.length > 0 ? { word_boost: wordBoost } : {}),
  };

  const createRes = await fetchImpl(`${root}/transcript`, {
    method: "POST",
    headers: {
      ...endpoints.headers,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(createPayload),
    signal: options.signal,
  });

  if (!createRes.ok) {
    const errorBody = await createRes.text().catch(() => "");
    throw new Error(
      formatProviderError("Transkripsiyon", null, createRes.status, errorBody)
    );
  }

  const createJson = (await createRes.json()) as { id?: unknown };
  const transcriptId = typeof createJson?.id === "string" ? createJson.id : "";
  if (!transcriptId) {
    throw new Error("Transkripsiyon: AssemblyAI transkript kimliği döndürmedi.");
  }

  // Step 3: Poll until completed or error
  const pollIntervalMs = options.pollIntervalMs ?? 1500;
  const pollUrl = `${root}/transcript/${encodeURIComponent(transcriptId)}`;

  while (true) {
    if (options.signal.aborted) {
      throw createAbortError();
    }

    const pollRes = await fetchImpl(pollUrl, {
      method: "GET",
      headers: {
        ...endpoints.headers,
        Accept: "application/json",
      },
      signal: options.signal,
    });

    if (!pollRes.ok) {
      const errorBody = await pollRes.text().catch(() => "");
      throw new Error(
        formatProviderError("Transkripsiyon", null, pollRes.status, errorBody)
      );
    }

    const pollJson = (await pollRes.json()) as {
      status?: unknown;
      text?: unknown;
      error?: unknown;
    };

    if (pollJson.status === "completed") {
      return typeof pollJson.text === "string" ? pollJson.text.trim() : "";
    }

    if (pollJson.status === "error") {
      const detail =
        typeof pollJson.error === "string" && pollJson.error.trim()
          ? pollJson.error.trim()
          : "bilinmeyen hata";
      throw new Error(`Transkripsiyon: AssemblyAI hatası — ${detail}`);
    }

    await sleepWithAbort(pollIntervalMs, options.signal);
  }
}
