# Zoom Notetaker Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a Tauri desktop app that silently captures system audio during Zoom meetings, transcribes it via gpt-4o-transcribe, and generates structured meeting notes with Claude 4.6 Sonnet.

**Architecture:** Modular pipeline — 4 independent modules (Audio Capture → Transcription → AI Processing → Storage/Export) communicating through well-defined interfaces. Rust handles audio capture via cpal, React/TypeScript handles UI and API calls. Both AI models are accessed through Trendyol ML Platform's OpenAI-compatible gateway.

**Tech Stack:** Tauri v2, React 18, TypeScript, Vite, Rust, cpal crate, Trendyol ML Platform API (gpt-4o-transcribe + Claude 4.6 Sonnet)

---

## File Structure

```
ZoomInOut/
├── src-tauri/
│   ├── Cargo.toml                    # Rust dependencies (tauri, cpal, hound, serde)
│   ├── tauri.conf.json               # Tauri app config
│   ├── capabilities/
│   │   └── default.json              # Tauri v2 permissions
│   └── src/
│       ├── main.rs                   # Tauri entry point
│       ├── lib.rs                    # Module declarations + Tauri setup
│       ├── audio.rs                  # System audio loopback capture with cpal
│       └── commands.rs               # Tauri IPC commands (start/stop recording, get notes)
├── src/
│   ├── main.tsx                      # React entry point
│   ├── App.tsx                       # Root component with routing
│   ├── App.css                       # Global styles
│   ├── types/
│   │   └── index.ts                  # Shared TypeScript types (MeetingNote, ProcessingStatus, etc.)
│   ├── services/
│   │   ├── api.ts                    # Trendyol ML Platform HTTP client
│   │   ├── transcription.ts          # Audio chunk → text transcription orchestrator
│   │   ├── noteGenerator.ts          # Transcript → structured notes via Claude
│   │   └── storage.ts               # Read/write Markdown files, Obsidian export
│   ├── components/
│   │   ├── RecordingScreen.tsx       # Main screen: start/stop recording
│   │   ├── ProcessingScreen.tsx      # Progress: transcription → notes → save
│   │   ├── NotesListScreen.tsx       # Past notes browser with search
│   │   ├── NoteDetailScreen.tsx      # Single note Markdown preview
│   │   └── SettingsScreen.tsx        # API key, directories, Obsidian vault config
│   └── hooks/
│       └── useRecording.ts           # Recording state management hook
├── tests/
│   ├── services/
│   │   ├── api.test.ts               # API client tests
│   │   ├── transcription.test.ts     # Transcription service tests
│   │   ├── noteGenerator.test.ts     # Note generation tests
│   │   └── storage.test.ts           # Storage service tests
│   └── setup.ts                      # Test setup (mocks, utilities)
├── package.json
├── tsconfig.json
├── vite.config.ts
├── index.html
└── .gitignore
```

---

## Task 1: Project Scaffold

**Files:**
- Create: `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, `.gitignore`
- Create: `src-tauri/Cargo.toml`, `src-tauri/tauri.conf.json`, `src-tauri/capabilities/default.json`
- Create: `src-tauri/src/main.rs`, `src-tauri/src/lib.rs`
- Create: `src/main.tsx`, `src/App.tsx`, `src/App.css`

- [ ] **Step 1: Initialize Tauri v2 project**

```bash
npm create tauri-app@latest . -- --template react-ts --manager npm
```

If the directory is not empty, move existing docs out first, then move back after scaffolding.

- [ ] **Step 2: Add Rust dependencies**

In `src-tauri/Cargo.toml`, add under `[dependencies]`:

```toml
[dependencies]
tauri = { version = "2", features = [] }
tauri-plugin-shell = "2"
tauri-plugin-fs = "2"
tauri-plugin-dialog = "2"
serde = { version = "1", features = ["derive"] }
serde_json = "1"
cpal = "0.15"
hound = "3.5"
tokio = { version = "1", features = ["full"] }
reqwest = { version = "0.12", features = ["json", "multipart"] }
```

- [ ] **Step 3: Add frontend dependencies**

```bash
npm install react-router-dom react-markdown
npm install -D vitest @testing-library/react @testing-library/jest-dom jsdom
```

- [ ] **Step 4: Configure Vitest**

In `vite.config.ts`:

```typescript
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  clearScreen: false,
  server: {
    port: 1420,
    strictPort: true,
    watch: {
      ignored: ["**/src-tauri/**"],
    },
  },
  test: {
    globals: true,
    environment: "jsdom",
    setupFiles: "./tests/setup.ts",
  },
});
```

- [ ] **Step 5: Create test setup file**

Create `tests/setup.ts`:

```typescript
import "@testing-library/jest-dom/vitest";
```

- [ ] **Step 6: Update .gitignore**

Append to `.gitignore`:

```
.superpowers/
*.wav
```

- [ ] **Step 7: Verify project builds**

```bash
npm run tauri dev
```

Expected: Tauri app window opens with default React template.

- [ ] **Step 8: Commit**

```bash
git init
git add -A
git commit -m "chore: scaffold Tauri v2 + React + TypeScript project"
```

---

## Task 2: TypeScript Types

**Files:**
- Create: `src/types/index.ts`

- [ ] **Step 1: Define all shared types**

Create `src/types/index.ts`:

```typescript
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

export interface AppConfig {
  apiKey: string;
  apiBaseUrl: string;
  notesDir: string;
  recordingsDir: string;
  obsidianVaultPath?: string;
}

export interface SavedNote {
  filename: string;
  title: string;
  date: string;
  path: string;
}
```

- [ ] **Step 2: Commit**

```bash
git add src/types/index.ts
git commit -m "feat: add shared TypeScript type definitions"
```

---

## Task 3: Rust Audio Capture Module

**Files:**
- Create: `src-tauri/src/audio.rs`
- Modify: `src-tauri/src/lib.rs`

- [ ] **Step 1: Implement audio capture module**

Create `src-tauri/src/audio.rs`:

```rust
use cpal::traits::{DeviceTrait, HostTrait, StreamTrait};
use hound::{WavSpec, WavWriter};
use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};

pub struct AudioRecorder {
    is_recording: Arc<AtomicBool>,
    output_dir: PathBuf,
    chunk_duration_secs: u64,
}

impl AudioRecorder {
    pub fn new(output_dir: PathBuf, chunk_duration_secs: u64) -> Self {
        Self {
            is_recording: Arc::new(AtomicBool::new(false)),
            output_dir,
            chunk_duration_secs,
        }
    }

    pub fn start(&self) -> Result<(), String> {
        if self.is_recording.load(Ordering::SeqCst) {
            return Err("Already recording".into());
        }

        std::fs::create_dir_all(&self.output_dir)
            .map_err(|e| format!("Failed to create output dir: {}", e))?;

        self.is_recording.store(true, Ordering::SeqCst);

        let is_recording = self.is_recording.clone();
        let output_dir = self.output_dir.clone();
        let chunk_duration = self.chunk_duration_secs;

        std::thread::spawn(move || {
            if let Err(e) = record_system_audio(is_recording, output_dir, chunk_duration) {
                eprintln!("Recording error: {}", e);
            }
        });

        Ok(())
    }

