/**
 * Stabil Settings API yüzeyi (GEL-15).
 * Faz 3+ Settings UI: sağlayıcı/model seçimi, ayrık transkripsiyon sağlayıcısı,
 * yerel/çevrimdışı sağlayıcılar, doğrulama, bağlantı testi, hata mesajları.
 */

import { MLPlatformClient } from "./api";
import {
  DEFAULT_PROVIDER_ID,
  formatProviderError,
  getProviderPreset,
  listProviderPresets,
  normalizeProviderId,
  resolveProviderEndpoints,
  runtimeConfigFromApp,
  testProviderConnection,
} from "./providers";
import type {
  ConnectionTestResult,
  ProviderId,
  ProviderPreset,
  ProviderRuntimeConfig,
  ResolvedProviderEndpoints,
} from "./providers";
import type { AppConfig } from "../types";

export type {
  ConnectionTestResult,
  ProviderId,
  ProviderPreset,
  ProviderRuntimeConfig,
  ResolvedProviderEndpoints,
};

export {
  DEFAULT_PROVIDER_ID,
  formatProviderError,
  getProviderPreset,
  listProviderPresets,
  normalizeProviderId,
  resolveProviderEndpoints,
  runtimeConfigFromApp,
  testProviderConnection,
};

/** Settings formunun provider alanları. */
export interface ProviderSettingsFields {
  apiKey: string;
  apiBaseUrl: string;
  providerId?: string;
  chatModel?: string;
  transcriptionModel?: string;
  azureApiVersion?: string;
}

export interface SuggestedModels {
  chat: string;
  transcription?: string;
  supportsTranscription: boolean;
}

export interface SettingsValidationResult {
  ok: boolean;
  errors: Record<string, string>;
}

/** FE: sağlayıcı listesi (featured önce). */
export function listProvidersForSettings(): ProviderPreset[] {
  return listProviderPresets();
}

/** FE: chat/not üretimi destekleyen sağlayıcılar. */
export function listChatProviders(): ProviderPreset[] {
  return listProviderPresets().filter((p) => p.capabilities.chat);
}

/** FE: transkripsiyon (STT) destekleyen sağlayıcılar. */
export function listTranscriptionProviders(): ProviderPreset[] {
  return listProviderPresets().filter((p) => p.capabilities.transcription);
}

/** FE: seçili sağlayıcının önerilen modelleri. */
export function getSuggestedModels(
  providerId: string | undefined
): SuggestedModels {
  const preset =
    getProviderPreset(normalizeProviderId(providerId)) ??
    getProviderPreset(DEFAULT_PROVIDER_ID)!;
  return {
    chat: preset.defaultModels.chat,
    transcription: preset.defaultModels.transcription,
    supportsTranscription: preset.capabilities.transcription,
  };
}

/**
 * Sağlayıcı değişince form alanlarını preset varsayılanlarıyla doldurur.
 * Hardcoded model yok — her şey preset.defaultModels'tan gelir.
 */
export function applyProviderSelection<T extends ProviderSettingsFields>(
  previous: T,
  providerId: string
): T {
  const preset = getProviderPreset(providerId);
  if (!preset) return previous;

  return {
    ...previous,
    providerId: preset.id,
    apiBaseUrl: preset.baseUrl || previous.apiBaseUrl,
    chatModel: preset.defaultModels.chat,
    transcriptionModel: preset.defaultModels.transcription,
    azureApiVersion: preset.requiresApiVersion
      ? previous.azureApiVersion || "2024-06-01"
      : undefined,
  };
}

/**
 * Ayrık transkripsiyon sağlayıcısı değişince ilgili alanları preset varsayılanlarıyla doldurur.
 */
export function applyTranscriptionProviderSelection(
  previous: AppConfig,
  providerId: string
): AppConfig {
  const preset = getProviderPreset(providerId);
  if (!preset) return previous;

  return {
    ...previous,
    transcriptionProviderId: preset.id,
    transcriptionApiBaseUrl: preset.baseUrl || previous.transcriptionApiBaseUrl || "",
    transcriptionModel: preset.defaultModels.transcription ?? "",
    transcriptionAzureApiVersion: preset.requiresApiVersion
      ? previous.transcriptionAzureApiVersion || "2024-06-01"
      : undefined,
  };
}

/** Settings kaydı / bağlantı testi öncesi alan doğrulama. */
export function validateProviderSettings(
  fields: ProviderSettingsFields
): SettingsValidationResult {
  const errors: Record<string, string> = {};
  const preset =
    getProviderPreset(normalizeProviderId(fields.providerId)) ??
    getProviderPreset(DEFAULT_PROVIDER_ID)!;

  if (preset.auth.style !== "none" && !fields.apiKey?.trim()) {
    errors.apiKey = "API Key boş bırakılamaz";
  }

  const needsUrl =
    !preset.baseUrl ||
    preset.id === "custom-openai" ||
    preset.id === "azure-openai" ||
    preset.id === "legacy-openai";

  if (needsUrl && !fields.apiBaseUrl?.trim()) {
    errors.apiBaseUrl = "API URL boş bırakılamaz";
  } else if (fields.apiBaseUrl?.trim()) {
    try {
      new URL(fields.apiBaseUrl.trim());
    } catch {
      errors.apiBaseUrl = "Geçerli bir URL girin";
    }
  }

  if (
    preset.capabilities.chat &&
    !fields.chatModel?.trim() &&
    !preset.defaultModels.chat
  ) {
    errors.chatModel = "Chat modeli gerekli";
  }

  return { ok: Object.keys(errors).length === 0, errors };
}

