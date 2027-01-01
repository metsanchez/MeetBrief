import { createContext, createElement, useContext, useEffect } from "react";
import type { ReactNode } from "react";
import type { UiLanguage } from "../types";

export type { UiLanguage };

export function isUiLanguage(value: unknown): value is UiLanguage {
  return value === "en" || value === "tr";
}

export function getQueryUiLanguage(): UiLanguage | undefined {
  if (typeof window === "undefined") return undefined;
  try {
    const param = new URLSearchParams(window.location.search).get("lang");
    if (param === "en" || param === "tr") return param;
  } catch {
    // ignore malformed search string
  }
  return undefined;
}

export function resolveUiLanguage(configLang?: UiLanguage): UiLanguage {
  const queryLang = getQueryUiLanguage();
  if (queryLang) return queryLang;
  if (isUiLanguage(configLang)) return configLang;
  if (typeof document !== "undefined") {
    const docLang = document.documentElement.lang?.toLowerCase();
    if (docLang === "en" || docLang === "tr") return docLang;
  }
  return "tr";
}

interface I18nContextValue {
  lang: UiLanguage;
  setLang?: (lang: UiLanguage) => void;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({
  lang,
  setLang,
  children,
}: {
  lang: UiLanguage;
  setLang?: (lang: UiLanguage) => void;
  children: ReactNode;
}) {
  useEffect(() => {
    if (typeof document !== "undefined") {
      document.documentElement.lang = lang;
    }
  }, [lang]);

  return createElement(I18nContext.Provider, { value: { lang, setLang } }, children);
}

const PROVIDER_DISPLAY_NAMES_EN: Record<string, string> = {
  openai: "OpenAI",
  anthropic: "Anthropic",
  gemini: "Google Gemini",
  openrouter: "OpenRouter",
  groq: "Groq (Fast Whisper + LLM)",
  elevenlabs: "ElevenLabs (Scribe STT)",
  deepgram: "Deepgram (Nova STT)",
  assemblyai: "AssemblyAI (Universal STT)",
  fireworks: "Fireworks AI (Whisper + LLM)",
  ollama: "Ollama (Local / Offline)",
  "lm-studio": "LM Studio (Local)",
  "local-whisper": "Local Whisper (Offline STT)",
  "azure-openai": "Azure OpenAI",
  "custom-openai": "Custom (OpenAI-compatible)",
  deepseek: "DeepSeek",
  mistral: "Mistral AI (Voxtral STT + LLM)",
  together: "Together AI",
  xai: "xAI (Grok)",
  "llama-cpp": "llama.cpp Server (Local)",
  jan: "Jan Local AI (Local)",
  "legacy-openai": "Legacy / Custom gateway",
};

const PROVIDER_NOTES_EN: Record<string, string> = {
  anthropic:
    "Chat Messages API. Enable a separate transcription provider below for speech-to-text.",
  gemini: "Gemini OpenAI-compatible endpoint.",
  openrouter:
    "200+ LLMs with one API key (Claude, GPT, Gemini, DeepSeek, etc.). For audio transcription, enable a separate STT provider below (e.g., Groq, OpenAI, or Local Whisper).",
  groq: "Ultra-fast Whisper transcription and LLM.",
  elevenlabs:
    "ElevenLabs Scribe v2/v1 speech-to-text with xi-api-key authentication. Excellent accuracy across Turkish and 90+ languages.",
  deepgram:
    "Deepgram Nova-3 / Nova-2 streaming-grade speech-to-text with smart formatting and keyterm boosting.",
  assemblyai:
    "AssemblyAI Universal / Slam-1 async transcription with automatic language detection and word boost.",
  fireworks:
    "Fast OpenAI-compatible LLM inference plus low-latency Whisper v3 Turbo speech-to-text.",
  mistral:
    "Mistral LLMs plus Voxtral STT (voxtral-mini-latest) for multilingual audio transcription.",
  ollama:
    "100% local LLM — any installed Ollama model is auto-detected. No API key required; choose Local Whisper or a cloud provider for transcription.",
  "lm-studio": "Local LM Studio server — any loaded model is auto-detected. No API key required.",
  "local-whisper":
    "Local OpenAI-compatible Whisper server (faster-whisper-server, whisper.cpp, Speaches) — any installed Whisper model works. No API key required.",
  "azure-openai":
    "Base URL: https://{resource}.openai.azure.com/openai/deployments/{deployment}",
  "custom-openai":
    "Any OpenAI-compatible gateway. Base URL should point to the /v1 root.",
  "llama-cpp": "Local llama-server (port 9931 or 8080). No API key required.",
  jan: "Local Jan desktop server. No API key required.",
  "legacy-openai":
    "Legacy full chat/completions URL. Not the default production path; select explicitly if needed.",
};

export function getLocalizedProviderDisplayName(
  providerId: string,
  fallback: string,
  lang: UiLanguage
): string {
  if (lang === "en") {
    return PROVIDER_DISPLAY_NAMES_EN[providerId] ?? fallback;
  }
  return fallback;
}

export function getLocalizedProviderNote(
  providerId: string,
  fallback: string | undefined,
  lang: UiLanguage
): string | undefined {
  if (lang === "en") {
    return PROVIDER_NOTES_EN[providerId] ?? fallback;
  }
  return PROVIDER_NOTES_TR[providerId] ?? fallback;
}

const PROVIDER_NOTES_TR: Record<string, string> = {
  anthropic:
    "Sohbet için Messages API kullanılır. Yazıya döküm için aşağıdan bir transkripsiyon sağlayıcısı seçin.",
  gemini: "Gemini'nin OpenAI uyumlu uç noktası.",
  openrouter:
    "Tek API anahtarıyla birçok model. Yazıya döküm için aşağıdan ayrı bir STT sağlayıcısı (Groq, OpenAI veya Yerel Whisper) seçin.",
  groq: "Hızlı Whisper transkripsiyonu ve LLM.",
  elevenlabs:
    "xi-api-key ile çalışan ElevenLabs Scribe v2/v1 konuşma tanıma servisi. Türkçe ve 90'dan fazla dilde yüksek doğruluk sunar.",
  deepgram:
    "Akıllı biçimlendirme ve anahtar terim desteğiyle hızlı Deepgram Nova-3 / Nova-2 transkripsiyon servisi.",
  assemblyai:
    "Otomatik dil algılama ve kelime güçlendirme destekli AssemblyAI Universal / Slam-1 transkripsiyon servisi.",
  fireworks:
    "Hızlı OpenAI uyumlu LLM çıkarımı ve düşük gecikmeli Whisper v3 Turbo konuşma tanıma desteği.",
  mistral:
    "Mistral LLM modelleri ve çok dilli ses transkripsiyonu için Voxtral STT (voxtral-mini-latest) desteği.",
  ollama:
    "Yerel LLM. Ollama'da yüklü modeller otomatik listelenir; tek bir model zorunlu değildir. API anahtarı gerekmez. Yazıya döküm için Yerel Whisper veya bir bulut sağlayıcı seçin.",
  "lm-studio":
    "Yerel LM Studio sunucusu. Yüklü modeller otomatik listelenir. API anahtarı gerekmez.",
  "local-whisper":
    "Yerel OpenAI uyumlu Whisper sunucusu. Kurulu modeller otomatik listelenir. API anahtarı gerekmez.",
  "azure-openai":
    "Base URL: https://{resource}.openai.azure.com/openai/deployments/{deployment}",
  "custom-openai":
    "OpenAI uyumlu herhangi bir geçit. Sunucu adresi /v1 kökünü göstermelidir.",
  "llama-cpp": "Yerel llama-server (9931 veya 8080). API anahtarı gerekmez.",
  jan: "Yerel Jan masaüstü sunucusu. API anahtarı gerekmez.",
  "legacy-openai":
    "Eski tam chat/completions URL'si. Varsayılan yol değildir; gerekirse açıkça seçin.",
};

export function getLocalizedServerName(
  providerId: string,
  fallback: string,
  lang: UiLanguage
): string {
  if (lang === "en" && providerId === "local-whisper") {
    return "Local Whisper / Speaches";
  }
  return fallback;
}

const tr = {
  common: {
    save: "Kaydet",
    saving: "Kaydediliyor…",
    savedCheck: "Kaydedildi ✓",
    cancel: "İptal Et",
    delete: "Sil",
    close: "Kapat",
    browse: "Gözat",
    refresh: "Yenile",
    back: "Geri",
    next: "İleri",
    loading: "Yükleniyor…",
    clearSearch: "Aramayı temizle",
    optional: "isteğe bağlı",
    modelCount: (n: number) => `${n} model`,
    legacySuffix: " (eski)",
  },
  app: {
    commandsBtn: "Komutlar",
    openCommandPaletteAria: "Komutları aç",
    mainNavAria: "Ana menü",
    navRecording: "Kayıt",
    navProcessing: "İşleniyor",
    navNotes: "Notlar",
    navActions: "Görevler",
    navSettings: "Ayarlar",
    recordingActiveAria: "Kayıt aktif",
    recordingActiveTitle: "Kayıt devam ediyor",
    meetingOpenAria: (name: string) => `${name} açık`,
    meetingRunningTitle: (name: string) => `${name} çalışıyor`,
    openTasksAria: (n: number) => `${n} açık görev`,
    webPreview: "Web Önizleme",
    startSetup: "Kurulumu Başlat",
    providerSetupNeeded: "Kurulum",
    providerLocalMode: "Yerel",
    providerReady: "Hazır",
    providerSetupTitle:
      "API sağlayıcısı yapılandırması gerekli — Ayarlar'a gitmek için tıklayın",
    providerLocalTitle: "Yerel / çevrimdışı mod hazır — Ayarlar için tıklayın",
    providerActiveTitle: (name: string) => `Aktif sağlayıcı: ${name}`,
    toggleThemeAria: "Temayı değiştir",
    switchToLight: "Açık temaya geç",
    switchToDark: "Koyu temaya geç",
    languageSwitchAria: "Uygulama dili",
    languageChangedEn: "Language switched to English",
    languageChangedTr: "Dil Türkçe olarak değiştirildi",
    themeLightEnabled: "Editöryal Açık tema etkin",
    themeDarkEnabled: "Studio Koyu tema etkin",
    configSaved: "Ayarlar kaydedildi",
    configSavedWithoutKey:
      "Ayarlar kaydedildi (AI için API anahtarını daha sonra ekleyebilirsiniz)",
    configSaveFailed: (msg: string) => `Ayarlar kaydedilemedi: ${msg}`,
    localModelNone:
      "Yerel bir sohbet modeli bulunamadı. Not üretmeden önce Ayarlar'dan bir model seçin.",
    localModelChoose:
      "Birden fazla yerel model var. Hangisini kullanacağınızı Ayarlar'dan seçin.",
    localModelSelected: (name: string) => `Yerel notlar için ${name} seçildi.`,
    meetingNotificationBody: (name: string) =>
      `${name} açık görünüyor — MeetBrief ile kayda başlayabilirsiniz.`,
    notesReadyNotification: "Toplantı notları hazır!",
    importedRecordingDefault: "İçe Aktarılan Kayıt",
    filePickFailed: (msg: string) => `Dosya seçilemedi: ${msg}`,
    noteDeleted: "Not silindi",
    noteDeleteFailed: (msg: string) => `Silinemedi: ${msg}`,
    floatingControlsAria: "Aktif kayıt kontrolleri",
    resumeRecordingAria: "Kayda devam et",
    pauseRecordingAria: "Kaydı duraklat",
    resumeTitle: "Devam et",
    pauseTitle: "Duraklat",
    stopRecordingAria: "Kaydı durdur",
    stopTitle: "Durdur",
    returnToStudio: "Stüdyoya Dön",
    dismissNotificationAria: "Bildirimi kapat",
  },
  recording: {
    subtitle: "Toplantı sesini sessizce yakala, yapılandırılmış notlara dönüştür.",
    offlineReady: "Çevrimdışı / yerel mod hazır",
    recoveredMeetingDefault: "Kurtarılan Toplantı",
    orphanedFound: "Yarım kalan kayıt bulundu",
    unnamedRecording: "Adsız kayıt",
    audioChunksCount: (n: number) => `${n} ses parçası`,
    recoverAndProcess: "Kurtar ve İşle",
    orphanedDeleted: "Yarım kalan kayıt silindi",
    orphanedDeleteFailed: "Yarım kalan kayıt silinemedi.",
    recordingCancelled: "Kayıt iptal edildi",
    bookmarkAdded: "Önemli an yer imi eklendi",
    audioSelectError: "Ses dosyası seçilirken bir sorun oluştu.",
    dropPathError:
      'Dosya yolu alınamadı. Lütfen "Ses Dosyası İçe Aktar" düğmesini kullanın.',
    warnNoApiKey:
      "API anahtarı henüz girilmedi — not üretimi için Ayarlar'dan yapılandırın.",
    warnNoLocalModel:
      "Yerel sağlayıcı için bir sohbet modeli seçilmedi. Not üretmeden önce Ayarlar'dan bir model seçin.",
    warnTxNotReady:
      "Transkripsiyon sağlayıcısı hazır değil. Ayarlar'dan API anahtarını veya URL'yi kontrol edin.",
    warnNoTxSupport: (name: string) =>
      `${name} ses transkripsiyonunu desteklemiyor. Ayarlar'dan ayrı bir transkripsiyon sağlayıcısı seçin.`,
    selectedProviderFallback: "Seçili sağlayıcı",
    setupBtn: "Kurulum",
    goToSettings: "Ayarlar'a Git",
    meetingsDetected: (names: string) =>
      `${names} açık görünüyor — kayda başlamak ister misiniz?`,
    sourceBrowser: "Tarayıcı",
    sourceDesktop: "Masaüstü",
    startRecording: "Kaydı Başlat",
    startRecordingAria: "Kaydı başlat",
    dismissMeetingBannerAria: "Toplantı uyarısını kapat",
    errorPrefix: (msg: string) => `Hata: ${msg}`,
    emptyAudioWarning:
      "Kayıtta ses algılanamadı. Lütfen ses kaynağını kontrol edip tekrar deneyin.",
    meetingTitlePlaceholder: "Toplantı adı (isteğe bağlı)",
    meetingTitleAria: "Toplantı adı",
    templateCaption: "Şablon",
    importAudioBtn: "Ses Dosyası İçe Aktar",
    consentReminder:
      "KVKK, GDPR ve yerel yasalar gereği kayda başlamadan önce katılımcılara bilgi verin.",
    statusPaused: "Duraklatıldı",
    statusRecording: "Kayıt",
    chunksProcessed: (n: number) => `${n} bölüm işlendi`,
    recordingDurationAria: "Kayıt süresi",
    audioLevelsAria: "Ses seviyeleri",
    systemAudio: "Sistem Sesi",
    systemAudioLevelAria: "Sistem sesi seviyesi",
    microphone: "Mikrofon",
    micLevelAria: "Mikrofon seviyesi",
    micOff: "Kapalı",
    resumeBtn: "Devam Et",
    pauseBtn: "Duraklat",
    resumeAria: "Kaydı devam ettir",
    pauseAria: "Kaydı duraklat",
    micMutedBtn: "Mikrofon Kapalı",
    micActiveBtn: "Mikrofon Açık",
    unmuteAria: "Mikrofonu aç",
    muteAria: "Mikrofonu kapat",
    stopBtn: "Kaydı Bitir",
    stopAria: "Kaydı bitir",
    cancelConfirm: "Emin misin? Kayıt silinecek",
    cancelBtn: "Kaydı İptal Et",
    cancelAria: "Kaydı iptal et",
    quickStripAria: "Son notlar ve açık görevler",
    openTaskCountLabel: (n: number) => `${n} açık görev`,
    shortcutsAria: "Klavye kısayolları",
    shortcutsTitle: "Kısayollar",
    shortcutStop: "Kaydı durdur",
    shortcutStart: "Kaydı başlat",
    shortcutPause: "Duraklat / devam et",
    shortcutMute: "Mikrofonu sustur/aç",
    shortcutBookmark: "Hızlı yer imi ekle",
    meetingTypes: {
      general: "Genel",
      detailed: "Detaylı Not",
      keypoints: "Ana noktalar",
      standup: "Standup",
      planning: "Planlama",
      retrospective: "Retrospektif",
      "one-on-one": "1:1",
      "client-call": "Müşteri",
      "tech-review": "Teknik İnceleme",
    },
  },
  bookmarks: {
    barAria: "Canlı yer imleri",
    title: "Canlı Yer İmi",
    kinds: {
      highlight: "Önemli",
      decision: "Karar",
      action: "Görev",
      question: "Soru",
    },
    addKindTitle: (time: string, label: string) =>
      `${time} anına ${label} yer imi ekle`,
    inputPlaceholder: "Hızlı not yaz ve Enter'a bas...",
    inputAria: "Hızlı toplantı notu",
    addBtn: "Ekle",
    listAria: "Eklenen yer imleri",
    itemPlaceholder: "Not ekle...",
    itemNoteAria: (time: string) => `${time} yer imi notu`,
    removeAria: "Yer imini sil",
  },
  notesList: {
    title: "Toplantı Notları",
    countAria: "Not sayısı",
    countFiltered: (shown: number, total: number) => `${shown} / ${total} not`,
    countAll: (total: number) => `${total} not`,
    searchPlaceholder: "Ara (başlık, tarih, etiket veya içerik)...",
    searchAria: "Not ara",
    statsAria: "Arşiv istatistikleri",
    statNotes: "not",
    statPinned: "sabitli",
    statOpen: "açık",
    statCompletedTasks: "tamamlanan görev",
    removeTagFilterAria: (tag: string) => `${tag} etiket filtresini kaldır`,
    loadingSr: "Notlar yükleniyor...",
    emptyFilteredTitle: "Eşleşen not bulunamadı",
    emptyAllTitle: "Henüz toplantı notu yok",
    emptyFilteredDesc: "Aramanızla eşleşen not bulunamadı.",
    emptyAllDesc: "Bir kayıt yaparak başlayın.",
    pinnedToast: "Not sabitlendi",
    unpinnedToast: "Sabitleme kaldırıldı",
    pinUpdateFailed: "Sabitleme durumu güncellenemedi.",
    unpinAria: "Sabitlemeyi kaldır",
    pinAria: "Notu sabitle",
  },
  actions: {
    sectionAria: "Görevler",
    title: "Görevler",
    subtitle: "Tüm toplantı notlarından toplanan görevler",
    copied: "Kopyalandı",
    copyOpen: "Açık Görevleri Kopyala",
    copiedToast: "Açık görevler panoya kopyalandı",
    copyFailed: "Panoya kopyalanamadı.",
    loadError: "Görevler yüklenirken bir hata oluştu.",
    saveToggleError: "Görev durumu kaynak nota kaydedilemedi.",
    summaryAria: "Görev özeti",
    filterOpen: "Açık",
    filterCompleted: "Tamamlanan",
    filterAll: "Tümü",
    statTotal: "Toplam",
    progressLabel: "İlerleme",
    progressAria: "Tamamlanma oranı",
    formatPercent: (n: number) => `%${n}`,
    filterGroupAria: "Görev filtresi",
    searchPlaceholder: "Görev, kişi veya toplantı ara...",
    searchAria: "Görev ara",
    loading: "Görevler yükleniyor...",
    emptySearchTitle: "Aramayla eşleşen görev bulunamadı",
    emptySearchDesc: "Farklı bir anahtar kelime deneyin veya filtreyi değiştirin.",
    emptyNoItemsTitle: "Henüz görev yok",
    emptyNoItemsDesc:
      "Toplantı notlarındaki onay kutuları burada otomatik olarak toplanır.",
    emptyOpenTitle: "Tüm görevler tamamlandı",
    emptyOpenDesc:
      "Açık görev kalmadı. Tamamlananları inceleyebilirsiniz.",
    emptyCompletedTitle: "Henüz tamamlanan görev yok",
    emptyCompletedDesc: "Açık görevleri işaretlediğinizde burada listelenir.",
    emptyDefaultTitle: "Gösterilecek görev yok",
    emptyDefaultDesc: "Seçili filtreye uygun görev bulunamadı.",
    showCompleted: "Tamamlananları göster",
    markOpenAria: (task: string) => `"${task}" görevini açık olarak işaretle`,
    markCompletedAria: (task: string) =>
      `"${task}" görevini tamamlandı olarak işaretle`,
    openSourceNoteAria: (title: string) => `${title} notunu aç`,
  },
  processing: {
    readyTitle: "Notlar Hazır",
    processingTitle: "İşleniyor",
    stepsAria: "İşlem adımları",
    steps: {
      transcribing: {
        label: "Transkripsiyon",
        hint: "Ses kayıtları metne dönüştürülüyor",
      },
      generating_notes: {
        label: "Not Üretimi",
        hint: "Yapay zeka özet ve görevleri çıkarıyor",
      },
      saving: {
        label: "Kayıt",
        hint: "Markdown not kaydediliyor ve geçici ses dosyaları temizleniyor",
      },
    },
    chunksProcessing: (total: number) => `0/${total} bölüm işleniyor...`,
    chunksPreDone: (n: number) =>
      `${n} bölüm zaten hazır, kalanlar işleniyor...`,
    chunksProgress: (done: number, total: number) =>
      `${done}/${total} bölüm işlendi`,
    generatingProgress: "Yapay zeka notları oluşturuyor...",
    savingProgress: "Not kaydediliyor...",
    cancelAria: "İşlemi iptal et",
    readyWithCleanup: "Notlar hazır · Geçici ses dosyaları cihazdan silindi",
    readySimple: "Notlar hazır!",
    viewNote: "Notu Görüntüle",
    livePreview: "Canlı Önizleme",
    errorPrefix: (msg: string) => `Hata: ${msg}`,
    retryAria: "Başarısız adımdan yeniden dene",
    retrying: "Deneniyor...",
    retry: "Yeniden Dene",
    backAria: "Kayıt ekranına geri dön",
    backBtn: "Geri Dön",
    previewDuration: "Süre",
    previewParticipants: "Katılımcılar",
    previewSummary: "Özet",
    previewTopicFallback: "Konu",
    previewDecisions: "Kararlar",
    previewKeyDecisions: "Önemli Kararlar",
    previewOpenQuestions: "Açık Sorular",
    previewNextSteps: "Sonraki Adımlar",
  },
  settings: {
    title: "Ayarlar",
    subtitle:
      "Kayıt kaynakları, yapay zeka sağlayıcıları, depolama yolları ve arayüz tercihleri.",
    setupWizardBtn: "Kurulum Sihirbazı",
    categoriesAria: "Ayar kategorileri",
    categoriesLabel: "Kategoriler",
    nav: {
      recording: "Kayıt & Algılama",
      language: "Dil & Şablonlar",
      ai: "Yapay Zeka (API)",
      storage: "Depolama & Obsidian",
      appearance: "Görünüm & Kısayollar",
    },
    secRecordingTitle: "Kayıt ve algılama",
    secRecordingDesc:
      "Ses kaynakları, transkripsiyon çalışma modu ve toplantı algılama tercihleri.",
    recordModeLabel: "Kayıt Modu",
    recordModeMeeting: "Toplantı Modu",
    recordModeMicOnly: "Sadece Mikrofon",
    recordModeMeetingHint:
      "Hem karşı tarafın sesini (sistem sesi) hem de sizin sesinizi (mikrofon) aynı anda yakalar.",
    recordModeMicHint:
      "Yalnızca mikrofon kaydı — sadece kendi sesiniz kaydedilir.",
    micLabel: "Mikrofon",
    defaultMic: "Varsayılan Mikrofon",
    defaultTag: " (varsayılan)",
    micHint: "Kayıtta kullanılacak mikrofon cihazını seçin.",
    txModeLabel: "Transkripsiyon Modu",
    txModeBackground: "Arka Plan (Hızlı)",
    txModeClassic: "Klasik",
    txModeBgHint:
      "Kayıt sırasında ses bölümleri arka planda yazıya dökülür. Toplantı bitince yalnızca not üretimi beklenir.",
    txModeClassicHint:
      "Tüm transkripsiyon ve not üretimi toplantı bittikten sonra yapılır.",
    defaultMeetingTypeLabel: "Varsayılan Toplantı Türü",
    defaultMeetingTypeHint:
      "Not üretiminde kullanılacak varsayılan toplantı şablonu.",
    meetingNotifyLabel: "Toplantı uygulaması algılandığında bildirim gönder",
    meetingNotifyHint:
      "Zoom, Microsoft Teams, Discord, Slack, Webex veya Google Meet açıldığında tek seferlik hatırlatma gösterir.",
    secLanguageTitle: "Dil & Özel Şablonlar",
    secLanguageDesc:
      "Konuşma tanıma dili, üretilen not dili ve özel toplantı şablonları.",
    txLangLabel: "Transkripsiyon Dili",
    txLangAuto: "Otomatik Algıla",
    outputLangLabel: "Not Çıktı Dili",
    outputLangAuto: "Transkript Dilinde",
    vocabLabel: "Özel Terim Sözlüğü",
    vocabPlaceholder: "Örn. MeetBrief, Kubernetes, OKR, Q4, Acme Corp",
    vocabHint:
      "Kısaltmalar, ürün adları, teknik terimler veya şirket isimlerini virgülle ayırarak girin. Whisper transkripsiyon doğruluğunu belirgin şekilde artırır.",
    customTemplatesLabel: "Özel Toplantı Şablonları",
    deleteTemplateAria: (name: string) => `${name} şablonunu sil`,
    newTplNamePlaceholder: "Şablon adı (örn. Müşteri Görüşmesi)",
    newTplNameAria: "Yeni şablon adı",
    newTplInstructionsPlaceholder:
      "AI için özel yönergeler (örn. Müşteri beklentileri, bütçe ve sonraki adımları vurgula)",
    newTplInstructionsAria: "Yeni şablon yönergeleri",
    addTemplateBtn: "+ Şablon Ekle",
    templateAddedToast: (name: string) =>
      `"${name}" şablonu eklendi — kaydetmek için Kaydet'e basın`,
    templateRemovedToast:
      "Şablon kaldırıldı — kaydetmek için Kaydet'e basın",
    secAiTitle: "Yapay zeka — not üretimi",
    secAiDesc:
      "Bulut veya yerel yapay zeka modelleriyle not üretimi ve transkripsiyon bağlantıları.",
    localDiscoveryTitle: "Yerel Sunucu Keşfi",
    localDiscoveryDesc:
      "Ollama, LM Studio, llama.cpp, Jan veya Speaches/Whisper sunucularını otomatik bulup tek tıkla bağlayın.",
    scanning: "Taranıyor…",
    scanLocalServers: "Yerel Sunucuları Tara",
    scanErrorFallback: "Yerel sunucu taraması sırasında bir hata oluştu.",
    kindTranscription: "Transkripsiyon",
    kindBoth: "Sohbet + yazıya döküm",
    kindChat: "Sohbet",
    runningPrefix: "Çalışıyor: ",
    selected: "Seçildi",
    connect: "Bağlan",
    noLocalServersFound:
      "Çalışan yerel yapay zeka sunucusu bulunamadı (Ollama 11434, LM Studio 1234, llama.cpp 9931/8080, Jan 1337, Yerel Whisper 8000 kontrol edildi).",
    serverAppliedToast: (name: string, model?: string) =>
      `${name}${model ? ` (${model})` : ""} ayarlara uygulandı — kalıcı olması için Kaydet'e basın`,
    providerLabel: "Sağlayıcı",
    apiKeyLabel: "API anahtarı",
    apiKeyOptionalSuffix: " (isteğe bağlı)",
    apiKeyLocalPlaceholder: "Yerel sunucu için gerekmez",
    apiKeyPlaceholder: "API anahtarı",
    toggleApiKeyAria: "API anahtarını göster/gizle",
    apiBaseUrlLabel: "API adresi",
    chatModelLabel: "Sohbet modeli",
    chatModelPlaceholder: "Modelleri getirin, listeden seçin",
    txModelPlaceholder: "Modelleri getirin, listeden seçin",
    txModelLabel: "Transkripsiyon modeli",
    currentModelSuffix: " (mevcut)",
    customModelOption: "Özel model adı gir...",
    fetchModels: "Modelleri Getir",
    fetchChatModelsAria: "Sohbet modellerini getir",
    fetchTxModelsAria: "Transkripsiyon modellerini getir",
    selectFromList: "Listeden seç",
    modelsEmpty: "Model listesi boş döndü.",
    modelsFetchFailed: "Modeller alınamadı.",
    modelAutoReplaced: (oldModel: string, newModel: string) =>
      `${oldModel} bu sağlayıcıda mevcut değil — otomatik olarak ${newModel} seçildi. Kaydet'e basın.`,
    modelsLoadedWithPick: (count: number, picked: string) =>
      `${count} kullanılabilir model yüklendi (${picked} seçildi).`,
    modelsLoaded: (count: number) => `${count} kullanılabilir model yüklendi.`,
    azureVersionLabel: "Azure API sürümü",
    testConnection: "Bağlantıyı test et",
    testing: "Test ediliyor…",
    invalidConnectionSettings: "Bağlantı ayarları geçersiz.",
    invalidTxSettings: "Transkripsiyon ayarları geçersiz.",
    chatProviderSectionTitle: "Notlar ve AI Sohbet Sağlayıcısı",
    chatProviderSectionDesc:
      "Toplantı özeti, aksiyon maddeleri, dönüştürmeler ve not sohbeti için kullanılır.",
    txProviderSectionTitle: "Transkripsiyon (Ses -> Metin) Sağlayıcısı",
    txProviderSectionDesc:
      "Sesi metne çevirmek için her zaman ayrı seçilir: ElevenLabs, Deepgram, AssemblyAI, Groq, OpenAI, Gemini, Mistral Voxtral, Fireworks AI veya Yerel Whisper.",
    copyFromChatProviderBtn: "Sohbet sağlayıcısından kopyala",
    copiedFromChatToast: (name: string) =>
      `Transkripsiyon ayarları ${name} sağlayıcısından kopyalandı`,
    separateTxToggle:
      "Transkripsiyon için ayrı sağlayıcı kullan (örn. Anthropic + Groq / Ollama + Yerel Whisper)",
    txProviderLabel: "Transkripsiyon Sağlayıcısı",
    txApiKeyLabel: "Transkripsiyon API anahtarı",
    txApiKeyPlaceholder: "Transkripsiyon API anahtarı",
    toggleTxApiKeyAria: "Transkripsiyon API anahtarını göster/gizle",
    txBaseUrlLabel: "Transkripsiyon sunucu adresi",
    txAzureVersionLabel: "Transkripsiyon Azure API sürümü",
    testTxConnection: "Transkripsiyon Bağlantısını Test Et",
    testTxConnectionAria: "Transkripsiyon bağlantısını test et",
    localWhisper: {
      title: "Tek Tıkla Yerel Whisper Kurulumu",
      subtitle:
        "Donanımınızı tarar, en uygun çevrimdışı Whisper modelini önerir ve tek tıkla kurup etkinleştirir.",
      rescan: "Donanımı Yeniden Tara",
      scanning: "Taranıyor…",
      loadingHardware: "Donanım bilgileri taranıyor…",
      desktopOnlyHint:
        "Tek tıkla yerel Whisper kurulumu MeetBrief masaüstü uygulamasında kullanılabilir.",
      loadError: "Donanım bilgileri okunamadı. Lütfen yeniden taramayı deneyin.",
      cpuLabel: "CPU",
      ramLabel: "RAM",
      gpuLabel: "GPU",
      diskLabel: "Boş Disk",
      appleSilicon: "Apple Silicon",
      cpuOnly: "Yalnızca CPU",
      coresShort: (n: number) => `${n} çekirdek`,
      vramShort: (gb: number) => `${gb} GB VRAM`,
      freeShort: (gb: number) => `${gb} GB boş`,
      pythonReady: (ver?: string) => (ver ? `Python ${ver}` : "Python hazır"),
      pythonMissing: "Python bulunamadı",
      statusRunning: (model: string, device?: string) =>
        `Çalışıyor: ${model}${device ? ` · ${device.toUpperCase()}` : ""}`,
      statusReadyToStart: "Kurulu · başlatmaya hazır",
      statusReadyToInstall: "Kuruluma hazır",
      statusPythonRequired: "Python gerekli",
      statusWorking: "Hazırlanıyor…",
      externalServerBadge: "Harici sunucu",
      tierRecommended: "Önerilen",
      tierCompatible: "Uyumlu",
      tierHeavy: "Ağır",
      tierUnsupported: "Yetersiz Donanım",
      installedBadge: "Kurulu",
      activeBadge: "Aktif",
      speedLabel: "Hız",
      turkishLabel: "Türkçe Kalite",
      sizeLabel: "Boyut",
      deviceLabel: "Cihaz",
      speedUltraFast: "Çok Hızlı",
      speedFast: "Hızlı",
      speedBalanced: "Dengeli",
      speedAccurate: "Hassas",
      qualityBasic: "Temel",
      qualityGood: "İyi",
      qualityGreat: "Çok İyi",
      qualityBest: "En İyi",
      reasons: {
        best_for_gpu: "GPU belleğiniz ve hızınız için en dengeli seçim.",
        best_for_cpu: "CPU üzerinde hız ve Türkçe kalitesi için ideal.",
        fast_lightweight: "Çok az bellek kullanır, anında başlar.",
        high_accuracy_gpu: "Maksimum doğruluk, yüksek VRAM ve disk gerektirir.",
        low_ram: "Bu model için kullanılabilir RAM miktarı sınırlı.",
        low_vram: "GPU belleği sınırlı; CPU modunda daha yavaş çalışabilir.",
        low_disk: "Yeterli boş disk alanı yok.",
        balanced_option: "Hız ve doğruluk arasında dengeli alternatif.",
      } as Record<string, string>,
      stages: {
        checking: "Sistem ve model kontrol ediliyor…",
        creating_venv: "İzole Python ortamı oluşturuluyor…",
        installing_runtime: "Whisper çalışma zamanı kuruluyor (faster-whisper)…",
        downloading_model: "Model indiriliyor ve doğrulanıyor…",
        starting_server: "Yerel Whisper sunucusu başlatılıyor…",
        ready: "Hazır! Ayarlar otomatik kaydediliyor…",
        error: "Kurulum sırasında bir hata oluştu.",
      } as Record<string, string>,
      installAndEnable: "Kur ve Etkinleştir",
      startAndEnable: "Başlat ve Etkinleştir",
      switchAndEnable: "Geçiş Yap ve Etkinleştir",
      activeButton: "Aktif",
      stopServer: "Sunucuyu Durdur",
      stopping: "Durduruluyor…",
      installing: "Kuruluyor…",
      starting: "Başlatılıyor…",
      showAllModels: (count: number) => `Tüm modelleri göster (${count})`,
      showFewerModels: "Daha az göster",
      pythonTitle: "Python 3.10+ gerekli",
      pythonBody:
        "Yerel Whisper sunucusunu izole bir ortamda çalıştırmak için bilgisayarınızda Python 3.10 veya üzeri kurulu olmalıdır. Tek bir komutla veya python.org üzerinden kurabilirsiniz.",
      pythonDownloadTip:
        "Alternatif olarak python.org/downloads adresinden kurup \"Add Python to PATH\" seçeneğini işaretleyin.",
      pythonCommandLabel: "Hızlı kurulum komutu",
      pythonRecheck: "Yeniden Kontrol Et",
      copyCommand: "Kopyala",
      copied: "Kopyalandı",
      configuredToast: (model: string) =>
        `Yerel Whisper (${model}) kuruldu, başlatıldı ve otomatik olarak etkinleştirildi.`,
      startedToast: (model: string) =>
        `Yerel Whisper (${model}) başlatıldı ve otomatik olarak etkinleştirildi.`,
      stoppedToast: "Yerel Whisper sunucusu durduruldu.",
      installErrorFallback: "Yerel Whisper başlatılamadı.",
      configuredNotice: (model: string) =>
        `Yerel Whisper (${model}) otomatik olarak yapılandırıldı ve kaydedildi.`,
      ariaRegion: "Tek tıkla yerel Whisper kurulumu",
      ariaProgress: "Yerel Whisper kurulum ilerlemesi",
    },
    secStorageTitle: "Depolama & Obsidian",
    secStorageDesc:
      "Toplantı notlarının ve ham ses kayıtlarının saklandığı klasörler.",
    notesDirLabel: "Notlar Dizini",
    notesDirPickerTitle: "Notlar dizinini seç",
    notesDirAria: "Notlar dizini seç",
    recordingsDirLabel: "Kayıtlar Dizini",
    recordingsDirPickerTitle: "Kayıtlar dizinini seç",
    recordingsDirAria: "Kayıtlar dizini seç",
    folderSelectedToast: "Klasör seçildi — kaydetmek için Kaydet'e basın",
    folderPickerFailed: "Klasör seçici açılamadı.",
    obsidianTitle: "Obsidian Entegrasyonu",
    obsidianVaultSelectLabel: "Vault Seçin",
    obsidianOffOption: "Kapalı — Obsidian'a gönderme",
    obsidianSelectedHint: (name: string) =>
      `Notlar "${name}" vault'una otomatik kopyalanacak.`,
    obsidianUnselectedHint:
      "Bir vault seçerseniz notlar otomatik olarak Obsidian'a kopyalanır.",
    obsidianManualLabel: "Vault yolu (isteğe bağlı)",
    obsidianPickerTitle: "Obsidian Vault seç",
    obsidianManualHint:
      "Obsidian kurulu değil veya vault bulunamadı. Manuel yol girebilir veya seçebilirsiniz.",
    secAppearanceTitle: "Görünüm & Kısayollar",
    secAppearanceDesc:
      "Uygulama dili, teması ve sistem geneli klavye kısayolları.",
    uiLanguageLabel: "Uygulama Dili",
    uiLanguageHint:
      "Tüm menüler, butonlar ve bildirimlerin arayüz dilini belirler.",
    themeLabel: "Tema",
    themeGroupAria: "Uygulama teması",
    themes: {
      dark: {
        label: "Studio Koyu",
        desc: "Düşük ışıkta odaklı, yüksek kontrastlı stüdyo arayüzü",
      },
      light: {
        label: "Editöryal Açık",
        desc: "Gündüz çalışması için temiz, kağıt hissi veren görünüm",
      },
    },
    shortcutsTitle: "Klavye Kısayolları",
    shortcutsAria: "Klavye kısayolları",
    scopeGlobal: "Genel",
    scopeInApp: "Uygulama içi",
    shortcutStartStop: "Kaydı Başlat / Durdur",
    shortcutPauseResume: "Kaydı Duraklat / Devam Et",
    shortcutMute: "Mikrofonu Sessize Al / Aç",
    shortcutBookmark: "Önemli An (Yer İmi) Ekle",
    shortcutPalette: "Komutları aç",
    saveCannot: (err: string) => `Kaydedilemedi: ${err}`,
    saveFailedGeneric: "Ayarlar kaydedilemedi. Lütfen tekrar deneyin.",
    saveFailedWithMsg: (msg: string) => `Ayarlar kaydedilemedi: ${msg}`,
    statusSaved: "Ayarlar kaydedildi ve uygulandı.",
    statusDirty: "Kaydedilmemiş değişiklikler var.",
    statusClean: "Tüm ayarlar güncel.",
    revertBtn: "Geri Al",
    revertedToast: "Kaydedilmemiş değişiklikler geri alındı",
    saveAria: "Ayarları kaydet",
  },
  onboarding: {
    dialogAria: "Hızlı kurulum sihirbazı",
    title: "Hızlı Kurulum Sihirbazı",
    subtitle:
      "MeetBrief'i birkaç saniyede bulut veya tamamen yerel olarak hazırlayın.",
    closeAria: "Kurulum sihirbazını kapat",
    stepsAria: "Kurulum adımları",
    steps: {
      1: "Mod & Sağlayıcı",
      2: "Bağlantı Testi",
      3: "Dil, Tema & Bitir",
    },
    cloudTitle: "Bulut AI",
    cloudDesc:
      "En yüksek hız ve doğruluk — OpenAI, Groq, Anthropic ve daha fazlası.",
    localTitle: "%100 Yerel & Çevrimdışı",
    localDesc:
      "Veriler cihazınızdan çıkmaz. Ollama, LM Studio veya Yerel Whisper.",
    selectProviderLabel: "Sağlayıcı Seçin",
    selectLocalLabel: "Yerel Sunucu Seçin",
    localWhisperChip: "Yerel Whisper",
    scanNotFound:
      "Açık yerel sunucu algılanamadı. Ollama veya LM Studio'yu başlatıp tekrar tarayabilir ya da manuel devam edebilirsiniz.",
    apiKeyPlaceholder: "API anahtarınızı yapıştırın",
    baseUrlLabel: "Sunucu adresi",
    txModelLabel: "Transkripsiyon Modeli",
    txProviderLabel: "Transkripsiyon (Ses -> Metin) Sağlayıcısı",
    txProviderHint:
      "Sesi metne çevirecek sağlayıcıyı seçin (ElevenLabs, Deepgram, AssemblyAI, Groq, OpenAI, Gemini, Mistral Voxtral, Fireworks veya Yerel Whisper).",
    txSameAsChatHint:
      "Sohbet sağlayıcısıyla aynı API anahtarı ve adres otomatik kullanılır.",
    txApiKeyLabel: "Transkripsiyon API anahtarı",
    modelLabel: "Model",
    loadingModels: "Kullanılabilir modeller yükleniyor…",
    modelAutoReplaced: (oldModel: string, best: string) =>
      `${oldModel} mevcut değil — otomatik olarak ${best} seçildi.`,
    modelsLoadedSimple: (count: number) => `${count} model yüklendi.`,
    modelsLoadedAvailable: (count: number) =>
      `${count} kullanılabilir model yüklendi.`,
    textOnlyProviderNote: (name: string) =>
      `Not: ${name} yalnızca metin üretimini destekler. Ses transkripsiyonu için kurulum sonrasında Ayarlar > Yapay Zeka bölümünden ayrı bir sağlayıcı (örn. Groq veya Yerel Whisper) seçebilirsiniz.`,
    testConnection: "Bağlantıyı Test Et",
    uiLanguageLabel: "Uygulama Dili",
    themeLabel: "Görünüm Teması",
    darkDesc: "Yüksek kontrastlı, göz yormayan stüdyo atmosferi.",
    lightDesc: "Gündüz kullanımı için ferah, kağıt hissi veren yüzeyler.",
    summaryLabel: "Özet",
    summaryProvider: "Sağlayıcı",
    summaryMode: "Mod",
    summaryNote:
      "Tüm ayarları daha sonra Ayarlar ekranından değiştirebilirsiniz.",
    saveFailedDisk:
      "Ayarlar kaydedilemedi. Lütfen disk izinlerini kontrol edip tekrar deneyin.",
    notNow: "Şimdi Değil",
    finishBtn: "Stüdyoya Geç",
  },
  palette: {
    dialogAria: "Komutlar",
    searchPlaceholder: "Eylem veya not ara...",
    searchAria: "Komut veya not ara",
    resultsAria: "Sonuçlar",
    groupActions: "Eylemler",
    groupNotesLoading: "Notlar yükleniyor...",
    groupRecentNotes: "Son Notlar",
    empty: (q: string) => `"${q}" ile eşleşen komut veya not bulunamadı.`,
    footerNavigate: "Gezin",
    footerRun: "Çalıştır",
    footerClose: "Kapat",
    stopRecording: "Kaydı durdur",
    startRecording: "Kaydı başlat",
    pauseResume: "Duraklat / Devam et",
    toggleMic: "Mikrofonu kapat / aç",
    goProcessing: "İşlem ekranına git",
    goRecording: "Kayıt ekranına git",
    goNotes: "Notlar'a git",
    goActions: "Görevler'e Git",
    importAudio: "Ses Dosyası İçe Aktar",
    setupWizard: "Kurulum Sihirbazı",
    goSettings: "Ayarlar'a git",
    switchToLight: "Açık temaya geç",
    switchToDark: "Koyu temaya geç",
    switchLanguage: "Switch to English (EN)",
  },
};

export type I18nDictionary = typeof tr;

const en: I18nDictionary = {
  common: {
    save: "Save",
    saving: "Saving…",
    savedCheck: "Saved ✓",
    cancel: "Cancel",
    delete: "Delete",
    close: "Close",
    browse: "Browse",
    refresh: "Refresh",
    back: "Back",
    next: "Next",
    loading: "Loading…",
    clearSearch: "Clear search",
    optional: "optional",
    modelCount: (n: number) => `${n} ${n === 1 ? "model" : "models"}`,
    legacySuffix: " (legacy)",
  },
  app: {
    commandsBtn: "Commands",
    openCommandPaletteAria: "Open commands",
    mainNavAria: "Main navigation",
    navRecording: "Capture",
    navProcessing: "Processing",
    navNotes: "Notes",
    navActions: "Tasks",
    navSettings: "Settings",
    recordingActiveAria: "Recording active",
    recordingActiveTitle: "Recording in progress",
    meetingOpenAria: (name: string) => `${name} open`,
    meetingRunningTitle: (name: string) => `${name} running`,
    openTasksAria: (n: number) => `${n} open tasks`,
    webPreview: "Web Preview",
    startSetup: "Start Setup",
    providerSetupNeeded: "Setup",
    providerLocalMode: "Local",
    providerReady: "Ready",
    providerSetupTitle:
      "AI provider configuration required — click to open Settings",
    providerLocalTitle: "Local / offline mode ready — click for Settings",
    providerActiveTitle: (name: string) => `Active provider: ${name}`,
    toggleThemeAria: "Toggle theme",
    switchToLight: "Switch to light theme",
    switchToDark: "Switch to dark theme",
    languageSwitchAria: "App language",
    languageChangedEn: "Language switched to English",
    languageChangedTr: "Dil Türkçe olarak değiştirildi",
    themeLightEnabled: "Editorial Light theme enabled",
    themeDarkEnabled: "Studio Dark theme enabled",
    configSaved: "Settings saved",
    configSavedWithoutKey:
      "Settings saved (you can add an AI API key later)",
    configSaveFailed: (msg: string) => `Could not save settings: ${msg}`,
    localModelNone:
      "No local chat model was found. Open Settings and choose a model before generating notes.",
    localModelChoose:
      "Several local models are available. Open Settings and choose which one to use.",
    localModelSelected: (name: string) => `Using ${name} for local notes.`,
    meetingNotificationBody: (name: string) =>
      `${name} looks open — start capturing with MeetBrief.`,
    notesReadyNotification: "Meeting notes are ready!",
    importedRecordingDefault: "Imported Recording",
    filePickFailed: (msg: string) => `Could not select file: ${msg}`,
    noteDeleted: "Note deleted",
    noteDeleteFailed: (msg: string) => `Could not delete: ${msg}`,
    floatingControlsAria: "Active recording controls",
    resumeRecordingAria: "Resume recording",
    pauseRecordingAria: "Pause recording",
    resumeTitle: "Resume",
    pauseTitle: "Pause",
    stopRecordingAria: "Stop recording",
    stopTitle: "Stop",
    returnToStudio: "Return to Studio",
    dismissNotificationAria: "Dismiss notification",
  },
  recording: {
    subtitle: "Capture meeting audio quietly, turn it into structured notes.",
    offlineReady: "Offline / local mode ready",
    recoveredMeetingDefault: "Recovered Meeting",
    orphanedFound: "Unfinished recording found",
    unnamedRecording: "Untitled recording",
    audioChunksCount: (n: number) =>
      `${n} audio ${n === 1 ? "chunk" : "chunks"}`,
    recoverAndProcess: "Recover & Process",
    orphanedDeleted: "Unfinished recording deleted",
    orphanedDeleteFailed: "Could not delete unfinished recording.",
    recordingCancelled: "Recording cancelled",
    bookmarkAdded: "Highlight bookmark added",
    audioSelectError: "Could not select the audio file.",
    dropPathError:
      'Could not read file path. Please use the "Import Audio File" button.',
    warnNoApiKey:
      "No API key configured yet — set up a provider in Settings to generate notes.",
    warnNoLocalModel:
      "No chat model is selected for the local provider. Open Settings and choose one before generating notes.",
    warnTxNotReady:
      "Transcription provider is not ready. Check your API key or Base URL in Settings.",
    warnNoTxSupport: (name: string) =>
      `${name} does not support audio transcription. Enable a separate transcription provider in Settings.`,
    selectedProviderFallback: "Selected provider",
    setupBtn: "Setup",
    goToSettings: "Open Settings",
    meetingsDetected: (names: string) =>
      `${names} detected — would you like to start recording?`,
    sourceBrowser: "Browser",
    sourceDesktop: "Desktop",
    startRecording: "Start Recording",
    startRecordingAria: "Start recording",
    dismissMeetingBannerAria: "Dismiss meeting banner",
    errorPrefix: (msg: string) => `Error: ${msg}`,
    emptyAudioWarning:
      "No audio detected in recording. Please check your audio source and try again.",
    meetingTitlePlaceholder: "Meeting title (optional)",
    meetingTitleAria: "Meeting title",
    templateCaption: "Template",
    importAudioBtn: "Import Audio File",
    consentReminder:
      "Inform participants before recording in compliance with GDPR, KVKK, and local consent laws.",
    statusPaused: "Paused",
    statusRecording: "Recording",
    chunksProcessed: (n: number) =>
      `${n} ${n === 1 ? "segment" : "segments"} processed`,
    recordingDurationAria: "Recording duration",
    audioLevelsAria: "Audio levels",
    systemAudio: "System Audio",
    systemAudioLevelAria: "System audio level",
    microphone: "Microphone",
    micLevelAria: "Microphone level",
    micOff: "Muted",
    resumeBtn: "Resume",
    pauseBtn: "Pause",
    resumeAria: "Resume recording",
    pauseAria: "Pause recording",
    micMutedBtn: "Mic Muted",
    micActiveBtn: "Mic On",
    unmuteAria: "Unmute microphone",
    muteAria: "Mute microphone",
    stopBtn: "Stop Recording",
    stopAria: "Stop recording",
    cancelConfirm: "Are you sure? Recording will be deleted",
    cancelBtn: "Cancel Recording",
    cancelAria: "Cancel recording",
    quickStripAria: "Recent notes and open tasks",
    openTaskCountLabel: (n: number) => `${n} open ${n === 1 ? "task" : "tasks"}`,
    shortcutsAria: "Keyboard shortcuts",
    shortcutsTitle: "Shortcuts",
    shortcutStop: "Stop recording",
    shortcutStart: "Start recording",
    shortcutPause: "Pause / resume",
    shortcutMute: "Mute / unmute mic",
    shortcutBookmark: "Add quick bookmark",
    meetingTypes: {
      general: "General",
      detailed: "Detailed Notes",
      keypoints: "Key Points",
      standup: "Standup",
      planning: "Planning",
      retrospective: "Retrospective",
      "one-on-one": "1:1",
      "client-call": "Client Call",
      "tech-review": "Tech Review",
    },
  },
  bookmarks: {
    barAria: "Live bookmarks",
    title: "Live Bookmarks",
    kinds: {
      highlight: "Highlight",
      decision: "Decision",
      action: "Action",
      question: "Question",
    },
    addKindTitle: (time: string, label: string) =>
      `Add ${label} bookmark at ${time}`,
    inputPlaceholder: "Type a quick note and press Enter...",
    inputAria: "Quick meeting note",
    addBtn: "Add",
    listAria: "Added bookmarks",
    itemPlaceholder: "Add note...",
    itemNoteAria: (time: string) => `Bookmark note at ${time}`,
    removeAria: "Remove bookmark",
  },
  notesList: {
    title: "Meeting Notes",
    countAria: "Note count",
    countFiltered: (shown: number, total: number) =>
      `${shown} / ${total} notes`,
    countAll: (total: number) => `${total} ${total === 1 ? "note" : "notes"}`,
    searchPlaceholder: "Search (title, date, tag, or content)...",
    searchAria: "Search notes",
    statsAria: "Archive statistics",
    statNotes: "notes",
    statPinned: "pinned",
    statOpen: "open",
    statCompletedTasks: "completed tasks",
    removeTagFilterAria: (tag: string) => `Remove ${tag} tag filter`,
    loadingSr: "Loading notes...",
    emptyFilteredTitle: "No matching notes found",
    emptyAllTitle: "No meeting notes yet",
    emptyFilteredDesc: "No notes matched your current search or filter.",
    emptyAllDesc: "Start a recording to create your first note.",
    pinnedToast: "Note pinned",
    unpinnedToast: "Note unpinned",
    pinUpdateFailed: "Could not update pin state.",
    unpinAria: "Unpin note",
    pinAria: "Pin note",
  },
  actions: {
    sectionAria: "Action items",
    title: "Tasks",
    subtitle: "Action items aggregated across all meeting notes",
    copied: "Copied",
    copyOpen: "Copy Open Tasks",
    copiedToast: "Open tasks copied to clipboard",
    copyFailed: "Could not copy to clipboard.",
    loadError: "Failed to load tasks.",
    saveToggleError: "Could not save task status to source note.",
    summaryAria: "Task summary",
    filterOpen: "Open",
    filterCompleted: "Completed",
    filterAll: "All",
    statTotal: "Total",
    progressLabel: "Progress",
    progressAria: "Completion rate",
    formatPercent: (n: number) => `${n}%`,
    filterGroupAria: "Task filter",
    searchPlaceholder: "Search task, assignee, or meeting...",
    searchAria: "Search tasks",
    loading: "Loading tasks...",
    emptySearchTitle: "No tasks match your search",
    emptySearchDesc: "Try a different keyword or switch filters.",
    emptyNoItemsTitle: "No action items yet",
    emptyNoItemsDesc:
      "Checkboxes from your meeting notes automatically appear here.",
    emptyOpenTitle: "All tasks completed",
    emptyOpenDesc: "No open action items left. You can review completed ones.",
    emptyCompletedTitle: "No completed tasks yet",
    emptyCompletedDesc: "Checked-off tasks will appear here.",
    emptyDefaultTitle: "No tasks to show",
    emptyDefaultDesc: "No action items match the selected filter.",
    showCompleted: "Show completed",
    markOpenAria: (task: string) => `Mark "${task}" as open`,
    markCompletedAria: (task: string) => `Mark "${task}" as completed`,
    openSourceNoteAria: (title: string) => `Open note ${title}`,
  },
  processing: {
    readyTitle: "Notes Ready",
    processingTitle: "Processing",
    stepsAria: "Processing steps",
    steps: {
      transcribing: {
        label: "Transcription",
        hint: "Converting recorded audio to text",
      },
      generating_notes: {
        label: "Note Generation",
        hint: "AI is extracting summary, decisions, and action items",
      },
      saving: {
        label: "Saving",
        hint: "Saving Markdown note and wiping temporary audio files",
      },
    },
    chunksProcessing: (total: number) => `Processing 0/${total} chunks...`,
    chunksPreDone: (n: number) =>
      `${n} chunks already transcribed, processing remaining...`,
    chunksProgress: (done: number, total: number) =>
      `${done}/${total} chunks transcribed`,
    generatingProgress: "AI is generating structured notes...",
    savingProgress: "Saving note...",
    cancelAria: "Cancel processing",
    readyWithCleanup: "Notes ready · Temporary audio files wiped from device",
    readySimple: "Notes ready!",
    viewNote: "View Note",
    livePreview: "Live Preview",
    errorPrefix: (msg: string) => `Error: ${msg}`,
    retryAria: "Retry from failed step",
    retrying: "Retrying...",
    retry: "Retry",
    backAria: "Back to capture screen",
    backBtn: "Go Back",
    previewDuration: "Duration",
    previewParticipants: "Participants",
    previewSummary: "Summary",
    previewTopicFallback: "Topic",
    previewDecisions: "Decisions",
    previewKeyDecisions: "Key Decisions",
    previewOpenQuestions: "Open Questions",
    previewNextSteps: "Next Steps",
  },
  settings: {
    title: "Settings",
    subtitle:
      "Recording sources, AI providers, storage paths, and interface preferences.",
    setupWizardBtn: "Setup Wizard",
    categoriesAria: "Settings categories",
    categoriesLabel: "Categories",
    nav: {
      recording: "Capture & Detection",
      language: "Language & Templates",
      ai: "AI & Providers (API)",
      storage: "Storage & Obsidian",
      appearance: "Appearance & Shortcuts",
    },
    secRecordingTitle: "Capture & Detection Settings",
    secRecordingDesc:
      "Audio sources, transcription pipeline mode, and meeting detection preferences.",
    recordModeLabel: "Recording Mode",
    recordModeMeeting: "Meeting Mode",
    recordModeMicOnly: "Microphone Only",
    recordModeMeetingHint:
      "Captures both system audio (remote participants) and your microphone simultaneously.",
    recordModeMicHint: "Microphone only — records only your voice.",
    micLabel: "Microphone",
    defaultMic: "Default Microphone",
    defaultTag: " (default)",
    micHint: "Choose the microphone input device for recording.",
    txModeLabel: "Transcription Mode",
    txModeBackground: "Background (Fast)",
    txModeClassic: "Classic",
    txModeBgHint:
      "Transcribes chunks in the background during recording so only note generation runs at the end.",
    txModeClassicHint:
      "Runs full transcription and note generation after the meeting ends.",
    defaultMeetingTypeLabel: "Default Meeting Template",
    defaultMeetingTypeHint:
      "Default meeting template used when generating notes.",
    meetingNotifyLabel: "Notify when a meeting app is detected",
    meetingNotifyHint:
      "Shows a one-time reminder when Zoom, Microsoft Teams, Discord, Slack, Webex, or Google Meet is open.",
    secLanguageTitle: "Language & Custom Templates",
    secLanguageDesc:
      "Speech recognition language, note output language, and custom prompt templates.",
    txLangLabel: "Transcription Language",
    txLangAuto: "Auto-Detect",
    outputLangLabel: "Note Output Language",
    outputLangAuto: "Match Transcript Language",
    vocabLabel: "Custom Vocabulary",
    vocabPlaceholder: "e.g. MeetBrief, Kubernetes, OKR, Q4, Acme Corp",
    vocabHint:
      "Enter acronyms, product names, technical terms, or company names separated by commas to boost Whisper accuracy.",
    customTemplatesLabel: "Custom Meeting Templates",
    deleteTemplateAria: (name: string) => `Delete ${name} template`,
    newTplNamePlaceholder: "Template name (e.g. Customer Discovery)",
    newTplNameAria: "New template name",
    newTplInstructionsPlaceholder:
      "Custom AI instructions (e.g. Highlight customer pain points, budget, and next steps)",
    newTplInstructionsAria: "New template instructions",
    addTemplateBtn: "+ Add Template",
    templateAddedToast: (name: string) =>
      `"${name}" template added — click Save to keep changes`,
    templateRemovedToast: "Template removed — click Save to keep changes",
    secAiTitle: "AI — note generation",
    secAiDesc:
      "Cloud or local AI providers for structured notes and speech transcription.",
    localDiscoveryTitle: "Local Server Discovery",
    localDiscoveryDesc:
      "Automatically find Ollama, LM Studio, llama.cpp, Jan, or Local Whisper / Speaches servers and connect in one click.",
    scanning: "Scanning…",
    scanLocalServers: "Scan Local Servers",
    scanErrorFallback: "An error occurred while scanning local servers.",
    kindTranscription: "Transcription",
    kindBoth: "Chat + Transcription",
    kindChat: "Chat",
    runningPrefix: "Running: ",
    selected: "Selected",
    connect: "Connect",
    noLocalServersFound:
      "No running local AI servers found (checked Ollama 11434, LM Studio 1234, llama.cpp 9931/8080, Jan 1337, Local Whisper 8000).",
    serverAppliedToast: (name: string, model?: string) =>
      `${name}${model ? ` (${model})` : ""} applied — click Save to persist`,
    providerLabel: "Provider",
    apiKeyLabel: "API Key",
    apiKeyOptionalSuffix: " (optional)",
    apiKeyLocalPlaceholder: "Not required for local servers",
    apiKeyPlaceholder: "API key",
    toggleApiKeyAria: "Show/hide API key",
    apiBaseUrlLabel: "API Base URL",
    chatModelLabel: "Chat model",
    chatModelPlaceholder: "Fetch models, then pick any available model",
    txModelPlaceholder: "Fetch models, then pick any available model",
    txModelLabel: "Transcription model",
    currentModelSuffix: " (current)",
    customModelOption: "Enter custom model...",
    fetchModels: "Fetch Models",
    fetchChatModelsAria: "Fetch chat models",
    fetchTxModelsAria: "Fetch transcription models",
    selectFromList: "Select from list",
    modelsEmpty: "Model list returned empty.",
    modelsFetchFailed: "Could not fetch models.",
    modelAutoReplaced: (oldModel: string, newModel: string) =>
      `${oldModel} is unavailable on this provider — switched automatically to ${newModel}. Click Save.`,
    modelsLoadedWithPick: (count: number, picked: string) =>
      `Loaded ${count} available models (${picked} selected).`,
    modelsLoaded: (count: number) => `Loaded ${count} available models.`,
    azureVersionLabel: "Azure API version",
    testConnection: "Test connection",
    testing: "Testing…",
    invalidConnectionSettings: "Connection settings are invalid.",
    invalidTxSettings: "Transcription settings are invalid.",
    chatProviderSectionTitle: "Notes & AI Chat Provider",
    chatProviderSectionDesc:
      "Used for meeting summaries, action items, one-click transforms, and note chat.",
    txProviderSectionTitle: "Transcription (Speech-to-Text) Provider",
    txProviderSectionDesc:
      "Always configured independently: ElevenLabs, Deepgram, AssemblyAI, Groq, OpenAI, Gemini, Mistral Voxtral, Fireworks AI, or Local Whisper.",
    copyFromChatProviderBtn: "Copy from chat provider",
    copiedFromChatToast: (name: string) =>
      `Transcription settings copied from ${name}`,
    separateTxToggle:
      "Use a separate transcription provider (e.g. Anthropic + Groq or Ollama + Local Whisper)",
    txProviderLabel: "Transcription Provider",
    txApiKeyLabel: "Transcription API Key",
    txApiKeyPlaceholder: "Transcription API key",
    toggleTxApiKeyAria: "Show/hide transcription API key",
    txBaseUrlLabel: "Transcription Base URL",
    txAzureVersionLabel: "Transcription Azure API version",
    testTxConnection: "Test Transcription Connection",
    testTxConnectionAria: "Test transcription connection",
    localWhisper: {
      title: "One-Click Local Whisper Setup",
      subtitle:
        "Scans your hardware, recommends the best offline Whisper model, and installs, starts, and enables it in one click.",
      rescan: "Rescan Hardware",
      scanning: "Scanning…",
      loadingHardware: "Scanning system hardware…",
      desktopOnlyHint:
        "One-click Local Whisper setup is available in the MeetBrief desktop app.",
      loadError: "Could not read hardware details. Please try rescanning.",
      cpuLabel: "CPU",
      ramLabel: "RAM",
      gpuLabel: "GPU",
      diskLabel: "Free Disk",
      appleSilicon: "Apple Silicon",
      cpuOnly: "CPU only",
      coresShort: (n: number) => `${n}c`,
      vramShort: (gb: number) => `${gb} GB VRAM`,
      freeShort: (gb: number) => `${gb} GB free`,
      pythonReady: (ver?: string) => (ver ? `Python ${ver}` : "Python ready"),
      pythonMissing: "Python not found",
      statusRunning: (model: string, device?: string) =>
        `Running: ${model}${device ? ` · ${device.toUpperCase()}` : ""}`,
      statusReadyToStart: "Installed · ready to start",
      statusReadyToInstall: "Ready to install",
      statusPythonRequired: "Python required",
      statusWorking: "Preparing…",
      externalServerBadge: "External server",
      tierRecommended: "Recommended",
      tierCompatible: "Compatible",
      tierHeavy: "Heavy",
      tierUnsupported: "Unsupported",
      installedBadge: "Installed",
      activeBadge: "Active",
      speedLabel: "Speed",
      turkishLabel: "Turkish / Multi",
      sizeLabel: "Size",
      deviceLabel: "Device",
      speedUltraFast: "Ultra-fast",
      speedFast: "Fast",
      speedBalanced: "Balanced",
      speedAccurate: "Accurate",
      qualityBasic: "Basic",
      qualityGood: "Good",
      qualityGreat: "Great",
      qualityBest: "Best",
      reasons: {
        best_for_gpu: "Best balance of speed and accuracy for your GPU.",
        best_for_cpu: "Best balance of speed and quality on CPU.",
        fast_lightweight: "Uses minimal memory and starts instantly.",
        high_accuracy_gpu: "Maximum accuracy; requires substantial VRAM and disk.",
        low_ram: "Available system RAM is limited for this model.",
        low_vram: "Limited GPU VRAM; may fall back to slower CPU mode.",
        low_disk: "Not enough free disk space for this model.",
        balanced_option: "Balanced alternative between speed and accuracy.",
      } as Record<string, string>,
      stages: {
        checking: "Checking system and model…",
        creating_venv: "Creating isolated Python environment…",
        installing_runtime: "Installing Whisper runtime (faster-whisper)…",
        downloading_model: "Downloading and verifying model…",
        starting_server: "Starting local Whisper server…",
        ready: "Ready! Saving settings automatically…",
        error: "Something went wrong during setup.",
      } as Record<string, string>,
      installAndEnable: "Install & Enable",
      startAndEnable: "Start & Enable",
      switchAndEnable: "Switch & Enable",
      activeButton: "Active",
      stopServer: "Stop Server",
      stopping: "Stopping…",
      installing: "Installing…",
      starting: "Starting…",
      showAllModels: (count: number) => `Show all models (${count})`,
      showFewerModels: "Show fewer",
      pythonTitle: "Python 3.10+ required",
      pythonBody:
        "Local Whisper runs inside an isolated Python environment. Install Python 3.10 or newer with one command or from python.org, then recheck.",
      pythonDownloadTip:
        "Or download it from python.org/downloads and check \"Add Python to PATH\".",
      pythonCommandLabel: "Quick install command",
      pythonRecheck: "Recheck",
      copyCommand: "Copy",
      copied: "Copied",
      configuredToast: (model: string) =>
        `Local Whisper (${model}) installed, started, and enabled automatically.`,
      startedToast: (model: string) =>
        `Local Whisper (${model}) started and enabled automatically.`,
      stoppedToast: "Local Whisper server stopped.",
      installErrorFallback: "Could not start Local Whisper.",
      configuredNotice: (model: string) =>
        `Local Whisper (${model}) was configured and saved automatically.`,
      ariaRegion: "One-click Local Whisper setup",
      ariaProgress: "Local Whisper setup progress",
    },
    secStorageTitle: "Storage & Obsidian",
    secStorageDesc: "Folders where meeting notes and temporary audio are kept.",
    notesDirLabel: "Notes Directory",
    notesDirPickerTitle: "Select notes directory",
    notesDirAria: "Select notes directory",
    recordingsDirLabel: "Recordings Directory",
    recordingsDirPickerTitle: "Select recordings directory",
    recordingsDirAria: "Select recordings directory",
    folderSelectedToast: "Folder selected — click Save to persist",
    folderPickerFailed: "Could not open folder picker.",
    obsidianTitle: "Obsidian Integration",
    obsidianVaultSelectLabel: "Select Vault",
    obsidianOffOption: "Off — do not copy to Obsidian",
    obsidianSelectedHint: (name: string) =>
      `Notes will automatically copy to the "${name}" vault.`,
    obsidianUnselectedHint:
      "Select a vault to automatically copy generated notes to Obsidian.",
    obsidianManualLabel: "Vault Path (optional)",
    obsidianPickerTitle: "Select Obsidian Vault",
    obsidianManualHint:
      "Obsidian is not installed or no vault was found. Enter or browse for a path manually.",
    secAppearanceTitle: "Appearance & Shortcuts",
    secAppearanceDesc:
      "App language, visual theme, and global keyboard shortcuts.",
    uiLanguageLabel: "Interface Language",
    uiLanguageHint:
      "Controls the display language of menus, buttons, and notifications.",
    themeLabel: "Theme",
    themeGroupAria: "Application theme",
    themes: {
      dark: {
        label: "Studio Dark",
        desc: "Focused, high-contrast studio interface for low-light work",
      },
      light: {
        label: "Editorial Light",
        desc: "Clean, paper-inspired light surface for daytime focus",
      },
    },
    shortcutsTitle: "Keyboard Shortcuts",
    shortcutsAria: "Keyboard shortcuts",
    scopeGlobal: "Global",
    scopeInApp: "In-app",
    shortcutStartStop: "Start / Stop Recording",
    shortcutPauseResume: "Pause / Resume Recording",
    shortcutMute: "Mute / Unmute Microphone",
    shortcutBookmark: "Add Highlight Bookmark",
    shortcutPalette: "Open Commands",
    saveCannot: (err: string) => `Could not save: ${err}`,
    saveFailedGeneric: "Could not save settings. Please try again.",
    saveFailedWithMsg: (msg: string) => `Could not save settings: ${msg}`,
    statusSaved: "Settings saved and applied.",
    statusDirty: "You have unsaved changes.",
    statusClean: "All settings up to date.",
    revertBtn: "Revert",
    revertedToast: "Unsaved changes reverted",
    saveAria: "Save settings",
  },
  onboarding: {
    dialogAria: "Quick setup wizard",
    title: "Quick Setup Wizard",
    subtitle: "Set up MeetBrief with cloud or 100% local AI in seconds.",
    closeAria: "Close setup wizard",
    stepsAria: "Setup steps",
    steps: {
      1: "Mode & Provider",
      2: "Connection Test",
      3: "Language, Theme & Finish",
    },
    cloudTitle: "Cloud AI",
    cloudDesc:
      "Top speed and accuracy — OpenAI, Groq, Anthropic, Gemini, and more.",
    localTitle: "100% Local & Offline",
    localDesc:
      "Data never leaves your device. Ollama, LM Studio, or Local Whisper.",
    selectProviderLabel: "Choose Provider",
    selectLocalLabel: "Choose Local Server",
    localWhisperChip: "Local Whisper",
    scanNotFound:
      "No running local servers detected. Start Ollama or LM Studio and scan again, or continue manually.",
    apiKeyPlaceholder: "Paste your API key",
    baseUrlLabel: "Base URL",
    txModelLabel: "Transcription Model",
    txProviderLabel: "Transcription (Speech-to-Text) Provider",
    txProviderHint:
      "Pick which provider transcribes audio (ElevenLabs, Deepgram, AssemblyAI, Groq, OpenAI, Gemini, Mistral Voxtral, Fireworks, or Local Whisper).",
    txSameAsChatHint:
      "Automatically reuses the chat provider API key and base URL.",
    txApiKeyLabel: "Transcription API Key",
    modelLabel: "Model",
    loadingModels: "Loading available models…",
    modelAutoReplaced: (oldModel: string, best: string) =>
      `${oldModel} is unavailable — automatically switched to ${best}.`,
    modelsLoadedSimple: (count: number) => `Loaded ${count} models.`,
    modelsLoadedAvailable: (count: number) =>
      `Loaded ${count} available models.`,
    textOnlyProviderNote: (name: string) =>
      `Note: ${name} supports text generation only. You can configure a separate transcription provider (e.g., Groq or Local Whisper) under Settings > AI & Providers after setup.`,
    testConnection: "Test Connection",
    uiLanguageLabel: "Interface Language",
    themeLabel: "Appearance Theme",
    darkDesc: "High-contrast, low-glare studio atmosphere.",
    lightDesc: "Crisp, paper-like surfaces for daytime clarity.",
    summaryLabel: "Summary",
    summaryProvider: "Provider",
    summaryMode: "Mode",
    summaryNote: "You can adjust any of these settings later in Settings.",
    saveFailedDisk:
      "Could not save settings. Please check disk permissions and try again.",
    notNow: "Not Now",
    finishBtn: "Enter Studio",
  },
  palette: {
    dialogAria: "Commands",
    searchPlaceholder: "Search actions or notes...",
    searchAria: "Search commands or notes",
    resultsAria: "Results",
    groupActions: "Actions",
    groupNotesLoading: "Loading notes...",
    groupRecentNotes: "Recent Notes",
    empty: (q: string) => `No commands or notes match "${q}".`,
    footerNavigate: "Navigate",
    footerRun: "Run",
    footerClose: "Close",
    stopRecording: "Stop recording",
    startRecording: "Start recording",
    pauseResume: "Pause / Resume",
    toggleMic: "Mute / unmute mic",
    goProcessing: "Go to Processing",
    goRecording: "Go to Capture",
    goNotes: "Go to Notes",
    goActions: "Go to Tasks",
    importAudio: "Import Audio File",
    setupWizard: "Setup Wizard",
    goSettings: "Go to Settings",
    switchToLight: "Switch to light theme",
    switchToDark: "Switch to dark theme",
    switchLanguage: "Türkçe'ye geç (TR)",
  },
};

export const DICTIONARIES: Record<UiLanguage, I18nDictionary> = {
  tr,
  en,
};

export function getDictionary(lang: UiLanguage): I18nDictionary {
  return DICTIONARIES[lang] ?? tr;
}

export function useI18n(overrideLang?: UiLanguage): {
  lang: UiLanguage;
  t: I18nDictionary;
  setLang?: (lang: UiLanguage) => void;
} {
  const ctx = useContext(I18nContext);
  const lang = isUiLanguage(overrideLang)
    ? overrideLang
    : ctx?.lang ?? resolveUiLanguage();
  return {
    lang,
    t: getDictionary(lang),
    setLang: ctx?.setLang,
  };
}
