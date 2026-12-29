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
import { useI18n } from "../i18n";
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
  const { t } = useI18n();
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
      setErrorMsg(t.actions.loadError);
      onCountChangeRef.current?.(0);
    } finally {
      setLoading(false);
    }
  }, [notesDir, t.actions.loadError]);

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
        setItems((prev) => {
          const next = prev.map((entry) =>
            entry.id === item.id ? { ...entry, checked: item.checked } : entry
          );
          onCountChangeRef.current?.(next.filter((e) => !e.checked).length);
          return next;
        });
        setErrorMsg(t.actions.saveToggleError);
      } finally {
        setPendingPaths((prev) => {
          const next = new Set(prev);
          next.delete(item.notePath);
          return next;
        });
      }
    },
    [pendingPaths, t.actions.saveToggleError]
  );

  const handleCopyOpen = useCallback(async () => {
    const markdown = formatOpenActionItemsMarkdown(items);
    if (!markdown) return;
    try {
      await navigator.clipboard.writeText(markdown);
      setCopied(true);
      onNotify?.(t.actions.copiedToast, "success");
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopied(false);
        copyTimerRef.current = null;
      }, 2000);
    } catch {
      setErrorMsg(t.actions.copyFailed);
      onNotify?.(t.actions.copyFailed, "error");
    }
  }, [items, onNotify, t.actions.copiedToast, t.actions.copyFailed]);

  const filterOptions: Array<{ key: ActionFilter; label: string; count: number }> = [
    { key: "open", label: t.actions.filterOpen, count: stats.open },
    { key: "completed", label: t.actions.filterCompleted, count: stats.completed },
    { key: "all", label: t.actions.filterAll, count: stats.total },
  ];

  const emptyMessage = (() => {
    if (search.trim()) {
      return {
        title: t.actions.emptySearchTitle,
        desc: t.actions.emptySearchDesc,
      };
    }
    if (stats.total === 0) {
      return {
        title: t.actions.emptyNoItemsTitle,
        desc: t.actions.emptyNoItemsDesc,
      };
    }
    if (filter === "open") {
      return {
        title: t.actions.emptyOpenTitle,
        desc: t.actions.emptyOpenDesc,
      };
    }
    if (filter === "completed") {
      return {
        title: t.actions.emptyCompletedTitle,
        desc: t.actions.emptyCompletedDesc,
      };
    }
    return {
      title: t.actions.emptyDefaultTitle,
      desc: t.actions.emptyDefaultDesc,
    };
  })();

  return (
    <section className="screen actions-screen" aria-label={t.actions.sectionAria}>
      <header className="actions-header">
        <div className="actions-header-top">
          <div className="actions-title-group">
            <h1 className="actions-title">{t.actions.title}</h1>
            <p className="actions-subtitle">{t.actions.subtitle}</p>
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
                <span>{t.actions.copied}</span>
              </>
            ) : (
              <>
                <Copy size={15} strokeWidth={1.75} aria-hidden="true" />
                <span>{t.actions.copyOpen}</span>
              </>
            )}
          </button>
        </div>

        <div className="actions-stats" aria-label={t.actions.summaryAria}>
          <div className="actions-stat">
            <span className="actions-stat-value is-open">{stats.open}</span>
            <span className="actions-stat-label">{t.actions.filterOpen}</span>
          </div>
          <div className="actions-stat">
            <span className="actions-stat-value is-completed">
              {stats.completed}
            </span>
            <span className="actions-stat-label">{t.actions.filterCompleted}</span>
          </div>
          <div className="actions-stat">
            <span className="actions-stat-value">{stats.total}</span>
            <span className="actions-stat-label">{t.actions.statTotal}</span>
          </div>
        </div>

        <div className="actions-progress">
          <div className="actions-progress-meta">
            <span>{t.actions.progressLabel}</span>
            <span className="actions-progress-percent">
              {t.actions.formatPercent(stats.percent)}
            </span>
          </div>
          <div
            className="actions-progress-track"
            role="progressbar"
            aria-label={t.actions.progressAria}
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
          aria-label={t.actions.filterGroupAria}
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
            placeholder={t.actions.searchPlaceholder}
            aria-label={t.actions.searchAria}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {search && (
            <button
              type="button"
              className="actions-search-clear"
              onClick={() => setSearch("")}
              aria-label={t.common.clearSearch}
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
          {t.actions.loading}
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
              {t.actions.showCompleted}
            </button>
          )}
          {search.trim() && (
            <button
              type="button"
              className="actions-empty-btn"
              onClick={() => setSearch("")}
            >
              {t.common.clearSearch}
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
                      ? t.actions.markOpenAria(item.task)
                      : t.actions.markCompletedAria(item.task)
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
                      aria-label={t.actions.openSourceNoteAria(item.noteTitle)}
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
