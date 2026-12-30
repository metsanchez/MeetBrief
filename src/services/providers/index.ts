/**
 * Provider Registry çekirdeği.
 * Settings FE için tercih edilen giriş noktası: `services/settingsApi`.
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

export { inferAudioMimeType } from "./openaiCompatible";
export {
  assemblyaiTranscribe,
  deepgramTranscribe,
  elevenlabsTranscribe,
  type SttTranscribeOptions,
} from "./sttAdapters";
