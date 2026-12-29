import { useState, useRef, useEffect } from "react";
import {
  Sparkles,
  Send,
  Square,
  Copy,
  Check,
  PlusCircle,
  Trash2,
  Bot,
  User,
  AlertCircle,
} from "lucide-react";
import { MLPlatformClient } from "../services/api";
import { isChatProviderReady } from "../services/settingsApi";
import {
  getReformatOptions,
  askNoteQuestion,
  reformatNoteContent,
  type NoteChatMessage,
  type NoteReformatKind,
} from "../services/noteChat";
import type { AppConfig } from "../types";
import { MarkdownRenderer } from "./MarkdownRenderer";
import { destinationTextToNoteMarkdown } from "../utils/transformMarkup";
import "../styles/notes.css";

interface Props {
  noteTitle: string;
  noteMarkdown: string;
  transcript?: string;
  config: AppConfig;
  onAppendToNote: (text: string) => Promise<void>;
}

type UiLang = "en" | "tr";

function resolveUiLanguage(config: AppConfig): UiLang {
  const fromConfig = (config as { uiLanguage?: string }).uiLanguage;
  if (fromConfig === "en" || fromConfig === "tr") return fromConfig;
  if (typeof document !== "undefined" && document.documentElement?.lang === "en") {
    return "en";
  }
  return "tr";
}

const AI_COPY = {
  tr: {
    panelAria: "Yapay zeka asistanı",
    missingProviderError:
      "Yapay zeka asistanı için önce Ayarlar'dan bir sohbet sağlayıcısı seçin.",
    missingProviderBanner:
      "Yapay zeka asistanı için Ayarlar'dan bir sohbet sağlayıcısı (API anahtarı veya yerel Ollama/LM Studio) seçin.",
    transformsTitle: "Hızlı dönüşümler",
    stop: "Durdur",
    outputFallback: "Çıktı",
    generatingSuffix: " — üretiliyor...",
    copy: "Kopyala",
    copied: "Kopyalandı",
    copyFailed: "Panoya kopyalanamadı.",
    append: "Nota Ekle",
    appended: "Nota Eklendi",
    aiOutputHeading: "Yapay zeka çıktısı",
    chatTitle: "Toplantı notuyla sohbet",
    clearChat: "Temizle",
    emptyHint:
      'Örn: "Bütçeyle ilgili hangi kararlar alındı?" veya "Benim sorumluluğumdaki işler neler?"',
    suggestions: [
      "Hangi kararlar alındı?",
      "Benim görevlerim neler?",
      "Çözülmemiş engeller var mı?",
    ],
    transformFailed: "Bu dönüşüm tamamlanamadı. Bağlantıyı kontrol edip yeniden deneyin.",
    chatFailed: "Yanıt alınamadı. Bağlantıyı kontrol edip yeniden deneyin.",
    userLabel: "Sen",
    assistantLabel: "MeetBrief AI",
    inputPlaceholder: "Bu toplantı hakkında bir soru sor...",
    inputAria: "Toplantı hakkında soru sor",
    askBtn: "Sor",
  },
  en: {
    panelAria: "AI Assistant",
    missingProviderError:
      "Configure a chat provider in Settings before using the AI Assistant.",
    missingProviderBanner:
      "Configure a chat provider in Settings (API key or local Ollama / LM Studio) to use the AI Assistant.",
    transformsTitle: "One-Click Transforms",
    stop: "Stop",
    outputFallback: "Output",
    generatingSuffix: " — generating...",
    copy: "Copy",
    copied: "Copied",
    copyFailed: "Could not copy to clipboard.",
    append: "Append to Note",
    appended: "Appended",
    aiOutputHeading: "AI Output",
    chatTitle: "Chat with Meeting Note",
    clearChat: "Clear",
    emptyHint:
      'Ask anything grounded in this note or transcript—e.g. "What budget decisions were made?"',
    suggestions: [
      "What were the key decisions?",
      "List my action items",
      "Any unresolved blockers?",
    ],
    userLabel: "You",
    assistantLabel: "MeetBrief AI",
    inputPlaceholder: "Ask a question about this meeting...",
    inputAria: "Ask a question about this meeting",
    askBtn: "Ask",
    transformFailed:
      "Could not finish that transform. Check the connection and try again.",
    chatFailed: "Could not get an answer. Check the connection and try again.",
  },
} as const;

