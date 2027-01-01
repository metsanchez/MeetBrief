<div align="center">
  <a href="https://github.com/metsanchez/MeetBrief">
    <img src="./assets/github-banner.png" alt="MeetBrief — Split-AI Meeting Notes Studio" width="100%" />
  </a>

  <br />
  <br />

  <p>
    <strong>Open-source desktop meeting studio (100% free MIT, no meeting bot, no $10–$18/mo Pro paywall) with native Obsidian Vault auto-detection &amp; 1-click sync, independent Split Chat/STT routing across 21 cloud &amp; local AI providers, hardware-aware 1-click Local Whisper setup, zero-CORS Ollama/Whisper discovery, live model auto-fetch, one-click transforms, 8 exports, and automatic temporary audio deletion (0 B left on disk).</strong>
  </p>

  <p>
    Run 100% offline with Ollama + Local Whisper or Bring Your Own Key (BYOK) — full English &amp; Turkish desktop UI, no MeetBrief account or cloud lock-in.
  </p>

  <p>
    🌐 <strong>English</strong> · <a href="./README.tr.md">Türkçe</a>
  </p>

  <p>
    <a href="https://github.com/metsanchez/MeetBrief/actions/workflows/release.yml">
      <img src="https://img.shields.io/github/actions/workflow/status/metsanchez/MeetBrief/release.yml?style=flat-square&label=Release&logo=githubactions&logoColor=white" alt="Release Workflow" />
    </a>
    <a href="./LICENSE">
      <img src="https://img.shields.io/github/license/metsanchez/MeetBrief?style=flat-square&color=34D399" alt="MIT License" />
    </a>
    <img src="https://img.shields.io/badge/Tauri-v2-38BDF8?style=flat-square&logo=tauri&logoColor=white" alt="Tauri v2" />
    <img src="https://img.shields.io/badge/Rust-Core-F97316?style=flat-square&logo=rust&logoColor=white" alt="Rust Core" />
    <img src="https://img.shields.io/badge/React%2019-TypeScript-0284C7?style=flat-square&logo=react&logoColor=white" alt="React 19 + TypeScript" />
    <img src="https://img.shields.io/badge/Platform-Windows%20%7C%20macOS%20%7C%20Linux-64748B?style=flat-square" alt="Windows, macOS, Linux" />
  </p>

  <p>
    <a href="https://metsanchez.github.io/MeetBrief/"><strong>Website</strong></a> ·
    <a href="#how-meetbrief-compares"><strong>Compare</strong></a> ·
    <a href="#privacy-and-security"><strong>Privacy &amp; Security</strong></a> ·
    <a href="#features"><strong>Features</strong></a> ·
    <a href="#installation"><strong>Installation</strong></a> ·
    <a href="#ai-providers"><strong>AI Providers</strong></a> ·
    <a href="#meeting-detection"><strong>Meeting Detection</strong></a> ·
    <a href="#shortcuts"><strong>Shortcuts</strong></a>
  </p>
</div>

---

## Inside MeetBrief

<table>
  <tr>
    <td align="center" width="33%">
      <img src="./site/screenshots/en/capture.png" alt="MeetBrief Capture Studio" width="100%" /><br />
      <sub><strong>Capture Studio</strong> — Live meters, templates &amp; zero leftover audio</sub>
    </td>
    <td align="center" width="33%">
      <img src="./site/screenshots/en/notes.png" alt="MeetBrief Notes & AI Transforms" width="100%" /><br />
      <sub><strong>Notes &amp; Transforms</strong> — Obsidian Markdown, checkboxes &amp; 8 exports</sub>
    </td>
    <td align="center" width="33%">
      <img src="./site/screenshots/en/settings.png" alt="MeetBrief Split-AI Settings" width="100%" /><br />
      <sub><strong>Split-AI Settings</strong> — Zero-CORS Ollama/Whisper discovery &amp; live models</sub>
    </td>
  </tr>
</table>

---

## Why MeetBrief?

