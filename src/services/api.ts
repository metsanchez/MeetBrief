import { anthropicMessagesChat } from "./providers/anthropic";
import {
  openaiCompatibleChat,
  openaiCompatibleTranscribe,
} from "./providers/openaiCompatible";
import {
  formatProviderError,
  normalizeProviderId,
  resolveProviderEndpoints,
  runtimeConfigFromApp,
  testProviderConnection,
} from "./providers";
import type {
  ConnectionTestResult,
  ProviderId,
  ProviderRuntimeConfig,
  ResolvedProviderEndpoints,
} from "./providers";

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface MLPlatformClientOptions {
  providerId?: ProviderId | string;
  baseUrl: string;
  apiKey: string;
  chatModel?: string;
  transcriptionModel?: string;
  azureApiVersion?: string;
  fetchImpl?: typeof fetch;
}

/**
 * Provider-agnostic AI client.
 * Geriye dönük: `new MLPlatformClient(baseUrl, apiKey)` hâlâ çalışır (custom-openai).
 */
export class MLPlatformClient {
  private runtime: ProviderRuntimeConfig;
  private fetchImpl: typeof fetch;
  private maxRetries = 3;

  constructor(
    baseUrlOrOptions: string | MLPlatformClientOptions,
    apiKey?: string
  ) {
    if (typeof baseUrlOrOptions === "string") {
      this.runtime = {
        providerId: "custom-openai",
        apiKey: apiKey ?? "",
        apiBaseUrl: baseUrlOrOptions,
      };
      this.fetchImpl = fetch;
    } else {
      const opts = baseUrlOrOptions;
      this.runtime = {
        providerId: normalizeProviderId(opts.providerId),
        apiKey: opts.apiKey,
        apiBaseUrl: opts.baseUrl,
        chatModel: opts.chatModel,
        transcriptionModel: opts.transcriptionModel,
        azureApiVersion: opts.azureApiVersion,
      };
      this.fetchImpl = opts.fetchImpl ?? fetch;
    }
  }

  /** Client yeniden kurulum karşılaştırması için. */
  matchesAppConfig(config: {
    apiKey: string;
    apiBaseUrl: string;
    providerId?: string;
    chatModel?: string;
    transcriptionModel?: string;
    azureApiVersion?: string;
  }): boolean {
    return (
      this.runtime.apiKey === config.apiKey &&
      (this.runtime.apiBaseUrl ?? "") === (config.apiBaseUrl ?? "") &&
      normalizeProviderId(this.runtime.providerId) ===
        normalizeProviderId(config.providerId) &&
      (this.runtime.chatModel ?? "") === (config.chatModel ?? "") &&
      (this.runtime.transcriptionModel ?? "") ===
        (config.transcriptionModel ?? "") &&
      (this.runtime.azureApiVersion ?? "") === (config.azureApiVersion ?? "")
    );
  }

  static fromAppConfig(config: {
    apiKey: string;
    apiBaseUrl: string;
    providerId?: string;
    chatModel?: string;
    transcriptionModel?: string;
    azureApiVersion?: string;
  }): MLPlatformClient {
    const runtime = runtimeConfigFromApp(config);
    return new MLPlatformClient({
      providerId: runtime.providerId,
      baseUrl: runtime.apiBaseUrl ?? config.apiBaseUrl,
      apiKey: runtime.apiKey,
      chatModel: runtime.chatModel,
      transcriptionModel: runtime.transcriptionModel,
      azureApiVersion: runtime.azureApiVersion,
    });
  }

  get resolved(): ResolvedProviderEndpoints {
    return resolveProviderEndpoints(this.runtime);
  }

  get defaultChatModel(): string {
    return this.resolved.chatModel;
  }

  get defaultTranscriptionModel(): string | null {
    return this.resolved.transcriptionModel;
  }

  async testConnection(): Promise<ConnectionTestResult> {
    return testProviderConnection(this.runtime, this.fetchImpl);
  }

  async chatCompletion(
    model: string | undefined,
    messages: ChatMessage[],
    onChunk?: (partialContent: string) => void,
    timeoutMs = 300_000
  ): Promise<string> {
    let lastError: Error | null = null;
    const endpoints = this.resolved;
    const resolvedModel = model?.trim() || endpoints.chatModel;

    for (let attempt = 0; attempt < this.maxRetries; attempt++) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);

      try {
        console.log(
          `[Chat] ${endpoints.preset.id} attempt ${attempt + 1}/${this.maxRetries} model=${resolvedModel}`
        );

        const content =
          endpoints.adapter === "anthropic-messages"
            ? await anthropicMessagesChat(endpoints, resolvedModel, messages, {
                signal: controller.signal,
                onChunk,
                fetchImpl: this.fetchImpl,
              })
            : await openaiCompatibleChat(endpoints, resolvedModel, messages, {
                signal: controller.signal,
                onChunk,
                fetchImpl: this.fetchImpl,
              });

        clearTimeout(timer);

        if (!content) {
          throw new Error(
            "API beklenmeyen yanıt: streaming yanıtında içerik bulunamadı"
          );
        }
        return content;
      } catch (error) {
        clearTimeout(timer);
        lastError = this.mapRetryError(error, "Chat", timeoutMs);
        if (attempt < this.maxRetries - 1) {
          const wait = Math.pow(2, attempt) * 2000;
          console.log(`[Chat] Retrying in ${wait}ms...`);
          await this.delay(wait);
        }
      }
    }

    throw lastError;
  }

  async transcribeAudio(
    audioBytes: Uint8Array,
    timeoutMs = 180_000,
    model?: string
  ): Promise<string> {
    let lastError: Error | null = null;
    const endpoints = this.resolved;
    const resolvedModel =
      model?.trim() || endpoints.transcriptionModel || null;

    if (!endpoints.transcriptionUrl || !resolvedModel) {
      throw new Error(
        `${endpoints.preset.displayName}: Transkripsiyon için model seçilmedi veya sağlayıcı desteklemiyor. Ayarlardan chat/transkripsiyon sağlayıcısını ve modeli yapılandırın.`
      );
    }

    for (let attempt = 0; attempt < this.maxRetries; attempt++) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);

      try {
        const sizeMB = (audioBytes.byteLength / (1024 * 1024)).toFixed(1);
        console.log(
          `[Transcribe] ${endpoints.preset.id} attempt ${attempt + 1}/${this.maxRetries}, file size: ${sizeMB}MB`
        );

        const text = await openaiCompatibleTranscribe(endpoints, audioBytes, {
          signal: controller.signal,
          model: resolvedModel,
          fetchImpl: this.fetchImpl,
        });

        clearTimeout(timer);
        return text;
      } catch (error) {
        clearTimeout(timer);
        lastError = this.mapRetryError(error, "Transkripsiyon", timeoutMs);
        if (attempt < this.maxRetries - 1) {
          const wait = Math.pow(2, attempt) * 2000;
          console.log(`[Transcribe] Retrying in ${wait}ms...`);
          await this.delay(wait);
        }
      }
    }

    throw lastError;
  }

  private mapRetryError(
    error: unknown,
    context: string,
    timeoutMs: number
  ): Error {
    const err = error as Error;
    if (err.name === "AbortError") {
      return new Error(
        `${context} zaman aşımı (${timeoutMs / 1000}s). İstek çok uzun sürdü.`
      );
    }
    if (err.message === "Load failed" || err.message === "Failed to fetch") {
      return new Error(formatProviderError(context, err));
    }
    return err;
  }

  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}

export { runtimeConfigFromApp, testProviderConnection };
