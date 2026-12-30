/** Stabil sözleşme — Faz 3 Settings UI bu yüzeye bağlanır. */

export type ProviderId =
  | "openai"
  | "anthropic"
  | "gemini"
  | "openrouter"
  | "azure-openai"
  | "groq"
  | "deepseek"
  | "mistral"
  | "together"
  | "xai"
  | "elevenlabs"
  | "deepgram"
  | "assemblyai"
  | "fireworks"
  | "ollama"
  | "lm-studio"
  | "llama-cpp"
  | "jan"
  | "local-whisper"
  | "custom-openai"
  | "legacy-openai";

export type AuthStyle = "bearer" | "api-key" | "azure-api-key" | "token" | "raw" | "none";

export interface ProviderCapabilities {
  chat: boolean;
  transcription: boolean;
}

export interface ProviderAuth {
  style: AuthStyle;
  /** api-key / azure için header adı (varsayılan: Authorization veya api-key) */
  headerName?: string;
}

export interface ProviderDefaultModels {
  chat: string;
  transcription?: string;
}

export type ProviderAdapterKind =
  | "openai-compatible"
  | "anthropic-messages"
  | "elevenlabs-stt"
  | "deepgram-stt"
  | "assemblyai-stt";

/**
 * Provider Registry preset sözleşmesi.
 * FE Settings: listProviderPresets() / getProviderPreset(id)
 */
export interface ProviderPreset {
  id: ProviderId;
  displayName: string;
  capabilities: ProviderCapabilities;
  auth: ProviderAuth;
  /** Boş olabilir (custom / azure kullanıcı doldurur). */
  baseUrl: string;
  defaultModels: ProviderDefaultModels;
  adapter: ProviderAdapterKind;
  /**
   * baseUrl'in chat/completions mi yoksa /v1 kökü mü olduğu.
   * "root" → {base}/chat/completions ve {base}/audio/transcriptions
   * "chat-completions" → verilen URL chat endpoint; transcription türetilir
   */
  urlMode: "root" | "chat-completions";
  /** Azure OpenAI için zorunlu query param. */
  requiresApiVersion?: boolean;
  /** UI ipucu — legacy / custom / local açıklaması. */
  notes?: string;
  /** OSS varsayılan listesinde önde mi (legacy sonda). */
  featured?: boolean;
  /** Yerel / çevrimdışı çalışan sağlayıcı (API anahtarı gerektirmez). */
  isLocal?: boolean;
}

/** Çalışma zamanı / kayıtlı ayar yüzeyi. */
export interface ProviderRuntimeConfig {
  providerId: ProviderId;
  apiKey: string;
  /** Override; boşsa preset.baseUrl. */
  apiBaseUrl?: string;
  chatModel?: string;
  transcriptionModel?: string;
  /** Azure: 2024-06-01 vb. */
  azureApiVersion?: string;
}

export interface ResolvedProviderEndpoints {
  preset: ProviderPreset;
  chatUrl: string;
  transcriptionUrl: string | null;
  headers: Record<string, string>;
  chatModel: string;
  transcriptionModel: string | null;
  adapter: ProviderAdapterKind;
}

export interface ConnectionTestResult {
  ok: boolean;
  message: string;
  statusCode?: number;
}