/** Ayrık transkripsiyon sağlayıcısı doğrulaması. */
export function validateTranscriptionSettings(
  config: AppConfig
): SettingsValidationResult {
  if (!config.useSeparateTranscriptionProvider) {
    return { ok: true, errors: {} };
  }

  const errors: Record<string, string> = {};
  const preset =
    getProviderPreset(normalizeProviderId(config.transcriptionProviderId)) ??
    getProviderPreset("local-whisper")!;

  if (preset.auth.style !== "none" && !config.transcriptionApiKey?.trim()) {
    errors.transcriptionApiKey = "Transkripsiyon API Key boş bırakılamaz";
  }

  const needsUrl =
    !preset.baseUrl ||
    preset.id === "custom-openai" ||
    preset.id === "azure-openai" ||
    preset.id === "legacy-openai";

  if (needsUrl && !config.transcriptionApiBaseUrl?.trim()) {
    errors.transcriptionApiBaseUrl = "Transkripsiyon API URL boş bırakılamaz";
  } else if (config.transcriptionApiBaseUrl?.trim()) {
    try {
      new URL(config.transcriptionApiBaseUrl.trim());
    } catch {
      errors.transcriptionApiBaseUrl = "Geçerli bir URL girin";
    }
  }

  if (
    !config.transcriptionModel?.trim() &&
    !preset.defaultModels.transcription
  ) {
    errors.transcriptionModel = "Transkripsiyon modeli gerekli";
  }

  return { ok: Object.keys(errors).length === 0, errors };
}

/** Settings'ten bağlantı testi — anlaşılır Türkçe mesaj döner. */
export async function testSettingsConnection(
  fields: ProviderSettingsFields,
  fetchImpl?: typeof fetch
): Promise<ConnectionTestResult> {
  const validation = validateProviderSettings(fields);
  if (!validation.ok) {
    const first = Object.values(validation.errors)[0] ?? "Ayarlar geçersiz.";
    return { ok: false, message: first };
  }

  return testProviderConnection(
    runtimeConfigFromApp(fields),
    fetchImpl ?? fetch
  );
}

/** Ayrık transkripsiyon sağlayıcısı bağlantı testi. */
export async function testTranscriptionConnection(
  config: AppConfig,
  fetchImpl?: typeof fetch
): Promise<ConnectionTestResult> {
  const validation = validateTranscriptionSettings({
    ...config,
    useSeparateTranscriptionProvider: true,
  });
  if (!validation.ok) {
    const first = Object.values(validation.errors)[0] ?? "Transkripsiyon ayarları geçersiz.";
    return { ok: false, message: first };
  }

  const runtime = runtimeConfigFromApp({
    providerId: config.transcriptionProviderId ?? "local-whisper",
    apiKey: config.transcriptionApiKey ?? "",
    apiBaseUrl: config.transcriptionApiBaseUrl ?? "",
    transcriptionModel: config.transcriptionModel,
    azureApiVersion: config.transcriptionAzureApiVersion,
  });

  return testProviderConnection(runtime, fetchImpl ?? fetch);
}

/** Chat / not üretimi sağlayıcısı kullanıma hazır mı (yerel auth:none dahil)? */
export function isChatProviderReady(config: AppConfig): boolean {
  const preset = getProviderPreset(normalizeProviderId(config.providerId));
  if (!preset || !preset.capabilities.chat) return false;
  if (preset.auth.style === "none") return true;
  return Boolean(config.apiKey?.trim());
}

/** Transkripsiyon sağlayıcısı kullanıma hazır mı (ayrık sağlayıcı ve yerel dahil)? */
export function isTranscriptionProviderReady(config: AppConfig): boolean {
  if (config.useSeparateTranscriptionProvider) {
    const txPreset = getProviderPreset(
      normalizeProviderId(config.transcriptionProviderId)
    );
    if (!txPreset || !txPreset.capabilities.transcription) return false;
    if (txPreset.auth.style === "none") return true;
    return Boolean(config.transcriptionApiKey?.trim());
  }

  const preset = getProviderPreset(normalizeProviderId(config.providerId));
  if (!preset || !preset.capabilities.transcription) return false;
  if (preset.auth.style === "none") return true;
  return Boolean(config.apiKey?.trim());
}

/** Settings kaydından provider-agnostic client. */
export function createClientFromSettings(
  fields: ProviderSettingsFields
): MLPlatformClient {
  return MLPlatformClient.fromAppConfig(fields);
}

/** Çözülmüş endpoint/model özeti (Settings önizleme / debug). */
export function previewResolvedSettings(
  fields: ProviderSettingsFields
): ResolvedProviderEndpoints {
  return resolveProviderEndpoints(runtimeConfigFromApp(fields));
}
