# Changelog

All notable changes to MeetBrief are documented in this file.
This project follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and [Semantic Versioning](https://semver.org/).

## [Unreleased]

## [0.4.1] — 2027-01-01

### Changed

- **Always-visible separate Transcription (STT) provider setup:** Removed the hidden "Use a separate transcription provider" checkbox in Settings so **ElevenLabs**, **Deepgram**, **AssemblyAI**, **Mistral Voxtral**, **Fireworks AI**, **Groq**, **OpenAI**, **Gemini**, and **Local Whisper** are immediately visible under their own card alongside Notes & AI Chat, with a 1-click **Copy from chat provider** shortcut
- Added automatic config hydration (`ensureSeparateTranscriptionConfig`) so existing users keep working without re-entering credentials
- Added an independent **Transcription (STT) Provider** selector directly in Step 2 of the Onboarding Wizard

### Fixed

- Updated GitHub Pages (`site/app.js`) release asset resolution to pick the newest release containing each platform's installer individually and display that asset's real version tag (instead of silently falling back to an older static link when one OS job is missing)
- Re-triggered cross-platform GitHub Release CI for Apple Silicon (`aarch64.dmg`) after the `v0.4.0` macOS runner queue cancellation

## [0.4.0] — 2026-12-31

### Added

- **4 new dedicated cloud STT & AI presets (`21 built-in presets` total):** **ElevenLabs (Scribe v2/v1)**, **Deepgram (Nova-3)**, **AssemblyAI (Universal)**, and **Fireworks AI (Whisper v3 Turbo + LLM)**, plus **Mistral AI Voxtral STT** support (`capabilities.transcription: true`)
- Native provider adapters for ElevenLabs (`/v1/speech-to-text`, `xi-api-key`, `/v1/user` probe), Deepgram (`/v1/listen`, `Authorization: Token`, raw audio + MIME, `/v1/projects` probe), and AssemblyAI (`/v2/upload` → `/v2/transcript` polling with `AbortSignal`)
- **Hardware-Aware One-Click Local Whisper Setup** in Settings: scans CPU, RAM, and NVIDIA/Apple GPU, recommends the ideal Whisper model for your machine, installs and starts the local server in one click, and wires it into MeetBrief automatically (zero terminal commands)

### Changed

- Updated GitHub Pages site (`site/`), `README.md`, and `README.tr.md` to showcase all **21 built-in presets** and the 1-click Hardware-Aware Local Whisper Installer
- Bumped app version to `0.4.0` across `package.json`, `src-tauri/tauri.conf.json`, and `src-tauri/Cargo.toml`

## [0.3.0] — 2026-12-30

### Added

- Four new built-in analysis templates — `Detailed Notes`, `Key Points`, `Client Call`, and `Tech Review` — bringing the built-in set to **9** (`General`, `Detailed Notes`, `Key Points`, `Standup`, `Planning`, `Retrospective`, `1:1`, `Client Call`, `Tech Review`), alongside user-defined custom templates
- Three new one-click transforms — `Key Takeaways`, `Detailed Breakdown`, and `Client Recap` — bringing the set to **9** (`Slack / Teams`, `Jira / Linear`, `Follow-up Email`, `Executive Brief`, `Key Takeaways`, `Detailed Breakdown`, `Client Recap`, `Translate to EN`, `Translate to TR`). Each transform is written in the format its destination expects and starts with the deliverable itself
- Click-through replica of the desktop app, destination-style transform frames, and direct GitHub Release download links on the GitHub Pages site (`site/`)

### Changed

- Default window size is now `1180×760` (minimum `780×580`, centered), and the desktop layout was reworked to fit smaller windows
- Desktop UI accent moved to the Signal Amber brand palette
- Local provider presets no longer pre-fill a guessed model name; Settings discovers installed models and the user picks from the live list
- README provider tables and `config.example.json` describe live model lists instead of named example models

### Fixed

- Transform output, including `Translate to EN` and `Translate to TR`, no longer opens with a chatty lead-in or closes with a model sign-off; the note Markdown itself is left unchanged. Slack updates use `*bold*` mrkdwn and `☐` / `☑` tasks

## [0.2.2] — 2026-12-29

### Added

- New **Anodized Slate × Signal Amber** brand identity, app icons (`.ico`, `.icns`, PNG, SVG), and bilingual EN/TR GitHub hero banners (`assets/github-banner.png`, `assets/github-banner-tr.png`)
- Embedded desktop app screenshot strips in `README.md` and `README.tr.md`
- Standard GitHub issue templates (`.github/ISSUE_TEMPLATE/bug_report.md`, `feature_request.md`) and pull request template (`.github/PULL_REQUEST_TEMPLATE.md`)

### Fixed

- Consolidated macOS release builds into a single `macos-latest` job running sequential `aarch64-apple-darwin` (Apple Silicon) and `x86_64-apple-darwin` (Intel) `tauri-action` steps, eliminating retired `macos-14` failures and duplicate-runner queue cancellations

### Changed

- Refined product positioning across READMEs, package metadata, and banners to **Split-AI Meeting Notes Studio**

## [0.2.1] — 2026-12-29

### Added

- Full **English & Turkish (EN / TR)** desktop UI localization with live sidebar language switcher and Settings selector
- Upgraded AI note extraction prompts (anti-hallucination grounding, speaker attribution, localized EN/TR Markdown formatting, JSON repair + structured Markdown fallback)
- Enhanced one-click template transforms (**Slack / Teams**, **Jira / Linear**, **Follow-up Email**, **Executive Brief**, **EN / TR Translation**) and hardened **8 export formats** (Markdown, standalone HTML, PDF, plain text, Slack/Teams, Jira/Linear 1-click copy, SRT subtitles, Obsidian Vault auto-detect & sync)
- Native Rust loopback discovery & HTTP proxy (`discover_local_ai_servers`, `local_http_request`) eliminating WebView2 CORS 403 blocks against Ollama (no `OLLAMA_ORIGINS=*` needed on Windows) and local Whisper servers, plus live model fetching from providers and automatic `<think>` tag stripping for reasoning models (DeepSeek / Qwen3.5)
- Bilingual GitHub community docs (`README`, `SECURITY`, `CONTRIBUTING`, `CODE_OF_CONDUCT`, `docs/install-first-run`) in both English and Turkish
- Recording consent reminder (KVKK / GDPR) in the Capture screen and Privacy docs

### Changed

- Hardened `.github/workflows/release.yml` with dedicated Apple Silicon (`macos-14` / `aarch64-apple-darwin`) and Intel (`macos-15` / `x86_64-apple-darwin`) jobs, keyed Rust caches, `CI: true`, and `macOS.minimumSystemVersion: "12.0"`
- Fixed responsive desktop layouts across narrow windows (`480px`–`1280px`), Settings 2-column collapse at `<=980px`, and opaque toast readability
- Removed discontinued Skype detector (now 15 active meeting apps: 6 desktop + 9 browser) and refreshed default model presets (`gpt-6.2-sol`, `claude-sonnet-5-6`, `gemini-3.8-flash`, `openai/gpt-oss-120b`, `deepseek-flash`, `grok-4.7`, `qwen3.5:9b`, `large-v3-turbo`) alongside live auto-fetch from every provider
- Redesigned GitHub Pages site (`site/`) with authentic EN/TR desktop screenshots, interactive one-click transform showcase, competitor comparison table, and WCAG AA contrast compliance

## [0.2.0] — 2026-12-28

### Added

- Automatic temporary audio cleanup after saving Markdown notes, keeping externally imported audio untouched
- 17 cloud and local AI provider presets (OpenAI, Anthropic, Gemini, OpenRouter, Groq, DeepSeek, Mistral, Together, xAI, Azure, Custom, Ollama, LM Studio, llama.cpp, Jan, Local Whisper)
- Independent Split Chat/STT provider and model selection
- Desktop and browser meeting detection (non-blocking Win32 APIs on Windows)
- Live bookmarks, custom meeting templates, Note AI chat, reformatting, and Global Action Items Hub
- Studio Dark & Editorial Light themes, Command Palette (`Ctrl/Cmd+K`), floating recording pill, and setup wizard
- MeetBrief branding, icons, bilingual documentation, and GitHub Pages website

### Changed

- Allowed saving general settings with an empty API key and improved toast feedback
- Moved blocking Windows background commands onto `spawn_blocking` off the UI thread
- Added Windows, macOS, and Linux release targets to GitHub Actions

## [0.1.0] — 2026-04-10

### Added

- Initial local-first desktop meeting notes app (Tauri 2 + React)
- System audio (loopback) and microphone capture
- OpenAI-compatible transcription and structured note generation
- Local Markdown notes and optional Obsidian vault sync
- Global shortcuts and system tray integration

[Unreleased]: https://github.com/metsanchez/MeetBrief/compare/v0.4.0...HEAD
[0.4.0]: https://github.com/metsanchez/MeetBrief/compare/v0.3.0...v0.4.0
[0.3.0]: https://github.com/metsanchez/MeetBrief/compare/v0.2.2...v0.3.0
[0.2.2]: https://github.com/metsanchez/MeetBrief/compare/v0.2.1...v0.2.2
[0.2.1]: https://github.com/metsanchez/MeetBrief/compare/v0.2.0...v0.2.1
[0.2.0]: https://github.com/metsanchez/MeetBrief/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/metsanchez/MeetBrief/releases/tag/v0.1.0
