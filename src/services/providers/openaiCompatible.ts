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

export async function openaiCompatibleTranscribe(
  endpoints: ResolvedProviderEndpoints,
  audioBytes: Uint8Array,
  options: {
    signal: AbortSignal;
    model: string;
    language?: string;
    fetchImpl?: typeof fetch;
  }
): Promise<string> {
  if (!endpoints.transcriptionUrl) {
    throw new Error(
      `${endpoints.preset.displayName}: Bu sağlayıcı transkripsiyon desteklemiyor.`
    );
  }

  const fetchImpl = options.fetchImpl ?? fetch;
  const blob = new Blob([audioBytes], { type: "audio/wav" });
  const formData = new FormData();
  formData.append("file", blob, "audio.wav");
  formData.append("model", options.model);
  if (options.language !== "auto") {
    formData.append("language", options.language ?? "tr");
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
  return text.trim();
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

  const processLine = (line: string): boolean => {
    const trimmed = line.trim();
    if (!trimmed || !trimmed.startsWith("data:")) return false;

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

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";

      for (const line of lines) {
        if (processLine(line)) {
          return content;
        }
      }
    }

    buffer += decoder.decode();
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

  return content;
}
