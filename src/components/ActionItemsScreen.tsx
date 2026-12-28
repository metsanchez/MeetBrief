import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  CheckSquare,
  Search,
  X,
  Copy,
  Check,
  Calendar,
  User,
  ArrowUpRight,
  ListChecks,
} from "lucide-react";
import {
  formatOpenActionItemsMarkdown,
  loadAllActionItems,
  toggleGlobalActionItem,
} from "../services/actionItems";
import type { GlobalActionItem } from "../types";
import "../styles/actions.css";

type ActionFilter = "open" | "completed" | "all";

interface Props {
  notesDir: string;
  onOpenNote: (notePath: string) => void;
  onCountChange?: (openCount: number) => void;
  onNotify?: (message: string, tone?: "info" | "success" | "error") => void;
}

export function ActionItemsScreen({
  notesDir,
  onOpenNote,
  onCountChange,
  onNotify,
}: Props) {
  const [items, setItems] = useState<GlobalActionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<ActionFilter>("open");
  const [search, setSearch] = useState("");
  const [copied, setCopied] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [pendingPaths, setPendingPaths] = useState<Set<string>>(() => new Set());
  const copyTimerRef = useRef<number | null>(null);
  const onCountChangeRef = useRef(onCountChange);

  useEffect(() => {
    onCountChangeRef.current = onCountChange;
  }, [onCountChange]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const loadItems = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const loaded = await loadAllActionItems(notesDir);
      setItems(loaded);
      const openCount = loaded.filter((item) => !item.checked).length;
      onCountChangeRef.current?.(openCount);
    } catch {
      setItems([]);
      setErrorMsg("Görevler yüklenirken bir hata oluştu.");
      onCountChangeRef.current?.(0);
    } finally {
      setLoading(false);
    }
  }, [notesDir]);

  useEffect(() => {
    void loadItems();
  }, [loadItems]);

  const stats = useMemo(() => {
    const total = items.length;
    const completed = items.filter((item) => item.checked).length;
    const open = total - completed;
    const percent = total > 0 ? Math.round((completed / total) * 100) : 0;
    return { total, completed, open, percent };
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (filter === "open" && item.checked) return false;
      if (filter === "completed" && !item.checked) return false;
      if (!q) return true;
      return (
        item.task.toLowerCase().includes(q) ||
        item.text.toLowerCase().includes(q) ||
        (item.assignee?.toLowerCase().includes(q) ?? false) ||
        (item.deadline?.toLowerCase().includes(q) ?? false) ||
        item.noteTitle.toLowerCase().includes(q) ||
        item.noteDate.toLowerCase().includes(q)
      );
    });
  }, [items, filter, search]);

  const handleToggle = useCallback(
    async (item: GlobalActionItem) => {
      if (pendingPaths.has(item.notePath)) return;

      setErrorMsg(null);
      setPendingPaths((prev) => {
        const next = new Set(prev);
        next.add(item.notePath);
        return next;
      });

      const optimisticChecked = !item.checked;
      setItems((prev) => {
        const next = prev.map((entry) =>
          entry.id === item.id ? { ...entry, checked: optimisticChecked } : entry
        );
        onCountChangeRef.current?.(next.filter((e) => !e.checked).length);
        return next;
      });

      try {
        const actualChecked = await toggleGlobalActionItem(item);
        if (actualChecked !== optimisticChecked) {
          setItems((prev) => {
            const next = prev.map((entry) =>
              entry.id === item.id ? { ...entry, checked: actualChecked } : entry
            );
            onCountChangeRef.current?.(next.filter((e) => !e.checked).length);
            return next;
          });
        }
      } catch {
        // Revert optimistic update on failure
        setItems((prev) => {
          const next = prev.map((entry) =>
            entry.id === item.id ? { ...entry, checked: item.checked } : entry
          );
          onCountChangeRef.current?.(next.filter((e) => !e.checked).length);
          return next;
        });
        setErrorMsg("Görev durumu kaynak nota kaydedilemedi.");
      } finally {
        setPendingPaths((prev) => {
          const next = new Set(prev);
          next.delete(item.notePath);
          return next;
        });
      }
    },
    [pendingPaths]
  );

  const handleCopyOpen = useCallback(async () => {
    const markdown = formatOpenActionItemsMarkdown(items);
    if (!markdown) return;
    try {
      await navigator.clipboard.writeText(markdown);
      setCopied(true);
      onNotify?.("Açık görevler panoya kopyalandı", "success");
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopied(false);
        copyTimerRef.current = null;
      }, 2000);
    } catch {
      setErrorMsg("Panoya kopyalanamadı.");
      onNotify?.("Panoya kopyalanamadı.", "error");
    }
  }, [items, onNotify]);

  const filterOptions: Array<{ key: ActionFilter; label: string; count: number }> = [
    { key: "open", label: "Açık", count: stats.open },
    { key: "completed", label: "Tamamlanan", count: stats.completed },
    { key: "all", label: "Tümü", count: stats.total },
  ];

  const emptyMessage = (() => {
    if (search.trim()) {
      return {
        title: "Aramayla eşleşen görev bulunamadı",
        desc: "Farklı bir anahtar kelime deneyin veya filtreyi değiştirin.",
      };
    }
    if (stats.total === 0) {
      return {
        title: "Henüz aksiyon maddesi yok",
        desc: "Toplantı notlarındaki onay kutuları burada otomatik olarak toplanır.",
      };
    }
    if (filter === "open") {
      return {
        title: "Tüm görevler tamamlandı",
        desc: "Açık aksiyon maddesi kalmadı. Tamamlananları inceleyebilirsiniz.",
      };
    }
    if (filter === "completed") {
      return {
        title: "Henüz tamamlanan görev yok",
        desc: "Açık görevleri işaretlediğinizde burada listelenir.",
      };
    }
    return {
      title: "Gösterilecek görev yok",
      desc: "Seçili filtreye uygun aksiyon maddesi bulunamadı.",
    };
  })();

  return (
    <section className="screen actions-screen" aria-label="Aksiyon maddeleri">
      <header className="actions-header">
        <div className="actions-header-top">
          <div className="actions-title-group">
            <h1 className="actions-title">Görevler</h1>
            <p className="actions-subtitle">
              Tüm toplantı notlarından toplanan aksiyon maddeleri
            </p>
          </div>

          <button
            type="button"
            className={`actions-copy-btn${copied ? " is-copied" : ""}`}
            onClick={() => void handleCopyOpen()}
            disabled={stats.open === 0}
          >
            {copied ? (
              <>
                <Check size={15} strokeWidth={1.75} aria-hidden="true" />
                <span>Kopyalandı</span>
              </>
            ) : (
              <>
                <Copy size={15} strokeWidth={1.75} aria-hidden="true" />
                <span>Açık Görevleri Kopyala</span>
              </>
            )}
          </button>
        </div>

        <div className="actions-stats" aria-label="Görev özeti">
          <div className="actions-stat">
            <span className="actions-stat-value is-open">{stats.open}</span>
            <span className="actions-stat-label">Açık</span>
          </div>
          <div className="actions-stat">
            <span className="actions-stat-value is-completed">
              {stats.completed}
            </span>
            <span className="actions-stat-label">Tamamlanan</span>
          </div>
          <div className="actions-stat">
            <span className="actions-stat-value">{stats.total}</span>
            <span className="actions-stat-label">Toplam</span>
          </div>
        </div>

        <div className="actions-progress">
          <div className="actions-progress-meta">
            <span>İlerleme</span>
            <span className="actions-progress-percent">%{stats.percent}</span>
          </div>
          <div
            className="actions-progress-track"
            role="progressbar"
            aria-label="Tamamlanma oranı"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={stats.percent}
          >
            <div
              className="actions-progress-fill"
              style={{ width: `${stats.percent}%` }}
            />
          </div>
        </div>
      </header>

      <div className="actions-toolbar">
        <div
          className="actions-filters"
          role="group"
          aria-label="Görev filtresi"
        >
          {filterOptions.map((opt) => (
            <button
              key={opt.key}
              type="button"
              className={`actions-filter-pill${
                filter === opt.key ? " is-active" : ""
              }`}
              aria-pressed={filter === opt.key}
              onClick={() => setFilter(opt.key)}
            >
              <span>{opt.label}</span>
              <span className="actions-filter-count">{opt.count}</span>
            </button>
          ))}
        </div>

        <div className="actions-search">
          <span className="actions-search-icon" aria-hidden="true">
            <Search size={15} strokeWidth={1.75} />
          </span>
          <input
            type="text"
            className="actions-search-input"
            placeholder="Görev, kişi veya toplantı ara..."
            aria-label="Görev ara"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {search && (
            <button
              type="button"
              className="actions-search-clear"
              onClick={() => setSearch("")}
              aria-label="Aramayı temizle"
            >
              <X size={14} strokeWidth={1.75} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {errorMsg && (
        <div className="actions-error" role="alert">
          {errorMsg}
        </div>
      )}

      {loading ? (
        <div className="actions-loading" aria-live="polite">
          Görevler yükleniyor...
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="actions-empty">
          <span className="actions-empty-icon" aria-hidden="true">
            {filter === "open" && stats.total > 0 && !search.trim() ? (
              <ListChecks size={28} strokeWidth={1.75} />
            ) : (
              <CheckSquare size={28} strokeWidth={1.75} />
            )}
          </span>
          <h2>{emptyMessage.title}</h2>
          <p>{emptyMessage.desc}</p>
          {filter === "open" && stats.completed > 0 && !search.trim() && (
            <button
              type="button"
              className="actions-empty-btn"
              onClick={() => setFilter("completed")}
            >
              Tamamlananları göster
            </button>
          )}
          {search.trim() && (
            <button
              type="button"
              className="actions-empty-btn"
              onClick={() => setSearch("")}
            >
              Aramayı temizle
            </button>
          )}
        </div>
      ) : (
        <ul className="actions-list">
          {filteredItems.map((item) => {
            const isPending = pendingPaths.has(item.notePath);
            return (
              <li
                key={item.id}
                className={`action-row${item.checked ? " is-checked" : ""}${
                  isPending ? " is-pending" : ""
                }`}
              >
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={item.checked}
                  aria-label={
                    item.checked
                      ? `"${item.task}" görevini açık olarak işaretle`
                      : `"${item.task}" görevini tamamlandı olarak işaretle`
                  }
                  className={`action-checkbox${item.checked ? " is-checked" : ""}`}
                  disabled={isPending}
                  onClick={() => void handleToggle(item)}
                >
                  {item.checked && (
                    <Check size={13} strokeWidth={2.5} aria-hidden="true" />
                  )}
                </button>

                <div className="action-row-body">
                  <div className="action-row-text">{item.task}</div>

                  <div className="action-row-meta">
                    {item.assignee && (
                      <span className="action-meta-chip assignee">
                        <User size={12} strokeWidth={1.75} aria-hidden="true" />
                        <span>{item.assignee}</span>
                      </span>
                    )}
                    {item.deadline && (
                      <span className="action-meta-chip deadline">
                        <Calendar
                          size={12}
                          strokeWidth={1.75}
                          aria-hidden="true"
                        />
                        <span>{item.deadline}</span>
                      </span>
                    )}
                    <button
                      type="button"
                      className="action-source-chip"
                      onClick={() => onOpenNote(item.notePath)}
                      aria-label={`${item.noteTitle} notunu aç`}
                      title={`${item.noteTitle} (${item.noteDate})`}
                    >
                      <span className="action-source-title">
                        {item.noteTitle}
                      </span>
                      {item.noteDate && (
                        <span className="action-source-date">
                          {item.noteDate}
                        </span>
                      )}
                      <ArrowUpRight
                        size={12}
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
