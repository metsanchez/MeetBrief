<div align="center">
  <a href="https://github.com/metsanchez/zoominout">
    <img src="./assets/github-banner.png" alt="MeetBrief — Local-First AI Meeting Recorder & Note Studio" width="100%" />
  </a>

  <br />
  <br />

  <p>
    <strong>An open-source, local-first desktop app that captures dual-channel meeting audio and turns it into structured Markdown notes using cloud or 100% offline AI models.</strong>
  </p>

  <p>
    🌐 <strong>English</strong> · <a href="./README.tr.md">Türkçe</a>
  </p>

  <p>
    <a href="https://github.com/metsanchez/zoominout/actions/workflows/release.yml">
      <img src="https://img.shields.io/github/actions/workflow/status/metsanchez/zoominout/release.yml?style=flat-square&label=Release&logo=githubactions&logoColor=white" alt="Release Workflow" />
    </a>
    <a href="./LICENSE">
      <img src="https://img.shields.io/github/license/metsanchez/zoominout?style=flat-square&color=34D399" alt="MIT License" />
    </a>
    <img src="https://img.shields.io/badge/Tauri-v2-38BDF8?style=flat-square&logo=tauri&logoColor=white" alt="Tauri v2" />
    <img src="https://img.shields.io/badge/Rust-Core-F97316?style=flat-square&logo=rust&logoColor=white" alt="Rust Core" />
    <img src="https://img.shields.io/badge/React%2019-TypeScript-0284C7?style=flat-square&logo=react&logoColor=white" alt="React 19 + TypeScript" />
    <img src="https://img.shields.io/badge/Platform-Windows%20%7C%20macOS%20%7C%20Linux-64748B?style=flat-square" alt="Windows, macOS, Linux" />
  </p>

  <p>
    <a href="#-why-meetbrief"><strong>Why MeetBrief</strong></a> ·
    <a href="#-features"><strong>Features</strong></a> ·
    <a href="#-universal-ai-providers"><strong>AI Providers</strong></a> ·
    <a href="#-meeting-detection"><strong>Meeting Detection</strong></a> ·
    <a href="#%EF%B8%8F-architecture"><strong>Architecture</strong></a> ·
    <a href="#-quick-start"><strong>Quick Start</strong></a> ·
    <a href="#-shortcuts"><strong>Shortcuts</strong></a> ·
    <a href="#-privacy--byok"><strong>Privacy & BYOK</strong></a>
  </p>
</div>

---

## ✨ Why MeetBrief?

Most AI meeting assistants upload your conversations to proprietary clouds, require recurring subscriptions, or bloat memory with heavy Electron runtimes. **MeetBrief** pairs a lightweight **Tauri 2 + Rust** core with a crisp studio UI so your recordings, transcripts, and notes stay fast and under your control.

| | |
| :--- | :--- |
| **⚡ Native Performance** | Rust (`cpal` + Win32) audio/system core with non-blocking `async` Tauri commands ensures the UI stays responsive during recording and meeting scans. |
| **🔒 Local-First & BYOK** | Recordings and Markdown notes stay on your disk (`~/.meetbrief/`). No MeetBrief cloud, no account required, no telemetry. |
| **🧩 Split AI Architecture** | Configure **note generation (Chat)** and **transcription (STT)** completely independently — e.g., `OpenRouter + Groq` or `Ollama + Local Whisper`. |
| **🌐 Universal Compatibility** | 17 cloud & local AI presets, one-click local server auto-discovery, live model fetching, and 16 desktop/browser meeting detectors. |

---

## 🚀 Features

### Capture Studio
- **Dual-channel audio recording:** Capture system loopback + microphone simultaneously, or mic-only mode.
- **Pause / Resume & Live VU Meters:** Monitor real-time microphone and system audio levels during sessions.
- **Live Bookmarks:** Drop timestamped markers (`Highlight`, `Decision`, `Action`, `Question`) mid-meeting (`Ctrl/Cmd+Shift+B`).
- **Audio Import & Drag-and-Drop:** Transcribe existing `wav`, `mp3`, `m4a`, `ogg`, `webm`, `flac`, `aac`, `mp4`, or `opus` files in one click.
- **Crash Recovery:** Automatically detect and recover orphaned audio chunks after an unexpected exit.

