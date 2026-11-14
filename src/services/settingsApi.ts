/**
 * Stabil Settings API yüzeyi (GEL-15).
 * Faz 3 Settings UI: sağlayıcı/model seçimi, doğrulama, bağlantı testi, hata mesajları.
 * Client oluşturma: createClientFromSettings → provider-agnostic MLPlatformClient.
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

/** Settings kaydı / bağlantı testi öncesi alan doğrulama. */
export function validateProviderSettings(
  fields: ProviderSettingsFields
): SettingsValidationResult {
  const errors: Record<string, string> = {};
  const preset =
    getProviderPreset(normalizeProviderId(fields.providerId)) ??
    getProviderPreset(DEFAULT_PROVIDER_ID)!;

  if (!fields.apiKey?.trim()) {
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

  if (!fields.chatModel?.trim() && !preset.defaultModels.chat) {
    errors.chatModel = "Chat modeli gerekli";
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