    pub fn stop(&self) -> Result<Vec<PathBuf>, String> {
        self.is_recording.store(false, Ordering::SeqCst);
        std::thread::sleep(std::time::Duration::from_millis(500));

        let mut chunks: Vec<PathBuf> = std::fs::read_dir(&self.output_dir)
            .map_err(|e| format!("Failed to read output dir: {}", e))?
            .filter_map(|entry| entry.ok())
            .map(|entry| entry.path())
            .filter(|path| path.extension().map_or(false, |ext| ext == "wav"))
            .collect();

        chunks.sort();
        Ok(chunks)
    }

    pub fn is_recording(&self) -> bool {
        self.is_recording.load(Ordering::SeqCst)
    }
}

fn record_system_audio(
    is_recording: Arc<AtomicBool>,
    output_dir: PathBuf,
    chunk_duration_secs: u64,
) -> Result<(), String> {
    let host = cpal::default_host();

    let device = host
        .default_output_device()
        .ok_or("No output device found")?;

    let config = device
        .default_output_config()
        .map_err(|e| format!("Failed to get default config: {}", e))?;

    let sample_rate = config.sample_rate().0;
    let channels = config.channels();

    let spec = WavSpec {
        channels,
        sample_rate,
        bits_per_sample: 16,
        sample_format: hound::SampleFormat::Int,
    };

    let samples_per_chunk = (sample_rate as u64 * channels as u64 * chunk_duration_secs) as usize;
    let mut chunk_index: u32 = 0;
    let mut sample_count: usize = 0;

    let writer = Arc::new(Mutex::new(create_chunk_writer(
        &output_dir,
        chunk_index,
        spec,
    )?));

    let writer_clone = writer.clone();
    let is_recording_clone = is_recording.clone();
    let output_dir_clone = output_dir.clone();

    let stream = device
        .build_input_stream(
            &config.into(),
            move |data: &[f32], _: &cpal::InputCallbackInfo| {
                if !is_recording_clone.load(Ordering::SeqCst) {
                    return;
                }

                let mut w = writer_clone.lock().unwrap();
                for &sample in data {
                    let amplitude = (sample * i16::MAX as f32) as i16;
                    let _ = w.write_sample(amplitude);
                    sample_count += 1;
                }

                if sample_count >= samples_per_chunk {
                    let _ = w.finalize();
                    chunk_index += 1;
                    sample_count = 0;
                    if let Ok(new_writer) =
                        create_chunk_writer(&output_dir_clone, chunk_index, spec)
                    {
                        *w = new_writer;
                    }
                }
            },
            |err| eprintln!("Stream error: {}", err),
            None,
        )
        .map_err(|e| format!("Failed to build stream: {}", e))?;

    stream
        .play()
        .map_err(|e| format!("Failed to play stream: {}", e))?;

    while is_recording.load(Ordering::SeqCst) {
        std::thread::sleep(std::time::Duration::from_millis(100));
    }

    drop(stream);
    let mut w = writer.lock().unwrap();
    let _ = w.finalize();

    Ok(())
}

fn create_chunk_writer(
    output_dir: &PathBuf,
    chunk_index: u32,
    spec: WavSpec,
) -> Result<WavWriter<std::io::BufWriter<std::fs::File>>, String> {
    let path = output_dir.join(format!("chunk-{:03}.wav", chunk_index));
    WavWriter::create(path, spec).map_err(|e| format!("Failed to create WAV writer: {}", e))
}
```

- [ ] **Step 2: Register module in lib.rs**

In `src-tauri/src/lib.rs`, add:

```rust
mod audio;
mod commands;
```

- [ ] **Step 3: Verify Rust compiles**

```bash
cd src-tauri && cargo check
```

Expected: Compilation succeeds (warnings OK, no errors).

- [ ] **Step 4: Commit**

```bash
git add src-tauri/src/audio.rs src-tauri/src/lib.rs
git commit -m "feat: add Rust system audio capture module with cpal"
```

---

## Task 4: Tauri IPC Commands

**Files:**
- Create: `src-tauri/src/commands.rs`
- Modify: `src-tauri/src/lib.rs`

- [ ] **Step 1: Implement Tauri commands**

Create `src-tauri/src/commands.rs`:

```rust
use crate::audio::AudioRecorder;
use std::path::PathBuf;
use std::sync::Mutex;
use tauri::State;

pub struct RecorderState(pub Mutex<Option<AudioRecorder>>);

#[tauri::command]
pub fn start_recording(
    state: &State<RecorderState>,
    recordings_dir: String,
    meeting_name: String,
) -> Result<String, String> {
    let dir = PathBuf::from(&recordings_dir).join(&meeting_name);
    let recorder = AudioRecorder::new(dir.clone(), 300); // 5 min chunks
    recorder.start()?;

    let mut guard = state.0.lock().map_err(|e| e.to_string())?;
    *guard = Some(recorder);

    Ok(dir.to_string_lossy().to_string())
}

#[tauri::command]
pub fn stop_recording(state: &State<RecorderState>) -> Result<Vec<String>, String> {
    let guard = state.0.lock().map_err(|e| e.to_string())?;
    match guard.as_ref() {
        Some(recorder) => {
            let chunks = recorder.stop()?;
            Ok(chunks.iter().map(|p| p.to_string_lossy().to_string()).collect())
        }
        None => Err("No active recording".into()),
    }
}

#[tauri::command]
pub fn is_recording(state: &State<RecorderState>) -> bool {
    let guard = state.0.lock().unwrap();
    guard.as_ref().map_or(false, |r| r.is_recording())
}
```

- [ ] **Step 2: Wire commands into Tauri app**

Update `src-tauri/src/lib.rs`:

```rust
mod audio;
mod commands;

