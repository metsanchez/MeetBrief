# MeetBrief — Install & First-Run Guide

🌐 **English** · [Türkçe](./install-first-run.tr.md)

This checklist covers unsigned GitHub Release installers for Windows, macOS (Apple Silicon & Intel), and Linux. This source tree is **v0.4.0**. The newest published release at the time of writing is **v0.2.2**, which already ships Apple Silicon, Intel, Windows, and Linux installers.

## 1. Download

1. Open the latest `v*` tag on [GitHub Releases](https://github.com/metsanchez/MeetBrief/releases).
2. Download the installer for your platform:
   - **Windows (x64):** `.exe` (NSIS) or `.msi`
   - **macOS (Apple Silicon):** `aarch64.dmg`
   - **macOS (Intel):** `x64.dmg`
   - **Linux (x64):** `.AppImage`, `.deb`, or `.rpm`

## 2. First-Launch Security Prompt (Unsigned Beta)

Published beta installers and local v0.4.0 builds are unsigned, so your operating system may ask for confirmation on first launch:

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

1. Launch **MeetBrief** and pick your preferred interface language (**EN / TR**) in the sidebar footer or **Settings -> Appearance & Shortcuts**.
2. Choose your recording mode and default meeting template on the Capture screen or under **Settings -> Language & Templates**:
   - **Windows:** Native system-audio loopback (WASAPI) + microphone dual-channel capture works out of the box.
   - **macOS / Linux:** Microphone capture works out of the box; to include system audio, route it through a virtual loopback device (**BlackHole** on macOS, **PipeWire / PulseAudio monitor** on Linux).
3. Configure a cloud or local AI provider via the **Setup Wizard** or **Settings -> AI & Providers (API)**, click **Test connection**, and save.
4. **Recording consent:** Inform meeting participants before starting a recording in compliance with KVKK, GDPR, and local consent laws.

## 4. AI Providers & Local Discovery

Under **Settings -> AI & Providers (API)**:

| Step | What to do |
| :--- | :--- |
| Cloud provider (BYOK) | Pick from **21 built-in providers** including OpenAI, Anthropic, Google Gemini, OpenRouter, Groq, DeepSeek, Mistral (with Voxtral STT), ElevenLabs (Scribe), Deepgram (Nova-3), AssemblyAI (Universal), Fireworks AI (Whisper + LLM), Together, xAI, Azure OpenAI, or Custom. Then fetch models and choose any model available on your account. |
| 1-Click Local Whisper | Use the **One-Click Local Whisper Setup** card inside Settings to scan your CPU, RAM, GPU/VRAM, disk, and Python, get a recommended offline Whisper model (`tiny` through `large-v3`), and install, download, launch, and auto-save it with zero terminal commands. |
| Local / offline servers | Click **Scan Local Servers** to auto-discover running Ollama, LM Studio, llama.cpp, Jan, or Local Whisper instances with zero CORS friction. Local providers start with an empty model field; pick any model that is installed on that server. |
| Split Chat & STT | Optionally pair separate providers for note generation and transcription (for example Ollama + Local Whisper, or OpenRouter + Groq). |
| Live model picker | Click **Fetch Models** to populate the live model dropdown from the selected provider. The list is whatever that provider currently offers, not a fixed set of names. |
| Verify | Run **Test connection**, then click **Save**. |

## 5. Obsidian Integration (Optional)

1. Ensure Obsidian is installed with an existing vault directory.
2. In **Settings -> Storage & Obsidian**, select your vault folder.
3. Leave it blank if you do not use Obsidian — notes are always saved as plain Markdown under `~/.meetbrief/notes/`.

## 6. Quick Verification Checklist

- [ ] Downloaded and installed the Windows, macOS (Apple Silicon / Intel), or Linux package
- [ ] Passed the unsigned SmartScreen / Gatekeeper (`xattr -cr`) first-launch check
- [ ] Connected a cloud or local provider and verified **Test connection**
- [ ] Ran a short test recording and confirmed the Markdown note saved and temporary WAV chunks were deleted (`0 B` left)

## 7. Triggering a Release (Maintainers)

```bash
git tag v0.4.0
git push origin v0.4.0
```

Or run **Actions -> release -> Run workflow** (`workflow_dispatch`). Matrix targets: `windows-latest`, `macos-latest` (sequential `aarch64-apple-darwin` and `x86_64-apple-darwin`), and `ubuntu-22.04`.
