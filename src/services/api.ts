import { anthropicMessagesChat } from "./providers/anthropic";
import {
  openaiCompatibleChat,
  openaiCompatibleTranscribe,
} from "./providers/openaiCompatible";
import {
  assemblyaiTranscribe,
  deepgramTranscribe,
  elevenlabsTranscribe,
} from "./providers/sttAdapters";
import { resolveDefaultFetch } from "./localDiscovery";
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
  transcriptionLanguage?: string;
  customVocabulary?: string;
  fetchImpl?: typeof fetch;
}

export interface AppClientConfig {
  apiKey: string;
  apiBaseUrl: string;
  providerId?: string;
  chatModel?: string;
  transcriptionModel?: string;
  azureApiVersion?: string;
  useSeparateTranscriptionProvider?: boolean;
  transcriptionProviderId?: string;
  transcriptionApiKey?: string;
  transcriptionApiBaseUrl?: string;
  transcriptionAzureApiVersion?: string;
  transcriptionLanguage?: string;
  customVocabulary?: string;
}

/**
 * Provider-agnostic AI client.
 * Geriye dönük: `new MLPlatformClient(baseUrl, apiKey)` hala çalışır (custom-openai).
 */
export class MLPlatformClient {
  private runtime: ProviderRuntimeConfig;
  private transcriptionLanguage?: string;
  private customVocabulary?: string;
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
      this.fetchImpl = resolveDefaultFetch();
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
      this.transcriptionLanguage = opts.transcriptionLanguage;
      this.customVocabulary = opts.customVocabulary;
      this.fetchImpl = resolveDefaultFetch(opts.fetchImpl);
    }
  }

  /** Client yeniden kurulum karşılaştırması için. */
  matchesAppConfig(config: AppClientConfig): boolean {
    return (
      this.runtime.apiKey === config.apiKey &&
      (this.runtime.apiBaseUrl ?? "") === (config.apiBaseUrl ?? "") &&
      normalizeProviderId(this.runtime.providerId) ===
        normalizeProviderId(config.providerId) &&
      (this.runtime.chatModel ?? "") === (config.chatModel ?? "") &&
      (this.runtime.transcriptionModel ?? "") ===
        (config.transcriptionModel ?? "") &&
      (this.runtime.azureApiVersion ?? "") === (config.azureApiVersion ?? "") &&
      (this.transcriptionLanguage ?? "") === (config.transcriptionLanguage ?? "") &&
      (this.customVocabulary ?? "") === (config.customVocabulary ?? "")
    );
  }

  /** Transkripsiyon client yeniden kurulum karşılaştırması (ayrık sağlayıcı destekli). */
  matchesTranscriptionConfig(config: AppClientConfig): boolean {
    if (!config.useSeparateTranscriptionProvider) {
      return this.matchesAppConfig(config);
    }
    return (
      this.runtime.apiKey === (config.transcriptionApiKey ?? "") &&
      (this.runtime.apiBaseUrl ?? "") === (config.transcriptionApiBaseUrl ?? "") &&
      normalizeProviderId(this.runtime.providerId) ===
        normalizeProviderId(config.transcriptionProviderId) &&
      (this.runtime.transcriptionModel ?? "") ===
        (config.transcriptionModel ?? "") &&
      (this.runtime.azureApiVersion ?? "") ===
        (config.transcriptionAzureApiVersion ?? "") &&
      (this.transcriptionLanguage ?? "") === (config.transcriptionLanguage ?? "") &&
      (this.customVocabulary ?? "") === (config.customVocabulary ?? "")
    );
  }

  static fromAppConfig(config: AppClientConfig): MLPlatformClient {
    const runtime = runtimeConfigFromApp(config);
    return new MLPlatformClient({
      providerId: runtime.providerId,
      baseUrl: runtime.apiBaseUrl ?? config.apiBaseUrl,
      apiKey: runtime.apiKey,
      chatModel: runtime.chatModel,
      transcriptionModel: runtime.transcriptionModel,
      azureApiVersion: runtime.azureApiVersion,
      transcriptionLanguage: config.transcriptionLanguage,
      customVocabulary: config.customVocabulary,
    });
  }

  static forTranscriptionFromAppConfig(config: AppClientConfig): MLPlatformClient {
    if (!config.useSeparateTranscriptionProvider) {
      return MLPlatformClient.fromAppConfig(config);
    }
    const runtime = runtimeConfigFromApp({
      providerId: config.transcriptionProviderId,
      apiKey: config.transcriptionApiKey ?? "",
      apiBaseUrl: config.transcriptionApiBaseUrl ?? "",
      transcriptionModel: config.transcriptionModel,
      azureApiVersion: config.transcriptionAzureApiVersion,
    });
    return new MLPlatformClient({
      providerId: runtime.providerId,
      baseUrl: runtime.apiBaseUrl ?? config.transcriptionApiBaseUrl ?? "",
      apiKey: runtime.apiKey,
      transcriptionModel: runtime.transcriptionModel,
      azureApiVersion: runtime.azureApiVersion,
      transcriptionLanguage: config.transcriptionLanguage,
      customVocabulary: config.customVocabulary,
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
    timeoutMs = 300_000,
    signal?: AbortSignal
  ): Promise<string> {
    if (signal?.aborted) {
      throw this.createCancelledError();
    }

    let lastError: Error | null = null;
    const endpoints = this.resolved;
    const resolvedModel = model?.trim() || endpoints.chatModel;

    for (let attempt = 0; attempt < this.maxRetries; attempt++) {
      if (signal?.aborted) {
        throw this.createCancelledError();
      }

      const controller = new AbortController();
      const onExternalAbort = () => controller.abort();
      signal?.addEventListener("abort", onExternalAbort, { once: true });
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

        if (!content) {
          throw new Error(
            "API beklenmeyen yanıt: streaming yanıtında içerik bulunamadı"
          );
        }
        return content;
      } catch (error) {
        lastError = this.mapRetryError(error, "Chat", timeoutMs, signal);
        if (this.isNonRetryableError(lastError, signal)) {
          throw lastError;
        }
        if (attempt < this.maxRetries - 1) {
          const wait = Math.pow(2, attempt) * 2000;
          console.log(`[Chat] Retrying in ${wait}ms...`);
          await this.delay(wait, signal);
        }
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", onExternalAbort);
      }
    }

    throw lastError;
  }

  async transcribeAudio(
    audioBytes: Uint8Array,
    timeoutMs = 180_000,
    model?: string,
    signal?: AbortSignal,
    filename?: string
  ): Promise<string> {
    if (signal?.aborted) {
      throw this.createCancelledError();
    }

    let lastError: Error | null = null;
    const baseEndpoints = this.resolved;
    const resolvedModel =
      model?.trim() || baseEndpoints.transcriptionModel || null;
    const endpoints =
      model?.trim() && baseEndpoints.preset.id === "fireworks"
        ? resolveProviderEndpoints({
            ...this.runtime,
            transcriptionModel: model.trim(),
          })
        : baseEndpoints;

    if (!endpoints.transcriptionUrl || !resolvedModel) {
      throw new Error(
        `${endpoints.preset.displayName}: Transkripsiyon için model seçilmedi veya sağlayıcı desteklemiyor. Ayarlardan chat/transkripsiyon sağlayıcısını ve modeli yapılandırın.`
      );
    }

    for (let attempt = 0; attempt < this.maxRetries; attempt++) {
      if (signal?.aborted) {
        throw this.createCancelledError();
      }

      const controller = new AbortController();
      const onExternalAbort = () => controller.abort();
      signal?.addEventListener("abort", onExternalAbort, { once: true });
      const timer = setTimeout(() => controller.abort(), timeoutMs);

      try {
        const sizeMB = (audioBytes.byteLength / (1024 * 1024)).toFixed(1);
        console.log(
          `[Transcribe] ${endpoints.preset.id} attempt ${attempt + 1}/${this.maxRetries}, file size: ${sizeMB}MB`
        );

        const txOptions = {
          signal: controller.signal,
          model: resolvedModel,
          language: this.transcriptionLanguage,
          filename,
          prompt: this.customVocabulary,
          fetchImpl: this.fetchImpl,
        };

        let text: string;
        switch (endpoints.adapter) {
          case "elevenlabs-stt":
            text = await elevenlabsTranscribe(endpoints, audioBytes, txOptions);
            break;
          case "deepgram-stt":
            text = await deepgramTranscribe(endpoints, audioBytes, txOptions);
            break;
          case "assemblyai-stt":
            text = await assemblyaiTranscribe(endpoints, audioBytes, txOptions);
            break;
          default:
            text = await openaiCompatibleTranscribe(endpoints, audioBytes, txOptions);
            break;
        }

        return text;
      } catch (error) {
        lastError = this.mapRetryError(error, "Transkripsiyon", timeoutMs, signal);
        if (this.isNonRetryableError(lastError, signal)) {
          throw lastError;
        }
        if (attempt < this.maxRetries - 1) {
          const wait = Math.pow(2, attempt) * 2000;
          console.log(`[Transcribe] Retrying in ${wait}ms...`);
          await this.delay(wait, signal);
        }
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", onExternalAbort);
      }
    }

    throw lastError;
  }

  private createCancelledError(): Error {
    const err = new Error("İşlem iptal edildi");
    err.name = "AbortError";
    return err;
  }

  private isNonRetryableError(error: unknown, signal?: AbortSignal): boolean {
    if (signal?.aborted) return true;
    const msg = error instanceof Error ? error.message : String(error);
    if (error instanceof Error && error.name === "AbortError" && msg === "İşlem iptal edildi") {
      return true;
    }
    return (
      /Kimlik doğrulama başarısız \((401|403)\)/.test(msg) ||
      /Endpoint bulunamadı \(404\)/.test(msg) ||
      /Seçili model bulunamadı veya kullanımdan kaldırıldı \(404\)/.test(msg) ||
      /API hatası (400|401|403|404|422)\b/.test(msg)
    );
  }

  private mapRetryError(
    error: unknown,
    context: string,
    timeoutMs: number,
    externalSignal?: AbortSignal
  ): Error {
    if (externalSignal?.aborted) {
      return this.createCancelledError();
    }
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

  private delay(ms: number, signal?: AbortSignal): Promise<void> {
    if (signal?.aborted) {
      return Promise.reject(this.createCancelledError());
    }
    return new Promise((resolve, reject) => {
      const onAbort = () => {
        clearTimeout(timer);
        reject(this.createCancelledError());
      };
      const timer = setTimeout(() => {
        signal?.removeEventListener("abort", onAbort);
        resolve();
      }, ms);
      signal?.addEventListener("abort", onAbort, { once: true });
    });
  }
}

export { runtimeConfigFromApp, testProviderConnection };
