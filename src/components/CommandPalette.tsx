import { useState, useEffect, useMemo, useRef } from "react";
import {
  Search,
  Mic,
  Square,
  Pause,
  MicOff,
  FileText,
  SlidersHorizontal,
  Sun,
  Moon,
  Loader2,
  CornerDownLeft,
  CheckSquare,
  Wand2,
  Upload,
} from "lucide-react";
import { StorageService } from "../services/storage";
import { isMacPlatform } from "../utils/path";
import type { SavedNote, ThemeMode } from "../types";

export interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  isRecording: boolean;
  isProcessing: boolean;
  theme: ThemeMode;
  notesDir: string;
  onNavigate: (
    screen: "recording" | "processing" | "notes" | "actions" | "settings"
  ) => void;
  onSelectNote: (note: SavedNote) => void;
  onToggleRecording: () => void;
  onTogglePause: () => void;
  onToggleMicMute: () => void;
  onToggleTheme: () => void;
  onOpenActions?: () => void;
  onOpenOnboarding?: () => void;
  onImportAudio?: () => void;
}

interface PaletteItem {
  id: string;
  group: "actions" | "notes";
  label: string;
  subtitle?: string;
  shortcut?: string;
  icon:
    | "mic"
    | "stop"
    | "pause"
    | "mic-off"
    | "notes"
    | "actions"
    | "settings"
    | "sun"
    | "moon"
    | "processing"
    | "note"
    | "onboarding"
    | "upload";
  keywords?: string;
  onExecute: () => void;
}

function normalizeQuery(value: string): string {
  return value.toLocaleLowerCase("tr").trim();
}

