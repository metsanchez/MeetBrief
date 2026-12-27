import { useState } from "react";
import type { BookmarkKind, RecordingBookmark } from "../types";

const QUICK_KINDS: Array<{ kind: BookmarkKind; emoji: string; label: string }> = [
  { kind: "highlight", emoji: "📌", label: "Önemli" },
  { kind: "decision", emoji: "✅", label: "Karar" },
  { kind: "action", emoji: "📋", label: "Aksiyon" },
  { kind: "question", emoji: "❓", label: "Soru" },
];

const KIND_EMOJI: Record<BookmarkKind, string> = {
  highlight: "📌",
  decision: "✅",
  action: "📋",
  question: "❓",
  note: "📝",
};

interface Props {
  bookmarks: RecordingBookmark[];
  currentFormattedTime: string;
  onAdd: (kind: BookmarkKind, text: string) => void;
  onRemove: (id: string) => void;
  onUpdateText: (id: string, text: string) => void;
}

export function BookmarkBar({
  bookmarks,
  currentFormattedTime,
  onAdd,
  onRemove,
  onUpdateText,
}: Props) {
  const [noteText, setNoteText] = useState("");

  function handleQuickAdd(kind: BookmarkKind) {
    onAdd(kind, noteText.trim());
    setNoteText("");
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!noteText.trim()) {
      onAdd("highlight", "");
      return;
    }
    onAdd("note", noteText.trim());
    setNoteText("");
  }

  return (
    <div className="bookmark-bar" aria-label="Canlı yer imleri">
      <div className="bookmark-bar-header">
        <span className="bookmark-bar-title">Canlı Yer İmi</span>
        <span className="bookmark-current-time">{currentFormattedTime}</span>
      </div>

      <div className="bookmark-quick-btns">
        {QUICK_KINDS.map((q) => (
          <button
            key={q.kind}
            type="button"
            className="bookmark-quick-btn"
            onClick={() => handleQuickAdd(q.kind)}
            title={`${currentFormattedTime} anına ${q.label} yer imi ekle`}
          >
            <span aria-hidden="true">{q.emoji}</span>
            <span>{q.label}</span>
          </button>
        ))}
      </div>

      <form className="bookmark-input-row" onSubmit={handleSubmit}>
        <input
          type="text"
          value={noteText}
          onChange={(e) => setNoteText(e.target.value)}
          placeholder="Hızlı not yaz ve Enter'a bas..."
          className="bookmark-input"
          aria-label="Hızlı toplantı notu"
        />
        <button type="submit" className="bookmark-add-btn">
          Ekle
        </button>
      </form>

      {bookmarks.length > 0 && (
        <ul className="bookmark-list" aria-label="Eklenen yer imleri">
          {bookmarks.map((bm) => (
            <li key={bm.id} className="bookmark-item">
              <span className="bookmark-time">{bm.formattedTime}</span>
              <span className="bookmark-kind" aria-hidden="true">
                {KIND_EMOJI[bm.kind] ?? "📝"}
              </span>
              <input
                type="text"
                value={bm.text}
                onChange={(e) => onUpdateText(bm.id, e.target.value)}
                placeholder="Not ekle..."
                className="bookmark-item-input"
                aria-label={`${bm.formattedTime} yer imi notu`}
              />
              <button
                type="button"
                className="bookmark-remove-btn"
                onClick={() => onRemove(bm.id)}
                aria-label="Yer imini sil"
              >
                ✕
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
