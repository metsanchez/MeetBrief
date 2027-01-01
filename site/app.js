(function () {
  "use strict";

  var detectedRepo = "metsanchez/MeetBrief";
  var fallbackRepo = "metsanchez/meetbrief";

  var PROVIDERS = {
    openrouter: { url: "https://openrouter.ai/api/v1", chatModel: "auto-fetched-from-provider", sttModel: "", local: false },
    openai: { url: "https://api.openai.com/v1", chatModel: "auto-fetched-from-provider", sttModel: "auto-fetched-from-provider", local: false },
    anthropic: { url: "https://api.anthropic.com", chatModel: "auto-fetched-from-provider", sttModel: "", local: false },
    gemini: { url: "https://generativelanguage.googleapis.com/v1beta/openai", chatModel: "auto-fetched-from-provider", sttModel: "auto-fetched-from-provider", local: false },
    groq: { url: "https://api.groq.com/openai/v1", chatModel: "auto-fetched-from-provider", sttModel: "auto-fetched-from-provider", local: false },
    elevenlabs: { url: "https://api.elevenlabs.io/v1", chatModel: "", sttModel: "auto-fetched-from-provider", local: false },
    deepgram: { url: "https://api.deepgram.com/v1", chatModel: "", sttModel: "auto-fetched-from-provider", local: false },
    assemblyai: { url: "https://api.assemblyai.com/v2", chatModel: "", sttModel: "auto-fetched-from-provider", local: false },
    fireworks: { url: "https://api.fireworks.ai/inference/v1", chatModel: "auto-fetched-from-provider", sttModel: "auto-fetched-from-provider", local: false },
    deepseek: { url: "https://api.deepseek.com/v1", chatModel: "auto-fetched-from-provider", sttModel: "", local: false },
    mistral: { url: "https://api.mistral.ai/v1", chatModel: "auto-fetched-from-provider", sttModel: "auto-fetched-from-provider", local: false },
    together: { url: "https://api.together.xyz/v1", chatModel: "auto-fetched-from-provider", sttModel: "auto-fetched-from-provider", local: false },
    xai: { url: "https://api.x.ai/v1", chatModel: "auto-fetched-from-provider", sttModel: "", local: false },
    "azure-openai": { url: "https://<resource>.openai.azure.com/openai/deployments/<name>", chatModel: "<your-deployment>", sttModel: "<your-stt-deployment>", local: false },
    ollama: { url: "http://localhost:11434/v1", chatModel: "auto-detected-model", sttModel: "", local: true },
    "lm-studio": { url: "http://localhost:1234/v1", chatModel: "auto-detected-model", sttModel: "", local: true },
    "llama-cpp": { url: "http://localhost:9931/v1", chatModel: "auto-detected-model", sttModel: "", local: true },
    jan: { url: "http://localhost:1337/v1", chatModel: "auto-detected-model", sttModel: "", local: true },
    "local-whisper": { url: "http://localhost:8000/v1", chatModel: "", sttModel: "auto-detected-model", local: true },
    "custom-openai": { url: "https://your-gateway.example/v1", chatModel: "<your-model>", sttModel: "<your-stt-model>", local: false }
  };

  var OPTION_LABELS = {
    en: {
      "chat.ollama": "Ollama (Local · any installed model)",
      "chat.lm-studio": "LM Studio (Local · any loaded model)",
      "chat.llama-cpp": "llama.cpp Server (Local · any GGUF model)",
      "chat.jan": "Jan Local AI (Local · any local model)",
      "chat.openrouter": "OpenRouter (200+ models · auto-fetched)",
      "chat.openai": "OpenAI (any model · auto-fetched)",
      "chat.anthropic": "Anthropic (any Claude model · auto-fetched)",
      "chat.gemini": "Google Gemini (any Gemini model · auto-fetched)",
      "chat.groq": "Groq (any model · auto-fetched)",
      "chat.deepseek": "DeepSeek (any model · auto-fetched)",
      "chat.mistral": "Mistral AI (any model · auto-fetched)",
      "chat.fireworks": "Fireworks AI (any model · auto-fetched)",
      "chat.together": "Together AI (any model · auto-fetched)",
      "chat.xai": "xAI (any Grok model · auto-fetched)",
      "chat.azure-openai": "Azure OpenAI (any deployment)",
      "chat.custom-openai": "Custom (OpenAI-compatible · any model)",
      "stt.local-whisper": "Local Whisper / Speaches (any Whisper model)",
      "stt.elevenlabs": "ElevenLabs Scribe (auto-fetched)",
      "stt.deepgram": "Deepgram Nova-3 (auto-fetched)",
      "stt.assemblyai": "AssemblyAI Universal (auto-fetched)",
      "stt.mistral": "Mistral Voxtral (auto-fetched)",
      "stt.fireworks": "Fireworks Whisper (auto-fetched)",
      "stt.groq": "Groq (Whisper · auto-fetched)",
      "stt.openai": "OpenAI (STT · auto-fetched)",
      "stt.gemini": "Google Gemini (Audio · auto-fetched)",
      "stt.together": "Together AI (Whisper · auto-fetched)",
      "stt.azure-openai": "Azure OpenAI (any STT deployment)",
      "stt.custom-openai": "Custom STT Endpoint (any model)"
    },
    tr: {
      "chat.ollama": "Ollama (Yerel · kurulu herhangi bir model)",
      "chat.lm-studio": "LM Studio (Yerel · yüklü herhangi bir model)",
      "chat.llama-cpp": "llama.cpp Sunucusu (Yerel · herhangi bir GGUF)",
      "chat.jan": "Jan Local AI (Yerel · herhangi bir model)",
      "chat.openrouter": "OpenRouter (200+ model · canlı çekilir)",
      "chat.openai": "OpenAI (herhangi bir model · canlı çekilir)",
      "chat.anthropic": "Anthropic (herhangi bir Claude · canlı çekilir)",
      "chat.gemini": "Google Gemini (herhangi bir Gemini · canlı çekilir)",
      "chat.groq": "Groq (herhangi bir model · canlı çekilir)",
      "chat.deepseek": "DeepSeek (herhangi bir model · canlı çekilir)",
      "chat.mistral": "Mistral AI (herhangi bir model · canlı çekilir)",
      "chat.fireworks": "Fireworks AI (herhangi bir model · canlı çekilir)",
      "chat.together": "Together AI (herhangi bir model · canlı çekilir)",
      "chat.xai": "xAI (herhangi bir Grok · canlı çekilir)",
      "chat.azure-openai": "Azure OpenAI (herhangi bir dağıtım)",
      "chat.custom-openai": "Özel (OpenAI uyumlu · herhangi bir model)",
      "stt.local-whisper": "Yerel Whisper / Speaches (herhangi bir Whisper)",
      "stt.elevenlabs": "ElevenLabs Scribe (canlı çekilir)",
      "stt.deepgram": "Deepgram Nova-3 (canlı çekilir)",
      "stt.assemblyai": "AssemblyAI Universal (canlı çekilir)",
      "stt.mistral": "Mistral Voxtral (canlı çekilir)",
      "stt.fireworks": "Fireworks Whisper (canlı çekilir)",
      "stt.groq": "Groq (Whisper · canlı çekilir)",
      "stt.openai": "OpenAI (STT · canlı çekilir)",
      "stt.gemini": "Google Gemini (Ses · canlı çekilir)",
      "stt.together": "Together AI (Whisper · canlı çekilir)",
      "stt.azure-openai": "Azure OpenAI (herhangi bir STT)",
      "stt.custom-openai": "Özel STT Adresi (herhangi bir model)"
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
      exec: "Özet\nYeni bileşik indeksle ödeme p95 gecikmesi 420 ms seviyesinden 165 ms seviyesine düşüyor; geçiş Perşembe 07:00 bakım penceresinde yapılacak.\n\nSonraki adım\niOS 18 Safari taşmasını düzelt ve Cuma dondurması öncesi deneme yük testini onayla.",
      slack: "*Q4 Ödeme ve Gecikme İncelemesi*\n• Bileşik indeks deneme ortamında p95 gecikmesini 420 ms'den 165 ms'ye indirdi\n• Geçiş zamanı: Perşembe 07:00 bakım penceresi\n• Aksiyonlar: iOS 18 Safari yaması + deneme yük testi onayı",
      email: "Konu: Q4 Ödeme ve Gecikme İncelemesi Özeti\n\nMerhaba,\n\nÖdeme sorgu indeksini Perşembe bakım penceresinde canlıya alma kararı aldık (deneme ortamında p95: 165 ms). Cuma dondurması öncesi iOS 18 Safari düzeltmesi ve yük testi onayı tamamlanacak.\n\nSelamlar,"
    }
  };

  var TRANSFORM_SHOWCASE = {
    en: {
      slack: {
        file: "slack-update.txt",
        body:
          "*Q4 Checkout & Latency Review*\n" +
          "• Summary: Composite index cuts checkout p95 from 420 ms to 165 ms in staging.\n" +
          "• Decision: Ship the zero-downtime index during Thursday 07:00 maintenance.\n" +
          "☑ Mert — benchmark the composite index on staging\n" +
          "☐ Selin — fix iOS 18 Safari address autocomplete clipping by Tuesday\n" +
          "☐ Elif — sign off the staging load-test report by Wednesday"
      },
      jira: {
        file: "jira-linear-ticket.md",
        body:
          "## Benchmark the composite index on staging\n" +
          "**Priority:** High\n" +
          "**Assignee:** Mert\n" +
          "**Due:** Not specified\n" +
          "Staging already measured 165 ms p95 after the composite index. Confirm that result before the Thursday window.\n" +
          "Acceptance criteria:\n" +
          "- [x] Staging p95 stays under 180 ms at 2x load\n\n" +
          "## Fix iOS 18 Safari address clipping\n" +
          "**Priority:** High\n" +
          "**Assignee:** Selin\n" +
          "**Due:** Tuesday\n" +
          "The iOS 18 Safari address dropdown still clips on a 375 px viewport.\n" +
          "Acceptance criteria:\n" +
          "- [ ] Address field stays fully visible at 375 px\n\n" +
          "## Sign off the staging load-test report\n" +
          "**Priority:** Medium\n" +
          "**Assignee:** Elif\n" +
          "**Due:** Wednesday\n" +
          "Payments still owe the staging load-test sign-off before Friday freeze.\n" +
          "Acceptance criteria:\n" +
          "- [ ] Payments sign-off is attached to the release note"
      },
      email: {
        file: "follow-up-email.txt",
        body:
          "Subject: Q4 Checkout & Latency Review — follow-up\n\n" +
          "Hi team,\n\n" +
          "We agreed checkout p95 should stay at the 165 ms staging result. The composite index ships during Thursday 07:00 maintenance, with no planned downtime.\n\n" +
          "Decisions:\n" +
          "- Ship the zero-downtime index during Thursday 07:00 maintenance\n\n" +
          "Action items:\n" +
          "- Benchmark the composite index on staging — Mert — Not specified\n" +
          "- Fix iOS 18 Safari address clipping — Selin — Tuesday\n" +
          "- Sign off the staging load-test report — Elif — Wednesday\n\n" +
          "Thanks"
      },
      exec: {
        file: "executive-brief.md",
        body:
          "Outcome: Checkout p95 is verified at 165 ms and cleared for Thursday 07:00 with no planned downtime.\n" +
          "- Decision: ship the composite index during Thursday 07:00 maintenance.\n" +
          "- Risk: iOS 18 Safari clipping is still open (Selin, Tuesday).\n" +
          "- Risk: payments load-test sign-off is due before Friday freeze (Elif).\n" +
          "- Ask: none; engineering and payments are aligned on the window."
      },
      keys: {
        file: "key-takeaways.md",
        body:
          "- Staging p95 fell from 420 ms to 165 ms after the composite index.\n" +
          "- Thursday 07:00 is the locked rollout window.\n" +
          "- iOS 18 Safari clipping is the remaining mobile blocker.\n" +
          "- Payments still owe the staging load-test sign-off.\n" +
          "- Friday freeze still depends on the Safari address-field fix.\n\n" +
          "Owners:\n" +
          "- Mert — benchmark the composite index on staging\n" +
          "- Selin — fix iOS 18 Safari address clipping by Tuesday\n" +
          "- Elif — sign off the staging load-test report by Wednesday"
      },
      detail: {
        file: "detailed-breakdown.md",
        body:
          "## Composite checkout index\n" +
          "Rationale: Peak traffic pushed checkout p95 to 420 ms because the lookup path lacked a composite index.\n" +
          "Options weighed: A hotfix versus waiting for the Thursday window.\n" +
          "Numbers: Staging under 2x load measured 165 ms after the migration.\n" +
          "Dependencies and risks: Payments sign-off and the Thursday 07:00 change window are required. iOS 18 Safari clipping is still open.\n\n" +
          "## Open questions\n" +
          "Confirm the iOS 18 Safari dropdown on a 375 px viewport before Friday freeze.\n\n" +
          "Actions:\n" +
          "- [x] Benchmark the composite index on staging — Mert\n" +
          "- [ ] Fix iOS 18 Safari address clipping — Selin — Tuesday\n" +
          "- [ ] Sign off the staging load-test report — Elif — Wednesday"
      },
      client: {
        file: "client-recap.txt",
        body:
          "Shared goal: Drop checkout p95 from 420 ms to 165 ms with no customer downtime.\n\n" +
          "Decisions:\n" +
          "- Ship the change during Thursday 07:00 maintenance.\n\n" +
          "Work and dates:\n" +
          "- Tuesday: finish the mobile Safari checkout address field.\n" +
          "- Wednesday: complete payments sign-off before Friday freeze."
      },
      en: {
        file: "q4-checkout-review.en.md",
        body:
          "# Q4 Checkout & Latency Review\n\n" +
          "Participants: Elif, Mert, Selin · Duration: 38 min · Date: 2026-12-28\n\n" +
          "> [!summary] Executive Summary\n" +
          "> Composite index cuts checkout p95 from 420 ms to 165 ms. Rollout locked for Thursday 07:00.\n\n" +
          "> [!success] Key Decisions\n" +
          "> - Deploy the zero-downtime composite index during Thursday 07:00 maintenance.\n\n" +
          "> [!todo] Action Items\n" +
          "> - [ ] Fix iOS 18 Safari address clipping · Selin (Tuesday)\n" +
          "> - [ ] Sign off staging load-test report · Elif (Wednesday)"
      },
      tr: {
        file: "q4-odeme-incelemesi.tr.md",
        body:
          "# Q4 Ödeme ve Gecikme İncelemesi\n\n" +
          "Katılımcılar: Elif, Mert, Selin · Süre: 38 dk · Tarih: 2026-12-28\n\n" +
          "> [!summary] Yönetici Özeti\n" +
          "> Bileşik indeks ödeme p95 gecikmesini 420 ms'den 165 ms'ye indirdi. Geçiş Perşembe 07:00'ye alındı.\n\n" +
          "> [!success] Önemli Kararlar\n" +
          "> - Perşembe 07:00 bakımında kesintisiz bileşik indeks geçişi yapılacak.\n\n" +
          "> [!todo] Aksiyon Maddeleri\n" +
          "> - [ ] iOS 18 Safari adres taşmasını düzelt · Selin (Salı)\n" +
          "> - [ ] Deneme yük testi raporunu onayla · Elif (Çarşamba)"
      },
      markdown: {
        file: "2026-12-28_q4-checkout-review.md",
        body:
          "---\n" +
          "tags: [\"planning\", \"checkout\", \"performance\"]\n" +
          "type: planning\n" +
          "date: 2026-12-28\n" +
          "---\n\n" +
          "# Q4 Checkout & Latency Review\n\n" +
          "> [!summary] Executive Summary\n" +
          "> Composite index cuts checkout p95 from 420 ms to 165 ms. Rollout locked for Thursday 07:00.\n\n" +
          "> [!success] Key Decisions\n" +
          "> - Deploy zero-downtime composite index during Thursday 07:00 maintenance.\n\n" +
          "> [!todo] Action Items\n" +
          "> - [x] Benchmark composite index on staging · @Mert\n" +
          "> - [ ] Fix iOS 18 mobile Safari autocomplete clipping · @Selin *(Due: Tue)*\n" +
          "> - [ ] Sign off staging load-test report · @Elif *(Due: Wed)*"
      }
    },
    tr: {
      slack: {
        file: "slack-ozeti.txt",
        body:
          "*Q4 Ödeme ve Gecikme İncelemesi*\n" +
          "• Özet: Bileşik indeks deneme ortamında p95 gecikmesini 420 ms'den 165 ms'ye indirdi.\n" +
          "• Karar: Bileşik indeks Perşembe 07:00 bakımında kesintisiz canlıya alınacak.\n" +
          "☑ Mert — deneme ortamında bileşik indeksi ölç\n" +
          "☐ Selin — iOS 18 Safari adres tamamlama taşmasını Salı'ya kadar düzelt\n" +
          "☐ Elif — deneme yük testi raporunu Çarşamba'ya kadar onayla"
      },
      jira: {
        file: "jira-linear-kaydi.md",
        body:
          "## Deneme ortamında bileşik indeksi ölç\n" +
          "**Öncelik:** Yüksek\n" +
          "**Sorumlu:** Mert\n" +
          "**Vade:** Belirtilmedi\n" +
          "Bileşik indeks sonrası deneme ortamında p95 165 ms ölçüldü. Perşembe penceresinden önce bu sonucu doğrula.\n" +
          "Kabul kriterleri:\n" +
          "- [x] 2x yükte deneme p95 180 ms altında kalsın\n\n" +
          "## iOS 18 Safari adres taşmasını düzelt\n" +
          "**Öncelik:** Yüksek\n" +
          "**Sorumlu:** Selin\n" +
          "**Vade:** Salı\n" +
          "iOS 18 Safari adres menüsü 375 px genişlikte hala taşıyor.\n" +
          "Kabul kriterleri:\n" +
          "- [ ] Adres alanı 375 px genişlikte tam görünsün\n\n" +
          "## Deneme yük testi raporunu onayla\n" +
          "**Öncelik:** Orta\n" +
          "**Sorumlu:** Elif\n" +
          "**Vade:** Çarşamba\n" +
          "Cuma dondurmasından önce ödeme ekibinin deneme yük testi onayı bekleniyor.\n" +
          "Kabul kriterleri:\n" +
          "- [ ] Ödeme onayı yayın notuna eklensin"
      },
      email: {
        file: "takip-epostasi.txt",
        body:
          "Konu: Q4 Ödeme ve Gecikme İncelemesi — takip\n\n" +
          "Merhaba,\n\n" +
          "Ödeme p95 değerinin deneme ortamındaki 165 ms sonucunda kalması konuşuldu. Bileşik indeks Perşembe 07:00 bakımında, planlı kesinti olmadan canlıya alınacak.\n\n" +
          "Kararlar:\n" +
          "- Bileşik indeks Perşembe 07:00 bakımında kesintisiz canlıya alınacak\n\n" +
          "Aksiyonlar:\n" +
          "- Deneme ortamında bileşik indeksi ölç — Mert — Belirtilmedi\n" +
          "- iOS 18 Safari adres taşmasını düzelt — Selin — Salı\n" +
          "- Deneme yük testi raporunu onayla — Elif — Çarşamba\n\n" +
          "İyi çalışmalar"
      },
      exec: {
        file: "yonetici-ozeti.md",
        body:
          "Sonuç: Ödeme p95 değeri 165 ms olarak doğrulandı; Perşembe 07:00 için planlı kesinti yok.\n" +
          "- Karar: bileşik indeks Perşembe 07:00 bakımında canlıya alınacak.\n" +
          "- Risk: iOS 18 Safari taşması hala açık (Selin, Salı).\n" +
          "- Risk: Cuma dondurması öncesi ödeme yük testi onayı (Elif).\n" +
          "- Ek istek yok; mühendislik ve ödeme ekipleri bu pencerede anlaştı."
      },
      keys: {
        file: "onemli-noktalar.md",
        body:
          "- Bileşik indeks sonrası deneme p95 420 ms'den 165 ms'ye indi.\n" +
          "- Canlıya alma penceresi Perşembe 07:00 olarak netleşti.\n" +
          "- iOS 18 Safari taşması kalan mobil engel.\n" +
          "- Ödeme ekibinin deneme yük testi onayı hala bekleniyor.\n" +
          "- Cuma dondurması Safari adres alanı düzeltmesine bağlı.\n\n" +
          "Sorumlular:\n" +
          "- Mert — deneme ortamında bileşik indeksi ölç\n" +
          "- Selin — iOS 18 Safari adres taşmasını Salı'ya kadar düzelt\n" +
          "- Elif — deneme yük testi raporunu Çarşamba'ya kadar onayla"
      },
      detail: {
        file: "detayli-analiz.md",
        body:
          "## Bileşik ödeme indeksi\n" +
          "Gerekçe: Yoğun trafikte arama yolu bileşik indeks taşımadığı için ödeme p95 değeri 420 ms'ye çıktı.\n" +
          "Seçenekler: Acil yama veya Perşembe penceresi.\n" +
          "Sayılar: 2x yük altında deneme ortamında 165 ms ölçüldü.\n" +
          "Bağımlılıklar ve riskler: Ödeme onayı ve Perşembe 07:00 değişiklik penceresi gerekli. iOS 18 Safari taşması hala açık.\n\n" +
          "## Açık sorular\n" +
          "Cuma dondurmasından önce iOS 18 Safari menüsünü 375 px genişlikte doğrula.\n\n" +
          "Aksiyonlar:\n" +
          "- [x] Deneme ortamında bileşik indeksi ölç — Mert\n" +
          "- [ ] iOS 18 Safari adres taşmasını düzelt — Selin — Salı\n" +
          "- [ ] Deneme yük testi raporunu onayla — Elif — Çarşamba"
      },
      client: {
        file: "musteri-ozeti.txt",
        body:
          "Ortak hedef: Ödeme p95 değerini 420 ms'den 165 ms'ye indirmek; müşteri tarafında kesinti olmayacak.\n\n" +
          "Kararlar:\n" +
          "- Değişiklik Perşembe 07:00 bakımında uygulanacak.\n\n" +
          "İşler ve tarihler:\n" +
          "- Salı: mobil Safari ödeme adres alanını tamamla.\n" +
          "- Çarşamba: Cuma dondurması öncesi ödeme onayını bitir."
      },
      en: {
        file: "q4-checkout-review.en.md",
        body:
          "# Q4 Checkout & Latency Review\n\n" +
          "Participants: Elif, Mert, Selin · Duration: 38 min · Date: 2026-12-28\n\n" +
          "> [!summary] Executive Summary\n" +
          "> Composite index cuts checkout p95 from 420 ms to 165 ms. Rollout locked for Thursday 07:00.\n\n" +
          "> [!success] Key Decisions\n" +
          "> - Deploy the zero-downtime composite index during Thursday 07:00 maintenance.\n\n" +
          "> [!todo] Action Items\n" +
          "> - [ ] Fix iOS 18 Safari address clipping · Selin (Tuesday)\n" +
          "> - [ ] Sign off staging load-test report · Elif (Wednesday)"
      },
      tr: {
        file: "q4-odeme-incelemesi.tr.md",
        body:
          "# Q4 Ödeme ve Gecikme İncelemesi\n\n" +
          "Katılımcılar: Elif, Mert, Selin · Süre: 38 dk · Tarih: 2026-12-28\n\n" +
          "> [!summary] Yönetici Özeti\n" +
          "> Bileşik indeks ödeme p95 gecikmesini 420 ms'den 165 ms'ye indirdi. Geçiş Perşembe 07:00'ye alındı.\n\n" +
          "> [!success] Önemli Kararlar\n" +
          "> - Perşembe 07:00 bakımında kesintisiz bileşik indeks geçişi yapılacak.\n\n" +
          "> [!todo] Aksiyon Maddeleri\n" +
          "> - [ ] iOS 18 Safari adres taşmasını düzelt · Selin (Salı)\n" +
          "> - [ ] Deneme yük testi raporunu onayla · Elif (Çarşamba)"
      },
      markdown: {
        file: "2026-12-28_q4-odeme-incelemesi.md",
        body:
          "---\n" +
          "tags: [\"planlama\", \"odeme\", \"performans\"]\n" +
          "type: planning\n" +
          "date: 2026-12-28\n" +
          "---\n\n" +
          "# Q4 Ödeme ve Gecikme İncelemesi\n\n" +
          "> [!summary] Yönetici Özeti\n" +
          "> Bileşik indeks ödeme p95 gecikmesini 420 ms'den 165 ms'ye indirdi. Geçiş Perşembe 07:00 için planlandı.\n\n" +
          "> [!success] Önemli Kararlar\n" +
          "> - Perşembe 07:00 bakım penceresinde kesintisiz bileşik indeks geçişi yapılacak.\n\n" +
          "> [!todo] Aksiyon Maddeleri\n" +
          "> - [x] Deneme ortamında bileşik indeksi ölç · @Mert\n" +
          "> - [ ] iOS 18 mobil Safari adres taşmasını düzelt · @Selin *(Termin: Salı)*\n" +
          "> - [ ] Deneme yük testi raporunu onayla · @Elif *(Termin: Çarşamba)*"
      }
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
      pageTitle: "MeetBrief · Meeting notes on your computer",
      metaDescription: "Open-source MIT desktop app. Records the meeting on your computer with no bot joining the call, turns it into notes with the AI you choose, and deletes the audio afterwards.",
      "aria.primaryNav": "Primary navigation",
      "aria.mobileNav": "Mobile navigation",
      "aria.language": "Language",
      "aria.toggleTheme": "Toggle color theme",
      "aria.toggleMenu": "Toggle navigation menu",
      "aria.specs": "Core specifications",
      "aria.preview": "Interactive workflow preview",
      "aria.appScreens": "App screens",
      "aria.bookmarks": "Live bookmarks",
      "aria.rightPane": "Right panel view",
      "aria.gallery": "Inside the desktop app",
      "aria.transformTabs": "Output format",
      "aria.presets": "Recommended setups",
      "aria.compareTable": "Product comparison",
      "aria.osTabs": "Operating system",
      "nav.skip": "Skip to content",
      "nav.app": "App",
      "nav.transforms": "Transforms",
      "nav.privacy": "Privacy",
      "nav.providers": "Providers",
      "nav.downloads": "Downloads",
      "nav.compare": "Compare",
      "hero.title": "Record the meeting on your computer. Zero audio left on disk.",
      "hero.lead": "No bot joins the call. Record on your computer, write notes with the AI you choose, and the audio is gone when the note saves.",
      "hero.ctaPrimary": "Download v0.2.2",
      "hero.ctaDemo": "See the app layout",
      "hero.ctaDemoStop": "See the app layout",
      "hero.specRoutingLabel": "No bot",
      "hero.specRoutingVal": "Records on your computer",
      "hero.specAudioLabel": "Your AI",
      "hero.specAudioVal": "Notes from the model you pick",
      "hero.specCaptureLabel": "Afterwards",
      "hero.specCaptureVal": "Temporary audio is deleted",
      "hero.meta": "Windows, macOS, and Linux. 100% MIT licensed. Full EN & TR desktop UI built with Tauri 2 and Rust.",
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
      "preview.noteHeading": "Action Items",
      "preview.task1": "Roll out p95 checkout query index before Friday freeze",
      "preview.task2": "Fix mobile Safari address autocomplete clipping on iOS 18",
      "preview.task3": "Sign off staging load-test report with payments team",
      "preview.txHeading": "Transcript",
      "preview.aiHeading": "AI Reformat",
      "preview.speakerOther": "Other",
      "preview.speakerSelf": "You",
      "preview.lineOther": "Checkout p95 climbed to 420 ms during peak traffic yesterday.",
      "preview.lineSelf": "The composite index cut it to 165 ms in staging. Ready for Thursday.",
      "preview.lineClip": "Can we also land the mobile Safari address dropdown fix before Friday freeze?",
      "preview.lineOwners": "Yes. Selin is patching it Tuesday and Elif will sign off staging load tests Wednesday.",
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
      "gallery.lead": "Actual screenshots from the Tauri 2 + Rust desktop app in English and Turkish: local meeting detection, structured Markdown notes with callouts and tasks, and automatic localhost Ollama + Whisper discovery.",
      "gallery.tabCapture": "Capture Studio",
      "gallery.tabNotes": "Markdown Notes",
      "gallery.tabSettings": "Local AI Discovery",
      "gallery.altCapture": "MeetBrief desktop Capture Studio in English showing offline local mode ready, Google Meet detected banner, template selector, and recent notes.",
      "gallery.altNotes": "MeetBrief desktop Note Detail view in English displaying structured Markdown callouts, task progress bar, pinning, split view, and export actions.",
      "gallery.altSettings": "MeetBrief desktop Settings screen in English showing automatic local server discovery for Ollama and Local Whisper with running models.",
      "gallery.capCapture": "Capture Studio detects active calls, lets you pick a meeting template, and runs in offline local mode with zero cloud setup.",
      "gallery.capNotes": "Structured Markdown notes render Obsidian callouts, interactive task checkboxes, split-view transcripts, 9 AI transforms, and 8 export formats.",
      "gallery.capSettings": "One-click local server discovery probes Ollama (no OLLAMA_ORIGINS=* hack), LM Studio, llama.cpp, Jan, and Local Whisper directly over localhost.",
      "transforms.title": "One meeting, ready to paste everywhere",
      "transforms.lead": "Each transform starts with the deliverable itself. Slack gets channel mrkdwn, Jira gets one Markdown card per action, email gets a plain-text subject and dashed lines. The same note can also become a brief, a recap, a translation, or the Obsidian Markdown file you keep.",
      "transforms.sourceTitle": "Q4 Checkout & Latency Review",
      "transforms.sourceMeta": "38 min · 3 decisions · 3 action items",
      "transforms.sourceDesc": "Pick a target below. The frame shows the paste-ready deliverable, starting with the first line that target expects.",
      "transforms.tabSlack": "Slack / Teams",
      "transforms.tabJira": "Jira / Linear",
      "transforms.tabEmail": "Follow-up Email",
      "transforms.tabExec": "Executive Brief",
      "transforms.tabKeys": "Key Takeaways",
      "transforms.tabDetail": "Detailed Breakdown",
      "transforms.tabClient": "Client Recap",
      "transforms.tabEn": "Translate to EN",
      "transforms.tabTr": "Translate to TR",
      "transforms.tabMarkdown": "Obsidian Markdown",
      "transforms.tplStripLabel": "9 built-in templates:",
      "tpl.detailed": "Detailed Notes",
      "tpl.keypoints": "Key Points",
      "tpl.client": "Client Call",
      "tpl.tech": "Tech Review",
      "tpl.standup": "Standup",
      "tpl.planning": "Planning",
      "tpl.retro": "Retrospective",
      "tpl.oneonone": "1:1",
      "tpl.general": "General",
      "tpl.custom": "+ Custom",
      "aria.showcase": "Interactive MeetBrief desktop app",
      "aria.showcaseNav": "Desktop app views",
      "showcase.title": "Click through a working replica of the desktop app",
      "showcase.lead": "Try Capture, Notes, AI Assistant, Tasks, and Settings. This is a clickable HTML replica of the desktop layout. Install the app when you want the real recorder.",
      "showcase.railLocal": "Local",
      "showcase.aiTransforms": "One-Click Transforms",
      "showcase.aiSlackDesc": "Channel-ready mrkdwn update",
      "showcase.aiJiraDesc": "Issue cards with acceptance criteria",
      "showcase.aiEmailDesc": "Subject, recap, and owners",
      "showcase.aiExecDesc": "BLUF summary in five bullets",
      "showcase.aiKeysDesc": "60-second TL;DR plus owners",
      "showcase.aiDetailDesc": "Rationale, trade-offs, dependencies",
      "showcase.aiClientDesc": "External-safe partner summary",
      "showcase.aiEnDesc": "Full note in professional English",
      "showcase.aiTrDesc": "Full note in natural Turkish",
      "showcase.modelLabel": "Chat model",
      "showcase.sttModelLabel": "Transcription model",
      "showcase.offlineStatus": "Local mode · 0 B audio retained",
      "showcase.navCapture": "Capture",
      "showcase.navNotes": "Notes",
      "showcase.navAi": "AI Assistant",
      "showcase.navTasks": "Tasks",
      "showcase.navSettings": "Settings",
      "showcase.captureDetected": "Google Meet detected — would you like to start recording?",
      "showcase.detectStart": "Start Recording",
      "showcase.meetingTitleField": "Meeting title (optional)",
      "showcase.tplLabel": "Template",
      "showcase.capIdle": "Template: General · system audio + mic ready",
      "showcase.capLive": "Recording · system audio + mic",
      "showcase.capPaused": "Paused · system audio + mic held",
      "showcase.capStart": "Start Recording",
      "showcase.capStop": "Stop Recording",
      "showcase.capBookmark": "Drop bookmark",
      "showcase.importAudio": "Import Audio File",
      "showcase.consent": "Inform participants before recording in compliance with GDPR, KVKK, and local consent laws.",
      "showcase.openTasksChip": "3 open tasks",
      "showcase.recordingPill": "Recording",
      "showcase.cancelRecording": "Cancel Recording",
      "showcase.cancelConfirm": "Are you sure? Recording will be deleted",
      "showcase.micMuted": "Mic Muted",
      "showcase.systemAudio": "System Audio",
      "showcase.microphone": "Microphone",
      "showcase.micOn": "Mic On",
      "showcase.stopRecording": "Stop Recording",
      "showcase.weeklySync": "Weekly Infra Sync",
      "showcase.taskChip": "Q4 Checkout",
      "showcase.durationChip": "38 min",
      "showcase.recordModeMeeting": "Meeting Mode",
      "showcase.recordModeMicOnly": "Microphone Only",
      "showcase.defaultMic": "Default Microphone",
      "showcase.txModeBackground": "Background (Fast)",
      "showcase.txModeClassic": "Classic",
      "showcase.singlePane": "Single Pane",
      "showcase.liveBookmarks": "Live Bookmarks",
      "showcase.bmPlaceholder": "Type a quick note and press Enter…",
      "showcase.bmAdd": "Add",
      "showcase.back": "Back",
      "showcase.pinned": "Pinned",
      "showcase.splitView": "Split View",
      "showcase.copy": "Copy",
      "showcase.export": "Export",
      "showcase.tasksCompleted": "tasks completed",
      "showcase.topics": "Topics",
      "showcase.topic1": "1. Composite checkout index & p95 latency",
      "showcase.topic1Body": "Missing composite indexing caused lock contention during peak traffic. Staging benchmarks confirmed 165 ms p95 under 2x load.",
      "showcase.decisionClip": "Keep the iOS 18 Safari address field fully visible at 375 px before Friday freeze.",
      "showcase.chatHeading": "Chat with Meeting Note",
      "showcase.chatHint": "Ask anything grounded in this note or transcript—e.g. \"What budget decisions were made?\"",
      "showcase.askPlaceholder": "Ask a question about this meeting…",
      "showcase.askBtn": "Ask",
      "showcase.copyOpen": "Copy Open Tasks",
      "showcase.statTotal": "Total",
      "showcase.progress": "Progress",
      "showcase.taskSearch": "Search task, assignee, or meeting…",
      "showcase.setLead": "Recording sources, AI providers, storage paths, and interface preferences.",
      "showcase.setupWizard": "Setup Wizard",
      "showcase.recModeHint": "Captures both system audio (remote participants) and your microphone simultaneously.",
      "showcase.aiConfigTitle": "AI — note generation",
      "showcase.aiConfigSub": "Cloud or local AI providers for structured notes and speech transcription.",
      "showcase.providerLabel": "Provider",
      "showcase.providerOllama": "Ollama (Local / Offline)",
      "showcase.providerHint": "100% local LLM — any installed Ollama model is auto-detected. No API key required; choose Local Whisper or a cloud provider for transcription.",
      "showcase.apiKeyLabel": "API Key",
      "showcase.apiKeyPlaceholder": "Not required for local servers",
      "showcase.apiUrlLabel": "API Base URL",
      "showcase.settingsSaved": "All settings up to date.",
      "showcase.save": "Save",
      "showcase.categories": "Categories",
      "showcase.catCapture": "Capture & Detection",
      "showcase.catLang": "Language & Templates",
      "showcase.catAi": "AI & Providers (API)",
      "showcase.catStorage": "Storage & Obsidian",
      "showcase.catLook": "Appearance & Shortcuts",
      "showcase.catCaptureTitle": "Capture & Detection Settings",
      "showcase.catCaptureSub": "Audio sources, transcription pipeline mode, and meeting detection preferences.",
      "showcase.catLangSub": "Desktop UI language and the default analysis template for new notes.",
      "showcase.catStorageSub": "Notes stay in ~/.meetbrief/notes/. Vault sync writes plain Markdown into the detected Obsidian folder.",
      "showcase.catLookSub": "Dark and light themes, plus the shortcuts used while a meeting is recording.",
      "showcase.recMode": "Recording Mode",
      "showcase.micDevice": "Microphone",
      "showcase.txMode": "Transcription Mode",
      "showcase.defaultTpl": "Default Meeting Template",
      "showcase.notesMeta": "Participants: Elif, Mert, Selin · Duration: 38 min · Date: 2026-12-28 · Type: Planning",
      "showcase.tabDoc": "Notes",
      "showcase.tabTx": "Transcript",
      "showcase.calloutSummary": "Executive Summary",
      "showcase.calloutSummaryBody": "Checkout p95 latency will drop from 420 ms to 165 ms with the new composite index scheduled for Thursday 07:00 maintenance. Mobile Safari iOS 18 address clipping will land before Friday code freeze.",
      "showcase.calloutDecisions": "Decisions",
      "showcase.calloutDecisionsBody": "Roll out zero-downtime composite index during Thursday 07:00 maintenance.",
      "showcase.aiHeading": "Ask about this meeting",
      "showcase.q1": "What were the key decisions?",
      "showcase.q2": "List my action items",
      "showcase.q3": "Any unresolved blockers?",
      "showcase.tasksHeading": "Action items aggregated across all meeting notes",
      "showcase.filterAll": "All",
      "showcase.filterOpen": "Open",
      "showcase.filterDone": "Completed",
      "showcase.gt1": "Benchmark composite checkout index on staging",
      "showcase.gt2": "Fix iOS 18 mobile Safari address autocomplete clipping",
      "showcase.gt3": "Sign off staging load-test report with payments team",
      "showcase.gt4": "Confirm the Thursday 07:00 maintenance window with payments",
      "showcase.setTitle": "Local Server Discovery",
      "showcase.setSub": "Automatically find Ollama, LM Studio, llama.cpp, Jan, or Local Whisper / Speaches servers and connect in one click.",
      "showcase.whisperSetupTitle": "Hardware-Aware One-Click Local Whisper",
      "showcase.whisperSetupSub": "Scans your CPU, RAM, and NVIDIA/Apple GPU, recommends the ideal Whisper model for your machine, installs and starts it locally in one click, and wires it into MeetBrief automatically — zero terminal commands.",
      "showcase.scanBtn": "Scan Local Servers",
      "showcase.scanning": "Scanning…",
      "showcase.badgeChat": "Chat · auto-detected",
      "showcase.badgeStt": "STT · auto-detected",
      "showcase.ollamaModels": "Any installed local model · fetched live",
      "showcase.whisperModels": "Any Whisper model · fetched live",
      "transforms.copy": "Copy output",
      "transforms.copied": "Copied",
      "sim.start": "Start recording",
      "sim.pause": "Pause",
      "sim.resume": "Resume",
      "sim.mute": "Mic On",
      "sim.unmute": "Mic Muted",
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
      "providers.lead": "21 built-in local and cloud presets let you pair any speech engine with any note-writing LLM, with live model lists fetched directly from your active provider. Default below is 100% offline.",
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
      "compare.title": "How MeetBrief compares",
      "compare.lead": "Built for people who want plain Markdown files on disk, zero audio left behind, and full freedom to mix local and cloud AI models with no subscription wall.",
      "compare.colFeature": "Capability",
      "compare.r1Label": "License & pricing",
      "compare.r1Mb": "100% MIT · no paid Pro tier",
      "compare.r1Granola": "Proprietary · paid plans",
      "compare.r1Meetily": "MIT core + paid Pro tier",
      "compare.r1Hypr": "Open source + cloud tier",
      "compare.r2Label": "Meeting bot joins call",
      "compare.r2Mb": "Never (local audio capture)",
      "compare.r2Others": "No bot",
      "compare.r3Label": "Split Chat + STT models",
      "compare.r3Mb": "21 local & cloud presets + 1-click Local Whisper",
      "compare.r3Granola": "Managed cloud models",
      "compare.r3Meetily": "Local Whisper + selected LLM",
      "compare.r3Hypr": "Local or BYOK endpoints",
      "compare.r4Label": "Temporary audio cleanup",
      "compare.r4Mb": "Auto-wiped to 0 B after note saves",
      "compare.r4Granola": "Cloud-processed transcript",
      "compare.r4Meetily": "Audio files retained locally",
      "compare.r4Hypr": "Local audio stored",
      "compare.r5Label": "Note storage format",
      "compare.r5Mb": "Plain Obsidian-ready Markdown files",
      "compare.r5Granola": "Cloud workspace database",
      "compare.r5Meetily": "Local SQLite database",
      "compare.r5Hypr": "Local store with export",
      "compare.rObsLabel": "Obsidian Vault sync",
      "compare.rObsMb": "Auto-detects vaults (obsidian.json) + 1-click sync",
      "compare.rObsGranola": "Manual copy / no vault sync",
      "compare.rObsMeetily": "No native vault detection",
      "compare.rObsHypr": "Manual folder export",
      "compare.r6Label": "Transforms, tasks & exports",
      "compare.r6Mb": "9 AI transforms · Global Tasks · 8 exports",
      "compare.r6Granola": "Templates + share links",
      "compare.r6Meetily": "Summary + basic export",
      "compare.r6Hypr": "Templates + export",
      "compare.r7Label": "Desktop UI languages",
      "compare.r7Mb": "Full English & Turkish (EN / TR)",
      "compare.r7Others": "English UI",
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
      "downloads.buildingMeta": "Buttons download this release",
      "downloads.offlineMeta": "Buttons download this release",
      "downloads.unknownMeta": "Buttons download the latest published release",
      "downloads.unsignedTitle": "First-launch guide for unsigned beta builds (Windows & macOS)",
      "downloads.unsignedWinHead": "Windows (SmartScreen)",
      "downloads.unsignedWinBody": "When Windows SmartScreen displays \"Windows protected your PC\", click More info and then choose Run anyway.",
      "downloads.unsignedMacHead": "macOS (Gatekeeper)",
      "downloads.unsignedMacBody": "After dragging MeetBrief into /Applications, open System Settings -> Privacy & Security -> Open Anyway, or clear the quarantine flag in Terminal:",
      "downloads.installGuideLink": "Read the full install & first-run guide on GitHub",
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
      "features.f1Title": "Hardware-aware 1-click Local Whisper & zero-CORS discovery",
      "features.f1Desc": "Scans CPU, RAM, and NVIDIA/Apple GPU to recommend and install Local Whisper in one click with zero terminal commands. Rust also probes Ollama (no OLLAMA_ORIGINS=* needed on Windows), LM Studio, llama.cpp, and Jan over loopback, fetches live model lists, and strips <think> tags.",
      "features.f2Title": "Native Obsidian Vault auto-detection & 8 exports",
      "features.f2Desc": "Auto-detects local Obsidian vaults via obsidian.json across Windows, macOS, and Linux for 1-click sync with YAML frontmatter and callouts, plus Markdown, HTML, PDF, Plain Text, Slack/Teams, Jira/Linear, and SRT exports.",
      "features.f3Title": "Note AI chat & 9 one-click transforms",
      "features.f3Desc": "Ask follow-up questions about any meeting or convert notes into Slack/Teams updates, Jira/Linear tickets, follow-up emails, executive briefs, key takeaways, detailed breakdowns, client recaps, or EN/TR translations.",
      "features.f4Title": "Global Action Items Hub & interactive Markdown",
      "features.f4Desc": "Track open tasks across every meeting in one screen, read GFM tables and callouts beside speaker-labeled transcripts, and persist checkboxes straight to disk.",
      "features.f5Title": "Audio file import (9 formats) & crash recovery",
      "features.f5Desc": "Import MP3, WAV, M4A, OGG, FLAC, WEBM, MP4, AAC, or OPUS files without touching originals, and recover unfinished recordings after unexpected restarts.",
      "features.f6Title": "Live bookmarks, custom templates & vocabulary",
      "features.f6Desc": "Tag highlights, decisions, or actions mid-call with Ctrl/Cmd+Shift+B, boost domain vocabulary, and switch Dark/Light themes or EN/TR desktop UI anytime.",
      "detect.title": "Detects 15 meeting apps",
      "detect.desc": "Get a single quiet prompt when a call opens. Notifications can be turned off in Settings.",
      "detect.desktopHeading": "Desktop apps (6)",
      "detect.browserHeading": "Browser meetings (9)",
      "detect.tech": "On Windows, detection calls Win32 ToolHelp and EnumWindows on a background thread so the interface never stalls. macOS uses ps and osascript; Linux uses ps and wmctrl.",
      "shortcuts.title": "Desktop keyboard shortcuts",
      "shortcuts.record": "Start / stop recording",
      "shortcuts.pause": "Pause / resume",
      "shortcuts.mute": "Mute / unmute mic",
      "shortcuts.bookmark": "Add live bookmark",
      "shortcuts.palette": "In-app quick jump",
      "shortcuts.save": "Save settings / note",
      "footer.copy": "MIT License · Metehan Yanık",
      "footer.releases": "Releases",
      "footer.readme": "README",
      "footer.installGuide": "Install Guide",
      "footer.security": "Security",
      "footer.contributing": "Contributing",
      "footer.conduct": "Code of Conduct",
      "footer.changelog": "Changelog"
    },
    tr: {
      pageTitle: "MeetBrief · Bilgisayarınızda toplantı notları",
      metaDescription: "Açık kaynak MIT masaüstü uygulaması. Toplantıyı kendi bilgisayarınızda kaydeder, görüşmeye bot katılmaz, notu seçtiğiniz yapay zeka yazar ve ses kaydı sonra silinir.",
      "aria.primaryNav": "Ana gezinme",
      "aria.mobileNav": "Mobil gezinme",
      "aria.language": "Dil seçimi",
      "aria.toggleTheme": "Renk temasını değiştir",
      "aria.toggleMenu": "Gezinme menüsünü aç veya kapat",
      "aria.specs": "Temel teknik özellikler",
      "aria.preview": "Etkileşimli akış önizlemesi",
      "aria.appScreens": "Uygulama ekranları",
      "aria.bookmarks": "Canlı yer imleri",
      "aria.rightPane": "Sağ panel görünümü",
      "aria.gallery": "Masaüstü uygulamasından görüntüler",
      "aria.transformTabs": "Çıktı biçimi",
      "aria.presets": "Önerilen kurulumlar",
      "aria.compareTable": "Ürün karşılaştırması",
      "aria.osTabs": "İşletim sistemi",
      "nav.skip": "İçeriğe geç",
      "nav.app": "Uygulama",
      "nav.transforms": "Dönüştür",
      "nav.privacy": "Gizlilik",
      "nav.providers": "Sağlayıcılar",
      "nav.downloads": "İndir",
      "nav.compare": "Karşılaştır",
      "hero.title": "Toplantıyı kendi bilgisayarınızda kaydedin. Diskte ses kalmaz.",
      "hero.lead": "Görüşmeye bot katılmaz. Kaydı kendi bilgisayarınızda alın, notu seçtiğiniz AI yazsın; not kaydolunca ses silinir.",
      "hero.ctaPrimary": "v0.2.2 indir",
      "hero.ctaDemo": "Uygulamaya bakın",
      "hero.ctaDemoStop": "Uygulamaya bakın",
      "hero.specRoutingLabel": "Bot yok",
      "hero.specRoutingVal": "Kayıt sizin bilgisayarınızda",
      "hero.specAudioLabel": "Sizin AI'nız",
      "hero.specAudioVal": "Notu seçtiğiniz AI yazar",
      "hero.specCaptureLabel": "Sonrası",
      "hero.specCaptureVal": "Geçici ses silinir",
      "hero.meta": "Windows, macOS ve Linux. MIT lisanslı. Masaüstü arayüzü İngilizce ve Türkçe.",
      "preview.chromeLabel": "Akış önizlemesi",
      "preview.tabCapture": "Kayıt",
      "preview.tabNotes": "Notlar",
      "preview.tabSplit": "Ayrı modeller",
      "preview.detected": "Tarayıcıda Google Meet algılandı",
      "preview.meetingTitle": "Q4 Ödeme ve Gecikme İncelemesi",
      "preview.captureReady": "Boşta · akışı denemek için Başlat'a basın",
      "preview.systemLabel": "Sistem",
      "preview.micLabel": "Mikrofon",
      "preview.bmText": "p95 ödeme indeksini Perşembe bakımında canlıya al",
      "preview.cleanupNotice": "Not kaydedilince geçici WAV dosyaları silinir.",
      "preview.capturedBookmarks": "Eklenen yer imleri",
      "preview.noteHeading": "Görevler",
      "preview.task1": "Cuma dondurmasından önce p95 ödeme sorgu indeksini devreye al",
      "preview.task2": "iOS 18 mobil Safari adres tamamlama taşmasını düzelt",
      "preview.task3": "Ödeme ekibiyle deneme yük testi raporunu onayla",
      "preview.txHeading": "Transkript",
      "preview.aiHeading": "AI Özet Biçimi",
      "preview.speakerOther": "Karşı taraf",
      "preview.speakerSelf": "Ben",
      "preview.lineOther": "Dün yoğun saatte ödeme p95 gecikmesi 420 ms seviyesine çıktı.",
      "preview.lineSelf": "Bileşik indeks deneme ortamında 165 ms'ye indirdi. Perşembe için hazır.",
      "preview.lineClip": "Mobil Safari adres menüsü düzeltmesini de Cuma dondurmasından önce yetiştirebilir miyiz?",
      "preview.lineOwners": "Evet. Selin Salı yamalıyor, Elif de Çarşamba deneme yük testini onaylayacak.",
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
      "gallery.lead": "İngilizce ve Türkçe Tauri 2 + Rust masaüstü uygulamasından gerçek ekran görüntüleri: toplantı algılama, vurgu kutulu ve görevli Markdown notları ve otomatik yerel Ollama + Whisper keşfi.",
      "gallery.tabCapture": "Kayıt Stüdyosu",
      "gallery.tabNotes": "Markdown Notlar",
      "gallery.tabSettings": "Yerel AI Keşfi",
      "gallery.altCapture": "Çevrimdışı yerel mod, Google Meet algılandı bildirimi, şablon seçici ve son notları gösteren Türkçe MeetBrief Kayıt Stüdyosu.",
      "gallery.altNotes": "Yapılandırılmış Markdown vurgu kutuları, görev ilerleme çubuğu, sabitleme ve dışa aktarma seçeneklerini gösteren Türkçe MeetBrief Not Detayı.",
      "gallery.altSettings": "Ollama ve Yerel Whisper sunucularının çalışan modelleriyle otomatik keşfini gösteren Türkçe MeetBrief Ayarlar ekranı.",
      "gallery.capCapture": "Kayıt Stüdyosu açık görüşmeleri algılar, toplantı şablonu seçtirir ve bulut ayarı olmadan yerel modda çalışır.",
      "gallery.capNotes": "Markdown not görünümü Obsidian vurgu kutuları, işaretlenebilir görev kutuları, yan yana transkript, 9 AI dönüştürme ve 8 dışa aktarma biçimi sunar.",
      "gallery.capSettings": "Tek tıkla yerel sunucu keşfi Ollama (OLLAMA_ORIGINS=* ayarı gerekmez), LM Studio, llama.cpp, Jan ve Yerel Whisper örneklerini localhost'ta bulur.",
      "transforms.title": "Tek toplantı, her yere yapıştırmaya hazır",
      "transforms.lead": "Her çıktı, gideceği yerin beklediği ilk satırla başlar. Slack'e kanal metni, Jira'ya her iş için ayrı kart, e-postaya konu satırı gider. Aynı not özet, müşteri metni, çeviri ya da Obsidian dosyası da olabilir.",
      "transforms.sourceTitle": "Q4 Ödeme ve Gecikme İncelemesi",
      "transforms.sourceMeta": "38 dk · 3 karar · 3 görev",
      "transforms.sourceDesc": "Aşağıdan bir hedef seçin. Çıktı, o hedefin beklediği ilk satırdan başlar.",
      "transforms.tabSlack": "Slack / Teams",
      "transforms.tabJira": "Jira / Linear",
      "transforms.tabEmail": "Takip E-postası",
      "transforms.tabExec": "Yönetici Özeti",
      "transforms.tabKeys": "Önemli Noktalar",
      "transforms.tabDetail": "Detaylı Analiz",
      "transforms.tabClient": "Müşteri Özeti",
      "transforms.tabEn": "İngilizceye Çevir",
      "transforms.tabTr": "Türkçeye Çevir",
      "transforms.tabMarkdown": "Obsidian Markdown",
      "transforms.tplStripLabel": "9 hazır analiz şablonu:",
      "tpl.detailed": "Detaylı Not",
      "tpl.keypoints": "Ana noktalar",
      "tpl.client": "Müşteri",
      "tpl.tech": "Teknik İnceleme",
      "tpl.standup": "Standup",
      "tpl.planning": "Planlama",
      "tpl.retro": "Retrospektif",
      "tpl.oneonone": "1:1",
      "tpl.general": "Genel",
      "tpl.custom": "+ Özel",
      "aria.showcase": "Etkileşimli MeetBrief masaüstü uygulaması",
      "aria.showcaseNav": "Masaüstü uygulama görünümleri",
      "showcase.title": "Masaüstü uygulamasını burada deneyin",
      "showcase.lead": "Kayıt, Notlar, Yapay zeka, Görevler ve Ayarlar ekranlarına tıklayın. Masaüstü uygulamasını burada deneyebilirsiniz. Gerçek kayıt için uygulamayı kurun.",
      "showcase.railLocal": "Yerel",
      "showcase.aiTransforms": "Hızlı dönüşümler",
      "showcase.aiSlackDesc": "Kanala yapıştırmaya hazır mrkdwn",
      "showcase.aiJiraDesc": "Kabul kriterli görev kartları",
      "showcase.aiEmailDesc": "Konu, özet ve sorumlular",
      "showcase.aiExecDesc": "Beş maddelik yönetici özeti",
      "showcase.aiKeysDesc": "60 saniyelik özet ve sahipler",
      "showcase.aiDetailDesc": "Gerekçe, ödünleşim, bağımlılıklar",
      "showcase.aiClientDesc": "Dışarıya iletilebilir özet",
      "showcase.aiEnDesc": "Notun tamamı düzgün İngilizce",
      "showcase.aiTrDesc": "Notun tamamı doğal Türkçe",
      "showcase.modelLabel": "Sohbet modeli",
      "showcase.sttModelLabel": "Transkripsiyon modeli",
      "showcase.offlineStatus": "Yerel mod · 0 B ses kalıntısı",
      "showcase.navCapture": "Kayıt",
      "showcase.navNotes": "Notlar",
      "showcase.navAi": "Yapay zeka",
      "showcase.navTasks": "Görevler",
      "showcase.navSettings": "Ayarlar",
      "showcase.captureDetected": "Google Meet açık görünüyor — kayda başlamak ister misiniz?",
      "showcase.detectStart": "Kaydı Başlat",
      "showcase.meetingTitleField": "Toplantı adı (isteğe bağlı)",
      "showcase.tplLabel": "Şablon",
      "showcase.capIdle": "Şablon: Genel · sistem sesi + mikrofon hazır",
      "showcase.capLive": "Kayıt · sistem sesi + mikrofon",
      "showcase.capPaused": "Duraklatıldı · sistem sesi + mikrofon bekliyor",
      "showcase.capStart": "Kaydı Başlat",
      "showcase.capStop": "Kaydı Durdur",
      "showcase.capBookmark": "Yer imi ekle",
      "showcase.importAudio": "Ses Dosyası İçe Aktar",
      "showcase.consent": "KVKK, GDPR ve yerel yasalar gereği kayda başlamadan önce katılımcılara bilgi verin.",
      "showcase.openTasksChip": "3 açık görev",
      "showcase.recordingPill": "Kayıt",
      "showcase.cancelRecording": "Kaydı İptal Et",
      "showcase.cancelConfirm": "Emin misin? Kayıt silinecek",
      "showcase.micMuted": "Mikrofon Kapalı",
      "showcase.systemAudio": "Sistem Sesi",
      "showcase.microphone": "Mikrofon",
      "showcase.micOn": "Mikrofon Açık",
      "showcase.stopRecording": "Kaydı Bitir",
      "showcase.weeklySync": "Haftalık Altyapı Senkronu",
      "showcase.taskChip": "Q4 Ödeme",
      "showcase.durationChip": "38 dk",
      "showcase.recordModeMeeting": "Toplantı Modu",
      "showcase.recordModeMicOnly": "Sadece Mikrofon",
      "showcase.defaultMic": "Varsayılan Mikrofon",
      "showcase.txModeBackground": "Arka Plan (Hızlı)",
      "showcase.txModeClassic": "Klasik",
      "showcase.singlePane": "Tek Panel",
      "showcase.liveBookmarks": "Canlı Yer İmi",
      "showcase.bmPlaceholder": "Hızlı not yaz ve Enter'a bas...",
      "showcase.bmAdd": "Ekle",
      "showcase.back": "Geri",
      "showcase.pinned": "Sabitli",
      "showcase.splitView": "Yan Yana",
      "showcase.copy": "Kopyala",
      "showcase.export": "Dışa Aktar",
      "showcase.tasksCompleted": "görev tamamlandı",
      "showcase.topics": "Konular",
      "showcase.topic1": "1. Bileşik ödeme indeksi ve p95 gecikmesi",
      "showcase.topic1Body": "Eksik bileşik indeks yoğun saatte kilitlenmeye yol açtı. Deneme ortamında iki kat yükte p95 165 ms ölçüldü.",
      "showcase.decisionClip": "iOS 18 Safari adres alanı Cuma dondurmasından önce 375 px genişlikte tam görünsün.",
      "showcase.chatHeading": "Toplantı notuyla sohbet",
      "showcase.chatHint": "Örn: \"Bütçeyle ilgili hangi kararlar alındı?\" veya \"Benim sorumluluğumdaki işler neler?\"",
      "showcase.askPlaceholder": "Bu toplantı hakkında bir soru sor...",
      "showcase.askBtn": "Sor",
      "showcase.copyOpen": "Açık Görevleri Kopyala",
      "showcase.statTotal": "Toplam",
      "showcase.progress": "İlerleme",
      "showcase.taskSearch": "Görev, kişi veya toplantı ara...",
      "showcase.setLead": "Kayıt kaynakları, yapay zeka sağlayıcıları, depolama yolları ve arayüz tercihleri.",
      "showcase.setupWizard": "Kurulum Sihirbazı",
      "showcase.recModeHint": "Hem karşı tarafın sesini (sistem sesi) hem de sizin sesinizi (mikrofon) aynı anda yakalar.",
      "showcase.aiConfigTitle": "Yapay zeka — not üretimi",
      "showcase.aiConfigSub": "Bulut veya yerel yapay zeka modelleriyle not üretimi ve transkripsiyon bağlantıları.",
      "showcase.providerLabel": "Sağlayıcı",
      "showcase.providerOllama": "Ollama (Yerel / Çevrimdışı)",
      "showcase.providerHint": "%100 yerel LLM — kurulu herhangi bir Ollama modeli otomatik bulunur. API anahtarı gerekmez; transkripsiyon için Yerel Whisper veya bir bulut sağlayıcısı seçin.",
      "showcase.apiKeyLabel": "API anahtarı",
      "showcase.apiKeyPlaceholder": "Yerel sunucu için gerekmez",
      "showcase.apiUrlLabel": "API adresi",
      "showcase.settingsSaved": "Tüm ayarlar güncel.",
      "showcase.save": "Kaydet",
      "showcase.categories": "Kategoriler",
      "showcase.catCapture": "Kayıt & Algılama",
      "showcase.catLang": "Dil & Şablonlar",
      "showcase.catAi": "Yapay Zeka (API)",
      "showcase.catStorage": "Depolama & Obsidian",
      "showcase.catLook": "Görünüm & Kısayollar",
      "showcase.catCaptureTitle": "Kayıt ve algılama",
      "showcase.catCaptureSub": "Ses kaynakları, transkripsiyon çalışma modu ve toplantı algılama tercihleri.",
      "showcase.catLangSub": "Masaüstü arayüz dili ve yeni notlar için varsayılan analiz şablonu.",
      "showcase.catStorageSub": "Notlar ~/.meetbrief/notes/ altında durur. Vault eşitlemesi düz Markdown'u bulunan Obsidian klasörüne yazar.",
      "showcase.catLookSub": "Koyu ve açık temalar, kayıt sırasında kullanılan kısayollar.",
      "showcase.recMode": "Kayıt Modu",
      "showcase.micDevice": "Mikrofon",
      "showcase.txMode": "Transkripsiyon Modu",
      "showcase.defaultTpl": "Varsayılan Toplantı Türü",
      "showcase.notesMeta": "Katılımcılar: Elif, Mert, Selin · Süre: 38 dk · Tarih: 2026-12-28 · Tür: Planlama",
      "showcase.tabDoc": "Notlar",
      "showcase.tabTx": "Transkript",
      "showcase.calloutSummary": "Özet",
      "showcase.calloutSummaryBody": "Yeni bileşik indeksle ödeme p95 gecikmesi 420 ms'den 165 ms'ye inecek; geçiş Perşembe 07:00 bakımında. iOS 18 Safari adres taşması Cuma dondurmasından önce kapanacak.",
      "showcase.calloutDecisions": "Kararlar",
      "showcase.calloutDecisionsBody": "Kesintisiz bileşik indeks Perşembe 07:00 bakımında canlıya alınacak.",
      "showcase.aiHeading": "Bu toplantıyı sorun",
      "showcase.q1": "Hangi kararlar alındı?",
      "showcase.q2": "Benim görevlerim neler?",
      "showcase.q3": "Çözülmemiş engeller var mı?",
      "showcase.tasksHeading": "Tüm toplantı notlarından toplanan görevler",
      "showcase.filterAll": "Tümü",
      "showcase.filterOpen": "Açık",
      "showcase.filterDone": "Tamamlanan",
      "showcase.gt1": "Deneme ortamında bileşik ödeme indeksini ölç",
      "showcase.gt2": "iOS 18 mobil Safari adres tamamlama taşmasını düzelt",
      "showcase.gt3": "Ödeme ekibiyle deneme yük testi raporunu onayla",
      "showcase.gt4": "Perşembe 07:00 bakım penceresini ödeme ekibiyle netleştir",
      "showcase.setTitle": "Yerel Sunucu Keşfi",
      "showcase.setSub": "Ollama, LM Studio, llama.cpp, Jan veya Speaches/Whisper sunucularını otomatik bulup tek tıkla bağlayın.",
      "showcase.whisperSetupTitle": "Donanım Algılayan Tek Tıkla Yerel Whisper",
      "showcase.whisperSetupSub": "CPU, RAM ve NVIDIA/Apple GPU donanımınızı tarar, cihazınız için en uygun Whisper modelini önerir, terminal komutu gerekmeden tek tıkla indirip başlatır ve MeetBrief'e otomatik bağlar.",
      "showcase.scanBtn": "Yerel Sunucuları Tara",
      "showcase.scanning": "Taranıyor…",
      "showcase.badgeChat": "Sohbet · otomatik bulundu",
      "showcase.badgeStt": "STT · otomatik algılandı",
      "showcase.ollamaModels": "Kurulu herhangi bir yerel model · listeden seçilir",
      "showcase.whisperModels": "Herhangi bir Whisper modeli · listeden seçilir",
      "transforms.copy": "Çıktıyı kopyala",
      "transforms.copied": "Kopyalandı",
      "sim.start": "Kaydı başlat",
      "sim.pause": "Duraklat",
      "sim.resume": "Devam Et",
      "sim.mute": "Mikrofon Açık",
      "sim.unmute": "Mikrofon Kapalı",
      "sim.stopProcess": "Durdur ve işle",
      "sim.recording": "Sistem + mikrofon kaydediliyor",
      "sim.paused": "Duraklatıldı",
      "sim.processing": "Toplantı işleniyor…",
      "sim.bmPrompt": "Yer imi ekle:",
      "sim.bmHighlight": "Önemli",
      "sim.bmDecision": "Karar",
      "sim.bmAction": "Görev",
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
      "providers.lead": "21 yerel ve bulut sağlayıcı var. Konuşmayı yazıya döken motoru, özeti yazan modelden ayrı seçebilirsiniz. Model listeleri seçili sağlayıcıdan canlı çekilir; aşağıda varsayılan %100 çevrimdışı kurulum duruyor.",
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
      "compare.title": "MeetBrief karşılaştırması",
      "compare.lead": "Diskte düz Markdown isteyen, ses kaydının silinmesini bekleyen ve yerel ile bulut modellerini abonelik olmadan seçmek isteyenler için.",
      "compare.colFeature": "Özellik",
      "compare.r1Label": "Lisans ve fiyat",
      "compare.r1Mb": "%100 MIT · ücretli Pro katmanı yok",
      "compare.r1Granola": "Kapalı kaynak · ücretli planlar",
      "compare.r1Meetily": "MIT çekirdek + ücretli Pro",
      "compare.r1Hypr": "Açık kaynak + bulut katmanı",
      "compare.r2Label": "Görüşmeye bot katılımı",
      "compare.r2Mb": "Yok; ses yerelde alınır",
      "compare.r2Others": "Bot yok",
      "compare.r3Label": "Not ve yazıya dökme için ayrı modeller",
      "compare.r3Mb": "21 yerel ve bulut seçenek + tek tıkla Yerel Whisper",
      "compare.r3Granola": "Yönetilen bulut modelleri",
      "compare.r3Meetily": "Yerel Whisper + seçili LLM",
      "compare.r3Hypr": "Yerel veya kendi API adresiniz",
      "compare.r4Label": "Geçici ses temizliği",
      "compare.r4Mb": "Not kaydolunca geçici ses silinir",
      "compare.r4Granola": "Bulutta işlenen transkript",
      "compare.r4Meetily": "Ses dosyaları yerelde saklanır",
      "compare.r4Hypr": "Yerel ses saklanır",
      "compare.r5Label": "Not depolama biçimi",
      "compare.r5Mb": "Obsidian uyumlu düz Markdown dosyaları",
      "compare.r5Granola": "Bulut çalışma alanı veritabanı",
      "compare.r5Meetily": "Yerel SQLite veritabanı",
      "compare.r5Hypr": "Yerel depo ve dışa aktarma",
      "compare.rObsLabel": "Obsidian Vault eşitleme",
      "compare.rObsMb": "Obsidian klasörlerini otomatik bulur (obsidian.json) ve tek tıkla eşitler",
      "compare.rObsGranola": "Elle kopyalama / vault eşitleme yok",
      "compare.rObsMeetily": "Yerleşik vault algılama yok",
      "compare.rObsHypr": "Elle klasör dışa aktarma",
      "compare.r6Label": "Dönüştürme, görev ve dışa aktarma",
      "compare.r6Mb": "9 AI dönüştürme · görev listesi · 8 dışa aktarma",
      "compare.r6Granola": "Şablonlar + paylaşım bağlantısı",
      "compare.r6Meetily": "Özet + temel dışa aktarma",
      "compare.r6Hypr": "Şablonlar + dışa aktarma",
      "compare.r7Label": "Masaüstü arayüz dilleri",
      "compare.r7Mb": "Tam İngilizce ve Türkçe (EN / TR)",
      "compare.r7Others": "İngilizce arayüz",
      "downloads.title": "MeetBrief'i indir",
      "downloads.lead": "Her yeni sürüm etiketinde Windows, macOS ve Linux için imzasız beta paketleri derlenir. Yerleşik sistem sesi (WASAPI loopback) Windows'ta doğrudan çalışır; macOS ve Linux'ta mikrofon veya sanal loopback aygıtı (BlackHole / PipeWire monitor) kullanılır.",
      "downloads.mobileTitle": "Windows, macOS ve Linux için masaüstü uygulaması",
      "downloads.mobileBody": "Şu an telefon veya tabletten bakıyorsunuz. Kurulum dosyasını indirmek için bu sayfayı bilgisayarınızda açın.",
      "downloads.detectedOs": "Sizin sisteminiz",
      "downloads.winDesc": "Windows 10/11 (x64) · .exe / .msi · yerleşik WASAPI loopback",
      "downloads.getWinExe": "Kurulum .exe",
      "downloads.getWinMsi": "Paket .msi",
      "downloads.macDesc": "macOS 12+ · .dmg · mikrofon veya BlackHole loopback",
      "downloads.macArmReady": "Apple Silicon .dmg",
      "downloads.macArmSoon": "Apple Silicon (yakında)",
      "downloads.macIntel": "Intel .dmg",
      "downloads.linuxDesc": "Ubuntu / Debian / Fedora · .AppImage / .deb / .rpm · mikrofon veya PipeWire monitor",
      "downloads.buildingMeta": "Düğmeler bu sürümü indirir",
      "downloads.offlineMeta": "Düğmeler bu sürümü indirir",
      "downloads.unknownMeta": "Düğmeler yayımlanan son sürümü indirir",
      "downloads.unsignedTitle": "İmzasız beta sürümler için ilk açılış rehberi (Windows ve macOS)",
      "downloads.unsignedWinHead": "Windows (SmartScreen)",
      "downloads.unsignedWinBody": "Windows SmartScreen \"Windows bilgisayarınızı korudu\" uyarısı verirse Ek bilgi'ye tıklayın ve Yine de çalıştır seçeneğini seçin.",
      "downloads.unsignedMacHead": "macOS (Gatekeeper)",
      "downloads.unsignedMacBody": "MeetBrief'i /Applications klasörüne taşıdıktan sonra Sistem Ayarları -> Gizlilik ve Güvenlik -> Yine de Aç adımını izleyin veya Terminal'de karantina işaretini kaldırın:",
      "downloads.installGuideLink": "GitHub'daki tam kurulum ve ilk çalıştırma rehberini okuyun",
      "downloads.terminalTitle": "Veya terminalden kurup çalıştırın",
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
      "features.f1Title": "Donanım algılayan tek tıkla Yerel Whisper ve CORS'suz keşif",
      "features.f1Desc": "CPU, RAM ve NVIDIA/Apple GPU tarayıp en uygun Yerel Whisper modelini terminal komutu olmadan tek tıkla kurar. Rust ayrıca Ollama (Windows'ta OLLAMA_ORIGINS=* gerekmez), LM Studio, llama.cpp ve Jan sunucularını yerel olarak bulur, canlı model listesini çeker ve <think> etiketlerini temizler.",
      "features.f2Title": "Yerleşik Obsidian Vault algılama ve 8 dışa aktarma",
      "features.f2Desc": "Windows, macOS ve Linux'ta obsidian.json üzerinden Obsidian klasörlerinizi bulur; YAML başlığı ve vurgu kutularıyla eşitler. Markdown, HTML, PDF, düz metin, Slack/Teams, Jira/Linear ve SRT olarak da dışa aktarır.",
      "features.f3Title": "Notla AI sohbet ve tek tıkla 9 dönüştürme",
      "features.f3Desc": "Herhangi bir toplantı hakkında takip sorusu sorun veya notu tek tıkla Slack/Teams özeti, Jira/Linear kaydı, takip e-postası, yönetici özeti, önemli noktalar, detaylı analiz, müşteri özeti ya da EN/TR çeviriye dönüştürün.",
      "features.f4Title": "Tüm toplantıların görevleri ve işaretlenebilir Markdown",
      "features.f4Desc": "Tüm toplantılardaki açık görevleri tek ekranda takip edin, konuşmacı ayrımlı transkript yanında GFM tabloları ve diske yazılan görev kutucuklarını kullanın.",
      "features.f5Title": "9 biçimde ses dosyası içe aktarma ve çökme kurtarma",
      "features.f5Desc": "MP3, WAV, M4A, OGG, FLAC, WEBM, MP4, AAC veya OPUS dosyalarını aslına dokunmadan işleyin; yarım kalan kayıtları yeniden açılışta güvenle kurtarın.",
      "features.f6Title": "Canlı yer imi, özel şablonlar ve sözlük",
      "features.f6Desc": "Görüşme sırasında Ctrl/Cmd+Shift+B ile karar ve görevleri işaretleyin, terim sözlüğünü özelleştirin, Koyu/Açık tema veya EN/TR arayüz arasında dilediğinizde geçin.",
      "detect.title": "15 toplantı uygulamasını algılar",
      "detect.desc": "Bir görüşme açıldığında tek seferlik bildirim gösterir. İsterseniz Ayarlar'dan kapatabilirsiniz.",
      "detect.desktopHeading": "Masaüstü uygulamaları (6)",
      "detect.browserHeading": "Tarayıcı toplantıları (9)",
      "detect.tech": "Windows'ta alt süreç çalıştırmadan arka planda Win32 ToolHelp ve EnumWindows çağrılır; arayüz donmaz. macOS'te ps + osascript, Linux'ta ps + wmctrl kullanılır.",
      "shortcuts.title": "Masaüstü klavye kısayolları",
      "shortcuts.record": "Kaydı başlat / durdur",
      "shortcuts.pause": "Duraklat / devam ettir",
      "shortcuts.mute": "Mikrofonu kapat / aç",
      "shortcuts.bookmark": "Canlı yer imi ekle",
      "shortcuts.palette": "Uygulama içi hızlı geçiş",
      "shortcuts.save": "Ayarları / notu kaydet",
      "footer.copy": "MIT Lisansı · Metehan Yanık",
      "footer.releases": "Sürümler",
      "footer.readme": "Türkçe README",
      "footer.installGuide": "Kurulum Rehberi",
      "footer.security": "Güvenlik",
      "footer.contributing": "Katkı Rehberi",
      "footer.conduct": "Davranış Kuralları",
      "footer.changelog": "Değişiklik Günlüğü"
    }
  };

  var currentLang = document.documentElement.lang === "tr" ? "tr" : "en";
  var currentLifeStep = "1";
  var currentReformat = "exec";
  var currentTransform = "slack";
  var currentBuildOs = "windows";
  var activeRepo = detectedRepo;
  var latestReleaseTag = "v0.2.2";
  var hasMacArmAsset = true;
  var toastTimer = null;

  function syncHeroDownloadLabel() {
    var btn = document.getElementById("hero-download-btn");
    if (!btn) return;
    btn.textContent = currentLang === "tr"
      ? latestReleaseTag + " indir"
      : "Download " + latestReleaseTag;
  }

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
      changelog: "https://github.com/" + repoSlug + "/blob/main/CHANGELOG.md"
    };
    document.querySelectorAll("[data-repo-link]").forEach(function (a) {
      var key = a.getAttribute("data-repo-link");
      if (key && map[key] && !a.dataset.directAsset) {
        a.setAttribute("href", map[key]);
      }
    });
    applyLocalizedDocLinks();
  }

  function applyLocalizedDocLinks() {
    var base = "https://github.com/" + activeRepo + "/blob/main/";
    var isTr = currentLang === "tr";
    var docs = {
      readme: base + (isTr ? "README.tr.md" : "README.md"),
      installGuide: base + (isTr ? "docs/install-first-run.tr.md" : "docs/install-first-run.md"),
      security: base + (isTr ? "SECURITY.tr.md" : "SECURITY.md"),
      contributing: base + (isTr ? "CONTRIBUTING.tr.md" : "CONTRIBUTING.md"),
      conduct: base + (isTr ? "CODE_OF_CONDUCT.tr.md" : "CODE_OF_CONDUCT.md")
    };
    document.querySelectorAll("[data-doc-link]").forEach(function (a) {
      var key = a.getAttribute("data-doc-link");
      if (key && docs[key]) {
        a.setAttribute("href", docs[key]);
      }
    });
  }

  function updateGalleryScreenshots() {
    var folder = currentLang === "tr" ? "tr" : "en";
    document.querySelectorAll("img[data-shot-img]").forEach(function (img) {
      var name = img.getAttribute("data-shot-img");
      if (name) {
        img.setAttribute("src", "./screenshots/" + folder + "/" + name + ".png");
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
    var clean = String(tag || "v0.2.2").trim();
    return /beta/i.test(clean) ? clean : clean + " beta";
  }

  function fetchReleaseAssets(repoSlug, triedFallback) {
    var controller = typeof AbortController === "function" ? new AbortController() : null;
    var timeoutId = setTimeout(function () {
      if (controller) controller.abort();
    }, 8000);
    fetch("https://api.github.com/repos/" + repoSlug + "/releases", {
      headers: { Accept: "application/vnd.github+json" },
      signal: controller ? controller.signal : undefined
    })
      .then(function (res) {
        clearTimeout(timeoutId);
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
        var tag = release.tag_name || "v0.2.2";
        latestReleaseTag = tag;
        var releaseUrl = release.html_url || ("https://github.com/" + repoSlug + "/releases/tag/" + tag);
        var pill = document.getElementById("release-pill-text");
        if (pill) pill.textContent = formatBetaTag(tag);
        syncHeroDownloadLabel();

        function findAssetRelease(matcher) {
          for (var i = 0; i < valid.length; i++) {
            var r = valid[i];
            var list = Array.isArray(r.assets) ? r.assets : [];
            var found = list.find(matcher);
            if (found) return { release: r, asset: found, tag: r.tag_name || tag };
          }
          return null;
        }

        var winExeMatch = findAssetRelease(function (a) { return /setup\.exe$/i.test(a.name); });
        var winMsiMatch = findAssetRelease(function (a) { return /\.msi$/i.test(a.name); });
        var macArmMatch = findAssetRelease(function (a) { return /(aarch64|arm64).*\.dmg$/i.test(a.name); });
        var macX64Match = findAssetRelease(function (a) { return /(x64|x86_64).*\.dmg$/i.test(a.name); });
        var linuxAppImgMatch = findAssetRelease(function (a) { return /\.AppImage$/i.test(a.name); });
        var linuxDebMatch = findAssetRelease(function (a) { return /\.deb$/i.test(a.name); });
        var linuxRpmMatch = findAssetRelease(function (a) { return /\.rpm$/i.test(a.name); });

        var winExe = winExeMatch ? winExeMatch.asset : null;
        var winMsi = winMsiMatch ? winMsiMatch.asset : null;
        var macArm = macArmMatch ? macArmMatch.asset : null;
        var macX64 = macX64Match ? macX64Match.asset : null;
        var linuxAppImg = linuxAppImgMatch ? linuxAppImgMatch.asset : null;
        var linuxDeb = linuxDebMatch ? linuxDebMatch.asset : null;
        var linuxRpm = linuxRpmMatch ? linuxRpmMatch.asset : null;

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
          if (msiFallback) msiFallback.href = (winExeMatch && winExeMatch.release.html_url) || releaseUrl;
        }
        if (winExe || winMsi) {
          var winTag = (winExeMatch && winExeMatch.tag) || (winMsiMatch && winMsiMatch.tag) || tag;
          var winMeta = [
            winExe ? ".exe " + formatBytes(winExe.size) : "",
            winMsi ? ".msi " + formatBytes(winMsi.size) : ""
          ].filter(Boolean).join(" · ");
          document.getElementById("dl-win-meta").textContent = (winExe ? winExe.name + " · " + formatBytes(winExe.size) : winTag + " · " + winMeta);
          document.getElementById("dl-win-meta").dataset.fallback = "0";
        }

        var armLink = document.getElementById("dl-mac-arm");
        if (macArm) {
          hasMacArmAsset = true;
          setDisabledLink(armLink, false, I18N[currentLang]["downloads.macArmReady"], macArm.browser_download_url);
          if (detectVisitorOs() === "macos") {
            armLink.classList.remove("btn-secondary");
            armLink.classList.add("btn-primary");
          }
        } else if (armLink && !armLink.getAttribute("href")) {
          hasMacArmAsset = false;
          setDisabledLink(armLink, true, I18N[currentLang]["downloads.macArmSoon"], null);
        }

        var x64Link = document.getElementById("dl-mac-x64");
        if (macX64) {
          x64Link.href = macX64.browser_download_url;
          x64Link.dataset.directAsset = "1";
        } else {
          x64Link.href = (macArmMatch && macArmMatch.release.html_url) || releaseUrl;
        }
        if (macArm || macX64) {
          var macTag = (macArmMatch && macArmMatch.tag) || (macX64Match && macX64Match.tag) || tag;
          var macMeta = [
            macArm ? "ARM64 " + formatBytes(macArm.size) : "",
            macX64 ? "x64 " + formatBytes(macX64.size) : ""
          ].filter(Boolean).join(" · ");
          document.getElementById("dl-mac-meta").textContent = macTag + " · " + macMeta;
          document.getElementById("dl-mac-meta").dataset.fallback = "0";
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
          if (debFb) debFb.href = (linuxAppImgMatch && linuxAppImgMatch.release.html_url) || releaseUrl;
        }
        if (linuxRpm) {
          var rpmLink = document.getElementById("dl-linux-rpm");
          rpmLink.href = linuxRpm.browser_download_url;
          rpmLink.dataset.directAsset = "1";
        } else {
          var rpmFb = document.getElementById("dl-linux-rpm");
          if (rpmFb) rpmFb.href = (linuxAppImgMatch && linuxAppImgMatch.release.html_url) || releaseUrl;
        }
        if (linuxAppImg || linuxDeb || linuxRpm) {
          var linuxTag = (linuxAppImgMatch && linuxAppImgMatch.tag) || (linuxDebMatch && linuxDebMatch.tag) || (linuxRpmMatch && linuxRpmMatch.tag) || tag;
          var linuxMeta = [
            linuxAppImg ? "AppImage " + formatBytes(linuxAppImg.size) : "",
            linuxDeb ? ".deb " + formatBytes(linuxDeb.size) : "",
            linuxRpm ? ".rpm " + formatBytes(linuxRpm.size) : ""
          ].filter(Boolean).join(" · ");
          document.getElementById("dl-linux-meta").textContent = linuxTag + " · " + linuxMeta;
          document.getElementById("dl-linux-meta").dataset.fallback = "0";
        }
      })
      .catch(function () {
        clearTimeout(timeoutId);
        if (!triedFallback) {
          fetchReleaseAssets(fallbackRepo, true);
        } else {
          setDownloadMetaFallback();
        }
      });
  }

  function versionFromDownloadButtons() {
    var ids = ["dl-win", "dl-win-msi", "dl-mac-arm", "dl-mac-x64", "dl-linux", "dl-linux-deb", "dl-linux-rpm"];
    for (var i = 0; i < ids.length; i++) {
      var el = document.getElementById(ids[i]);
      var href = el ? String(el.getAttribute("href") || "") : "";
      var match = href.match(/\/download\/(v\d+\.\d+(?:\.\d+)?)\//i);
      if (match) return match[1];
    }
    return "";
  }

  function offlineDownloadMeta() {
    var tag = versionFromDownloadButtons();
    if (!tag) {
      return I18N[currentLang]["downloads.unknownMeta"];
    }
    var suffix = currentLang === "tr" ? " · düğmeler bu sürümü indirir" : " · buttons download this release";
    return tag + suffix;
  }

  function setDownloadMetaFallback() {
    var metaMsg = offlineDownloadMeta();
    ["dl-win-meta", "dl-mac-meta", "dl-linux-meta"].forEach(function (id) {
      var el = document.getElementById(id);
      if (!el) return;
      el.dataset.fallback = "1";
      el.textContent = metaMsg;
    });
  }

  function refreshDownloadMetaFallback() {
    ["dl-win-meta", "dl-mac-meta", "dl-linux-meta"].forEach(function (id) {
      var el = document.getElementById(id);
      if (el && el.dataset.fallback === "1") {
        el.textContent = offlineDownloadMeta();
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

    document.querySelectorAll("[data-i18n-placeholder]").forEach(function (el) {
      var key = el.getAttribute("data-i18n-placeholder");
      if (key && dict[key]) el.setAttribute("placeholder", dict[key]);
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

    var armSpan = document.querySelector("#dl-mac-arm span");
    if (armSpan) {
      armSpan.textContent = hasMacArmAsset ? dict["downloads.macArmReady"] : dict["downloads.macArmSoon"];
    }

    document.querySelectorAll(".lang-btn").forEach(function (btn) {
      btn.setAttribute("aria-pressed", btn.getAttribute("data-lang") === currentLang ? "true" : "false");
    });

    applyLocalizedDocLinks();
    refreshDownloadMetaFallback();
    syncHeroDownloadLabel();
    renderTransformShowcase(currentTransform);
    renderShowcaseAiAnswer(currentShowcaseQ);
    renderFsState(currentLifeStep);
    renderReformatSample(currentReformat);
    renderBuildSnippet();
    updateCombinator();
    var capStatus = document.getElementById("sc-cap-status");
    if (capStatus) {
      capStatus.textContent = I18N[currentLang][scRecRunning ? (scPaused ? "showcase.capPaused" : "showcase.capLive") : "showcase.capIdle"];
    }
    applyShowcaseNoteLayout("doc");
    var ollamaSel = document.getElementById("sc-ollama-model");
    var whisperSel = document.getElementById("sc-whisper-model");
    if (ollamaSel && ollamaSel.options[0]) ollamaSel.options[0].textContent = dict["showcase.ollamaModels"];
    if (whisperSel && whisperSel.options[0]) whisperSel.options[0].textContent = dict["showcase.whisperModels"];
    refreshShowcaseCaptureLabels();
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

  // Interactive Living MeetBrief Desktop App Showcase (#app-showcase)
  var currentShowcaseQ = "p95";
  var scRecRunning = false;
  var scRecSec = 0;
  var scRecTimer = null;

  var SHOWCASE_AI_ANSWERS = {
    en: {
      p95: "Decision locked at 00:04:15: Roll out the zero-downtime composite checkout index during Thursday 07:00 maintenance. Staging verified p95 latency drops from 420 ms to 165 ms under 2x load.",
      ios: "@Selin owns the iOS 18 mobile Safari address autocomplete clipping fix (target: Tuesday, before Friday's code freeze).",
      risks: "Two open release gates before Friday freeze: (1) iOS 18 Safari dropdown patch on 375px viewports (@Selin), (2) final payments team staging load-test sign-off (@Elif)."
    },
    tr: {
      p95: "00:04:15 kararı: Bileşik ödeme indeksi Perşembe 07:00 bakım penceresinde kesintisiz canlıya alınacak. Deneme ortamında 2x yükte p95 gecikmesinin 420 ms'den 165 ms'ye düştüğü doğrulandı.",
      ios: "iOS 18 mobil Safari adres tamamlama taşması @Selin sorumluluğunda (hedef: Salı, Cuma kod dondurması öncesi).",
      risks: "Cuma dondurması öncesi iki açık madde: (1) 375px ekranlarda iOS 18 Safari düzeltmesi (@Selin), (2) ödeme ekibinden son deneme yük testi onayı (@Elif)."
    }
  };

  function renderShowcaseAiAnswer(qKey) {
    currentShowcaseQ = qKey;
    var el = document.getElementById("sc-ai-answer");
    if (!el) return;
    var bucket = SHOWCASE_AI_ANSWERS[currentLang] || SHOWCASE_AI_ANSWERS.en;
    el.textContent = bucket[qKey] || bucket.p95;
    document.querySelectorAll(".sc-prompt-btn").forEach(function (b) {
      b.classList.toggle("active", b.getAttribute("data-sc-q") === qKey);
    });
  }

  function activateShowcaseView(target) {
    document.querySelectorAll(".showcase-nav-btn").forEach(function (b) {
      var active = b.getAttribute("data-sc-view") === target;
      b.classList.toggle("active", active);
      b.setAttribute("aria-selected", active ? "true" : "false");
      b.tabIndex = active ? 0 : -1;
    });
    document.querySelectorAll(".showcase-panel").forEach(function (p) {
      var match = p.getAttribute("data-sc-panel") === target;
      p.classList.toggle("active", match);
      p.hidden = !match;
    });
  }

  var showcaseTourTimer = null;
  var showcaseTourHalted = false;
  var showcaseTourViews = ["notes", "ai", "tasks", "settings", "capture"];
  var showcaseTourIndex = 0;

  function stopShowcaseTour() {
    showcaseTourHalted = true;
    if (showcaseTourTimer) {
      clearInterval(showcaseTourTimer);
      showcaseTourTimer = null;
    }
  }

  function startShowcaseTour() {
    if (prefersReducedMotion || showcaseTourTimer || showcaseTourHalted) return;
    showcaseTourTimer = setInterval(function () {
      showcaseTourIndex = (showcaseTourIndex + 1) % showcaseTourViews.length;
      activateShowcaseView(showcaseTourViews[showcaseTourIndex]);
    }, 3200);
  }

  document.querySelectorAll(".showcase-nav-btn").forEach(function (btn) {
    btn.addEventListener("click", function () {
      stopShowcaseTour();
      activateShowcaseView(btn.getAttribute("data-sc-view"));
      btn.focus();
    });
  });
  var liveAppFrame = document.querySelector(".live-app-frame");
  if (liveAppFrame) {
    liveAppFrame.addEventListener("pointerdown", stopShowcaseTour);
    liveAppFrame.addEventListener("keydown", stopShowcaseTour);
  }

  var showcaseNav = document.querySelector(".live-app-nav");
  if (showcaseNav) {
    showcaseNav.addEventListener("keydown", function (e) {
      var tabs = Array.prototype.slice.call(showcaseNav.querySelectorAll(".showcase-nav-btn"));
      var idx = tabs.indexOf(document.activeElement);
      if (idx < 0) return;
      var next = idx;
      if (e.key === "ArrowRight" || e.key === "ArrowDown") next = (idx + 1) % tabs.length;
      else if (e.key === "ArrowLeft" || e.key === "ArrowUp") next = (idx - 1 + tabs.length) % tabs.length;
      else if (e.key === "Home") next = 0;
      else if (e.key === "End") next = tabs.length - 1;
      else return;
      e.preventDefault();
      tabs[next].focus();
      activateShowcaseView(tabs[next].getAttribute("data-sc-view"));
    });
  }

  document.querySelectorAll(".sc-tpl-pill").forEach(function (pill) {
    pill.addEventListener("click", function () {
      document.querySelectorAll(".sc-tpl-pill").forEach(function (p) {
        p.classList.toggle("active", p === pill);
      });
      var st = document.getElementById("sc-cap-status");
      if (st) {
        st.textContent = (currentLang === "tr" ? "Şablon: " : "Template: ") + pill.textContent.trim() + " · WASAPI + Mic";
      }
    });
  });

  var scRecToggle = document.getElementById("sc-rec-toggle");
  var scPauseBtn = document.getElementById("sc-pause-btn");
  var scMuteBtn = document.getElementById("sc-mute-btn");
  var scStopBtn = document.getElementById("sc-stop-btn");
  var scCancelBtn = document.getElementById("sc-cancel-btn");
  var scPaused = false;
  var scMuted = false;
  var scConfirmCancel = false;
  var scCancelTimer = null;

  function resetShowcaseCancel() {
    scConfirmCancel = false;
    if (scCancelTimer) {
      clearTimeout(scCancelTimer);
      scCancelTimer = null;
    }
    if (scCancelBtn) {
      scCancelBtn.classList.remove("is-confirming");
      scCancelBtn.textContent = I18N[currentLang]["showcase.cancelRecording"];
    }
  }

  function refreshShowcaseCaptureLabels() {
    if (!scRecRunning) return;
    if (scPauseBtn) scPauseBtn.textContent = I18N[currentLang][scPaused ? "sim.resume" : "sim.pause"];
    if (scMuteBtn) scMuteBtn.textContent = I18N[currentLang][scMuted ? "showcase.micMuted" : "showcase.micOn"];
    if (scCancelBtn) {
      scCancelBtn.textContent = I18N[currentLang][scConfirmCancel ? "showcase.cancelConfirm" : "showcase.cancelRecording"];
    }
  }

  function setMeterLevel(el, pct) {
    if (!el) return;
    var clamped = Math.max(0, Math.min(100, pct));
    el.style.width = "100%";
    el.style.transform = "scaleX(" + (clamped / 100) + ")";
  }

  function setWaveBar(bar, px, maxPx) {
    if (!bar) return;
    var scale = Math.max(0.12, Math.min(1, px / maxPx));
    bar.style.transform = "scaleY(" + scale + ")";
  }

  function setShowcaseMeters(active) {
    var sys = document.getElementById("sc-meter-sys");
    var mic = document.getElementById("sc-meter-mic");
    var sysPct = active && !scPaused ? (42 + Math.floor(Math.random() * 38)) : 0;
    var micPct = active && !scPaused && !scMuted ? (28 + Math.floor(Math.random() * 40)) : 0;
    setMeterLevel(sys, sysPct);
    setMeterLevel(mic, micPct);
    var sysLabel = document.getElementById("sc-meter-sys-pct");
    var micLabel = document.getElementById("sc-meter-mic-pct");
    if (sysLabel) sysLabel.textContent = sysPct + "%";
    if (micLabel) micLabel.textContent = micPct + "%";
  }

  function setCaptureMode(live) {
    var idle = document.getElementById("sc-capture-idle");
    var livePane = document.getElementById("sc-capture-live");
    var detect = document.getElementById("sc-detect-bar");
    if (idle) idle.hidden = live;
    if (livePane) livePane.hidden = !live;
    if (detect) detect.hidden = live;
  }

  function stopShowcaseCapture() {
    scRecRunning = false;
    scPaused = false;
    if (scRecTimer) { clearInterval(scRecTimer); scRecTimer = null; }
    var wf = document.getElementById("sc-waveform");
    if (wf) {
      wf.classList.remove("is-active");
      wf.querySelectorAll("span").forEach(function (bar, i) { setWaveBar(bar, 5 + ((i * 3) % 7), 28); });
    }
    setShowcaseMeters(false);
    setCaptureMode(false);
    if (scRecToggle) scRecToggle.hidden = false;
    if (scPauseBtn) scPauseBtn.hidden = true;
    if (scMuteBtn) scMuteBtn.hidden = true;
    if (scStopBtn) scStopBtn.hidden = true;
    if (scCancelBtn) scCancelBtn.hidden = true;
    resetShowcaseCancel();
    var idleStatus = document.getElementById("sc-cap-status");
    if (idleStatus) idleStatus.textContent = I18N[currentLang]["showcase.capIdle"];
  }

  if (scRecToggle) {
    scRecToggle.addEventListener("click", function () {
      stopShowcaseTour();
      scRecRunning = true;
      scPaused = false;
      scMuted = false;
      scRecSec = 0;
      var clock = document.getElementById("sc-cap-clock");
      var wf = document.getElementById("sc-waveform");
      if (clock) clock.textContent = "00:00:00";
      if (wf) wf.classList.add("is-active");
      setCaptureMode(true);
      scRecToggle.hidden = true;
      if (scPauseBtn) {
        scPauseBtn.hidden = false;
        scPauseBtn.textContent = I18N[currentLang]["sim.pause"];
      }
      if (scMuteBtn) {
        scMuteBtn.hidden = false;
        scMuteBtn.textContent = I18N[currentLang]["showcase.micOn"];
      }
      if (scStopBtn) scStopBtn.hidden = false;
      if (scCancelBtn) {
        scCancelBtn.hidden = false;
        resetShowcaseCancel();
      }
      var liveStatus = document.getElementById("sc-cap-status");
      if (liveStatus) liveStatus.textContent = I18N[currentLang]["showcase.capLive"];
      var recTick = 0;
      scRecTimer = setInterval(function () {
        if (scPaused) return;
        recTick += 1;
        if (recTick % 2 === 0) {
          scRecSec += 1;
          if (clock) clock.textContent = fmtTime(scRecSec);
          var bmClock = document.getElementById("sc-bm-clock");
          if (bmClock) bmClock.textContent = fmtTime(scRecSec);
        }
        if (wf) {
          wf.querySelectorAll("span").forEach(function (bar, i) {
            setWaveBar(bar, prefersReducedMotion ? 10 + ((i * 5) % 12) : 6 + Math.floor(Math.random() * 18), 28);
          });
        }
        setShowcaseMeters(true);
      }, 500);
    });
  }
  if (scPauseBtn) {
    scPauseBtn.addEventListener("click", function () {
      scPaused = !scPaused;
      scPauseBtn.textContent = I18N[currentLang][scPaused ? "sim.resume" : "sim.pause"];
      var pauseStatus = document.getElementById("sc-cap-status");
      if (pauseStatus) pauseStatus.textContent = I18N[currentLang][scPaused ? "showcase.capPaused" : "showcase.capLive"];
      setShowcaseMeters(!scPaused);
    });
  }
  if (scMuteBtn) {
    scMuteBtn.addEventListener("click", function () {
      scMuted = !scMuted;
      scMuteBtn.textContent = I18N[currentLang][scMuted ? "showcase.micMuted" : "showcase.micOn"];
      setShowcaseMeters(scRecRunning);
    });
  }
  if (scStopBtn) {
    scStopBtn.addEventListener("click", function () {
      stopShowcaseCapture();
      activateShowcaseView("notes");
    });
  }
  if (scCancelBtn) {
    scCancelBtn.addEventListener("click", function () {
      if (!scConfirmCancel) {
        scConfirmCancel = true;
        scCancelBtn.classList.add("is-confirming");
        scCancelBtn.textContent = I18N[currentLang]["showcase.cancelConfirm"];
        if (scCancelTimer) clearTimeout(scCancelTimer);
        scCancelTimer = setTimeout(function () {
          scCancelTimer = null;
          resetShowcaseCancel();
        }, 3000);
        return;
      }
      stopShowcaseCapture();
    });
  }

  function addShowcaseBookmark(kind) {
    var list = document.getElementById("sc-bookmark-list");
    var fb = document.getElementById("sc-bm-feedback");
    var note = document.getElementById("sc-bm-note");
    var dict = I18N[currentLang];
    var labelMap = {
      highlight: dict["sim.bmHighlight"],
      decision: dict["sim.bmDecision"],
      action: dict["sim.bmAction"],
      question: dict["sim.bmQuestion"]
    };
    var label = labelMap[kind] || dict["sim.bmAction"];
    var text = note && note.value.trim() ? note.value.trim() : dict["sim.bmDefaultText"];
    if (list) {
      var li = document.createElement("li");
      li.textContent = fmtTime(scRecSec) + " · " + label + " · " + text;
      list.insertBefore(li, list.firstChild);
    }
    if (fb) fb.textContent = fmtTime(scRecSec) + " · " + dict["sim.bmAdded"];
    if (note) note.value = "";
  }

  var scBmBtn = document.getElementById("sc-bm-btn");
  if (scBmBtn) {
    scBmBtn.addEventListener("click", function () {
      addShowcaseBookmark("action");
    });
  }
  document.querySelectorAll("#sc-panel-capture [data-bm-kind]").forEach(function (chip) {
    chip.addEventListener("click", function () {
      addShowcaseBookmark(chip.getAttribute("data-bm-kind"));
    });
  });
  var detectStart = document.getElementById("sc-detect-start");
  if (detectStart && scRecToggle) {
    detectStart.addEventListener("click", function () { scRecToggle.click(); });
  }

  document.querySelectorAll(".sc-sub-tab").forEach(function (tab) {
    tab.addEventListener("click", function () {
      var mode = tab.getAttribute("data-sc-note-tab");
      document.querySelectorAll(".sc-sub-tab").forEach(function (t) {
        var active = t === tab;
        t.classList.toggle("active", active);
        t.setAttribute("aria-selected", active ? "true" : "false");
      });
      if (mode === "ai") {
        activateShowcaseView("ai");
        return;
      }
      applyShowcaseNoteLayout(mode);
    });
  });

  var scSplitOn = true;

  function applyShowcaseNoteLayout(mode) {
    var split = document.getElementById("sc-note-split");
    var docEl = document.getElementById("sc-note-doc");
    var txEl = document.getElementById("sc-note-tx");
    var toggle = document.getElementById("sc-split-toggle");
    var dict = I18N[currentLang];
    if (mode === "tx") {
      if (docEl) docEl.hidden = true;
      if (txEl) txEl.hidden = false;
      if (split) split.classList.add("is-single");
      return;
    }
    if (docEl) docEl.hidden = false;
    if (txEl) txEl.hidden = !scSplitOn;
    if (split) split.classList.toggle("is-single", !scSplitOn);
    if (toggle) {
      toggle.classList.toggle("is-on", scSplitOn);
      toggle.textContent = dict[scSplitOn ? "showcase.splitView" : "showcase.singlePane"];
    }
  }

  var splitToggle = document.getElementById("sc-split-toggle");
  if (splitToggle) {
    splitToggle.addEventListener("click", function () {
      scSplitOn = !scSplitOn;
      applyShowcaseNoteLayout("doc");
    });
  }
  applyShowcaseNoteLayout("doc");

  function updateShowcaseNoteTasks() {
    var boxes = document.querySelectorAll("#sc-note-tasks-list input[type='checkbox']");
    var checked = 0;
    boxes.forEach(function (b) { if (b.checked) checked += 1; });
    var total = boxes.length || 1;
    var countEl = document.getElementById("sc-note-task-count");
    var barEl = document.getElementById("sc-note-task-bar");
    if (countEl) countEl.textContent = checked + "/" + total;
    if (barEl) setMeterLevel(barEl, Math.round((checked / total) * 100));
  }
  document.querySelectorAll("#sc-note-tasks-list input[type='checkbox']").forEach(function (b) {
    b.addEventListener("change", updateShowcaseNoteTasks);
  });

  document.querySelectorAll(".sc-prompt-btn").forEach(function (b) {
    b.addEventListener("click", function () {
      renderShowcaseAiAnswer(b.getAttribute("data-sc-q"));
    });
  });

  function applyGlobalTaskFilter(filter) {
    var openCount = 0;
    var doneCount = 0;
    var total = 0;
    document.querySelectorAll("#sc-global-tasks li").forEach(function (li) {
      var cb = li.querySelector("input[type='checkbox']");
      var isDone = Boolean(cb && cb.checked);
      li.setAttribute("data-done", isDone ? "true" : "false");
      total += 1;
      if (isDone) doneCount += 1;
      else openCount += 1;
      li.hidden = (filter === "open" && isDone) || (filter === "done" && !isDone);
    });
    var badge = document.getElementById("sc-tasks-badge");
    if (badge) badge.textContent = String(openCount);
    var openEl = document.getElementById("sc-stat-open");
    var doneEl = document.getElementById("sc-stat-done");
    var totalEl = document.getElementById("sc-stat-total");
    var pctEl = document.getElementById("sc-task-progress-pct");
    var barEl = document.getElementById("sc-task-progress");
    var pct = total ? Math.round((doneCount / total) * 100) : 0;
    if (openEl) openEl.textContent = String(openCount);
    if (doneEl) doneEl.textContent = String(doneCount);
    if (totalEl) totalEl.textContent = String(total);
    if (pctEl) pctEl.textContent = pct + "%";
    if (barEl) setMeterLevel(barEl, pct);
  }

  var currentTaskFilter = "open";
  document.querySelectorAll(".sc-filter-btn").forEach(function (btn) {
    btn.addEventListener("click", function () {
      currentTaskFilter = btn.getAttribute("data-sc-filter") || "all";
      document.querySelectorAll(".sc-filter-btn").forEach(function (b) {
        b.classList.toggle("active", b === btn);
      });
      applyGlobalTaskFilter(currentTaskFilter);
    });
  });
  document.querySelectorAll("#sc-global-tasks input[type='checkbox']").forEach(function (cb) {
    cb.addEventListener("change", function () {
      applyGlobalTaskFilter(currentTaskFilter);
    });
  });

  document.querySelectorAll(".sc-cat-btn").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var cat = btn.getAttribute("data-sc-cat");
      document.querySelectorAll(".sc-cat-btn").forEach(function (b) {
        b.classList.toggle("active", b === btn);
      });
      document.querySelectorAll("[data-sc-cat-panel]").forEach(function (panel) {
        panel.hidden = panel.getAttribute("data-sc-cat-panel") !== cat;
      });
    });
  });
  document.querySelectorAll("[data-sc-view-jump]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      activateShowcaseView(btn.getAttribute("data-sc-view-jump"));
    });
  });
  var scAskBtn = document.getElementById("sc-ask-btn");
  if (scAskBtn) {
    scAskBtn.addEventListener("click", function () {
      renderShowcaseAiAnswer(currentShowcaseQ);
    });
  }

  var scWizardBtn = document.getElementById("sc-setup-wizard");
  if (scWizardBtn) {
    scWizardBtn.addEventListener("click", function () {
      var aiCat = document.querySelector('[data-sc-cat="ai"]');
      if (aiCat) aiCat.click();
    });
  }
  var scSaveBtn = document.getElementById("sc-settings-save");
  if (scSaveBtn) {
    scSaveBtn.addEventListener("click", function () {
      showToast(I18N[currentLang]["showcase.settingsSaved"]);
    });
  }
  var scScanBtn = document.getElementById("sc-scan-btn");
  if (scScanBtn) {
    scScanBtn.addEventListener("click", function () {
      var grid = document.getElementById("sc-servers-grid");
      scScanBtn.disabled = true;
      scScanBtn.textContent = I18N[currentLang]["showcase.scanning"];
      if (grid) grid.classList.add("is-scanning");
      setTimeout(function () {
        scScanBtn.disabled = false;
        scScanBtn.textContent = I18N[currentLang]["showcase.scanBtn"];
        if (grid) {
          grid.classList.remove("is-scanning");
          grid.hidden = false;
        }
        var ollamaSel = document.getElementById("sc-ollama-model");
        var whisperSel = document.getElementById("sc-whisper-model");
        if (ollamaSel) ollamaSel.innerHTML = '<option data-i18n="showcase.ollamaModels">' + I18N[currentLang]["showcase.ollamaModels"] + "</option>";
        if (whisperSel) whisperSel.innerHTML = '<option data-i18n="showcase.whisperModels">' + I18N[currentLang]["showcase.whisperModels"] + "</option>";
        showToast(currentLang === "tr" ? "2 yerel sunucu bulundu (Ollama + Local Whisper)" : "2 local servers found (Ollama + Local Whisper)");
      }, 650);
    });
  }

  // Authentic Native-App Preview Frames for One-Click Transforms (#transforms)
  function slackInline(text) {
    return String(text || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/\*([^*]+)\*/g, "<strong>$1</strong>");
  }

  function fillSlackBody(host, body) {
    host.textContent = "";
    String(body || "").split("\n").forEach(function (line) {
      var row = document.createElement("div");
      if (/^[☐☑]/.test(line)) {
        row.className = "nf-task";
        row.innerHTML = slackInline(line);
      } else {
        row.className = "nf-slack-line";
        row.innerHTML = slackInline(line) || "&nbsp;";
      }
      host.appendChild(row);
    });
  }

  function renderObsidianPreview(host, body) {
    host.textContent = "";
    var lines = String(body || "").split("\n");
    var i = 0;
    if (lines[0] === "---") {
      i = 1;
      while (i < lines.length && lines[i] !== "---") i += 1;
      i += 1;
    }
    var callout = null;
    for (; i < lines.length; i += 1) {
      var line = lines[i];
      var calloutMatch = line.match(/^>\s*\[!(\w+)\]\s*(.*)$/);
      if (calloutMatch) {
        callout = document.createElement("div");
        callout.className = "nf-obs-callout";
        var title = document.createElement("strong");
        title.textContent = calloutMatch[2] || calloutMatch[1];
        callout.appendChild(title);
        host.appendChild(callout);
        continue;
      }
      if (line.indexOf("> ") === 0 && callout) {
        var raw = line.slice(2).replace(/\*\(([^)]+)\)\*/g, "($1)");
        var taskMatch = raw.match(/^- \[([ xX])\]\s*(.*)$/);
        if (taskMatch) {
          var task = document.createElement("label");
          task.className = "nf-check";
          var box = document.createElement("input");
          box.type = "checkbox";
          box.checked = taskMatch[1].toLowerCase() === "x";
          var span = document.createElement("span");
          span.textContent = taskMatch[2];
          task.appendChild(box);
          task.appendChild(span);
          callout.appendChild(task);
        } else {
          var item = document.createElement("p");
          item.textContent = raw.replace(/^- /, "");
          callout.appendChild(item);
        }
        continue;
      }
      callout = null;
      if (!line) continue;
      if (line.indexOf("# ") === 0) {
        var h = document.createElement("h3");
        h.className = "nf-obs-title";
        h.textContent = line.slice(2);
        host.appendChild(h);
      } else {
        var p = document.createElement("p");
        p.textContent = line;
        host.appendChild(p);
      }
    }
  }

  function fillPlainLines(host, body) {
    host.textContent = "";
    var list = null;
    String(body || "").split("\n").forEach(function (line, idx) {
      if (/^## /.test(line) || /^(Owners|Sahipler|Actions|Aksiyonlar):$/.test(line)) {
        list = null;
        var heading = document.createElement("h3");
        heading.className = "nf-memo-heading";
        heading.textContent = line.replace(/^## /, "");
        host.appendChild(heading);
        return;
      }
      if (/^(- |• )/.test(line)) {
        if (!list) {
          list = document.createElement("ul");
          host.appendChild(list);
        }
        var li = document.createElement("li");
        li.textContent = line.replace(/^(- |• )/, "");
        list.appendChild(li);
        return;
      }
      list = null;
      if (!line) return;
      var row = document.createElement("p");
      if (idx === 0) row.className = "nf-memo-lead";
      row.textContent = line;
      host.appendChild(row);
    });
  }

  function fillEmailBody(host, body) {
    host.textContent = "";
    var list = null;
    String(body || "").split("\n").forEach(function (line) {
      if (/^- /.test(line)) {
        if (!list) {
          list = document.createElement("ul");
          list.className = "nf-mail-list";
          host.appendChild(list);
        }
        var li = document.createElement("li");
        li.textContent = line.replace(/^- /, "");
        list.appendChild(li);
        return;
      }
      list = null;
      if (!line) return;
      var row = document.createElement("p");
      if (/^(Decisions|Action items|Kararlar|Aksiyonlar):$/.test(line)) {
        row.className = "nf-mail-heading";
      }
      row.textContent = line;
      host.appendChild(row);
    });
  }

  function parseJiraCards(body) {
    var cards = [];
    var current = null;
    String(body || "").split("\n").forEach(function (line) {
      if (line.indexOf("## ") === 0) {
        current = { title: line.slice(3), priority: "", assignee: "", due: "", copy: [] };
        cards.push(current);
        return;
      }
      if (!current) return;
      if (line.indexOf("**Priority:**") === 0) current.priority = line.replace("**Priority:**", "").trim();
      else if (line.indexOf("**Öncelik:**") === 0) current.priority = line.replace("**Öncelik:**", "").trim();
      else if (line.indexOf("**Assignee:**") === 0) current.assignee = line.replace("**Assignee:**", "").trim();
      else if (line.indexOf("**Sorumlu:**") === 0) current.assignee = line.replace("**Sorumlu:**", "").trim();
      else if (line.indexOf("**Due:**") === 0) current.due = line.replace("**Due:**", "").trim();
      else if (line.indexOf("**Vade:**") === 0) current.due = line.replace("**Vade:**", "").trim();
      else current.copy.push(line);
    });
    return cards;
  }

  function buildJiraCard(card, index, isTr) {
    var article = document.createElement("article");
    article.className = "nf-jira-card";
    var high = /high|yüksek/i.test(card.priority);
    article.innerHTML =
      '<div class="nf-jira-head"><span class="mono nf-key">ENG-' + (412 + index) + '</span><span class="nf-pill">' +
      (isTr ? "Yapılacak" : "Todo") +
      '</span><span class="nf-pill' + (high ? " nf-pill-high" : "") + '"></span><span class="nf-meta"></span></div>' +
      '<div class="nf-jira-body"><h3 class="nf-jira-title"></h3>' +
      '<div class="nf-fields"><div><span class="nf-field-label">' + (isTr ? "Öncelik" : "Priority") + '</span><span class="nf-jira-priority"></span></div>' +
      '<div><span class="nf-field-label">' + (isTr ? "Sorumlu" : "Assignee") + '</span><span class="nf-jira-assignee"></span></div>' +
      '<div><span class="nf-field-label">' + (isTr ? "Vade" : "Due") + '</span><span class="nf-jira-due"></span></div></div>' +
      '<div class="nf-jira-copy"></div></div>';
    article.querySelector(".nf-pill" + (high ? ".nf-pill-high" : ":not(.nf-pill-high)")).textContent = card.priority;
    article.querySelector(".nf-meta").textContent = card.assignee;
    article.querySelector(".nf-jira-title").textContent = card.title;
    article.querySelector(".nf-jira-priority").textContent = card.priority;
    article.querySelector(".nf-jira-assignee").textContent = card.assignee;
    article.querySelector(".nf-jira-due").textContent = card.due;
    var copy = article.querySelector(".nf-jira-copy");
    card.copy.forEach(function (line) {
      if (!line) return;
      var item = document.createElement(line.indexOf("- [") === 0 ? "label" : "p");
      if (line.indexOf("- [") === 0) {
        item.className = "nf-check";
        var box = document.createElement("input");
        box.type = "checkbox";
        box.checked = line.indexOf("- [x]") === 0;
        item.appendChild(box);
        var span = document.createElement("span");
        span.textContent = line.replace(/^- \[[ x]\]\s*/, "");
        item.appendChild(span);
      } else {
        item.textContent = line;
      }
      copy.appendChild(item);
    });
    return article;
  }

  function buildNativeFrame(kind, data) {
    var isTr = currentLang === "tr";
    var wrap = document.createElement("div");
    wrap.className = "native-card native-" + kind;

    if (kind === "slack") {
      wrap.innerHTML =
        '<div class="nf-slack-rail">' +
        '<aside class="nf-slack-side"><div class="nf-workspace">Acme</div>' +
        '<span class="nf-chan-item"># general</span>' +
        '<span class="nf-chan-item is-active"># product-eng</span>' +
        '<span class="nf-chan-item"># payments</span></aside>' +
        '<div class="nf-slack-main">' +
        '<div class="nf-bar"><span class="nf-chan"># product-eng</span><span class="nf-meta">Slack</span></div>' +
        '<div class="nf-slack-msg">' +
        '<div class="nf-avatar" aria-hidden="true">MB</div>' +
        '<div class="nf-slack-body">' +
        '<div class="nf-slack-head"><strong>MeetBrief</strong> <span class="nf-time">14:05</span></div>' +
        '<div class="nf-slack-copy"></div>' +
        '<div class="nf-reactions"><span class="nf-react">👀 3</span><span class="nf-react">✅ 2</span></div>' +
        '</div></div></div></div>';
      fillSlackBody(wrap.querySelector(".nf-slack-copy"), data.body);
      return wrap;
    }
    if (kind === "jira") {
      wrap.innerHTML = '<div class="nf-jira-board"></div>';
      var board = wrap.querySelector(".nf-jira-board");
      parseJiraCards(data.body).forEach(function (card, index) {
        board.appendChild(buildJiraCard(card, index, isTr));
      });
      return wrap;
    }
    if (kind === "email") {
      var subject = "";
      var rest = [];
      String(data.body || "").split("\n").forEach(function (line, idx) {
        if (idx === 0) subject = line.replace(/^(Subject|Konu):\s*/, "");
        else rest.push(line);
      });
      wrap.innerHTML =
        '<div class="nf-mail-chrome">' + (isTr ? "Yeni ileti" : "New message") + '</div>' +
        '<div class="nf-email-meta"><div><span class="nf-muted">' + (isTr ? "Alıcı" : "To") + '</span> product-eng@acme.dev</div>' +
        '<div><span class="nf-muted">' + (isTr ? "Konu:" : "Subject:") + '</span> <strong class="nf-mail-subject-inline"></strong></div></div>' +
        '<div class="nf-mail-body"><div class="nf-mail-copy"></div></div>';
      wrap.querySelector(".nf-mail-subject-inline").textContent = subject;
      fillEmailBody(wrap.querySelector(".nf-mail-copy"), rest.join("\n"));
      return wrap;
    }
    if (kind === "markdown" || kind === "en" || kind === "tr") {
      wrap.className = "native-card native-markdown native-" + kind;
      wrap.innerHTML =
        '<div class="nf-bar"><span class="mono nf-chan"></span><span class="nf-pill">Obsidian</span></div>' +
        '<div class="nf-obs-body"><div class="nf-obs-tags"><span class="nf-tag">#planning</span><span class="nf-tag">#checkout</span></div><div class="nf-obs-copy"></div></div>';
      wrap.querySelector(".nf-chan").textContent = data.file;
      renderObsidianPreview(wrap.querySelector(".nf-obs-copy"), data.body);
      return wrap;
    }
    var kicker = {
      exec: isTr ? "Yönetici özeti" : "Executive brief",
      keys: isTr ? "Önemli noktalar" : "Key takeaways",
      detail: isTr ? "Detaylı analiz" : "Detailed breakdown",
      client: isTr ? "Müşteri özeti" : "Client recap"
    };
    wrap.innerHTML = '<div class="nf-memo"><div class="nf-memo-kicker"></div><div class="nf-memo-copy"></div></div>';
    wrap.querySelector(".nf-memo-kicker").textContent = kicker[kind] || data.file;
    fillPlainLines(wrap.querySelector(".nf-memo-copy"), data.body);
    return wrap;
  }

  function streamTransformFrame(frameEl) {
    if (!frameEl) return;
    frameEl.classList.remove("is-streaming");
    var lines = frameEl.querySelectorAll(".nf-slack-line, .nf-task, .nf-jira-card, .nf-mail-body p, .nf-mail-list li, .nf-memo-copy p, .nf-memo-copy li, .nf-obs-copy > *");
    lines.forEach(function (line) {
      line.classList.remove("nf-stream-line", "is-in");
      line.style.transitionDelay = "";
    });
    if (prefersReducedMotion || lines.length === 0) return;
    frameEl.classList.add("is-streaming");
    lines.forEach(function (line, idx) {
      line.classList.add("nf-stream-line");
      line.style.transitionDelay = Math.min(idx * 110, 880) + "ms";
    });
    setTimeout(function () {
      lines.forEach(function (line) { line.classList.add("is-in"); });
    }, 80);
    setTimeout(function () {
      lines.forEach(function (line) { line.classList.add("is-in"); });
    }, 1400);
  }

  function renderTransformShowcase(kind) {
    currentTransform = kind;
    var bucket = TRANSFORM_SHOWCASE[currentLang] || TRANSFORM_SHOWCASE.en;
    var data = bucket[kind] || bucket.slack;
    var fileLabel = document.getElementById("transform-file-label");
    var codeEl = document.getElementById("transform-output-code");
    var frameEl = document.getElementById("transform-native-frame");
    if (fileLabel) fileLabel.textContent = data.file;
    if (codeEl) codeEl.textContent = data.body;
    if (frameEl) {
      frameEl.textContent = "";
      var card = buildNativeFrame(kind, data);
      frameEl.appendChild(card);
      streamTransformFrame(frameEl);
    }
    document.querySelectorAll(".transform-tab").forEach(function (t) {
      var active = t.getAttribute("data-tf") === kind;
      t.classList.toggle("active", active);
      t.setAttribute("aria-selected", active ? "true" : "false");
    });
  }

  document.querySelectorAll(".transform-tab").forEach(function (tab) {
    tab.addEventListener("click", function () {
      renderTransformShowcase(tab.getAttribute("data-tf"));
    });
  });

  var transformTabs = document.querySelector(".transform-tabs");
  if (transformTabs) {
    transformTabs.addEventListener("keydown", function (e) {
      var tabs = Array.prototype.slice.call(transformTabs.querySelectorAll(".transform-tab"));
      var idx = tabs.indexOf(document.activeElement);
      if (idx < 0) return;
      var next = idx;
      if (e.key === "ArrowRight" || e.key === "ArrowDown") next = (idx + 1) % tabs.length;
      else if (e.key === "ArrowLeft" || e.key === "ArrowUp") next = (idx - 1 + tabs.length) % tabs.length;
      else if (e.key === "Home") next = 0;
      else if (e.key === "End") next = tabs.length - 1;
      else return;
      e.preventDefault();
      tabs[next].focus();
      renderTransformShowcase(tabs[next].getAttribute("data-tf"));
    });
  }

  document.querySelectorAll("[data-sc-jump]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var kind = btn.getAttribute("data-sc-jump");
      renderTransformShowcase(kind);
      var section = document.getElementById("transforms");
      if (section && section.scrollIntoView) section.scrollIntoView({ behavior: prefersReducedMotion ? "auto" : "smooth", block: "start" });
    });
  });

  var copyTransformBtn = document.getElementById("copy-transform-btn");
  if (copyTransformBtn) {
    copyTransformBtn.addEventListener("click", function () {
      var btn = this;
      var text = document.getElementById("transform-output-code").textContent || "";
      if (!navigator.clipboard) return;
      navigator.clipboard.writeText(text).then(function () {
        flashCopyBtn(btn, "transforms.copy", "transforms.copied");
      }).catch(function () {});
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

  window.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && mobileNavPanel && !mobileNavPanel.hidden) {
      closeMobileNav();
    }
  });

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
        setWaveBar(bar, paused ? 8 : 5 + ((i * 3) % 7), 28);
        return;
      }
      var wave = prefersReducedMotion ? 12 + ((i * 5) % 12) : 6 + Math.floor(Math.random() * 20);
      setWaveBar(bar, wave, 28);
    });
  }

  function updateMetersOnce() {
    var sysW = 34 + Math.floor(Math.random() * 56);
    var micW = simMuted ? 0 : 24 + Math.floor(Math.random() * 64);
    setMeterLevel(document.getElementById("sim-meter-sys"), sysW);
    setMeterLevel(document.getElementById("sim-meter-mic"), micW);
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
    setMeterLevel(document.getElementById("sim-meter-sys"), 0);
    setMeterLevel(document.getElementById("sim-meter-mic"), 0);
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

  var simRecBtn = document.getElementById("sim-rec-btn");
  if (simRecBtn) simRecBtn.addEventListener("click", startSimRecording);
  var simPauseBtn = document.getElementById("sim-pause-btn");
  if (simPauseBtn) simPauseBtn.addEventListener("click", function () {
    simState = simState === "paused" ? "recording" : "paused";
    if (simState === "paused") {
      setMeterLevel(document.getElementById("sim-meter-sys"), 0);
      setMeterLevel(document.getElementById("sim-meter-mic"), 0);
      setWaveformBars(true, true);
    } else {
      updateMetersOnce();
    }
    syncSimButtons();
  });
  var simMuteBtn = document.getElementById("sim-mute-btn");
  if (simMuteBtn) simMuteBtn.addEventListener("click", function () {
    simMuted = !simMuted;
    if (simMuted) setMeterLevel(document.getElementById("sim-meter-mic"), 0);
    syncSimButtons();
  });
  var simStopBtn = document.getElementById("sim-stop-btn");
  if (simStopBtn) simStopBtn.addEventListener("click", stopAndProcessSim);

  // Live bookmark buttons
  document.querySelectorAll(".sim-bookmark-bar .bm-chip").forEach(function (chip) {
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
      if (!list) return;
      list.insertBefore(buildBookmarkLi(entry), list.firstChild);
      showToast(entry.label + " · " + entry.time + " · " + dict["sim.bmAdded"]);
    });
  });

  // Notes checkboxes & right-pane switcher
  function updateDemoTasks() {
    var boxes = document.querySelectorAll("#demo-tasks-list input[type='checkbox']");
    var countEl = document.getElementById("demo-task-count");
    if (!countEl) return;
    var checked = 0;
    boxes.forEach(function (box) { if (box.checked) checked += 1; });
    var total = boxes.length || 1;
    countEl.textContent = checked + "/" + total;
    setMeterLevel(document.getElementById("demo-task-bar"), Math.round((checked / total) * 100));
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
      transcriptionModel: stt.sttModel || "large-v3-turbo"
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
    var previewChatRoute = document.getElementById("preview-chat-route");
    var previewSttRoute = document.getElementById("preview-stt-route");
    var previewChatTag = document.getElementById("preview-chat-tag");
    var previewSttTag = document.getElementById("preview-stt-tag");
    if (previewChatRoute) previewChatRoute.textContent = chatId + " · " + (chat.chatModel || "local-model");
    if (previewSttRoute) previewSttRoute.textContent = sttId + " · " + (stt.sttModel || "large-v3-turbo");
    if (previewChatTag) previewChatTag.textContent = chat.local ? dict["preview.localTag"] : dict["preview.cloudTag"];
    if (previewSttTag) previewSttTag.textContent = stt.local ? dict["preview.localTag"] : dict["preview.fastTag"];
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
  var previewSwitchOffline = document.getElementById("preview-switch-offline");
  if (previewSwitchOffline) {
    previewSwitchOffline.addEventListener("click", function () {
      setPreset("offline");
      updateCombinator();
      showToast(I18N[currentLang]["combo.modeOffline"]);
    });
  }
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
    }).catch(function () {});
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
    }).catch(function () {});
  });
  var copyTestBtn = document.getElementById("copy-test-btn");
  if (copyTestBtn) {
    copyTestBtn.addEventListener("click", function () {
      var btn = this;
      var text = document.getElementById("verify-commands").textContent || "";
      if (!navigator.clipboard) return;
      navigator.clipboard.writeText(text).then(function () {
        flashCopyBtn(btn, "install.copy", "install.copied");
      }).catch(function () {});
    });
  }

  // Scroll-reveal choreography (GPU-composited transform/opacity, respects reduced motion)
  var revealNodes = document.querySelectorAll("[data-reveal]");
  if (revealNodes.length > 0) {
    if (prefersReducedMotion || typeof IntersectionObserver === "undefined") {
      revealNodes.forEach(function (el) { el.classList.add("is-revealed"); });
    } else {
      document.documentElement.classList.add("js-reveal");
      var revealObs = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-revealed");
            revealObs.unobserve(entry.target);
          }
        });
      }, { threshold: 0.08, rootMargin: "0px 0px -30px 0px" });
      revealNodes.forEach(function (el) { revealObs.observe(el); });
      setTimeout(function () {
        revealNodes.forEach(function (el) { el.classList.add("is-revealed"); });
      }, 1800);
    }
  }

  function assembleHero() {
    var hero = document.querySelector(".hero");
    if (!hero) return;
    if (prefersReducedMotion) {
      hero.classList.add("is-assembled");
      return;
    }
    document.documentElement.classList.add("js-motion");
    setTimeout(function () {
      hero.classList.add("is-assembled");
    }, 640);
  }

  function startCountUps() {
    if (prefersReducedMotion) return;
    document.querySelectorAll("[data-count]").forEach(function (el) {
      var target = Number(el.getAttribute("data-count") || "0");
      if (!target) return;
      var started = false;
      function run() {
        if (started) return;
        started = true;
        var start = performance.now();
        function tick(now) {
          var t = Math.min(1, (now - start) / 700);
          el.textContent = String(Math.round(target * t));
          if (t < 1) requestAnimationFrame(tick);
        }
        requestAnimationFrame(tick);
      }
      if (typeof IntersectionObserver === "undefined") {
        run();
        return;
      }
      var obs = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            run();
            obs.disconnect();
          }
        });
      }, { threshold: 0.4 });
      obs.observe(el);
    });
  }

  // Initialize
  applyRepoLinks(activeRepo);
  applyOsHighlight();
  applyLanguage(currentLang);
  updateDemoTasks();
  updateShowcaseNoteTasks();
  applyGlobalTaskFilter("open");
  syncPresetHighlight();
  setDownloadMetaFallback();
  fetchReleaseAssets(detectedRepo, false);
  assembleHero();
  startCountUps();
  if (!prefersReducedMotion && typeof IntersectionObserver !== "undefined") {
    var showcaseSection = document.getElementById("app-showcase");
    if (showcaseSection) {
      var tourObs = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) startShowcaseTour();
        });
      }, { threshold: 0.35 });
      tourObs.observe(showcaseSection);
    }
  }
})();