### Editorial Notes & AI Assistant
- **Rich Markdown Reader:** GFM tables, callout cards, interactive checkboxes persisted directly to disk, and speaker-attributed (`Self` / `Other`) transcript bubbles.
- **Split-View Workspace:** View your structured meeting note alongside the transcript or the **AI Assistant**.
- **AI Chat & One-Click Reformatting:** Ask questions about any meeting, or reformat into alternate summaries and append them directly to the note.
- **Global Action Items Hub:** Aggregate, filter, search, check off, and copy action items across every meeting note from one view.
- **Custom Templates & Multi-Language:** Custom prompt templates, transcription/output language selection, and custom vocabulary (`customVocabulary`) boosting.
- **Note Pinning & Multi-Format Export:** Obsidian Vault sync, Markdown (`.md`), HTML (`.html`), PDF print, Plain Text (`.txt`), Slack/Teams copy, and SRT subtitles (`.srt`).

### Modern Desktop Experience
- **Studio Dark & Editorial Light themes** with one-click switching and live preview inside Settings.
- **Command Palette (`Ctrl/Cmd+K`)** to search notes, start/stop recordings, import audio, or jump across screens.
- **Floating Mini Recording Pill & System Tray** for pausing or stopping recordings from anywhere.
- **Onboarding Wizard:** Set up cloud or **100% Local & Offline** mode in seconds.

---

## 🤖 Universal AI Providers

MeetBrief ships with **17 built-in provider presets** (11 cloud + 5 local/offline + legacy gateway). Use **Scan Local Servers** and **Fetch Models** directly in **Settings → AI (API)**.

### Cloud Providers

| Provider | Chat (Notes / AI) | Transcription (STT) | Notes |
| :--- | :---: | :---: | :--- |
| **OpenAI** | ✅ | ✅ | Default production preset (`gpt-4o`, `gpt-4o-transcribe`) |
| **Anthropic** | ✅ | — | Messages API (`claude-sonnet-4-20250514`) |
| **Google Gemini** | ✅ | ✅ | OpenAI-compatible endpoint (`gemini-2.0-flash`) |
| **OpenRouter** | ✅ | ✅* | 200+ LLMs via one key (`anthropic/claude-sonnet-4`, etc.) |
| **Groq** | ✅ | ✅ | Ultra-fast `whisper-large-v3-turbo` + Llama 3.3 |
| **DeepSeek** | ✅ | — | `deepseek-chat` |
| **Mistral AI** | ✅ | — | `mistral-large-latest` |
| **Together AI** | ✅ | ✅ | Open LLMs + `openai/whisper-large-v3` |
| **xAI (Grok)** | ✅ | — | `grok-2-latest` |
| **Azure OpenAI** | ✅ | ✅ | Custom deployment URL + `api-version` |
| **Custom (OpenAI-compatible)** | ✅ | ✅ | Any `/v1` gateway or enterprise proxy |

<sub>* Audio transcription availability on OpenRouter varies by model; pairing OpenRouter with a dedicated STT provider (Groq, OpenAI, or Local Whisper) via Split Provider settings is recommended.</sub>

### Local / Offline Providers (No API Key Required)

| Server | Default Endpoint | Chat | Transcription (STT) |
| :--- | :--- | :---: | :---: |
| **Ollama** | `http://localhost:11434/v1` | ✅ | — |
| **LM Studio** | `http://localhost:1234/v1` | ✅ | — |
| **llama.cpp Server** | `http://localhost:9931/v1` | ✅ | — |
| **Jan Local AI** | `http://localhost:1337/v1` | ✅ | — |
| **Local Whisper / Speaches** | `http://localhost:8000/v1` | — | ✅ |

> **Recommended Split Setups:**
> - **Speed + Quality:** `OpenRouter` (Claude/GPT/Gemini) for notes + `Groq` (`whisper-large-v3-turbo`) for transcription
> - **100% Offline & Private:** `Ollama` (`llama3.1`) for notes + `Local Whisper` (`faster-whisper-server` / `Speaches`) for transcription
> - **Enterprise:** `Anthropic` for notes + `OpenAI` or `Azure OpenAI` for transcription

---

## 🎯 Meeting Detection

MeetBrief automatically detects **16 meeting platforms** and nudges you to start capturing (notifications can be toggled in Settings):

