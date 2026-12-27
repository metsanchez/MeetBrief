import { useEffect, useState, useMemo, useRef } from "react";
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

interface Props {
  note: SavedNote;
  config: AppConfig;
  onBack: () => void;
  onDelete: (note: SavedNote) => void;
}

type DetailTab = "notes" | "transcript" | "ai";
type RightSplitPane = "transcript" | "ai";

export function NoteDetailScreen({ note, config, onBack, onDelete }: Props) {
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

  const exportedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const copiedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const confirmDeleteTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const statusTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const exportMenuRef = useRef<HTMLDivElement | null>(null);

  const taskStats = useMemo(() => countCheckboxes(content), [content]);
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
    if (exportMenuOpen) {
      document.addEventListener("mousedown", handleOutsideClick);
    }
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, [exportMenuOpen]);

  useEffect(() => {
    loadContent();
  }, [note.path]);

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

  async function handleSaveEdit() {
    try {
      const { writeTextFile } = await import("@tauri-apps/plugin-fs");
      await writeTextFile(note.path, editContent);
      setContent(editContent);
      setEditing(false);
      flashStatus("Not kaydedildi");
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setError(`Kayıt başarısız: ${msg}`);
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
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setError(`Görev durumu kaydedilemedi: ${msg}`);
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
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setError(`Nota eklenemedi: ${msg}`);
    }
  }

  async function handleExportObsidian() {
    if (!config.obsidianVaultPath) return;
    try {
      await StorageService.copyToObsidian(note.path, config.obsidianVaultPath);
      setExported(true);
      if (exportedTimerRef.current) clearTimeout(exportedTimerRef.current);
      exportedTimerRef.current = setTimeout(() => {
        exportedTimerRef.current = null;
        setExported(false);
      }, 2500);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setError(`Obsidian'a gönderilemedi: ${msg}`);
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
        flashStatus("Slack / Teams formatında kopyalandı ✓");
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
        if (saved) flashStatus("Markdown kaydedildi ✓");
        return;
      }
      if (action === "html") {
        const saved = await saveExportedFile(
          exportAsHtml(content, note.title),
          `${baseFilename}.html`,
          "html",
          "HTML"
        );
        if (saved) flashStatus("HTML kaydedildi ✓");
        return;
      }
      if (action === "txt") {
        const saved = await saveExportedFile(
          exportAsPlainText(content),
          `${baseFilename}.txt`,
          "txt",
          "Düz Metin"
        );
        if (saved) flashStatus("Düz metin kaydedildi ✓");
        return;
      }
      if (action === "srt" && transcript) {
        const saved = await saveExportedFile(
          exportTranscriptAsSrt(transcript),
          `${baseFilename}.srt`,
          "srt",
          "SRT Altyazı"
        );
        if (saved) flashStatus("SRT altyazı kaydedildi ✓");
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
      <div className="detail-header">
        <button onClick={onBack} className="btn-back" aria-label="Geri dön">
          &#8592; Geri
        </button>

        <div className="detail-actions">
          <button
            type="button"
            onClick={() => setSplitView((v) => !v)}
            className={`btn-action ${splitView ? "btn-action-active" : ""}`}
            aria-label="Yan yana görünümü değiştir"
            aria-pressed={splitView}
          >
            {splitView ? "Tek Panel" : "Yan Yana"}
          </button>

          <button
            onClick={handleCopyToClipboard}
            className="btn-action"
            aria-label="Panoya kopyala"
          >
            {copied ? "Kopyalandı ✓" : "Kopyala"}
          </button>

          <div className="export-menu-wrapper" ref={exportMenuRef}>
            <button
              type="button"
              onClick={() => setExportMenuOpen((v) => !v)}
              className="btn-action"
              aria-label="Dışa aktar"
              aria-expanded={exportMenuOpen}
            >
              Dışa Aktar ▾
            </button>
            {exportMenuOpen && (
              <div className="export-dropdown" role="menu">
                <button type="button" role="menuitem" onClick={() => handleExportAction("slack")}>
                  Slack / Teams Kopyala
                </button>
                <button type="button" role="menuitem" onClick={() => handleExportAction("md")}>
                  Markdown (.md) Kaydet
                </button>
                <button type="button" role="menuitem" onClick={() => handleExportAction("html")}>
                  HTML (.html) Kaydet
                </button>
                <button type="button" role="menuitem" onClick={() => handleExportAction("pdf")}>
                  PDF Yazdır / Kaydet
                </button>
                <button type="button" role="menuitem" onClick={() => handleExportAction("txt")}>
                  Düz Metin (.txt) Kaydet
                </button>
                {transcript && (
                  <button type="button" role="menuitem" onClick={() => handleExportAction("srt")}>
                    Altyazı (.srt) Kaydet
                  </button>
                )}
              </div>
            )}
          </div>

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
              onClick={() => {
                setActiveTab("notes");
                setEditing(true);
                setEditContent(content);
              }}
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

      {statusNote && (
        <div className="detail-status-banner" role="status">
          {statusNote}
        </div>
      )}

      {error && (
        <div className="error-message" role="alert">
          <p>{error}</p>
        </div>
      )}

      <div className="detail-subbar">
        {!splitView ? (
          <div className="detail-tabs">
            <button
              className={`detail-tab ${activeTab === "notes" ? "active" : ""}`}
              onClick={() => setActiveTab("notes")}
            >
              Notlar
            </button>
            {transcript && (
              <button
                className={`detail-tab ${activeTab === "transcript" ? "active" : ""}`}
                onClick={() => setActiveTab("transcript")}
              >
                Transkript
              </button>
            )}
            <button
              className={`detail-tab ${activeTab === "ai" ? "active" : ""}`}
              onClick={() => setActiveTab("ai")}
            >
              AI Asistan
            </button>
          </div>
        ) : (
          !editing && (
            <div className="detail-tabs">
              {transcript && (
                <button
                  className={`detail-tab ${rightPane === "transcript" ? "active" : ""}`}
                  onClick={() => setRightPane("transcript")}
                >
                  Sağ: Transkript
                </button>
              )}
              <button
                className={`detail-tab ${rightPane === "ai" ? "active" : ""}`}
                onClick={() => setRightPane("ai")}
              >
                Sağ: AI Asistan
              </button>
            </div>
          )
        )}

        {taskStats.total > 0 && (
          <div className="task-progress-pill" role="status">
            {taskStats.checked}/{taskStats.total} görev tamamlandı
          </div>
        )}
      </div>

      {loading ? (
        <div className="markdown-preview">
          <div className="empty-state" role="status" aria-busy="true">
            <p>Yükleniyor...</p>
          </div>
        </div>
      ) : splitView ? (
        <div className="detail-split-grid">
          <div className="detail-split-pane">
            {editing ? (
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
                ) : (
                  <div className="empty-state" role="status">
                    <p>Not içeriği boş.</p>
                  </div>
                )}
              </div>
            )}
          </div>
          <div className="detail-split-pane">
            {editing ? (
              <div className="markdown-preview">
                <MarkdownRenderer markdown={editContent} interactive={false} />
              </div>
            ) : rightPane === "transcript" && transcript ? (
              <pre className="transcript-view">{transcript}</pre>
            ) : (
              aiPanelNode
            )}
          </div>
        </div>
      ) : (
        <div className={activeTab === "ai" ? "" : "markdown-preview"}>
          {activeTab === "transcript" && transcript ? (
            <pre className="transcript-view">{transcript}</pre>
          ) : activeTab === "ai" ? (
            aiPanelNode
          ) : editing ? (
            <textarea
              className="edit-textarea"
              value={editContent}
              onChange={(e) => setEditContent(e.target.value)}
              aria-label="Not düzenle"
            />
          ) : content ? (
            <MarkdownRenderer
              markdown={content}
              interactive
              onToggleCheckbox={handleToggleCheckbox}
            />
          ) : !error ? (
            <div className="empty-state" role="status">
              <p>Not içeriği boş.</p>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
