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
  LocalWhisperStatus,
  MeetingType,
  OutputLanguage,
  ThemeMode,
  TranscriptionLanguage,
  UiLanguage,
} from "../types";
import { LocalWhisperSetupCard } from "./LocalWhisperSetupCard";
import {
  getLocalizedProviderDisplayName,
  getLocalizedProviderNote,
  getLocalizedServerName,
  useI18n,
} from "../i18n";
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

const NAV_SECTION_META: {
  id: SectionId;
  key: "recording" | "language" | "ai" | "storage" | "appearance";
  icon: typeof Mic;
}[] = [
  { id: "sec-recording", key: "recording", icon: Mic },
  { id: "sec-language", key: "language", icon: Languages },
  { id: "sec-ai", key: "ai", icon: Cpu },
  { id: "sec-storage", key: "storage", icon: FolderOpen },
  { id: "sec-appearance", key: "appearance", icon: Palette },
];

const BUILTIN_MEETING_TYPE_KEYS: Array<
  | "general"
  | "detailed"
  | "keypoints"
  | "standup"
  | "planning"
  | "retrospective"
  | "one-on-one"
  | "client-call"
  | "tech-review"
> = [
  "general",
  "detailed",
  "keypoints",
  "standup",
  "planning",
  "retrospective",
  "one-on-one",
  "client-call",
  "tech-review",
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
  const layoutRef = useRef<HTMLDivElement | null>(null);
  const draftRef = useRef(draft);
  const savedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latestConfigThemeRef = useRef<ThemeMode>(
    config.theme === "light" ? "light" : "dark"
  );
  const handleSaveRef = useRef<() => Promise<void>>(async () => {});

  draftRef.current = draft;

  const { lang, t } = useI18n(draft.uiLanguage ?? config.uiLanguage);

  const isMac = isMacPlatform();
  const activeTheme: ThemeMode = draft.theme === "light" ? "light" : "dark";
  const activeUiLang: UiLanguage = lang;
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
  const navSections = NAV_SECTION_META.map((sec) => ({
    ...sec,
    label: t.settings.nav[sec.key],
  }));
  const transcriptionLanguages: { value: TranscriptionLanguage; label: string }[] = [
    { value: "tr", label: "Türkçe" },
    { value: "auto", label: t.settings.txLangAuto },
    { value: "en", label: "English" },
    { value: "de", label: "Deutsch" },
    { value: "fr", label: "Français" },
    { value: "es", label: "Español" },
  ];
  const outputLanguages: { value: OutputLanguage; label: string }[] = [
    { value: "tr", label: "Türkçe" },
    { value: "en", label: "English" },
    { value: "auto", label: t.settings.outputLangAuto },
  ];
  const themeOptions: { value: ThemeMode; label: string; desc: string }[] = [
    {
      value: "dark",
      label: t.settings.themes.dark.label,
      desc: t.settings.themes.dark.desc,
    },
    {
      value: "light",
      label: t.settings.themes.light.label,
      desc: t.settings.themes.light.desc,
    },
  ];
  const allMeetingTypes = [
    ...BUILTIN_MEETING_TYPE_KEYS.map((key) => ({
      value: key as MeetingType,
      label: t.recording.meetingTypes[key],
    })),
    ...(draft.customTemplates ?? []).map((tpl) => ({
      value: tpl.id,
      label: tpl.name,
    })),
  ];

  const shortcutRows = [
    {
      label: t.settings.shortcutStartStop,
      scope: t.settings.scopeGlobal,
      keys: isMac ? ["⌘", "⇧", "R"] : ["Ctrl", "Shift", "R"],
    },
    {
      label: t.settings.shortcutPauseResume,
      scope: t.settings.scopeGlobal,
      keys: isMac ? ["⌘", "⇧", "P"] : ["Ctrl", "Shift", "P"],
    },
    {
      label: t.settings.shortcutMute,
      scope: t.settings.scopeGlobal,
      keys: isMac ? ["⌘", "⇧", "M"] : ["Ctrl", "Shift", "M"],
    },
    {
      label: t.settings.shortcutBookmark,
      scope: t.settings.scopeGlobal,
      keys: isMac ? ["⌘", "⇧", "B"] : ["Ctrl", "Shift", "B"],
    },
    {
      label: t.settings.shortcutPalette,
      scope: t.settings.scopeInApp,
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
    const elements = NAV_SECTION_META.map((s) => document.getElementById(s.id)).filter(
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

  useEffect(() => {
    const layout = layoutRef.current;
    if (!layout) return;

    const onFocusIn = (event: FocusEvent) => {
      const target = event.target;
      if (!(target instanceof HTMLElement)) return;
      if (!layout.contains(target)) return;
      if (!target.matches("input, select, textarea")) return;
      if (typeof target.scrollIntoView === "function") {
        target.scrollIntoView({ block: "nearest", inline: "nearest" });
      }
    };

    layout.addEventListener("focusin", onFocusIn);
    return () => layout.removeEventListener("focusin", onFocusIn);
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

  async function handleLocalWhisperConfigured(payload: {
    baseUrl: string;
    model: string;
    status: LocalWhisperStatus;
    action: "installed" | "started";
  }) {
    const nextDraft: AppConfig = {
      ...draftRef.current,
      useSeparateTranscriptionProvider: true,
      transcriptionProviderId: "local-whisper",
      transcriptionApiBaseUrl: payload.baseUrl,
      transcriptionModel: payload.model,
    };
    draftRef.current = nextDraft;
    setDraft(nextDraft);
    setTxModels((prev) =>
      prev.includes(payload.model) ? prev : [payload.model, ...prev]
    );
    setErrors((p) => {
      const next = { ...p };
      delete next.transcriptionApiKey;
      delete next.transcriptionApiBaseUrl;
      delete next.transcriptionModel;
      return next;
    });
    setTxConnectionOk(true);
    setTxConnectionMsg(t.settings.localWhisper.configuredNotice(payload.model));

    const toastMessage =
      payload.action === "installed"
        ? t.settings.localWhisper.configuredToast(payload.model)
        : t.settings.localWhisper.startedToast(payload.model);

    setSaveError(null);
    setSaving(true);
    try {
      const result = await onSave(nextDraft);
      if (result === false) {
        setSaved(false);
        setSaveError(t.settings.saveFailedGeneric);
      } else {
        setSaved(true);
        if (savedTimerRef.current) clearTimeout(savedTimerRef.current);
        savedTimerRef.current = setTimeout(() => {
          savedTimerRef.current = null;
          setSaved(false);
        }, 3000);
        onNotify?.(toastMessage, "success");
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setSaved(false);
      setSaveError(t.settings.saveFailedWithMsg(msg));
      onNotify?.(t.settings.saveFailedWithMsg(msg), "error");
    } finally {
      setSaving(false);
    }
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
      setLocalScanError((e as Error).message || t.settings.scanErrorFallback);
    } finally {
      setScanningLocal(false);
      setLocalScanDone(true);
    }
  }

  function handleConnectDiscoveredServer(server: DiscoveredLocalServer) {
    const preferredModel = server.runningModels?.[0] ?? server.models[0];
    const displayServerName = getLocalizedServerName(
      server.providerId,
      server.name,
      lang
    );
    setConnectedServerId(server.id);
    if (server.kind === "transcription") {
      setDraft((prev) => ({
        ...prev,
        useSeparateTranscriptionProvider: true,
        transcriptionProviderId: server.providerId,
        transcriptionApiBaseUrl: server.baseUrl,
        transcriptionModel: preferredModel || prev.transcriptionModel || "",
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
        t.settings.serverAppliedToast(displayServerName, preferredModel),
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
      t.settings.serverAppliedToast(displayServerName, preferredModel),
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
            result.error || (opts?.silent ? "" : t.settings.modelsEmpty)
          );
        } else {
          setTxModels([]);
          setTxModelsMsg(
            result.error || (opts?.silent ? "" : t.settings.modelsEmpty)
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
              ? t.settings.modelAutoReplaced(existingModel, bestModel)
              : t.settings.modelsLoadedWithPick(models.length, bestModel)
          );
        } else {
          setChatModelsMsg(t.settings.modelsLoaded(models.length));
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
              ? t.settings.modelAutoReplaced(existingTxModel, bestModel)
              : t.settings.modelsLoadedWithPick(models.length, bestModel)
          );
        } else {
          setTxModelsMsg(t.settings.modelsLoaded(models.length));
        }
      }
    } catch (e) {
      if (reqId !== reqRef.current) return;
      const errMsg = (e as Error).message || t.settings.modelsFetchFailed;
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
    const main = validateProviderSettings(draft, lang);
    const tx = validateTranscriptionSettings(draft, lang);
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
    const main = validateProviderSettings(draft, lang);
    setErrors((prev) => ({ ...prev, ...main.errors }));
    if (!main.ok) {
      const firstErr =
        Object.values(main.errors)[0] ?? t.settings.invalidConnectionSettings;
      setConnectionOk(false);
      setConnectionMsg(firstErr);
      return;
    }
    setTesting(true);
    setConnectionMsg("");
    setConnectionOk(null);
    try {
      const result = await testSettingsConnection(draft, undefined, lang);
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
    const tx = validateTranscriptionSettings(
      {
        ...draft,
        useSeparateTranscriptionProvider: true,
      },
      lang
    );
    setErrors((prev) => ({ ...prev, ...tx.errors }));
    if (!tx.ok) {
      const firstErr =
        Object.values(tx.errors)[0] ?? t.settings.invalidTxSettings;
      setTxConnectionOk(false);
      setTxConnectionMsg(firstErr);
      return;
    }
    setTxTesting(true);
    setTxConnectionMsg("");
    setTxConnectionOk(null);
    try {
      const result = await testTranscriptionConnection(draft, undefined, lang);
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
        onNotify?.(t.settings.folderSelectedToast, "info");
      }
    } catch (e) {
      console.warn("Directory picker failed:", e);
      onNotify?.(t.settings.folderPickerFailed, "error");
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
    onNotify?.(t.settings.templateAddedToast(name), "info");
  }

  function handleDeleteTemplate(id: string) {
    setDraft((prev) => ({
      ...prev,
      customTemplates: (prev.customTemplates ?? []).filter((tpl) => tpl.id !== id),
      defaultMeetingType:
        prev.defaultMeetingType === id ? "general" : prev.defaultMeetingType,
    }));
    onNotify?.(t.settings.templateRemovedToast, "info");
  }

  function handleRevert() {
    setDraft({ ...config });
    setErrors({});
    setSaveError(null);
    setSaved(false);
    setConnectedServerId(null);
    document.documentElement.dataset.theme = latestConfigThemeRef.current;
    onNotify?.(t.settings.revertedToast, "info");
  }

  const handleSave = async () => {
    if (saving) return;
    const validationErrors = validateForSave();
    const errorEntries = Object.entries(validationErrors);
    if (errorEntries.length > 0) {
      const [firstKey, firstMsg] = errorEntries[0];
      const msg = t.settings.saveCannot(firstMsg);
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
        setSaveError(t.settings.saveFailedGeneric);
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
      setSaveError(t.settings.saveFailedWithMsg(msg));
    } finally {
      setSaving(false);
    }
  };

  handleSaveRef.current = handleSave;

  return (
    <div className="screen settings-screen">
      <header className="settings-header settings-header-row">
        <div>
          <h1>{t.settings.title}</h1>
          <p className="settings-subtitle">{t.settings.subtitle}</p>
        </div>
        {onOpenOnboarding && (
          <button
            type="button"
            className="settings-btn-secondary"
            onClick={onOpenOnboarding}
          >
            <Wand2 size={14} strokeWidth={1.75} aria-hidden="true" />
            <span>{t.settings.setupWizardBtn}</span>
          </button>
        )}
      </header>

      <div className="settings-layout" ref={layoutRef}>
        <nav className="settings-rail" aria-label={t.settings.categoriesAria}>
          <div className="settings-rail-label">{t.settings.categoriesLabel}</div>
          {navSections.map((section) => {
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
                  {t.settings.secRecordingTitle}
                </h2>
                <p className="settings-section-desc">
                  {t.settings.secRecordingDesc}
                </p>
              </div>
            </div>

            <div className="settings-group">
              <label id="record-mode-label">{t.settings.recordModeLabel}</label>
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
                  {t.settings.recordModeMeeting}
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={!draft.useLoopback}
                  className={`settings-segmented-btn ${!draft.useLoopback ? "active" : ""}`}
                  onClick={() => setDraft({ ...draft, useLoopback: false })}
                >
                  {t.settings.recordModeMicOnly}
                </button>
              </div>
              <p className="settings-hint">
                {draft.useLoopback
                  ? t.settings.recordModeMeetingHint
                  : t.settings.recordModeMicHint}
              </p>
            </div>

            {audioDevices.filter((d) => !d.is_loopback).length > 0 && (
              <div className="settings-group">
                <label htmlFor="settings-input-device">
                  {t.settings.micLabel}
                </label>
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
                  <option value="">{t.settings.defaultMic}</option>
                  {audioDevices
                    .filter((d) => !d.is_loopback)
                    .map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                        {d.is_default ? t.settings.defaultTag : ""}
                      </option>
                    ))}
                </select>
                <p className="settings-hint">{t.settings.micHint}</p>
              </div>
            )}

            <div className="settings-group">
              <label id="transcription-mode-label">
                {t.settings.txModeLabel}
              </label>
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
                  {t.settings.txModeBackground}
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={!draft.liveTranscription}
                  className={`settings-segmented-btn ${!draft.liveTranscription ? "active" : ""}`}
                  onClick={() => setDraft({ ...draft, liveTranscription: false })}
                >
                  {t.settings.txModeClassic}
                </button>
              </div>
              <p className="settings-hint">
                {draft.liveTranscription
                  ? t.settings.txModeBgHint
                  : t.settings.txModeClassicHint}
              </p>
            </div>

            <div className="settings-group">
              <label id="default-meeting-type-label">
                {t.settings.defaultMeetingTypeLabel}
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
                {t.settings.defaultMeetingTypeHint}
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
                <span>{t.settings.meetingNotifyLabel}</span>
              </label>
              <p className="settings-hint">{t.settings.meetingNotifyHint}</p>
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
                  {t.settings.secLanguageTitle}
                </h2>
                <p className="settings-section-desc">
                  {t.settings.secLanguageDesc}
                </p>
              </div>
            </div>

            <div className="settings-row-2">
              <div className="settings-group">
                <label htmlFor="settings-tx-lang">{t.settings.txLangLabel}</label>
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
                  {transcriptionLanguages.map((l) => (
                    <option key={l.value} value={l.value}>
                      {l.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="settings-group">
                <label htmlFor="settings-output-lang">
                  {t.settings.outputLangLabel}
                </label>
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
                  {outputLanguages.map((l) => (
                    <option key={l.value} value={l.value}>
                      {l.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="settings-group">
              <label htmlFor="settings-vocab">{t.settings.vocabLabel}</label>
              <textarea
                id="settings-vocab"
                className="settings-textarea"
                rows={3}
                value={draft.customVocabulary ?? ""}
                onChange={(e) =>
                  setDraft({ ...draft, customVocabulary: e.target.value })
                }
                placeholder={t.settings.vocabPlaceholder}
              />
              <p className="settings-hint">{t.settings.vocabHint}</p>
            </div>

            <div className="settings-group">
              <label>{t.settings.customTemplatesLabel}</label>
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
                        aria-label={t.settings.deleteTemplateAria(tpl.name)}
                      >
                        <Trash2 size={14} strokeWidth={1.75} aria-hidden="true" />
                        <span>{t.common.delete}</span>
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
                  placeholder={t.settings.newTplNamePlaceholder}
                  aria-label={t.settings.newTplNameAria}
                />
                <textarea
                  className="settings-textarea"
                  value={newTplInstructions}
                  onChange={(e) => setNewTplInstructions(e.target.value)}
                  placeholder={t.settings.newTplInstructionsPlaceholder}
                  aria-label={t.settings.newTplInstructionsAria}
                  rows={2}
                />
                <button
                  type="button"
                  className="settings-btn-secondary"
                  onClick={handleAddTemplate}
                  disabled={!newTplName.trim() || !newTplInstructions.trim()}
                >
                  <Plus size={14} strokeWidth={1.75} aria-hidden="true" />
                  <span>{t.settings.addTemplateBtn}</span>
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
                  {t.settings.secAiTitle}
                </h2>
                <p className="settings-section-desc">{t.settings.secAiDesc}</p>
              </div>
            </div>

            <div className="discovery-box">
              <div className="discovery-header">
                <div>
                  <strong className="settings-subsection-title">
                    {t.settings.localDiscoveryTitle}
                  </strong>
                  <p className="settings-hint">
                    {t.settings.localDiscoveryDesc}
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
                    {scanningLocal
                      ? t.settings.scanning
                      : t.settings.scanLocalServers}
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
                          <strong>
                            {getLocalizedServerName(
                              server.providerId,
                              server.name,
                              lang
                            )}
                          </strong>
                          <span className="settings-hint mono">
                            {server.baseUrl}
                          </span>
                          <span className="discovery-card-badge">
                            {server.kind === "transcription"
                              ? t.settings.kindTranscription
                              : server.kind === "both"
                                ? t.settings.kindBoth
                                : t.settings.kindChat}{" "}
                            · {t.common.modelCount(server.models.length)}
                          </span>
                          {server.runningModels &&
                            server.runningModels.length > 0 && (
                              <span className="settings-success">
                                {t.settings.runningPrefix}
                                {server.runningModels.join(", ")}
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
                              <span>{t.settings.selected}</span>
                            </>
                          ) : (
                            <span>{t.settings.connect}</span>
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
                <p className="settings-hint">{t.settings.noLocalServersFound}</p>
              )}
            </div>

            <div className="settings-group">
              <label htmlFor="settings-provider">
                {t.settings.providerLabel}
              </label>
              <select
                id="settings-provider"
                value={draft.providerId ?? "openai"}
                onChange={(e) => applyProvider(e.target.value)}
                className="settings-select"
              >
                {chatPresets.map((p) => (
                  <option key={p.id} value={p.id}>
                    {getLocalizedProviderDisplayName(p.id, p.displayName, lang)}
                    {!p.featured ? t.common.legacySuffix : ""}
                  </option>
                ))}
              </select>
              {activePreset?.notes && (
                <p className="settings-hint">
                  {getLocalizedProviderNote(
                    activePreset.id,
                    activePreset.notes,
                    lang
                  )}
                </p>
              )}
            </div>

            <div className="settings-group">
              <label htmlFor="settings-api-key">
                {t.settings.apiKeyLabel}
                {activePreset?.auth.style === "none"
                  ? t.settings.apiKeyOptionalSuffix
                  : ""}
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
                      ? t.settings.apiKeyLocalPlaceholder
                      : t.settings.apiKeyPlaceholder
                  }
                  className={`settings-input mono ${errors.apiKey ? "input-error" : ""}`}
                />
                <button
                  type="button"
                  className="settings-btn-icon"
                  onClick={() => setShowApiKey((v) => !v)}
                  aria-label={t.settings.toggleApiKeyAria}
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
              <label htmlFor="settings-api-url">
                {t.settings.apiBaseUrlLabel}
              </label>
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
                <label htmlFor="settings-chat-model">
                  {t.settings.chatModelLabel}
                </label>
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
                            {draft.chatModel}
                            {t.settings.currentModelSuffix}
                          </option>
                        )}
                      {chatModels.map((model) => (
                        <option key={model} value={model}>
                          {model}
                        </option>
                      ))}
                      <option value={CUSTOM_MODEL_OPTION}>
                        {t.settings.customModelOption}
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
                      placeholder={t.settings.chatModelPlaceholder}
                      className={`settings-input mono ${errors.chatModel ? "input-error" : ""}`}
                    />
                  )}
                  <button
                    type="button"
                    className="settings-btn-icon btn-fetch-models"
                    onClick={handleFetchChatModels}
                    disabled={fetchingChatModels}
                    aria-label={t.settings.fetchChatModelsAria}
                  >
                    <RefreshCw
                      size={14}
                      strokeWidth={1.75}
                      className={fetchingChatModels ? "timeline-spinner" : ""}
                      aria-hidden="true"
                    />
                    <span>
                      {chatModels.length > 0
                        ? t.common.refresh
                        : t.settings.fetchModels}
                    </span>
                  </button>
                </div>
                {customChatModelMode && chatModels.length > 0 && (
                  <button
                    type="button"
                    className="settings-btn-secondary"
                    onClick={() => setCustomChatModelMode(false)}
                  >
                    <span>{t.settings.selectFromList}</span>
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
                      {t.settings.txModelLabel}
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
                              {draft.transcriptionModel}
                              {t.settings.currentModelSuffix}
                            </option>
                          )}
                        {chatModels.map((model) => (
                          <option key={model} value={model}>
                            {model}
                          </option>
                        ))}
                        <option value={CUSTOM_MODEL_OPTION}>
                          {t.settings.customModelOption}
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
                        placeholder={t.settings.txModelPlaceholder}
                      />
                    )}
                  </div>
                )}
            </div>

            {activePreset?.requiresApiVersion && (
              <div className="settings-group">
                <label htmlFor="settings-azure-version">
                  {t.settings.azureVersionLabel}
                </label>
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
                aria-label={t.settings.testConnection}
              >
                <Plug size={14} strokeWidth={1.75} aria-hidden="true" />
                <span>
                  {testing ? t.settings.testing : t.settings.testConnection}
                </span>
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
                <span>{t.settings.separateTxToggle}</span>
              </label>

              <LocalWhisperSetupCard
                lang={lang}
                activeTranscriptionProviderId={draft.transcriptionProviderId}
                activeTranscriptionModel={draft.transcriptionModel}
                onConfigured={handleLocalWhisperConfigured}
                onNotify={onNotify}
              />

              {draft.useSeparateTranscriptionProvider && (
                <div className="settings-split-fields">
                  <div className="settings-group">
                    <label htmlFor="settings-tx-provider">
                      {t.settings.txProviderLabel}
                    </label>
                    <select
                      id="settings-tx-provider"
                      value={draft.transcriptionProviderId ?? "local-whisper"}
                      onChange={(e) => applyTxProvider(e.target.value)}
                      className="settings-select"
                    >
                      {txPresets.map((p) => (
                        <option key={p.id} value={p.id}>
                          {getLocalizedProviderDisplayName(
                            p.id,
                            p.displayName,
                            lang
                          )}
                        </option>
                      ))}
                    </select>
                    {activeTxPreset?.notes && (
                      <p className="settings-hint">
                        {getLocalizedProviderNote(
                          activeTxPreset.id,
                          activeTxPreset.notes,
                          lang
                        )}
                      </p>
                    )}
                  </div>

                  <div className="settings-group">
                    <label htmlFor="settings-tx-api-key">
                      {t.settings.txApiKeyLabel}
                      {activeTxPreset?.auth.style === "none"
                        ? t.settings.apiKeyOptionalSuffix
                        : ""}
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
                            ? t.settings.apiKeyLocalPlaceholder
                            : t.settings.txApiKeyPlaceholder
                        }
                        className={`settings-input mono ${
                          errors.transcriptionApiKey ? "input-error" : ""
                        }`}
                      />
                      <button
                        type="button"
                        className="settings-btn-icon"
                        onClick={() => setShowTxApiKey((v) => !v)}
                        aria-label={t.settings.toggleTxApiKeyAria}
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
                      {t.settings.txBaseUrlLabel}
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
                      {t.settings.txModelLabel}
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
                                {draft.transcriptionModel}
                                {t.settings.currentModelSuffix}
                              </option>
                            )}
                          {txModels.map((model) => (
                            <option key={model} value={model}>
                              {model}
                            </option>
                          ))}
                          <option value={CUSTOM_MODEL_OPTION}>
                            {t.settings.customModelOption}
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
                          placeholder={t.settings.txModelPlaceholder}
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
                        aria-label={t.settings.fetchTxModelsAria}
                      >
                        <RefreshCw
                          size={14}
                          strokeWidth={1.75}
                          className={fetchingTxModels ? "timeline-spinner" : ""}
                          aria-hidden="true"
                        />
                        <span>
                          {txModels.length > 0
                            ? t.common.refresh
                            : t.settings.fetchModels}
                        </span>
                      </button>
                    </div>
                    {customTxModelMode && txModels.length > 0 && (
                      <button
                        type="button"
                        className="settings-btn-secondary"
                        onClick={() => setCustomTxModelMode(false)}
                      >
                        <span>{t.settings.selectFromList}</span>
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
                        {t.settings.txAzureVersionLabel}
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
                      aria-label={t.settings.testTxConnectionAria}
                    >
                      <Plug size={14} strokeWidth={1.75} aria-hidden="true" />
                      <span>
                        {txTesting
                          ? t.settings.testing
                          : t.settings.testTxConnection}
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
                  {t.settings.secStorageTitle}
                </h2>
                <p className="settings-section-desc">
                  {t.settings.secStorageDesc}
                </p>
              </div>
            </div>

            <div className="settings-group">
              <label htmlFor="settings-notes-dir">
                {t.settings.notesDirLabel}
              </label>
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
                    handleBrowseDir("notesDir", t.settings.notesDirPickerTitle)
                  }
                  aria-label={t.settings.notesDirAria}
                >
                  <FolderOpen size={15} strokeWidth={1.75} aria-hidden="true" />
                  <span>{t.common.browse}</span>
                </button>
              </div>
            </div>

            <div className="settings-group">
              <label htmlFor="settings-recordings-dir">
                {t.settings.recordingsDirLabel}
              </label>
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
                    handleBrowseDir(
                      "recordingsDir",
                      t.settings.recordingsDirPickerTitle
                    )
                  }
                  aria-label={t.settings.recordingsDirAria}
                >
                  <FolderOpen size={15} strokeWidth={1.75} aria-hidden="true" />
                  <span>{t.common.browse}</span>
                </button>
              </div>
            </div>

            <div className="settings-subsection-divider" />

            <div className="settings-subsection-heading">
              <h3 className="settings-subsection-title">
                {t.settings.obsidianTitle}
              </h3>
            </div>

            {vaults.length > 0 ? (
              <div className="settings-group">
                <label htmlFor="settings-obsidian-vault">
                  {t.settings.obsidianVaultSelectLabel}
                </label>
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
                  <option value="">{t.settings.obsidianOffOption}</option>
                  {vaults.map((v) => (
                    <option key={v.path} value={v.path}>
                      {v.name}
                    </option>
                  ))}
                </select>
                <p className="settings-hint">
                  {draft.obsidianVaultPath
                    ? t.settings.obsidianSelectedHint(
                        getBasename(draft.obsidianVaultPath)
                      )
                    : t.settings.obsidianUnselectedHint}
                </p>
              </div>
            ) : (
              <div className="settings-group">
                <label htmlFor="settings-obsidian">
                  {t.settings.obsidianManualLabel}
                </label>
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
                      handleBrowseDir(
                        "obsidianVaultPath",
                        t.settings.obsidianPickerTitle
                      )
                    }
                    aria-label={t.settings.obsidianPickerTitle}
                  >
                    <FolderOpen
                      size={15}
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                    <span>{t.common.browse}</span>
                  </button>
                </div>
                <p className="settings-hint">{t.settings.obsidianManualHint}</p>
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
                  {t.settings.secAppearanceTitle}
                </h2>
                <p className="settings-section-desc">
                  {t.settings.secAppearanceDesc}
                </p>
              </div>
            </div>

            <div className="settings-group">
              <label id="ui-language-label">{t.settings.uiLanguageLabel}</label>
              <div
                className="settings-segmented"
                role="radiogroup"
                aria-labelledby="ui-language-label"
              >
                <button
                  type="button"
                  role="radio"
                  aria-checked={activeUiLang === "en"}
                  className={`settings-segmented-btn ${activeUiLang === "en" ? "active" : ""}`}
                  onClick={() => setDraft({ ...draft, uiLanguage: "en" })}
                >
                  English
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={activeUiLang === "tr"}
                  className={`settings-segmented-btn ${activeUiLang === "tr" ? "active" : ""}`}
                  onClick={() => setDraft({ ...draft, uiLanguage: "tr" })}
                >
                  Türkçe
                </button>
              </div>
              <p className="settings-hint">{t.settings.uiLanguageHint}</p>
            </div>

            <div className="settings-group">
              <label id="theme-selector-label">{t.settings.themeLabel}</label>
              <div
                className="settings-theme-grid"
                role="radiogroup"
                aria-label={t.settings.themeGroupAria}
              >
                {themeOptions.map((option) => {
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
                  <span>{t.settings.shortcutsTitle}</span>
                </h3>
              </div>

              <table
                className="settings-shortcuts-table"
                aria-label={t.settings.shortcutsAria}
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
              <span>{t.settings.statusSaved}</span>
            </>
          ) : isDirty ? (
            <>
              <span className="settings-dirty-dot" aria-hidden="true" />
              <span>{t.settings.statusDirty}</span>
            </>
          ) : (
            <span>{t.settings.statusClean}</span>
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
              <span>{t.settings.revertBtn}</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className={`settings-save-btn ${saved ? "saved" : ""}`}
            aria-label={t.settings.saveAria}
          >
            {saving ? (
              <>
                <Loader2
                  size={15}
                  strokeWidth={2}
                  className="timeline-spinner"
                  aria-hidden="true"
                />
                <span>{t.common.saving}</span>
              </>
            ) : saved ? (
              <>
                <Check size={15} strokeWidth={2} aria-hidden="true" />
                <span>{t.common.savedCheck}</span>
              </>
            ) : (
              <span>{t.common.save}</span>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
