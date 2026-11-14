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

export type MeetingType = "general" | "standup" | "retrospective" | "one-on-one" | "planning";

export interface AppConfig {
  apiKey: string;
  apiBaseUrl: string;
  /** Provider Registry id — örn. openai, anthropic, openrouter, custom-openai */
  providerId?: string;
  /** Yapılandırılabilir chat modeli; boşsa preset defaultModels.chat */
  chatModel?: string;
  /** Yapılandırılabilir transkripsiyon modeli; boşsa preset default */
  transcriptionModel?: string;
  /** Azure OpenAI api-version */
  azureApiVersion?: string;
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
}
