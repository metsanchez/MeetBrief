(function () {
  "use strict";

  var detectedRepo = "metsanchez/MeetBrief";
  var fallbackRepo = "metsanchez/meetbrief";

  var PROVIDERS = {
    openrouter: { url: "https://openrouter.ai/api/v1", chatModel: "anthropic/claude-sonnet-4", sttModel: "", local: false },
    openai: { url: "https://api.openai.com/v1", chatModel: "gpt-4o", sttModel: "gpt-4o-transcribe", local: false },
    anthropic: { url: "https://api.anthropic.com", chatModel: "claude-sonnet-4-20250514", sttModel: "", local: false },
    gemini: { url: "https://generativelanguage.googleapis.com/v1beta/openai", chatModel: "gemini-2.0-flash", sttModel: "gemini-2.0-flash", local: false },
    groq: { url: "https://api.groq.com/openai/v1", chatModel: "llama-3.3-70b-versatile", sttModel: "whisper-large-v3-turbo", local: false },
    deepseek: { url: "https://api.deepseek.com/v1", chatModel: "deepseek-chat", sttModel: "", local: false },
    mistral: { url: "https://api.mistral.ai/v1", chatModel: "mistral-large-latest", sttModel: "", local: false },
    together: { url: "https://api.together.xyz/v1", chatModel: "meta-llama/Llama-3.3-70B-Instruct-Turbo", sttModel: "openai/whisper-large-v3", local: false },
    xai: { url: "https://api.x.ai/v1", chatModel: "grok-2-latest", sttModel: "", local: false },
    "azure-openai": { url: "https://<resource>.openai.azure.com/openai/deployments/<name>", chatModel: "gpt-4o", sttModel: "whisper", local: false },
    ollama: { url: "http://localhost:11434/v1", chatModel: "llama3.1", sttModel: "", local: true },
    "lm-studio": { url: "http://localhost:1234/v1", chatModel: "local-model", sttModel: "", local: true },
    "llama-cpp": { url: "http://localhost:9931/v1", chatModel: "local-model", sttModel: "", local: true },
    jan: { url: "http://localhost:1337/v1", chatModel: "llama3.1", sttModel: "", local: true },
    "local-whisper": { url: "http://localhost:8000/v1", chatModel: "", sttModel: "whisper-1", local: true },
    "custom-openai": { url: "https://your-gateway.example/v1", chatModel: "gpt-4o", sttModel: "whisper-1", local: false }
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
      exec: "Summary\nShipped v0.2.0 with automatic temporary audio deletion, 17 AI providers, and split STT/Chat setup.\n\nNext step\nVerify unsigned builds on Windows, macOS, and Linux.",
      slack: "*Q4 Planning Sync*\n• Temporary WAV chunks auto-delete right after note save\n• Split providers verified (OpenRouter + Groq / Ollama + Local Whisper)\n• Action: Publish v0.2.0 installers",
      email: "Subject: Q4 Planning Sync Recap\n\nHi team,\n\nWe confirmed v0.2.0 ships with automatic audio cleanup and split AI provider support. Beta builds are queued for Windows, macOS, and Linux.\n\nBest,"
    },
    tr: {
      exec: "Özet\nv0.2.0 ile geçici ses dosyaları otomatik siliniyor; 17 AI sağlayıcısı ve ayrık Chat/STT ayarları hazır.\n\nSonraki adım\nWindows, macOS ve Linux paketlerini test et.",
      slack: "*Q4 Planlama Toplantısı*\n• Geçici WAV dosyaları not kaydedilince siliniyor\n• Ayrık sağlayıcı akışı doğrulandı (OpenRouter + Groq / Ollama + Yerel Whisper)\n• Aksiyon: v0.2.0 paketlerini yayınla",
      email: "Konu: Q4 Planlama Toplantısı Özeti\n\nMerhaba,\n\nv0.2.0 sürümünde geçici ses temizleme ve ayrık sağlayıcı desteğini tamamladık. Beta paketleri Windows, macOS ve Linux için hazırlanıyor.\n\nSelamlar,"
    }
  };

  var FS_STATES = {
    en: {
      1: {
        badge: "Step 1: Recording",
        wiped: false,
        summary: "Raw audio chunks are stored temporarily only while the meeting is active.",
        rows: [
          { path: "config.json", state: "local keys", cls: "" },
          { path: "recordings/q4-sync/sys-000.wav", state: "writing (4.2 MB)", cls: "is-active" },
          { path: "recordings/q4-sync/mic-000.wav", state: "writing (3.8 MB)", cls: "is-active" },
          { path: "Downloads/interview.mp3", state: "external (safe)", cls: "" }
        ]
      },
      2: {
        badge: "Step 2: Processing",
        wiped: false,
        summary: "Audio goes only to your selected STT endpoint (or localhost Whisper). No MeetBrief server exists.",
        rows: [
          { path: "config.json", state: "local keys", cls: "" },
          { path: "recordings/q4-sync/sys-000.wav", state: "transcribing…", cls: "is-active" },
          { path: "recordings/q4-sync/mic-000.wav", state: "transcribing…", cls: "is-active" },
          { path: "Downloads/interview.mp3", state: "external (safe)", cls: "" }
        ]
      },
      3: {
        badge: "Step 3: Saved",
        wiped: false,
        summary: "Your structured Markdown note and companion transcript are written to ~/.meetbrief/notes/.",
        rows: [
          { path: "config.json", state: "local keys", cls: "" },
          { path: "notes/2026-12-28_q4-sync.md", state: "saved (14 KB)", cls: "is-saved" },
          { path: "recordings/q4-sync/", state: "queued for cleanup", cls: "is-active" },
          { path: "Downloads/interview.mp3", state: "external (safe)", cls: "" }
        ]
      },
      4: {
        badge: "Step 4: Audio wiped",
        wiped: true,
        summary: "Temporary WAV chunks and their session folder are deleted automatically. 0 B of recorded audio remains.",
        rows: [
          { path: "config.json", state: "local keys", cls: "" },
          { path: "notes/2026-12-28_q4-sync.md", state: "kept (14 KB)", cls: "is-saved" },
          { path: "recordings/q4-sync/", state: "deleted (0 B left)", cls: "is-deleted" },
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
          { path: "config.json", state: "yerel anahtar", cls: "" },
          { path: "recordings/q4-sync/sys-000.wav", state: "yazılıyor (4.2 MB)", cls: "is-active" },
          { path: "recordings/q4-sync/mic-000.wav", state: "yazılıyor (3.8 MB)", cls: "is-active" },
          { path: "Downloads/interview.mp3", state: "dış dosya (korunur)", cls: "" }
        ]
      },
      2: {
        badge: "Adım 2: İşleniyor",
        wiped: false,
        summary: "Ses yalnızca seçtiğiniz transkripsiyon adresine (veya localhost Whisper'a) gider. MeetBrief sunucusu yoktur.",
        rows: [
          { path: "config.json", state: "yerel anahtar", cls: "" },
          { path: "recordings/q4-sync/sys-000.wav", state: "metne çevriliyor…", cls: "is-active" },
          { path: "recordings/q4-sync/mic-000.wav", state: "metne çevriliyor…", cls: "is-active" },
          { path: "Downloads/interview.mp3", state: "dış dosya (korunur)", cls: "" }
        ]
      },
      3: {
        badge: "Adım 3: Kaydedildi",
        wiped: false,
        summary: "Toplantı notu ve transkript ~/.meetbrief/notes/ klasörüne düz Markdown olarak yazılır.",
        rows: [
          { path: "config.json", state: "yerel anahtar", cls: "" },
          { path: "notes/2026-12-28_q4-sync.md", state: "kaydedildi (14 KB)", cls: "is-saved" },
          { path: "recordings/q4-sync/", state: "silinmeye hazır", cls: "is-active" },
          { path: "Downloads/interview.mp3", state: "dış dosya (korunur)", cls: "" }
        ]
      },
      4: {
        badge: "Adım 4: Ses silindi",
        wiped: true,
        summary: "Geçici WAV parçaları ve oturum klasörü otomatik silinir. Diskte 0 B ham kayıt kalır.",
        rows: [
          { path: "config.json", state: "yerel anahtar", cls: "" },
          { path: "notes/2026-12-28_q4-sync.md", state: "saklandı (14 KB)", cls: "is-saved" },
          { path: "recordings/q4-sync/", state: "silindi (0 B kaldı)", cls: "is-deleted" },
          { path: "Downloads/interview.mp3", state: "dokunulmadı", cls: "" }
        ]
      }
    }
  };

  var I18N = {
    en: {
      pageTitle: "MeetBrief — Local-First Meeting Recorder & Markdown Notes",
      "nav.skip": "Skip to content",
      "nav.privacy": "Privacy",
      "nav.providers": "Providers",
      "nav.downloads": "Downloads",
      "nav.features": "Features",
      "nav.shortcuts": "Shortcuts",
      "nav.search": "Commands",
      "hero.title": "Meeting notes that stay on your machine.",
      "hero.lead": "MeetBrief records system audio and your microphone together, writes structured Markdown notes using any cloud or offline model, and deletes temporary audio files automatically as soon as the note is saved.",
      "hero.ctaPrimary": "Download v0.2.0",
      "hero.ctaDemo": "Try live simulator",
      "hero.ctaDemoStop": "Stop & process demo",
      "hero.specStackLabel": "Runtime",
      "hero.specStackVal": "Tauri 2 + Rust",
      "hero.specAudioLabel": "Audio retention",
      "hero.specAudioVal": "0 B after note saves",
      "hero.specModelsLabel": "AI backends",
      "hero.specModelsVal": "17 cloud & local presets",
      "hero.meta": "Windows, macOS, and Linux. MIT licensed. Built with Tauri 2 and Rust.",
      "preview.tabCapture": "Capture",
      "preview.tabNotes": "Notes",
      "preview.tabSplit": "Split AI",
      "preview.detected": "Google Meet detected in browser",
      "preview.meetingTitle": "Q4 Planning Sync",
      "preview.captureReady": "Ready to simulate recording",
      "preview.systemLabel": "System",
      "preview.micLabel": "Mic",
      "preview.bmText": "Ship offline Whisper preset in v0.2",
      "preview.cleanupNotice": "Temporary WAV chunks are deleted once the note saves.",
      "preview.noteHeading": "Action items",
      "preview.task1": "Publish Windows, macOS, and Linux v0.2 builds",
      "preview.task2": "Test Ollama + Local Whisper offline flow",
      "preview.task3": "Share notes to Obsidian vault",
      "preview.txHeading": "Transcript",
      "preview.aiHeading": "AI Reformat",
      "preview.speakerOther": "Other",
      "preview.speakerSelf": "You",
      "preview.lineOther": "Can we keep audio off disk once the summary is written?",
      "preview.lineSelf": "Yes, chunks are deleted right after saving Markdown.",
      "preview.rfExec": "Executive",
      "preview.rfSlack": "Slack",
      "preview.rfEmail": "Email",
      "preview.chatRole": "Note generation (Chat)",
      "preview.cloudTag": "Cloud",
      "preview.sttRole": "Transcription (STT)",
      "preview.fastTag": "Fast STT",
      "preview.offlineOption": "Or run 100% offline",
      "preview.tryOffline": "Try offline",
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
      "sim.bmDefaultText": "Captured during live simulation",
      "sim.bmAdded": "Bookmark added",
      "sim.startedToast": "Simulator recording started. Try Pause, Mute, or bookmarks.",
      "sim.pipe1": "Transcribing audio chunks…",
      "sim.pipe2": "Generating structured Markdown note…",
      "sim.pipe3": "Saving ~/.meetbrief/notes/q4-sync.md…",
      "sim.pipe4": "Temporary WAV chunks wiped: 0 B left on disk",
      "sim.wipedBanner": "Session processed: temporary audio deleted, Markdown saved.",
      "privacy.title": "Temporary audio disappears when processing ends",
      "privacy.lead": "Click each step below to see what lives on your disk during a meeting. Raw audio is treated as scratch data and removed as soon as your Markdown note is written.",
      "privacy.playSteps": "Play steps",
      "privacy.playingSteps": "Playing…",
      "privacy.s1Title": "Capture",
      "privacy.s1Desc": "System and mic streams write temporary chunks under ~/.meetbrief/recordings/.",
      "privacy.s2Title": "Transcribe & summarize",
      "privacy.s2Desc": "Chunks go strictly to the endpoints you configured, or stay on localhost.",
      "privacy.s3Title": "Save Markdown",
      "privacy.s3Desc": "Summary, tasks, and transcript save locally in ~/.meetbrief/notes/.",
      "privacy.s4Title": "Wipe audio",
      "privacy.s4Desc": "Recording chunks and session folder are deleted. Imported files stay untouched.",
      "providers.title": "Use separate models for notes and transcription",
      "providers.lead": "17 built-in cloud and local presets let you pair any speech engine with any note-writing LLM. Pick your setup below and copy the ready-to-use config snippet.",
      "providers.presetFast": "Fast cloud: OpenRouter + Groq",
      "providers.presetOffline": "100% offline: Ollama + Local Whisper",
      "providers.presetEnterprise": "Work: Anthropic + OpenAI",
      "providers.chatLabel": "Note generation (Chat)",
      "providers.sttLabel": "Transcription (STT)",
      "providers.copyConfig": "Copy JSON",
      "providers.copied": "Copied",
      "combo.modeOffline": "100% offline: nothing leaves your device",
      "combo.modeHybrid": "Hybrid (local + cloud)",
      "combo.modeCloud": "Cloud providers",
      "combo.keyNone": "No API key needed",
      "combo.keyOne": "1 API key required",
      "combo.keyTwo": "Bring your own API key(s)",
      "downloads.title": "Download MeetBrief",
      "downloads.lead": "Unsigned beta installers are built automatically for Windows, macOS (Apple Silicon & Intel), and Linux on every release tag.",
      "downloads.detectedOs": "Your OS",
      "downloads.winDesc": "Windows 10/11 (x64) · .exe / .msi installer",
      "downloads.getWin": "Download for Windows",
      "downloads.macDesc": "macOS 12+ · Apple Silicon & Intel .dmg",
      "downloads.linuxDesc": "Ubuntu / Debian / Arch · .AppImage / .deb",
      "downloads.getLinux": "Download for Linux",
      "downloads.buildingMeta": "Release build pending · open Releases",
      "downloads.terminalTitle": "Or install & run via terminal",
      "downloads.terminalPrereqWin": "Requires Node.js 20+, Rust, and C++ Build Tools (WebView2 is built into Windows 11).",
      "downloads.terminalPrereqMac": "Requires Xcode Command Line Tools, Node.js 20+, and Rust.",
      "downloads.terminalPrereqLinux": "Installs WebKitGTK 4.1 + ALSA headers first, then clones and runs MeetBrief.",
      "install.title": "Build from source",
      "install.unsignedNote": "Note: v0.2.0 beta builds are unsigned, so Windows SmartScreen or macOS Gatekeeper may ask for confirmation on first launch.",
      "install.copy": "Copy",
      "install.copied": "Copied",
      "checks.title": "Verify locally",
      "checks.desc": "Run the frontend build, Vitest suite, and Rust unit tests straight from the repo root.",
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
      "detect.title": "Detects 16 meeting apps",
      "detect.desc": "Get a single quiet prompt when a call opens. Notifications can be turned off in Settings.",
      "detect.desktopHeading": "Desktop apps (7)",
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
      "cmd.placeholder": "Search actions...",
      "cmd.empty": "No matching actions",
      "cmd.sim": "Start live recording simulator",
      "cmd.offline": "Switch AI preview to 100% offline",
      "cmd.downloads": "Jump to Downloads",
      "cmd.privacy": "Inspect audio cleanup lifecycle",
      "cmd.theme": "Toggle dark / light theme",
      "cmd.lang": "Switch language to Türkçe",
      "cmd.copyClone": "Copy build command"
    },
    tr: {
      pageTitle: "MeetBrief — Toplantı Ses Kaydı ve Markdown Not Uygulaması",
      "nav.skip": "İçeriğe geç",
      "nav.privacy": "Gizlilik",
      "nav.providers": "Sağlayıcılar",
      "nav.downloads": "İndir",
      "nav.features": "Özellikler",
      "nav.shortcuts": "Kısayollar",
      "nav.search": "Komutlar",
      "hero.title": "Bilgisayarınızdan çıkmayan toplantı notları.",
      "hero.lead": "MeetBrief sistem sesini ve mikrofonunuzu birlikte kaydeder, seçtiğiniz bulut veya yerel modelle düzenli Markdown notları çıkarır ve not kaydedildikten sonra geçici ses dosyalarını cihazdan otomatik siler.",
      "hero.ctaPrimary": "v0.2.0 indir",
      "hero.ctaDemo": "Simülatörü dene",
      "hero.ctaDemoStop": "Durdur ve işle",
      "hero.specStackLabel": "Altyapı",
      "hero.specStackVal": "Tauri 2 + Rust",
      "hero.specAudioLabel": "Ses kalıntısı",
      "hero.specAudioVal": "Not sonrası 0 B",
      "hero.specModelsLabel": "AI motorları",
      "hero.specModelsVal": "17 bulut ve yerel hazır ayar",
      "hero.meta": "Windows, macOS ve Linux. MIT lisanslı. Tauri 2 ve Rust ile yazıldı.",
      "preview.tabCapture": "Kayıt",
      "preview.tabNotes": "Notlar",
      "preview.tabSplit": "Ayrık AI",
      "preview.detected": "Tarayıcıda Google Meet algılandı",
      "preview.meetingTitle": "Q4 Planlama Toplantısı",
      "preview.captureReady": "Simülasyonu başlatmaya hazır",
      "preview.systemLabel": "Sistem",
      "preview.micLabel": "Mikrofon",
      "preview.bmText": "v0.2 sürümünde yerel Whisper hazır gelsin",
      "preview.cleanupNotice": "Not kaydedilince geçici WAV dosyaları silinir.",
      "preview.noteHeading": "Aksiyon maddeleri",
      "preview.task1": "Windows, macOS ve Linux v0.2 paketlerini yayınla",
      "preview.task2": "Ollama + Yerel Whisper çevrimdışı akışını dene",
      "preview.task3": "Notları Obsidian vault'una kopyala",
      "preview.txHeading": "Transkript",
      "preview.aiHeading": "AI Özet Biçimi",
      "preview.speakerOther": "Karşı taraf",
      "preview.speakerSelf": "Ben",
      "preview.lineOther": "Özet yazıldıktan sonra ses dosyaları diskte kalmasın.",
      "preview.lineSelf": "Evet, Markdown kaydedildiği anda siliniyor.",
      "preview.rfExec": "Yönetici",
      "preview.rfSlack": "Slack",
      "preview.rfEmail": "E-posta",
      "preview.chatRole": "Not üretimi (Chat)",
      "preview.cloudTag": "Bulut",
      "preview.sttRole": "Transkripsiyon (STT)",
      "preview.fastTag": "Hızlı STT",
      "preview.offlineOption": "İsterseniz %100 çevrimdışı çalıştırın",
      "preview.tryOffline": "Çevrimdışı dene",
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
      "sim.bmDefaultText": "Canlı deneme sırasında eklendi",
      "sim.bmAdded": "Yer imi eklendi",
      "sim.startedToast": "Simülasyon başladı. Duraklat, Mikrofon veya yer imi deneyin.",
      "sim.pipe1": "Ses parçaları metne çevriliyor…",
      "sim.pipe2": "Markdown not üretiliyor…",
      "sim.pipe3": "~/.meetbrief/notes/q4-sync.md kaydediliyor…",
      "sim.pipe4": "Geçici WAV parçaları silindi: diskte 0 B kaldı",
      "sim.wipedBanner": "İşlem bitti: geçici ses silindi, Markdown not kaydedildi.",
      "privacy.title": "İşlem bitince geçici ses dosyaları silinir",
      "privacy.lead": "Aşağıdaki adımlara tıklayarak toplantı sırasında diskinizde ne tutulduğunu görebilirsiniz. Ham ses yalnızca not üretilene kadar durur, sonra silinir.",
      "privacy.playSteps": "Adımları oynat",
      "privacy.playingSteps": "Oynatılıyor…",
      "privacy.s1Title": "Kayıt",
      "privacy.s1Desc": "Sistem ve mikrofon sesi ~/.meetbrief/recordings/ altında geçici parçalara yazılır.",
      "privacy.s2Title": "Transkripsiyon ve özet",
      "privacy.s2Desc": "Parçalar yalnızca seçtiğiniz adreslere gider ya da localhost'ta kalır.",
      "privacy.s3Title": "Markdown kayıt",
      "privacy.s3Desc": "Özet, görevler ve transkript ~/.meetbrief/notes/ klasörüne düz Markdown olarak yazılır.",
      "privacy.s4Title": "Ses dosyalarını temizle",
      "privacy.s4Desc": "Geçici parçalar ve oturum klasörü silinir. Dışarıdan eklediğiniz dosyalara dokunulmaz.",
      "providers.title": "Not ve transkripsiyon için farklı modeller seçin",
      "providers.lead": "17 hazır bulut ve yerel sağlayıcı sayesinde konuşmayı metne çeviren motoru, özeti yazan modelden bağımsız seçebilirsiniz. Aşağıdan seçip config.json dosyasını kopyalayın.",
      "providers.presetFast": "Hızlı bulut: OpenRouter + Groq",
      "providers.presetOffline": "%100 çevrimdışı: Ollama + Yerel Whisper",
      "providers.presetEnterprise": "İş: Anthropic + OpenAI",
      "providers.chatLabel": "Not üretimi (Chat)",
      "providers.sttLabel": "Transkripsiyon (STT)",
      "providers.copyConfig": "JSON Kopyala",
      "providers.copied": "Kopyalandı",
      "combo.modeOffline": "%100 çevrimdışı: veri cihazdan çıkmaz",
      "combo.modeHybrid": "Karma (yerel + bulut)",
      "combo.modeCloud": "Bulut sağlayıcıları",
      "combo.keyNone": "API anahtarı gerekmez",
      "combo.keyOne": "1 API anahtarı gerekir",
      "combo.keyTwo": "Kendi API anahtarınızı kullanırsınız",
      "downloads.title": "MeetBrief'i indir",
      "downloads.lead": "Her yeni sürüm etiketinde Windows, macOS (Apple Silicon ve Intel) ve Linux için imzasız beta paketleri otomatik derlenir.",
      "downloads.detectedOs": "Cihazınız",
      "downloads.winDesc": "Windows 10/11 (x64) · .exe / .msi kurulumu",
      "downloads.getWin": "Windows için indir",
      "downloads.macDesc": "macOS 12+ · Apple Silicon ve Intel .dmg",
      "downloads.linuxDesc": "Ubuntu / Debian / Arch · .AppImage / .deb",
      "downloads.getLinux": "Linux için indir",
      "downloads.buildingMeta": "Paket hazırlanıyor · Releases sayfasına gidin",
      "downloads.terminalTitle": "Veya terminal ile kur ve çalıştır",
      "downloads.terminalPrereqWin": "Node.js 20+, Rust ve C++ Build Tools gerekir (Windows 11'de WebView2 hazır gelir).",
      "downloads.terminalPrereqMac": "Xcode Command Line Tools, Node.js 20+ ve Rust gerekir.",
      "downloads.terminalPrereqLinux": "Önce WebKitGTK 4.1 ve ALSA paketlerini kurar, ardından projeyi indirip çalıştırır.",
      "install.title": "Kaynaktan derle",
      "install.unsignedNote": "Not: v0.2.0 beta paketleri imzasız olduğu için ilk açılışta Windows SmartScreen veya macOS Gatekeeper onay isteyebilir.",
      "install.copy": "Kopyala",
      "install.copied": "Kopyalandı",
      "checks.title": "Yerelde doğrula",
      "checks.desc": "Ön yüz derlemesi, Vitest testleri ve Rust birim testlerini proje dizininden çalıştırabilirsiniz.",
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
      "detect.title": "16 toplantı uygulamasını algılar",
      "detect.desc": "Bir görüşme açıldığında tek seferlik bildirim gösterir. İsterseniz Ayarlar'dan kapatabilirsiniz.",
      "detect.desktopHeading": "Masaüstü uygulamaları (7)",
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
      "cmd.placeholder": "Eylem ara...",
      "cmd.empty": "Eşleşen eylem yok",
      "cmd.sim": "Canlı kayıt simülatörünü başlat",
      "cmd.offline": "AI önizlemesini %100 çevrimdışı yap",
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
    if (ua.includes("win")) return "windows";
    if (ua.includes("mac")) return "macos";
    if (ua.includes("linux")) return "linux";
    return "windows";
  }

  function applyOsHighlight() {
    var os = detectVisitorOs();
    var card = document.querySelector('.dl-card[data-os="' + os + '"]');
    if (card) {
      card.classList.add("is-recommended");
      card.querySelectorAll(".dl-link").forEach(function (link) {
        link.classList.remove("btn-secondary");
        link.classList.add("btn-primary");
      });
    }
    var badge = document.querySelector('[data-os-badge="' + os + '"]');
    if (badge) badge.hidden = false;
    var kbd = document.getElementById("cmd-kbd-hint");
    if (kbd) kbd.textContent = os === "macos" ? "⌘K" : "Ctrl K";
    currentBuildOs = os;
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
        var pill = document.getElementById("release-pill-text");
        if (pill) pill.textContent = tag;
        var assets = Array.isArray(release.assets) ? release.assets : [];
        if (assets.length === 0) return;

        var winAsset = assets.find(function (a) { return /setup\.exe$|\.msi$/i.test(a.name); });
        var macArm = assets.find(function (a) { return /aarch64.*\.dmg$/i.test(a.name); });
        var macX64 = assets.find(function (a) { return /(x64|x86_64).*\.dmg$/i.test(a.name); });
        var linuxAsset = assets.find(function (a) { return /\.AppImage$|\.deb$/i.test(a.name); });

        if (winAsset) {
          var winLink = document.getElementById("dl-win");
          winLink.href = winAsset.browser_download_url;
          winLink.dataset.directAsset = "1";
          document.getElementById("dl-win-meta").textContent = winAsset.name + " · " + formatBytes(winAsset.size);
        }
        if (macArm) {
          var armLink = document.getElementById("dl-mac-arm");
          armLink.href = macArm.browser_download_url;
          armLink.dataset.directAsset = "1";
        }
        if (macX64) {
          var x64Link = document.getElementById("dl-mac-x64");
          x64Link.href = macX64.browser_download_url;
          x64Link.dataset.directAsset = "1";
        }
        if (macArm || macX64) {
          var metaText = [macArm ? "ARM64 " + formatBytes(macArm.size) : "", macX64 ? "x64 " + formatBytes(macX64.size) : ""].filter(Boolean).join(" · ");
          document.getElementById("dl-mac-meta").textContent = tag + " · " + metaText;
        }
        if (linuxAsset) {
          var lLink = document.getElementById("dl-linux");
          lLink.href = linuxAsset.browser_download_url;
          lLink.dataset.directAsset = "1";
          document.getElementById("dl-linux-meta").textContent = linuxAsset.name + " · " + formatBytes(linuxAsset.size);
        }
      })
      .catch(function () {
        if (!triedFallback) {
          fetchReleaseAssets(fallbackRepo, true);
        } else {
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
    try {
      localStorage.setItem("meetbrief-site-lang", currentLang);
    } catch (e) {}

    document.querySelectorAll("[data-i18n]").forEach(function (el) {
      var key = el.getAttribute("data-i18n");
      if (key && dict[key]) {
        el.textContent = dict[key];
      }
    });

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

  // Live Recording Simulator
  var simState = "idle";
  var simSeconds = 0;
  var simMuted = false;
  var simTimer = null;
  var simMeterTimer = null;
  var pipeTimers = [];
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
        bar.style.height = paused ? "8px" : "5px";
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
    document.getElementById("sim-meter-sys").style.width = "14%";
    document.getElementById("sim-meter-mic").style.width = "10%";
    setWaveformBars(false, false);
  }

  function startSimRecording() {
    switchPreviewTab("capture");
    pipeTimers.forEach(clearTimeout);
    pipeTimers = [];
    document.getElementById("sim-pipeline").hidden = true;
    document.querySelectorAll(".pipe-step").forEach(function (el) { el.classList.remove("is-done"); });
    document.getElementById("notes-wiped-banner").hidden = true;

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
      document.getElementById("notes-wiped-banner").hidden = false;
      switchPreviewTab("notes");
      showToast(I18N[currentLang]["sim.wipedBanner"]);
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
      var li = document.createElement("li");
      li.className = "bookmark-sample";
      var ts = document.createElement("span");
      ts.className = "mono bm-time";
      ts.textContent = fmtTime(simSeconds);
      var tag = document.createElement("span");
      tag.className = "bm-tag";
      tag.textContent = labelMap[kind] || kind;
      var txt = document.createElement("span");
      txt.className = "bm-desc";
      txt.textContent = dict["sim.bmDefaultText"];
      li.appendChild(ts);
      li.appendChild(tag);
      li.appendChild(txt);
      var list = document.getElementById("sim-bookmark-list");
      list.insertBefore(li, list.firstChild);
      showToast((labelMap[kind] || kind) + " · " + fmtTime(simSeconds) + " · " + dict["sim.bmAdded"]);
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
        t.classList.toggle("active", t === btn);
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

  // Split AI Combinator + Live config.json
  var chatSelect = document.getElementById("chat-provider-select");
  var sttSelect = document.getElementById("stt-provider-select");

  function buildConfigJson(chatId, sttId) {
    var chat = PROVIDERS[chatId] || PROVIDERS.openrouter;
    var stt = PROVIDERS[sttId] || PROVIDERS.groq;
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
    var chat = PROVIDERS[chatId] || PROVIDERS.openrouter;
    var stt = PROVIDERS[sttId] || PROVIDERS.groq;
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
    document.getElementById("preview-chat-tag").textContent = chat.local ? "Local" : dict["preview.cloudTag"];
    document.getElementById("preview-stt-tag").textContent = stt.local ? "Local" : dict["preview.fastTag"];
  }

  var PRESETS = {
    fast: { chat: "openrouter", stt: "groq" },
    offline: { chat: "ollama", stt: "local-whisper" },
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

  // Interactive Command Palette (Ctrl+K / Cmd+K)
  var cmdOverlay = document.getElementById("cmd-overlay");
  var cmdInput = document.getElementById("cmd-input");
  var cmdList = document.getElementById("cmd-list");
  var cmdActiveIdx = 0;

  function getCmdActions() {
    var dict = I18N[currentLang];
    return [
      { id: "sim", label: dict["cmd.sim"], hint: "Hero", run: function () { startSimRecording(); document.querySelector(".app-preview").scrollIntoView({ behavior: "smooth", block: "center" }); } },
      { id: "offline", label: dict["cmd.offline"], hint: "Ollama + Whisper", run: function () { setPreset("offline"); document.getElementById("providers").scrollIntoView({ behavior: "smooth" }); } },
      { id: "privacy", label: dict["cmd.privacy"], hint: "#privacy", run: function () { renderFsState("4"); document.getElementById("privacy").scrollIntoView({ behavior: "smooth" }); } },
      { id: "downloads", label: dict["cmd.downloads"], hint: "v0.2.0", run: function () { document.getElementById("downloads").scrollIntoView({ behavior: "smooth" }); } },
      { id: "copy", label: dict["cmd.copyClone"], hint: "CLI", run: function () { if (navigator.clipboard) navigator.clipboard.writeText(BUILD_SNIPPETS[currentBuildOs].code).then(function () { showToast(dict["install.copied"]); }); } },
      { id: "theme", label: dict["cmd.theme"], hint: "UI", run: toggleTheme },
      { id: "lang", label: dict["cmd.lang"], hint: currentLang === "en" ? "TR" : "EN", run: function () { applyLanguage(currentLang === "en" ? "tr" : "en"); } }
    ];
  }

  function renderCmdList() {
    var q = (cmdInput.value || "").toLowerCase().trim();
    var actions = getCmdActions().filter(function (a) {
      return !q || a.label.toLowerCase().includes(q) || a.hint.toLowerCase().includes(q);
    });
    if (cmdActiveIdx >= actions.length) cmdActiveIdx = 0;
    cmdList.innerHTML = "";
    if (actions.length === 0) {
      var empty = document.createElement("div");
      empty.className = "cmd-empty";
      empty.textContent = I18N[currentLang]["cmd.empty"];
      cmdList.appendChild(empty);
      return actions;
    }
    actions.forEach(function (action, idx) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "cmd-item" + (idx === cmdActiveIdx ? " active" : "");
      var labelSpan = document.createElement("span");
      labelSpan.textContent = action.label;
      var hintSpan = document.createElement("span");
      hintSpan.className = "cmd-item-hint mono";
      hintSpan.textContent = action.hint;
      btn.appendChild(labelSpan);
      btn.appendChild(hintSpan);
      btn.addEventListener("mouseenter", function () { cmdActiveIdx = idx; renderCmdList(); });
      btn.addEventListener("click", function () { closeCmd(); action.run(); });
      cmdList.appendChild(btn);
    });
    return actions;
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
    var actions = getCmdActions().filter(function (a) {
      var q = (cmdInput.value || "").toLowerCase().trim();
      return !q || a.label.toLowerCase().includes(q) || a.hint.toLowerCase().includes(q);
    });
    if (e.key === "ArrowDown" && actions.length) {
      e.preventDefault();
      cmdActiveIdx = (cmdActiveIdx + 1) % actions.length;
      renderCmdList();
    } else if (e.key === "ArrowUp" && actions.length) {
      e.preventDefault();
      cmdActiveIdx = (cmdActiveIdx - 1 + actions.length) % actions.length;
      renderCmdList();
    } else if (e.key === "Enter" && actions[cmdActiveIdx]) {
      e.preventDefault();
      var chosen = actions[cmdActiveIdx];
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
