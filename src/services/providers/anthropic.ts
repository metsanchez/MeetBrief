import type { ChatMessage } from "../api";
import { formatProviderError } from "./registry";
import type { ResolvedProviderEndpoints } from "./types";

interface AnthropicContentBlock {
  type: string;
  text?: string;
}

/**
 * Anthropic Messages API (streaming SSE).
 * system mesajları ayrı alana taşınır.
 */
export async function anthropicMessagesChat(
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
  const systemParts = messages
    .filter((m) => m.role === "system")
    .map((m) => m.content);
  const conversation = messages
    .filter((m) => m.role !== "system")
    .map((m) => ({
      role: m.role === "assistant" ? "assistant" : "user",
      content: m.content,
    }));

  const body: Record<string, unknown> = {
    model,
    max_tokens: 8192,
    stream: true,
    messages: conversation,
  };
  if (systemParts.length > 0) {
    body.system = systemParts.join("\n\n");
  }

  const response = await fetchImpl(endpoints.chatUrl, {
    method: "POST",
    headers: {
      ...endpoints.headers,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
    signal: options.signal,
  });

  if (!response.ok) {
    const errorBody = await response.text().catch(() => "");
    throw new Error(
      formatProviderError("Chat", null, response.status, errorBody)
    );
  }

  return readAnthropicSSEStream(response, options.onChunk);
}

async function readAnthropicSSEStream(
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
    if (!trimmed.startsWith("data:")) return false;
    const data = trimmed.slice(5).trimStart();
    if (data === "[DONE]") return true;

    try {
      const event = JSON.parse(data) as {
        type?: string;
        delta?: { type?: string; text?: string };
        content?: AnthropicContentBlock[];
      };

      if (
        event.type === "content_block_delta" &&
        event.delta?.type === "text_delta" &&
        typeof event.delta.text === "string"
      ) {
        content += event.delta.text;
        onChunk?.(content);
      }
    } catch {
      // skip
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
