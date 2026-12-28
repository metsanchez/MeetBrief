import { useState, useEffect, useRef, useMemo } from "react";
import { invoke } from "@tauri-apps/api/core";
import {
  AlertCircle,
  Check,
  Cpu,
  Eye,
  EyeOff,
  FolderOpen,
  Keyboard,
  Languages,
  Loader2,
  Mic,
  Palette,
  Plug,
  Plus,
  Radar,
  RefreshCw,
  RotateCcw,
  Trash2,
  Wand2,
} from "lucide-react";
import type {
  AppConfig,
  AudioDevice,
  CustomTemplate,
  DiscoveredLocalServer,
  MeetingType,
  OutputLanguage,
  ThemeMode,
  TranscriptionLanguage,
} from "../types";
import {
  applyProviderSelection,
  applyTranscriptionProviderSelection,
  getProviderPreset,
  listChatProviders,
  listTranscriptionProviders,
  testSettingsConnection,
  testTranscriptionConnection,
  validateProviderSettings,
  validateTranscriptionSettings,
} from "../services/settingsApi";
import {
  scanLocalAiServers,
  fetchProviderModelsDetailed,
} from "../services/localDiscovery";
import { pickDirectory } from "../services/dialog";
import { normalizeHomeBase } from "../services/config";
import { getBasename, isMacPlatform } from "../utils/path";
import "../styles/settings.css";

interface Props {
  config: AppConfig;
  onSave: (config: AppConfig) => Promise<boolean> | boolean | void;
  onOpenOnboarding?: () => void;
  onNotify?: (message: string, tone?: "info" | "success" | "error") => void;
}

const CUSTOM_MODEL_OPTION = "__custom__";

const ERROR_FIELD_ID_MAP: Record<string, string> = {
  apiKey: "settings-api-key",
  apiBaseUrl: "settings-api-url",
  chatModel: "settings-chat-model",
  transcriptionApiKey: "settings-tx-api-key",
  transcriptionApiBaseUrl: "settings-tx-api-url",
  transcriptionModel: "settings-tx-model",
};

interface ObsidianVault {
  name: string;
  path: string;
}

type SectionId =
  | "sec-recording"
  | "sec-language"
  | "sec-ai"
  | "sec-storage"
  | "sec-appearance";

const NAV_SECTIONS: { id: SectionId; label: string; icon: typeof Mic }[] = [
  { id: "sec-recording", label: "Kayıt & Algılama", icon: Mic },
  { id: "sec-language", label: "Dil & Şablonlar", icon: Languages },
  { id: "sec-ai", label: "Yapay Zeka (API)", icon: Cpu },
  { id: "sec-storage", label: "Depolama & Obsidian", icon: FolderOpen },
  { id: "sec-appearance", label: "Görünüm & Kısayollar", icon: Palette },
];

const BUILTIN_MEETING_TYPES: { value: MeetingType; label: string }[] = [
  { value: "general", label: "Genel" },
  { value: "standup", label: "Standup" },
  { value: "retrospective", label: "Retrospektif" },
  { value: "one-on-one", label: "1:1" },
  { value: "planning", label: "Planlama" },
];

const TRANSCRIPTION_LANGUAGES: { value: TranscriptionLanguage; label: string }[] = [
  { value: "tr", label: "Türkçe" },
  { value: "auto", label: "Otomatik Algıla" },
  { value: "en", label: "English" },
  { value: "de", label: "Deutsch" },
  { value: "fr", label: "Français" },
  { value: "es", label: "Español" },
];

const OUTPUT_LANGUAGES: { value: OutputLanguage; label: string }[] = [
  { value: "tr", label: "Türkçe" },
  { value: "en", label: "English" },
  { value: "auto", label: "Transkript Dilinde" },
];

const THEME_OPTIONS: { value: ThemeMode; label: string; desc: string }[] = [
  {
    value: "dark",
    label: "Studio Koyu",
    desc: "Düşük ışıkta odaklı, yüksek kontrastlı stüdyo arayüzü",
  },
  {
    value: "light",
    label: "Editöryal Açık",
    desc: "Gündüz çalışması için temiz, kağıt hissi veren görünüm",
  },
];

async function detectObsidianVaults(): Promise<ObsidianVault[]> {
  try {
    const { homeDir } = await import("@tauri-apps/api/path");
    const { readTextFile } = await import("@tauri-apps/plugin-fs");
    const home = await homeDir();
    const base = normalizeHomeBase(home);
    const candidates = [
      `${base}Library/Application Support/obsidian/obsidian.json`,
      `${base}AppData/Roaming/obsidian/obsidian.json`,
      `${base}.config/obsidian/obsidian.json`,
    ];

    for (const configPath of candidates) {
      try {
        const raw = await readTextFile(configPath);
        const data = JSON.parse(raw);

        if (!data?.vaults || typeof data.vaults !== "object") continue;

        const vaults = Object.values(data.vaults)
          .filter((v: any) => v?.path)
          .map((v: any) => ({
            name: getBasename(v.path) || v.path,
            path: v.path,
          }));
        if (vaults.length > 0) return vaults;
      } catch {
        // try next platform path
      }
    }
    return [];
  } catch {
    return [];
  }
}

