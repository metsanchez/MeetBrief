# MeetBrief — Install & First-Run Guide

🌐 **English** · [Türkçe](./install-first-run.tr.md)

This checklist covers **v0.2.1** unsigned GitHub Release installers for Windows, macOS (Apple Silicon & Intel), and Linux.

## 1. Download

1. Open **v0.2.1** (or the latest `v*` tag) on [GitHub Releases](https://github.com/metsanchez/MeetBrief/releases).
2. Download the installer for your platform:
   - **Windows (x64):** `.exe` (NSIS) or `.msi`
   - **macOS (Apple Silicon):** `aarch64.dmg`
   - **macOS (Intel):** `x64.dmg`
   - **Linux (x64):** `.AppImage`, `.deb`, or `.rpm`

## 2. First-Launch Security Prompt (Unsigned Beta)

v0.2.1 beta installers are unsigned, so your operating system may ask for confirmation on first launch:

### Windows (SmartScreen)

- If SmartScreen displays "Windows protected your PC", click **More info** -> **Run anyway**.
- After installation, launch **MeetBrief** from the Start menu.

### macOS (Gatekeeper — Apple Silicon & Intel)

- Gatekeeper may report that the developer cannot be verified or that the app cannot be opened.
- Drag **MeetBrief.app** into `/Applications`, then clear the quarantine attribute in Terminal:
  ```bash
  xattr -cr /Applications/MeetBrief.app
  ```
- Alternatively, open **System Settings -> Privacy & Security -> Open Anyway**.

### Linux

- For `.AppImage`, mark it executable (`chmod +x MeetBrief_*.AppImage`) and run it.
- For Debian/Ubuntu (`.deb`), install with `sudo apt install ./MeetBrief_*.deb`.
- For Fedora/RHEL (`.rpm`), install with `sudo dnf install ./MeetBrief_*.rpm`.

## 3. First Run & Audio Capture

1. Launch **MeetBrief** and pick your preferred interface language (**EN / TR**) in the sidebar footer or **Settings -> Appearance**.
2. Choose your recording mode and default meeting template:
   - **Windows:** Native system-audio loopback (WASAPI) + microphone dual-channel capture works out of the box.
   - **macOS / Linux:** Microphone capture works out of the box; to include system audio, route it through a virtual loopback device (**BlackHole** on macOS, **PipeWire / PulseAudio monitor** on Linux).
3. Configure a cloud or local AI provider via the **Setup Wizard** or **Settings -> AI (API)**, click **Test Connection**, and save.
4. **Recording consent:** Inform meeting participants before starting a recording in compliance with KVKK, GDPR, and local consent laws.

## 4. AI Providers & Local Discovery

Under **Settings -> AI (API)**:

| Step | What to do |
| :--- | :--- |
| Cloud provider (BYOK) | Pick OpenAI (`gpt-6.2-sol` / `gpt-4o-transcribe`), Anthropic (`claude-sonnet-5-6`), Google Gemini (`gemini-3.8-flash`), OpenRouter (`anthropic/claude-sonnet-5-6`), Groq (`openai/gpt-oss-120b`, `whisper-large-v3-turbo`), DeepSeek (`deepseek-flash`), Mistral (`mistral-large-latest`), Together, xAI (`grok-4.7`), Azure OpenAI, or Custom |
| Local / offline servers | Click **Scan Local Servers** to auto-discover running Ollama (`qwen3.5:9b`), LM Studio, llama.cpp, Jan, or Local Whisper (`large-v3-turbo`) instances with zero CORS friction |
| Split Chat & STT | Optionally pair separate models for note generation and transcription (e.g., `Ollama + Local Whisper` or `OpenRouter + Groq`) |
| Live model picker | Click **Fetch Models** to populate the live model dropdown directly from every selected provider so defaults never trap you on deprecated models |
| Verify | Run **Test Connection**, then click **Save** |

## 5. Obsidian Integration (Optional)

1. Ensure Obsidian is installed with an existing vault directory.
2. In **Settings -> Storage & Obsidian**, select your vault folder.
3. Leave it blank if you do not use Obsidian — notes are always saved as plain Markdown under `~/.meetbrief/notes/`.

## 6. Quick Verification Checklist

- [ ] Downloaded and installed the Windows, macOS (Apple Silicon / Intel), or Linux package
- [ ] Passed the unsigned SmartScreen / Gatekeeper (`xattr -cr`) first-launch check
- [ ] Connected a cloud or local provider and verified **Test Connection**
- [ ] Ran a short test recording and confirmed the Markdown note saved and temporary WAV chunks were deleted (`0 B` left)

## 7. Triggering a Release (Maintainers)

```bash
git tag v0.2.1
git push origin v0.2.1
```

Or run **Actions -> release -> Run workflow** (`workflow_dispatch`). Matrix targets: `windows-latest`, `macos-14` (`aarch64-apple-darwin`), `macos-15` (`x86_64-apple-darwin`), and `ubuntu-22.04`.