export function NoteAiPanel({
  noteTitle,
  noteMarkdown,
  transcript,
  config,
  onAppendToNote,
}: Props) {
  const [messages, setMessages] = useState<NoteChatMessage[]>([]);
  const [question, setQuestion] = useState("");
  const [chatLoading, setChatLoading] = useState(false);
  const [reformatKind, setReformatKind] = useState<NoteReformatKind | null>(
    null
  );
  const [reformatOutput, setReformatOutput] = useState("");
  const [reformatLoading, setReformatLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedOutput, setCopiedOutput] = useState(false);
  const [appended, setAppended] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const copiedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const appendedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const ready = isChatProviderReady(config);

  const lang = resolveUiLanguage(config);
  const t = AI_COPY[lang];
  const reformatOptions = getReformatOptions(lang);
  const effectiveOutputLang = config.outputLanguage ?? lang;
  const activeTransform = reformatOptions.find((o) => o.id === reformatKind);
  const showDestinationBadge = Boolean(
    activeTransform?.badge && activeTransform.badge !== activeTransform.label
  );
  const hasResult = Boolean(reformatOutput || reformatLoading);

  useEffect(() => {
    setMessages([]);
    setReformatOutput("");
    setReformatKind(null);
    setError(null);
  }, [noteTitle]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      if (copiedTimerRef.current) clearTimeout(copiedTimerRef.current);
      if (appendedTimerRef.current) clearTimeout(appendedTimerRef.current);
    };
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView?.({ behavior: "smooth" });
  }, [messages, chatLoading]);

  function dropEmptyAssistant(prev: NoteChatMessage[]): NoteChatMessage[] {
    const last = prev[prev.length - 1];
    if (last?.role === "assistant" && !last.content.trim()) {
      return prev.filter((message) => message.id !== last.id);
    }
    return prev;
  }

  function stopStreaming() {
    abortRef.current?.abort();
    abortRef.current = null;
    setChatLoading(false);
    setReformatLoading(false);
    setMessages((prev) => dropEmptyAssistant(prev));
  }

  async function handleReformat(kind: NoteReformatKind) {
    if (!ready) {
      setError(t.missingProviderError);
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setError(null);
    setReformatKind(kind);
    setReformatOutput("");
    setReformatLoading(true);
    setAppended(false);
    setCopiedOutput(false);

    try {
      const client = MLPlatformClient.fromAppConfig(config);
      const result = await reformatNoteContent(
        client,
        { title: noteTitle, noteMarkdown, transcript },
        kind,
        {
          outputLanguage: effectiveOutputLang,
          onStream: (partial) => setReformatOutput(partial),
          signal: controller.signal,
        }
      );
      setReformatOutput(result);
    } catch (e) {
      if (controller.signal.aborted) return;
      console.error("[AI transform]", e);
      setError(t.transformFailed);
    } finally {
      setReformatLoading(false);
      if (abortRef.current === controller) abortRef.current = null;
    }
  }

  async function submitQuestion(rawQuestion: string) {
    const q = rawQuestion.trim();
    if (!q || chatLoading) return;
    if (!ready) {
      setError(t.missingProviderError);
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    const userMsg: NoteChatMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      content: q,
    };
    const assistantId = `a-${Date.now() + 1}`;
    const nextHistory = [...messages];

    setMessages((prev) => [
      ...prev,
      userMsg,
      { id: assistantId, role: "assistant", content: "" },
    ]);
    setQuestion("");
    setError(null);
    setChatLoading(true);

    try {
      const client = MLPlatformClient.fromAppConfig(config);
      const answer = await askNoteQuestion(
        client,
        { title: noteTitle, noteMarkdown, transcript },
        nextHistory,
        q,
        {
          outputLanguage: effectiveOutputLang,
          onStream: (partial) => {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantId ? { ...m, content: partial } : m
              )
            );
          },
          signal: controller.signal,
        }
      );
      setMessages((prev) =>
        prev.map((m) => (m.id === assistantId ? { ...m, content: answer } : m))
      );
    } catch (e) {
      if (controller.signal.aborted) {
        setMessages((prev) => dropEmptyAssistant(prev));
        return;
      }
      console.error("[AI chat]", e);
      setError(t.chatFailed);
      setMessages((prev) => {
        const current = prev.find((message) => message.id === assistantId);
        if (!current?.content.trim()) {
          return prev.filter((message) => message.id !== assistantId);
        }
        return prev;
      });
    } finally {
      setChatLoading(false);
      if (abortRef.current === controller) abortRef.current = null;
    }
  }

  async function handleAsk(e: React.FormEvent) {
    e.preventDefault();
    await submitQuestion(question);
  }

  async function handleCopyOutput() {
    if (!reformatOutput) return;
    try {
      await navigator.clipboard.writeText(reformatOutput);
      setCopiedOutput(true);
      if (copiedTimerRef.current) clearTimeout(copiedTimerRef.current);
      copiedTimerRef.current = setTimeout(() => {
        copiedTimerRef.current = null;
        setCopiedOutput(false);
      }, 2000);
    } catch {
      setError(t.copyFailed);
    }
  }

  async function handleAppendOutput() {
    if (!reformatOutput) return;
    const label =
      reformatOptions.find((o) => o.id === reformatKind)?.label ??
      t.aiOutputHeading;
    const noteMarkdown = destinationTextToNoteMarkdown(
      reformatKind,
      reformatOutput
    );
    await onAppendToNote(`\n\n---\n\n## ${label}\n\n${noteMarkdown}\n`);
    setAppended(true);
    if (appendedTimerRef.current) clearTimeout(appendedTimerRef.current);
    appendedTimerRef.current = setTimeout(() => {
      appendedTimerRef.current = null;
      setAppended(false);
    }, 2500);
  }

  return (
    <div
      className={`ai-panel${hasResult ? " ai-panel-has-result" : ""}`}
      aria-label={t.panelAria}
    >
      {!ready && (
        <div className="config-warning-banner" role="alert">
          <AlertCircle size={15} strokeWidth={1.75} aria-hidden="true" />
          <span>{t.missingProviderBanner}</span>
        </div>
      )}

      <section className="ai-section">
        <div className="ai-section-header">
          <span className="ai-section-title">
            <Sparkles
              size={14}
              strokeWidth={1.75}
              className="ai-section-title-icon"
              aria-hidden="true"
            />
            <span>{t.transformsTitle}</span>
          </span>
          {(reformatLoading || chatLoading) && (
            <button type="button" className="btn-action" onClick={stopStreaming}>
              <Square size={12} strokeWidth={2} aria-hidden="true" />
              <span>{t.stop}</span>
            </button>
          )}
        </div>

        <div className="reformat-grid">
          {reformatOptions.map((opt) => (
            <button
              key={opt.id}
              type="button"
              className={`reformat-btn ${reformatKind === opt.id ? "active" : ""}`}
              onClick={() => handleReformat(opt.id)}
              disabled={reformatLoading}
              title={opt.description}
            >
              <span className="reformat-btn-label">{opt.label}</span>
              <span className="reformat-btn-desc">{opt.description}</span>
            </button>
          ))}
        </div>

        {hasResult && (
          <div className="ai-output-card">
            <div className="ai-output-header">
              <span className="ai-output-title">
                {reformatLoading && (
                  <span className="ai-streaming-dot" aria-hidden="true" />
                )}
                <span>
                  {activeTransform?.label ?? t.outputFallback}
                  {reformatLoading ? t.generatingSuffix : ""}
                </span>
                {showDestinationBadge && (
                  <span
                    className="ai-output-badge"
                    title={activeTransform?.description}
                  >
                    {activeTransform?.badge}
                  </span>
                )}
              </span>
              {reformatOutput && !reformatLoading && (
                <div className="ai-output-actions">
                  <button
                    type="button"
                    className={`btn-action ${copiedOutput ? "btn-action-success" : ""}`}
                    onClick={handleCopyOutput}
                  >
                    {copiedOutput ? (
                      <Check size={13} strokeWidth={2} aria-hidden="true" />
                    ) : (
                      <Copy size={13} strokeWidth={1.75} aria-hidden="true" />
                    )}
                    <span>{copiedOutput ? t.copied : t.copy}</span>
                  </button>
                  <button
                    type="button"
                    className={`btn-action ${appended ? "btn-action-success" : "btn-action-primary"}`}
                    onClick={handleAppendOutput}
                  >
                    {appended ? (
                      <Check size={13} strokeWidth={2} aria-hidden="true" />
                    ) : (
                      <PlusCircle
                        size={13}
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                    )}
                    <span>{appended ? t.appended : t.append}</span>
                  </button>
                </div>
              )}
            </div>
            {reformatOutput ? (
              <div className="ai-output-content ai-output-rendered">
                <MarkdownRenderer
                  markdown={destinationTextToNoteMarkdown(
                    reformatKind,
                    reformatOutput
                  )}
                  interactive={false}
                  uiLanguage={lang}
                />
              </div>
            ) : (
              <pre className="ai-output-content">...</pre>
            )}
          </div>
        )}
      </section>

      <section className="ai-section ai-chat-section">
        <div className="ai-section-header">
          <span className="ai-section-title">
            <Bot
              size={14}
              strokeWidth={1.75}
              className="ai-section-title-icon"
              aria-hidden="true"
            />
            <span>{t.chatTitle}</span>
          </span>
          {messages.length > 0 && (
            <button
              type="button"
              className="btn-link-muted"
              onClick={() => setMessages([])}
            >
              <Trash2 size={12} strokeWidth={1.75} aria-hidden="true" />
              <span>{t.clearChat}</span>
            </button>
          )}
        </div>

        <div className="ai-chat-messages" role="log" aria-live="polite">
          {messages.length === 0 ? (
            <div className="ai-chat-empty-wrap">
              <p className="ai-chat-empty">{t.emptyHint}</p>
              <div className="ai-chat-suggestions">
                {t.suggestions.map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    className="ai-suggestion-chip"
                    onClick={() => {
                      if (ready) {
                        void submitQuestion(suggestion);
                      } else {
                        setQuestion(suggestion);
                      }
                    }}
                    disabled={chatLoading}
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((m) => (
              <div
                key={m.id}
                className={`ai-chat-bubble ${
                  m.role === "user" ? "user" : "assistant"
                }`}
              >
                <div className="ai-chat-role">
                  {m.role === "user" ? (
                    <>
                      <User size={12} strokeWidth={1.75} aria-hidden="true" />
                      <span>{t.userLabel}</span>
                    </>
                  ) : (
                    <>
                      <Bot size={12} strokeWidth={1.75} aria-hidden="true" />
                      <span>{t.assistantLabel}</span>
                    </>
                  )}
                </div>
                <div className="ai-chat-text">{m.content || "..."}</div>
              </div>
            ))
          )}
          <div ref={chatEndRef} />
        </div>

        <form className="ai-chat-input-row" onSubmit={handleAsk}>
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder={t.inputPlaceholder}
            className="ai-chat-input"
            aria-label={t.inputAria}
            disabled={chatLoading}
          />
          <button
            type="submit"
            className="btn-action btn-action-primary"
            disabled={chatLoading || !question.trim()}
          >
            <Send size={13} strokeWidth={1.75} aria-hidden="true" />
            <span>{t.askBtn}</span>
          </button>
        </form>
      </section>

      {error && (
        <div className="error-message" role="alert">
          <AlertCircle size={15} strokeWidth={1.75} aria-hidden="true" />
          <p>{error}</p>
        </div>
      )}
    </div>
  );
}
