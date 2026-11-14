/**
 * Stabil FE API yüzeyi (Faz 3 Settings UI).
 * Provider Registry + bağlantı testi + runtime çözümleme.
 */

export type {
  AuthStyle,
  ConnectionTestResult,
  ProviderAdapterKind,
  ProviderAuth,
  ProviderCapabilities,
  ProviderDefaultModels,
  ProviderId,
  ProviderPreset,
  ProviderRuntimeConfig,
  ResolvedProviderEndpoints,
} from "./types";

export { DEFAULT_PROVIDER_ID, PROVIDER_PRESETS } from "./presets";

export {
  formatProviderError,
  getProviderPreset,
  isProviderId,
  listProviderPresets,
  normalizeProviderId,
  resolveProviderEndpoints,
  runtimeConfigFromApp,
  testProviderConnection,
} from "./registry";
