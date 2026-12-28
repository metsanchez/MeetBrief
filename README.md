<div align="center">
  <a href="https://github.com/metsanchez/meetbrief">
    <img src="./assets/github-banner.png" alt="MeetBrief — Local-First AI Meeting Recorder & Note Studio" width="100%" />
  </a>

  <br />
  <br />

  <p>
    <strong>Open-source desktop app that records dual-channel meeting audio, generates structured Markdown notes, and automatically removes temporary audio files from your device once processing finishes.</strong>
  </p>

  <p>
    🌐 <strong>English</strong> · <a href="./README.tr.md">Türkçe</a>
  </p>

  <p>
    <a href="https://github.com/metsanchez/meetbrief/actions/workflows/release.yml">
      <img src="https://img.shields.io/github/actions/workflow/status/metsanchez/meetbrief/release.yml?style=flat-square&label=Release&logo=githubactions&logoColor=white" alt="Release Workflow" />
    </a>
    <a href="./LICENSE">
      <img src="https://img.shields.io/github/license/metsanchez/meetbrief?style=flat-square&color=34D399" alt="MIT License" />
    </a>
    <img src="https://img.shields.io/badge/Tauri-v2-38BDF8?style=flat-square&logo=tauri&logoColor=white" alt="Tauri v2" />
    <img src="https://img.shields.io/badge/Rust-Core-F97316?style=flat-square&logo=rust&logoColor=white" alt="Rust Core" />
    <img src="https://img.shields.io/badge/React%2019-TypeScript-0284C7?style=flat-square&logo=react&logoColor=white" alt="React 19 + TypeScript" />
    <img src="https://img.shields.io/badge/Platform-Windows%20%7C%20macOS%20%7C%20Linux-64748B?style=flat-square" alt="Windows, macOS, Linux" />
  </p>

  <p>
    <a href="https://metsanchez.github.io/meetbrief/"><strong>Website</strong></a> ·
    <a href="#privacy-and-security"><strong>Privacy & Security</strong></a> ·
    <a href="#features"><strong>Features</strong></a> ·
    <a href="#installation"><strong>Installation</strong></a> ·
    <a href="#ai-providers"><strong>AI Providers</strong></a> ·
    <a href="#meeting-detection"><strong>Meeting Detection</strong></a> ·
    <a href="#architecture"><strong>Architecture</strong></a> ·
    <a href="#shortcuts"><strong>Shortcuts</strong></a>
  </p>
</div>

---

## Privacy and Security

MeetBrief is built so you do not have to trust a third-party meeting cloud or keep large recordings sitting on your disk.

- **Temporary audio is automatically deleted:** Audio chunks captured during a meeting are written temporarily under `~/.meetbrief/recordings/` only while the session is being transcribed and summarized. Once the Markdown note is saved (or when you cancel a recording), those chunks and their session folder are removed automatically.
- **Imported files are never touched:** Audio files you drag in or import from outside `~/.meetbrief/recordings/` are kept where they are.
- **No MeetBrief backend or accounts:** There is no cloud storage, login, or telemetry. Notes live as plain Markdown files in `~/.meetbrief/notes/`.
- **Bring Your Own Key (BYOK):** API keys and endpoints stay in your local `~/.meetbrief/config.json`. Requests go only to the provider you pick.
- **100% offline option:** Pair Ollama, LM Studio, llama.cpp, or Jan with Local Whisper (`faster-whisper-server` / Speaches) so audio and text never leave your machine.

---

## Features

### Recording
- **Dual-channel capture:** Record system audio (loopback) and your microphone together, or microphone only.
- **Pause, resume, and live meters:** Track system and mic input levels in real time and mute your mic with a shortcut.
- **Live bookmarks:** Drop timestamped markers (`Highlight`, `Decision`, `Action`, `Question`) during a call (`Ctrl/Cmd+Shift+B`).
- **Audio file import:** Transcribe existing `wav`, `mp3`, `m4a`, `ogg`, `webm`, `flac`, `aac`, `mp4`, or `opus` files via picker or drag-and-drop.
- **Crash recovery:** Detect unfinished recording folders after an unexpected exit and resume or discard them.

