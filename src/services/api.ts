export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export class MLPlatformClient {
  private baseUrl: string;
  private apiKey: string;
  private maxRetries = 3;

  constructor(baseUrl: string, apiKey: string) {
    this.baseUrl = baseUrl;
    this.apiKey = apiKey;
  }

  private get transcriptionUrl(): string {
    return this.baseUrl.replace("/chat/completions", "/audio/transcriptions");
  }

  async chatCompletion(
    model: string,
    messages: ChatMessage[],
    onChunk?: (partialContent: string) => void,
    timeoutMs = 300_000
  ): Promise<string> {
    let lastError: Error | null = null;

    for (let attempt = 0; attempt < this.maxRetries; attempt++) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);

      try {
        const body = JSON.stringify({ model, messages, stream: true });
        console.log(
          `[Chat] Attempt ${attempt + 1}/${this.maxRetries}, body size: ${(body.length / 1024).toFixed(1)}KB (streaming)`
        );

        const response = await fetch(this.baseUrl, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${this.apiKey}`,
            "Content-Type": "application/json",
          },
          body,
          signal: controller.signal,
        });

        if (!response.ok) {
          clearTimeout(timer);
          const errorBody = await response.text().catch(() => "");
          throw new Error(
            `API error: ${response.status} ${response.statusText} - ${errorBody}`
          );
        }

        const content = await this.readSSEStream(response, timer, onChunk);
        if (!content) {
          throw new Error(
            "API beklenmeyen yanıt: streaming yanıtında içerik bulunamadı"
          );
        }
        return content;
      } catch (error) {
        clearTimeout(timer);
        const err = error as Error;
        if (err.name === "AbortError") {
          lastError = new Error(
            `Claude yanıt zaman aşımı (${timeoutMs / 1000}s). Transkript çok uzun olabilir.`
          );
        } else if (err.message === "Load failed" || err.message === "Failed to fetch") {
          lastError = new Error(
            `Ağ bağlantısı kesildi veya istek zaman aşımına uğradı. İnternet bağlantınızı kontrol edin.`
          );
        } else {
          lastError = err;
        }
        if (attempt < this.maxRetries - 1) {
          const wait = Math.pow(2, attempt) * 2000;
          console.log(`[Chat] Retrying in ${wait}ms...`);
          await this.delay(wait);
        }
      }
    }

    throw lastError;
  }

  private async readSSEStream(
    response: Response,
    timer: ReturnType<typeof setTimeout>,
    onChunk?: (partialContent: string) => void
  ): Promise<string> {
    const reader = response.body?.getReader();
    if (!reader) {
      clearTimeout(timer);
      throw new Error("Response body stream okunamıyor");
    }

    const decoder = new TextDecoder();
    let content = "";
    let buffer = "";

    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed || !trimmed.startsWith("data: ")) continue;

          const data = trimmed.slice(6);
          if (data === "[DONE]") {
            clearTimeout(timer);
            return content;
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
        }
      }
    } finally {
      reader.releaseLock();
    }

    clearTimeout(timer);
    return content;
  }

  async transcribeAudio(audioBytes: Uint8Array, timeoutMs = 180_000): Promise<string> {
    let lastError: Error | null = null;

    for (let attempt = 0; attempt < this.maxRetries; attempt++) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);

      try {
        const sizeMB = (audioBytes.byteLength / (1024 * 1024)).toFixed(1);
        console.log(
          `[Transcribe] Attempt ${attempt + 1}/${this.maxRetries}, file size: ${sizeMB}MB`
        );

        const blob = new Blob([audioBytes], { type: "audio/wav" });
        const formData = new FormData();
        formData.append("file", blob, "audio.wav");
        formData.append("model", "openai/gpt-4o-transcribe");
        formData.append("language", "tr");
        formData.append("response_format", "text");

        const response = await fetch(this.transcriptionUrl, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${this.apiKey}`,
          },
          body: formData,
          signal: controller.signal,
        });

        clearTimeout(timer);

        if (!response.ok) {
          const errorBody = await response.text().catch(() => "");
          throw new Error(
            `API error: ${response.status} ${response.statusText} - ${errorBody}`
          );
        }

        const text = await response.text();
        return text.trim();
      } catch (error) {
        clearTimeout(timer);
        const err = error as Error;
        if (err.name === "AbortError") {
          lastError = new Error(
            `Transkripsiyon zaman aşımı (${timeoutMs / 1000}s). Ses dosyası çok büyük olabilir.`
          );
        } else if (err.message === "Load failed" || err.message === "Failed to fetch") {
          lastError = new Error(
            `Ağ bağlantısı kesildi veya istek zaman aşımına uğradı. İnternet bağlantınızı kontrol edin.`
          );
        } else {
          lastError = err;
        }
        if (attempt < this.maxRetries - 1) {
          const wait = Math.pow(2, attempt) * 2000;
          console.log(`[Transcribe] Retrying in ${wait}ms...`);
          await this.delay(wait);
        }
      }
    }

    throw lastError;
  }

  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
