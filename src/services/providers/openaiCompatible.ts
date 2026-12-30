import type { ChatMessage } from "../api";
import { formatProviderError } from "./registry";
import type { ResolvedProviderEndpoints } from "./types";

export async function openaiCompatibleChat(
  endpoints: ResolvedProviderEndpoints,
  model: string,
  messages: ChatMessage[],
  options: {
    signal: AbortSignal;
    onChunk?: (partialContent: string) => void;
    fetchImpl?: typeof fetch;
  }
): Promise<string> {
  const fetchImpl = options.fetchImpl ?? fetch;
  const response = await fetchImpl(endpoints.chatUrl, {
    method: "POST",
    headers: {
      ...endpoints.headers,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ model, messages, stream: true }),
    signal: options.signal,
  });

  if (!response.ok) {
    const errorBody = await response.text().catch(() => "");
    throw new Error(
      formatProviderError("Chat", null, response.status, errorBody)
    );
  }

  return readOpenAISSEStream(response, options.onChunk);
}

const AUDIO_MIME_BY_EXT: Record<string, string> = {
  ".wav": "audio/wav",
  ".mp3": "audio/mpeg",
  ".m4a": "audio/mp4",
  ".mp4": "audio/mp4",
  ".aac": "audio/aac",
  ".ogg": "audio/ogg",
  ".opus": "audio/opus",
  ".webm": "audio/webm",
  ".flac": "audio/flac",
};

const AUDIO_FORMAT_BY_EXT: Record<string, string> = {
  ".wav": "wav",
  ".mp3": "mp3",
  ".m4a": "m4a",
  ".mp4": "mp4",
  ".aac": "aac",
  ".ogg": "ogg",
  ".opus": "opus",
  ".webm": "webm",
  ".flac": "flac",
};

export function inferAudioMimeType(filename: string): string {
  const lower = filename.toLowerCase();
  const dotIdx = lower.lastIndexOf(".");
  if (dotIdx === -1) return "audio/wav";
  const ext = lower.slice(dotIdx);
  return AUDIO_MIME_BY_EXT[ext] ?? "audio/wav";
}

function inferAudioFormat(filename: string): string {
  const lower = filename.toLowerCase();
  const dotIdx = lower.lastIndexOf(".");
  if (dotIdx === -1) return "wav";
  const ext = lower.slice(dotIdx);
  return AUDIO_FORMAT_BY_EXT[ext] ?? "wav";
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

function extractChatMessageText(payload: unknown): string {
  if (!payload || typeof payload !== "object") return "";
  const choices = (payload as { choices?: unknown }).choices;
  if (!Array.isArray(choices) || choices.length === 0) return "";
  const first = choices[0] as {
    message?: { content?: unknown };
  };
  const content = first?.message?.content;
  if (typeof content === "string") {
    return content.trim();
  }
  if (Array.isArray(content)) {
    return content
      .map((part) =>
        part && typeof part === "object" && typeof (part as { text?: unknown }).text === "string"
          ? (part as { text: string }).text
          : ""
      )
      .join("")
      .trim();
  }
  return "";
}

export function parseTranscriptionResponseText(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  if (trimmed.startsWith("{")) {
    try {
      const parsed = JSON.parse(trimmed) as { text?: unknown };
      if (typeof parsed?.text === "string") {
        return parsed.text.trim();
      }
    } catch {
      // plain text starting with '{', return as-is
    }
  }
  return trimmed;
}

async function geminiMultimodalTranscribe(
  endpoints: ResolvedProviderEndpoints,
  audioBytes: Uint8Array,
  options: {
    signal: AbortSignal;
    model: string;
    language?: string;
    filename?: string;
    prompt?: string;
    fetchImpl?: typeof fetch;
  }
): Promise<string> {
  const fetchImpl = options.fetchImpl ?? fetch;
  const filename = options.filename?.trim() || "audio.wav";
  const format = inferAudioFormat(filename);
  const base64Audio = bytesToBase64(audioBytes);

  const instructionParts = [
    "Bu ses kaydini kelimesi kelimesine transkribe et. Yalnizca konusma metnini dondur, ek yorum veya aciklama ekleme.",
  ];
  if (options.language && options.language !== "auto") {
    instructionParts.push(`Konusma dili: ${options.language}.`);
  }
  const vocab = options.prompt?.trim();
  if (vocab) {
    instructionParts.push(`Ozel terimler/sozluk: ${vocab}`);
  }

  const response = await fetchImpl(endpoints.transcriptionUrl ?? endpoints.chatUrl, {
    method: "POST",
    headers: {
      ...endpoints.headers,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: options.model,
      stream: false,
      messages: [
        {
          role: "user",
          content: [
            { type: "text", text: instructionParts.join(" ") },
            {
              type: "input_audio",
              input_audio: {
                data: base64Audio,
                format,
              },
            },
          ],
        },
      ],
    }),
    signal: options.signal,
  });

  if (!response.ok) {
    const errorBody = await response.text().catch(() => "");
    throw new Error(
      formatProviderError("Transkripsiyon", null, response.status, errorBody)
    );
  }

  const raw = await response.text();
  try {
    const parsed = JSON.parse(raw);
    const extracted = extractChatMessageText(parsed);
    if (extracted) return extracted;
  } catch {
    // fall back to plain text
  }
  return parseTranscriptionResponseText(raw);
}

