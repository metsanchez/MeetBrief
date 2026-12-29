# Changelog

All notable changes to MeetBrief are documented in this file.
This project follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and [Semantic Versioning](https://semver.org/).

## [Unreleased]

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

[Unreleased]: https://github.com/metsanchez/MeetBrief/compare/v0.2.2...HEAD
[0.2.2]: https://github.com/metsanchez/MeetBrief/compare/v0.2.1...v0.2.2
[0.2.1]: https://github.com/metsanchez/MeetBrief/compare/v0.2.0...v0.2.1
[0.2.0]: https://github.com/metsanchez/MeetBrief/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/metsanchez/MeetBrief/releases/tag/v0.1.0