- **Native Obsidian Vault auto-detection & 1-click sync:** Automatically detects your local Obsidian vaults (`obsidian.json` on Windows, macOS, and Linux) and writes clean YAML frontmatter, Obsidian callouts (`> [!abstract]`, `> [!todo]`, `> [!success]`), and clickable `- [ ]` tasks straight to `.md` files — while deleting temporary WAV chunks automatically (`0 B` left on disk).
- **Hardware-aware 1-click Local Whisper setup & zero-CORS discovery:** Pair any speech engine (Local Whisper, ElevenLabs Scribe, Deepgram Nova-3, AssemblyAI Universal, Mistral Voxtral, Fireworks Whisper, Groq, OpenAI, Gemini, Together, Azure) with any LLM across **21 presets**. Settings scans your CPU, RAM, and NVIDIA/Apple GPU, recommends the ideal Whisper model, and installs & starts it locally in one click — zero terminal commands. Works out of the box with local Ollama (no `OLLAMA_ORIGINS=*` hack needed on Windows), LM Studio, llama.cpp, Jan, and Local Whisper. Settings fetches the live model list from the selected provider; local servers work with whatever is installed. Reasoning `<think>` tags are stripped from model output.
- **9 note analysis templates + 9 ready-to-paste transforms + 8 exports:** Choose from **9 built-in analysis profiles** (`General`, `Detailed Notes`, `Key Points`, `Standup`, `Planning`, `Retrospective`, `1:1`, `Client Call`, `Tech Review`) plus your own custom templates. Transform any finished note with **9 one-click transforms** (`Slack / Teams` mrkdwn, `Jira / Linear`, `Follow-up Email`, `Executive Brief`, `Key Takeaways`, `Detailed Breakdown`, `Client Recap`, `Translate to EN`, `Translate to TR`). Each result starts with the deliverable itself. A cleaner strips chatty lead-ins and model sign-offs from every transform, including **Translate to EN** and **Translate to TR**, and leaves the note's Markdown in place. Export in **8 formats**.
- **100% free MIT, full EN / TR desktop UI:** Includes a cross-meeting **Global Action Items Hub**, **9-format Audio File Import**, **Crash Recovery**, and live English/Turkish UI switching — with zero Pro paywall and no meeting bot joining your calls.

---

## How MeetBrief Compares

| Capability | **MeetBrief** | **Granola** | **Meetily** | **Hyprnote / Anarlog** |
| :--- | :---: | :---: | :---: | :---: |
| **License & Pricing** | **100% Free MIT (no Pro paywall)** | Closed-source ($18/mo+) | Open-source + paid Pro | Open-source (AGPL/Pro) |
| **No Meeting Bot** | ✅ Native desktop | ✅ Native desktop | ✅ Native desktop | ✅ Native desktop |
| **Native Obsidian Vault Auto-Detection & 1-Click Sync** | ✅ Auto-detects `obsidian.json` + YAML + callouts | ❌ Closed cloud | ❌ Manual copy only | ⚠️ App-managed notes |
| **Independent Split Chat/STT (21 Presets) + 1-Click Local Whisper** | ✅ Any STT + any LLM + hardware-aware installer | ❌ Managed cloud | ⚠️ Fixed local Whisper + LLM | ⚠️ Limited presets |
| **0 B Temporary Audio Retained** | ✅ Auto-deleted on save | ❌ Cloud processed | ❌ Keeps recordings | ⚠️ Configurable |
| **Global Action Items Hub + 9-Format Import + Crash Recovery** | ✅ All built in | ❌ No import / local hub | ❌ Basic notes list | ⚠️ Partial |
| **9 Ready-to-Paste Transforms & 8 Exports (incl. Jira / Linear & SRT)** | ✅ 9 transforms + 8 exports | ⚠️ Templates only | ❌ Basic export | ⚠️ Limited exports |
| **Full EN / TR Desktop UI** | ✅ Live EN / TR switcher | ❌ English only | ❌ English only | ❌ English only |
| **Platforms** | Windows, macOS (ARM64 + Intel), Linux | macOS, Windows | macOS, Windows | macOS (primary) |

