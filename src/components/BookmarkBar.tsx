import { useState, type ComponentType } from "react";
import {
  Bookmark,
  CheckCircle2,
  ListTodo,
  HelpCircle,
  StickyNote,
  Plus,
  X,
} from "lucide-react";
import { useI18n } from "../i18n";
import type { BookmarkKind, RecordingBookmark } from "../types";

type IconComponent = ComponentType<{
  size?: number;
  strokeWidth?: number;
  className?: string;
  "aria-hidden"?: boolean;
}>;

const QUICK_KIND_KEYS: Array<{
  kind: "highlight" | "decision" | "action" | "question";
  Icon: IconComponent;
}> = [
  { kind: "highlight", Icon: Bookmark },
  { kind: "decision", Icon: CheckCircle2 },
  { kind: "action", Icon: ListTodo },
  { kind: "question", Icon: HelpCircle },
];

const KIND_ICON: Record<BookmarkKind, IconComponent> = {
  highlight: Bookmark,
  decision: CheckCircle2,
  action: ListTodo,
  question: HelpCircle,
  note: StickyNote,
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
  const { t } = useI18n();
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
    <div className="bookmark-bar" aria-label={t.bookmarks.barAria}>
      <div className="bookmark-bar-header">
        <div className="bookmark-bar-title-group">
          <StickyNote
            size={15}
            strokeWidth={1.75}
            className="bookmark-bar-title-icon"
            aria-hidden={true}
          />
          <span className="bookmark-bar-title">{t.bookmarks.title}</span>
        </div>
        <span className="bookmark-current-time">{currentFormattedTime}</span>
      </div>

      <div className="bookmark-quick-btns">
        {QUICK_KIND_KEYS.map(({ kind, Icon }) => {
          const label = t.bookmarks.kinds[kind];
          return (
            <button
              key={kind}
              type="button"
              className={`bookmark-quick-btn bookmark-quick-${kind}`}
              onClick={() => handleQuickAdd(kind)}
              title={t.bookmarks.addKindTitle(currentFormattedTime, label)}
            >
              <Icon
                size={14}
                strokeWidth={1.75}
                className="bookmark-tag-icon"
                aria-hidden={true}
              />
              <span>{label}</span>
            </button>
          );
        })}
      </div>

      <form className="bookmark-input-row" onSubmit={handleSubmit}>
        <input
          type="text"
          value={noteText}
          onChange={(e) => setNoteText(e.target.value)}
          placeholder={t.bookmarks.inputPlaceholder}
          className="bookmark-input"
          aria-label={t.bookmarks.inputAria}
        />
        <button type="submit" className="bookmark-add-btn">
          <Plus size={14} strokeWidth={1.75} aria-hidden={true} />
          <span>{t.bookmarks.addBtn}</span>
        </button>
      </form>

      {bookmarks.length > 0 && (
        <ul className="bookmark-list" aria-label={t.bookmarks.listAria}>
          {bookmarks.map((bm) => {
            const KindIcon = KIND_ICON[bm.kind] ?? StickyNote;
            return (
              <li key={bm.id} className="bookmark-item">
                <span className="bookmark-time">{bm.formattedTime}</span>
                <span
                  className={`bookmark-kind bookmark-kind-${bm.kind}`}
                  aria-hidden="true"
                >
                  <KindIcon size={14} strokeWidth={1.75} aria-hidden={true} />
                </span>
                <input
                  type="text"
                  value={bm.text}
                  onChange={(e) => onUpdateText(bm.id, e.target.value)}
                  placeholder={t.bookmarks.itemPlaceholder}
                  className="bookmark-item-input"
                  aria-label={t.bookmarks.itemNoteAria(bm.formattedTime)}
                />
                <button
                  type="button"
                  className="bookmark-remove-btn"
                  onClick={() => onRemove(bm.id)}
                  aria-label={t.bookmarks.removeAria}
                >
                  <X size={14} strokeWidth={1.75} aria-hidden={true} />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
