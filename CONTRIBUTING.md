# Contributing to MeetBrief

🌐 **English** · [Türkçe](./CONTRIBUTING.tr.md)

Thank you for contributing to MeetBrief. This guide covers local setup, coding conventions, bilingual i18n rules, and the pull request workflow.

## Development Setup

### Prerequisites

- **Node.js 20+**
- **Rust (stable)** and platform C/C++ build tools
- [Tauri v2 Prerequisites](https://v2.tauri.app/start/prerequisites/)
  - **Windows:** Visual Studio Build Tools (C++) or MinGW-w64 GNU toolchain, WebView2
  - **macOS:** Xcode Command Line Tools
  - **Linux:** WebKitGTK 4.1 (`libwebkit2gtk-4.1-dev`), `libasound2-dev`, `libxdo-dev`

### Clone and Install

```bash
git clone https://github.com/metsanchez/MeetBrief.git
cd MeetBrief
npm install
```

Run the desktop app in development mode:

```bash
npm run tauri dev
```

Never commit personal API keys, meeting recordings, or `config.json` files.

### Running Tests

```bash
# TypeScript type-check and production frontend build
npm run build

# Frontend unit, component, and site tests
npx vitest run

# Rust core unit tests
cargo test --manifest-path src-tauri/Cargo.toml --lib
```

## Branches and Pull Requests

1. Branch off `main` with a descriptive prefix (`feat/...`, `fix/...`, `docs/...`).
2. Keep changes focused; split unrelated refactors into separate pull requests.
3. Add or update unit/component tests whenever UI behavior, providers, exports, or Rust commands change.
4. Explain **what** changed and **why** in the PR description.
5. Follow the [Code of Conduct](./CODE_OF_CONDUCT.md).

## Coding and Localization Standards

- **TypeScript / React:** Match existing design tokens in `src/styles/tokens.css` (no hardcoded hex values in module CSS) and keep layouts responsive across narrow and wide windows.
- **Rust:** Keep code clean with `cargo fmt` and `cargo clippy`; run blocking OS/IO calls off the UI thread (`spawn_blocking`).
- **Bilingual EN / TR support:** Keep English and Turkish UI strings, docs, and site copy in sync. Always write natural UTF-8 Turkish without circumflex characters.

## Security

Please report vulnerabilities privately following [SECURITY.md](./SECURITY.md). Do not post exploits or raw credentials in public issues.
