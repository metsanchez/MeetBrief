(function () {
  "use strict";

  var detectedRepo = "metsanchez/MeetBrief";
  var fallbackRepo = "metsanchez/meetbrief";

  var PROVIDERS = {
    openrouter: { url: "https://openrouter.ai/api/v1", chatModel: "anthropic/claude-sonnet-4-5", sttModel: "", local: false },
    openai: { url: "https://api.openai.com/v1", chatModel: "gpt-4.1", sttModel: "gpt-4o-transcribe", local: false },
    anthropic: { url: "https://api.anthropic.com", chatModel: "claude-sonnet-4-5", sttModel: "", local: false },
    gemini: { url: "https://generativelanguage.googleapis.com/v1beta/openai", chatModel: "gemini-2.5-flash", sttModel: "gemini-2.5-flash", local: false },
    groq: { url: "https://api.groq.com/openai/v1", chatModel: "llama-3.3-70b-versatile", sttModel: "whisper-large-v3-turbo", local: false },
    deepseek: { url: "https://api.deepseek.com/v1", chatModel: "deepseek-chat", sttModel: "", local: false },
    mistral: { url: "https://api.mistral.ai/v1", chatModel: "mistral-large-latest", sttModel: "", local: false },
    together: { url: "https://api.together.xyz/v1", chatModel: "meta-llama/Llama-3.3-70B-Instruct-Turbo", sttModel: "openai/whisper-large-v3", local: false },
    xai: { url: "https://api.x.ai/v1", chatModel: "grok-3", sttModel: "", local: false },
    "azure-openai": { url: "https://<resource>.openai.azure.com/openai/deployments/<name>", chatModel: "gpt-4.1", sttModel: "whisper", local: false },
    ollama: { url: "http://localhost:11434/v1", chatModel: "llama3.1", sttModel: "", local: true },
    "lm-studio": { url: "http://localhost:1234/v1", chatModel: "local-model", sttModel: "", local: true },
    "llama-cpp": { url: "http://localhost:9931/v1", chatModel: "local-model", sttModel: "", local: true },
    jan: { url: "http://localhost:1337/v1", chatModel: "llama3.1", sttModel: "", local: true },
    "local-whisper": { url: "http://localhost:8000/v1", chatModel: "", sttModel: "whisper-1", local: true },
    "custom-openai": { url: "https://your-gateway.example/v1", chatModel: "gpt-4.1", sttModel: "whisper-1", local: false }
  };

  var OPTION_LABELS = {
    en: {
      "chat.ollama": "Ollama (Local)",
      "chat.lm-studio": "LM Studio (Local)",
      "chat.llama-cpp": "llama.cpp Server (Local)",
      "chat.jan": "Jan Local AI (Local)",
      "chat.openrouter": "OpenRouter (200+ LLMs)",
      "chat.openai": "OpenAI (gpt-4.1)",
      "chat.anthropic": "Anthropic (claude-sonnet-4-5)",
      "chat.gemini": "Google Gemini (gemini-2.5-flash)",
      "chat.groq": "Groq (llama-3.3-70b-versatile)",
      "chat.deepseek": "DeepSeek (deepseek-chat)",
      "chat.mistral": "Mistral AI (mistral-large)",
      "chat.together": "Together AI (Llama 3.3)",
      "chat.xai": "xAI (grok-3)",
      "chat.azure-openai": "Azure OpenAI",
      "chat.custom-openai": "Custom (OpenAI-compatible)",
      "stt.local-whisper": "Local Whisper / Speaches (Local)",
      "stt.groq": "Groq (whisper-large-v3-turbo)",
      "stt.openai": "OpenAI (gpt-4o-transcribe)",
      "stt.gemini": "Google Gemini (gemini-2.5-flash)",
      "stt.together": "Together AI (whisper-large-v3)",
      "stt.azure-openai": "Azure OpenAI (whisper)",
      "stt.custom-openai": "Custom STT Endpoint"
    },
    tr: {
      "chat.ollama": "Ollama (Yerel)",
      "chat.lm-studio": "LM Studio (Yerel)",
      "chat.llama-cpp": "llama.cpp Sunucusu (Yerel)",
      "chat.jan": "Jan Local AI (Yerel)",
      "chat.openrouter": "OpenRouter (200+ LLM)",
      "chat.openai": "OpenAI (gpt-4.1)",
      "chat.anthropic": "Anthropic (claude-sonnet-4-5)",
      "chat.gemini": "Google Gemini (gemini-2.5-flash)",
      "chat.groq": "Groq (llama-3.3-70b-versatile)",
      "chat.deepseek": "DeepSeek (deepseek-chat)",
      "chat.mistral": "Mistral AI (mistral-large)",
      "chat.together": "Together AI (Llama 3.3)",
      "chat.xai": "xAI (grok-3)",
      "chat.azure-openai": "Azure OpenAI",
      "chat.custom-openai": "Özel (OpenAI uyumlu)",
      "stt.local-whisper": "Yerel Whisper / Speaches (Yerel)",
      "stt.groq": "Groq (whisper-large-v3-turbo)",
      "stt.openai": "OpenAI (gpt-4o-transcribe)",
      "stt.gemini": "Google Gemini (gemini-2.5-flash)",
      "stt.together": "Together AI (whisper-large-v3)",
      "stt.azure-openai": "Azure OpenAI (whisper)",
      "stt.custom-openai": "Özel STT Adresi"
    }
  };

  var BUILD_SNIPPETS = {
    windows: {
      shell: "powershell",
      prereqKey: "downloads.terminalPrereqWin",
      code:
        "git clone https://github.com/metsanchez/MeetBrief.git\n" +
        "cd MeetBrief\n" +
        "npm install\n" +
        "npm run tauri dev"
    },
    macos: {
      shell: "zsh",
      prereqKey: "downloads.terminalPrereqMac",
      code:
        "git clone https://github.com/metsanchez/MeetBrief.git\n" +
        "cd MeetBrief\n" +
        "npm install\n" +
        "npm run tauri dev"
    },
    linux: {
      shell: "bash",
      prereqKey: "downloads.terminalPrereqLinux",
      code:
        "sudo apt install libwebkit2gtk-4.1-dev libappindicator3-dev librsvg2-dev patchelf libasound2-dev\n" +
        "git clone https://github.com/metsanchez/MeetBrief.git\n" +
        "cd MeetBrief && npm install\n" +
        "npm run tauri dev"
    }
  };

  var REFORMAT_SAMPLES = {
    en: {
      exec: "Summary\nCheckout p95 latency drops from 420 ms to 165 ms with the new composite index, scheduled for Thursday 07:00 maintenance.\n\nNext step\nFix iOS 18 Safari address clipping and sign off staging load tests before Friday freeze.",
      slack: "*Q4 Checkout & Latency Review*\n• Composite index cuts p95 latency from 420 ms to 165 ms in staging\n• Rollout window: Thursday 07:00 maintenance\n• Actions: Fix iOS 18 Safari clipping + sign off staging load test",
      email: "Subject: Q4 Checkout & Latency Review Recap\n\nHi team,\n\nWe approved rolling out the composite checkout index during Thursday's maintenance window (p95 down to 165 ms in staging). Next up: iOS 18 Safari clipping fix and final load-test sign-off before Friday freeze.\n\nBest,"
    },
    tr: {
      exec: "Özet\nYeni bileşik indeksle ödeme p95 gecikmesi 420 ms seviyesinden 165 ms seviyesine düşüyor; geçiş Perşembe 07:00 bakım penceresinde yapılacak.\n\nSonraki adım\niOS 18 Safari taşmasını düzelt ve Cuma dondurması öncesi staging yük testini onayla.",
      slack: "*Q4 Ödeme ve Gecikme İncelemesi*\n• Bileşik indeks staging ortamında p95 gecikmesini 420 ms'den 165 ms'ye indirdi\n• Geçiş zamanı: Perşembe 07:00 bakım penceresi\n• Aksiyonlar: iOS 18 Safari yaması + staging yük testi onayı",
      email: "Konu: Q4 Ödeme ve Gecikme İncelemesi Özeti\n\nMerhaba,\n\nÖdeme sorgu indeksini Perşembe bakım penceresinde canlıya alma kararı aldık (staging p95: 165 ms). Cuma dondurması öncesi iOS 18 Safari düzeltmesi ve yük testi onayı tamamlanacak.\n\nSelamlar,"
    }
  };

  var FS_STATES = {
    en: {
      1: {
        badge: "Step 1: Recording",
        wiped: false,
        summary: "Raw audio chunks are stored temporarily only while the meeting is active.",
        rows: [
          { path: "config.json", state: "local settings", cls: "" },
          { path: "recordings/q4-checkout/sys-000.wav", state: "writing (4.2 MB)", cls: "is-active" },
          { path: "recordings/q4-checkout/mic-000.wav", state: "writing (3.8 MB)", cls: "is-active" },
          { path: "Downloads/interview.mp3", state: "external (safe)", cls: "" }
        ]
      },
      2: {
        badge: "Step 2: Processing",
        wiped: false,
        summary: "Audio stays on localhost (Local Whisper + Ollama) or goes strictly to your configured endpoint. No MeetBrief server exists.",
        rows: [
          { path: "config.json", state: "local settings", cls: "" },
          { path: "recordings/q4-checkout/sys-000.wav", state: "transcribing…", cls: "is-active" },
          { path: "recordings/q4-checkout/mic-000.wav", state: "transcribing…", cls: "is-active" },
          { path: "Downloads/interview.mp3", state: "external (safe)", cls: "" }
        ]
      },
      3: {
        badge: "Step 3: Saved",
        wiped: false,
        summary: "Your structured Markdown note and companion transcript are written to ~/.meetbrief/notes/.",
        rows: [
          { path: "config.json", state: "local settings", cls: "" },
          { path: "notes/2026-12-28_q4-checkout.md", state: "saved (14 KB)", cls: "is-saved" },
          { path: "recordings/q4-checkout/", state: "queued for cleanup", cls: "is-active" },
          { path: "Downloads/interview.mp3", state: "external (safe)", cls: "" }
        ]
      },
      4: {
        badge: "Step 4: Audio wiped",
        wiped: true,
        summary: "Temporary WAV chunks and their session folder are deleted automatically. 0 B of recorded audio remains.",
        rows: [
          { path: "config.json", state: "local settings", cls: "" },
          { path: "notes/2026-12-28_q4-checkout.md", state: "kept (14 KB)", cls: "is-saved" },
          { path: "recordings/q4-checkout/", state: "deleted (0 B left)", cls: "is-deleted" },
          { path: "Downloads/interview.mp3", state: "untouched", cls: "" }
        ]
      }
    },
    tr: {
      1: {
        badge: "Adım 1: Kayıtta",
        wiped: false,
        summary: "Ham ses parçaları yalnızca toplantı sürerken geçici olarak yazılır.",
        rows: [
          { path: "config.json", state: "yerel ayarlar", cls: "" },
          { path: "recordings/q4-checkout/sys-000.wav", state: "yazılıyor (4.2 MB)", cls: "is-active" },
          { path: "recordings/q4-checkout/mic-000.wav", state: "yazılıyor (3.8 MB)", cls: "is-active" },
          { path: "Downloads/interview.mp3", state: "dış dosya (korunur)", cls: "" }
        ]
      },
      2: {
        badge: "Adım 2: İşleniyor",
        wiped: false,
        summary: "Ses localhost'ta (Yerel Whisper + Ollama) kalır ya da yalnızca seçtiğiniz sağlayıcıya gider. MeetBrief sunucusu yoktur.",
        rows: [
          { path: "config.json", state: "yerel ayarlar", cls: "" },
          { path: "recordings/q4-checkout/sys-000.wav", state: "metne çevriliyor…", cls: "is-active" },
          { path: "recordings/q4-checkout/mic-000.wav", state: "metne çevriliyor…", cls: "is-active" },
          { path: "Downloads/interview.mp3", state: "dış dosya (korunur)", cls: "" }
        ]
      },
      3: {
        badge: "Adım 3: Kaydedildi",
        wiped: false,
        summary: "Toplantı notu ve transkript ~/.meetbrief/notes/ klasörüne düz Markdown olarak yazılır.",
        rows: [
          { path: "config.json", state: "yerel ayarlar", cls: "" },
          { path: "notes/2026-12-28_q4-checkout.md", state: "kaydedildi (14 KB)", cls: "is-saved" },
          { path: "recordings/q4-checkout/", state: "silinmeye hazır", cls: "is-active" },
          { path: "Downloads/interview.mp3", state: "dış dosya (korunur)", cls: "" }
        ]
      },
      4: {
        badge: "Adım 4: Ses silindi",
        wiped: true,
        summary: "Geçici WAV parçaları ve oturum klasörü otomatik silinir. Diskte 0 B ham kayıt kalır.",
        rows: [
          { path: "config.json", state: "yerel ayarlar", cls: "" },
          { path: "notes/2026-12-28_q4-checkout.md", state: "saklandı (14 KB)", cls: "is-saved" },
          { path: "recordings/q4-checkout/", state: "silindi (0 B kaldı)", cls: "is-deleted" },
          { path: "Downloads/interview.mp3", state: "dokunulmadı", cls: "" }
        ]
      }
    }
  };

  var I18N = {
    en: {
      pageTitle: "MeetBrief — Local-First Split-AI Meeting Recorder & Markdown Notes",
      metaDescription: "Open-source desktop app built with Tauri 2 and Rust. Pair any local or cloud STT engine with any LLM, write plain Obsidian-ready Markdown notes, and automatically delete temporary audio after saving.",
      "aria.primaryNav": "Primary navigation",
      "aria.mobileNav": "Mobile navigation",
      "aria.openCmd": "Open command palette",
      "aria.closeCmd": "Close command palette",
      "aria.cmdDialog": "Command palette",
      "aria.language": "Language",
      "aria.toggleTheme": "Toggle color theme",
      "aria.toggleMenu": "Toggle navigation menu",
      "aria.specs": "Core specifications",
      "aria.preview": "Interactive workflow preview",
      "aria.appScreens": "App screens",
      "aria.bookmarks": "Live bookmarks",
      "aria.rightPane": "Right panel view",
      "aria.gallery": "Inside the desktop app",
      "aria.presets": "Recommended setups",
      "aria.osTabs": "Operating system",
      "nav.skip": "Skip to content",
      "nav.app": "App",
      "nav.privacy": "Privacy",
      "nav.providers": "Providers",
      "nav.downloads": "Downloads",
      "nav.features": "Features",
      "nav.search": "Commands",
      "hero.title": "Split-AI meeting notes. Zero audio left on disk.",
      "hero.lead": "Pair any local or cloud speech engine with any LLM, discover local Ollama and Whisper servers automatically, write plain Obsidian-ready Markdown, and wipe temporary audio as soon as the note saves. Runs 100% offline or with your own API key.",
      "hero.ctaPrimary": "Download v0.2.0",
      "hero.ctaDemo": "Try workflow preview",
      "hero.ctaDemoStop": "Stop & process preview",
      "hero.specRoutingLabel": "Split routing",
      "hero.specRoutingVal": "17 local & cloud presets",
      "hero.specAudioLabel": "Audio retention",
      "hero.specAudioVal": "0 B after note saves",
      "hero.specCaptureLabel": "System audio",
      "hero.specCaptureVal": "Windows native · macOS/Linux loopback",
      "hero.meta": "Windows, macOS, and Linux. MIT licensed. Built with Tauri 2 and Rust.",
      "preview.chromeLabel": "Workflow preview",
      "preview.tabCapture": "Capture",
      "preview.tabNotes": "Notes",
      "preview.tabSplit": "Split AI",
      "preview.detected": "Google Meet detected in browser",
      "preview.meetingTitle": "Q4 Checkout & Latency Review",
      "preview.captureReady": "Idle · press Start to preview workflow",
      "preview.systemLabel": "System",
      "preview.micLabel": "Mic",
      "preview.bmText": "Ship p95 checkout index during Thursday maintenance",
      "preview.cleanupNotice": "Temporary WAV chunks are deleted once the note saves.",
      "preview.capturedBookmarks": "Captured bookmarks",
      "preview.noteHeading": "Action items",
      "preview.task1": "Roll out p95 checkout query index before Friday freeze",
      "preview.task2": "Fix mobile Safari address autocomplete clipping on iOS 18",
      "preview.task3": "Sign off staging load-test report with payments team",
      "preview.txHeading": "Transcript",
      "preview.aiHeading": "AI Reformat",
      "preview.speakerOther": "Other",
      "preview.speakerSelf": "You",
      "preview.lineOther": "Checkout p95 climbed to 420 ms during peak traffic yesterday.",
      "preview.lineSelf": "The composite index cut it to 165 ms in staging. Ready for Thursday.",
      "preview.rfExec": "Executive",
      "preview.rfSlack": "Slack",
      "preview.rfEmail": "Email",
      "preview.chatRole": "Note generation (Chat)",
      "preview.cloudTag": "Cloud",
      "preview.localTag": "Local",
      "preview.sttRole": "Transcription (STT)",
      "preview.fastTag": "Fast STT",
      "preview.offlineOption": "Default: 100% offline on localhost",
      "preview.tryOffline": "Keep offline",
      "gallery.title": "Inside the desktop app",
      "gallery.lead": "Actual screenshots from the Tauri 2 + Rust desktop build: local meeting detection, plain Markdown notes with callouts and tasks, and automatic localhost Ollama + Whisper discovery.",
      "gallery.tabCapture": "Capture Studio",
      "gallery.tabNotes": "Markdown Notes",
      "gallery.tabSettings": "Local AI Discovery",
      "gallery.altCapture": "MeetBrief desktop Capture Studio showing offline local mode ready, Google Meet detected banner, template selector, and recent notes.",
      "gallery.altNotes": "MeetBrief desktop Note Detail view displaying structured Markdown callouts, task progress bar, pinning, split view, and export actions.",
      "gallery.altSettings": "MeetBrief desktop Settings screen showing automatic local server discovery for Ollama and Local Whisper with running models.",
      "gallery.capCapture": "Capture Studio detects active calls, lets you pick a meeting template, and runs in offline local mode with zero cloud setup.",
      "gallery.capNotes": "Structured Markdown notes render GFM callouts, interactive task checkboxes, split-view transcripts, and 7 export formats.",
      "gallery.capSettings": "One-click local server discovery probes Ollama, LM Studio, llama.cpp, Jan, and Local Whisper directly over localhost.",
      "sim.start": "Start recording",
      "sim.pause": "Pause",
      "sim.resume": "Resume",
      "sim.mute": "Mute mic",
      "sim.unmute": "Unmute mic",
      "sim.stopProcess": "Stop & process",
      "sim.recording": "Recording system + mic",
      "sim.paused": "Paused",
      "sim.processing": "Processing session…",
      "sim.bmPrompt": "Drop bookmark:",
      "sim.bmHighlight": "Highlight",
      "sim.bmDecision": "Decision",
      "sim.bmAction": "Action",
      "sim.bmQuestion": "Question",
      "sim.bmDefaultText": "Captured during preview session",
      "sim.bmAdded": "Bookmark added",
      "sim.startedToast": "Preview recording started. Try Pause, Mute, or drop a bookmark.",
      "sim.pipe1": "Transcribing audio chunks…",
      "sim.pipe2": "Generating structured Markdown note…",
      "sim.pipe3": "Saving ~/.meetbrief/notes/q4-checkout.md…",
      "sim.pipe4": "Temporary WAV chunks wiped: 0 B left on disk",
      "sim.wipedBanner": "Session processed: temporary audio deleted, Markdown saved.",
      "privacy.title": "Temporary audio disappears when processing ends",
      "privacy.lead": "Click each step below to see what lives on your disk during a meeting. Raw audio is treated as scratch data and removed as soon as your Markdown note is written.",
      "privacy.playSteps": "Play steps",
      "privacy.playingSteps": "Playing…",
      "privacy.s1Title": "Capture",
      "privacy.s1Desc": "Audio streams write temporary chunks under ~/.meetbrief/recordings/.",
      "privacy.s2Title": "Transcribe & summarize",
      "privacy.s2Desc": "Chunks stay on localhost with Ollama/Whisper or go strictly to your configured provider.",
      "privacy.s3Title": "Save Markdown",
      "privacy.s3Desc": "Summary, tasks, and transcript save locally in ~/.meetbrief/notes/.",
      "privacy.s4Title": "Wipe audio",
      "privacy.s4Desc": "Recording chunks and session folder are deleted. Imported files stay untouched.",
      "privacy.consentTitle": "Recording consent:",
      "privacy.consentBody": "Always inform participants before recording a meeting to comply with KVKK, GDPR, and local one- or two-party recording consent laws.",
      "providers.title": "Use separate models for notes and transcription",
      "providers.lead": "17 built-in local and cloud presets let you pair any speech engine with any note-writing LLM, with live model lists fetched directly from your active provider. Default below is 100% offline.",
      "providers.presetOffline": "100% offline: Ollama + Local Whisper",
      "providers.presetFast": "Fast cloud: OpenRouter + Groq",
      "providers.presetEnterprise": "Work: Anthropic + OpenAI",
      "providers.chatLabel": "Note generation (Chat)",
      "providers.sttLabel": "Transcription (STT)",
      "providers.copyConfig": "Copy JSON",
      "providers.copied": "Copied",
      "providers.liveModelsNote": "Model dropdowns inside MeetBrief fetch the live model list from your selected provider automatically, so new releases appear without updating the app.",
      "combo.modeOffline": "100% offline: nothing leaves your device",
      "combo.modeHybrid": "Hybrid (local + cloud)",
      "combo.modeCloud": "Cloud providers",
      "combo.keyNone": "No API key needed",
      "combo.keyOne": "1 API key required",
      "combo.keyTwo": "Bring your own API key(s)",
      "downloads.title": "Download MeetBrief",
      "downloads.lead": "Unsigned beta installers are built for Windows, macOS, and Linux on every release tag. Native system-audio loopback works out of the box on Windows; macOS and Linux use microphone capture or a virtual loopback device (BlackHole / PipeWire monitor).",
      "downloads.mobileTitle": "Desktop app for Windows, macOS, and Linux",
      "downloads.mobileBody": "You are browsing on a phone or tablet. Open this link on your computer to download and install MeetBrief.",
      "downloads.detectedOs": "Your OS",
      "downloads.winDesc": "Windows 10/11 (x64) · .exe / .msi · native WASAPI loopback",
      "downloads.getWinExe": "Setup .exe",
      "downloads.getWinMsi": "Installer .msi",
      "downloads.macDesc": "macOS 12+ · .dmg · mic or BlackHole loopback",
      "downloads.macArmReady": "Apple Silicon .dmg",
      "downloads.macArmSoon": "Apple Silicon (coming soon)",
      "downloads.macIntel": "Intel .dmg",
      "downloads.linuxDesc": "Ubuntu / Debian / Fedora · .AppImage / .deb / .rpm · mic or PipeWire monitor",
      "downloads.buildingMeta": "Release assets loading · open Releases",
      "downloads.unsignedTitle": "First-launch guide for unsigned beta builds (Windows & macOS)",
      "downloads.unsignedWinHead": "Windows (SmartScreen)",
      "downloads.unsignedWinBody": "When Windows SmartScreen displays \"Windows protected your PC\", click More info and then choose Run anyway.",
      "downloads.unsignedMacHead": "macOS (Gatekeeper)",
      "downloads.unsignedMacBody": "After dragging MeetBrief into /Applications, open System Settings -> Privacy & Security -> Open Anyway, or clear the quarantine flag in Terminal:",
      "downloads.terminalTitle": "Or install & run via terminal",
      "downloads.terminalPrereqWin": "Requires Node.js 20+, Rust, and C++ Build Tools (WebView2 is built into Windows 11).",
      "downloads.terminalPrereqMac": "Requires Xcode Command Line Tools, Node.js 20+, and Rust.",
      "downloads.terminalPrereqLinux": "Installs WebKitGTK 4.1 + ALSA headers first, then clones and runs MeetBrief.",
      "install.copy": "Copy",
      "install.copied": "Copied",
      "checks.title": "Verify locally",
      "checks.desc": "Run the frontend build, Vitest suite, and Rust unit tests straight from the repo root.",
      "checks.boxLabel": "test & build",
      "checks.note": "Need installers instead? Pick Windows, macOS, or Linux in the Downloads section above.",
      "features.title": "Built for real meetings, not demos",
      "features.f1Title": "Live bookmarks & custom templates",
      "features.f1Desc": "Tag highlights, decisions, questions, or tasks mid-call with Ctrl/Cmd+Shift+B and tailor summary prompts to your team.",
      "features.f2Title": "Rich Markdown & interactive tasks",
      "features.f2Desc": "GFM tables, callouts, speaker-labeled transcripts, split-view reading, and checkboxes written straight to disk.",
      "features.f3Title": "Chat with notes & global task hub",
      "features.f3Desc": "Ask follow-up questions, reformat notes in one click, and track open action items across every meeting in one screen.",
      "features.f4Title": "Obsidian sync & 7 export formats",
      "features.f4Desc": "Copy notes to your Obsidian vault or export as Markdown, HTML, PDF, plain text, Slack/Teams text, or SRT subtitles.",
      "features.f5Title": "Command palette & floating pill",
      "features.f5Desc": "Jump to any note or action with Ctrl/Cmd+K and pause, mute, or stop recording from a compact floating bar.",
      "detect.title": "Detects 15 meeting apps",
      "detect.desc": "Get a single quiet prompt when a call opens. Notifications can be turned off in Settings.",
      "detect.desktopHeading": "Desktop apps (6)",
      "detect.browserHeading": "Browser meetings (9)",
      "detect.tech": "On Windows, detection calls Win32 ToolHelp and EnumWindows on a background thread so the interface never stalls. macOS uses ps and osascript; Linux uses ps and wmctrl.",
      "shortcuts.title": "Keyboard shortcuts",
      "shortcuts.record": "Start / stop recording",
      "shortcuts.pause": "Pause / resume",
      "shortcuts.mute": "Mute / unmute mic",
      "shortcuts.bookmark": "Add live bookmark",
      "shortcuts.palette": "Command palette",
      "shortcuts.save": "Save settings / note",
      "footer.copy": "MIT License · Metehan Yanık",
      "footer.releases": "Releases",
      "footer.security": "Security",
      "footer.changelog": "Changelog",
      "cmd.placeholder": "Search actions...",
      "cmd.empty": "No matching actions",
      "cmd.sim": "Start live workflow preview",
      "cmd.offline": "Use 100% offline preset (Ollama + Whisper)",
      "cmd.downloads": "Jump to Downloads",
      "cmd.privacy": "Inspect audio cleanup lifecycle",
      "cmd.theme": "Toggle dark / light theme",
      "cmd.lang": "Switch language to Türkçe",
      "cmd.copyClone": "Copy build command"
    },
    tr: {
      pageTitle: "MeetBrief — Ayrık AI Destekli Toplantı Kaydı ve Markdown Notları",
      metaDescription: "Tauri 2 ve Rust ile yazılmış açık kaynak masaüstü uygulaması. İstediğiniz yerel veya bulut STT motorunu dilediğiniz LLM ile eşleştirin, Obsidian uyumlu Markdown notları çıkarın ve geçici ses dosyalarını otomatik silin.",
      "aria.primaryNav": "Ana gezinme",
      "aria.mobileNav": "Mobil gezinme",
      "aria.openCmd": "Komut paletini aç",
      "aria.closeCmd": "Komut paletini kapat",
      "aria.cmdDialog": "Komut paleti",
      "aria.language": "Dil seçimi",
      "aria.toggleTheme": "Renk temasını değiştir",
      "aria.toggleMenu": "Gezinme menüsünü aç veya kapat",
      "aria.specs": "Temel teknik özellikler",
      "aria.preview": "Etkileşimli akış önizlemesi",
      "aria.appScreens": "Uygulama ekranları",
      "aria.bookmarks": "Canlı yer imleri",
      "aria.rightPane": "Sağ panel görünümü",
      "aria.gallery": "Masaüstü uygulamasından görüntüler",
      "aria.presets": "Önerilen kurulumlar",
      "aria.osTabs": "İşletim sistemi",
      "nav.skip": "İçeriğe geç",
      "nav.app": "Uygulama",
      "nav.privacy": "Gizlilik",
      "nav.providers": "Sağlayıcılar",
      "nav.downloads": "İndir",
      "nav.features": "Özellikler",
      "nav.search": "Komutlar",
      "hero.title": "Ayrık AI destekli toplantı notları. Diskte 0 B ses.",
      "hero.lead": "İstediğiniz yerel veya bulut transkripsiyon motorunu dilediğiniz LLM ile eşleştirin, yerel Ollama ve Whisper sunucularını otomatik keşfedin, Obsidian uyumlu düz Markdown notları çıkarın ve not kaydedilince geçici sesi anında silin. %100 çevrimdışı veya kendi API anahtarınızla çalışır.",
      "hero.ctaPrimary": "v0.2.0 indir",
      "hero.ctaDemo": "Akış önizlemesini dene",
      "hero.ctaDemoStop": "Durdur ve işle",
      "hero.specRoutingLabel": "Ayrık yönlendirme",
      "hero.specRoutingVal": "17 yerel ve bulut ayarı",
      "hero.specAudioLabel": "Ses kalıntısı",
      "hero.specAudioVal": "Not sonrası 0 B",
      "hero.specCaptureLabel": "Sistem sesi",
      "hero.specCaptureVal": "Windows yerleşik · macOS/Linux loopback",
      "hero.meta": "Windows, macOS ve Linux. MIT lisanslı. Tauri 2 ve Rust ile yazıldı.",
      "preview.chromeLabel": "Akış önizlemesi",
      "preview.tabCapture": "Kayıt",
      "preview.tabNotes": "Notlar",
      "preview.tabSplit": "Ayrık AI",
      "preview.detected": "Tarayıcıda Google Meet algılandı",
      "preview.meetingTitle": "Q4 Ödeme ve Gecikme İncelemesi",
      "preview.captureReady": "Boşta · akışı denemek için Başlat'a basın",
      "preview.systemLabel": "Sistem",
      "preview.micLabel": "Mikrofon",
      "preview.bmText": "p95 ödeme indeksini Perşembe bakımında canlıya al",
      "preview.cleanupNotice": "Not kaydedilince geçici WAV dosyaları silinir.",
      "preview.capturedBookmarks": "Eklenen yer imleri",
      "preview.noteHeading": "Aksiyon maddeleri",
      "preview.task1": "Cuma dondurmasından önce p95 ödeme sorgu indeksini devreye al",
      "preview.task2": "iOS 18 mobil Safari adres tamamlama taşmasını düzelt",
      "preview.task3": "Ödeme ekibiyle staging yük testi raporunu onayla",
      "preview.txHeading": "Transkript",
      "preview.aiHeading": "AI Özet Biçimi",
      "preview.speakerOther": "Karşı taraf",
      "preview.speakerSelf": "Ben",
      "preview.lineOther": "Dün yoğun saatte ödeme p95 gecikmesi 420 ms seviyesine çıktı.",
      "preview.lineSelf": "Bileşik indeks staging ortamında 165 ms'ye indirdi. Perşembe için hazır.",
      "preview.rfExec": "Yönetici",
      "preview.rfSlack": "Slack",
      "preview.rfEmail": "E-posta",
      "preview.chatRole": "Not üretimi (Chat)",
      "preview.cloudTag": "Bulut",
      "preview.localTag": "Yerel",
      "preview.sttRole": "Transkripsiyon (STT)",
      "preview.fastTag": "Hızlı STT",
      "preview.offlineOption": "Varsayılan: localhost üzerinde %100 çevrimdışı",
      "preview.tryOffline": "Çevrimdışı tut",
      "gallery.title": "Masaüstü uygulamasından görüntüler",
      "gallery.lead": "Gerçek Tauri 2 + Rust masaüstü derlemesinden ekran görüntüleri: toplantı algılama, vurgu kutulu ve görevli Markdown notları, ve otomatik yerel Ollama + Whisper keşfi.",
      "gallery.tabCapture": "Kayıt Stüdyosu",
      "gallery.tabNotes": "Markdown Notlar",
      "gallery.tabSettings": "Yerel AI Keşfi",
      "gallery.altCapture": "Çevrimdışı yerel mod, Google Meet algılandı bildirimi, şablon seçici ve son notları gösteren MeetBrief Kayıt Stüdyosu.",
      "gallery.altNotes": "Yapılandırılmış Markdown vurgu kutuları, görev ilerleme çubuğu, sabitleme ve dışa aktarma seçeneklerini gösteren MeetBrief Not Detayı.",
      "gallery.altSettings": "Ollama ve Yerel Whisper sunucularının çalışan modelleriyle otomatik keşfini gösteren MeetBrief Ayarlar ekranı.",
      "gallery.capCapture": "Kayıt Stüdyosu açık görüşmeleri algılar, toplantı şablonu seçtirir ve bulut ayarı olmadan yerel modda çalışır.",
      "gallery.capNotes": "Markdown not görünümü GFM vurgu kutuları, tıklanabilir görev kutucukları, yan yana transkript ve 7 dışa aktarma biçimi sunar.",
      "gallery.capSettings": "Tek tıkla yerel sunucu keşfi Ollama, LM Studio, llama.cpp, Jan ve Yerel Whisper örneklerini doğrudan localhost'ta bulur.",
      "sim.start": "Kaydı başlat",
      "sim.pause": "Duraklat",
      "sim.resume": "Devam et",
      "sim.mute": "Mikrofonu kapat",
      "sim.unmute": "Mikrofonu aç",
      "sim.stopProcess": "Durdur ve işle",
      "sim.recording": "Sistem + mikrofon kaydediliyor",
      "sim.paused": "Duraklatıldı",
      "sim.processing": "Toplantı işleniyor…",
      "sim.bmPrompt": "Yer imi ekle:",
      "sim.bmHighlight": "Önemli",
      "sim.bmDecision": "Karar",
      "sim.bmAction": "Aksiyon",
      "sim.bmQuestion": "Soru",
      "sim.bmDefaultText": "Önizleme sırasında eklendi",
      "sim.bmAdded": "Yer imi eklendi",
      "sim.startedToast": "Önizleme başladı. Duraklat, Mikrofon veya yer imi deneyin.",
      "sim.pipe1": "Ses parçaları metne çevriliyor…",
      "sim.pipe2": "Markdown not üretiliyor…",
      "sim.pipe3": "~/.meetbrief/notes/q4-checkout.md kaydediliyor…",
      "sim.pipe4": "Geçici WAV parçaları silindi: diskte 0 B kaldı",
      "sim.wipedBanner": "İşlem bitti: geçici ses silindi, Markdown not kaydedildi.",
      "privacy.title": "İşlem bitince geçici ses dosyaları silinir",
      "privacy.lead": "Aşağıdaki adımlara tıklayarak toplantı sırasında diskinizde ne tutulduğunu görebilirsiniz. Ham ses yalnızca not üretilene kadar durur, sonra silinir.",
      "privacy.playSteps": "Adımları oynat",
      "privacy.playingSteps": "Oynatılıyor…",
      "privacy.s1Title": "Kayıt",
      "privacy.s1Desc": "Ses akışları ~/.meetbrief/recordings/ altında geçici parçalara yazılır.",
      "privacy.s2Title": "Transkripsiyon ve özet",
      "privacy.s2Desc": "Parçalar Ollama/Whisper ile localhost'ta kalır ya da yalnızca seçtiğiniz sağlayıcıya gider.",
      "privacy.s3Title": "Markdown kayıt",
      "privacy.s3Desc": "Özet, görevler ve transkript ~/.meetbrief/notes/ klasörüne düz Markdown olarak yazılır.",
      "privacy.s4Title": "Ses dosyalarını temizle",
      "privacy.s4Desc": "Geçici parçalar ve oturum klasörü silinir. Dışarıdan eklediğiniz dosyalara dokunulmaz.",
      "privacy.consentTitle": "Kayıt izni:",
      "privacy.consentBody": "KVKK, GDPR ve yerel kayıt yasaları gereği toplantı kaydına başlamadan önce katılımcılara mutlaka bilgi verin.",
      "providers.title": "Not ve transkripsiyon için farklı modeller seçin",
      "providers.lead": "17 hazır yerel ve bulut sağlayıcı sayesinde konuşmayı metne çeviren motoru, özeti yazan modelden bağımsız seçebilirsiniz. Model listeleri seçili sağlayıcıdan canlı çekilir; aşağıda varsayılan %100 çevrimdışı kurulumdur.",
      "providers.presetOffline": "%100 çevrimdışı: Ollama + Yerel Whisper",
      "providers.presetFast": "Hızlı bulut: OpenRouter + Groq",
      "providers.presetEnterprise": "İş: Anthropic + OpenAI",
      "providers.chatLabel": "Not üretimi (Chat)",
      "providers.sttLabel": "Transkripsiyon (STT)",
      "providers.copyConfig": "JSON Kopyala",
      "providers.copied": "Kopyalandı",
      "providers.liveModelsNote": "MeetBrief içindeki model listeleri seçtiğiniz sağlayıcıdan canlı olarak çekilir; yeni modeller uygulamayı güncellemeden görünür.",
      "combo.modeOffline": "%100 çevrimdışı: veri cihazdan çıkmaz",
      "combo.modeHybrid": "Karma (yerel + bulut)",
      "combo.modeCloud": "Bulut sağlayıcıları",
      "combo.keyNone": "API anahtarı gerekmez",
      "combo.keyOne": "1 API anahtarı gerekir",
      "combo.keyTwo": "Kendi API anahtarınızı kullanırsınız",
      "downloads.title": "MeetBrief'i indir",
      "downloads.lead": "Her yeni sürüm etiketinde Windows, macOS ve Linux için imzasız beta paketleri derlenir. Yerleşik sistem sesi (WASAPI loopback) Windows'ta doğrudan çalışır; macOS ve Linux'ta mikrofon veya sanal loopback aygıtı (BlackHole / PipeWire monitor) kullanılır.",
      "downloads.mobileTitle": "Windows, macOS ve Linux için masaüstü uygulaması",
      "downloads.mobileBody": "Şu an telefon veya tabletten bakıyorsunuz. Kurulum dosyasını indirmek için bu sayfayı bilgisayarınızda açın.",
      "downloads.detectedOs": "Cihazınız",
      "downloads.winDesc": "Windows 10/11 (x64) · .exe / .msi · yerleşik WASAPI loopback",
      "downloads.getWinExe": "Kurulum .exe",
      "downloads.getWinMsi": "Paket .msi",
      "downloads.macDesc": "macOS 12+ · .dmg · mikrofon veya BlackHole loopback",
      "downloads.macArmReady": "Apple Silicon .dmg",
      "downloads.macArmSoon": "Apple Silicon (yakında)",
      "downloads.macIntel": "Intel .dmg",
      "downloads.linuxDesc": "Ubuntu / Debian / Fedora · .AppImage / .deb / .rpm · mikrofon veya PipeWire monitor",
      "downloads.buildingMeta": "Paketler yükleniyor · Releases sayfasını açın",
      "downloads.unsignedTitle": "İmzasız beta sürümler için ilk açılış rehberi (Windows ve macOS)",
      "downloads.unsignedWinHead": "Windows (SmartScreen)",
      "downloads.unsignedWinBody": "Windows SmartScreen \"Windows bilgisayarınızı korudu\" uyarısı verirse Ek bilgi'ye tıklayın ve Yine de çalıştır seçeneğini seçin.",
      "downloads.unsignedMacHead": "macOS (Gatekeeper)",
      "downloads.unsignedMacBody": "MeetBrief'i /Applications klasörüne taşıdıktan sonra Sistem Ayarları -> Gizlilik ve Güvenlik -> Yine de Aç adımını izleyin veya Terminal'de karantina işaretini kaldırın:",
      "downloads.terminalTitle": "Veya terminal ile kur ve çalıştır",
      "downloads.terminalPrereqWin": "Node.js 20+, Rust ve C++ Build Tools gerekir (Windows 11'de WebView2 hazır gelir).",
      "downloads.terminalPrereqMac": "Xcode Command Line Tools, Node.js 20+ ve Rust gerekir.",
      "downloads.terminalPrereqLinux": "Önce WebKitGTK 4.1 ve ALSA paketlerini kurar, ardından projeyi indirip çalıştırır.",
      "install.copy": "Kopyala",
      "install.copied": "Kopyalandı",
      "checks.title": "Yerelde doğrula",
      "checks.desc": "Ön yüz derlemesi, Vitest testleri ve Rust birim testlerini proje dizininden çalıştırabilirsiniz.",
      "checks.boxLabel": "test ve derleme",
      "checks.note": "Doğrudan kurulum dosyası istiyorsanız yukarıdaki İndir bölümünden sisteminizi seçin.",
      "features.title": "Günlük toplantı akışına göre yapıldı",
      "features.f1Title": "Canlı yer imi ve özel şablonlar",
      "features.f1Desc": "Görüşme sırasında Ctrl/Cmd+Shift+B ile önemli anları işaretleyin, özet yönergelerini ekibinize göre düzenleyin.",
      "features.f2Title": "Markdown okuyucu ve tıklanabilir görevler",
      "features.f2Desc": "GFM tabloları, vurgu kutuları, konuşmacı ayrımlı transkript, yan yana görünüm ve diske yazılan görev kutucukları.",
      "features.f3Title": "Notla sohbet ve Görevler ekranı",
      "features.f3Desc": "Notunuzla ilgili sorular sorun, tek tıkla farklı formatta özetleyin ve tüm açık görevleri tek listeden takip edin.",
      "features.f4Title": "Obsidian ve 7 dışa aktarma biçimi",
      "features.f4Desc": "Obsidian vault'una kopyalayın veya Markdown, HTML, PDF, düz metin, Slack/Teams metni ve SRT altyazı olarak kaydedin.",
      "features.f5Title": "Komut paleti ve yüzen kayıt çubuğu",
      "features.f5Desc": "Ctrl/Cmd+K ile notlara ve komutlara hızlı ulaşın; başka ekrandayken kaydı duraklatın veya bitirin.",
      "detect.title": "15 toplantı uygulamasını algılar",
      "detect.desc": "Bir görüşme açıldığında tek seferlik bildirim gösterir. İsterseniz Ayarlar'dan kapatabilirsiniz.",
      "detect.desktopHeading": "Masaüstü uygulamaları (6)",
      "detect.browserHeading": "Tarayıcı toplantıları (9)",
      "detect.tech": "Windows'ta alt süreç çalıştırmadan arka planda Win32 ToolHelp ve EnumWindows çağrılır; arayüz donmaz. macOS'te ps + osascript, Linux'ta ps + wmctrl kullanılır.",
      "shortcuts.title": "Klavye kısayolları",
      "shortcuts.record": "Kaydı başlat / durdur",
      "shortcuts.pause": "Duraklat / devam ettir",
      "shortcuts.mute": "Mikrofonu kapat / aç",
      "shortcuts.bookmark": "Canlı yer imi ekle",
      "shortcuts.palette": "Komut paleti",
      "shortcuts.save": "Ayarları / notu kaydet",
      "footer.copy": "MIT Lisansı · Metehan Yanık",
      "footer.releases": "Sürümler",
      "footer.security": "Güvenlik",
      "footer.changelog": "Değişiklik Günlüğü",
      "cmd.placeholder": "Eylem ara...",
      "cmd.empty": "Eşleşen eylem yok",
      "cmd.sim": "Canlı akış önizlemesini başlat",
      "cmd.offline": "%100 çevrimdışı ayarı kullan (Ollama + Whisper)",
      "cmd.downloads": "İndirme bölümüne git",
      "cmd.privacy": "Ses temizleme adımlarını incele",
      "cmd.theme": "Koyu / açık tema değiştir",
      "cmd.lang": "Switch language to English",
      "cmd.copyClone": "Kurulum komutunu kopyala"
    }
  };

  var currentLang = document.documentElement.lang === "tr" ? "tr" : "en";
  var currentLifeStep = "1";
  var currentReformat = "exec";
  var currentBuildOs = "windows";
  var activeRepo = detectedRepo;
  var hasMacArmAsset = false;
  var toastTimer = null;

  function showToast(msg) {
    var el = document.getElementById("site-toast");
    if (!el) return;
    el.textContent = msg;
    el.hidden = false;
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      el.hidden = true;
    }, 2400);
  }

  function applyRepoLinks(repoSlug) {
    activeRepo = repoSlug;
    var map = {
      repo: "https://github.com/" + repoSlug,
      releases: "https://github.com/" + repoSlug + "/releases",
      readmeTr: "https://github.com/" + repoSlug + "/blob/main/README.tr.md",
      security: "https://github.com/" + repoSlug + "/blob/main/SECURITY.md",
      changelog: "https://github.com/" + repoSlug + "/blob/main/CHANGELOG.md"
    };
    document.querySelectorAll("[data-repo-link]").forEach(function (a) {
      var key = a.getAttribute("data-repo-link");
      if (key && map[key] && !a.dataset.directAsset) {
        a.setAttribute("href", map[key]);
      }
    });
  }

  function formatBytes(bytes) {
    if (!bytes) return "";
    return (bytes / (1024 * 1024)).toFixed(1) + " MB";
  }

  function detectVisitorOs() {
    var ua = (navigator.userAgent || "").toLowerCase();
    if (/iphone|ipad|ipod|android|mobile/.test(ua)) return "mobile";
    if (ua.includes("win")) return "windows";
    if (ua.includes("mac")) return "macos";
    if (ua.includes("linux")) return "linux";
    return "windows";
  }

  function setDisabledLink(el, disabled, labelText, href) {
    if (!el) return;
    var span = el.querySelector("span") || el;
    if (labelText) span.textContent = labelText;
    if (disabled) {
      el.classList.add("is-disabled");
      el.classList.remove("btn-primary");
      el.classList.add("btn-secondary");
      el.setAttribute("aria-disabled", "true");
      el.setAttribute("tabindex", "-1");
      el.removeAttribute("href");
      el.removeAttribute("target");
      el.removeAttribute("rel");
      delete el.dataset.directAsset;
    } else {
      el.classList.remove("is-disabled");
      el.removeAttribute("aria-disabled");
      el.removeAttribute("tabindex");
      if (href) {
        el.setAttribute("href", href);
        el.setAttribute("target", "_blank");
        el.setAttribute("rel", "noreferrer");
        el.dataset.directAsset = "1";
      }
    }
  }

  function applyOsHighlight() {
    var os = detectVisitorOs();
    var mobileNotice = document.getElementById("mobile-desktop-notice");
    if (mobileNotice) mobileNotice.hidden = os !== "mobile";

    document.querySelectorAll(".dl-card").forEach(function (c) {
      c.classList.remove("is-recommended");
    });
    document.querySelectorAll("[data-os-badge]").forEach(function (b) {
      b.hidden = true;
    });

    if (os !== "mobile") {
      var card = document.querySelector('.dl-card[data-os="' + os + '"]');
      if (card) {
        card.classList.add("is-recommended");
        card.querySelectorAll(".dl-link").forEach(function (link) {
          if (!link.classList.contains("is-disabled")) {
            link.classList.remove("btn-secondary");
            link.classList.add("btn-primary");
          }
        });
      }
      var badge = document.querySelector('[data-os-badge="' + os + '"]');
      if (badge) badge.hidden = false;
    }

    var kbd = document.getElementById("cmd-kbd-hint");
    if (kbd) kbd.textContent = os === "macos" ? "⌘K" : "Ctrl K";
    currentBuildOs = os === "mobile" ? "windows" : os;
    renderBuildSnippet();
  }

  function isLegacyZoomInOutRelease(release) {
    if (!release) return true;
    var name = String(release.name || "").toLowerCase();
    var tag = String(release.tag_name || "").toLowerCase();
    if (name.includes("zoominout") || tag.includes("zoominout")) return true;
    var assets = Array.isArray(release.assets) ? release.assets : [];
    return assets.some(function (a) {
      return String((a && a.name) || "").toLowerCase().includes("zoominout");
    });
  }

  function formatBetaTag(tag) {
    var clean = String(tag || "v0.2.0").trim();
    return /beta/i.test(clean) ? clean : clean + " beta";
  }

  function fetchReleaseAssets(repoSlug, triedFallback) {
    fetch("https://api.github.com/repos/" + repoSlug + "/releases", {
      headers: { Accept: "application/vnd.github+json" }
    })
      .then(function (res) {
        if (!res.ok) throw new Error("No releases");
        return res.json();
      })
      .then(function (list) {
        var releases = Array.isArray(list) ? list : [];
        var valid = releases.filter(function (r) {
          return r && !r.draft && !isLegacyZoomInOutRelease(r);
        });
        if (valid.length === 0) {
          throw new Error("No MeetBrief release yet");
        }
        var release = valid[0];
        applyRepoLinks(repoSlug);
        var tag = release.tag_name || "v0.2.0";
        var releaseUrl = release.html_url || ("https://github.com/" + repoSlug + "/releases/tag/" + tag);
        var pill = document.getElementById("release-pill-text");
        if (pill) pill.textContent = formatBetaTag(tag);

        var assets = Array.isArray(release.assets) ? release.assets : [];
        var winExe = assets.find(function (a) { return /setup\.exe$/i.test(a.name); });
        var winMsi = assets.find(function (a) { return /\.msi$/i.test(a.name); });
        var macArm = assets.find(function (a) { return /(aarch64|arm64).*\.dmg$/i.test(a.name); });
        var macX64 = assets.find(function (a) { return /(x64|x86_64).*\.dmg$/i.test(a.name); });
        var linuxAppImg = assets.find(function (a) { return /\.AppImage$/i.test(a.name); });
        var linuxDeb = assets.find(function (a) { return /\.deb$/i.test(a.name); });
        var linuxRpm = assets.find(function (a) { return /\.rpm$/i.test(a.name); });

        if (winExe) {
          var winLink = document.getElementById("dl-win");
          winLink.href = winExe.browser_download_url;
          winLink.dataset.directAsset = "1";
        }
        if (winMsi) {
          var msiLink = document.getElementById("dl-win-msi");
          msiLink.href = winMsi.browser_download_url;
          msiLink.dataset.directAsset = "1";
        } else if (winExe) {
          var msiFallback = document.getElementById("dl-win-msi");
          if (msiFallback) msiFallback.href = releaseUrl;
        }
        if (winExe || winMsi) {
          var winMeta = [
            winExe ? ".exe " + formatBytes(winExe.size) : "",
            winMsi ? ".msi " + formatBytes(winMsi.size) : ""
          ].filter(Boolean).join(" · ");
          document.getElementById("dl-win-meta").textContent = (winExe ? winExe.name + " · " + formatBytes(winExe.size) : tag + " · " + winMeta);
        }

        var armLink = document.getElementById("dl-mac-arm");
        if (macArm) {
          hasMacArmAsset = true;
          setDisabledLink(armLink, false, I18N[currentLang]["downloads.macArmReady"], macArm.browser_download_url);
          if (detectVisitorOs() === "macos") {
            armLink.classList.remove("btn-secondary");
            armLink.classList.add("btn-primary");
          }
        } else {
          hasMacArmAsset = false;
          setDisabledLink(armLink, true, I18N[currentLang]["downloads.macArmSoon"], null);
        }

        var x64Link = document.getElementById("dl-mac-x64");
        if (macX64) {
          x64Link.href = macX64.browser_download_url;
          x64Link.dataset.directAsset = "1";
        } else {
          x64Link.href = releaseUrl;
        }
        if (macArm || macX64) {
          var macMeta = [
            macArm ? "ARM64 " + formatBytes(macArm.size) : "",
            macX64 ? "x64 " + formatBytes(macX64.size) : ""
          ].filter(Boolean).join(" · ");
          document.getElementById("dl-mac-meta").textContent = tag + " · " + macMeta;
        }

        if (linuxAppImg) {
          var lLink = document.getElementById("dl-linux");
          lLink.href = linuxAppImg.browser_download_url;
          lLink.dataset.directAsset = "1";
        }
        if (linuxDeb) {
          var debLink = document.getElementById("dl-linux-deb");
          debLink.href = linuxDeb.browser_download_url;
          debLink.dataset.directAsset = "1";
        } else {
          var debFb = document.getElementById("dl-linux-deb");
          if (debFb) debFb.href = releaseUrl;
        }
        if (linuxRpm) {
          var rpmLink = document.getElementById("dl-linux-rpm");
          rpmLink.href = linuxRpm.browser_download_url;
          rpmLink.dataset.directAsset = "1";
        } else {
          var rpmFb = document.getElementById("dl-linux-rpm");
          if (rpmFb) rpmFb.href = releaseUrl;
        }
        if (linuxAppImg || linuxDeb || linuxRpm) {
          var linuxMeta = [
            linuxAppImg ? "AppImage " + formatBytes(linuxAppImg.size) : "",
            linuxDeb ? ".deb " + formatBytes(linuxDeb.size) : "",
            linuxRpm ? ".rpm " + formatBytes(linuxRpm.size) : ""
          ].filter(Boolean).join(" · ");
          document.getElementById("dl-linux-meta").textContent = tag + " · " + linuxMeta;
        }
      })
      .catch(function () {
        if (!triedFallback) {
          fetchReleaseAssets(fallbackRepo, true);
        } else {
          hasMacArmAsset = false;
          setDisabledLink(
            document.getElementById("dl-mac-arm"),
            true,
            I18N[currentLang]["downloads.macArmSoon"],
            null
          );
          var metaMsg = I18N[currentLang]["downloads.buildingMeta"];
          ["dl-win-meta", "dl-mac-meta", "dl-linux-meta"].forEach(function (id) {
            var el = document.getElementById(id);
            if (el) el.textContent = metaMsg;
          });
        }
      });
  }

  function applyLanguage(lang) {
    currentLang = lang === "tr" ? "tr" : "en";
    var dict = I18N[currentLang];
    document.documentElement.lang = currentLang;
    document.title = dict.pageTitle;
    var metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc && dict.metaDescription) {
      metaDesc.setAttribute("content", dict.metaDescription);
    }
    try {
      localStorage.setItem("meetbrief-site-lang", currentLang);
    } catch (e) {}

    document.querySelectorAll("[data-i18n]").forEach(function (el) {
      var key = el.getAttribute("data-i18n");
      if (key && dict[key]) {
        el.textContent = dict[key];
      }
    });

    document.querySelectorAll("[data-i18n-aria]").forEach(function (el) {
      var key = el.getAttribute("data-i18n-aria");
      if (key && dict[key]) {
        el.setAttribute("aria-label", dict[key]);
        if (el.hasAttribute("title")) el.setAttribute("title", dict[key]);
      }
    });

    document.querySelectorAll("[data-i18n-alt]").forEach(function (el) {
      var key = el.getAttribute("data-i18n-alt");
      if (key && dict[key]) {
        el.setAttribute("alt", dict[key]);
      }
    });

    var optDict = OPTION_LABELS[currentLang] || OPTION_LABELS.en;
    document.querySelectorAll("option[data-opt-key]").forEach(function (opt) {
      var k = opt.getAttribute("data-opt-key");
      if (k && optDict[k]) opt.textContent = optDict[k];
    });

    // Keep Apple Silicon label synced with asset availability
    var armSpan = document.querySelector("#dl-mac-arm span");
    if (armSpan) {
      armSpan.textContent = hasMacArmAsset ? dict["downloads.macArmReady"] : dict["downloads.macArmSoon"];
    }

    document.querySelectorAll(".lang-btn").forEach(function (btn) {
      btn.setAttribute("aria-pressed", btn.getAttribute("data-lang") === currentLang ? "true" : "false");
    });

    var cmdInput = document.getElementById("cmd-input");
    if (cmdInput) cmdInput.placeholder = dict["cmd.placeholder"];

    renderFsState(currentLifeStep);
    renderReformatSample(currentReformat);
    renderBuildSnippet();
    updateCombinator();
    syncSimButtons();
  }

  function switchPreviewTab(target) {
    document.querySelectorAll(".preview-tab").forEach(function (t) {
      var active = t.getAttribute("data-preview") === target;
      t.classList.toggle("active", active);
      t.setAttribute("aria-selected", active ? "true" : "false");
    });
    document.querySelectorAll(".preview-panel").forEach(function (panel) {
      var match = panel.getAttribute("data-panel") === target;
      panel.classList.toggle("active", match);
      panel.hidden = !match;
    });
  }

  // Real desktop screenshot gallery tabs
  document.querySelectorAll(".gallery-tab").forEach(function (tab) {
    tab.addEventListener("click", function () {
      var target = tab.getAttribute("data-shot");
      document.querySelectorAll(".gallery-tab").forEach(function (t) {
        var active = t === tab;
        t.classList.toggle("active", active);
        t.setAttribute("aria-selected", active ? "true" : "false");
      });
      document.querySelectorAll(".gallery-frame").forEach(function (frame) {
        frame.hidden = frame.getAttribute("data-shot-panel") !== target;
      });
    });
  });

  // Mobile navigation drawer
  var mobileMenuBtn = document.getElementById("mobile-menu-btn");
  var mobileNavPanel = document.getElementById("mobile-nav-panel");

  function closeMobileNav() {
    if (!mobileMenuBtn || !mobileNavPanel) return;
    mobileNavPanel.hidden = true;
    mobileMenuBtn.setAttribute("aria-expanded", "false");
  }

  if (mobileMenuBtn && mobileNavPanel) {
    mobileMenuBtn.addEventListener("click", function () {
      var willOpen = mobileNavPanel.hidden;
      mobileNavPanel.hidden = !willOpen;
      mobileMenuBtn.setAttribute("aria-expanded", willOpen ? "true" : "false");
    });
    mobileNavPanel.querySelectorAll("a").forEach(function (link) {
      link.addEventListener("click", closeMobileNav);
    });
  }

  // Theme & Language toggles
  var themeBtn = document.getElementById("theme-toggle");
  function toggleTheme() {
    var next = document.documentElement.dataset.theme === "light" ? "dark" : "light";
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem("meetbrief-site-theme", next); } catch (e) {}
  }
  if (themeBtn) themeBtn.addEventListener("click", toggleTheme);

  document.querySelectorAll(".lang-btn").forEach(function (btn) {
    btn.addEventListener("click", function () {
      applyLanguage(btn.getAttribute("data-lang"));
    });
  });

  document.querySelectorAll(".preview-tab").forEach(function (tab) {
    tab.addEventListener("click", function () {
      switchPreviewTab(tab.getAttribute("data-preview"));
    });
  });

  // Live Recording Workflow Preview
  var simState = "idle";
  var simSeconds = 0;
  var simMuted = false;
  var simTimer = null;
  var simMeterTimer = null;
  var pipeTimers = [];
  var sessionBookmarks = [];
  var prefersReducedMotion = Boolean(
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );

  function fmtTime(sec) {
    var h = String(Math.floor(sec / 3600)).padStart(2, "0");
    var m = String(Math.floor((sec % 3600) / 60)).padStart(2, "0");
    var s = String(sec % 60).padStart(2, "0");
    return h + ":" + m + ":" + s;
  }

  function setWaveformBars(active, paused) {
    var wf = document.getElementById("sim-waveform");
    if (!wf) return;
    wf.classList.toggle("is-active", active && !paused);
    wf.classList.toggle("is-paused", paused);
    var bars = wf.querySelectorAll("span");
    bars.forEach(function (bar, i) {
      if (!active || paused) {
        bar.style.height = paused ? "7px" : "4px";
        return;
      }
      var wave = prefersReducedMotion ? 12 + ((i * 5) % 12) : 6 + Math.floor(Math.random() * 20);
      bar.style.height = wave + "px";
    });
  }

  function updateMetersOnce() {
    var sysW = 34 + Math.floor(Math.random() * 56);
    var micW = simMuted ? 0 : 24 + Math.floor(Math.random() * 64);
    document.getElementById("sim-meter-sys").style.width = sysW + "%";
    document.getElementById("sim-meter-mic").style.width = micW + "%";
    setWaveformBars(true, false);
  }

  function syncSimButtons() {
    var dict = I18N[currentLang];
    var recBtn = document.getElementById("sim-rec-btn");
    var pauseBtn = document.getElementById("sim-pause-btn");
    var pauseLabel = document.getElementById("sim-pause-label");
    var muteBtn = document.getElementById("sim-mute-btn");
    var muteLabel = document.getElementById("sim-mute-label");
    var stopBtn = document.getElementById("sim-stop-btn");
    var heroDemoBtn = document.getElementById("hero-try-demo-btn");
    var heroDemoLabel = document.getElementById("hero-demo-label");
    var previewEl = document.querySelector(".app-preview");
    var statusEl = document.getElementById("sim-status-text");
    var clockEl = document.getElementById("sim-clock");
    var dotEl = document.getElementById("sim-live-dot");

    if (!recBtn) return;
    var active = simState === "recording" || simState === "paused";
    recBtn.hidden = active || simState === "processing";
    pauseBtn.hidden = !active;
    muteBtn.hidden = !active;
    stopBtn.hidden = !active;

    if (pauseLabel) pauseLabel.textContent = simState === "paused" ? dict["sim.resume"] : dict["sim.pause"];
    if (muteLabel) muteLabel.textContent = simMuted ? dict["sim.unmute"] : dict["sim.mute"];
    if (heroDemoBtn) heroDemoBtn.classList.toggle("is-live", active);
    if (heroDemoLabel) heroDemoLabel.textContent = active ? dict["hero.ctaDemoStop"] : dict["hero.ctaDemo"];
    if (previewEl) previewEl.classList.toggle("is-sim-active", simState === "recording" || simState === "processing");
    clockEl.classList.toggle("is-recording", simState === "recording");
    dotEl.classList.toggle("is-recording", simState === "recording");

    if (simState === "recording") statusEl.textContent = dict["sim.recording"];
    else if (simState === "paused") statusEl.textContent = dict["sim.paused"];
    else if (simState === "processing") statusEl.textContent = dict["sim.processing"];
    else statusEl.textContent = dict["preview.captureReady"];
  }

  function stopSimTimers() {
    if (simTimer) { clearInterval(simTimer); simTimer = null; }
    if (simMeterTimer) { clearInterval(simMeterTimer); simMeterTimer = null; }
    document.getElementById("sim-meter-sys").style.width = "0%";
    document.getElementById("sim-meter-mic").style.width = "0%";
    setWaveformBars(false, false);
  }

  function buildBookmarkLi(entry) {
    var li = document.createElement("li");
    li.className = "bookmark-sample";
    var ts = document.createElement("span");
    ts.className = "mono bm-time";
    ts.textContent = entry.time;
    var tag = document.createElement("span");
    tag.className = "bm-tag";
    tag.textContent = entry.label;
    var txt = document.createElement("span");
    txt.className = "bm-desc";
    txt.textContent = entry.text;
    li.appendChild(ts);
    li.appendChild(tag);
    li.appendChild(txt);
    return li;
  }

  function renderNotesBookmarks() {
    var block = document.getElementById("notes-bookmarks-block");
    var list = document.getElementById("notes-bookmarks-list");
    if (!block || !list) return;
    list.textContent = "";
    if (sessionBookmarks.length === 0) {
      block.hidden = true;
      return;
    }
    sessionBookmarks.forEach(function (entry) {
      list.appendChild(buildBookmarkLi(entry));
    });
    block.hidden = false;
  }

  function startSimRecording() {
    switchPreviewTab("capture");
    pipeTimers.forEach(clearTimeout);
    pipeTimers = [];
    document.getElementById("sim-pipeline").hidden = true;
    document.querySelectorAll(".pipe-step").forEach(function (el) { el.classList.remove("is-done"); });
    document.getElementById("notes-wiped-banner").hidden = true;

    // Clear previous sample / session bookmarks on new recording
    sessionBookmarks = [];
    var bmList = document.getElementById("sim-bookmark-list");
    if (bmList) bmList.textContent = "";
    renderNotesBookmarks();

    simState = "recording";
    simSeconds = 0;
    simMuted = false;
    document.getElementById("sim-clock").textContent = "00:00:00";
    syncSimButtons();

    stopSimTimers();
    updateMetersOnce();
    simTimer = setInterval(function () {
      if (simState === "recording") {
        simSeconds += 1;
        document.getElementById("sim-clock").textContent = fmtTime(simSeconds);
      }
    }, 1000);
    simMeterTimer = setInterval(function () {
      if (simState !== "recording") return;
      updateMetersOnce();
    }, 140);
  }

  function stopAndProcessSim() {
    stopSimTimers();
    simState = "processing";
    syncSimButtons();
    var pipeEl = document.getElementById("sim-pipeline");
    pipeEl.hidden = false;
    var steps = pipeEl.querySelectorAll(".pipe-step");
    steps.forEach(function (s) { s.classList.remove("is-done"); });

    [250, 700, 1150, 1650].forEach(function (delay, idx) {
      pipeTimers.push(setTimeout(function () {
        if (steps[idx]) steps[idx].classList.add("is-done");
      }, delay));
    });

    pipeTimers.push(setTimeout(function () {
      simState = "idle";
      syncSimButtons();
      renderNotesBookmarks();
      document.getElementById("notes-wiped-banner").hidden = false;
      switchPreviewTab("notes");
    }, 2350));
  }

  document.getElementById("sim-rec-btn").addEventListener("click", startSimRecording);
  document.getElementById("hero-try-demo-btn").addEventListener("click", function () {
    document.querySelector(".app-preview").scrollIntoView({ behavior: "smooth", block: "center" });
    if (simState === "recording" || simState === "paused") {
      stopAndProcessSim();
    } else if (simState === "idle") {
      startSimRecording();
      showToast(I18N[currentLang]["sim.startedToast"]);
    }
  });
  document.getElementById("sim-pause-btn").addEventListener("click", function () {
    simState = simState === "paused" ? "recording" : "paused";
    if (simState === "paused") {
      document.getElementById("sim-meter-sys").style.width = "0%";
      document.getElementById("sim-meter-mic").style.width = "0%";
      setWaveformBars(true, true);
    } else {
      updateMetersOnce();
    }
    syncSimButtons();
  });
  document.getElementById("sim-mute-btn").addEventListener("click", function () {
    simMuted = !simMuted;
    if (simMuted) document.getElementById("sim-meter-mic").style.width = "0%";
    syncSimButtons();
  });
  document.getElementById("sim-stop-btn").addEventListener("click", stopAndProcessSim);

  // Live bookmark buttons
  document.querySelectorAll(".bm-chip").forEach(function (chip) {
    chip.addEventListener("click", function () {
      var kind = chip.getAttribute("data-bm-kind");
      var dict = I18N[currentLang];
      var labelMap = {
        highlight: dict["sim.bmHighlight"],
        decision: dict["sim.bmDecision"],
        action: dict["sim.bmAction"],
        question: dict["sim.bmQuestion"]
      };
      var entry = {
        time: fmtTime(simSeconds),
        kind: kind,
        label: labelMap[kind] || kind,
        text: dict["sim.bmDefaultText"]
      };
      sessionBookmarks.unshift(entry);
      var list = document.getElementById("sim-bookmark-list");
      list.insertBefore(buildBookmarkLi(entry), list.firstChild);
      showToast(entry.label + " · " + entry.time + " · " + dict["sim.bmAdded"]);
    });
  });

  // Notes checkboxes & right-pane switcher
  function updateDemoTasks() {
    var boxes = document.querySelectorAll("#demo-tasks-list input[type='checkbox']");
    var checked = 0;
    boxes.forEach(function (box) { if (box.checked) checked += 1; });
    var total = boxes.length || 1;
    document.getElementById("demo-task-count").textContent = checked + "/" + total;
    document.getElementById("demo-task-bar").style.width = Math.round((checked / total) * 100) + "%";
  }
  document.querySelectorAll("#demo-tasks-list input[type='checkbox']").forEach(function (box) {
    box.addEventListener("change", updateDemoTasks);
  });

  function renderReformatSample(kind) {
    currentReformat = kind;
    var out = document.getElementById("rf-output");
    if (out) out.textContent = REFORMAT_SAMPLES[currentLang][kind];
    document.querySelectorAll(".rf-btn").forEach(function (b) {
      b.classList.toggle("active", b.getAttribute("data-rf") === kind);
    });
  }

  document.querySelectorAll(".rp-tab").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var target = btn.getAttribute("data-rp");
      document.querySelectorAll(".rp-tab").forEach(function (t) {
        var active = t === btn;
        t.classList.toggle("active", active);
        t.setAttribute("aria-selected", active ? "true" : "false");
      });
      document.querySelectorAll(".rp-panel").forEach(function (p) {
        p.hidden = p.getAttribute("data-rp-panel") !== target;
      });
    });
  });

  document.querySelectorAll(".rf-btn").forEach(function (btn) {
    btn.addEventListener("click", function () {
      renderReformatSample(btn.getAttribute("data-rf"));
    });
  });

  // Privacy Filesystem Visualizer
  var fsAutoTimer = null;

  function stopFsAutoPlay() {
    if (fsAutoTimer) {
      clearInterval(fsAutoTimer);
      fsAutoTimer = null;
    }
    var playBtn = document.getElementById("fs-play-btn");
    var playLabel = document.getElementById("fs-play-label");
    if (playBtn) playBtn.classList.remove("is-playing");
    if (playLabel) playLabel.textContent = I18N[currentLang]["privacy.playSteps"];
  }

  function renderFsState(step) {
    currentLifeStep = String(step);
    var data = FS_STATES[currentLang][currentLifeStep] || FS_STATES.en["1"];
    var badge = document.getElementById("fs-step-badge");
    badge.textContent = data.badge;
    badge.classList.toggle("is-wiped", data.wiped);
    var tree = document.getElementById("fs-tree");
    tree.textContent = "";
    data.rows.forEach(function (row) {
      var li = document.createElement("li");
      li.className = "fs-row " + row.cls;
      var pathSpan = document.createElement("span");
      pathSpan.className = "fs-path";
      pathSpan.textContent = row.path;
      var stateSpan = document.createElement("span");
      stateSpan.className = "fs-state";
      stateSpan.textContent = row.state;
      li.appendChild(pathSpan);
      li.appendChild(stateSpan);
      tree.appendChild(li);
    });
    document.getElementById("fs-summary").textContent = data.summary;
    document.querySelectorAll(".life-btn").forEach(function (b) {
      b.classList.toggle("active", b.getAttribute("data-life") === currentLifeStep);
    });
  }

  document.querySelectorAll(".life-btn").forEach(function (btn) {
    btn.addEventListener("click", function () {
      stopFsAutoPlay();
      renderFsState(btn.getAttribute("data-life"));
    });
  });

  var fsPlayBtn = document.getElementById("fs-play-btn");
  if (fsPlayBtn) {
    fsPlayBtn.addEventListener("click", function () {
      if (fsAutoTimer) {
        stopFsAutoPlay();
        return;
      }
      var playLabel = document.getElementById("fs-play-label");
      fsPlayBtn.classList.add("is-playing");
      if (playLabel) playLabel.textContent = I18N[currentLang]["privacy.playingSteps"];
      var step = 1;
      renderFsState(step);
      fsAutoTimer = setInterval(function () {
        step += 1;
        if (step > 4) {
          stopFsAutoPlay();
          return;
        }
        renderFsState(step);
      }, 1050);
    });
  }

  // Split AI Combinator + Live config.json (default 100% offline)
  var chatSelect = document.getElementById("chat-provider-select");
  var sttSelect = document.getElementById("stt-provider-select");

  function buildConfigJson(chatId, sttId) {
    var chat = PROVIDERS[chatId] || PROVIDERS.ollama;
    var stt = PROVIDERS[sttId] || PROVIDERS["local-whisper"];
    return JSON.stringify({
      providerId: chatId,
      apiBaseUrl: chat.url,
      apiKey: chat.local ? "" : "YOUR_CHAT_API_KEY",
      chatModel: chat.chatModel || "local-model",
      useSeparateTranscriptionProvider: chatId !== sttId,
      transcriptionProviderId: sttId,
      transcriptionApiBaseUrl: stt.url,
      transcriptionApiKey: stt.local ? "" : "YOUR_STT_API_KEY",
      transcriptionModel: stt.sttModel || "whisper-1"
    }, null, 2);
  }

  function renderHighlightedJson(el, jsonStr) {
    el.textContent = "";
    var re = /("(?:\\.|[^"\\])*")(\s*:)?|\b(true|false|null)\b/g;
    var last = 0;
    var match;
    while ((match = re.exec(jsonStr)) !== null) {
      if (match.index > last) {
        el.appendChild(document.createTextNode(jsonStr.slice(last, match.index)));
      }
      var span = document.createElement("span");
      if (match[1]) {
        if (match[2]) {
          span.className = "json-key";
          span.textContent = match[1];
          el.appendChild(span);
          el.appendChild(document.createTextNode(match[2]));
        } else {
          span.className = "json-str";
          span.textContent = match[1];
          el.appendChild(span);
        }
      } else if (match[3]) {
        span.className = "json-bool";
        span.textContent = match[3];
        el.appendChild(span);
      }
      last = re.lastIndex;
    }
    if (last < jsonStr.length) {
      el.appendChild(document.createTextNode(jsonStr.slice(last)));
    }
  }

  function updateCombinator() {
    var chatId = chatSelect.value;
    var sttId = sttSelect.value;
    var chat = PROVIDERS[chatId] || PROVIDERS.ollama;
    var stt = PROVIDERS[sttId] || PROVIDERS["local-whisper"];
    var dict = I18N[currentLang];

    var bothLocal = chat.local && stt.local;
    var oneLocal = chat.local !== stt.local;
    document.getElementById("combinator-output").classList.toggle("is-offline", bothLocal);
    document.getElementById("combo-mode").textContent = bothLocal
      ? dict["combo.modeOffline"]
      : oneLocal
        ? dict["combo.modeHybrid"]
        : dict["combo.modeCloud"];
    document.getElementById("combo-key-note").textContent = bothLocal
      ? dict["combo.keyNone"]
      : oneLocal
        ? dict["combo.keyOne"]
        : dict["combo.keyTwo"];

    renderHighlightedJson(document.getElementById("config-preview-code"), buildConfigJson(chatId, sttId));
    document.getElementById("preview-chat-route").textContent = chatId + " · " + (chat.chatModel || "local-model");
    document.getElementById("preview-stt-route").textContent = sttId + " · " + (stt.sttModel || "whisper-1");
    document.getElementById("preview-chat-tag").textContent = chat.local ? dict["preview.localTag"] : dict["preview.cloudTag"];
    document.getElementById("preview-stt-tag").textContent = stt.local ? dict["preview.localTag"] : dict["preview.fastTag"];
  }

  var PRESETS = {
    offline: { chat: "ollama", stt: "local-whisper" },
    fast: { chat: "openrouter", stt: "groq" },
    enterprise: { chat: "anthropic", stt: "openai" }
  };

  function setPreset(name) {
    var p = PRESETS[name];
    if (!p) return;
    chatSelect.value = p.chat;
    sttSelect.value = p.stt;
    syncPresetHighlight();
    updateCombinator();
  }

  function syncPresetHighlight() {
    document.querySelectorAll(".preset-btn").forEach(function (btn) {
      var p = PRESETS[btn.getAttribute("data-preset")];
      btn.classList.toggle("active", Boolean(p && p.chat === chatSelect.value && p.stt === sttSelect.value));
    });
  }

  document.querySelectorAll(".preset-btn").forEach(function (btn) {
    btn.addEventListener("click", function () {
      setPreset(btn.getAttribute("data-preset"));
    });
  });
  document.getElementById("preview-switch-offline").addEventListener("click", function () {
    setPreset("offline");
    updateCombinator();
    showToast(I18N[currentLang]["combo.modeOffline"]);
  });
  chatSelect.addEventListener("change", function () { syncPresetHighlight(); updateCombinator(); });
  sttSelect.addEventListener("change", function () { syncPresetHighlight(); updateCombinator(); });

  function flashCopyBtn(btn, defaultKey, copiedKey) {
    btn.classList.add("is-copied");
    btn.textContent = I18N[currentLang][copiedKey];
    setTimeout(function () {
      btn.classList.remove("is-copied");
      btn.textContent = I18N[currentLang][defaultKey];
    }, 1800);
  }

  document.getElementById("copy-config-btn").addEventListener("click", function () {
    var btn = this;
    var text = document.getElementById("config-preview-code").textContent || "";
    if (!navigator.clipboard) return;
    navigator.clipboard.writeText(text).then(function () {
      flashCopyBtn(btn, "providers.copyConfig", "providers.copied");
    });
  });

  // OS Build tabs & copy
  function renderBuildSnippet() {
    var data = BUILD_SNIPPETS[currentBuildOs] || BUILD_SNIPPETS.windows;
    document.getElementById("build-shell-label").textContent = data.shell;
    document.getElementById("install-commands").textContent = data.code;
    var prereqEl = document.getElementById("build-prereq-text");
    if (prereqEl && data.prereqKey) {
      prereqEl.setAttribute("data-i18n", data.prereqKey);
      prereqEl.textContent = I18N[currentLang][data.prereqKey] || "";
    }
    document.querySelectorAll(".os-tab").forEach(function (t) {
      var active = t.getAttribute("data-build-os") === currentBuildOs;
      t.classList.toggle("active", active);
      t.setAttribute("aria-selected", active ? "true" : "false");
    });
  }
  document.querySelectorAll(".os-tab").forEach(function (tab) {
    tab.addEventListener("click", function () {
      currentBuildOs = tab.getAttribute("data-build-os");
      renderBuildSnippet();
    });
  });
  document.getElementById("copy-cmd-btn").addEventListener("click", function () {
    var btn = this;
    var text = document.getElementById("install-commands").textContent || "";
    if (!navigator.clipboard) return;
    navigator.clipboard.writeText(text).then(function () {
      flashCopyBtn(btn, "install.copy", "install.copied");
    });
  });
  var copyTestBtn = document.getElementById("copy-test-btn");
  if (copyTestBtn) {
    copyTestBtn.addEventListener("click", function () {
      var btn = this;
      var text = document.getElementById("verify-commands").textContent || "";
      if (!navigator.clipboard) return;
      navigator.clipboard.writeText(text).then(function () {
        flashCopyBtn(btn, "install.copy", "install.copied");
      });
    });
  }

  // Interactive Command Palette (Ctrl+K / Cmd+K) — zero DOM rebuild on hover + Tab focus trap
  var cmdOverlay = document.getElementById("cmd-overlay");
  var cmdInput = document.getElementById("cmd-input");
  var cmdList = document.getElementById("cmd-list");
  var cmdActiveIdx = 0;
  var currentCmdActions = [];

  function getCmdActions() {
    var dict = I18N[currentLang];
    return [
      { id: "sim", label: dict["cmd.sim"], hint: "Hero", run: function () { startSimRecording(); document.querySelector(".app-preview").scrollIntoView({ behavior: "smooth", block: "center" }); } },
      { id: "offline", label: dict["cmd.offline"], hint: "Ollama + Whisper", run: function () { setPreset("offline"); document.getElementById("providers").scrollIntoView({ behavior: "smooth" }); } },
      { id: "privacy", label: dict["cmd.privacy"], hint: "#privacy", run: function () { renderFsState("4"); document.getElementById("privacy").scrollIntoView({ behavior: "smooth" }); } },
      { id: "downloads", label: dict["cmd.downloads"], hint: "v0.2.0 beta", run: function () { document.getElementById("downloads").scrollIntoView({ behavior: "smooth" }); } },
      { id: "copy", label: dict["cmd.copyClone"], hint: "CLI", run: function () { if (navigator.clipboard) navigator.clipboard.writeText(BUILD_SNIPPETS[currentBuildOs].code).then(function () { showToast(dict["install.copied"]); }); } },
      { id: "theme", label: dict["cmd.theme"], hint: "UI", run: toggleTheme },
      { id: "lang", label: dict["cmd.lang"], hint: currentLang === "en" ? "TR" : "EN", run: function () { applyLanguage(currentLang === "en" ? "tr" : "en"); } }
    ];
  }

  function setCmdActiveIndex(idx) {
    var items = cmdList.querySelectorAll(".cmd-item");
    if (items.length === 0) return;
    cmdActiveIdx = ((idx % items.length) + items.length) % items.length;
    items.forEach(function (item, i) {
      var isAct = i === cmdActiveIdx;
      item.classList.toggle("active", isAct);
      item.setAttribute("aria-selected", isAct ? "true" : "false");
    });
  }

  function renderCmdList() {
    var q = (cmdInput.value || "").toLowerCase().trim();
    currentCmdActions = getCmdActions().filter(function (a) {
      return !q || a.label.toLowerCase().includes(q) || a.hint.toLowerCase().includes(q);
    });
    if (cmdActiveIdx >= currentCmdActions.length) cmdActiveIdx = 0;
    cmdList.textContent = "";
    if (currentCmdActions.length === 0) {
      var empty = document.createElement("div");
      empty.className = "cmd-empty";
      empty.textContent = I18N[currentLang]["cmd.empty"];
      cmdList.appendChild(empty);
      return currentCmdActions;
    }
    currentCmdActions.forEach(function (action, idx) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.setAttribute("role", "option");
      btn.setAttribute("aria-selected", idx === cmdActiveIdx ? "true" : "false");
      btn.className = "cmd-item" + (idx === cmdActiveIdx ? " active" : "");
      var labelSpan = document.createElement("span");
      labelSpan.textContent = action.label;
      var hintSpan = document.createElement("span");
      hintSpan.className = "cmd-item-hint mono";
      hintSpan.textContent = action.hint;
      btn.appendChild(labelSpan);
      btn.appendChild(hintSpan);
      btn.addEventListener("pointerenter", function () { setCmdActiveIndex(idx); });
      btn.addEventListener("mouseenter", function () { setCmdActiveIndex(idx); });
      btn.addEventListener("click", function () { closeCmd(); action.run(); });
      cmdList.appendChild(btn);
    });
    return currentCmdActions;
  }

  var cmdOpenBtn = document.getElementById("cmd-open-btn");
  var cmdCloseBtn = document.getElementById("cmd-close-btn");

  function openCmd() {
    closeMobileNav();
    cmdOverlay.hidden = false;
    cmdInput.value = "";
    cmdActiveIdx = 0;
    renderCmdList();
    cmdInput.focus();
  }
  function closeCmd() {
    var wasOpen = !cmdOverlay.hidden;
    cmdOverlay.hidden = true;
    if (wasOpen && cmdOpenBtn) {
      cmdOpenBtn.focus();
    }
  }

  cmdOpenBtn.addEventListener("click", openCmd);
  if (cmdCloseBtn) cmdCloseBtn.addEventListener("click", closeCmd);
  cmdOverlay.addEventListener("click", function (e) { if (e.target === cmdOverlay) closeCmd(); });
  cmdInput.addEventListener("input", function () { cmdActiveIdx = 0; renderCmdList(); });

  window.addEventListener("keydown", function (e) {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      if (cmdOverlay.hidden) openCmd();
      else closeCmd();
      return;
    }
    if (e.key === "Escape" && mobileNavPanel && !mobileNavPanel.hidden) {
      closeMobileNav();
      return;
    }
    if (cmdOverlay.hidden) return;
    if (e.key === "Escape") { closeCmd(); return; }

    // Tab / Shift+Tab focus trap inside Command Palette dialog
    if (e.key === "Tab") {
      var focusables = Array.from(
        cmdOverlay.querySelectorAll('input, button:not([disabled]), [tabindex]:not([tabindex="-1"])')
      ).filter(function (el) { return !el.hidden; });
      if (focusables.length > 0) {
        var first = focusables[0];
        var last = focusables[focusables.length - 1];
        if (e.shiftKey) {
          if (document.activeElement === first || !cmdOverlay.contains(document.activeElement)) {
            e.preventDefault();
            last.focus();
          }
        } else {
          if (document.activeElement === last || !cmdOverlay.contains(document.activeElement)) {
            e.preventDefault();
            first.focus();
          }
        }
      }
      return;
    }

    if (e.key === "ArrowDown" && currentCmdActions.length) {
      e.preventDefault();
      setCmdActiveIndex(cmdActiveIdx + 1);
    } else if (e.key === "ArrowUp" && currentCmdActions.length) {
      e.preventDefault();
      setCmdActiveIndex(cmdActiveIdx - 1);
    } else if (e.key === "Enter" && currentCmdActions[cmdActiveIdx]) {
      e.preventDefault();
      var chosen = currentCmdActions[cmdActiveIdx];
      closeCmd();
      chosen.run();
    }
  });

  // Initialize
  applyRepoLinks(activeRepo);
  applyOsHighlight();
  applyLanguage(currentLang);
  updateDemoTasks();
  syncPresetHighlight();
  fetchReleaseAssets(detectedRepo, false);
})();
