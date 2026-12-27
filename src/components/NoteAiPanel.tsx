import { useState, useRef, useEffect } from "react";
import { MLPlatformClient } from "../services/api";
import { isChatProviderReady } from "../services/settingsApi";
import {
  REFORMAT_OPTIONS,
  askNoteQuestion,
  reformatNoteContent,
  type NoteChatMessage,
  type NoteReformatKind,
} from "../services/noteChat";
import type { AppConfig } from "../types";

interface Props {
  noteTitle: string;
  noteMarkdown: string;
  transcript?: string;
  config: AppConfig;
  onAppendToNote: (text: string) => Promise<void>;
}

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
  const [reformatKind, setReformatKind] = useState<NoteReformatKind | null>(null);
  const [reformatOutput, setReformatOutput] = useState("");
  const [reformatLoading, setReformatLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedOutput, setCopiedOutput] = useState(false);
  const [appended, setAppended] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const ready = isChatProviderReady(config);

  useEffect(() => {
    setMessages([]);
    setReformatOutput("");
    setReformatKind(null);
    setError(null);
  }, [noteTitle]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView?.({ behavior: "smooth" });
  }, [messages, chatLoading]);

  function stopStreaming() {
    abortRef.current?.abort();
    abortRef.current = null;
    setChatLoading(false);
    setReformatLoading(false);
  }

  async function handleReformat(kind: NoteReformatKind) {
    if (!ready) {
      setError("AI Asistan için önce Ayarlar'dan bir chat sağlayıcısı yapılandırın.");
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
          outputLanguage: config.outputLanguage,
          onStream: (partial) => setReformatOutput(partial),
          signal: controller.signal,
        }
      );
      setReformatOutput(result);
    } catch (e) {
      if (controller.signal.aborted) return;
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setReformatLoading(false);
      if (abortRef.current === controller) abortRef.current = null;
    }
  }

  async function handleAsk(e: React.FormEvent) {
    e.preventDefault();
    const q = question.trim();
    if (!q || chatLoading) return;
    if (!ready) {
      setError("AI Asistan için önce Ayarlar'dan bir chat sağlayıcısı yapılandırın.");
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
          outputLanguage: config.outputLanguage,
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
      if (controller.signal.aborted) return;
      const msg = e instanceof Error ? e.message : String(e);
      setError(msg);
      setMessages((prev) => prev.filter((m) => m.id !== assistantId));
    } finally {
      setChatLoading(false);
      if (abortRef.current === controller) abortRef.current = null;
    }
  }

  async function handleCopyOutput() {
    if (!reformatOutput) return;
    try {
      await navigator.clipboard.writeText(reformatOutput);
      setCopiedOutput(true);
      setTimeout(() => setCopiedOutput(false), 2000);
    } catch { /* ignore */ }
  }

  async function handleAppendOutput() {
    if (!reformatOutput) return;
    const label =
      REFORMAT_OPTIONS.find((o) => o.id === reformatKind)?.label ?? "AI Çıktısı";
    await onAppendToNote(`\n\n---\n\n## ✨ ${label}\n\n${reformatOutput}\n`);
    setAppended(true);
    setTimeout(() => setAppended(false), 2500);
  }

  return (
    <div className="ai-panel" aria-label="AI Asistan">
      {!ready && (
        <div className="config-warning-banner" role="alert">
          <span>
            AI Asistan için Ayarlar&apos;dan bir chat sağlayıcısı (API anahtarı veya yerel Ollama/LM Studio) yapılandırın.
          </span>
        </div>
      )}

      <div className="ai-section">
        <div className="ai-section-header">
          <span>Hızlı Dönüştür / Yeniden Özetle</span>
          {(reformatLoading || chatLoading) && (
            <button type="button" className="btn-action" onClick={stopStreaming}>
              Durdur
            </button>
          )}
        </div>
        <div className="reformat-grid">
          {REFORMAT_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              className={`reformat-btn ${reformatKind === opt.id ? "active" : ""}`}
              onClick={() => handleReformat(opt.id)}
              disabled={reformatLoading}
              title={opt.description}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {(reformatOutput || reformatLoading) && (
          <div className="ai-output-card">
            <div className="ai-output-header">
              <span>
                {REFORMAT_OPTIONS.find((o) => o.id === reformatKind)?.label ?? "Çıktı"}
                {reformatLoading ? " — üretiliyor..." : ""}
              </span>
              {reformatOutput && !reformatLoading && (
                <div className="ai-output-actions">
                  <button type="button" className="btn-action" onClick={handleCopyOutput}>
                    {copiedOutput ? "Kopyalandı ✓" : "Kopyala"}
                  </button>
                  <button
                    type="button"
                    className="btn-action btn-action-primary"
                    onClick={handleAppendOutput}
                  >
                    {appended ? "Nota Eklendi ✓" : "Nota Ekle"}
                  </button>
                </div>
              )}
            </div>
            <pre className="ai-output-content">{reformatOutput || "..."}</pre>
          </div>
        )}
      </div>

      <div className="ai-section ai-chat-section">
        <div className="ai-section-header">
          <span>Toplantı Notu ile Sohbet</span>
          {messages.length > 0 && (
            <button
              type="button"
              className="btn-link-muted"
              onClick={() => setMessages([])}
            >
              Temizle
            </button>
          )}
        </div>

        <div className="ai-chat-messages" role="log" aria-live="polite">
          {messages.length === 0 ? (
            <p className="ai-chat-empty">
              Örn: &ldquo;Bütçeyle ilgili hangi kararlar alındı?&rdquo; veya &ldquo;Benim sorumluluğumdaki işler neler?&rdquo;
            </p>
          ) : (
            messages.map((m) => (
              <div
                key={m.id}
                className={`ai-chat-bubble ${m.role === "user" ? "user" : "assistant"}`}
              >
                <div className="ai-chat-role">
                  {m.role === "user" ? "Sen" : "MeetBrief AI"}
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
            placeholder="Bu toplantı hakkında bir soru sor..."
            className="ai-chat-input"
            aria-label="Toplantı hakkında soru sor"
            disabled={chatLoading}
          />
          <button
            type="submit"
            className="btn-action btn-action-primary"
            disabled={chatLoading || !question.trim()}
          >
            Sor
          </button>
        </form>
      </div>

      {error && (
        <div className="error-message" role="alert">
          <p>{error}</p>
        </div>
      )}
    </div>
  );
}
