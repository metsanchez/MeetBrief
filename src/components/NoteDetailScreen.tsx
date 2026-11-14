import { useEffect, useState, useMemo } from "react";
import ReactMarkdown from "react-markdown";
import type { SavedNote, AppConfig } from "../types";
import { StorageService } from "../services/storage";

const CALLOUT_MAP: Record<string, { emoji: string; className: string }> = {
  abstract: { emoji: "📝", className: "callout-abstract" },
  summary: { emoji: "📝", className: "callout-abstract" },
  check: { emoji: "✅", className: "callout-success" },
  success: { emoji: "✅", className: "callout-success" },
  todo: { emoji: "📋", className: "callout-todo" },
  question: { emoji: "❓", className: "callout-question" },
  tip: { emoji: "💡", className: "callout-tip" },
  note: { emoji: "📌", className: "callout-note" },
  warning: { emoji: "⚠️", className: "callout-warning" },
  danger: { emoji: "🔴", className: "callout-danger" },
};

function prepareForDisplay(raw: string): string {
  let text = raw.replace(/^---\n[\s\S]*?\n---\n*/, "");

  text = text.replace(
    /^> \[!([\w-]+)\]\s*(.*)$/gm,
    (_match, type: string, title: string) => {
      const info = CALLOUT_MAP[type.toLowerCase()] ?? { emoji: "📌", className: "callout-note" };
      return `> **${info.emoji} ${title.trim()}**`;
    }
  );

  return text.trim();
}

interface Props {
  note: SavedNote;
  config: AppConfig;
  onBack: () => void;
  onDelete: (note: SavedNote) => void;
}

export function NoteDetailScreen({ note, config, onBack, onDelete }: Props) {
  const [content, setContent] = useState("");
  const [transcript, setTranscript] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [exported, setExported] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editContent, setEditContent] = useState("");
  const [activeTab, setActiveTab] = useState<"notes" | "transcript">("notes");
  const [copied, setCopied] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const displayContent = useMemo(() => prepareForDisplay(content), [content]);

  useEffect(() => {
    loadContent();
  }, [note.path]);

  async function loadContent() {
    setLoading(true);
    setError(null);
    try {
      const { readTextFile, exists } = await import("@tauri-apps/plugin-fs");
      const text = await readTextFile(note.path);
      setContent(text);
      setEditContent(text);

      const transcriptPath = note.path.replace(/\.md$/, ".transcript.txt");
      const hasTranscript = await exists(transcriptPath);
      if (hasTranscript) {
        const tText = await readTextFile(transcriptPath);
        setTranscript(tText);
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setError(`Not dosyası okunamadı: ${msg}`);
    } finally {
      setLoading(false);
    }
  }

  async function handleSaveEdit() {
    try {
      const { writeTextFile } = await import("@tauri-apps/plugin-fs");
      await writeTextFile(note.path, editContent);
      setContent(editContent);
      setEditing(false);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setError(`Kayıt başarısız: ${msg}`);
    }
  }

  async function handleExportObsidian() {
    if (!config.obsidianVaultPath) return;
    try {
      await StorageService.copyToObsidian(note.path, config.obsidianVaultPath);
      setExported(true);
      setTimeout(() => setExported(false), 2500);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setError(`Obsidian'a gönderilemedi: ${msg}`);
    }
  }

  async function handleCopyToClipboard() {
    try {
      const stripped = content.replace(/^---\n[\s\S]*?\n---\n*/, "").trim();
      await navigator.clipboard.writeText(stripped);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setError(`Panoya kopyalanamadı: ${msg}`);
    }
  }

  function handleDeleteClick() {
    if (confirmDelete) {
      onDelete(note);
    } else {
      setConfirmDelete(true);
      setTimeout(() => setConfirmDelete(false), 3000);
    }
  }

  return (
    <div className="screen note-detail-screen note-open">
      <div className="detail-header">
        <button onClick={onBack} className="btn-back" aria-label="Geri dön">
          &#8592; Geri
        </button>
        <div className="detail-actions">
          <button
            onClick={handleCopyToClipboard}
            className="btn-action"
            aria-label="Panoya kopyala"
          >
            {copied ? "Kopyalandı ✓" : "Kopyala"}
          </button>
          {config.obsidianVaultPath && (
            <button
              onClick={handleExportObsidian}
              className="btn-action"
              disabled={exported}
            >
              {exported ? "Gönderildi ✓" : "Obsidian"}
            </button>
          )}
          {!editing ? (
            <button
              onClick={() => { setEditing(true); setEditContent(content); }}
              className="btn-action"
              aria-label="Notu düzenle"
            >
              Düzenle
            </button>
          ) : (
            <>
              <button onClick={handleSaveEdit} className="btn-action btn-action-primary">
                Kaydet
              </button>
              <button onClick={() => setEditing(false)} className="btn-action">
                İptal
              </button>
            </>
          )}
          <button
            onClick={handleDeleteClick}
            className={`btn-action btn-action-danger ${confirmDelete ? "confirming" : ""}`}
            aria-label="Notu sil"
          >
            {confirmDelete ? "Emin misin?" : "Sil"}
          </button>
        </div>
      </div>

      {error && (
        <div className="error-message" role="alert">
          <p>{error}</p>
        </div>
      )}

      {transcript && (
        <div className="detail-tabs">
          <button
            className={`detail-tab ${activeTab === "notes" ? "active" : ""}`}
            onClick={() => setActiveTab("notes")}
          >
            Notlar
          </button>
          <button
            className={`detail-tab ${activeTab === "transcript" ? "active" : ""}`}
            onClick={() => setActiveTab("transcript")}
          >
            Transkript
          </button>
        </div>
      )}

      <div className="markdown-preview">
        {loading ? (
          <div className="empty-state" role="status" aria-busy="true">
            <p>Yükleniyor...</p>
          </div>
        ) : activeTab === "transcript" && transcript ? (
          <pre className="transcript-view">{transcript}</pre>
        ) : editing ? (
          <textarea
            className="edit-textarea"
            value={editContent}
            onChange={(e) => setEditContent(e.target.value)}
            aria-label="Not düzenle"
          />
        ) : displayContent ? (
          <ReactMarkdown>{displayContent}</ReactMarkdown>
        ) : !error ? (
          <div className="empty-state" role="status">
            <p>Not içeriği boş.</p>
          </div>
        ) : null}
      </div>
    </div>
  );
}
