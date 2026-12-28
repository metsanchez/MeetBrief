import { useEffect, useState, useMemo, useRef } from "react";
import {
  ArrowLeft,
  Columns2,
  Copy,
  Check,
  Download,
  ChevronDown,
  Pencil,
  Trash2,
  X,
  ExternalLink,
  MessageSquare,
  FileText,
  FileCode,
  Printer,
  FileType,
  Subtitles,
  Sparkles,
  Star,
  BookOpen,
  User,
  Users,
  AlertCircle,
} from "lucide-react";
import type { SavedNote, AppConfig } from "../types";
import { StorageService } from "../services/storage";
import {
  exportAsHtml,
  exportAsPlainText,
  exportAsSlackText,
  exportTranscriptAsSrt,
  printNoteAsPdf,
  saveExportedFile,
} from "../services/export";
import {
  countCheckboxes,
  stripFrontmatter,
  toggleCheckboxInMarkdown,
} from "../utils/markdown";
import { MarkdownRenderer } from "./MarkdownRenderer";
import { NoteAiPanel } from "./NoteAiPanel";
import "../styles/notes.css";

interface Props {
  note: SavedNote;
  config: AppConfig;
  onBack: () => void;
  onDelete: (note: SavedNote) => void;
  onNotify?: (message: string, tone?: "info" | "success" | "error") => void;
  onNoteUpdated?: () => void;
}

type DetailTab = "notes" | "transcript" | "ai";
type RightSplitPane = "transcript" | "ai";

type TranscriptSegment =
  | { type: "section"; label: string }
  | { type: "speaker"; speaker: "self" | "other"; label: string; text: string }
  | { type: "plain"; text: string };

const SECTION_RE = /^---\s*(Bölüm\s+\d+[^-]*?)\s*---$/i;
const SPEAKER_RE = /^\[(Ben|Karşı taraf)\]\s*:?\s*(.*)$/i;

function parseTranscriptSegments(raw: string): TranscriptSegment[] {
  const lines = raw.split(/\r?\n/);
  const hasMarkers = lines.some(
    (line) => SECTION_RE.test(line.trim()) || SPEAKER_RE.test(line.trim())
  );

  if (!hasMarkers) {
    return [{ type: "plain", text: raw }];
  }

  const segments: TranscriptSegment[] = [];
  let buffer: string[] = [];

  const flushPlain = () => {
    const joined = buffer.join("\n").trim();
    if (joined) {
      segments.push({ type: "plain", text: joined });
    }
    buffer = [];
  };

  for (const line of lines) {
    const trimmed = line.trim();
    const sectionMatch = trimmed.match(SECTION_RE);
    if (sectionMatch) {
      flushPlain();
      segments.push({ type: "section", label: sectionMatch[1].trim() });
      continue;
    }

    const speakerMatch = trimmed.match(SPEAKER_RE);
    if (speakerMatch) {
      flushPlain();
      const rawSpeaker = speakerMatch[1].toLowerCase();
      const isSelf = rawSpeaker === "ben";
      segments.push({
        type: "speaker",
        speaker: isSelf ? "self" : "other",
        label: isSelf ? "Ben" : "Karşı taraf",
        text: speakerMatch[2].trim(),
      });
      continue;
    }

    const last = segments[segments.length - 1];
    if (last && last.type === "speaker" && buffer.length === 0) {
      if (trimmed !== "") {
        last.text = last.text ? `${last.text}\n${line}` : line;
      } else if (last.text !== "") {
        // Keep paragraph separation inside speaker turn if next line continues it
        last.text = `${last.text}\n`;
      }
    } else {
      buffer.push(line);
    }
  }

  flushPlain();

  return segments.map((seg) =>
    seg.type === "speaker" ? { ...seg, text: seg.text.trim() } : seg
  );
}

