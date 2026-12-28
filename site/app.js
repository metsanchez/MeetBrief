(function () {
  "use strict";

  var PROVIDERS = {
    openrouter: { url: "https://openrouter.ai/api/v1", local: false },
    openai: { url: "https://api.openai.com/v1", local: false },
    anthropic: { url: "https://api.anthropic.com", local: false },
    gemini: { url: "https://generativelanguage.googleapis.com/v1beta/openai", local: false },
    groq: { url: "https://api.groq.com/openai/v1", local: false },
    deepseek: { url: "https://api.deepseek.com/v1", local: false },
    mistral: { url: "https://api.mistral.ai/v1", local: false },
    together: { url: "https://api.together.xyz/v1", local: false },
    xai: { url: "https://api.x.ai/v1", local: false },
    "azure-openai": { url: "https://<resource>.openai.azure.com/...", local: false },
    ollama: { url: "http://localhost:11434/v1", local: true },
    "lm-studio": { url: "http://localhost:1234/v1", local: true },
    "llama-cpp": { url: "http://localhost:9931/v1", local: true },
    jan: { url: "http://localhost:1337/v1", local: true },
    "local-whisper": { url: "http://localhost:8000/v1", local: true },
    "custom-openai": { url: "https://your-gateway.example/v1", local: false }
  };

  var I18N = {
    en: {
      pageTitle: "MeetBrief — Local-First Meeting Recorder & Markdown Notes",
      "nav.privacy": "Privacy",
      "nav.providers": "Providers",
      "nav.install": "Install",
      "hero.title": "Meeting notes that stay on your machine.",
      "hero.lead": "MeetBrief records system audio and your microphone together, writes structured Markdown notes using any cloud or offline model, and deletes temporary audio files automatically as soon as the note is saved.",
      "hero.ctaPrimary": "Download beta",
      "hero.ctaSecondary": "View source on GitHub",
      "hero.meta": "Windows, macOS, and Linux. MIT licensed. Built with Tauri 2 and Rust.",
      "preview.tabCapture": "Capture",
      "preview.tabNotes": "Notes",
      "preview.tabSplit": "Split AI",
      "preview.detected": "Google Meet detected in browser",
      "preview.meetingTitle": "Q4 Planning Sync",
      "preview.captureMode": "System audio + Microphone",
      "preview.systemLabel": "System",
      "preview.micLabel": "Mic",
      "preview.bmKind": "Decision",
      "preview.bmText": "Ship offline Whisper preset in v0.1",
      "preview.cleanupNotice": "Temporary WAV chunks are deleted once the note saves.",
      "preview.noteHeading": "Action items",
      "preview.task1": "Publish Windows and macOS beta builds",
      "preview.task2": "Test Ollama + Local Whisper offline flow",
      "preview.task3": "Share notes to Obsidian vault",
      "preview.txHeading": "Transcript",
      "preview.speakerOther": "Other",
      "preview.speakerSelf": "You",
      "preview.lineOther": "Can we keep audio off disk once the summary is written?",
      "preview.lineSelf": "Yes, chunks are deleted right after saving Markdown.",
      "preview.chatRole": "Note generation (Chat)",
      "preview.cloudTag": "Cloud",
      "preview.sttRole": "Transcription (STT)",
      "preview.fastTag": "Fast STT",
      "preview.offlineOption": "Or run 100% offline",
      "preview.localTag": "Local",
      "privacy.title": "Temporary audio disappears when processing ends",
      "privacy.lead": "Most meeting tools store recordings in a vendor cloud or quietly pile up gigabytes of WAV files. MeetBrief treats raw audio as scratch data that is removed as soon as your Markdown note is safely written.",
      "privacy.s1Title": "Capture",
      "privacy.s1Desc": "System and mic streams save to temporary chunks under ~/.meetbrief/recordings/ while you talk.",
      "privacy.s2Title": "Transcribe & summarize",
      "privacy.s2Desc": "Chunks go strictly to the speech and chat endpoints you configured, or stay on localhost.",
      "privacy.s3Title": "Save Markdown",
      "privacy.s3Desc": "The structured summary, tasks, and transcript save locally in ~/.meetbrief/notes/.",
      "privacy.s4Title": "Wipe audio",
      "privacy.s4Desc": "Every temporary recording chunk and its session folder are deleted automatically. External imported files are never touched.",
      "privacy.f1Title": "No MeetBrief backend",
      "privacy.f1Desc": "No sign-up, no subscription, and no telemetry sent anywhere.",
      "privacy.f2Title": "Keys stay local",
      "privacy.f2Desc": "API credentials live solely in ~/.meetbrief/config.json.",
      "privacy.f3Title": "100% offline capable",
      "privacy.f3Desc": "Run Ollama or LM Studio with Local Whisper so nothing leaves your device.",
      "providers.title": "Use separate models for notes and transcription",
      "providers.lead": "17 built-in cloud and local presets let you pick the best speech engine independently from the LLM writing your summaries. Test your own combination below.",
      "providers.presetFast": "Fast cloud: OpenRouter + Groq",
      "providers.presetOffline": "100% offline: Ollama + Local Whisper",
      "providers.presetEnterprise": "Work: Anthropic + OpenAI",
      "providers.chatLabel": "Note generation (Chat)",
      "providers.sttLabel": "Transcription (STT)",
      "providers.chatEndpointLabel": "Notes",
      "providers.sttEndpointLabel": "Speech",
      "combo.modeOffline": "100% offline — nothing leaves your device",
      "combo.modeHybrid": "Hybrid (local + cloud)",
      "combo.modeCloud": "Cloud providers",
      "combo.keyNone": "No API key needed",
      "combo.keyOne": "1 API key required",
      "combo.keyTwo": "Bring your own API key(s)",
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
      "install.title": "Install or build from source",
      "install.lead": "Download the latest unsigned v0.1 beta binary from GitHub Releases, or run locally with Node.js 20+ and Rust.",
      "install.downloadBtn": "Open GitHub Releases",
      "install.unsignedNote": "Note: v0.1 beta builds are unsigned, so Windows SmartScreen or macOS Gatekeeper may ask for confirmation on first launch.",
      "install.copy": "Copy",
      "install.copied": "Copied",
      "shortcuts.title": "Keyboard shortcuts",
      "shortcuts.record": "Start / stop recording",
      "shortcuts.pause": "Pause / resume",
      "shortcuts.mute": "Mute / unmute mic",
      "shortcuts.bookmark": "Add live bookmark",
      "shortcuts.palette": "Command palette",
      "shortcuts.save": "Save settings / note",
      "footer.copy": "MIT License — Metehan Yanık",
      "footer.releases": "Releases",
      "footer.security": "Security"
    },
    tr: {
      pageTitle: "MeetBrief — Toplantı Ses Kaydı ve Markdown Not Uygulaması",
      "nav.privacy": "Gizlilik",
      "nav.providers": "Sağlayıcılar",
      "nav.install": "Kurulum",
      "hero.title": "Bilgisayarınızdan çıkmayan toplantı notları.",
      "hero.lead": "MeetBrief sistem sesini ve mikrofonunuzu birlikte kaydeder, seçtiğiniz bulut veya yerel modelle düzenli Markdown notları çıkarır ve not kaydedildikten sonra geçici ses dosyalarını cihazdan otomatik siler.",
      "hero.ctaPrimary": "Beta sürümü indir",
      "hero.ctaSecondary": "GitHub'da kaynak kodu",
      "hero.meta": "Windows, macOS ve Linux. MIT lisanslı. Tauri 2 ve Rust ile yazıldı.",
      "preview.tabCapture": "Kayıt",
      "preview.tabNotes": "Notlar",
      "preview.tabSplit": "Ayrık AI",
      "preview.detected": "Tarayıcıda Google Meet algılandı",
      "preview.meetingTitle": "Q4 Planlama Toplantısı",
      "preview.captureMode": "Sistem sesi + Mikrofon",
      "preview.systemLabel": "Sistem",
      "preview.micLabel": "Mikrofon",
      "preview.bmKind": "Karar",
      "preview.bmText": "v0.1 sürümünde yerel Whisper hazır gelsin",
      "preview.cleanupNotice": "Not kaydedilince geçici WAV dosyaları silinir.",
      "preview.noteHeading": "Aksiyon maddeleri",
      "preview.task1": "Windows ve macOS beta paketlerini yayınla",
      "preview.task2": "Ollama + Yerel Whisper çevrimdışı akışını dene",
      "preview.task3": "Notları Obsidian vault'una kopyala",
      "preview.txHeading": "Transkript",
      "preview.speakerOther": "Karşı taraf",
      "preview.speakerSelf": "Ben",
      "preview.lineOther": "Özet yazıldıktan sonra ses dosyaları diskte kalmasın.",
      "preview.lineSelf": "Evet, Markdown kaydedildiği anda siliniyor.",
      "preview.chatRole": "Not üretimi (Chat)",
      "preview.cloudTag": "Bulut",
      "preview.sttRole": "Transkripsiyon (STT)",
      "preview.fastTag": "Hızlı STT",
      "preview.offlineOption": "İsterseniz %100 çevrimdışı çalıştırın",
      "preview.localTag": "Yerel",
      "privacy.title": "İşlem bitince geçici ses dosyaları silinir",
      "privacy.lead": "Çoğu toplantı uygulaması sesi kendi sunucusuna yükler ya da diskte büyük WAV dosyaları biriktirir. MeetBrief ham sesi yalnızca not üretilene kadar geçici olarak tutar, sonra siler.",
      "privacy.s1Title": "Kayıt",
      "privacy.s1Desc": "Görüşme sürerken sistem ve mikrofon sesi ~/.meetbrief/recordings/ altında geçici parçalara yazılır.",
      "privacy.s2Title": "Transkripsiyon ve özet",
      "privacy.s2Desc": "Parçalar yalnızca seçtiğiniz ses ve chat adresine gider ya da localhost'ta kalır.",
      "privacy.s3Title": "Markdown kayıt",
      "privacy.s3Desc": "Özet, görevler ve transkript ~/.meetbrief/notes/ klasörüne düz Markdown olarak kaydedilir.",
      "privacy.s4Title": "Ses dosyalarını temizle",
      "privacy.s4Desc": "Geçici kayıt parçaları ve oturum klasörü otomatik silinir. Dışarıdan eklediğiniz ses dosyalarına dokunulmaz.",
      "privacy.f1Title": "MeetBrief sunucusu yok",
      "privacy.f1Desc": "Üyelik, abonelik veya izleme verisi gönderimi yoktur.",
      "privacy.f2Title": "Anahtarlar sizde kalır",
      "privacy.f2Desc": "API anahtarları yalnızca yerel ~/.meetbrief/config.json dosyasında durur.",
      "privacy.f3Title": "Tamamen çevrimdışı seçenek",
      "privacy.f3Desc": "Ollama veya LM Studio'yu Yerel Whisper ile eşleştirip veriyi cihaz dışına hiç çıkarmayın.",
      "providers.title": "Not ve transkripsiyon için farklı modeller seçin",
      "providers.lead": "17 hazır bulut ve yerel sağlayıcı sayesinde konuşmayı metne çeviren motoru, özeti yazan modelden bağımsız ayarlayabilirsiniz. Aşağıdan deneyebilirsiniz.",
      "providers.presetFast": "Hızlı bulut: OpenRouter + Groq",
      "providers.presetOffline": "%100 çevrimdışı: Ollama + Yerel Whisper",
      "providers.presetEnterprise": "İş: Anthropic + OpenAI",
      "providers.chatLabel": "Not üretimi (Chat)",
      "providers.sttLabel": "Transkripsiyon (STT)",
      "providers.chatEndpointLabel": "Not",
      "providers.sttEndpointLabel": "Ses",
      "combo.modeOffline": "%100 çevrimdışı — veri cihazdan çıkmaz",
      "combo.modeHybrid": "Karma (yerel + bulut)",
      "combo.modeCloud": "Bulut sağlayıcıları",
      "combo.keyNone": "API anahtarı gerekmez",
      "combo.keyOne": "1 API anahtarı gerekir",
      "combo.keyTwo": "Kendi API anahtarınızı kullanırsınız",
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
      "install.title": "İndirin veya kaynaktan çalıştırın",
      "install.lead": "Son imzasız v0.1 beta paketini GitHub Releases üzerinden indirin veya Node.js 20+ ve Rust ile yerel olarak derleyin.",
      "install.downloadBtn": "GitHub Releases sayfası",
      "install.unsignedNote": "Not: v0.1 beta paketleri imzasız olduğu için ilk açılışta Windows SmartScreen veya macOS Gatekeeper onay isteyebilir.",
      "install.copy": "Kopyala",
      "install.copied": "Kopyalandı",
      "shortcuts.title": "Klavye kısayolları",
      "shortcuts.record": "Kaydı başlat / durdur",
      "shortcuts.pause": "Duraklat / devam ettir",
      "shortcuts.mute": "Mikrofonu kapat / aç",
      "shortcuts.bookmark": "Canlı yer imi ekle",
      "shortcuts.palette": "Komut paleti",
      "shortcuts.save": "Ayarları / notu kaydet",
      "footer.copy": "MIT Lisansı — Metehan Yanık",
      "footer.releases": "Sürümler",
      "footer.security": "Güvenlik"
    }
  };

  var currentLang = document.documentElement.lang === "tr" ? "tr" : "en";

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

    updateCombinator();
  }

  // Theme toggle
  var themeBtn = document.getElementById("theme-toggle");
  if (themeBtn) {
    themeBtn.addEventListener("click", function () {
      var next = document.documentElement.dataset.theme === "light" ? "dark" : "light";
      document.documentElement.dataset.theme = next;
      try {
        localStorage.setItem("meetbrief-site-theme", next);
      } catch (e) {}
    });
  }

  // Language buttons
  document.querySelectorAll(".lang-btn").forEach(function (btn) {
    btn.addEventListener("click", function () {
      applyLanguage(btn.getAttribute("data-lang"));
    });
  });

  // Preview tabs
  document.querySelectorAll(".preview-tab").forEach(function (tab) {
    tab.addEventListener("click", function () {
      var target = tab.getAttribute("data-preview");
      document.querySelectorAll(".preview-tab").forEach(function (t) {
        var active = t === tab;
        t.classList.toggle("active", active);
        t.setAttribute("aria-selected", active ? "true" : "false");
      });
      document.querySelectorAll(".preview-panel").forEach(function (panel) {
        var match = panel.getAttribute("data-panel") === target;
        panel.classList.toggle("active", match);
        panel.hidden = !match;
      });
    });
  });

  // Interactive demo checkboxes
  function updateDemoTasks() {
    var boxes = document.querySelectorAll(".demo-tasks input[type='checkbox']");
    var checked = 0;
    boxes.forEach(function (box) {
      if (box.checked) checked += 1;
    });
    var total = boxes.length || 1;
    var countEl = document.getElementById("demo-task-count");
    var barEl = document.getElementById("demo-task-bar");
    if (countEl) countEl.textContent = checked + "/" + total;
    if (barEl) barEl.style.width = Math.round((checked / total) * 100) + "%";
  }

  document.querySelectorAll(".demo-tasks input[type='checkbox']").forEach(function (box) {
    box.addEventListener("change", updateDemoTasks);
  });

  // Split AI Provider combinator
  var chatSelect = document.getElementById("chat-provider-select");
  var sttSelect = document.getElementById("stt-provider-select");

  function updateCombinator() {
    if (!chatSelect || !sttSelect) return;
    var chatId = chatSelect.value;
    var sttId = sttSelect.value;
    var chat = PROVIDERS[chatId] || PROVIDERS.openrouter;
    var stt = PROVIDERS[sttId] || PROVIDERS.groq;
    var dict = I18N[currentLang];

    var output = document.getElementById("combinator-output");
    var modeEl = document.getElementById("combo-mode");
    var keyEl = document.getElementById("combo-key-note");
    var chatUrlEl = document.getElementById("combo-chat-url");
    var sttUrlEl = document.getElementById("combo-stt-url");

    var bothLocal = chat.local && stt.local;
    var oneLocal = chat.local !== stt.local;

    if (output) output.classList.toggle("is-offline", bothLocal);
    if (modeEl) {
      modeEl.textContent = bothLocal
        ? dict["combo.modeOffline"]
        : oneLocal
          ? dict["combo.modeHybrid"]
          : dict["combo.modeCloud"];
    }
    if (keyEl) {
      keyEl.textContent = bothLocal
        ? dict["combo.keyNone"]
        : oneLocal
          ? dict["combo.keyOne"]
          : dict["combo.keyTwo"];
    }
    if (chatUrlEl) chatUrlEl.textContent = chat.url;
    if (sttUrlEl) sttUrlEl.textContent = stt.url;
  }

  var PRESETS = {
    fast: { chat: "openrouter", stt: "groq" },
    offline: { chat: "ollama", stt: "local-whisper" },
    enterprise: { chat: "anthropic", stt: "openai" }
  };

  function syncPresetHighlight() {
    if (!chatSelect || !sttSelect) return;
    document.querySelectorAll(".preset-btn").forEach(function (btn) {
      var p = PRESETS[btn.getAttribute("data-preset")];
      btn.classList.toggle("active", Boolean(p && p.chat === chatSelect.value && p.stt === sttSelect.value));
    });
  }

  document.querySelectorAll(".preset-btn").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var p = PRESETS[btn.getAttribute("data-preset")];
      if (!p || !chatSelect || !sttSelect) return;
      chatSelect.value = p.chat;
      sttSelect.value = p.stt;
      syncPresetHighlight();
      updateCombinator();
    });
  });

  if (chatSelect) {
    chatSelect.addEventListener("change", function () {
      syncPresetHighlight();
      updateCombinator();
    });
  }
  if (sttSelect) {
    sttSelect.addEventListener("change", function () {
      syncPresetHighlight();
      updateCombinator();
    });
  }

  // Copy install command button
  var copyBtn = document.getElementById("copy-cmd-btn");
  var cmdEl = document.getElementById("install-commands");
  if (copyBtn && cmdEl) {
    copyBtn.addEventListener("click", function () {
      var text = cmdEl.textContent || "";
      if (!navigator.clipboard) return;
      navigator.clipboard.writeText(text).then(function () {
        var dict = I18N[currentLang];
        copyBtn.textContent = dict["install.copied"];
        window.setTimeout(function () {
          copyBtn.textContent = I18N[currentLang]["install.copy"];
        }, 1800);
      });
    });
  }

  // Initialize language & widgets
  applyLanguage(currentLang);
  updateDemoTasks();
  syncPresetHighlight();
})();