export function SettingsScreen({
  config,
  onSave,
  onOpenOnboarding,
  onNotify,
}: Props) {
  const [draft, setDraft] = useState<AppConfig>({ ...config });
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [connectedServerId, setConnectedServerId] = useState<string | null>(
    null
  );
  const [activeSection, setActiveSection] = useState<SectionId>("sec-recording");
  const [showApiKey, setShowApiKey] = useState(false);
  const [showTxApiKey, setShowTxApiKey] = useState(false);
  const [vaults, setVaults] = useState<ObsidianVault[]>([]);
  const [audioDevices, setAudioDevices] = useState<AudioDevice[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [connectionMsg, setConnectionMsg] = useState("");
  const [connectionOk, setConnectionOk] = useState<boolean | null>(null);
  const [testing, setTesting] = useState(false);
  const [txConnectionMsg, setTxConnectionMsg] = useState("");
  const [txConnectionOk, setTxConnectionOk] = useState<boolean | null>(null);
  const [txTesting, setTxTesting] = useState(false);
  const [newTplName, setNewTplName] = useState("");
  const [newTplInstructions, setNewTplInstructions] = useState("");
  const [scanningLocal, setScanningLocal] = useState(false);
  const [localScanDone, setLocalScanDone] = useState(false);
  const [localScanError, setLocalScanError] = useState<string | null>(null);
  const [discoveredServers, setDiscoveredServers] = useState<
    DiscoveredLocalServer[]
  >([]);
  const [chatModels, setChatModels] = useState<string[]>([]);
  const [fetchingChatModels, setFetchingChatModels] = useState(false);
  const [chatModelsMsg, setChatModelsMsg] = useState("");
  const [customChatModelMode, setCustomChatModelMode] = useState(false);
  const [txModels, setTxModels] = useState<string[]>([]);
  const [fetchingTxModels, setFetchingTxModels] = useState(false);
  const [txModelsMsg, setTxModelsMsg] = useState("");
  const [customTxModelMode, setCustomTxModelMode] = useState(false);
  const chatModelsReqRef = useRef(0);
  const txModelsReqRef = useRef(0);
  const draftRef = useRef(draft);
  const savedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latestConfigThemeRef = useRef<ThemeMode>(
    config.theme === "light" ? "light" : "dark"
  );
  const handleSaveRef = useRef<() => Promise<void>>(async () => {});

  draftRef.current = draft;

  const isMac = isMacPlatform();
  const activeTheme: ThemeMode = draft.theme === "light" ? "light" : "dark";
  const isDirty = useMemo(
    () => JSON.stringify(draft) !== JSON.stringify(config),
    [draft, config]
  );

  latestConfigThemeRef.current = config.theme === "light" ? "light" : "dark";

  const chatPresets = listChatProviders();
  const txPresets = listTranscriptionProviders();
  const activePreset = getProviderPreset(draft.providerId ?? "openai");
  const activeTxPreset = getProviderPreset(
    draft.transcriptionProviderId ?? "local-whisper"
  );
  const allMeetingTypes = [
    ...BUILTIN_MEETING_TYPES,
    ...(draft.customTemplates ?? []).map((t) => ({ value: t.id, label: t.name })),
  ];

  const shortcutRows = [
    {
      label: "Kaydı Başlat / Durdur",
      scope: "Global",
      keys: isMac ? ["⌘", "⇧", "R"] : ["Ctrl", "Shift", "R"],
    },
    {
      label: "Kaydı Duraklat / Devam Et",
      scope: "Global",
      keys: isMac ? ["⌘", "⇧", "P"] : ["Ctrl", "Shift", "P"],
    },
    {
      label: "Mikrofonu Sessize Al / Aç",
      scope: "Global",
      keys: isMac ? ["⌘", "⇧", "M"] : ["Ctrl", "Shift", "M"],
    },
    {
      label: "Önemli An (Yer İmi) Ekle",
      scope: "Global",
      keys: isMac ? ["⌘", "⇧", "B"] : ["Ctrl", "Shift", "B"],
    },
    {
      label: "Komut Paletini Aç",
      scope: "Uygulama içi",
      keys: isMac ? ["⌘", "K"] : ["Ctrl", "K"],
    },
  ];

  useEffect(() => {
    setDraft({ ...config });
  }, [config]);

  useEffect(() => {
    if (isDirty) {
      setSaved(false);
    }
  }, [isDirty]);

  // Live-preview theme selection; restore saved theme on unmount if discarded
  useEffect(() => {
    document.documentElement.dataset.theme = activeTheme;
  }, [activeTheme]);

  useEffect(() => {
    return () => {
      document.documentElement.dataset.theme = latestConfigThemeRef.current;
    };
  }, []);

  // Keyboard shortcut: Ctrl/Cmd+S to save settings
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        void handleSaveRef.current();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  useEffect(() => {
    detectObsidianVaults().then(setVaults);
    invoke<AudioDevice[]>("list_audio_devices")
      .then(setAudioDevices)
      .catch((e) => console.warn("Audio device listing failed:", e));

    return () => {
      if (savedTimerRef.current) clearTimeout(savedTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const elements = NAV_SECTIONS.map((s) => document.getElementById(s.id)).filter(
      (el): el is HTMLElement => Boolean(el)
    );
    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible.length > 0) {
          setActiveSection(visible[0].target.id as SectionId);
        }
      },
      { rootMargin: "-15% 0px -65% 0px", threshold: 0 }
    );

    for (const el of elements) observer.observe(el);
    return () => observer.disconnect();
  }, []);

  function scrollToSection(id: SectionId) {
    setActiveSection(id);
    const el = document.getElementById(id);
    if (el && typeof el.scrollIntoView === "function") {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  function applyProvider(providerId: string) {
    chatModelsReqRef.current += 1;
    setDraft((prev) => applyProviderSelection(prev, providerId));
    setChatModels([]);
    setChatModelsMsg("");
    setCustomChatModelMode(false);
    setConnectionMsg("");
    setConnectionOk(null);
    setErrors((p) => {
      const next = { ...p };
      delete next.apiKey;
      delete next.apiBaseUrl;
      delete next.chatModel;
      return next;
    });
  }

  function applyTxProvider(providerId: string) {
    txModelsReqRef.current += 1;
    setDraft((prev) => applyTranscriptionProviderSelection(prev, providerId));
    setTxModels([]);
    setTxModelsMsg("");
    setCustomTxModelMode(false);
    setTxConnectionMsg("");
    setTxConnectionOk(null);
    setErrors((p) => {
      const next = { ...p };
      delete next.transcriptionApiKey;
      delete next.transcriptionApiBaseUrl;
      delete next.transcriptionModel;
      return next;
    });
  }

  function handleToggleSeparateTx(enabled: boolean) {
    setDraft((prev) => {
      if (!enabled) {
        return { ...prev, useSeparateTranscriptionProvider: false };
      }
      const nextProvider = prev.transcriptionProviderId ?? "local-whisper";
      return applyTranscriptionProviderSelection(
        { ...prev, useSeparateTranscriptionProvider: true },
        nextProvider
      );
    });
    setTxConnectionMsg("");
    setTxConnectionOk(null);
  }

  async function handleScanLocalServers() {
    setScanningLocal(true);
    setLocalScanDone(false);
    setLocalScanError(null);
    try {
      const customOllamaHost =
        draft.providerId === "ollama" && draft.apiBaseUrl?.trim()
          ? draft.apiBaseUrl.trim()
          : undefined;
      const found = await scanLocalAiServers(undefined, undefined, {
        customOllamaHost,
      });
      setDiscoveredServers(Array.isArray(found) ? found : []);
    } catch (e) {
      setDiscoveredServers([]);
      setLocalScanError(
        (e as Error).message || "Yerel sunucu taraması sırasında bir hata oluştu."
      );
    } finally {
      setScanningLocal(false);
      setLocalScanDone(true);
    }
  }

  function handleConnectDiscoveredServer(server: DiscoveredLocalServer) {
    const preferredModel = server.runningModels?.[0] ?? server.models[0];
    setConnectedServerId(server.id);
    if (server.kind === "transcription") {
      setDraft((prev) => ({
        ...prev,
        useSeparateTranscriptionProvider: true,
        transcriptionProviderId: server.providerId,
        transcriptionApiBaseUrl: server.baseUrl,
        transcriptionModel:
          preferredModel || prev.transcriptionModel || "whisper-1",
      }));
      if (server.models.length > 0) setTxModels(server.models);
      setErrors((p) => {
        const next = { ...p };
        delete next.transcriptionApiKey;
        delete next.transcriptionApiBaseUrl;
        delete next.transcriptionModel;
        return next;
      });
      setTxConnectionOk(null);
      setTxConnectionMsg("");
      onNotify?.(
        `${server.name}${preferredModel ? ` (${preferredModel})` : ""} ayarlara uygulandı — kalıcı olması için Kaydet'e basın`,
        "info"
      );
      return;
    }

    setDraft((prev) => {
      const next = applyProviderSelection(prev, server.providerId);
      next.apiBaseUrl = server.baseUrl;
      if (preferredModel) {
        next.chatModel = preferredModel;
      }
      if (
        server.kind === "both" &&
        preferredModel &&
        !next.useSeparateTranscriptionProvider
      ) {
        next.transcriptionModel = preferredModel;
      }
      return next;
    });
    if (server.models.length > 0) {
      setChatModels(server.models);
      if (server.kind === "both") setTxModels(server.models);
    }
    setErrors((p) => {
      const next = { ...p };
      delete next.apiKey;
      delete next.apiBaseUrl;
      delete next.chatModel;
      return next;
    });
    setConnectionOk(null);
    setConnectionMsg("");
    onNotify?.(
      `${server.name}${preferredModel ? ` (${preferredModel})` : ""} ayarlara uygulandı — kalıcı olması için Kaydet'e basın`,
      "info"
    );
  }

  function isUrlValidForFetch(rawUrl: string | undefined, fallbackUrl?: string): boolean {
    const candidate = (rawUrl?.trim() || fallbackUrl?.trim() || "").trim();
    if (!candidate) return false;
    try {
      new URL(candidate);
      return true;
    } catch {
      return false;
    }
  }

  async function loadModelsForRole(
    role: "chat" | "transcription",
    opts?: { silent?: boolean; autoSelectIfMissing?: boolean }
  ) {
    const current = draftRef.current;
    const isChat = role === "chat";
    const reqRef = isChat ? chatModelsReqRef : txModelsReqRef;
    const reqId = ++reqRef.current;
    const providerId = isChat
      ? current.providerId ?? "openai"
      : current.transcriptionProviderId ?? "local-whisper";
    const apiKey = isChat
      ? current.apiKey
      : current.transcriptionApiKey ?? "";
    const apiBaseUrl = isChat
      ? current.apiBaseUrl
      : current.transcriptionApiBaseUrl;
    const azureApiVersion = isChat
      ? current.azureApiVersion
      : current.transcriptionAzureApiVersion;
    const preset = getProviderPreset(providerId);

    if (isChat) {
      setFetchingChatModels(true);
      if (!opts?.silent) setChatModelsMsg("");
    } else {
      setFetchingTxModels(true);
      if (!opts?.silent) setTxModelsMsg("");
    }

    try {
      const result = await fetchProviderModelsDetailed({
        providerId,
        apiKey,
        apiBaseUrl,
        azureApiVersion,
        role,
      });
      if (reqId !== reqRef.current) return;

      const models = result.models;
      if (models.length === 0) {
        if (isChat) {
          setChatModels([]);
          setChatModelsMsg(
            result.error ||
              (opts?.silent ? "" : "Model listesi boş döndü.")
          );
        } else {
          setTxModels([]);
          setTxModelsMsg(
            result.error ||
              (opts?.silent ? "" : "Model listesi boş döndü.")
          );
        }
        return;
      }

      const bestModel = models[0];
      if (isChat) {
        setChatModels(models);
        setCustomChatModelMode(false);
        const existingModel = current.chatModel?.trim() || "";
        const shouldSwitch =
          Boolean(opts?.autoSelectIfMissing) &&
          (!existingModel || !models.includes(existingModel));

        if (shouldSwitch) {
          setDraft((prev) => {
            if ((prev.providerId ?? "openai") !== providerId) return prev;
            const next: AppConfig = { ...prev, chatModel: bestModel };
            if (
              !prev.useSeparateTranscriptionProvider &&
              preset?.capabilities.transcription !== false &&
              (!prev.transcriptionModel?.trim() ||
                prev.transcriptionModel.trim() === existingModel)
            ) {
              next.transcriptionModel = bestModel;
            }
            return next;
          });
          setErrors((p) => {
            if (!p.chatModel) return p;
            const next = { ...p };
            delete next.chatModel;
            return next;
          });
          setChatModelsMsg(
            existingModel
              ? `${existingModel} bu sağlayıcıda mevcut değil — otomatik olarak ${bestModel} seçildi. Kaydet'e basın.`
              : `${models.length} kullanılabilir model yüklendi (${bestModel} seçildi).`
          );
        } else {
          setChatModelsMsg(`${models.length} kullanılabilir model yüklendi.`);
        }
      } else {
        setTxModels(models);
        setCustomTxModelMode(false);
        const existingTxModel = current.transcriptionModel?.trim() || "";
        const shouldSwitchTx =
          Boolean(opts?.autoSelectIfMissing) &&
          (!existingTxModel || !models.includes(existingTxModel));

        if (shouldSwitchTx) {
          setDraft((prev) => {
            if ((prev.transcriptionProviderId ?? "local-whisper") !== providerId) {
              return prev;
            }
            return { ...prev, transcriptionModel: bestModel };
          });
          setErrors((p) => {
            if (!p.transcriptionModel) return p;
            const next = { ...p };
            delete next.transcriptionModel;
            return next;
          });
          setTxModelsMsg(
            existingTxModel
              ? `${existingTxModel} bu sağlayıcıda mevcut değil — otomatik olarak ${bestModel} seçildi. Kaydet'e basın.`
              : `${models.length} kullanılabilir model yüklendi (${bestModel} seçildi).`
          );
        } else {
          setTxModelsMsg(`${models.length} kullanılabilir model yüklendi.`);
        }
      }
    } catch (e) {
      if (reqId !== reqRef.current) return;
      const errMsg = (e as Error).message || "Modeller alınamadı.";
      if (isChat) setChatModelsMsg(errMsg);
      else setTxModelsMsg(errMsg);
    } finally {
      if (reqId === reqRef.current) {
        if (isChat) setFetchingChatModels(false);
        else setFetchingTxModels(false);
      }
    }
  }

  function handleFetchChatModels() {
    void loadModelsForRole("chat", { autoSelectIfMissing: true });
  }

  function handleFetchTxModels() {
    void loadModelsForRole("transcription", { autoSelectIfMissing: true });
  }

  // Auto-fetch available Chat models whenever provider / credentials / URL change.
  useEffect(() => {
    const preset = getProviderPreset(draft.providerId ?? "openai");
    const hasAuth =
      preset?.auth.style === "none" || Boolean(draft.apiKey?.trim());
    const hasUrl = isUrlValidForFetch(draft.apiBaseUrl, preset?.baseUrl);
    if (!hasAuth || !hasUrl) return;

    const timer = setTimeout(() => {
      void loadModelsForRole("chat", {
        silent: true,
        autoSelectIfMissing: true,
      });
    }, 500);
    return () => {
      clearTimeout(timer);
    };
  }, [
    draft.providerId,
    draft.apiBaseUrl,
    draft.apiKey,
    draft.azureApiVersion,
  ]);

  // Auto-fetch available Transcription models when split STT provider is enabled.
  useEffect(() => {
    if (!draft.useSeparateTranscriptionProvider) return;
    const preset = getProviderPreset(
      draft.transcriptionProviderId ?? "local-whisper"
    );
    const hasAuth =
      preset?.auth.style === "none" || Boolean(draft.transcriptionApiKey?.trim());
    const hasUrl = isUrlValidForFetch(
      draft.transcriptionApiBaseUrl,
      preset?.baseUrl
    );
    if (!hasAuth || !hasUrl) return;

    const timer = setTimeout(() => {
      void loadModelsForRole("transcription", {
        silent: true,
        autoSelectIfMissing: true,
      });
    }, 500);
    return () => {
      clearTimeout(timer);
    };
  }, [
    draft.useSeparateTranscriptionProvider,
    draft.transcriptionProviderId,
    draft.transcriptionApiBaseUrl,
    draft.transcriptionApiKey,
    draft.transcriptionAzureApiVersion,
  ]);

  function validateForSave(): Record<string, string> {
    const main = validateProviderSettings(draft);
    const tx = validateTranscriptionSettings(draft);
    const nextErrors: Record<string, string> = { ...main.errors, ...tx.errors };

    // Allow saving general preferences before an API key is configured.
    if (!draft.apiKey?.trim()) {
      delete nextErrors.apiKey;
      const needsUrl =
        !activePreset?.baseUrl ||
        activePreset.id === "custom-openai" ||
        activePreset.id === "azure-openai" ||
        activePreset.id === "legacy-openai";
      if (needsUrl && !draft.apiBaseUrl?.trim()) {
        delete nextErrors.apiBaseUrl;
      }
    }

    if (
      draft.useSeparateTranscriptionProvider &&
      !draft.transcriptionApiKey?.trim()
    ) {
      delete nextErrors.transcriptionApiKey;
      const needsTxUrl =
        !activeTxPreset?.baseUrl ||
        activeTxPreset.id === "custom-openai" ||
        activeTxPreset.id === "azure-openai" ||
        activeTxPreset.id === "legacy-openai";
      if (needsTxUrl && !draft.transcriptionApiBaseUrl?.trim()) {
        delete nextErrors.transcriptionApiBaseUrl;
      }
    }

    setErrors(nextErrors);
    return nextErrors;
  }

  async function handleTestConnection() {
    const main = validateProviderSettings(draft);
    setErrors((prev) => ({ ...prev, ...main.errors }));
    if (!main.ok) {
      const firstErr = Object.values(main.errors)[0] ?? "Bağlantı ayarları geçersiz.";
      setConnectionOk(false);
      setConnectionMsg(firstErr);
      return;
    }
    setTesting(true);
    setConnectionMsg("");
    setConnectionOk(null);
    try {
      const result = await testSettingsConnection(draft);
      setConnectionOk(result.ok);
      setConnectionMsg(result.message);
      if (result.ok) {
        void loadModelsForRole("chat", { autoSelectIfMissing: true });
      }
    } catch (e) {
      setConnectionOk(false);
      setConnectionMsg((e as Error).message);
    } finally {
      setTesting(false);
    }
  }

  async function handleTestTxConnection() {
    const tx = validateTranscriptionSettings({
      ...draft,
      useSeparateTranscriptionProvider: true,
    });
    setErrors((prev) => ({ ...prev, ...tx.errors }));
    if (!tx.ok) {
      const firstErr =
        Object.values(tx.errors)[0] ?? "Transkripsiyon ayarları geçersiz.";
      setTxConnectionOk(false);
      setTxConnectionMsg(firstErr);
      return;
    }
    setTxTesting(true);
    setTxConnectionMsg("");
    setTxConnectionOk(null);
    try {
      const result = await testTranscriptionConnection(draft);
      setTxConnectionOk(result.ok);
      setTxConnectionMsg(result.message);
      if (result.ok) {
        void loadModelsForRole("transcription", { autoSelectIfMissing: true });
      }
    } catch (e) {
      setTxConnectionOk(false);
      setTxConnectionMsg((e as Error).message);
    } finally {
      setTxTesting(false);
    }
  }

  async function handleBrowseDir(
    field: "notesDir" | "recordingsDir" | "obsidianVaultPath",
    title: string
  ) {
    try {
      const selected = await pickDirectory({
        title,
        defaultPath: draft[field] || undefined,
      });
      if (selected) {
        setDraft((prev) => ({ ...prev, [field]: selected }));
        onNotify?.("Klasör seçildi — kaydetmek için Kaydet'e basın", "info");
      }
    } catch (e) {
      console.warn("Directory picker failed:", e);
      onNotify?.("Klasör seçici açılamadı.", "error");
    }
  }

  function handleAddTemplate() {
    const name = newTplName.trim();
    const promptInstructions = newTplInstructions.trim();
    if (!name || !promptInstructions) return;
    const id = `custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const nextTpl: CustomTemplate = { id, name, promptInstructions };
    setDraft((prev) => ({
      ...prev,
      customTemplates: [...(prev.customTemplates ?? []), nextTpl],
    }));
    setNewTplName("");
    setNewTplInstructions("");
    onNotify?.(`"${name}" şablonu eklendi — kaydetmek için Kaydet'e basın`, "info");
  }

  function handleDeleteTemplate(id: string) {
    setDraft((prev) => ({
      ...prev,
      customTemplates: (prev.customTemplates ?? []).filter((t) => t.id !== id),
      defaultMeetingType:
        prev.defaultMeetingType === id ? "general" : prev.defaultMeetingType,
    }));
    onNotify?.("Şablon kaldırıldı — kaydetmek için Kaydet'e basın", "info");
  }

  function handleRevert() {
    setDraft({ ...config });
    setErrors({});
    setSaveError(null);
    setSaved(false);
    setConnectedServerId(null);
    document.documentElement.dataset.theme = latestConfigThemeRef.current;
    onNotify?.("Kaydedilmemiş değişiklikler geri alındı", "info");
  }

  const handleSave = async () => {
    if (saving) return;
    const validationErrors = validateForSave();
    const errorEntries = Object.entries(validationErrors);
    if (errorEntries.length > 0) {
      const [firstKey, firstMsg] = errorEntries[0];
      const msg = `Kaydedilemedi: ${firstMsg}`;
      setSaved(false);
      setSaveError(msg);
      onNotify?.(msg, "error");
      const fieldId = ERROR_FIELD_ID_MAP[firstKey];
      const targetEl = fieldId ? document.getElementById(fieldId) : null;
      if (targetEl) {
        targetEl.scrollIntoView?.({ behavior: "smooth", block: "center" });
        targetEl.focus?.();
      }
      return;
    }

    setSaveError(null);
    setSaving(true);
    try {
      const result = await onSave(draft);
      if (result === false) {
        setSaved(false);
        setSaveError("Ayarlar kaydedilemedi. Lütfen tekrar deneyin.");
        return;
      }
      setSaved(true);
      if (savedTimerRef.current) clearTimeout(savedTimerRef.current);
      savedTimerRef.current = setTimeout(() => {
        savedTimerRef.current = null;
        setSaved(false);
      }, 3000);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setSaved(false);
      setSaveError(`Ayarlar kaydedilemedi: ${msg}`);
    } finally {
      setSaving(false);
    }
  };

  handleSaveRef.current = handleSave;

  return (
    <div className="screen settings-screen">
      <header className="settings-header settings-header-row">
        <div>
          <h1>Ayarlar</h1>
          <p className="settings-subtitle">
            Kayıt kaynakları, yapay zeka sağlayıcıları, depolama yolları ve arayüz tercihleri.
          </p>
        </div>
        {onOpenOnboarding && (
          <button
            type="button"
            className="settings-btn-secondary"
            onClick={onOpenOnboarding}
          >
            <Wand2 size={14} strokeWidth={1.75} aria-hidden="true" />
            <span>Kurulum Sihirbazı</span>
          </button>
        )}
      </header>

      <div className="settings-layout">
        <nav className="settings-rail" aria-label="Ayar kategorileri">
          <div className="settings-rail-label">Kategoriler</div>
          {NAV_SECTIONS.map((section) => {
            const Icon = section.icon;
            const isActive = activeSection === section.id;
            return (
              <button
                key={section.id}
                type="button"
                className={`settings-rail-btn ${isActive ? "active" : ""}`}
                aria-current={isActive ? "location" : undefined}
                onClick={() => scrollToSection(section.id)}
              >
                <span className="settings-rail-icon" aria-hidden="true">
                  <Icon size={16} strokeWidth={1.75} />
                </span>
                <span>{section.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="settings-body">
          {/* ── 1. Kayıt & Algılama ── */}
          <section id="sec-recording" className="settings-section">
            <div className="settings-section-header">
              <span className="settings-section-icon" aria-hidden="true">
                <Mic size={17} strokeWidth={1.75} />
              </span>
              <div className="settings-section-heading">
                <h2 className="settings-section-title">
                  Kayıt &amp; Algılama Yapılandırması
                </h2>
                <p className="settings-section-desc">
                  Ses kaynakları, transkripsiyon çalışma modu ve toplantı algılama tercihleri.
                </p>
              </div>
            </div>

            <div className="settings-group">
              <label id="record-mode-label">Kayıt Modu</label>
              <div
                className="settings-segmented"
                role="radiogroup"
                aria-labelledby="record-mode-label"
              >
                <button
                  type="button"
                  role="radio"
                  aria-checked={draft.useLoopback}
                  className={`settings-segmented-btn ${draft.useLoopback ? "active" : ""}`}
                  onClick={() => setDraft({ ...draft, useLoopback: true })}
                >
                  Toplantı Modu
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={!draft.useLoopback}
                  className={`settings-segmented-btn ${!draft.useLoopback ? "active" : ""}`}
                  onClick={() => setDraft({ ...draft, useLoopback: false })}
                >
                  Sadece Mikrofon
                </button>
              </div>
              <p className="settings-hint">
                {draft.useLoopback
                  ? "Hem karşı tarafın sesini (sistem sesi) hem de sizin sesinizi (mikrofon) aynı anda yakalar."
                  : "Yalnızca mikrofon kaydı — sadece kendi sesiniz kaydedilir."}
              </p>
            </div>

            {audioDevices.filter((d) => !d.is_loopback).length > 0 && (
              <div className="settings-group">
                <label htmlFor="settings-input-device">Mikrofon</label>
                <select
                  id="settings-input-device"
                  value={draft.selectedInputDevice || ""}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      selectedInputDevice: e.target.value || undefined,
                    })
                  }
                  className="settings-select"
                >
                  <option value="">Varsayılan Mikrofon</option>
                  {audioDevices
                    .filter((d) => !d.is_loopback)
                    .map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                        {d.is_default ? " (varsayılan)" : ""}
                      </option>
                    ))}
                </select>
                <p className="settings-hint">
                  Kayıtta kullanılacak mikrofon cihazını seçin.
                </p>
              </div>
            )}

            <div className="settings-group">
              <label id="transcription-mode-label">Transkripsiyon Modu</label>
              <div
                className="settings-segmented"
                role="radiogroup"
                aria-labelledby="transcription-mode-label"
              >
                <button
                  type="button"
                  role="radio"
                  aria-checked={draft.liveTranscription}
                  className={`settings-segmented-btn ${draft.liveTranscription ? "active" : ""}`}
                  onClick={() => setDraft({ ...draft, liveTranscription: true })}
                >
                  Arka Plan (Hızlı)
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={!draft.liveTranscription}
                  className={`settings-segmented-btn ${!draft.liveTranscription ? "active" : ""}`}
                  onClick={() => setDraft({ ...draft, liveTranscription: false })}
                >
                  Klasik
                </button>
              </div>
              <p className="settings-hint">
                {draft.liveTranscription
                  ? "Kayıt sırasında chunk'lar arka planda transkribe edilir. Toplantı bitince sadece not üretimi beklenir."
                  : "Tüm transkripsiyon ve not üretimi toplantı bittikten sonra yapılır."}
              </p>
            </div>

            <div className="settings-group">
              <label id="default-meeting-type-label">
                Varsayılan Toplantı Türü
              </label>
              <div
                className="settings-segmented wrap"
                role="radiogroup"
                aria-labelledby="default-meeting-type-label"
              >
                {allMeetingTypes.map((mt) => (
                  <button
                    key={mt.value}
                    type="button"
                    role="radio"
                    aria-checked={(draft.defaultMeetingType ?? "general") === mt.value}
                    className={`settings-segmented-btn ${
                      (draft.defaultMeetingType ?? "general") === mt.value
                        ? "active"
                        : ""
                    }`}
                    onClick={() =>
                      setDraft({ ...draft, defaultMeetingType: mt.value })
                    }
                  >
                    {mt.label}
                  </button>
                ))}
              </div>
              <p className="settings-hint">
                Not üretiminde kullanılacak varsayılan toplantı şablonu.
              </p>
            </div>

            <div className="settings-group">
              <label
                className="settings-checkbox-row"
                htmlFor="settings-meeting-notify"
              >
                <input
                  id="settings-meeting-notify"
                  type="checkbox"
                  checked={draft.meetingDetectionNotifications !== false}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      meetingDetectionNotifications: e.target.checked,
                    })
                  }
                />
                <span>Toplantı uygulaması algılandığında bildirim gönder</span>
              </label>
              <p className="settings-hint">
                Zoom, Microsoft Teams, Discord, Slack, Webex veya Google Meet açıldığında tek seferlik hatırlatma gösterir.
              </p>
            </div>
          </section>

          {/* ── 2. Dil & Özel Şablonlar ── */}
          <section id="sec-language" className="settings-section">
            <div className="settings-section-header">
              <span className="settings-section-icon" aria-hidden="true">
                <Languages size={17} strokeWidth={1.75} />
              </span>
              <div className="settings-section-heading">
                <h2 className="settings-section-title">
                  Dil &amp; Özel Şablonlar
                </h2>
                <p className="settings-section-desc">
                  Konuşma tanıma dili, üretilen not dili ve özel toplantı prompt şablonları.
                </p>
              </div>
            </div>

            <div className="settings-row-2">
              <div className="settings-group">
                <label htmlFor="settings-tx-lang">Transkripsiyon Dili</label>
                <select
                  id="settings-tx-lang"
                  value={draft.transcriptionLanguage ?? "tr"}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      transcriptionLanguage: e.target.value as TranscriptionLanguage,
                    })
                  }
                  className="settings-select"
                >
                  {TRANSCRIPTION_LANGUAGES.map((l) => (
                    <option key={l.value} value={l.value}>
                      {l.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="settings-group">
                <label htmlFor="settings-output-lang">Not Çıktı Dili</label>
                <select
                  id="settings-output-lang"
                  value={draft.outputLanguage ?? "tr"}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      outputLanguage: e.target.value as OutputLanguage,
                    })
                  }
                  className="settings-select"
                >
                  {OUTPUT_LANGUAGES.map((l) => (
                    <option key={l.value} value={l.value}>
                      {l.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="settings-group">
              <label htmlFor="settings-vocab">Özel Terim Sözlüğü</label>
              <textarea
                id="settings-vocab"
                className="settings-textarea"
                rows={3}
                value={draft.customVocabulary ?? ""}
                onChange={(e) =>
                  setDraft({ ...draft, customVocabulary: e.target.value })
                }
                placeholder="Örn. MeetBrief, Kubernetes, OKR, Q4, Acme Corp"
              />
              <p className="settings-hint">
                Kısaltmalar, ürün adları, teknik terimler veya şirket isimlerini virgülle ayırarak girin. Whisper transkripsiyon doğruluğunu belirgin şekilde artırır.
              </p>
            </div>

            <div className="settings-group">
              <label>Özel Toplantı Şablonları</label>
              {(draft.customTemplates ?? []).length > 0 && (
                <ul className="settings-template-list">
                  {(draft.customTemplates ?? []).map((tpl) => (
                    <li key={tpl.id} className="settings-template-card">
                      <div className="settings-template-body">
                        <span className="settings-template-name">{tpl.name}</span>
                        <p className="settings-template-desc">
                          {tpl.promptInstructions}
                        </p>
                      </div>
                      <button
                        type="button"
                        className="settings-btn-danger"
                        onClick={() => handleDeleteTemplate(tpl.id)}
                        aria-label={`${tpl.name} şablonunu sil`}
                      >
                        <Trash2 size={14} strokeWidth={1.75} aria-hidden="true" />
                        <span>Sil</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}

              <div className="settings-template-form">
                <input
                  type="text"
                  className="settings-input"
                  value={newTplName}
                  onChange={(e) => setNewTplName(e.target.value)}
                  placeholder="Şablon adı (örn. Müşteri Görüşmesi)"
                  aria-label="Yeni şablon adı"
                />
                <textarea
                  className="settings-textarea"
                  value={newTplInstructions}
                  onChange={(e) => setNewTplInstructions(e.target.value)}
                  placeholder="AI için özel yönergeler (örn. Müşteri beklentileri, bütçe ve sonraki adımları vurgula)"
                  aria-label="Yeni şablon yönergeleri"
                  rows={2}
                />
                <button
                  type="button"
                  className="settings-btn-secondary"
                  onClick={handleAddTemplate}
                  disabled={!newTplName.trim() || !newTplInstructions.trim()}
                >
                  <Plus size={14} strokeWidth={1.75} aria-hidden="true" />
                  <span>+ Şablon Ekle</span>
                </button>
              </div>
            </div>
          </section>

          {/* ── 3. Yapay Zeka (API) ── */}
          <section id="sec-ai" className="settings-section">
            <div className="settings-section-header">
              <span className="settings-section-icon" aria-hidden="true">
                <Cpu size={17} strokeWidth={1.75} />
              </span>
              <div className="settings-section-heading">
                <h2 className="settings-section-title">
                  API Yapılandırması — Not Üretimi (Chat)
                </h2>
                <p className="settings-section-desc">
                  Bulut veya yerel yapay zeka modelleriyle not üretimi ve transkripsiyon bağlantıları.
                </p>
              </div>
            </div>

            <div className="discovery-box">
              <div className="discovery-header">
                <div>
                  <strong className="settings-subsection-title">
                    Yerel Sunucu Keşfi
                  </strong>
                  <p className="settings-hint">
                    Ollama, LM Studio, llama.cpp, Jan veya Speaches/Whisper sunucularını otomatik bulup tek tıkla bağlayın.
                  </p>
                </div>
                <button
                  type="button"
                  className="settings-btn-secondary"
                  onClick={handleScanLocalServers}
                  disabled={scanningLocal}
                >
                  {scanningLocal ? (
                    <Loader2
                      size={14}
                      strokeWidth={1.75}
                      className="timeline-spinner"
                      aria-hidden="true"
                    />
                  ) : (
                    <Radar size={14} strokeWidth={1.75} aria-hidden="true" />
                  )}
                  <span>
                    {scanningLocal ? "Taranıyor…" : "Yerel Sunucuları Tara"}
                  </span>
                </button>
              </div>

              {discoveredServers.length > 0 && (
                <div className="discovery-grid">
                  {discoveredServers.map((server) => {
                    const isConnected = connectedServerId === server.id;
                    return (
                      <div
                        key={server.id}
                        className={`discovery-card ${isConnected ? "connected" : ""}`}
                      >
                        <div className="discovery-card-meta">
                          <strong>{server.name}</strong>
                          <span className="settings-hint mono">
                            {server.baseUrl}
                          </span>
                          <span className="discovery-card-badge">
                            {server.kind === "transcription"
                              ? "Transkripsiyon"
                              : server.kind === "both"
                                ? "Chat + Transkripsiyon"
                                : "Chat"}{" "}
                            · {server.models.length} model
                          </span>
                          {server.runningModels &&
                            server.runningModels.length > 0 && (
                              <span className="settings-success">
                                Çalışıyor: {server.runningModels.join(", ")}
                              </span>
                            )}
                          {server.models.length > 0 && (
                            <span className="settings-hint mono">
                              {server.models.slice(0, 3).join(", ")}
                              {server.models.length > 3
                                ? ` +${server.models.length - 3}`
                                : ""}
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          className="settings-btn-secondary"
                          onClick={() => handleConnectDiscoveredServer(server)}
                        >
                          {isConnected ? (
                            <>
                              <Check size={13} strokeWidth={2.25} aria-hidden="true" />
                              <span>Seçildi</span>
                            </>
                          ) : (
                            <span>Bağlan</span>
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              {localScanError && (
                <p className="settings-error" role="status">
                  {localScanError}
                </p>
              )}

              {localScanDone && !localScanError && discoveredServers.length === 0 && (
                <p className="settings-hint">
                  Çalışan yerel yapay zeka sunucusu bulunamadı (Ollama 11434, LM Studio 1234, llama.cpp 9931/8080, Jan 1337, Yerel Whisper 8000 kontrol edildi).
                </p>
              )}
            </div>

            <div className="settings-group">
              <label htmlFor="settings-provider">Sağlayıcı</label>
              <select
                id="settings-provider"
                value={draft.providerId ?? "openai"}
                onChange={(e) => applyProvider(e.target.value)}
                className="settings-select"
              >
                {chatPresets.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.displayName}
                    {!p.featured ? " (legacy)" : ""}
                  </option>
                ))}
              </select>
              {activePreset?.notes && (
                <p className="settings-hint">{activePreset.notes}</p>
              )}
            </div>

            <div className="settings-group">
              <label htmlFor="settings-api-key">
                API Key{activePreset?.auth.style === "none" ? " (opsiyonel)" : ""}
              </label>
              <div className="settings-input-row">
                <input
                  id="settings-api-key"
                  type={showApiKey ? "text" : "password"}
                  value={draft.apiKey}
                  onChange={(e) => {
                    setDraft({ ...draft, apiKey: e.target.value });
                    if (errors.apiKey) setErrors((p) => ({ ...p, apiKey: "" }));
                  }}
                  placeholder={
                    activePreset?.auth.style === "none"
                      ? "Yerel sunucu için gerekmez"
                      : "API anahtarı"
                  }
                  className={`settings-input mono ${errors.apiKey ? "input-error" : ""}`}
                />
                <button
                  type="button"
                  className="settings-btn-icon"
                  onClick={() => setShowApiKey((v) => !v)}
                  aria-label="API anahtarını göster/gizle"
                  aria-pressed={showApiKey}
                >
                  {showApiKey ? (
                    <EyeOff size={16} strokeWidth={1.75} aria-hidden="true" />
                  ) : (
                    <Eye size={16} strokeWidth={1.75} aria-hidden="true" />
                  )}
                </button>
              </div>
              {errors.apiKey && <p className="settings-error">{errors.apiKey}</p>}
            </div>

            <div className="settings-group">
              <label htmlFor="settings-api-url">API Base URL</label>
              <input
                id="settings-api-url"
                type="text"
                value={draft.apiBaseUrl}
                onChange={(e) => {
                  setDraft({ ...draft, apiBaseUrl: e.target.value });
                  if (errors.apiBaseUrl) {
                    setErrors((p) => ({ ...p, apiBaseUrl: "" }));
                  }
                }}
                placeholder={activePreset?.baseUrl || "https://..."}
                className={`settings-input mono ${errors.apiBaseUrl ? "input-error" : ""}`}
              />
              {errors.apiBaseUrl && (
                <p className="settings-error">{errors.apiBaseUrl}</p>
              )}
            </div>

            <div className="settings-row-2">
              <div className="settings-group">
                <label htmlFor="settings-chat-model">Chat modeli</label>
                <div className="model-fetch-row">
                  {chatModels.length > 0 && !customChatModelMode ? (
                    <select
                      id="settings-chat-model"
                      value={
                        draft.chatModel && chatModels.includes(draft.chatModel)
                          ? draft.chatModel
                          : draft.chatModel || chatModels[0]
                      }
                      onChange={(e) => {
                        if (e.target.value === CUSTOM_MODEL_OPTION) {
                          setCustomChatModelMode(true);
                          return;
                        }
                        setDraft({
                          ...draft,
                          chatModel: e.target.value || undefined,
                        });
                        if (errors.chatModel) {
                          setErrors((p) => ({ ...p, chatModel: "" }));
                        }
                      }}
                      className={`settings-select mono ${errors.chatModel ? "input-error" : ""}`}
                    >
                      {draft.chatModel &&
                        !chatModels.includes(draft.chatModel) && (
                          <option value={draft.chatModel}>
                            {draft.chatModel} (mevcut)
                          </option>
                        )}
                      {chatModels.map((model) => (
                        <option key={model} value={model}>
                          {model}
                        </option>
                      ))}
                      <option value={CUSTOM_MODEL_OPTION}>
                        Özel model adı gir...
                      </option>
                    </select>
                  ) : (
                    <input
                      id="settings-chat-model"
                      type="text"
                      value={draft.chatModel ?? ""}
                      onChange={(e) => {
                        setDraft({
                          ...draft,
                          chatModel: e.target.value || undefined,
                        });
                        if (errors.chatModel) {
                          setErrors((p) => ({ ...p, chatModel: "" }));
                        }
                      }}
                      placeholder={activePreset?.defaultModels.chat}
                      className={`settings-input mono ${errors.chatModel ? "input-error" : ""}`}
                    />
                  )}
                  <button
                    type="button"
                    className="settings-btn-icon btn-fetch-models"
                    onClick={handleFetchChatModels}
                    disabled={fetchingChatModels}
                    aria-label="Chat modellerini getir"
                  >
                    <RefreshCw
                      size={14}
                      strokeWidth={1.75}
                      className={fetchingChatModels ? "timeline-spinner" : ""}
                      aria-hidden="true"
                    />
                    <span>{chatModels.length > 0 ? "Yenile" : "Modelleri Getir"}</span>
                  </button>
                </div>
                {customChatModelMode && chatModels.length > 0 && (
                  <button
                    type="button"
                    className="settings-btn-secondary"
                    onClick={() => setCustomChatModelMode(false)}
                  >
                    <span>Listeden seç</span>
                  </button>
                )}
                {chatModelsMsg && (
                  <p className="settings-hint">{chatModelsMsg}</p>
                )}
                {errors.chatModel && (
                  <p className="settings-error">{errors.chatModel}</p>
                )}
              </div>

              {!draft.useSeparateTranscriptionProvider &&
                activePreset?.capabilities.transcription !== false && (
                  <div className="settings-group">
                    <label htmlFor="settings-transcription-model">
                      Transkripsiyon modeli
                    </label>
                    {chatModels.length > 0 &&
                    draft.providerId === "gemini" &&
                    !customChatModelMode ? (
                      <select
                        id="settings-transcription-model"
                        className="settings-select mono"
                        value={
                          draft.transcriptionModel &&
                          chatModels.includes(draft.transcriptionModel)
                            ? draft.transcriptionModel
                            : draft.transcriptionModel || chatModels[0]
                        }
                        onChange={(e) => {
                          if (e.target.value === CUSTOM_MODEL_OPTION) {
                            setCustomChatModelMode(true);
                            return;
                          }
                          setDraft({
                            ...draft,
                            transcriptionModel: e.target.value || undefined,
                          });
                        }}
                      >
                        {draft.transcriptionModel &&
                          !chatModels.includes(draft.transcriptionModel) && (
                            <option value={draft.transcriptionModel}>
                              {draft.transcriptionModel} (mevcut)
                            </option>
                          )}
                        {chatModels.map((model) => (
                          <option key={model} value={model}>
                            {model}
                          </option>
                        ))}
                        <option value={CUSTOM_MODEL_OPTION}>
                          Özel model adı gir...
                        </option>
                      </select>
                    ) : (
                      <input
                        id="settings-transcription-model"
                        type="text"
                        className="settings-input mono"
                        value={draft.transcriptionModel ?? ""}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            transcriptionModel: e.target.value || undefined,
                          })
                        }
                        placeholder={activePreset?.defaultModels.transcription}
                      />
                    )}
                  </div>
                )}
            </div>

            {activePreset?.requiresApiVersion && (
              <div className="settings-group">
                <label htmlFor="settings-azure-version">Azure API version</label>
                <input
                  id="settings-azure-version"
                  type="text"
                  className="settings-input mono"
                  value={draft.azureApiVersion ?? "2024-06-01"}
                  onChange={(e) =>
                    setDraft({ ...draft, azureApiVersion: e.target.value })
                  }
                />
              </div>
            )}

            <div className="settings-test-row">
              <button
                type="button"
                className="settings-btn-secondary"
                onClick={handleTestConnection}
                disabled={testing}
                aria-label="Bağlantıyı test et"
              >
                <Plug size={14} strokeWidth={1.75} aria-hidden="true" />
                <span>{testing ? "Test ediliyor…" : "Bağlantıyı test et"}</span>
              </button>
              {connectionMsg && (
                <p
                  className={connectionOk ? "settings-success" : "settings-error"}
                  role="status"
                >
                  {connectionMsg}
                </p>
              )}
            </div>

            <div className="settings-split-box">
              <label
                className="settings-checkbox-row"
                htmlFor="settings-separate-tx"
              >
                <input
                  id="settings-separate-tx"
                  type="checkbox"
                  checked={Boolean(draft.useSeparateTranscriptionProvider)}
                  onChange={(e) => handleToggleSeparateTx(e.target.checked)}
                />
                <span>
                  Transkripsiyon için ayrı sağlayıcı kullan (örn. Anthropic + Groq / Ollama + Yerel Whisper)
                </span>
              </label>

              {draft.useSeparateTranscriptionProvider && (
                <div className="settings-split-fields">
                  <div className="settings-group">
                    <label htmlFor="settings-tx-provider">
                      Transkripsiyon Sağlayıcısı
                    </label>
                    <select
                      id="settings-tx-provider"
                      value={draft.transcriptionProviderId ?? "local-whisper"}
                      onChange={(e) => applyTxProvider(e.target.value)}
                      className="settings-select"
                    >
                      {txPresets.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.displayName}
                        </option>
                      ))}
                    </select>
                    {activeTxPreset?.notes && (
                      <p className="settings-hint">{activeTxPreset.notes}</p>
                    )}
                  </div>

                  <div className="settings-group">
                    <label htmlFor="settings-tx-api-key">
                      Transkripsiyon API Key
                      {activeTxPreset?.auth.style === "none" ? " (opsiyonel)" : ""}
                    </label>
                    <div className="settings-input-row">
                      <input
                        id="settings-tx-api-key"
                        type={showTxApiKey ? "text" : "password"}
                        value={draft.transcriptionApiKey ?? ""}
                        onChange={(e) => {
                          setDraft({
                            ...draft,
                            transcriptionApiKey: e.target.value,
                          });
                          if (errors.transcriptionApiKey) {
                            setErrors((p) => ({
                              ...p,
                              transcriptionApiKey: "",
                            }));
                          }
                        }}
                        placeholder={
                          activeTxPreset?.auth.style === "none"
                            ? "Yerel sunucu için gerekmez"
                            : "Transkripsiyon API anahtarı"
                        }
                        className={`settings-input mono ${
                          errors.transcriptionApiKey ? "input-error" : ""
                        }`}
                      />
                      <button
                        type="button"
                        className="settings-btn-icon"
                        onClick={() => setShowTxApiKey((v) => !v)}
                        aria-label="Transkripsiyon API anahtarını göster/gizle"
                        aria-pressed={showTxApiKey}
                      >
                        {showTxApiKey ? (
                          <EyeOff
                            size={16}
                            strokeWidth={1.75}
                            aria-hidden="true"
                          />
                        ) : (
                          <Eye
                            size={16}
                            strokeWidth={1.75}
                            aria-hidden="true"
                          />
                        )}
                      </button>
                    </div>
                    {errors.transcriptionApiKey && (
                      <p className="settings-error">
                        {errors.transcriptionApiKey}
                      </p>
                    )}
                  </div>

                  <div className="settings-group">
                    <label htmlFor="settings-tx-api-url">
                      Transkripsiyon Base URL
                    </label>
                    <input
                      id="settings-tx-api-url"
                      type="text"
                      value={draft.transcriptionApiBaseUrl ?? ""}
                      onChange={(e) => {
                        setDraft({
                          ...draft,
                          transcriptionApiBaseUrl: e.target.value,
                        });
                        if (errors.transcriptionApiBaseUrl) {
                          setErrors((p) => ({
                            ...p,
                            transcriptionApiBaseUrl: "",
                          }));
                        }
                      }}
                      placeholder={
                        activeTxPreset?.baseUrl || "http://localhost:8000/v1"
                      }
                      className={`settings-input mono ${
                        errors.transcriptionApiBaseUrl ? "input-error" : ""
                      }`}
                    />
                    {errors.transcriptionApiBaseUrl && (
                      <p className="settings-error">
                        {errors.transcriptionApiBaseUrl}
                      </p>
                    )}
                  </div>

                  <div className="settings-group">
                    <label htmlFor="settings-tx-model">
                      Transkripsiyon modeli
                    </label>
                    <div className="model-fetch-row">
                      {txModels.length > 0 && !customTxModelMode ? (
                        <select
                          id="settings-tx-model"
                          value={
                            draft.transcriptionModel &&
                            txModels.includes(draft.transcriptionModel)
                              ? draft.transcriptionModel
                              : draft.transcriptionModel || txModels[0]
                          }
                          onChange={(e) => {
                            if (e.target.value === CUSTOM_MODEL_OPTION) {
                              setCustomTxModelMode(true);
                              return;
                            }
                            setDraft({
                              ...draft,
                              transcriptionModel: e.target.value || undefined,
                            });
                            if (errors.transcriptionModel) {
                              setErrors((p) => ({
                                ...p,
                                transcriptionModel: "",
                              }));
                            }
                          }}
                          className={`settings-select mono ${
                            errors.transcriptionModel ? "input-error" : ""
                          }`}
                        >
                          {draft.transcriptionModel &&
                            !txModels.includes(draft.transcriptionModel) && (
                              <option value={draft.transcriptionModel}>
                                {draft.transcriptionModel} (mevcut)
                              </option>
                            )}
                          {txModels.map((model) => (
                            <option key={model} value={model}>
                              {model}
                            </option>
                          ))}
                          <option value={CUSTOM_MODEL_OPTION}>
                            Özel model adı gir...
                          </option>
                        </select>
                      ) : (
                        <input
                          id="settings-tx-model"
                          type="text"
                          value={draft.transcriptionModel ?? ""}
                          onChange={(e) => {
                            setDraft({
                              ...draft,
                              transcriptionModel: e.target.value || undefined,
                            });
                            if (errors.transcriptionModel) {
                              setErrors((p) => ({
                                ...p,
                                transcriptionModel: "",
                              }));
                            }
                          }}
                          placeholder={activeTxPreset?.defaultModels.transcription}
                          className={`settings-input mono ${
                            errors.transcriptionModel ? "input-error" : ""
                          }`}
                        />
                      )}
                      <button
                        type="button"
                        className="settings-btn-icon btn-fetch-models"
                        onClick={handleFetchTxModels}
                        disabled={fetchingTxModels}
                        aria-label="Transkripsiyon modellerini getir"
                      >
                        <RefreshCw
                          size={14}
                          strokeWidth={1.75}
                          className={fetchingTxModels ? "timeline-spinner" : ""}
                          aria-hidden="true"
                        />
                        <span>{txModels.length > 0 ? "Yenile" : "Modelleri Getir"}</span>
                      </button>
                    </div>
                    {customTxModelMode && txModels.length > 0 && (
                      <button
                        type="button"
                        className="settings-btn-secondary"
                        onClick={() => setCustomTxModelMode(false)}
                      >
                        <span>Listeden seç</span>
                      </button>
                    )}
                    {txModelsMsg && (
                      <p className="settings-hint">{txModelsMsg}</p>
                    )}
                    {errors.transcriptionModel && (
                      <p className="settings-error">
                        {errors.transcriptionModel}
                      </p>
                    )}
                  </div>

                  {activeTxPreset?.requiresApiVersion && (
                    <div className="settings-group">
                      <label htmlFor="settings-tx-azure-version">
                        Transkripsiyon Azure API version
                      </label>
                      <input
                        id="settings-tx-azure-version"
                        type="text"
                        className="settings-input mono"
                        value={draft.transcriptionAzureApiVersion ?? "2024-06-01"}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            transcriptionAzureApiVersion: e.target.value,
                          })
                        }
                      />
                    </div>
                  )}

                  <div className="settings-test-row">
                    <button
                      type="button"
                      className="settings-btn-secondary"
                      onClick={handleTestTxConnection}
                      disabled={txTesting}
                      aria-label="Transkripsiyon bağlantısını test et"
                    >
                      <Plug size={14} strokeWidth={1.75} aria-hidden="true" />
                      <span>
                        {txTesting
                          ? "Test ediliyor…"
                          : "Transkripsiyon Bağlantısını Test Et"}
                      </span>
                    </button>
                    {txConnectionMsg && (
                      <p
                        className={
                          txConnectionOk ? "settings-success" : "settings-error"
                        }
                        role="status"
                      >
                        {txConnectionMsg}
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* ── 4. Depolama & Obsidian ── */}
          <section id="sec-storage" className="settings-section">
            <div className="settings-section-header">
              <span className="settings-section-icon" aria-hidden="true">
                <FolderOpen size={17} strokeWidth={1.75} />
              </span>
              <div className="settings-section-heading">
                <h2 className="settings-section-title">
                  Depolama &amp; Obsidian
                </h2>
                <p className="settings-section-desc">
                  Toplantı notlarının ve ham ses kayıtlarının saklandığı klasörler.
                </p>
              </div>
            </div>

            <div className="settings-group">
              <label htmlFor="settings-notes-dir">Notlar Dizini</label>
              <div className="settings-input-row">
                <input
                  id="settings-notes-dir"
                  type="text"
                  className="settings-input mono"
                  value={draft.notesDir}
                  onChange={(e) =>
                    setDraft({ ...draft, notesDir: e.target.value })
                  }
                />
                <button
                  type="button"
                  className="settings-btn-icon"
                  onClick={() =>
                    handleBrowseDir("notesDir", "Notlar dizinini seç")
                  }
                  aria-label="Notlar dizini seç"
                >
                  <FolderOpen size={15} strokeWidth={1.75} aria-hidden="true" />
                  <span>Gözat</span>
                </button>
              </div>
            </div>

            <div className="settings-group">
              <label htmlFor="settings-recordings-dir">Kayıtlar Dizini</label>
              <div className="settings-input-row">
                <input
                  id="settings-recordings-dir"
                  type="text"
                  className="settings-input mono"
                  value={draft.recordingsDir}
                  onChange={(e) =>
                    setDraft({ ...draft, recordingsDir: e.target.value })
                  }
                />
                <button
                  type="button"
                  className="settings-btn-icon"
                  onClick={() =>
                    handleBrowseDir("recordingsDir", "Kayıtlar dizinini seç")
                  }
                  aria-label="Kayıtlar dizini seç"
                >
                  <FolderOpen size={15} strokeWidth={1.75} aria-hidden="true" />
                  <span>Gözat</span>
                </button>
              </div>
            </div>

            <div className="settings-subsection-divider" />

            <div className="settings-subsection-heading">
              <h3 className="settings-subsection-title">Obsidian Entegrasyonu</h3>
            </div>

            {vaults.length > 0 ? (
              <div className="settings-group">
                <label htmlFor="settings-obsidian-vault">Vault Seçin</label>
                <select
                  id="settings-obsidian-vault"
                  value={draft.obsidianVaultPath || ""}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      obsidianVaultPath: e.target.value || undefined,
                    })
                  }
                  className="settings-select"
                >
                  <option value="">Kapalı — Obsidian&apos;a gönderme</option>
                  {vaults.map((v) => (
                    <option key={v.path} value={v.path}>
                      {v.name}
                    </option>
                  ))}
                </select>
                <p className="settings-hint">
                  {draft.obsidianVaultPath
                    ? `Notlar "${getBasename(draft.obsidianVaultPath)}" vault'una otomatik kopyalanacak.`
                    : "Bir vault seçerseniz notlar otomatik olarak Obsidian'a kopyalanır."}
                </p>
              </div>
            ) : (
              <div className="settings-group">
                <label htmlFor="settings-obsidian">Vault Yolu (opsiyonel)</label>
                <div className="settings-input-row">
                  <input
                    id="settings-obsidian"
                    type="text"
                    className="settings-input mono"
                    value={draft.obsidianVaultPath || ""}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        obsidianVaultPath: e.target.value || undefined,
                      })
                    }
                    placeholder="/Users/.../ObsidianVault"
                  />
                  <button
                    type="button"
                    className="settings-btn-icon"
                    onClick={() =>
                      handleBrowseDir("obsidianVaultPath", "Obsidian Vault seç")
                    }
                    aria-label="Obsidian Vault seç"
                  >
                    <FolderOpen
                      size={15}
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                    <span>Gözat</span>
                  </button>
                </div>
                <p className="settings-hint">
                  Obsidian kurulu değil veya vault bulunamadı. Manuel yol girebilir veya seçebilirsiniz.
                </p>
              </div>
            )}
          </section>

          {/* ── 5. Görünüm & Kısayollar ── */}
          <section id="sec-appearance" className="settings-section">
            <div className="settings-section-header">
              <span className="settings-section-icon" aria-hidden="true">
                <Palette size={17} strokeWidth={1.75} />
              </span>
              <div className="settings-section-heading">
                <h2 className="settings-section-title">
                  Görünüm &amp; Kısayollar
                </h2>
                <p className="settings-section-desc">
                  Uygulama teması ve sistem geneli klavye kısayolları.
                </p>
              </div>
            </div>

            <div className="settings-group">
              <label id="theme-selector-label">Tema</label>
              <div
                className="settings-theme-grid"
                role="radiogroup"
                aria-label="Uygulama teması"
              >
                {THEME_OPTIONS.map((option) => {
                  const selected = activeTheme === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      className={`settings-theme-card ${selected ? "active" : ""}`}
                      onClick={() => setDraft({ ...draft, theme: option.value })}
                    >
                      <div
                        className="settings-theme-preview"
                        data-theme={option.value}
                        aria-hidden="true"
                      >
                        <div className="settings-theme-preview-rail">
                          <span className="settings-theme-preview-dot" />
                          <span className="settings-theme-preview-bar accent" />
                          <span className="settings-theme-preview-bar" />
                        </div>
                        <div className="settings-theme-preview-main">
                          <div className="settings-theme-preview-card">
                            <span className="settings-theme-preview-line short" />
                            <span className="settings-theme-preview-line" />
                          </div>
                        </div>
                      </div>
                      <div className="settings-theme-meta">
                        <div>
                          <div className="settings-theme-name">
                            {option.label}
                          </div>
                          <div className="settings-theme-desc">{option.desc}</div>
                        </div>
                        {selected && (
                          <span
                            className="settings-theme-check"
                            aria-hidden="true"
                          >
                            <Check size={12} strokeWidth={2.5} />
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="settings-subsection-divider" />

            <div className="settings-group">
              <div className="settings-subsection-heading">
                <h3
                  className="settings-subsection-title"
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "var(--space-2)",
                  }}
                >
                  <Keyboard size={15} strokeWidth={1.75} aria-hidden="true" />
                  <span>Klavye Kısayolları</span>
                </h3>
              </div>

              <table
                className="settings-shortcuts-table"
                aria-label="Klavye kısayolları"
              >
                <tbody>
                  {shortcutRows.map((row) => (
                    <tr key={row.label}>
                      <td>{row.label}</td>
                      <td>
                        <span className="settings-shortcut-scope">
                          {row.scope}
                        </span>
                      </td>
                      <td>
                        <span className="settings-kbd-group">
                          {row.keys.map((keyLabel) => (
                            <kbd key={keyLabel} className="settings-kbd">
                              {keyLabel}
                            </kbd>
                          ))}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      </div>

      {/* ── Sticky Bottom Save Bar ── */}
      <div
        className={`settings-save-bar ${
          saveError
            ? "is-error"
            : saved
              ? "is-saved"
              : isDirty
                ? "is-dirty"
                : ""
        }`}
      >
        <span
          className={`settings-save-status ${
            saveError ? "error" : saved ? "saved" : isDirty ? "dirty" : ""
          }`}
          role={saveError ? "alert" : saved ? "status" : undefined}
        >
          {saveError ? (
            <>
              <AlertCircle size={15} strokeWidth={2} aria-hidden="true" />
              <span>{saveError}</span>
            </>
          ) : saved ? (
            <>
              <Check size={15} strokeWidth={2} aria-hidden="true" />
              <span>Ayarlar kaydedildi ve uygulandı.</span>
            </>
          ) : isDirty ? (
            <>
              <span className="settings-dirty-dot" aria-hidden="true" />
              <span>Kaydedilmemiş değişiklikler var.</span>
            </>
          ) : (
            <span>Tüm ayarlar güncel.</span>
          )}
        </span>

        <div className="settings-save-actions">
          {isDirty && !saving && (
            <button
              type="button"
              onClick={handleRevert}
              className="settings-btn-secondary"
            >
              <RotateCcw size={14} strokeWidth={1.75} aria-hidden="true" />
              <span>Geri Al</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className={`settings-save-btn ${saved ? "saved" : ""}`}
            aria-label="Ayarları kaydet"
          >
            {saving ? (
              <>
                <Loader2
                  size={15}
                  strokeWidth={2}
                  className="timeline-spinner"
                  aria-hidden="true"
                />
                <span>Kaydediliyor…</span>
              </>
            ) : saved ? (
              <>
                <Check size={15} strokeWidth={2} aria-hidden="true" />
                <span>Kaydedildi ✓</span>
              </>
            ) : (
              <span>Kaydet</span>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