use commands::RecorderState;
use std::sync::Mutex;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_dialog::init())
        .manage(RecorderState(Mutex::new(None)))
        .invoke_handler(tauri::generate_handler![
            commands::start_recording,
            commands::stop_recording,
            commands::is_recording,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
```

- [ ] **Step 3: Verify compilation**

```bash
cd src-tauri && cargo check
```

Expected: Compiles without errors.

- [ ] **Step 4: Commit**

```bash
git add src-tauri/src/commands.rs src-tauri/src/lib.rs
git commit -m "feat: add Tauri IPC commands for recording control"
```

---

## Task 5: API Client Service

**Files:**
- Create: `src/services/api.ts`
- Create: `tests/services/api.test.ts`

- [ ] **Step 1: Write failing tests for API client**

Create `tests/services/api.test.ts`:

```typescript
import { describe, it, expect, vi, beforeEach } from "vitest";
import { MLPlatformClient } from "../src/services/api";

const mockFetch = vi.fn();
global.fetch = mockFetch;

describe("MLPlatformClient", () => {
  let client: MLPlatformClient;

  beforeEach(() => {
    vi.clearAllMocks();
    client = new MLPlatformClient(
      "https://mlplatform.gcp.trendyol.com/piper/genai/chat/completions",
      "test-api-key"
    );
  });

  it("sends chat completion request with correct headers", async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        choices: [{ message: { content: "response text" } }],
      }),
    });

    const result = await client.chatCompletion(
      "anthropic/claude-sonnet-4-6",
      [{ role: "user", content: "hello" }]
    );

    expect(mockFetch).toHaveBeenCalledWith(
      "https://mlplatform.gcp.trendyol.com/piper/genai/chat/completions",
      expect.objectContaining({
        method: "POST",
        headers: {
          Authorization: "Bearer test-api-key",
          "Content-Type": "application/json",
        },
      })
    );
    expect(result).toBe("response text");
  });

  it("retries on failure up to 3 times", async () => {
    mockFetch
      .mockRejectedValueOnce(new Error("network error"))
      .mockRejectedValueOnce(new Error("network error"))
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          choices: [{ message: { content: "success" } }],
        }),
      });

    const result = await client.chatCompletion(
      "anthropic/claude-sonnet-4-6",
      [{ role: "user", content: "hello" }]
    );

    expect(mockFetch).toHaveBeenCalledTimes(3);
    expect(result).toBe("success");
  });

  it("throws after 3 failed retries", async () => {
    mockFetch.mockRejectedValue(new Error("network error"));

    await expect(
      client.chatCompletion("anthropic/claude-sonnet-4-6", [
        { role: "user", content: "hello" },
      ])
    ).rejects.toThrow("network error");

    expect(mockFetch).toHaveBeenCalledTimes(3);
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

```bash
npx vitest run tests/services/api.test.ts
```

Expected: FAIL — module not found.

- [ ] **Step 3: Implement API client**

Create `src/services/api.ts`:

```typescript
export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export class MLPlatformClient {
  private baseUrl: string;
  private apiKey: string;
  private maxRetries = 3;

  constructor(baseUrl: string, apiKey: string) {
    this.baseUrl = baseUrl;
    this.apiKey = apiKey;
  }

  async chatCompletion(
    model: string,
    messages: ChatMessage[]
  ): Promise<string> {
    let lastError: Error | null = null;

    for (let attempt = 0; attempt < this.maxRetries; attempt++) {
      try {
        const response = await fetch(this.baseUrl, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${this.apiKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ model, messages }),
        });

        if (!response.ok) {
          throw new Error(`API error: ${response.status} ${response.statusText}`);
        }

        const data = await response.json();
        return data.choices[0].message.content;
      } catch (error) {
        lastError = error as Error;
        if (attempt < this.maxRetries - 1) {
          await this.delay(Math.pow(2, attempt) * 1000);
        }
      }
    }

    throw lastError;
  }

  async transcribeAudio(audioBase64: string): Promise<string> {
    return this.chatCompletion("openai/gpt-4o-transcribe", [
      {
        role: "user",
        content: audioBase64,
      },
    ]);
  }

  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
```

- [ ] **Step 4: Run tests to verify they pass**

```bash
npx vitest run tests/services/api.test.ts
```

Expected: All 3 tests PASS.

- [ ] **Step 5: Commit**

```bash
git add src/services/api.ts tests/services/api.test.ts
git commit -m "feat: add ML Platform API client with retry logic"
```

---

## Task 6: Transcription Service

**Files:**
- Create: `src/services/transcription.ts`
- Create: `tests/services/transcription.test.ts`

- [ ] **Step 1: Write failing tests**

Create `tests/services/transcription.test.ts`:

```typescript
import { describe, it, expect, vi, beforeEach } from "vitest";
import { TranscriptionService } from "../src/services/transcription";
import { MLPlatformClient } from "../src/services/api";

vi.mock("../src/services/api");

describe("TranscriptionService", () => {
  let service: TranscriptionService;
  let mockClient: MLPlatformClient;

  beforeEach(() => {
    vi.clearAllMocks();
    mockClient = new MLPlatformClient("http://test", "key");
    service = new TranscriptionService(mockClient);
  });

  it("transcribes a single audio chunk and returns text", async () => {
    vi.mocked(mockClient.transcribeAudio).mockResolvedValueOnce(
      "Merhaba, bugünkü toplantıya hoş geldiniz."
    );

    const result = await service.transcribeChunks(["/path/chunk-000.wav"]);

    expect(result).toBe("Merhaba, bugünkü toplantıya hoş geldiniz.");
  });

  it("concatenates multiple chunks with separators", async () => {
    vi.mocked(mockClient.transcribeAudio)
      .mockResolvedValueOnce("Birinci bölüm.")
      .mockResolvedValueOnce("İkinci bölüm.");

    const result = await service.transcribeChunks([
      "/path/chunk-000.wav",
      "/path/chunk-001.wav",
    ]);

    expect(result).toBe("Birinci bölüm.\n\nİkinci bölüm.");
  });

  it("reports progress via callback", async () => {
    vi.mocked(mockClient.transcribeAudio)
      .mockResolvedValueOnce("A")
      .mockResolvedValueOnce("B");

    const progress = vi.fn();
    await service.transcribeChunks(
      ["/path/chunk-000.wav", "/path/chunk-001.wav"],
      progress
    );

    expect(progress).toHaveBeenCalledWith(1, 2);
    expect(progress).toHaveBeenCalledWith(2, 2);
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

```bash
npx vitest run tests/services/transcription.test.ts
```

Expected: FAIL — module not found.

- [ ] **Step 3: Implement transcription service**

Create `src/services/transcription.ts`:

```typescript
import { readBinaryFile } from "@tauri-apps/plugin-fs";
import { MLPlatformClient } from "./api";

export class TranscriptionService {
  private client: MLPlatformClient;

  constructor(client: MLPlatformClient) {
    this.client = client;
  }

  async transcribeChunks(
    chunkPaths: string[],
    onProgress?: (completed: number, total: number) => void
  ): Promise<string> {
    const results: string[] = [];

    for (let i = 0; i < chunkPaths.length; i++) {
      const audioBase64 = await this.readFileAsBase64(chunkPaths[i]);
      const text = await this.client.transcribeAudio(audioBase64);
      results.push(text);

      if (onProgress) {
        onProgress(i + 1, chunkPaths.length);
      }
    }

    return results.join("\n\n");
  }

  private async readFileAsBase64(filePath: string): Promise<string> {
    const bytes = await readBinaryFile(filePath);
    return btoa(String.fromCharCode(...new Uint8Array(bytes)));
  }
}
```

- [ ] **Step 4: Run tests to verify they pass**

Note: Tests may need a mock for `@tauri-apps/plugin-fs`. Add to `tests/setup.ts`:

```typescript
import "@testing-library/jest-dom/vitest";

vi.mock("@tauri-apps/plugin-fs", () => ({
  readBinaryFile: vi.fn().mockResolvedValue(new Uint8Array([1, 2, 3])),
}));
```

```bash
npx vitest run tests/services/transcription.test.ts
```

Expected: All 3 tests PASS.

- [ ] **Step 5: Commit**

```bash
git add src/services/transcription.ts tests/services/transcription.test.ts tests/setup.ts
git commit -m "feat: add transcription service with chunk processing"
```

---

## Task 7: Note Generation Service (Claude)

**Files:**
- Create: `src/services/noteGenerator.ts`
- Create: `tests/services/noteGenerator.test.ts`

- [ ] **Step 1: Write failing tests**

Create `tests/services/noteGenerator.test.ts`:

```typescript
import { describe, it, expect, vi, beforeEach } from "vitest";
import { NoteGeneratorService } from "../src/services/noteGenerator";
import { MLPlatformClient } from "../src/services/api";
import type { MeetingNote } from "../src/types";

vi.mock("../src/services/api");

describe("NoteGeneratorService", () => {
  let service: NoteGeneratorService;
  let mockClient: MLPlatformClient;

  const sampleNote: MeetingNote = {
    meeting_title: "Sprint Planning",
    date: "2026-04-10",
    duration: "30 dk",
    participants: ["Ali", "Ayşe"],
    summary: "Sprint hedefleri belirlendi.",
    topics: [
      {
        title: "API Tasarımı",
        timestamp: "02:30",
        discussion: "REST vs GraphQL tartışıldı.",
        decisions: ["GraphQL kullanılacak"],
        action_items: [
          { task: "Schema hazırla", assignee: "Ali", deadline: "15 Nisan" },
        ],
      },
    ],
    key_decisions: ["GraphQL kullanılacak"],
    open_questions: ["Auth stratejisi ne olacak?"],
    next_steps: ["Ali schema hazırlayacak"],
  };

  beforeEach(() => {
    vi.clearAllMocks();
    mockClient = new MLPlatformClient("http://test", "key");
    service = new NoteGeneratorService(mockClient);
  });

  it("sends transcript to Claude and returns structured note", async () => {
    vi.mocked(mockClient.chatCompletion).mockResolvedValueOnce(
      JSON.stringify(sampleNote)
    );

    const result = await service.generateNotes("Transcript text here...");

    expect(vi.mocked(mockClient.chatCompletion)).toHaveBeenCalledWith(
      "anthropic/claude-sonnet-4-6",
      expect.arrayContaining([
        expect.objectContaining({ role: "system" }),
        expect.objectContaining({
          role: "user",
          content: expect.stringContaining("Transcript text here..."),
        }),
      ])
    );
    expect(result.meeting_title).toBe("Sprint Planning");
    expect(result.topics).toHaveLength(1);
  });

  it("handles JSON wrapped in markdown code blocks", async () => {
    vi.mocked(mockClient.chatCompletion).mockResolvedValueOnce(
      "```json\n" + JSON.stringify(sampleNote) + "\n```"
    );

    const result = await service.generateNotes("Transcript...");
    expect(result.meeting_title).toBe("Sprint Planning");
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

```bash
npx vitest run tests/services/noteGenerator.test.ts
```

Expected: FAIL — module not found.

- [ ] **Step 3: Implement note generator service**

Create `src/services/noteGenerator.ts`:

```typescript
import { MLPlatformClient, type ChatMessage } from "./api";
import type { MeetingNote } from "../types";

const SYSTEM_PROMPT = `Sen bir toplantı notu asistanısın. Sana verilen toplantı transkriptini analiz edip yapılandırılmış notlar üreteceksin.

Çıktını SADECE aşağıdaki JSON formatında ver, başka hiçbir metin ekleme:

{
  "meeting_title": "Toplantı başlığı",
  "date": "YYYY-MM-DD",
  "duration": "süre",
  "participants": ["Konuşmacı isimleri"],
  "summary": "2-3 cümlelik toplantı özeti",
  "topics": [
    {
      "title": "Konu başlığı",
      "timestamp": "dakika:saniye formatında yaklaşık zaman",
      "discussion": "Konu hakkında tartışılan noktaların özeti",
      "decisions": ["Alınan kararlar"],
      "action_items": [
        { "task": "Yapılacak iş", "assignee": "Sorumlu kişi", "deadline": "Teslim tarihi" }
      ]
    }
  ],
  "key_decisions": ["Toplantı genelindeki önemli kararlar"],
  "open_questions": ["Cevaplanmamış veya ertelenen sorular"],
  "next_steps": ["Sonraki adımlar ve sorumluluklar"]
}

Kurallar:
- Türkçe yaz
- Konuşmacıları ayırt etmeye çalış
- Karar ve aksiyon maddelerini net ve kısa yaz
- Belirsiz bilgileri "Belirtilmedi" olarak işaretle
- Toplantı tarihi transkriptten çıkarılamıyorsa bugünün tarihini kullan`;

export class NoteGeneratorService {
  private client: MLPlatformClient;

  constructor(client: MLPlatformClient) {
    this.client = client;
  }

  async generateNotes(transcript: string): Promise<MeetingNote> {
    const messages: ChatMessage[] = [
      { role: "system", content: SYSTEM_PROMPT },
      {
        role: "user",
        content: `Aşağıdaki toplantı transkriptini analiz et ve yapılandırılmış notlar üret:\n\n${transcript}`,
      },
    ];

    const response = await this.client.chatCompletion(
      "anthropic/claude-sonnet-4-6",
      messages
    );

    return this.parseResponse(response);
  }

  private parseResponse(response: string): MeetingNote {
    let jsonStr = response.trim();

    const codeBlockMatch = jsonStr.match(/```(?:json)?\s*\n?([\s\S]*?)\n?```/);
    if (codeBlockMatch) {
      jsonStr = codeBlockMatch[1].trim();
    }

    return JSON.parse(jsonStr) as MeetingNote;
  }
}
```

- [ ] **Step 4: Run tests to verify they pass**

```bash
npx vitest run tests/services/noteGenerator.test.ts
```

Expected: All 2 tests PASS.

- [ ] **Step 5: Commit**

```bash
git add src/services/noteGenerator.ts tests/services/noteGenerator.test.ts
git commit -m "feat: add Claude-based note generation service with Turkish prompt"
```

---

## Task 8: Storage Service

**Files:**
- Create: `src/services/storage.ts`
- Create: `tests/services/storage.test.ts`

- [ ] **Step 1: Write failing tests**

Create `tests/services/storage.test.ts`:

```typescript
import { describe, it, expect } from "vitest";
import { StorageService } from "../src/services/storage";
import type { MeetingNote } from "../src/types";

describe("StorageService", () => {
  const sampleNote: MeetingNote = {
    meeting_title: "Sprint Planning",
    date: "2026-04-10",
    duration: "30 dk",
    participants: ["Ali", "Ayşe"],
    summary: "Sprint hedefleri belirlendi.",
    topics: [
      {
        title: "API Tasarımı",
        timestamp: "02:30",
        discussion: "REST vs GraphQL tartışıldı.",
        decisions: ["GraphQL kullanılacak"],
        action_items: [
          { task: "Schema hazırla", assignee: "Ali", deadline: "15 Nisan" },
        ],
      },
    ],
    key_decisions: ["GraphQL kullanılacak"],
    open_questions: ["Auth stratejisi ne olacak?"],
    next_steps: ["Ali schema hazırlayacak"],
  };

  it("converts MeetingNote to Markdown format", () => {
    const md = StorageService.noteToMarkdown(sampleNote);

    expect(md).toContain("# Sprint Planning");
    expect(md).toContain("Süre: 30 dk");
    expect(md).toContain("Ali, Ayşe");
    expect(md).toContain("Sprint hedefleri belirlendi.");
    expect(md).toContain("### 1. API Tasarımı (02:30)");
    expect(md).toContain("**Karar:** GraphQL kullanılacak");
    expect(md).toContain("**Aksiyon:** Ali — Schema hazırla (15 Nisan)");
    expect(md).toContain("## Kararlar");
    expect(md).toContain("## Açık Sorular");
    expect(md).toContain("## Sonraki Adımlar");
  });

  it("generates correct filename from note", () => {
    const filename = StorageService.generateFilename(sampleNote);
    expect(filename).toBe("2026-04-10_sprint-planning.md");
  });

  it("handles special characters in title for filename", () => {
    const note = { ...sampleNote, meeting_title: "Q2 / Planlama & Review!" };
    const filename = StorageService.generateFilename(note);
    expect(filename).toBe("2026-04-10_q2--planlama--review.md");
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

```bash
npx vitest run tests/services/storage.test.ts
```

Expected: FAIL — module not found.

- [ ] **Step 3: Implement storage service**

Create `src/services/storage.ts`:

```typescript
import type { MeetingNote, SavedNote } from "../types";

export class StorageService {
  static noteToMarkdown(note: MeetingNote): string {
    const lines: string[] = [];

    lines.push(`# ${note.meeting_title}`);
    lines.push(
      `> Süre: ${note.duration} | Katılımcılar: ${note.participants.join(", ")}`
    );
    lines.push("");
    lines.push("## Özet");
    lines.push(note.summary);
    lines.push("");

    if (note.topics.length > 0) {
      lines.push("## Konular");
      lines.push("");
      note.topics.forEach((topic, i) => {
        lines.push(`### ${i + 1}. ${topic.title} (${topic.timestamp})`);
        lines.push(topic.discussion);
        topic.decisions.forEach((d) => {
          lines.push(`- **Karar:** ${d}`);
        });
        topic.action_items.forEach((a) => {
          lines.push(
            `- **Aksiyon:** ${a.assignee} — ${a.task} (${a.deadline})`
          );
        });
        lines.push("");
      });
    }

    if (note.key_decisions.length > 0) {
      lines.push("## Kararlar");
      note.key_decisions.forEach((d) => lines.push(`- ${d}`));
      lines.push("");
    }

    if (note.open_questions.length > 0) {
      lines.push("## Açık Sorular");
      note.open_questions.forEach((q) => lines.push(`- ${q}`));
      lines.push("");
    }

    if (note.next_steps.length > 0) {
      lines.push("## Sonraki Adımlar");
      note.next_steps.forEach((s) => lines.push(`- [ ] ${s}`));
      lines.push("");
    }

    return lines.join("\n");
  }

  static generateFilename(note: MeetingNote): string {
    const slug = note.meeting_title
      .toLowerCase()
      .replace(/[^a-z0-9\sğüşıöçĞÜŞİÖÇ-]/g, "")
      .replace(/\s+/g, "-")
      .replace(/-+/g, "-")
      .replace(/^-|-$/g, "");

    return `${note.date}_${slug}.md`;
  }

  static async saveNote(
    notesDir: string,
    note: MeetingNote
  ): Promise<string> {
    const { mkdir, writeTextFile } = await import("@tauri-apps/plugin-fs");

    await mkdir(notesDir, { recursive: true });
    const filename = StorageService.generateFilename(note);
    const filePath = `${notesDir}/${filename}`;
    const markdown = StorageService.noteToMarkdown(note);

    await writeTextFile(filePath, markdown);
    return filePath;
  }

  static async copyToObsidian(
    filePath: string,
    vaultPath: string
  ): Promise<void> {
    const { copyFile, mkdir } = await import("@tauri-apps/plugin-fs");

    await mkdir(vaultPath, { recursive: true });
    const filename = filePath.split("/").pop()!;
    await copyFile(filePath, `${vaultPath}/${filename}`);
  }

  static async listNotes(notesDir: string): Promise<SavedNote[]> {
    const { readDir } = await import("@tauri-apps/plugin-fs");

    try {
      const entries = await readDir(notesDir);
      return entries
        .filter((e) => e.name?.endsWith(".md"))
        .map((e) => ({
          filename: e.name!,
          title: e.name!.replace(/^\d{4}-\d{2}-\d{2}_/, "").replace(/\.md$/, "").replace(/-/g, " "),
          date: e.name!.substring(0, 10),
          path: `${notesDir}/${e.name}`,
        }))
        .sort((a, b) => b.date.localeCompare(a.date));
    } catch {
      return [];
    }
  }
}
```

- [ ] **Step 4: Run tests to verify they pass**

```bash
npx vitest run tests/services/storage.test.ts
```

Expected: All 3 tests PASS.

- [ ] **Step 5: Commit**

```bash
git add src/services/storage.ts tests/services/storage.test.ts
git commit -m "feat: add storage service with Markdown generation and Obsidian export"
```

---

## Task 9: Recording Screen UI

**Files:**
- Create: `src/components/RecordingScreen.tsx`
- Create: `src/hooks/useRecording.ts`

- [ ] **Step 1: Implement recording hook**

Create `src/hooks/useRecording.ts`:

```typescript
import { useState, useEffect, useCallback, useRef } from "react";
import { invoke } from "@tauri-apps/api/core";
import type { RecordingState } from "../types";

export function useRecording(recordingsDir: string) {
  const [state, setState] = useState<RecordingState>({
    isRecording: false,
    startTime: null,
    elapsedSeconds: 0,
    meetingTitle: "",
  });

  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (state.isRecording && state.startTime) {
      timerRef.current = setInterval(() => {
        setState((prev) => ({
          ...prev,
          elapsedSeconds: Math.floor((Date.now() - prev.startTime!) / 1000),
        }));
      }, 1000);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [state.isRecording, state.startTime]);

  const setMeetingTitle = useCallback((title: string) => {
    setState((prev) => ({ ...prev, meetingTitle: title }));
  }, []);

  const startRecording = useCallback(async () => {
    const meetingName =
      state.meetingTitle ||
      `toplanti-${new Date().toISOString().slice(0, 16).replace(/[T:]/g, "-")}`;

    await invoke("start_recording", {
      recordingsDir,
      meetingName,
    });

    setState((prev) => ({
      ...prev,
      isRecording: true,
      startTime: Date.now(),
      elapsedSeconds: 0,
    }));
  }, [recordingsDir, state.meetingTitle]);

  const stopRecording = useCallback(async (): Promise<string[]> => {
    const chunks = await invoke<string[]>("stop_recording");
    setState((prev) => ({
      ...prev,
      isRecording: false,
    }));
    if (timerRef.current) clearInterval(timerRef.current);
    return chunks;
  }, []);

  const formatTime = (seconds: number): string => {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    return `${h.toString().padStart(2, "0")}:${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  };

  return {
    ...state,
    formattedTime: formatTime(state.elapsedSeconds),
    setMeetingTitle,
    startRecording,
    stopRecording,
  };
}
```

- [ ] **Step 2: Implement RecordingScreen component**

Create `src/components/RecordingScreen.tsx`:

```tsx
import { useRecording } from "../hooks/useRecording";

interface Props {
  recordingsDir: string;
  onRecordingStopped: (chunks: string[], title: string) => void;
}

export function RecordingScreen({ recordingsDir, onRecordingStopped }: Props) {
  const {
    isRecording,
    formattedTime,
    meetingTitle,
    setMeetingTitle,
    startRecording,
    stopRecording,
  } = useRecording(recordingsDir);

  const handleStop = async () => {
    const chunks = await stopRecording();
    onRecordingStopped(chunks, meetingTitle);
  };

  return (
    <div className="screen recording-screen">
      <h1>Zoom Notetaker</h1>

      {!isRecording ? (
        <div className="recording-idle">
          <input
            type="text"
            placeholder="Toplantı adı (opsiyonel)"
            value={meetingTitle}
            onChange={(e) => setMeetingTitle(e.target.value)}
            className="meeting-title-input"
          />
          <button onClick={startRecording} className="btn-record">
            Kaydı Başlat
          </button>
        </div>
      ) : (
        <div className="recording-active">
          <div className="recording-indicator">
            <span className="recording-dot" />
            <span>Kayıt yapılıyor</span>
          </div>
          <div className="timer">{formattedTime}</div>
          <div className="waveform">
            {[...Array(12)].map((_, i) => (
              <div key={i} className="waveform-bar" />
            ))}
          </div>
          <button onClick={handleStop} className="btn-stop">
            Kaydı Bitir
          </button>
        </div>
      )}
    </div>
  );
}
```

- [ ] **Step 3: Commit**

```bash
git add src/components/RecordingScreen.tsx src/hooks/useRecording.ts
git commit -m "feat: add recording screen UI with timer and controls"
```

---

## Task 10: Processing Screen UI

**Files:**
- Create: `src/components/ProcessingScreen.tsx`

- [ ] **Step 1: Implement ProcessingScreen component**

Create `src/components/ProcessingScreen.tsx`:

```tsx
import { useEffect, useState } from "react";
import { MLPlatformClient } from "../services/api";
import { TranscriptionService } from "../services/transcription";
import { NoteGeneratorService } from "../services/noteGenerator";
import { StorageService } from "../services/storage";
import type { ProcessingState, AppConfig } from "../types";

interface Props {
  chunks: string[];
  meetingTitle: string;
  config: AppConfig;
  onComplete: (notePath: string) => void;
  onError: (error: string) => void;
}

export function ProcessingScreen({
  chunks,
  meetingTitle,
  config,
  onComplete,
  onError,
}: Props) {
  const [state, setState] = useState<ProcessingState>({
    currentStep: "transcribing",
    steps: {
      transcribing: "processing",
      generating_notes: "pending",
      saving: "pending",
    },
  });
  const [progress, setProgress] = useState("");

  useEffect(() => {
    processRecording();
  }, []);

  async function processRecording() {
    const client = new MLPlatformClient(config.apiBaseUrl, config.apiKey);

    try {
      setState((s) => ({
        ...s,
        currentStep: "transcribing",
        steps: { ...s.steps, transcribing: "processing" },
      }));
      setProgress(`0/${chunks.length} chunk işleniyor...`);

      const transcriptionService = new TranscriptionService(client);
      const transcript = await transcriptionService.transcribeChunks(
        chunks,
        (done, total) => setProgress(`${done}/${total} chunk işlendi`)
      );

      setState((s) => ({
        ...s,
        currentStep: "generating_notes",
        steps: {
          ...s.steps,
          transcribing: "completed",
          generating_notes: "processing",
        },
      }));
      setProgress("Claude notları oluşturuyor...");

      const noteService = new NoteGeneratorService(client);
      const note = await noteService.generateNotes(transcript);

      if (meetingTitle) {
        note.meeting_title = meetingTitle;
      }

      setState((s) => ({
        ...s,
        currentStep: "saving",
        steps: {
          ...s.steps,
          generating_notes: "completed",
          saving: "processing",
        },
      }));
      setProgress("Not kaydediliyor...");

      const filePath = await StorageService.saveNote(config.notesDir, note);

      if (config.obsidianVaultPath) {
        await StorageService.copyToObsidian(filePath, config.obsidianVaultPath);
      }

      setState((s) => ({
        ...s,
        steps: { ...s.steps, saving: "completed" },
      }));

      onComplete(filePath);
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      setState((s) => ({
        ...s,
        steps: { ...s.steps, [s.currentStep]: "error" },
        errorMessage: errorMsg,
      }));
      onError(errorMsg);
    }
  }

  const stepLabels: Record<string, string> = {
    transcribing: "Transkripsiyon",
    generating_notes: "Not Üretimi",
    saving: "Kayıt",
  };

  const stepIcons: Record<string, string> = {
    pending: "○",
    processing: "◌",
    completed: "●",
    error: "✕",
  };

  return (
    <div className="screen processing-screen">
      <h1>İşleniyor...</h1>

      <div className="steps">
        {(Object.keys(state.steps) as Array<keyof typeof state.steps>).map(
          (step) => (
            <div
              key={step}
              className={`step step-${state.steps[step]}`}
            >
              <span className="step-icon">{stepIcons[state.steps[step]]}</span>
              <span className="step-label">{stepLabels[step]}</span>
            </div>
          )
        )}
      </div>

      <p className="progress-text">{progress}</p>

      {state.errorMessage && (
        <div className="error-message">
          <p>Hata: {state.errorMessage}</p>
        </div>
      )}
    </div>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add src/components/ProcessingScreen.tsx
git commit -m "feat: add processing screen with step-by-step progress"
```

---

## Task 11: Notes List & Detail Screens

**Files:**
- Create: `src/components/NotesListScreen.tsx`
- Create: `src/components/NoteDetailScreen.tsx`

- [ ] **Step 1: Implement NotesListScreen**

Create `src/components/NotesListScreen.tsx`:

```tsx
import { useEffect, useState } from "react";
import { StorageService } from "../services/storage";
import type { SavedNote } from "../types";

interface Props {
  notesDir: string;
  onSelectNote: (note: SavedNote) => void;
}

export function NotesListScreen({ notesDir, onSelectNote }: Props) {
  const [notes, setNotes] = useState<SavedNote[]>([]);
  const [search, setSearch] = useState("");

  useEffect(() => {
    StorageService.listNotes(notesDir).then(setNotes);
  }, [notesDir]);

  const filtered = notes.filter(
    (n) =>
      n.title.toLowerCase().includes(search.toLowerCase()) ||
      n.date.includes(search)
  );

  return (
    <div className="screen notes-list-screen">
      <h1>Toplantı Notları</h1>

      <input
        type="text"
        placeholder="Ara (başlık veya tarih)..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className="search-input"
      />

      {filtered.length === 0 ? (
        <p className="empty-state">Henüz toplantı notu yok.</p>
      ) : (
        <ul className="notes-list">
          {filtered.map((note) => (
            <li key={note.filename} onClick={() => onSelectNote(note)}>
              <span className="note-date">{note.date}</span>
              <span className="note-title">{note.title}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
```

- [ ] **Step 2: Implement NoteDetailScreen**

Create `src/components/NoteDetailScreen.tsx`:

```tsx
import { useEffect, useState } from "react";
import ReactMarkdown from "react-markdown";
import type { SavedNote, AppConfig } from "../types";
import { StorageService } from "../services/storage";

interface Props {
  note: SavedNote;
  config: AppConfig;
  onBack: () => void;
}

export function NoteDetailScreen({ note, config, onBack }: Props) {
  const [content, setContent] = useState("");

  useEffect(() => {
    loadContent();
  }, [note.path]);

  async function loadContent() {
    const { readTextFile } = await import("@tauri-apps/plugin-fs");
    const text = await readTextFile(note.path);
    setContent(text);
  }

  async function handleExportObsidian() {
    if (config.obsidianVaultPath) {
      await StorageService.copyToObsidian(note.path, config.obsidianVaultPath);
      alert("Obsidian vault'a kopyalandı!");
    }
  }

  return (
    <div className="screen note-detail-screen">
      <div className="detail-header">
        <button onClick={onBack} className="btn-back">
          ← Geri
        </button>
        {config.obsidianVaultPath && (
          <button onClick={handleExportObsidian} className="btn-obsidian">
            Obsidian'a Gönder
          </button>
        )}
      </div>

      <div className="markdown-preview">
        <ReactMarkdown>{content}</ReactMarkdown>
      </div>
    </div>
  );
}
```

- [ ] **Step 3: Commit**

```bash
git add src/components/NotesListScreen.tsx src/components/NoteDetailScreen.tsx
git commit -m "feat: add notes list and detail screens with Markdown preview"
```

---

## Task 12: Settings Screen

**Files:**
- Create: `src/components/SettingsScreen.tsx`

- [ ] **Step 1: Implement SettingsScreen**

Create `src/components/SettingsScreen.tsx`:

```tsx
import { useState } from "react";
import type { AppConfig } from "../types";

interface Props {
  config: AppConfig;
  onSave: (config: AppConfig) => void;
}

export function SettingsScreen({ config, onSave }: Props) {
  const [draft, setDraft] = useState<AppConfig>({ ...config });
  const [saved, setSaved] = useState(false);

  const handleSave = () => {
    onSave(draft);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <div className="screen settings-screen">
      <h1>Ayarlar</h1>

      <div className="setting-group">
        <label>API Key</label>
        <input
          type="password"
          value={draft.apiKey}
          onChange={(e) => setDraft({ ...draft, apiKey: e.target.value })}
          placeholder="Bearer token"
        />
      </div>

      <div className="setting-group">
        <label>API Base URL</label>
        <input
          type="text"
          value={draft.apiBaseUrl}
          onChange={(e) => setDraft({ ...draft, apiBaseUrl: e.target.value })}
        />
      </div>

      <div className="setting-group">
        <label>Notlar Dizini</label>
        <input
          type="text"
          value={draft.notesDir}
          onChange={(e) => setDraft({ ...draft, notesDir: e.target.value })}
        />
      </div>

      <div className="setting-group">
        <label>Kayıtlar Dizini</label>
        <input
          type="text"
          value={draft.recordingsDir}
          onChange={(e) =>
            setDraft({ ...draft, recordingsDir: e.target.value })
          }
        />
      </div>

      <div className="setting-group">
        <label>Obsidian Vault Yolu (opsiyonel)</label>
        <input
          type="text"
          value={draft.obsidianVaultPath || ""}
          onChange={(e) =>
            setDraft({
              ...draft,
              obsidianVaultPath: e.target.value || undefined,
            })
          }
          placeholder="/Users/.../ObsidianVault/Meetings"
        />
      </div>

      <button onClick={handleSave} className="btn-save">
        {saved ? "Kaydedildi ✓" : "Kaydet"}
      </button>
    </div>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add src/components/SettingsScreen.tsx
git commit -m "feat: add settings screen for API key and directory config"
```

---

## Task 13: App Integration & Routing

**Files:**
- Modify: `src/App.tsx`
- Modify: `src/App.css`

- [ ] **Step 1: Implement App root with navigation**

Replace `src/App.tsx`:

```tsx
import { useState, useEffect } from "react";
import { RecordingScreen } from "./components/RecordingScreen";
import { ProcessingScreen } from "./components/ProcessingScreen";
import { NotesListScreen } from "./components/NotesListScreen";
import { NoteDetailScreen } from "./components/NoteDetailScreen";
import { SettingsScreen } from "./components/SettingsScreen";
import type { AppConfig, SavedNote } from "./types";
import "./App.css";

type Screen =
  | "recording"
  | "processing"
  | "notes"
  | "note-detail"
  | "settings";

const DEFAULT_CONFIG: AppConfig = {
  apiKey: "",
  apiBaseUrl:
    "https://mlplatform.gcp.trendyol.com/piper/genai/chat/completions",
  notesDir: "",
  recordingsDir: "",
};

function getHomeDir(): string {
  return "/tmp/zoomnotetaker";
}

export default function App() {
  const [screen, setScreen] = useState<Screen>("recording");
  const [config, setConfig] = useState<AppConfig>(DEFAULT_CONFIG);
  const [chunks, setChunks] = useState<string[]>([]);
  const [meetingTitle, setMeetingTitle] = useState("");
  const [selectedNote, setSelectedNote] = useState<SavedNote | null>(null);

  useEffect(() => {
    loadConfig();
  }, []);

  async function loadConfig() {
    try {
      const { readTextFile } = await import("@tauri-apps/plugin-fs");
      const homeDir = getHomeDir();
      const raw = await readTextFile(`${homeDir}/config.json`);
      setConfig(JSON.parse(raw));
    } catch {
      const homeDir = getHomeDir();
      setConfig({
        ...DEFAULT_CONFIG,
        notesDir: `${homeDir}/notes`,
        recordingsDir: `${homeDir}/recordings`,
      });
    }
  }

  async function saveConfig(newConfig: AppConfig) {
    const { writeTextFile, mkdir } = await import("@tauri-apps/plugin-fs");
    const homeDir = getHomeDir();
    await mkdir(homeDir, { recursive: true });
    await writeTextFile(
      `${homeDir}/config.json`,
      JSON.stringify(newConfig, null, 2)
    );
    setConfig(newConfig);
  }

  function handleRecordingStopped(newChunks: string[], title: string) {
    setChunks(newChunks);
    setMeetingTitle(title);
    setScreen("processing");
  }

  function handleProcessingComplete(_notePath: string) {
    setTimeout(() => setScreen("notes"), 1500);
  }

  function handleProcessingError(error: string) {
    console.error("Processing failed:", error);
  }

  return (
    <div className="app">
      <nav className="app-nav">
        <button
          className={screen === "recording" ? "active" : ""}
          onClick={() => setScreen("recording")}
        >
          Kayıt
        </button>
        <button
          className={screen === "notes" ? "active" : ""}
          onClick={() => setScreen("notes")}
        >
          Notlar
        </button>
        <button
          className={screen === "settings" ? "active" : ""}
          onClick={() => setScreen("settings")}
        >
          Ayarlar
        </button>
      </nav>

      <main className="app-content">
        {screen === "recording" && (
          <RecordingScreen
            recordingsDir={config.recordingsDir}
            onRecordingStopped={handleRecordingStopped}
          />
        )}
        {screen === "processing" && (
          <ProcessingScreen
            chunks={chunks}
            meetingTitle={meetingTitle}
            config={config}
            onComplete={handleProcessingComplete}
            onError={handleProcessingError}
          />
        )}
        {screen === "notes" && (
          <NotesListScreen
            notesDir={config.notesDir}
            onSelectNote={(note) => {
              setSelectedNote(note);
              setScreen("note-detail");
            }}
          />
        )}
        {screen === "note-detail" && selectedNote && (
          <NoteDetailScreen
            note={selectedNote}
            config={config}
            onBack={() => setScreen("notes")}
          />
        )}
        {screen === "settings" && (
          <SettingsScreen config={config} onSave={saveConfig} />
        )}
      </main>
    </div>
  );
}
```

- [ ] **Step 2: Add application styles**

Replace `src/App.css`:

```css
:root {
  --bg-primary: #0f0f0f;
  --bg-secondary: #1a1a1a;
  --bg-card: #242424;
  --text-primary: #e8e8e8;
  --text-secondary: #888;
  --accent: #e74c3c;
  --accent-green: #2ecc71;
  --accent-blue: #3498db;
  --border: #333;
  --radius: 8px;
}

* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

body {
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  background: var(--bg-primary);
  color: var(--text-primary);
}

.app {
  display: flex;
  flex-direction: column;
  height: 100vh;
}

.app-nav {
  display: flex;
  gap: 0;
  border-bottom: 1px solid var(--border);
  background: var(--bg-secondary);
}

.app-nav button {
  flex: 1;
  padding: 12px;
  background: transparent;
  color: var(--text-secondary);
  border: none;
  cursor: pointer;
  font-size: 14px;
  transition: all 0.2s;
}

.app-nav button.active {
  color: var(--text-primary);
  border-bottom: 2px solid var(--accent-blue);
}

.app-content {
  flex: 1;
  overflow-y: auto;
}

.screen {
  padding: 32px 24px;
  max-width: 640px;
  margin: 0 auto;
}

.screen h1 {
  font-size: 24px;
  margin-bottom: 24px;
}

/* Recording Screen */
.recording-idle {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 24px;
  margin-top: 48px;
}

.meeting-title-input,
.search-input {
  width: 100%;
  padding: 12px 16px;
  background: var(--bg-card);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  color: var(--text-primary);
  font-size: 16px;
}

.btn-record {
  width: 180px;
  height: 180px;
  border-radius: 50%;
  background: var(--accent);
  color: white;
  border: none;
  font-size: 18px;
  font-weight: 600;
  cursor: pointer;
  transition: transform 0.2s, box-shadow 0.2s;
}

.btn-record:hover {
  transform: scale(1.05);
  box-shadow: 0 0 40px rgba(231, 76, 60, 0.3);
}

.recording-active {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 24px;
  margin-top: 32px;
}

.recording-indicator {
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--accent);
}

.recording-dot {
  width: 12px;
  height: 12px;
  border-radius: 50%;
  background: var(--accent);
  animation: pulse 1.5s infinite;
}

@keyframes pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.3; }
}

.timer {
  font-size: 48px;
  font-weight: 300;
  font-variant-numeric: tabular-nums;
}

.waveform {
  display: flex;
  align-items: center;
  gap: 4px;
  height: 48px;
}

.waveform-bar {
  width: 4px;
  background: var(--accent-blue);
  border-radius: 2px;
  animation: wave 1.2s ease-in-out infinite;
}

.waveform-bar:nth-child(odd) { animation-delay: 0.1s; }
.waveform-bar:nth-child(3n) { animation-delay: 0.3s; }
.waveform-bar:nth-child(4n) { animation-delay: 0.5s; }

@keyframes wave {
  0%, 100% { height: 8px; }
  50% { height: 40px; }
}

.btn-stop {
  padding: 16px 48px;
  background: var(--bg-card);
  border: 2px solid var(--accent);
  color: var(--accent);
  border-radius: var(--radius);
  font-size: 16px;
  cursor: pointer;
}

/* Processing Screen */
.steps {
  display: flex;
  flex-direction: column;
  gap: 16px;
  margin: 32px 0;
}

.step {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 16px;
  background: var(--bg-card);
  border-radius: var(--radius);
  border: 1px solid var(--border);
}

.step-processing { border-color: var(--accent-blue); }
.step-completed { border-color: var(--accent-green); }
.step-error { border-color: var(--accent); }

.step-icon { font-size: 20px; }
.step-processing .step-icon { color: var(--accent-blue); animation: pulse 1s infinite; }
.step-completed .step-icon { color: var(--accent-green); }
.step-error .step-icon { color: var(--accent); }

.progress-text {
  text-align: center;
  color: var(--text-secondary);
  margin-top: 16px;
}

.error-message {
  margin-top: 16px;
  padding: 16px;
  background: rgba(231, 76, 60, 0.1);
  border: 1px solid var(--accent);
  border-radius: var(--radius);
  color: var(--accent);
}

/* Notes List */
.notes-list {
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 16px;
}

.notes-list li {
  display: flex;
  gap: 16px;
  padding: 16px;
  background: var(--bg-card);
  border-radius: var(--radius);
  cursor: pointer;
  border: 1px solid var(--border);
  transition: border-color 0.2s;
}

.notes-list li:hover {
  border-color: var(--accent-blue);
}

.note-date {
  color: var(--text-secondary);
  font-size: 14px;
  white-space: nowrap;
}

.note-title {
  text-transform: capitalize;
}

.empty-state {
  text-align: center;
  color: var(--text-secondary);
  margin-top: 48px;
}

/* Note Detail */
.detail-header {
  display: flex;
  justify-content: space-between;
  margin-bottom: 24px;
}

.btn-back, .btn-obsidian {
  padding: 8px 16px;
  background: var(--bg-card);
  border: 1px solid var(--border);
  color: var(--text-primary);
  border-radius: var(--radius);
  cursor: pointer;
}

.markdown-preview {
  background: var(--bg-card);
  padding: 24px;
  border-radius: var(--radius);
  border: 1px solid var(--border);
  line-height: 1.7;
}

.markdown-preview h1 { font-size: 22px; margin-bottom: 8px; }
.markdown-preview h2 { font-size: 18px; margin: 20px 0 8px; color: var(--accent-blue); }
.markdown-preview h3 { font-size: 16px; margin: 16px 0 8px; }
.markdown-preview blockquote {
  border-left: 3px solid var(--accent-blue);
  padding-left: 12px;
  color: var(--text-secondary);
  margin-bottom: 16px;
}
.markdown-preview ul { padding-left: 20px; }
.markdown-preview li { margin-bottom: 4px; }

/* Settings */
.setting-group {
  margin-bottom: 20px;
}

.setting-group label {
  display: block;
  font-size: 14px;
  color: var(--text-secondary);
  margin-bottom: 6px;
}

.setting-group input {
  width: 100%;
  padding: 10px 14px;
  background: var(--bg-card);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  color: var(--text-primary);
  font-size: 14px;
}

.btn-save {
  padding: 12px 32px;
  background: var(--accent-blue);
  color: white;
  border: none;
  border-radius: var(--radius);
  font-size: 16px;
  cursor: pointer;
  margin-top: 8px;
}
```

- [ ] **Step 3: Verify app compiles and renders**

```bash
npm run tauri dev
```

Expected: App window opens with navigation (Kayıt, Notlar, Ayarlar tabs), Recording screen shows with title input and record button.

- [ ] **Step 4: Commit**

```bash
git add src/App.tsx src/App.css
git commit -m "feat: integrate all screens with navigation and dark theme"
```

---

## Task 14: End-to-End Smoke Test

- [ ] **Step 1: Run all unit tests**

```bash
npx vitest run
```

Expected: All tests pass (api, transcription, noteGenerator, storage).

- [ ] **Step 2: Run Tauri build check**

```bash
cd src-tauri && cargo check
```

Expected: No compilation errors.

- [ ] **Step 3: Manual smoke test**

1. `npm run tauri dev` — App opens
2. Go to Settings → Enter API key and verify directories are set
3. Go to Recording → Click "Kaydı Başlat" → Timer should start
4. Click "Kaydı Bitir" → Should transition to Processing screen
5. Go to Notes → List should be visible (empty initially)

- [ ] **Step 4: Final commit**

```bash
git add -A
git commit -m "chore: complete MVP implementation of Zoom Notetaker"
```