---

## Privacy and Security

MeetBrief is built so you do not have to trust a third-party meeting cloud or keep large recordings sitting on your disk.

- **Temporary audio is automatically deleted:** Audio chunks captured during a meeting are written temporarily under `~/.meetbrief/recordings/` only while the session is being transcribed and summarized. Once the Markdown note is saved (or when you cancel a recording), those chunks and their session folder are removed automatically (`0 B` left on disk).
- **Imported files are never touched:** Audio files you drag in or import from outside `~/.meetbrief/recordings/` are kept where they are.
- **No MeetBrief backend or accounts:** There is no cloud storage, login, or telemetry. Notes live as plain Markdown files in `~/.meetbrief/notes/`.
- **Bring Your Own Key (BYOK):** Use your own cloud API keys directly — requests go only to the provider you choose.
- **100% offline option (1-click setup):** Use the **Hardware-Aware One-Click Local Whisper Installer** in Settings — it scans your CPU, RAM, and NVIDIA/Apple GPU, picks the best Whisper model for your machine, installs and starts it locally with zero terminal commands, and wires it into MeetBrief automatically. Pair with Ollama, LM Studio, llama.cpp, or Jan so audio and text never leave your machine.
- **Recording consent:** Recording laws vary by jurisdiction (including KVKK, GDPR, and two-party/all-party consent rules). Always inform meeting participants and obtain consent before starting a recording.

---

## Features

### Recording
- **Dual-channel capture:** Native system-audio loopback (WASAPI) + microphone capture works out of the box on **Windows** (or microphone-only mode). On **macOS** and **Linux**, MeetBrief records your microphone directly and supports system audio via a virtual loopback device (such as **BlackHole** on macOS or a **PipeWire / PulseAudio monitor** on Linux).
- **Pause, resume, and live meters:** Track system and mic input levels in real time and mute your mic with a shortcut.
- **Live bookmarks:** Drop timestamped markers (`Highlight`, `Decision`, `Action`, `Question`) during a call (`Ctrl/Cmd+Shift+B`).
- **Audio file import:** Transcribe existing `wav`, `mp3`, `m4a`, `ogg`, `webm`, `flac`, `aac`, `mp4`, or `opus` files via picker or drag-and-drop.
- **Crash recovery:** Detect unfinished recording folders after an unexpected exit and resume or discard them.

### Notes, Obsidian Sync, 9 Templates, 9 Transforms & 8 Exports
- **Native Obsidian Vault auto-detection & 1-click sync:** Automatically locates local Obsidian vaults via `obsidian.json` (Windows, macOS, Linux) and syncs notes with clean YAML frontmatter, Obsidian callouts (`> [!abstract]`, `> [!todo]`, `> [!success]`), and clickable `- [ ]` checkboxes.
- **9 built-in meeting analysis templates + custom templates:** Tailor extraction for `General`, `Detailed Notes`, `Key Points`, `Standup`, `Planning`, `Retrospective`, `1:1`, `Client Call`, or `Tech Review`, plus define your own custom prompt templates.
- **Markdown reader:** GFM tables, callout blocks, clickable checkboxes persisted straight to disk, styled code blocks with copy button, and speaker-labeled (`You` / `Other` or `Ben` / `Karşı taraf`) transcripts.
- **Split-view workspace:** Read the summary beside the transcript or the AI assistant panel.
- **9 ready-to-paste transforms & Note AI chat:** Ask follow-up questions about any meeting or transform notes into **Slack / Teams** (`*bold*` mrkdwn and `☐` tasks), **Jira / Linear** (one Markdown card per action item), **Follow-up Email** (plain text with a subject line), **Executive Brief**, **Key Takeaways**, **Detailed Breakdown**, **Client Recap**, **Translate to EN**, or **Translate to TR**. Output starts with the deliverable itself. A cleaner removes chatty lead-ins and model sign-offs from every transform, including **Translate to EN** and **Translate to TR**, without rewriting the note's Markdown, so the result pastes straight into Slack, Jira, or email.
- **Global Action Items Hub:** View, filter, search, check off, and copy open tasks from every meeting note in one place.
- **Custom templates and languages:** Define prompt templates, choose transcription/output languages, and boost domain terms with custom vocabulary.
- **Pinning and 8 export formats:** Pin key notes, sync to an **Obsidian Vault**, or export as **Markdown (`.md`)**, **standalone HTML (`.html`)**, **PDF**, **Plain Text (`.txt`)**, **Slack / Teams text**, **Jira / Linear 1-click copy**, or **SRT subtitles (`.srt`)**.

