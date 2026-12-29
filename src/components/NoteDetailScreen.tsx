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
  Calendar,
  Clock,
  Tag,
  ListChecks,
} from "lucide-react";
import type { SavedNote, AppConfig } from "../types";
import { StorageService } from "../services/storage";
import {
  exportAsHtml,
  exportAsJiraText,
  exportAsPlainText,
  exportAsSlackText,
  exportTranscriptAsSrt,
  printNoteAsPdf,
  saveExportedFile,
} from "../services/export";
import {
  countCheckboxes,
  parseFrontmatterMetadata,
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

type UiLang = "en" | "tr";
type DetailTab = "notes" | "transcript" | "ai";
type RightSplitPane = "transcript" | "ai";

type TranscriptSegment =
  | { type: "section"; label: string }
  | { type: "speaker"; speaker: "self" | "other"; label: string; text: string }
  | { type: "plain"; text: string };

function resolveUiLanguage(config: AppConfig): UiLang {
  const fromConfig = (config as { uiLanguage?: string }).uiLanguage;
  if (fromConfig === "en" || fromConfig === "tr") return fromConfig;
  if (typeof document !== "undefined" && document.documentElement?.lang === "en") {
    return "en";
  }
  return "tr";
}

const DETAIL_COPY = {
  tr: {
    back: "Geri",
    backAria: "Geri dön",
    pin: "Sabitle",
    pinned: "Sabitli",
    pinAria: "Notu sabitle",
    unpinAria: "Sabitlemeyi kaldır",
    splitView: "Yan Yana",
    singlePane: "Tek Panel",
    splitAria: "Yan yana görünümü değiştir",
    copy: "Kopyala",
    copied: "Kopyalandı",
    copyAria: "Panoya kopyala",
    exportBtn: "Dışa Aktar",
    exportAria: "Dışa aktar",
    exportSlack: "Slack / Teams Kopyala",
    exportJira: "Jira / Linear Kopyala",
    exportMd: "Markdown (.md) Kaydet",
    exportHtml: "HTML (.html) Kaydet",
    exportPdf: "PDF Yazdır / Kaydet",
    exportTxt: "Düz Metin (.txt) Kaydet",
    exportSrt: "Altyazı (.srt) Kaydet",
    filterMd: "Markdown",
    filterHtml: "HTML",
    filterTxt: "Düz Metin",
    filterSrt: "SRT Altyazı",
    obsidian: "Obsidian",
    obsidianSent: "Gönderildi",
    edit: "Düzenle",
    editAria: "Notu düzenle",
    editTextareaAria: "Not düzenle",
    save: "Kaydet",
    cancel: "İptal",
    delete: "Sil",
    confirmDelete: "Emin misin?",
    deleteAria: "Notu sil",
    tabNotes: "Notlar",
    tabTranscript: "Transkript",
    tabAi: "Yapay zeka",
    rightTranscript: "Sağ: Transkript",
    rightAi: "Sağ: Yapay zeka",
    editorLabel: "Düzenleyici",
    livePreviewLabel: "Canlı Önizleme",
    loading: "Yükleniyor...",
    emptyNote: "Not içeriği boş.",
    tasksCompleted: (done: number, total: number) =>
      `${done}/${total} görev tamamlandı`,
    statusSaved: "Not kaydedildi",
    statusPinned: "Not sabitlendi",
    statusUnpinned: "Sabitleme kaldırıldı",
    statusAppended: "AI çıktısı nota eklendi",
    statusObsidian: "Obsidian vault'una gönderildi",
    statusSlackCopied: "Slack / Teams formatında kopyalandı",
    statusJiraCopied: "Jira / Linear formatında kopyalandı",
    statusMdSaved: "Markdown kaydedildi",
    statusHtmlSaved: "HTML kaydedildi",
    statusTxtSaved: "Düz metin kaydedildi",
    statusSrtSaved: "SRT altyazı kaydedildi",
    errRead: (m: string) => `Not dosyası okunamadı: ${m}`,
    errSave: (m: string) => `Kayıt başarısız: ${m}`,
    errPin: (m: string) => `Sabitleme durumu güncellenemedi: ${m}`,
    errPinNotify: "Sabitleme durumu güncellenemedi.",
    errCheckbox: (m: string) => `Görev durumu kaydedilemedi: ${m}`,
    errCheckboxNotify: "Görev durumu kaydedilemedi.",
    errAppend: (m: string) => `Nota eklenemedi: ${m}`,
    errObsidian: (m: string) => `Obsidian'a gönderilemedi: ${m}`,
    errClipboard: (m: string) => `Panoya kopyalanamadı: ${m}`,
    errPdf: "PDF yazdırma penceresi açılamadı.",
    errExport: (m: string) => `Dışa aktarma başarısız: ${m}`,
    speakerSelf: "Ben",
    speakerOther: "Karşı taraf",
    sectionPrefix: "Bölüm",
    metaAria: "Toplantı bilgileri",
  },
  en: {
    back: "Back",
    backAria: "Go back",
    pin: "Pin",
    pinned: "Pinned",
    pinAria: "Pin note",
    unpinAria: "Unpin note",
    splitView: "Split View",
    singlePane: "Single Pane",
    splitAria: "Toggle split view",
    copy: "Copy",
    copied: "Copied",
    copyAria: "Copy to clipboard",
    exportBtn: "Export",
    exportAria: "Export",
    exportSlack: "Copy for Slack / Teams",
    exportJira: "Copy for Jira / Linear",
    exportMd: "Save Markdown (.md)",
    exportHtml: "Save HTML (.html)",
    exportPdf: "Print / Save PDF",
    exportTxt: "Save Plain Text (.txt)",
    exportSrt: "Save Subtitles (.srt)",
    filterMd: "Markdown",
    filterHtml: "HTML",
    filterTxt: "Plain Text",
    filterSrt: "SRT Subtitles",
    obsidian: "Obsidian",
    obsidianSent: "Sent",
    edit: "Edit",
    editAria: "Edit note",
    editTextareaAria: "Edit note markdown",
    save: "Save",
    cancel: "Cancel",
    delete: "Delete",
    confirmDelete: "Confirm?",
    deleteAria: "Delete note",
    tabNotes: "Notes",
    tabTranscript: "Transcript",
    tabAi: "AI Assistant",
    rightTranscript: "Right: Transcript",
    rightAi: "Right: AI Assistant",
    editorLabel: "Editor",
    livePreviewLabel: "Live Preview",
    loading: "Loading...",
    emptyNote: "This note has no content yet.",
    tasksCompleted: (done: number, total: number) =>
      `${done}/${total} tasks completed`,
    statusSaved: "Note saved",
    statusPinned: "Note pinned",
    statusUnpinned: "Note unpinned",
    statusAppended: "AI output appended to note",
    statusObsidian: "Sent to Obsidian vault",
    statusSlackCopied: "Copied in Slack / Teams format",
    statusJiraCopied: "Copied in Jira / Linear format",
    statusMdSaved: "Markdown saved",
    statusHtmlSaved: "HTML saved",
    statusTxtSaved: "Plain text saved",
    statusSrtSaved: "SRT subtitles saved",
    errRead: (m: string) => `Could not read note file: ${m}`,
    errSave: (m: string) => `Save failed: ${m}`,
    errPin: (m: string) => `Could not update pin state: ${m}`,
    errPinNotify: "Could not update pin state.",
    errCheckbox: (m: string) => `Could not save task status: ${m}`,
    errCheckboxNotify: "Could not save task status.",
    errAppend: (m: string) => `Could not append to note: ${m}`,
    errObsidian: (m: string) => `Could not send to Obsidian: ${m}`,
    errClipboard: (m: string) => `Could not copy to clipboard: ${m}`,
    errPdf: "Could not open PDF print dialog.",
    errExport: (m: string) => `Export failed: ${m}`,
    speakerSelf: "You",
    speakerOther: "Other",
    sectionPrefix: "Section",
    metaAria: "Meeting metadata",
  },
} as const;

const SECTION_RE = /^---\s*(?:Bölüm|Section)\s+(\d+)([^-]*?)\s*---$/i;
const SPEAKER_RE = /^\[(Ben|Karşı taraf|Self|You|Other)\]\s*:?\s*(.*)$/i;

function parseTranscriptSegments(
  raw: string,
  lang: UiLang
): TranscriptSegment[] {
  const copy = DETAIL_COPY[lang];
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
      const suffix = sectionMatch[2]?.trim();
      const label = `${copy.sectionPrefix} ${sectionMatch[1]}${suffix ? ` ${suffix}` : ""}`;
      segments.push({ type: "section", label });
      continue;
    }

    const speakerMatch = trimmed.match(SPEAKER_RE);
    if (speakerMatch) {
      flushPlain();
      const rawSpeaker = speakerMatch[1].toLowerCase();
      const isSelf =
        rawSpeaker === "ben" || rawSpeaker === "self" || rawSpeaker === "you";
      segments.push({
        type: "speaker",
        speaker: isSelf ? "self" : "other",
        label: isSelf ? copy.speakerSelf : copy.speakerOther,
        text: speakerMatch[2].trim(),
      });
      continue;
    }

    const last = segments[segments.length - 1];
    if (last && last.type === "speaker" && buffer.length === 0) {
      if (trimmed !== "") {
        last.text = last.text ? `${last.text}\n${line}` : line;
      } else if (last.text !== "") {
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

function TranscriptView({
  transcript,
  lang,
}: {
  transcript: string;
  lang: UiLang;
}) {
  const segments = useMemo(
    () => parseTranscriptSegments(transcript, lang),
    [transcript, lang]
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
  const confirmDeleteTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null
  );
  const statusTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const exportMenuRef = useRef<HTMLDivElement | null>(null);

  const lang = resolveUiLanguage(config);
  const t = DETAIL_COPY[lang];

  const taskStats = useMemo(() => countCheckboxes(content), [content]);
  const noteMeta = useMemo(() => parseFrontmatterMetadata(content), [content]);
  const displayDate = noteMeta.date || note.date;
  const displayDuration =
    noteMeta.duration &&
    !/^(belirtilmedi|not specified|-)$/i.test(noteMeta.duration.trim())
      ? noteMeta.duration
      : undefined;
  const displayTags =
    noteMeta.tags.length > 0 ? noteMeta.tags : (note.tags ?? []);
  const showMetaStrip =
    Boolean(displayDate || displayDuration || displayTags.length > 0) &&
    !loading &&
    !editing;

  const taskPercent =
    taskStats.total > 0
      ? Math.round((taskStats.checked / taskStats.total) * 100)
      : 0;
  const tasksComplete =
    taskStats.total > 0 && taskStats.checked === taskStats.total;
  const baseFilename = note.filename.replace(/\.md$/, "") || "meetbrief-note";

  useEffect(() => {
    return () => {
      if (exportedTimerRef.current) clearTimeout(exportedTimerRef.current);
      if (copiedTimerRef.current) clearTimeout(copiedTimerRef.current);
      if (confirmDeleteTimerRef.current)
        clearTimeout(confirmDeleteTimerRef.current);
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
      setError(t.errRead(msg));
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
      flashStatus(t.statusSaved);
      onNotify?.(t.statusSaved, "success");
      onNoteUpdated?.();
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setError(t.errSave(msg));
      onNotify?.(t.errSave(msg), "error");
    }
  }

  async function handleTogglePin() {
    try {
      const next = await StorageService.toggleNotePinned(note.path);
      setIsPinned(next);
      const msg = next ? t.statusPinned : t.statusUnpinned;
      flashStatus(msg);
      onNotify?.(msg, "success");
      onNoteUpdated?.();
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setError(t.errPin(msg));
      onNotify?.(t.errPinNotify, "error");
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
      setError(t.errCheckbox(msg));
      onNotify?.(t.errCheckboxNotify, "error");
    }
  }

  async function handleAppendToNote(addition: string) {
    const next = `${content.trimEnd()}${addition}`;
    try {
      const { writeTextFile } = await import("@tauri-apps/plugin-fs");
      await writeTextFile(note.path, next);
      setContent(next);
      setEditContent(next);
      flashStatus(t.statusAppended);
      onNotify?.(t.statusAppended, "success");
      onNoteUpdated?.();
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setError(t.errAppend(msg));
      onNotify?.(t.errAppend(msg), "error");
    }
  }

  async function handleExportObsidian() {
    if (!config.obsidianVaultPath) return;
    try {
      await StorageService.copyToObsidian(note.path, config.obsidianVaultPath);
      setExported(true);
      flashStatus(t.statusObsidian);
      onNotify?.(t.statusObsidian, "success");
      if (exportedTimerRef.current) clearTimeout(exportedTimerRef.current);
      exportedTimerRef.current = setTimeout(() => {
        exportedTimerRef.current = null;
        setExported(false);
      }, 2500);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setError(t.errObsidian(msg));
      onNotify?.(t.errObsidian(msg), "error");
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
      setError(t.errClipboard(msg));
    }
  }

  async function handleExportAction(
    action: "md" | "html" | "pdf" | "txt" | "slack" | "jira" | "srt"
  ) {
    setExportMenuOpen(false);
    setError(null);
    const exportOpts = { language: lang };
    try {
      if (action === "slack") {
        await navigator.clipboard.writeText(
          exportAsSlackText(content, exportOpts)
        );
        flashStatus(t.statusSlackCopied);
        onNotify?.(t.statusSlackCopied, "success");
        return;
      }
      if (action === "jira") {
        await navigator.clipboard.writeText(
          exportAsJiraText(content, note.title, exportOpts)
        );
        flashStatus(t.statusJiraCopied);
        onNotify?.(t.statusJiraCopied, "success");
        return;
      }
      if (action === "pdf") {
        const ok = printNoteAsPdf(content, note.title, exportOpts);
        if (!ok) setError(t.errPdf);
        return;
      }
      if (action === "md") {
        const saved = await saveExportedFile(
          content,
          `${baseFilename}.md`,
          "md",
          t.filterMd,
          exportOpts
        );
        if (saved) flashStatus(t.statusMdSaved);
        return;
      }
      if (action === "html") {
        const saved = await saveExportedFile(
          exportAsHtml(content, note.title, exportOpts),
          `${baseFilename}.html`,
          "html",
          t.filterHtml,
          exportOpts
        );
        if (saved) flashStatus(t.statusHtmlSaved);
        return;
      }
      if (action === "txt") {
        const saved = await saveExportedFile(
          exportAsPlainText(content, exportOpts),
          `${baseFilename}.txt`,
          "txt",
          t.filterTxt,
          exportOpts
        );
        if (saved) flashStatus(t.statusTxtSaved);
        return;
      }
      if (action === "srt" && transcript) {
        const saved = await saveExportedFile(
          exportTranscriptAsSrt(transcript),
          `${baseFilename}.srt`,
          "srt",
          t.filterSrt,
          exportOpts
        );
        if (saved) flashStatus(t.statusSrtSaved);
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setError(t.errExport(msg));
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
      if (confirmDeleteTimerRef.current)
        clearTimeout(confirmDeleteTimerRef.current);
      confirmDeleteTimerRef.current = setTimeout(() => {
        confirmDeleteTimerRef.current = null;
        setConfirmDelete(false);
      }, 3000);
    }
  }

  const aiPanelNode = (
    <NoteAiPanel
      noteTitle={note.title}
      noteMarkdown={stripFrontmatter(content).body}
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
          aria-label={t.backAria}
        >
          <ArrowLeft size={15} strokeWidth={1.75} aria-hidden="true" />
          <span>{t.back}</span>
        </button>

        <div className="detail-actions">
          <button
            type="button"
            onClick={handleTogglePin}
            className={`btn-action btn-pin ${isPinned ? "pinned" : ""}`}
            aria-label={isPinned ? t.unpinAria : t.pinAria}
            aria-pressed={isPinned}
            title={isPinned ? t.unpinAria : t.pinAria}
          >
            <Star
              size={14}
              strokeWidth={1.75}
              fill={isPinned ? "currentColor" : "none"}
              aria-hidden="true"
            />
            <span>{isPinned ? t.pinned : t.pin}</span>
          </button>

          <button
            type="button"
            onClick={() =>
              setSplitView((open) => {
                const next = !open;
                if (next) {
                  setRightPane(activeTab === "transcript" ? "transcript" : "ai");
                }
                return next;
              })
            }
            className={`btn-action ${splitView ? "btn-action-active" : ""}`}
            aria-label={t.splitAria}
            aria-pressed={splitView}
          >
            <Columns2 size={14} strokeWidth={1.75} aria-hidden="true" />
            <span>{splitView ? t.singlePane : t.splitView}</span>
          </button>

          <button
            type="button"
            onClick={handleCopyToClipboard}
            className={`btn-action ${copied ? "btn-action-success" : ""}`}
            aria-label={t.copyAria}
          >
            {copied ? (
              <Check size={14} strokeWidth={2} aria-hidden="true" />
            ) : (
              <Copy size={14} strokeWidth={1.75} aria-hidden="true" />
            )}
            <span>{copied ? t.copied : t.copy}</span>
          </button>

          <div className="export-menu-wrapper" ref={exportMenuRef}>
            <button
              type="button"
              onClick={() => setExportMenuOpen((v) => !v)}
              className="btn-action"
              aria-label={t.exportAria}
              aria-expanded={exportMenuOpen}
            >
              <Download size={14} strokeWidth={1.75} aria-hidden="true" />
              <span>{t.exportBtn}</span>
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
                  <span>{t.exportSlack}</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => handleExportAction("jira")}
                >
                  <span className="export-dropdown-icon" aria-hidden="true">
                    <ListChecks size={14} strokeWidth={1.75} />
                  </span>
                  <span>{t.exportJira}</span>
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
                  <span>{t.exportMd}</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => handleExportAction("html")}
                >
                  <span className="export-dropdown-icon" aria-hidden="true">
                    <FileCode size={14} strokeWidth={1.75} />
                  </span>
                  <span>{t.exportHtml}</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => handleExportAction("pdf")}
                >
                  <span className="export-dropdown-icon" aria-hidden="true">
                    <Printer size={14} strokeWidth={1.75} />
                  </span>
                  <span>{t.exportPdf}</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => handleExportAction("txt")}
                >
                  <span className="export-dropdown-icon" aria-hidden="true">
                    <FileType size={14} strokeWidth={1.75} />
                  </span>
                  <span>{t.exportTxt}</span>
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
                    <span>{t.exportSrt}</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {config.obsidianVaultPath && (
            <button
              type="button"
              onClick={handleExportObsidian}
              className={`btn-action ${exported ? "btn-action-success" : ""}`}
              disabled={exported}
            >
              {exported ? (
                <Check size={14} strokeWidth={2} aria-hidden="true" />
              ) : (
                <ExternalLink size={14} strokeWidth={1.75} aria-hidden="true" />
              )}
              <span>{exported ? t.obsidianSent : t.obsidian}</span>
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
              aria-label={t.editAria}
            >
              <Pencil size={14} strokeWidth={1.75} aria-hidden="true" />
              <span>{t.edit}</span>
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={handleSaveEdit}
                className="btn-action btn-action-primary"
              >
                <Check size={14} strokeWidth={2} aria-hidden="true" />
                <span>{t.save}</span>
              </button>
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="btn-action"
              >
                <X size={14} strokeWidth={1.75} aria-hidden="true" />
                <span>{t.cancel}</span>
              </button>
            </>
          )}

          <button
            type="button"
            onClick={handleDeleteClick}
            className={`btn-action btn-action-danger ${
              confirmDelete ? "confirming" : ""
            }`}
            aria-label={t.deleteAria}
          >
            <Trash2 size={14} strokeWidth={1.75} aria-hidden="true" />
            <span>{confirmDelete ? t.confirmDelete : t.delete}</span>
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
              <span>{t.tabNotes}</span>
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
                <span>{t.tabTranscript}</span>
              </button>
            )}
            <button
              type="button"
              className={`detail-tab ${activeTab === "ai" ? "active" : ""}`}
              onClick={() => setActiveTab("ai")}
            >
              <Sparkles size={13} strokeWidth={1.75} aria-hidden="true" />
              <span>{t.tabAi}</span>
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
                  <span>{t.rightTranscript}</span>
                </button>
              )}
              <button
                type="button"
                className={`detail-tab ${rightPane === "ai" ? "active" : ""}`}
                onClick={() => setRightPane("ai")}
              >
                <Sparkles size={13} strokeWidth={1.75} aria-hidden="true" />
                <span>{t.rightAi}</span>
              </button>
            </div>
          )
        )}

        {taskStats.total > 0 && (
          <div
            className={`task-progress-pill ${tasksComplete ? "complete" : ""}`}
            role="status"
          >
            <span>{t.tasksCompleted(taskStats.checked, taskStats.total)}</span>
            <span className="task-progress-bar" aria-hidden="true">
              <span
                className="task-progress-fill"
                style={{ width: `${taskPercent}%` }}
              />
            </span>
          </div>
        )}
      </div>

      {showMetaStrip && (
        <div className="detail-meta-strip" aria-label={t.metaAria}>
          {displayDate && (
            <span className="detail-meta-item">
              <Calendar size={12} strokeWidth={1.75} aria-hidden="true" />
              <span>{displayDate}</span>
            </span>
          )}
          {displayDuration && (
            <span className="detail-meta-item">
              <Clock size={12} strokeWidth={1.75} aria-hidden="true" />
              <span>{displayDuration}</span>
            </span>
          )}
          {displayTags.length > 0 && (
            <div className="detail-meta-tags">
              {displayTags.map((tag) => (
                <span key={tag} className="detail-meta-tag">
                  <Tag size={10} strokeWidth={1.75} aria-hidden="true" />
                  <span>{tag}</span>
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {loading ? (
        <div className="detail-reader-wrap">
          <div className="notes-loading-skeleton" role="status" aria-busy="true">
            <span className="notes-sr-only">{t.loading}</span>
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
                <span className="detail-split-pane-label">{t.editorLabel}</span>
                <textarea
                  className="edit-textarea"
                  value={editContent}
                  onChange={(e) => setEditContent(e.target.value)}
                  aria-label={t.editTextareaAria}
                />
              </>
            ) : (
              <div className="markdown-preview">
                {content ? (
                  <MarkdownRenderer
                    markdown={content}
                    interactive
                    uiLanguage={lang}
                    onToggleCheckbox={handleToggleCheckbox}
                  />
                ) : (
                  <div className="notes-empty-state" role="status">
                    <p className="notes-empty-desc">{t.emptyNote}</p>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="detail-split-pane">
            {editing ? (
              <>
                <span className="detail-split-pane-label">
                  {t.livePreviewLabel}
                </span>
                <div className="markdown-preview">
                  <MarkdownRenderer
                    markdown={editContent}
                    interactive={false}
                    uiLanguage={lang}
                  />
                </div>
              </>
            ) : rightPane === "transcript" && transcript ? (
              <TranscriptView transcript={transcript} lang={lang} />
            ) : (
              aiPanelNode
            )}
          </div>
        </div>
      ) : (
        <div className="detail-reader-wrap">
          {activeTab === "transcript" && transcript ? (
            <TranscriptView transcript={transcript} lang={lang} />
          ) : activeTab === "ai" ? (
            aiPanelNode
          ) : editing ? (
            <textarea
              className="edit-textarea"
              value={editContent}
              onChange={(e) => setEditContent(e.target.value)}
              aria-label={t.editTextareaAria}
            />
          ) : (
            <div className="markdown-preview">
              {content ? (
                <MarkdownRenderer
                  markdown={content}
                  interactive
                  uiLanguage={lang}
                  onToggleCheckbox={handleToggleCheckbox}
                />
              ) : !error ? (
                <div className="notes-empty-state" role="status">
                  <p className="notes-empty-desc">{t.emptyNote}</p>
                </div>
              ) : null}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