- **Desktop (7):** Zoom · Microsoft Teams · Discord · Slack · Webex · Skype · Loom
- **Browser (9):** Google Meet · Zoom Web · Teams Web · Jitsi Meet · Whereby · Webex Web · Amazon Chime · BigBlueButton · Gather

**Native Architecture:** On Windows, detection uses direct Win32 `ToolHelp` + `EnumWindows` + `GetWindowTextW` inside `spawn_blocking` (zero subprocess spawns, zero UI-thread stalls). On macOS it uses `ps` + `osascript`, and on Linux `ps` + `wmctrl`.

---

## 🏗️ Architecture

```mermaid
flowchart LR
    A["Audio Capture (Rust / cpal)"] --> B["WAV Chunks (~/.meetbrief/recordings)"]
    B --> C["Split STT Client (OpenAI / Groq / Local Whisper)"]
    C --> D["Split Chat Client (17 Cloud & Local LLMs)"]
    D --> E["Local Markdown Archive (~/.meetbrief/notes)"]
    E --> F["GFM Reader & AI Chat"]
    E --> G["Global Action Items Hub"]
    E --> H["Obsidian Vault / Export"]
```

---

## 📦 Quick Start

```bash
git clone https://github.com/metsanchez/zoominout.git
cd zoominout
npm install
```

Run in development mode:

```bash
npm run tauri dev
```

Build production bundle (unsigned v0.1 beta):

```bash
npm run tauri build
```

> Outputs are placed under `src-tauri/target/release/bundle/`. The v0.1 beta is unsigned, so Windows SmartScreen / macOS Gatekeeper prompts are expected.

<details>
<summary><strong>OS prerequisites & manual configuration</strong></summary>

| Platform | Prerequisites |
| :--- | :--- |
| **Windows 10/11** | [Node.js 20+](https://nodejs.org/), [Rust](https://rustup.rs/), MSVC Build Tools (or MinGW-w64 GNU), WebView2 |
| **macOS 12+** | Node.js 20+, Rust, Xcode Command Line Tools |
| **Linux** | Node.js 20+, Rust, WebKitGTK 4.1 (`libwebkit2gtk-4.1-dev`) |

Details: [Tauri v2 Prerequisites](https://v2.tauri.app/start/prerequisites/).

For manual setup, copy [`config.example.json`](./config.example.json) to `~/.meetbrief/config.json` (Windows: `%USERPROFILE%\.meetbrief\config.json`), or use the in-app **Onboarding Wizard**. Legacy `~/.zoomnotetaker` configs are migrated automatically.

</details>

### Tests

```bash
# Frontend unit & component tests (145 tests)
npx vitest run

# Rust core unit tests (12 tests)
cargo test --manifest-path src-tauri/Cargo.toml --lib
```

---

## ⌨️ Shortcuts

| Shortcut | Scope | Action |
| :--- | :--- | :--- |
| `Ctrl/Cmd + Shift + R` | Global | Start / stop recording |
| `Ctrl/Cmd + Shift + P` | Global | Pause / resume recording |
| `Ctrl/Cmd + Shift + M` | Global | Mute / unmute microphone |
| `Ctrl/Cmd + Shift + B` | Global | Add live bookmark (`Highlight`) |
| `Ctrl/Cmd + K` | In-app | Open Command Palette |
| `Ctrl/Cmd + S` | Settings / Note editor | Save changes |

---

## 🔒 Privacy & BYOK

- API keys and endpoints live solely in your local `~/.meetbrief/config.json`.
- Audio chunks and Markdown notes remain on your device; no data is ever sent to a MeetBrief backend.
- Transcription and summarization requests go strictly to the provider you select (or your `localhost` model server).
- Never commit real API keys (protected by `.gitignore`).

---

## 🤝 Contributing, Security & License

- **Contributing:** [`CONTRIBUTING.md`](./CONTRIBUTING.md)
- **Security Policy:** [`SECURITY.md`](./SECURITY.md)
- **Code of Conduct:** [`CODE_OF_CONDUCT.md`](./CODE_OF_CONDUCT.md)
- **Changelog:** [`CHANGELOG.md`](./CHANGELOG.md)
- **License:** [MIT](./LICENSE) © Metehan Yanık

<br />

<div align="center">
  <img src="./public/meetbrief-icon.png" alt="MeetBrief Logo" width="48" height="48" />
  <br />
  <sub>Built with Tauri 2 · Rust · React 19 · TypeScript.</sub>
</div>
