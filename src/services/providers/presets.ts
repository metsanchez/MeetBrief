import type { ProviderPreset } from "./types";

/**
 * OSS'de nötr cloud preset'ler önde; Trendyol/legacy sonda.
 * Varsayılan üretim yolu: openai (featured).
 */
export const PROVIDER_PRESETS: readonly ProviderPreset[] = [
  {
    id: "openai",
    displayName: "OpenAI",
    capabilities: { chat: true, transcription: true },
    auth: { style: "bearer" },
    baseUrl: "https://api.openai.com/v1",
    defaultModels: {
      chat: "gpt-4o",
      transcription: "gpt-4o-transcribe",
    },
    adapter: "openai-compatible",
    urlMode: "root",
    featured: true,
  },
  {
    id: "anthropic",
    displayName: "Anthropic",
    capabilities: { chat: true, transcription: false },
    auth: { style: "api-key", headerName: "x-api-key" },
    baseUrl: "https://api.anthropic.com",
    defaultModels: {
      chat: "claude-sonnet-4-20250514",
    },
    adapter: "anthropic-messages",
    urlMode: "root",
    featured: true,
    notes: "Chat Messages API. Transkripsiyon için OpenAI / OpenRouter / Custom kullanın.",
  },
  {
    id: "gemini",
    displayName: "Google Gemini",
    capabilities: { chat: true, transcription: true },
    auth: { style: "bearer" },
    baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai",
    defaultModels: {
      chat: "gemini-2.0-flash",
      transcription: "gemini-2.0-flash",
    },
    adapter: "openai-compatible",
    urlMode: "root",
    featured: true,
    notes: "Gemini OpenAI-uyumlu endpoint.",
  },
  {
    id: "openrouter",
    displayName: "OpenRouter",
    capabilities: { chat: true, transcription: true },
    auth: { style: "bearer" },
    baseUrl: "https://openrouter.ai/api/v1",
    defaultModels: {
      chat: "anthropic/claude-sonnet-4",
      transcription: "openai/gpt-4o-transcribe",
    },
    adapter: "openai-compatible",
    urlMode: "root",
    featured: true,
  },
  {
    id: "azure-openai",
    displayName: "Azure OpenAI",
    capabilities: { chat: true, transcription: true },
    auth: { style: "azure-api-key", headerName: "api-key" },
    baseUrl: "",
    defaultModels: {
      chat: "gpt-4o",
      transcription: "whisper",
    },
    adapter: "openai-compatible",
    urlMode: "root",
    requiresApiVersion: true,
    featured: true,
    notes:
      "Base URL: https://{resource}.openai.azure.com/openai/deployments/{deployment}",
  },
  {
    id: "custom-openai",
    displayName: "Custom (OpenAI-compatible)",
    capabilities: { chat: true, transcription: true },
    auth: { style: "bearer" },
    baseUrl: "",
    defaultModels: {
      chat: "gpt-4o",
      transcription: "gpt-4o-transcribe",
    },
    adapter: "openai-compatible",
    urlMode: "root",
    featured: true,
    notes: "Herhangi bir OpenAI-uyumlu gateway. Base URL /v1 kökü olmalı.",
  },
  {
    id: "legacy-openai",
    displayName: "Legacy / Custom gateway",
    capabilities: { chat: true, transcription: true },
    auth: { style: "bearer" },
    baseUrl: "",
    defaultModels: {
      chat: "anthropic/claude-sonnet-4-6",
      transcription: "openai/gpt-4o-transcribe",
    },
    adapter: "openai-compatible",
    urlMode: "chat-completions",
    featured: false,
    notes:
      "Eski tam chat/completions URL'si. Production varsayılanı değildir; açıkça seçilmelidir.",
  },
] as const;

export const DEFAULT_PROVIDER_ID = "openai" as const;