### Desktop Experience
- **Full EN / TR language switcher:** Switch the entire desktop interface between English and Turkish from the sidebar footer or Settings.
- **Dark and light themes** with live preview in Settings.
- **Command palette (`Ctrl/Cmd+K`)** to search notes, toggle recording, import audio, or switch views.
- **Floating recording pill and system tray** so you can pause, mute, or stop from another screen.
- **Setup wizard:** Configure cloud providers or auto-discovered offline local servers in a few steps.

---

## Installation

This source tree is **v0.4.1**. Download the latest published installers from [GitHub Releases](https://github.com/metsanchez/MeetBrief/releases) — **Apple Silicon (`aarch64.dmg`)**, **Intel (`x64.dmg`)**, **Windows (`.exe` / `.msi`)**, and **Linux (`.AppImage` / `.deb` / `.rpm`)** — or build from source. The newest published release at the time of writing is **v0.2.2**, which already ships all of those installers:

```bash
git clone https://github.com/metsanchez/MeetBrief.git
cd MeetBrief
npm install
```

Run in development mode:

```bash
npm run tauri dev
```

Build the desktop installer (unsigned v0.4.1):

```bash
npm run tauri build
```

Installers are generated under `src-tauri/target/release/bundle/`.

### First-Launch Note (Unsigned Beta)

Because published beta builds and local v0.4.1 builds are unsigned, your OS may show a security prompt on first launch:

- **Windows (SmartScreen):** Click **More info** -> **Run anyway**.
- **macOS (Gatekeeper — Apple Silicon & Intel):** After moving MeetBrief to `/Applications`, clear the quarantine attribute in Terminal:
  ```bash
  xattr -cr /Applications/MeetBrief.app
  ```
  Or go to **System Settings -> Privacy & Security -> Open Anyway**.

See [`docs/install-first-run.md`](./docs/install-first-run.md) for the full checklist.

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

MeetBrief includes **21 built-in presets** and is **model-agnostic**: Settings fetches the live model list from every selected provider, so you pick from whatever is available on your account or machine. Local providers start with an empty model field until that list loads. From **Settings -> AI & Providers (API)** you can also use the **Hardware-Aware One-Click Local Whisper Setup** (scans CPU, RAM, and NVIDIA/Apple GPU, recommends the ideal model, installs & starts it locally with zero terminal commands) and auto-discover running local servers (`Ollama`, `LM Studio`, `llama.cpp`, `Jan`, `Local Whisper`) via native Rust loopback probing (no `OLLAMA_ORIGINS=*` CORS hack required on Windows).

### Cloud Providers

| Provider | Chat | Transcription | Models |
| :--- | :---: | :---: | :--- |
| **OpenAI** | ✅ | ✅ | Any available model (auto-fetched live) |
| **Anthropic** | ✅ | — | Any available Claude model (auto-fetched live) |
| **Google Gemini** | ✅ | ✅ | Any available Gemini model (auto-fetched live) |
| **OpenRouter** | ✅ | ✅* | Any model on your OpenRouter account (auto-fetched live) |
| **Groq** | ✅ | ✅ | Any available chat & Whisper model (auto-fetched live) |
| **DeepSeek** | ✅ | — | Any available model (auto-fetched live, `<think>` stripped) |
| **ElevenLabs** | — | ✅ | Scribe v2/v1 (auto-fetched live) |
| **Deepgram** | — | ✅ | Nova-3 / any available model (auto-fetched live) |
| **AssemblyAI** | — | ✅ | Universal / async polling STT (auto-fetched live) |
| **Fireworks AI** | ✅ | ✅ | Any available LLM & Whisper v3 Turbo model (auto-fetched live) |
| **Mistral AI** | ✅ | ✅ | Any available chat & Voxtral STT model (auto-fetched live) |
| **Together AI** | ✅ | ✅ | Any available chat & Whisper model (auto-fetched live) |
| **xAI (Grok)** | ✅ | — | Any available Grok model (auto-fetched live) |
| **Azure OpenAI** | ✅ | ✅ | Any deployment URL & `api-version` |
| **Custom (OpenAI-compatible)** | ✅ | ✅ | Any `/v1` gateway or internal proxy |

<sub>* Transcription support on OpenRouter depends on the selected model. Pairing OpenRouter with a dedicated STT provider (Groq, OpenAI, or Local Whisper) via Split Provider settings is recommended.</sub>

### Local / Offline Providers (No API Key Needed)

| Server | Default URL | Chat | Transcription | Models |
| :--- | :--- | :---: | :---: | :--- |
| **Ollama** | `http://localhost:11434/v1` | ✅ | — | Any installed model (auto-detected from the live list) |
| **LM Studio** | `http://localhost:1234/v1` | ✅ | — | Any loaded local model (auto-detected) |
| **llama.cpp Server** | `http://localhost:9931/v1` | ✅ | — | Any loaded GGUF model (auto-detected) |
| **Jan Local AI** | `http://localhost:1337/v1` | ✅ | — | Any installed local model (auto-detected) |
| **Local Whisper / Speaches** | `http://localhost:8000/v1` | — | ✅ | Any Whisper model (auto-detected) |

**Common split setups:**
- **100% offline:** `Ollama` (any installed LLM) for notes + `Local Whisper` (any Whisper model) for transcription
- **Fast cloud mix:** `OpenRouter` (any LLM) for notes + `Groq` (Whisper) for transcription
- **Work / enterprise:** `Anthropic` for notes + `OpenAI` or `Azure OpenAI` for transcription

---

## Meeting Detection

MeetBrief checks for **15 desktop and browser meeting tools** and sends a gentle notification when one opens (can be disabled in Settings):

- **Desktop (6):** Zoom, Microsoft Teams, Discord, Slack, Webex, Loom
- **Browser (9):** Google Meet, Zoom Web, Teams Web, Jitsi Meet, Whereby, Webex Web, Amazon Chime, BigBlueButton, Gather

On Windows, detection uses native Win32 `ToolHelp` + `EnumWindows` + `GetWindowTextW` inside `spawn_blocking` (no subprocesses, no UI thread stalls). On macOS it uses `ps` + `osascript`, and on Linux `ps` + `wmctrl`.

---

## Architecture

```mermaid
flowchart LR
    A["Audio Capture (Rust / cpal)"] --> B["Temp WAV Chunks (~/.meetbrief/recordings)"]
    B --> C["STT Client (Cloud or Local Whisper)"]
    C --> D["Chat Client (21 Cloud & Local LLMs)"]
    D --> E["Markdown Notes (~/.meetbrief/notes)"]
    E --> F["Auto-Delete Temp Audio (0 B Left)"]
    E --> G["Reader, Transforms & AI Chat"]
    E --> H["Global Action Items Hub"]
    E --> I["Obsidian Auto-Sync & 8 Exports"]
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
- **Install & First Run:** [`docs/install-first-run.md`](./docs/install-first-run.md)
- **Changelog:** [`CHANGELOG.md`](./CHANGELOG.md)
- **License:** [MIT](./LICENSE) © Metehan Yanık

<br />

<div align="center">
  <img src="./public/meetbrief-icon.png" alt="MeetBrief Logo" width="48" height="48" />
  <br />
  <sub>Built with Tauri 2 · Rust · React 19 · TypeScript.</sub>
</div>