export async function openaiCompatibleTranscribe(
  endpoints: ResolvedProviderEndpoints,
  audioBytes: Uint8Array,
  options: {
    signal: AbortSignal;
    model: string;
    language?: string;
    filename?: string;
    prompt?: string;
    fetchImpl?: typeof fetch;
  }
): Promise<string> {
  if (!endpoints.transcriptionUrl) {
    throw new Error(
      `${endpoints.preset.displayName}: Bu sağlayıcı transkripsiyon desteklemiyor.`
    );
  }

  if (endpoints.preset.id === "gemini") {
    return geminiMultimodalTranscribe(endpoints, audioBytes, options);
  }

  const fetchImpl = options.fetchImpl ?? fetch;
  const filename = options.filename?.trim() || "audio.wav";
  const blob = new Blob([audioBytes], { type: inferAudioMimeType(filename) });
  const formData = new FormData();
  formData.append("file", blob, filename);
  formData.append("model", options.model);
  if (options.language !== "auto") {
    formData.append("language", options.language ?? "tr");
  }
  const prompt = options.prompt?.trim();
  if (prompt) {
    formData.append("prompt", prompt);
  }
  formData.append("response_format", "text");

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

  const text = await response.text();
  return parseTranscriptionResponseText(text);
}

async function readOpenAISSEStream(
  response: Response,
  onChunk?: (partialContent: string) => void
): Promise<string> {
  const reader = response.body?.getReader();
  if (!reader) {
    throw new Error("Response body stream okunamıyor");
  }

  const decoder = new TextDecoder();
  let content = "";
  let buffer = "";
  let rawAll = "";
  let sawSseData = false;

  const processLine = (line: string): boolean => {
    const trimmed = line.trim();
    if (!trimmed || !trimmed.startsWith("data:")) return false;

    sawSseData = true;
    const data = trimmed.slice(5).trimStart();
    if (data === "[DONE]") {
      return true;
    }

    try {
      const chunk = JSON.parse(data);
      const delta = chunk?.choices?.[0]?.delta?.content;
      if (typeof delta === "string") {
        content += delta;
        onChunk?.(content);
      }
    } catch {
      // malformed SSE chunk, skip
    }
    return false;
  };

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      const decoded = decoder.decode(value, { stream: true });
      rawAll += decoded;
      buffer += decoded;
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";

      for (const line of lines) {
        if (processLine(line)) {
          return content;
        }
      }
    }

    const tail = decoder.decode();
    rawAll += tail;
    buffer += tail;
    if (buffer.trim()) {
      for (const line of buffer.split("\n")) {
        if (processLine(line)) {
          return content;
        }
      }
    }
  } finally {
    reader.releaseLock();
  }

  // Fallback for local OpenAI-compatible servers that ignore stream:true and return plain JSON.
  if (!sawSseData && !content && rawAll.trim().startsWith("{")) {
    try {
      const parsed = JSON.parse(rawAll);
      const fallback = extractChatMessageText(parsed);
      if (fallback) {
        onChunk?.(fallback);
        return fallback;
      }
    } catch {
      // ignore invalid JSON
    }
  }

  return content;
}