### Notes and AI Assistant
- **Markdown reader:** GFM tables, callout blocks, clickable checkboxes written straight back to disk, and speaker-labeled (`Self` / `Other`) transcripts.
- **Split-view workspace:** Read the summary beside the transcript or the AI assistant panel.
- **Chat and reformat:** Ask questions about any meeting or turn the note into alternate summary formats and append them to the file.
- **Global action items:** View, filter, search, check off, and copy open tasks from every meeting note in one place.
- **Custom templates and languages:** Define prompt templates, choose transcription/output languages, and boost domain terms with custom vocabulary.
- **Pinning and export:** Pin key notes, copy to Obsidian Vault, or export as Markdown, HTML, PDF, plain text, Slack/Teams text, or SRT subtitles.

### Desktop Experience
- **Dark and light themes** with live preview in Settings.
- **Command palette (`Ctrl/Cmd+K`)** to search notes, toggle recording, import audio, or switch views.
- **Floating recording pill and system tray** so you can pause, mute, or stop from another screen.
- **Setup wizard:** Configure cloud providers or offline local servers in a few steps.

---

## Installation

```bash
git clone https://github.com/metsanchez/meetbrief.git
cd meetbrief
npm install
```

Run in development mode:

```bash
npm run tauri dev
```

Build the desktop installer (unsigned v0.1 beta):

```bash
npm run tauri build
```

Installers are generated under `src-tauri/target/release/bundle/`. Because v0.1 beta builds are unsigned, Windows SmartScreen and macOS Gatekeeper warnings are expected.

<details>
<summary><strong>OS prerequisites and manual config</strong></summary>

