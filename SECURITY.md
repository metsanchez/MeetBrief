# Security Policy

🌐 **English** · [Türkçe](./SECURITY.tr.md)

## Supported Versions

| Version | Support |
| :--- | :--- |
| 0.3.x | Active (public beta) |
| 0.2.x | Previous public beta |
| < 0.2.0 | Not supported |

## Reporting a Vulnerability

Please do **not** open a public GitHub issue for security vulnerabilities.

Preferred channels:

1. Open a **Private vulnerability advisory** in this repository's GitHub Security tab, or
2. Contact the maintainer privately via the repository owner's profile.

When reporting, please include:

- Affected version or commit hash
- Step-by-step reproduction instructions (safe proof of concept)
- Impact assessment (local data exposure, credential leakage, command execution, etc.)

## Application Security Model

MeetBrief is a local-first desktop client with no MeetBrief backend, accounts, or telemetry:

- **Temporary audio is automatically deleted:** Recording chunks are written temporarily under `~/.meetbrief/recordings/` only while processing runs, and are removed automatically as soon as the Markdown note saves (or when recording is cancelled). Externally imported audio files are never deleted.
- **Plain local notes:** Meeting notes and transcripts are saved locally under `~/.meetbrief/notes/`.
- **Bring Your Own Key (BYOK) or 100% offline:** Requests are sent strictly to the cloud provider or local server (`Ollama`, `LM Studio`, `llama.cpp`, `Jan`, `Local Whisper`) that you configure.
- **Loopback-only native HTTP bridge:** Tauri's local AI discovery and HTTP proxy commands restrict requests strictly to `http://` loopback addresses (`localhost`, `127.0.0.1`, `[::1]`).

Never attach API keys, meeting recordings, or personal `config.json` files to pull requests, issues, or logs.