function TranscriptView({ transcript }: { transcript: string }) {
  const segments = useMemo(
    () => parseTranscriptSegments(transcript),
    [transcript]
  );

  return (
    <div className="transcript-view">
      {segments.map((seg, idx) => {
        if (seg.type === "section") {
          return (
            <div key={idx} className="transcript-section-divider" role="separator">
              <span>{seg.label}</span>
            </div>
          );
        }

        if (seg.type === "speaker") {
          const SpeakerIcon = seg.speaker === "self" ? User : Users;
          return (
            <article
              key={idx}
              className={`speaker-segment speaker-${seg.speaker}`}
            >
              <div className="speaker-segment-header">
                <span className="speaker-badge">
                  <SpeakerIcon size={11} strokeWidth={2} aria-hidden="true" />
                  <span>{seg.label}</span>
                </span>
              </div>
              {seg.text && <p className="speaker-segment-body">{seg.text}</p>}
            </article>
          );
        }

        return (
          <div key={idx} className="transcript-plain-block">
            {seg.text}
          </div>
        );
      })}
    </div>
  );
}

export function NoteDetailScreen({
  note,
  config,
  onBack,
  onDelete,
  onNotify,
  onNoteUpdated,
}: Props) {
  const [content, setContent] = useState("");
  const [transcript, setTranscript] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [exported, setExported] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editContent, setEditContent] = useState("");
  const [activeTab, setActiveTab] = useState<DetailTab>("notes");
  const [splitView, setSplitView] = useState(false);
  const [rightPane, setRightPane] = useState<RightSplitPane>("ai");
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [isPinned, setIsPinned] = useState(Boolean(note.pinned));

  const exportedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const copiedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const confirmDeleteTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const statusTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const exportMenuRef = useRef<HTMLDivElement | null>(null);

  const taskStats = useMemo(() => countCheckboxes(content), [content]);
  const taskPercent =
    taskStats.total > 0
      ? Math.round((taskStats.checked / taskStats.total) * 100)
      : 0;
  const tasksComplete =
    taskStats.total > 0 && taskStats.checked === taskStats.total;
  const baseFilename = note.filename.replace(/\.md$/, "") || "meetbrief-not";

  useEffect(() => {
    return () => {
      if (exportedTimerRef.current) clearTimeout(exportedTimerRef.current);
      if (copiedTimerRef.current) clearTimeout(copiedTimerRef.current);
      if (confirmDeleteTimerRef.current) clearTimeout(confirmDeleteTimerRef.current);
      if (statusTimerRef.current) clearTimeout(statusTimerRef.current);
    };
  }, []);

  useEffect(() => {
    function handleOutsideClick(e: MouseEvent) {
      if (
        exportMenuRef.current &&
        !exportMenuRef.current.contains(e.target as Node)
      ) {
        setExportMenuOpen(false);
      }
    }
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setExportMenuOpen(false);
      }
    }
    if (exportMenuOpen) {
      document.addEventListener("mousedown", handleOutsideClick);
      document.addEventListener("keydown", handleKeyDown);
    }
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [exportMenuOpen]);

  useEffect(() => {
    loadContent();
  }, [note.path]);

  useEffect(() => {
    const { frontmatter } = stripFrontmatter(content);
    if (frontmatter) {
      setIsPinned(/^pinned:\s*true\s*$/im.test(frontmatter));
    } else if (content) {
      setIsPinned(false);
    }
  }, [content]);

  function flashStatus(msg: string) {
    setStatusNote(msg);
    if (statusTimerRef.current) clearTimeout(statusTimerRef.current);
    statusTimerRef.current = setTimeout(() => {
      statusTimerRef.current = null;
      setStatusNote(null);
    }, 2500);
  }

  async function loadContent() {
    setLoading(true);
    setError(null);
    setTranscript("");
    setActiveTab("notes");
    setEditing(false);
    setConfirmDelete(false);
    setExported(false);
    setCopied(false);
    setExportMenuOpen(false);
    setIsPinned(Boolean(note.pinned));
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
        setRightPane("transcript");
      } else {
        setRightPane("ai");
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setError(`Not dosyası okunamadı: ${msg}`);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!editing) return;
    function handleEditKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        void handleSaveEdit();
      }
    }
    window.addEventListener("keydown", handleEditKeyDown);
    return () => window.removeEventListener("keydown", handleEditKeyDown);
  });

  async function handleSaveEdit() {
    try {
      const { writeTextFile } = await import("@tauri-apps/plugin-fs");
      await writeTextFile(note.path, editContent);
      setContent(editContent);
      setEditing(false);
      flashStatus("Not kaydedildi");
      onNotify?.("Not kaydedildi", "success");
      onNoteUpdated?.();
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setError(`Kayıt başarısız: ${msg}`);
      onNotify?.(`Kayıt başarısız: ${msg}`, "error");
    }
  }

  async function handleTogglePin() {
    try {
      const next = await StorageService.toggleNotePinned(note.path);
      setIsPinned(next);
      flashStatus(next ? "Not sabitlendi" : "Sabitleme kaldırıldı");
      onNotify?.(next ? "Not sabitlendi" : "Sabitleme kaldırıldı", "success");
      onNoteUpdated?.();
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setError(`Sabitleme durumu güncellenemedi: ${msg}`);
      onNotify?.("Sabitleme durumu güncellenemedi.", "error");
    }
  }

  async function handleToggleCheckbox(index: number) {
    const updated = toggleCheckboxInMarkdown(content, index);
    if (updated === content) return;
    setContent(updated);
    setEditContent(updated);
    try {
      const { writeTextFile } = await import("@tauri-apps/plugin-fs");
      await writeTextFile(note.path, updated);
      onNoteUpdated?.();
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setError(`Görev durumu kaydedilemedi: ${msg}`);
      onNotify?.("Görev durumu kaydedilemedi.", "error");
    }
  }

  async function handleAppendToNote(addition: string) {
    const next = `${content.trimEnd()}${addition}`;
    try {
      const { writeTextFile } = await import("@tauri-apps/plugin-fs");
      await writeTextFile(note.path, next);
      setContent(next);
      setEditContent(next);
      flashStatus("AI çıktısı nota eklendi");
      onNotify?.("AI çıktısı nota eklendi", "success");
      onNoteUpdated?.();
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setError(`Nota eklenemedi: ${msg}`);
      onNotify?.(`Nota eklenemedi: ${msg}`, "error");
    }
  }

  async function handleExportObsidian() {
    if (!config.obsidianVaultPath) return;
    try {
      await StorageService.copyToObsidian(note.path, config.obsidianVaultPath);
      setExported(true);
      onNotify?.("Obsidian vault'una gönderildi", "success");
      if (exportedTimerRef.current) clearTimeout(exportedTimerRef.current);
      exportedTimerRef.current = setTimeout(() => {
        exportedTimerRef.current = null;
        setExported(false);
      }, 2500);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setError(`Obsidian'a gönderilemedi: ${msg}`);
      onNotify?.(`Obsidian'a gönderilemedi: ${msg}`, "error");
    }
  }

  async function handleCopyToClipboard() {
    try {
      const textToCopy =
        activeTab === "transcript" && transcript
          ? transcript
          : stripFrontmatter(content).body.trim();
      await navigator.clipboard.writeText(textToCopy);
      setCopied(true);
      if (copiedTimerRef.current) clearTimeout(copiedTimerRef.current);
      copiedTimerRef.current = setTimeout(() => {
        copiedTimerRef.current = null;
        setCopied(false);
      }, 2000);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setError(`Panoya kopyalanamadı: ${msg}`);
    }
  }

  async function handleExportAction(
    action: "md" | "html" | "pdf" | "txt" | "slack" | "srt"
  ) {
    setExportMenuOpen(false);
    setError(null);
    try {
      if (action === "slack") {
        await navigator.clipboard.writeText(exportAsSlackText(content));
        flashStatus("Slack / Teams formatında kopyalandı");
        return;
      }
      if (action === "pdf") {
        const ok = printNoteAsPdf(content, note.title);
        if (!ok) setError("PDF yazdırma penceresi açılamadı.");
        return;
      }
      if (action === "md") {
        const saved = await saveExportedFile(
          content,
          `${baseFilename}.md`,
          "md",
          "Markdown"
        );
        if (saved) flashStatus("Markdown kaydedildi");
        return;
      }
      if (action === "html") {
        const saved = await saveExportedFile(
          exportAsHtml(content, note.title),
          `${baseFilename}.html`,
          "html",
          "HTML"
        );
        if (saved) flashStatus("HTML kaydedildi");
        return;
      }
      if (action === "txt") {
        const saved = await saveExportedFile(
          exportAsPlainText(content),
          `${baseFilename}.txt`,
          "txt",
          "Düz Metin"
        );
        if (saved) flashStatus("Düz metin kaydedildi");
        return;
      }
      if (action === "srt" && transcript) {
        const saved = await saveExportedFile(
          exportTranscriptAsSrt(transcript),
          `${baseFilename}.srt`,
          "srt",
          "SRT Altyazı"
        );
        if (saved) flashStatus("SRT altyazı kaydedildi");
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setError(`Dışa aktarma başarısız: ${msg}`);
    }
  }

  function handleDeleteClick() {
    if (confirmDelete) {
      if (confirmDeleteTimerRef.current) {
        clearTimeout(confirmDeleteTimerRef.current);
        confirmDeleteTimerRef.current = null;
      }
      onDelete(note);
    } else {
      setConfirmDelete(true);
      if (confirmDeleteTimerRef.current) clearTimeout(confirmDeleteTimerRef.current);
      confirmDeleteTimerRef.current = setTimeout(() => {
        confirmDeleteTimerRef.current = null;
        setConfirmDelete(false);
      }, 3000);
    }
  }

  const aiPanelNode = (
    <NoteAiPanel
      noteTitle={note.title}
      noteMarkdown={content}
      transcript={transcript || undefined}
      config={config}
      onAppendToNote={handleAppendToNote}
    />
  );

  return (
    <div className={`screen note-detail-screen ${splitView ? "split-view" : ""}`}>
      <header className="detail-header">
        <button
          type="button"
          onClick={onBack}
          className="btn-back"
          aria-label="Geri dön"
        >
          <ArrowLeft size={15} strokeWidth={1.75} aria-hidden="true" />
          <span>Geri</span>
        </button>

        <div className="detail-actions">
          <button
            type="button"
            onClick={handleTogglePin}
            className={`btn-action btn-pin ${isPinned ? "pinned" : ""}`}
            aria-label={isPinned ? "Sabitlemeyi kaldır" : "Notu sabitle"}
            aria-pressed={isPinned}
            title={isPinned ? "Sabitlemeyi kaldır" : "Notu sabitle"}
          >
            <Star
              size={14}
              strokeWidth={1.75}
              fill={isPinned ? "currentColor" : "none"}
              aria-hidden="true"
            />
            <span>{isPinned ? "Sabitli" : "Sabitle"}</span>
          </button>

          <button
            type="button"
            onClick={() => setSplitView((v) => !v)}
            className={`btn-action ${splitView ? "btn-action-active" : ""}`}
            aria-label="Yan yana görünümü değiştir"
            aria-pressed={splitView}
          >
            <Columns2 size={14} strokeWidth={1.75} aria-hidden="true" />
            <span>{splitView ? "Tek Panel" : "Yan Yana"}</span>
          </button>

          <button
            type="button"
            onClick={handleCopyToClipboard}
            className="btn-action"
            aria-label="Panoya kopyala"
          >
            {copied ? (
              <Check size={14} strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <Copy size={14} strokeWidth={1.75} aria-hidden="true" />
            )}
            <span>{copied ? "Kopyalandı" : "Kopyala"}</span>
          </button>

          <div className="export-menu-wrapper" ref={exportMenuRef}>
            <button
              type="button"
              onClick={() => setExportMenuOpen((v) => !v)}
              className="btn-action"
              aria-label="Dışa aktar"
              aria-expanded={exportMenuOpen}
            >
              <Download size={14} strokeWidth={1.75} aria-hidden="true" />
              <span>Dışa Aktar</span>
              <ChevronDown size={13} strokeWidth={1.75} aria-hidden="true" />
            </button>
            {exportMenuOpen && (
              <div className="export-dropdown" role="menu">
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => handleExportAction("slack")}
                >
                  <span className="export-dropdown-icon" aria-hidden="true">
                    <MessageSquare size={14} strokeWidth={1.75} />
                  </span>
                  <span>Slack / Teams Kopyala</span>
                </button>
                <div className="export-dropdown-sep" role="separator" />
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => handleExportAction("md")}
                >
                  <span className="export-dropdown-icon" aria-hidden="true">
                    <FileText size={14} strokeWidth={1.75} />
                  </span>
                  <span>Markdown (.md) Kaydet</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => handleExportAction("html")}
                >
                  <span className="export-dropdown-icon" aria-hidden="true">
                    <FileCode size={14} strokeWidth={1.75} />
                  </span>
                  <span>HTML (.html) Kaydet</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => handleExportAction("pdf")}
                >
                  <span className="export-dropdown-icon" aria-hidden="true">
                    <Printer size={14} strokeWidth={1.75} />
                  </span>
                  <span>PDF Yazdır / Kaydet</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => handleExportAction("txt")}
                >
                  <span className="export-dropdown-icon" aria-hidden="true">
                    <FileType size={14} strokeWidth={1.75} />
                  </span>
                  <span>Düz Metin (.txt) Kaydet</span>
                </button>
                {transcript && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => handleExportAction("srt")}
                  >
                    <span className="export-dropdown-icon" aria-hidden="true">
                      <Subtitles size={14} strokeWidth={1.75} />
                    </span>
                    <span>Altyazı (.srt) Kaydet</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {config.obsidianVaultPath && (
            <button
              type="button"
              onClick={handleExportObsidian}
              className="btn-action"
              disabled={exported}
            >
              {exported ? (
                <Check size={14} strokeWidth={1.75} aria-hidden="true" />
              ) : (
                <ExternalLink size={14} strokeWidth={1.75} aria-hidden="true" />
              )}
              <span>{exported ? "Gönderildi" : "Obsidian"}</span>
            </button>
          )}

          <span className="detail-action-divider" aria-hidden="true" />

          {!editing ? (
            <button
              type="button"
              onClick={() => {
                setActiveTab("notes");
                setEditing(true);
                setEditContent(content);
              }}
              className="btn-action"
              aria-label="Notu düzenle"
            >
              <Pencil size={14} strokeWidth={1.75} aria-hidden="true" />
              <span>Düzenle</span>
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={handleSaveEdit}
                className="btn-action btn-action-primary"
              >
                <Check size={14} strokeWidth={2} aria-hidden="true" />
                <span>Kaydet</span>
              </button>
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="btn-action"
              >
                <X size={14} strokeWidth={1.75} aria-hidden="true" />
                <span>İptal</span>
              </button>
            </>
          )}

          <button
            type="button"
            onClick={handleDeleteClick}
            className={`btn-action btn-action-danger ${
              confirmDelete ? "confirming" : ""
            }`}
            aria-label="Notu sil"
          >
            <Trash2 size={14} strokeWidth={1.75} aria-hidden="true" />
            <span>{confirmDelete ? "Emin misin?" : "Sil"}</span>
          </button>
        </div>
      </header>

      {statusNote && (
        <div className="detail-status-banner" role="status">
          <Check size={14} strokeWidth={2} aria-hidden="true" />
          <span>{statusNote}</span>
        </div>
      )}

      {error && (
        <div className="error-message" role="alert">
          <AlertCircle size={15} strokeWidth={1.75} aria-hidden="true" />
          <p>{error}</p>
        </div>
      )}

      <div className="detail-subbar">
        {!splitView ? (
          <div className="detail-tabs">
            <button
              type="button"
              className={`detail-tab ${activeTab === "notes" ? "active" : ""}`}
              onClick={() => setActiveTab("notes")}
            >
              <BookOpen size={13} strokeWidth={1.75} aria-hidden="true" />
              <span>Notlar</span>
            </button>
            {transcript && (
              <button
                type="button"
                className={`detail-tab ${
                  activeTab === "transcript" ? "active" : ""
                }`}
                onClick={() => setActiveTab("transcript")}
              >
                <MessageSquare size={13} strokeWidth={1.75} aria-hidden="true" />
                <span>Transkript</span>
              </button>
            )}
            <button
              type="button"
              className={`detail-tab ${activeTab === "ai" ? "active" : ""}`}
              onClick={() => setActiveTab("ai")}
            >
              <Sparkles size={13} strokeWidth={1.75} aria-hidden="true" />
              <span>AI Asistan</span>
            </button>
          </div>
        ) : (
          !editing && (
            <div className="detail-tabs">
              {transcript && (
                <button
                  type="button"
                  className={`detail-tab ${
                    rightPane === "transcript" ? "active" : ""
                  }`}
                  onClick={() => setRightPane("transcript")}
                >
                  <MessageSquare
                    size={13}
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  <span>Sağ: Transkript</span>
                </button>
              )}
              <button
                type="button"
                className={`detail-tab ${rightPane === "ai" ? "active" : ""}`}
                onClick={() => setRightPane("ai")}
              >
                <Sparkles size={13} strokeWidth={1.75} aria-hidden="true" />
                <span>Sağ: AI Asistan</span>
              </button>
            </div>
          )
        )}

        {taskStats.total > 0 && (
          <div
            className={`task-progress-pill ${tasksComplete ? "complete" : ""}`}
            role="status"
          >
            <span>
              {taskStats.checked}/{taskStats.total} görev tamamlandı
            </span>
            <span className="task-progress-bar" aria-hidden="true">
              <span
                className="task-progress-fill"
                style={{ width: `${taskPercent}%` }}
              />
            </span>
          </div>
        )}
      </div>

      {loading ? (
        <div className="detail-reader-wrap">
          <div className="notes-loading-skeleton" role="status" aria-busy="true">
            <span className="notes-sr-only">Yükleniyor...</span>
            <div className="notes-skeleton-row">
              <div className="notes-skeleton-bar long" />
              <div className="notes-skeleton-bar medium" />
              <div className="notes-skeleton-bar short" />
            </div>
          </div>
        </div>
      ) : splitView ? (
        <div className="detail-split-grid">
          <div className="detail-split-pane">
            {editing ? (
              <>
                <span className="detail-split-pane-label">Düzenleyici</span>
                <textarea
                  className="edit-textarea"
                  value={editContent}
                  onChange={(e) => setEditContent(e.target.value)}
                  aria-label="Not düzenle"
                />
              </>
            ) : (
              <div className="markdown-preview">
                {content ? (
                  <MarkdownRenderer
                    markdown={content}
                    interactive
                    onToggleCheckbox={handleToggleCheckbox}
                  />
                ) : (
                  <div className="notes-empty-state" role="status">
                    <p className="notes-empty-desc">Not içeriği boş.</p>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="detail-split-pane">
            {editing ? (
              <>
                <span className="detail-split-pane-label">Canlı Önizleme</span>
                <div className="markdown-preview">
                  <MarkdownRenderer markdown={editContent} interactive={false} />
                </div>
              </>
            ) : rightPane === "transcript" && transcript ? (
              <TranscriptView transcript={transcript} />
            ) : (
              aiPanelNode
            )}
          </div>
        </div>
      ) : (
        <div className="detail-reader-wrap">
          {activeTab === "transcript" && transcript ? (
            <TranscriptView transcript={transcript} />
          ) : activeTab === "ai" ? (
            aiPanelNode
          ) : editing ? (
            <textarea
              className="edit-textarea"
              value={editContent}
              onChange={(e) => setEditContent(e.target.value)}
              aria-label="Not düzenle"
            />
          ) : (
            <div className="markdown-preview">
              {content ? (
                <MarkdownRenderer
                  markdown={content}
                  interactive
                  onToggleCheckbox={handleToggleCheckbox}
                />
              ) : !error ? (
                <div className="notes-empty-state" role="status">
                  <p className="notes-empty-desc">Not içeriği boş.</p>
                </div>
              ) : null}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