| Platform | Prerequisites |
| :--- | :--- |
| **Windows 10/11** | [Node.js 20+](https://nodejs.org/), [Rust](https://rustup.rs/), MSVC Build Tools (or MinGW-w64 GNU), WebView2 |
| **macOS 12+** | Node.js 20+, Rust, Xcode Command Line Tools |
| **Linux** | Node.js 20+, Rust, WebKitGTK 4.1 (`libwebkit2gtk-4.1-dev`) |

See [Tauri v2 Prerequisites](https://v2.tauri.app/start/prerequisites/) for full instructions.

For manual setup, copy [`config.example.json`](./config.example.json) to `~/.meetbrief/config.json` (Windows: `%USERPROFILE%\.meetbrief\config.json`), or configure everything through the in-app setup wizard.

</details>

### Tests

```bash
# Frontend unit and component tests
npx vitest run

# Rust core tests
cargo test --manifest-path src-tauri/Cargo.toml --lib
```

---

## AI Providers

MeetBrief includes **17 built-in presets** and lets you use **separate providers** for note generation (Chat) and transcription (STT). You can also scan running local servers and fetch available models from **Settings → AI (API)**.

### Cloud Providers

| Provider | Chat | Transcription | Notes |
| :--- | :---: | :---: | :--- |
| **OpenAI** | ✅ | ✅ | Default preset (`gpt-4o`, `gpt-4o-transcribe`) |
| **Anthropic** | ✅ | — | Messages API (`claude-sonnet-4-20250514`) |
| **Google Gemini** | ✅ | ✅ | OpenAI-compatible endpoint (`gemini-2.0-flash`) |
| **OpenRouter** | ✅ | ✅* | Access 200+ LLMs with one key |
| **Groq** | ✅ | ✅ | Fast `whisper-large-v3-turbo` and Llama 3.3 |
| **DeepSeek** | ✅ | — | `deepseek-chat` |
| **Mistral AI** | ✅ | — | `mistral-large-latest` |
| **Together AI** | ✅ | ✅ | Open LLMs and `openai/whisper-large-v3` |
| **xAI (Grok)** | ✅ | — | `grok-2-latest` |
| **Azure OpenAI** | ✅ | ✅ | Custom deployment URL and `api-version` |
| **Custom (OpenAI-compatible)** | ✅ | ✅ | Any `/v1` gateway or internal proxy |

<sub>* Transcription support on OpenRouter depends on the selected model. Pairing OpenRouter with a dedicated STT provider (Groq, OpenAI, or Local Whisper) via Split Provider settings is recommended.</sub>

### Local / Offline Providers (No API Key Needed)

| Server | Default URL | Chat | Transcription |
| :--- | :--- | :---: | :---: |
| **Ollama** | `http://localhost:11434/v1` | ✅ | — |
| **LM Studio** | `http://localhost:1234/v1` | ✅ | — |
| **llama.cpp Server** | `http://localhost:9931/v1` | ✅ | — |
| **Jan Local AI** | `http://localhost:1337/v1` | ✅ | — |
| **Local Whisper / Speaches** | `http://localhost:8000/v1` | — | ✅ |

**Common split setups:**
- **Fast cloud mix:** `OpenRouter` for notes + `Groq` (`whisper-large-v3-turbo`) for transcription
- **Offline:** `Ollama` for notes + `Local Whisper` (`faster-whisper-server` / `Speaches`) for transcription
- **Work / enterprise:** `Anthropic` for notes + `OpenAI` or `Azure OpenAI` for transcription

---

## Meeting Detection

MeetBrief checks for **16 desktop and browser meeting tools** and sends a gentle notification when one opens (can be disabled in Settings):

- **Desktop (7):** Zoom, Microsoft Teams, Discord, Slack, Webex, Skype, Loom
- **Browser (9):** Google Meet, Zoom Web, Teams Web, Jitsi Meet, Whereby, Webex Web, Amazon Chime, BigBlueButton, Gather

On Windows, detection uses native Win32 `ToolHelp` + `EnumWindows` + `GetWindowTextW` inside `spawn_blocking` (no subprocesses, no UI thread stalls). On macOS it uses `ps` + `osascript`, and on Linux `ps` + `wmctrl`.

---

## Architecture

```mermaid
flowchart LR
    A["Audio Capture (Rust / cpal)"] --> B["Temp WAV Chunks (~/.meetbrief/recordings)"]
    B --> C["STT Client (Cloud or Local Whisper)"]
    C --> D["Chat Client (17 Cloud & Local LLMs)"]
    D --> E["Markdown Notes (~/.meetbrief/notes)"]
    E --> F["Auto-Delete Temp Audio"]
    E --> G["Reader & AI Chat"]
    E --> H["Global Tasks Hub"]
    E --> I["Obsidian / Exports"]
```

---

## Shortcuts

| Shortcut | Scope | Action |
| :--- | :--- | :--- |
| `Ctrl/Cmd + Shift + R` | Global | Start / stop recording |
| `Ctrl/Cmd + Shift + P` | Global | Pause / resume recording |
| `Ctrl/Cmd + Shift + M` | Global | Mute / unmute microphone |
| `Ctrl/Cmd + Shift + B` | Global | Add live bookmark (`Highlight`) |
| `Ctrl/Cmd + K` | In-app | Open Command Palette |
| `Ctrl/Cmd + S` | Settings / Note editor | Save changes |

---

## Contributing, Security and License

- **Contributing:** [`CONTRIBUTING.md`](./CONTRIBUTING.md)
- **Security:** [`SECURITY.md`](./SECURITY.md)
- **Code of Conduct:** [`CODE_OF_CONDUCT.md`](./CODE_OF_CONDUCT.md)
- **Changelog:** [`CHANGELOG.md`](./CHANGELOG.md)
- **License:** [MIT](./LICENSE) © Metehan Yanık

<br />

<div align="center">
  <img src="./public/meetbrief-icon.png" alt="MeetBrief Logo" width="48" height="48" />
  <br />
  <sub>Built with Tauri 2 · Rust · React 19 · TypeScript.</sub>
</div>
