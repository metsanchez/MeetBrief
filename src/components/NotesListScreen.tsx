import { useEffect, useState, useCallback, useMemo } from "react";
import { StorageService } from "../services/storage";
import type { SavedNote } from "../types";

interface Props {
  notesDir: string;
  onSelectNote: (note: SavedNote) => void;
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

export function NotesListScreen({ notesDir, onSelectNote }: Props) {
  const [notes, setNotes] = useState<SavedNote[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [selectedTag, setSelectedTag] = useState<string | null>(null);

  const loadNotes = useCallback(() => {
    setLoading(true);
    StorageService.listNotes(notesDir)
      .then(setNotes)
      .finally(() => setLoading(false));
  }, [notesDir]);

  useEffect(() => {
    loadNotes();
  }, [loadNotes]);

  const filtered = useMemo(() => {
    const byTag = selectedTag
      ? notes.filter((n) => n.tags?.includes(selectedTag))
      : notes;

    if (!search) return byTag.map((n) => ({ note: n, snippet: null as string | null }));

    const q = search.toLowerCase();
    return byTag
      .map((n) => {
        const titleMatch = n.title.toLowerCase().includes(q);
        const dateMatch = n.date.includes(search);
        const tagMatch = n.tags?.some((t) => t.toLowerCase().includes(q)) ?? false;
        const contentSnippet = n.content ? getMatchSnippet(n.content, search) : null;

        if (titleMatch || dateMatch || tagMatch || contentSnippet) {
          return { note: n, snippet: (!titleMatch && !dateMatch && !tagMatch) ? contentSnippet : null };
        }
        return null;
      })
      .filter((r): r is { note: SavedNote; snippet: string | null } => r !== null);
  }, [notes, search, selectedTag]);

  const handleTagClick = (e: React.MouseEvent, tag: string) => {
    e.stopPropagation();
    setSelectedTag((prev) => (prev === tag ? null : tag));
  };

  return (
    <div className="screen notes-list-screen">
      <h1>Toplantı Notları</h1>

      <div className="search-wrapper">
        <span className="search-icon" aria-hidden="true">&#8981;</span>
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
            ✕
          </button>
        )}
      </div>

      {!loading && (notes.length > 0 || selectedTag) && (
        <div className="notes-meta-bar">
          <span className="notes-count">
            {filtered.length !== notes.length
              ? `${filtered.length} / ${notes.length} not`
              : `${notes.length} not`}
          </span>
          {selectedTag && (
            <button
              type="button"
              className="tag-filter-pill active"
              onClick={() => setSelectedTag(null)}
              aria-label={`${selectedTag} etiket filtresini kaldır`}
            >
              #{selectedTag} ✕
            </button>
          )}
        </div>
      )}

      {loading ? (
        <div className="empty-state" role="status" aria-busy="true">
          <p>Notlar yükleniyor...</p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="empty-state" role="status">
          <span className="empty-state-icon" aria-hidden="true">&#9776;</span>
          <p>
            {search || selectedTag
              ? "Aramanızla eşleşen not bulunamadı."
              : "Henüz toplantı notu yok. Bir kayıt yaparak başlayın."}
          </p>
        </div>
      ) : (
        <ul className="notes-list" role="list">
          {filtered.map(({ note, snippet }) => (
            <li
              key={note.filename}
              onClick={() => onSelectNote(note)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onSelectNote(note);
                }
              }}
              tabIndex={0}
              role="button"
              aria-label={`${note.title} - ${note.date}`}
            >
              <div className="note-item-header">
                <span className="note-title">{note.title}</span>
                <span className="note-date">{note.date}</span>
              </div>
              {note.tags && note.tags.length > 0 && (
                <div className="note-tags">
                  {note.tags.map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      className={`note-tag tag-filter-pill ${selectedTag === tag ? "active" : ""}`}
                      onClick={(e) => handleTagClick(e, tag)}
                      aria-pressed={selectedTag === tag}
                    >
                      {tag}
                    </button>
                  ))}
                </div>
              )}
              {snippet && (
                <p className="note-snippet">{snippet}</p>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