export function CommandPalette({
  open,
  onClose,
  isRecording,
  isProcessing,
  theme,
  notesDir,
  onNavigate,
  onSelectNote,
  onToggleRecording,
  onTogglePause,
  onToggleMicMute,
  onToggleTheme,
  onOpenActions,
  onOpenOnboarding,
  onImportAudio,
}: CommandPaletteProps) {
  const [query, setQuery] = useState("");
  const [notes, setNotes] = useState<SavedNote[]>([]);
  const [loadingNotes, setLoadingNotes] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);

  const inputRef = useRef<HTMLInputElement>(null);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const isMac = isMacPlatform();

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setActiveIndex(0);

    const rafId = requestAnimationFrame(() => {
      inputRef.current?.focus();
    });

    if (!notesDir) {
      setNotes([]);
      setLoadingNotes(false);
      return () => cancelAnimationFrame(rafId);
    }

    let cancelled = false;
    setLoadingNotes(true);
    StorageService.listNotes(notesDir)
      .then((loaded) => {
        if (!cancelled) {
          setNotes(loaded);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setNotes([]);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoadingNotes(false);
        }
      });

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
    };
  }, [open, notesDir]);

  const actions = useMemo<PaletteItem[]>(() => {
    const items: PaletteItem[] = [];

    if (!isProcessing) {
      items.push({
        id: "action-toggle-recording",
        group: "actions",
        label: isRecording ? "Kaydı durdur" : "Kaydı başlat",
        shortcut: isMac ? "⌘⇧R" : "Ctrl+Shift+R",
        icon: isRecording ? "stop" : "mic",
        keywords: "kayit record start stop baslat durdur",
        onExecute: () => {
          onToggleRecording();
          if (!isRecording) {
            onNavigate("recording");
          }
        },
      });
    }

    if (isRecording) {
      items.push({
        id: "action-toggle-pause",
        group: "actions",
        label: "Duraklat / Devam et",
        shortcut: isMac ? "⌘⇧P" : "Ctrl+Shift+P",
        icon: "pause",
        keywords: "duraklat pause resume devam",
        onExecute: onTogglePause,
      });
      items.push({
        id: "action-toggle-mic",
        group: "actions",
        label: "Mikrofonu kapat / aç",
        shortcut: isMac ? "⌘⇧M" : "Ctrl+Shift+M",
        icon: "mic-off",
        keywords: "mikrofon mute mic sessiz",
        onExecute: onToggleMicMute,
      });
    }

    items.push({
      id: "action-nav-capture",
      group: "actions",
      label: isProcessing ? "İşlem ekranına git" : "Kayıt ekranına git",
      icon: isProcessing ? "processing" : "mic",
      keywords: isProcessing ? "isleniyor processing" : "kayit recording ana sayfa",
      onExecute: () => onNavigate(isProcessing ? "processing" : "recording"),
    });

    items.push({
      id: "action-nav-notes",
      group: "actions",
      label: "Notlar'a git",
      icon: "notes",
      keywords: "notlar notes arsiv liste",
      onExecute: () => onNavigate("notes"),
    });

    if (onOpenActions) {
      items.push({
        id: "action-nav-actions",
        group: "actions",
        label: "Görevler'e Git",
        icon: "actions",
        keywords: "gorevler actions tasks aksiyon yapilacaklar",
        onExecute: onOpenActions,
      });
    }

    if (onImportAudio) {
      items.push({
        id: "action-import-audio",
        group: "actions",
        label: "Ses Dosyası İçe Aktar",
        icon: "upload",
        keywords: "ses dosya ice aktar import audio upload wav mp3 m4a",
        onExecute: onImportAudio,
      });
    }

    if (onOpenOnboarding) {
      items.push({
        id: "action-open-onboarding",
        group: "actions",
        label: "Kurulum Sihirbazı",
        icon: "onboarding",
        keywords: "kurulum sihirbaz onboarding wizard api baslangic",
        onExecute: onOpenOnboarding,
      });
    }

    items.push({
      id: "action-nav-settings",
      group: "actions",
      label: "Ayarlar'a git",
      icon: "settings",
      keywords: "ayarlar settings api saglayici provider",
      onExecute: () => onNavigate("settings"),
    });

    items.push({
      id: "action-toggle-theme",
      group: "actions",
      label: theme === "dark" ? "Açık temaya geç" : "Koyu temaya geç",
      icon: theme === "dark" ? "sun" : "moon",
      keywords: "tema theme dark light koyu acik gorunum",
      onExecute: onToggleTheme,
    });

    return items;
  }, [
    isMac,
    isProcessing,
    isRecording,
    onImportAudio,
    onNavigate,
    onOpenActions,
    onOpenOnboarding,
    onToggleMicMute,
    onTogglePause,
    onToggleRecording,
    onToggleTheme,
    theme,
  ]);

  const { filteredActions, filteredNotes, flatItems } = useMemo(() => {
    const q = normalizeQuery(query);

    const matchedActions = q
      ? actions.filter((item) => {
          const haystack = normalizeQuery(`${item.label} ${item.keywords ?? ""}`);
          return haystack.includes(q);
        })
      : actions;

    const noteSource = q
      ? notes.filter((n) => {
          const haystack = normalizeQuery(
            `${n.title} ${n.date} ${(n.tags ?? []).join(" ")}`
          );
          return haystack.includes(q);
        })
      : notes;

    const matchedNotes: PaletteItem[] = noteSource
      .slice(0, q ? 10 : 6)
      .map((note) => ({
        id: `note-${note.path}`,
        group: "notes",
        label: note.title,
        subtitle: note.date,
        icon: "note",
        onExecute: () => onSelectNote(note),
      }));

    return {
      filteredActions: matchedActions,
      filteredNotes: matchedNotes,
      flatItems: [...matchedActions, ...matchedNotes],
    };
  }, [actions, notes, onSelectNote, query]);

  useEffect(() => {
    if (activeIndex >= flatItems.length) {
      setActiveIndex(0);
    }
  }, [activeIndex, flatItems.length]);

  useEffect(() => {
    const activeEl = itemRefs.current[activeIndex];
    if (activeEl && typeof activeEl.scrollIntoView === "function") {
      activeEl.scrollIntoView({ block: "nearest" });
    }
  }, [activeIndex, open]);

  if (!open) return null;

  function renderIcon(icon: PaletteItem["icon"]) {
    switch (icon) {
      case "mic":
        return <Mic size={15} strokeWidth={1.75} />;
      case "stop":
        return <Square size={14} strokeWidth={1.75} />;
      case "pause":
        return <Pause size={15} strokeWidth={1.75} />;
      case "mic-off":
        return <MicOff size={15} strokeWidth={1.75} />;
      case "notes":
        return <FileText size={15} strokeWidth={1.75} />;
      case "actions":
        return <CheckSquare size={15} strokeWidth={1.75} />;
      case "upload":
        return <Upload size={15} strokeWidth={1.75} />;
      case "onboarding":
        return <Wand2 size={15} strokeWidth={1.75} />;
      case "settings":
        return <SlidersHorizontal size={15} strokeWidth={1.75} />;
      case "sun":
        return <Sun size={15} strokeWidth={1.75} />;
      case "moon":
        return <Moon size={15} strokeWidth={1.75} />;
      case "processing":
        return <Loader2 size={15} strokeWidth={1.75} className="nav-spin" />;
      case "note":
        return <FileText size={15} strokeWidth={1.75} />;
    }
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Escape") {
      e.preventDefault();
      onClose();
      return;
    }

    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (flatItems.length === 0) return;
      setActiveIndex((prev) => (prev + 1) % flatItems.length);
      return;
    }

    if (e.key === "ArrowUp") {
      e.preventDefault();
      if (flatItems.length === 0) return;
      setActiveIndex((prev) => (prev - 1 + flatItems.length) % flatItems.length);
      return;
    }

    if (e.key === "Enter") {
      e.preventDefault();
      const target = flatItems[activeIndex];
      if (target) {
        target.onExecute();
        onClose();
      }
    }
  }

  let runningIndex = -1;

  return (
    <div
      className="cmd-overlay"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        className="cmd-dialog"
        role="dialog"
        aria-modal="true"
        aria-label="Komut paleti"
        onKeyDown={handleKeyDown}
      >
        <div className="cmd-search-row">
          <Search
            size={16}
            strokeWidth={1.75}
            className="cmd-search-icon"
            aria-hidden="true"
          />
          <input
            ref={inputRef}
            type="text"
            className="cmd-input"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            placeholder="Eylem veya not ara..."
            aria-label="Komut veya not ara"
            autoComplete="off"
            spellCheck={false}
          />
          <kbd className="cmd-esc-hint">Esc</kbd>
        </div>

        <div className="cmd-list" role="listbox" aria-label="Sonuçlar">
          {filteredActions.length > 0 && (
            <div className="cmd-group">
              <div className="cmd-group-label">Eylemler</div>
              {filteredActions.map((item) => {
                runningIndex += 1;
                const idx = runningIndex;
                const isActive = idx === activeIndex;
                return (
                  <button
                    key={item.id}
                    ref={(el) => {
                      itemRefs.current[idx] = el;
                    }}
                    type="button"
                    role="option"
                    aria-selected={isActive}
                    className={`cmd-item ${isActive ? "active" : ""}`}
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => {
                      item.onExecute();
                      onClose();
                    }}
                  >
                    <span className="cmd-item-icon" aria-hidden="true">
                      {renderIcon(item.icon)}
                    </span>
                    <span className="cmd-item-label">{item.label}</span>
                    {item.shortcut ? (
                      <kbd className="cmd-item-shortcut">{item.shortcut}</kbd>
                    ) : isActive ? (
                      <CornerDownLeft
                        size={13}
                        strokeWidth={1.75}
                        className="cmd-item-enter"
                        aria-hidden="true"
                      />
                    ) : null}
                  </button>
                );
              })}
            </div>
          )}

          {(filteredNotes.length > 0 || loadingNotes) && (
            <div className="cmd-group">
              <div className="cmd-group-label">
                {loadingNotes ? "Notlar yükleniyor..." : "Son Notlar"}
              </div>
              {filteredNotes.map((item) => {
                runningIndex += 1;
                const idx = runningIndex;
                const isActive = idx === activeIndex;
                return (
                  <button
                    key={item.id}
                    ref={(el) => {
                      itemRefs.current[idx] = el;
                    }}
                    type="button"
                    role="option"
                    aria-selected={isActive}
                    className={`cmd-item ${isActive ? "active" : ""}`}
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => {
                      item.onExecute();
                      onClose();
                    }}
                  >
                    <span className="cmd-item-icon" aria-hidden="true">
                      {renderIcon(item.icon)}
                    </span>
                    <span className="cmd-item-label">{item.label}</span>
                    {item.subtitle && (
                      <span className="cmd-item-meta">{item.subtitle}</span>
                    )}
                  </button>
                );
              })}
            </div>
          )}

          {!loadingNotes && flatItems.length === 0 && (
            <div className="cmd-empty">
              &ldquo;{query}&rdquo; ile eşleşen komut veya not bulunamadı.
            </div>
          )}
        </div>

        <div className="cmd-footer" aria-hidden="true">
          <span className="cmd-footer-hint">
            <kbd>↑</kbd>
            <kbd>↓</kbd> Gezin
          </span>
          <span className="cmd-footer-hint">
            <kbd>Enter</kbd> Çalıştır
          </span>
          <span className="cmd-footer-hint">
            <kbd>Esc</kbd> Kapat
          </span>
        </div>
      </div>
    </div>
  );
}
