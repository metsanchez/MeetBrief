export interface MeetingNote {
  meeting_title: string;
  date: string;
  duration: string;
  participants: string[];
  summary: string;
  topics: Topic[];
  key_decisions: string[];
  open_questions: string[];
  next_steps: string[];
}

export interface Topic {
  title: string;
  timestamp: string;
  discussion: string;
  decisions: string[];
  action_items: ActionItem[];
}

export interface ActionItem {
  task: string;
  assignee: string;
  deadline: string;
}

export type ProcessingStep = "transcribing" | "generating_notes" | "saving";

export type StepStatus = "pending" | "processing" | "completed" | "error";

export interface ProcessingState {
  currentStep: ProcessingStep;
  steps: Record<ProcessingStep, StepStatus>;
  errorMessage?: string;
}

export interface RecordingState {
  isRecording: boolean;
  startTime: number | null;
  elapsedSeconds: number;
  meetingTitle: string;
}

export type BuiltinMeetingType =
  | "general"
  | "detailed"
  | "keypoints"
  | "standup"
  | "planning"
  | "retrospective"
  | "one-on-one"
  | "client-call"
  | "tech-review";

export type MeetingType = BuiltinMeetingType | (string & {});

export type BookmarkKind =
  | "highlight"
  | "decision"
  | "action"
  | "question"
  | "note";

export interface RecordingBookmark {
  id: string;
  timestampSeconds: number;
  formattedTime: string;
  kind: BookmarkKind;
  text: string;
}

export type TranscriptionLanguage = "auto" | "tr" | "en" | "de" | "fr" | "es";

export type OutputLanguage = "tr" | "en" | "auto";

export type UiLanguage = "en" | "tr";

export type ThemeMode = "dark" | "light";

export interface CustomTemplate {
  id: string;
  name: string;
  promptInstructions: string;
}

export interface DetectedMeeting {
  app_id: string;
  app_name: string;
  badge: string;
  source?: "desktop" | "browser";
}

export interface DiscoveredLocalServer {
  id: string;
  providerId: string;
  name: string;
  baseUrl: string;
  kind: "chat" | "transcription" | "both";
  models: string[];
  runningModels?: string[];
}

export interface LocalModelRecommendation {
  id: string;
  name: string;
  downloadSizeMb: number;
  minRamGb: number;
  minVramGb: number;
  speedTier: "ultra-fast" | "fast" | "balanced" | "accurate" | (string & {});
  turkishQuality: "basic" | "good" | "great" | "best" | (string & {});
  tier: "recommended" | "compatible" | "heavy" | "unsupported" | (string & {});
  estimatedDevice: string;
  installed: boolean;
  reasonCode: string;
}

export interface HardwareProfile {
  os: string;
  arch: string;
  cpuName: string;
  cpuCores: number;
  totalRamGb: number;
  availableRamGb: number;
  gpuName?: string;
  gpuVendor: string;
  gpuVramGb?: number;
  hasCuda: boolean;
  hasMetal: boolean;
  freeDiskGb: number;
  pythonAvailable: boolean;
  pythonVersion?: string;
  recommendedDevice: string;
  recommendedComputeType: string;
  recommendations: LocalModelRecommendation[];
}

export interface LocalWhisperStatus {
  venvReady: boolean;
  running: boolean;
  managedByApp: boolean;
  activeModel?: string;
  baseUrl: string;
  device?: string;
  computeType?: string;
  installedModels: string[];
  pythonAvailable: boolean;
  error?: string;
}

export interface LocalWhisperProgress {
  modelId: string;
  stage:
    | "checking"
    | "creating_venv"
    | "installing_runtime"
    | "downloading_model"
    | "starting_server"
    | "ready"
    | "error"
    | (string & {});
  percent: number;
  detail?: string;
}

export interface GlobalActionItem {
  id: string;
  notePath: string;
  noteTitle: string;
  noteDate: string;
  checkboxIndex: number;
  checked: boolean;
  text: string;
  task: string;
  assignee?: string;
  deadline?: string;
}

export interface OrphanedRecording {
  dirPath: string;
  name: string;
  chunks: string[];
}

export interface AudioLevels {
  system: number;
  mic: number;
  peak: number;
}

export interface AppConfig {
  apiKey: string;
  apiBaseUrl: string;
  /** Provider Registry id — örn. openai, anthropic, openrouter, ollama, custom-openai */
  providerId?: string;
  /** Yapılandırılabilir chat modeli; boşsa preset defaultModels.chat */
  chatModel?: string;
  /** Yapılandırılabilir transkripsiyon modeli; boşsa preset default */
  transcriptionModel?: string;
  /** Azure OpenAI api-version */
  azureApiVersion?: string;
  /** Transkripsiyon için ayrı sağlayıcı kullan */
  useSeparateTranscriptionProvider?: boolean;
  /** Ayrık transkripsiyon sağlayıcı id */
  transcriptionProviderId?: string;
  /** Ayrık transkripsiyon API anahtarı */
  transcriptionApiKey?: string;
  /** Ayrık transkripsiyon Base URL */
  transcriptionApiBaseUrl?: string;
  /** Ayrık transkripsiyon Azure api-version */
  transcriptionAzureApiVersion?: string;
  /** Transkripsiyon dili (auto = otomatik algıla) */
  transcriptionLanguage?: TranscriptionLanguage;
  /** Üretilen not çıktı dili */
  outputLanguage?: OutputLanguage;
  /** Kullanıcının tanımladığı özel toplantı şablonları */
  customTemplates?: CustomTemplate[];
  /** Toplantı uygulaması algılandığında bildirim göster */
  meetingDetectionNotifications?: boolean;
  /** Uygulama arayüz dili (en | tr) */
  uiLanguage?: UiLanguage;
  /** Uygulama teması (varsayılan: dark) */
  theme?: ThemeMode;
  /** Kurulum sihirbazı kapatıldı mı */
  onboardingDismissed?: boolean;
  /** Transkripsiyon doğruluğunu artırmak için özel terim sözlüğü */
  customVocabulary?: string;
  notesDir: string;
  recordingsDir: string;
  useLoopback: boolean;
  liveTranscription: boolean;
  obsidianVaultPath?: string;
  defaultMeetingType?: MeetingType;
  selectedInputDevice?: string;
}

export interface AudioDevice {
  name: string;
  id: string;
  is_loopback: boolean;
  is_default: boolean;
}

export interface SavedNote {
  filename: string;
  title: string;
  date: string;
  path: string;
  tags?: string[];
  content?: string;
  pinned?: boolean;
}
