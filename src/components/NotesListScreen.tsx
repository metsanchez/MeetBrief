import { useEffect, useState, useCallback, useMemo } from "react";
import {
  Search,
  X,
  FileText,
  ChevronRight,
  Tag,
  Star,
  CheckSquare,
} from "lucide-react";
import { StorageService } from "../services/storage";
import { countCheckboxes } from "../utils/markdown";
import type { SavedNote } from "../types";
import "../styles/notes.css";

interface Props {
  notesDir: string;
  onSelectNote: (note: SavedNote) => void;
  onNotify?: (message: string, tone?: "info" | "success" | "error") => void;
  onNotesChanged?: () => void;
}

function getMatchSnippet(content: string, query: string): string | null {
  if (!query || !content) return null;
  const lower = content.toLowerCase();
  const idx = lower.indexOf(query.toLowerCase());
  if (idx === -1) return null;

  const start = Math.max(0, idx - 40);
  const end = Math.min(content.length, idx + query.length + 60);
  let snippet = content.slice(start, end).replace(/\n/g, " ").trim();

  if (start > 0) snippet = "…" + snippet;
  if (end < content.length) snippet += "…";

  return snippet;
}

export function NotesListScreen({
  notesDir,
  onSelectNote,
  onNotify,
  onNotesChanged,
}: Props) {
  const [notes, setNotes] = useState<SavedNote[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [selectedTag, setSelectedTag] = useState<string | null>(null);

  const loadNotes = useCallback(() => {
    setLoading(true);
    StorageService.listNotes(notesDir)
      .then((loaded) => {
        const sorted = [...loaded].sort((a, b) => {
          if (Boolean(a.pinned) !== Boolean(b.pinned)) {
            return a.pinned ? -1 : 1;
          }
          return (
            b.date.localeCompare(a.date) || b.filename.localeCompare(a.filename)
          );
        });
        setNotes(sorted);
      })
      .finally(() => setLoading(false));
  }, [notesDir]);

  useEffect(() => {
    loadNotes();
  }, [loadNotes]);

  const archiveStats = useMemo(() => {
    let totalTasks = 0;
    let checkedTasks = 0;
    let pinnedCount = 0;
    for (const n of notes) {
      if (n.pinned) pinnedCount += 1;
      if (!n.content) continue;
      const stats = countCheckboxes(n.content);
      totalTasks += stats.total;
      checkedTasks += stats.checked;
    }
    return {
      totalNotes: notes.length,
      totalTasks,
      checkedTasks,
      openTasks: totalTasks - checkedTasks,
      pinnedCount,
    };
  }, [notes]);

  const handleTogglePin = async (e: React.MouseEvent, note: SavedNote) => {
    e.stopPropagation();
    try {
      const next = await StorageService.toggleNotePinned(note.path);
      onNotify?.(next ? "Not sabitlendi" : "Sabitleme kaldırıldı", "success");
      onNotesChanged?.();
      loadNotes();
    } catch {
      onNotify?.("Sabitleme durumu güncellenemedi.", "error");
    }
  };

  const filtered = useMemo(() => {
    const byTag = selectedTag
      ? notes.filter((n) => n.tags?.includes(selectedTag))
      : notes;

    if (!search) {
      return byTag.map((n) => ({ note: n, snippet: null as string | null }));
    }

    const q = search.toLowerCase();
    return byTag
      .map((n) => {
        const titleMatch = n.title.toLowerCase().includes(q);
        const dateMatch = n.date.includes(search);
        const tagMatch = n.tags?.some((t) => t.toLowerCase().includes(q)) ?? false;
        const contentSnippet = n.content ? getMatchSnippet(n.content, search) : null;

        if (titleMatch || dateMatch || tagMatch || contentSnippet) {
          return {
            note: n,
            snippet: !titleMatch && !dateMatch && !tagMatch ? contentSnippet : null,
          };
        }
        return null;
      })
      .filter((r): r is { note: SavedNote; snippet: string | null } => r !== null);
  }, [notes, search, selectedTag]);

  const handleTagClick = (e: React.MouseEvent, tag: string) => {
    e.stopPropagation();
    setSelectedTag((prev) => (prev === tag ? null : tag));
  };

  const countLabel =
    filtered.length !== notes.length
      ? `${filtered.length} / ${notes.length} not`
      : `${notes.length} not`;

  return (
    <div className="screen notes-list-screen">
      <header className="notes-list-header">
        <div className="notes-list-title-group">
          <h1>Toplantı Notları</h1>
          {!loading && notes.length > 0 && (
            <span className="notes-count-badge" aria-label="Not sayısı">
              {countLabel}
            </span>
          )}
        </div>
      </header>

      <div className="search-wrapper">
        <span className="search-icon" aria-hidden="true">
          <Search size={16} strokeWidth={1.75} />
        </span>
        <input
          type="text"
          placeholder="Ara (başlık, tarih, etiket veya içerik)..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="search-input"
          aria-label="Not ara"
        />
        {search && (
          <button
            type="button"
            className="search-clear-btn"
            onClick={() => setSearch("")}
            aria-label="Aramayı temizle"
          >
            <X size={14} strokeWidth={1.75} aria-hidden="true" />
          </button>
        )}
      </div>

      {!loading && notes.length > 0 && (
        <div className="archive-stats-bar" aria-label="Arşiv istatistikleri">
          <span className="archive-stat-item">
            <FileText size={12} strokeWidth={1.75} aria-hidden="true" />
            <span className="archive-stat-value">{archiveStats.totalNotes}</span>
            <span>not</span>
          </span>
          {archiveStats.pinnedCount > 0 && (
            <>
              <span className="archive-stat-sep" aria-hidden="true" />
              <span className="archive-stat-item archive-stat-accent">
                <Star size={12} strokeWidth={1.75} aria-hidden="true" />
                <span className="archive-stat-value">
                  {archiveStats.pinnedCount}
                </span>
                <span>sabitli</span>
              </span>
            </>
          )}
          <span className="archive-stat-sep" aria-hidden="true" />
          <span className="archive-stat-item">
            <CheckSquare size={12} strokeWidth={1.75} aria-hidden="true" />
            <span className="archive-stat-value">{archiveStats.openTasks}</span>
            <span>açık</span>
          </span>
          <span className="archive-stat-sep" aria-hidden="true" />
          <span className="archive-stat-item">
            <span className="archive-stat-value">
              {archiveStats.checkedTasks}
            </span>
            <span>tamamlanan görev</span>
          </span>
        </div>
      )}

      {!loading && selectedTag && (
        <div className="notes-meta-bar">
          <button
            type="button"
            className="active-filter-chip"
            onClick={() => setSelectedTag(null)}
            aria-label={`${selectedTag} etiket filtresini kaldır`}
          >
            <Tag size={12} strokeWidth={1.75} aria-hidden="true" />
            <span>{selectedTag}</span>
            <X size={12} strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>
      )}

      {loading ? (
        <div className="notes-loading-skeleton" role="status" aria-busy="true">
          <span className="notes-sr-only">Notlar yükleniyor...</span>
          <div className="notes-skeleton-row">
            <div className="notes-skeleton-bar medium" />
            <div className="notes-skeleton-bar short" />
          </div>
          <div className="notes-skeleton-row">
            <div className="notes-skeleton-bar long" />
            <div className="notes-skeleton-bar short" />
          </div>
          <div className="notes-skeleton-row">
            <div className="notes-skeleton-bar medium" />
            <div className="notes-skeleton-bar short" />
          </div>
        </div>
      ) : filtered.length === 0 ? (
        <div className="notes-empty-state" role="status">
          <div className="notes-empty-icon-wrap" aria-hidden="true">
            <FileText size={24} strokeWidth={1.5} />
          </div>
          <p className="notes-empty-title">
            {search || selectedTag
              ? "Eşleşen not bulunamadı"
              : "Henüz toplantı notu yok"}
          </p>
          <p className="notes-empty-desc">
            {search || selectedTag
              ? "Aramanızla eşleşen not bulunamadı."
              : "Bir kayıt yaparak başlayın."}
          </p>
        </div>
      ) : (
        <ul className="notes-list" role="list">
          {filtered.map(({ note, snippet }) => (
            <li
              key={note.filename}
              className={`notes-list-row ${note.pinned ? "pinned" : ""}`}
              onClick={() => onSelectNote(note)}
              onKeyDown={(e) => {
                if (
                  e.target === e.currentTarget &&
                  (e.key === "Enter" || e.key === " ")
                ) {
                  e.preventDefault();
                  onSelectNote(note);
                }
              }}
              tabIndex={0}
              role="button"
              aria-label={`${note.title} - ${note.date}`}
            >
              <div className="note-row-main">
                <span className="note-title">{note.title}</span>
                {note.tags && note.tags.length > 0 && (
                  <div className="note-tags">
                    {note.tags.map((tag) => (
                      <button
                        key={tag}
                        type="button"
                        className={`note-tag tag-filter-pill ${
                          selectedTag === tag ? "active" : ""
                        }`}
                        onClick={(e) => handleTagClick(e, tag)}
                        aria-pressed={selectedTag === tag}
                      >
                        {tag}
                      </button>
                    ))}
                  </div>
                )}
                {snippet && <p className="note-snippet">{snippet}</p>}
              </div>

              <div className="note-row-meta">
                <button
                  type="button"
                  className={`btn-pin ${note.pinned ? "pinned" : ""}`}
                  onClick={(e) => handleTogglePin(e, note)}
                  aria-label={
                    note.pinned ? "Sabitlemeyi kaldır" : "Notu sabitle"
                  }
                  aria-pressed={Boolean(note.pinned)}
                  title={note.pinned ? "Sabitlemeyi kaldır" : "Notu sabitle"}
                >
                  <Star
                    size={14}
                    strokeWidth={1.75}
                    fill={note.pinned ? "currentColor" : "none"}
                    aria-hidden="true"
                  />
                </button>
                <span className="note-date">{note.date}</span>
                <ChevronRight
                  size={15}
                  strokeWidth={1.75}
                  className="note-row-chevron"
                  aria-hidden="true"
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
