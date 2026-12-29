/**
 * Pure Markdown parser, Obsidian callout detector, GFM table parser,
 * frontmatter metadata extractor, URL sanitizer, and interactive task-list
 * checkbox mutator (zero external dependencies).
 */

export type MarkdownUiLanguage = "en" | "tr";

export function detectMeetingLanguage(text: string): "en" | "tr" {
  const sample = text.trim();
  if (!sample) return "tr";

  const turkishChars = sample.match(/[ğüşıöçĞÜŞİÖÇ]/g)?.length ?? 0;
  const englishHits =
    sample.match(
      /\b(the|and|with|for|that|from|this|will|team|meeting|summary|decision|ship|friday|plan|release|should|keep)\b/gi
    )?.length ?? 0;
  const turkishHits =
    sample.match(
      /\b(ve|ile|bir|için|icin|olarak|karar|toplantı|toplanti|görev|gorev|ekip|haftalık|haftalik)\b/gi
    )?.length ?? 0;

  if (turkishHits >= 2 && turkishHits >= englishHits) return "tr";
  if (englishHits >= 1 && turkishHits === 0 && turkishChars <= 2) return "en";
  if (turkishChars >= 3 || turkishHits > englishHits) return "tr";
  if (englishHits > turkishHits) return "en";
  return turkishChars > 0 ? "tr" : "tr";
}

export interface CalloutStyle {
  emoji: string;
  className: string;
  defaultTitle: string;
  defaultTitleEn: string;
}

export const CALLOUT_STYLES: Record<string, CalloutStyle> = {
  abstract: {
    emoji: "📝",
    className: "callout-abstract",
    defaultTitle: "Özet",
    defaultTitleEn: "Executive Summary",
  },
  summary: {
    emoji: "📝",
    className: "callout-abstract",
    defaultTitle: "Özet",
    defaultTitleEn: "Summary",
  },
  check: {
    emoji: "✅",
    className: "callout-success",
    defaultTitle: "Kararlar",
    defaultTitleEn: "Decisions",
  },
  success: {
    emoji: "✅",
    className: "callout-success",
    defaultTitle: "Önemli Kararlar",
    defaultTitleEn: "Key Decisions",
  },
  todo: {
    emoji: "📋",
    className: "callout-todo",
    defaultTitle: "Görevler",
    defaultTitleEn: "Action Items",
  },
  question: {
    emoji: "❓",
    className: "callout-question",
    defaultTitle: "Açık Sorular",
    defaultTitleEn: "Open Questions",
  },
  tip: {
    emoji: "💡",
    className: "callout-tip",
    defaultTitle: "Sonraki Adımlar",
    defaultTitleEn: "Next Steps",
  },
  note: {
    emoji: "📌",
    className: "callout-note",
    defaultTitle: "Not",
    defaultTitleEn: "Note",
  },
  warning: {
    emoji: "⚠️",
    className: "callout-warning",
    defaultTitle: "Uyarı",
    defaultTitleEn: "Warning",
  },
  danger: {
    emoji: "🔴",
    className: "callout-danger",
    defaultTitle: "Dikkat",
    defaultTitleEn: "Caution",
  },
};

export function getCalloutDefaultTitle(
  calloutType: string,
  lang: MarkdownUiLanguage = "tr"
): string {
  const style = CALLOUT_STYLES[calloutType.toLowerCase()] ?? CALLOUT_STYLES.note;
  return lang === "en" ? style.defaultTitleEn : style.defaultTitle;
}

export type MarkdownBlock =
  | {
      type: "callout";
      calloutType: string;
      title: string;
      emoji: string;
      className: string;
      content: string;
    }
  | {
      type: "table";
      headers: string[];
      alignments: Array<"left" | "center" | "right">;
      rows: string[][];
    }
  | {
      type: "markdown";
      content: string;
    };

export interface NoteFrontmatterMeta {
  title?: string;
  date?: string;
  duration?: string;
  type?: string;
  language?: string;
  tags: string[];
  participants: string[];
  pinned: boolean;
}

export function sanitizeUrl(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  if (
    trimmed.startsWith("#") ||
    trimmed.startsWith("/") ||
    trimmed.startsWith("./") ||
    trimmed.startsWith("../")
  ) {
    return trimmed;
  }
  const normalized = trimmed.replace(/[\u0000-\u0020]+/g, "");
  if (/^(https?:|mailto:)/i.test(normalized)) {
    return trimmed;
  }
  return null;
}

export function stripFrontmatter(raw: string): {
  frontmatter: string;
  body: string;
} {
  const match = raw.match(/^(---\r?\n[\s\S]*?\r?\n---(?:\r?\n)*)/);
  if (!match) {
    return { frontmatter: "", body: raw };
  }
  return {
    frontmatter: match[1],
    body: raw.slice(match[1].length),
  };
}

function unquoteYaml(val: string): string {
  const trimmed = val.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1).replace(/\\"/g, '"');
  }
  return trimmed;
}

export function parseFrontmatterMetadata(raw: string): NoteFrontmatterMeta {
  const { frontmatter, body } = stripFrontmatter(raw);
  const meta: NoteFrontmatterMeta = {
    tags: [],
    participants: [],
    pinned: false,
  };

  if (frontmatter) {
    const inner = frontmatter
      .replace(/^---\r?\n/, "")
      .replace(/\r?\n---(?:\r?\n)*$/, "");
    for (const line of inner.split(/\r?\n/)) {
      const m = line.match(/^([a-zA-Z0-9_-]+):\s*(.*)$/);
      if (!m) continue;
      const key = m[1].toLowerCase();
      const val = m[2].trim();
      if (key === "tags") {
        const listMatch = val.match(/^\[(.*)\]$/);
        if (listMatch) {
          meta.tags = listMatch[1]
            .split(",")
            .map((t) => unquoteYaml(t))
            .filter(Boolean);
        }
      } else if (key === "participants") {
        const listMatch = val.match(/^\[(.*)\]$/);
        if (listMatch) {
          meta.participants = listMatch[1]
            .split(",")
            .map((p) => unquoteYaml(p))
            .filter(Boolean);
        }
      } else if (key === "pinned") {
        meta.pinned = /^true$/i.test(val);
      } else if (key === "date" && val) {
        meta.date = unquoteYaml(val);
      } else if (key === "duration" && val) {
        meta.duration = unquoteYaml(val);
      } else if (key === "type" && val) {
        meta.type = unquoteYaml(val);
      } else if (key === "title" && val) {
        meta.title = unquoteYaml(val);
      } else if (key === "language" && val) {
        meta.language = unquoteYaml(val);
      }
    }
  }

  // Fallback extraction from generated note header lines when frontmatter omits fields
  const headerSlice = body.slice(0, 800);
  if (!meta.duration) {
    const durMatch = headerSlice.match(
      /\*\*(?:Süre|Duration):\*\*\s*([^·\n]+)/i
    );
    if (durMatch) {
      meta.duration = durMatch[1].trim();
    }
  }
  if (!meta.date) {
    const dateMatch = headerSlice.match(
      /\*\*(?:Tarih|Date):\*\*\s*([^·\n]+)/i
    );
    if (dateMatch) {
      meta.date = dateMatch[1].trim();
    }
  }
  if (meta.participants.length === 0) {
    const partMatch = headerSlice.match(
      /\*\*(?:Katılımcılar|Participants):\*\*\s*([^\n]+)/i
    );
    if (partMatch) {
      meta.participants = partMatch[1]
        .split(",")
        .map((p) => p.trim())
        .filter(Boolean);
    }
  }

  return meta;
}

const FENCE_RE = /^\s*(```|~~~)/;
const TASK_LINE_RE = /^(\s*(?:>\s*)*[-*+]\s+\[)([ xX])(\]\s+.*)$/;
const CALLOUT_HEADER_RE = /^>\s*\[!([\w-]+)\][+-]?\s*(.*)$/;
const TABLE_SEP_RE = /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?\s*$/;

function isTableRowLine(line: string): boolean {
  const trimmed = line.trim();
  return trimmed.includes("|") && !trimmed.startsWith(">");
}

function splitTableCells(line: string): string[] {
  let trimmed = line.trim();
  if (trimmed.startsWith("|")) trimmed = trimmed.slice(1);
  if (trimmed.endsWith("|")) trimmed = trimmed.slice(0, -1);

  const cells: string[] = [];
  let current = "";
  let escaped = false;
  for (const ch of trimmed) {
    if (escaped) {
      current += ch;
      escaped = false;
    } else if (ch === "\\") {
      escaped = true;
    } else if (ch === "|") {
      cells.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

function parseAlignments(separatorLine: string): Array<"left" | "center" | "right"> {
  return splitTableCells(separatorLine).map((cell) => {
    const startsColon = cell.startsWith(":");
    const endsColon = cell.endsWith(":");
    if (startsColon && endsColon) return "center";
    if (endsColon) return "right";
    return "left";
  });
}

export function countCheckboxes(rawMarkdown: string): {
  total: number;
  checked: number;
} {
  const { body } = stripFrontmatter(rawMarkdown);
  const lines = body.split(/\r?\n/);
  let inFence = false;
  let total = 0;
  let checked = 0;

  for (const line of lines) {
    if (FENCE_RE.test(line)) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;
    const match = line.match(TASK_LINE_RE);
    if (match) {
      total++;
      if (match[2].toLowerCase() === "x") {
        checked++;
      }
    }
  }

  return { total, checked };
}

export function toggleCheckboxInMarkdown(
  rawMarkdown: string,
  targetIndex: number
): string {
  if (targetIndex < 0) return rawMarkdown;
  const { frontmatter, body } = stripFrontmatter(rawMarkdown);
  const hasCrlf = body.includes("\r\n");
  const eol = hasCrlf ? "\r\n" : "\n";
  const lines = body.split(/\r?\n/);

  let inFence = false;
  let currentIndex = 0;
  let changed = false;

  const updated = lines.map((line) => {
    if (FENCE_RE.test(line)) {
      inFence = !inFence;
      return line;
    }
    if (inFence || changed) return line;

    const match = line.match(TASK_LINE_RE);
    if (match) {
      if (currentIndex === targetIndex) {
        const nextMark = match[2].toLowerCase() === "x" ? " " : "x";
        changed = true;
        return `${match[1]}${nextMark}${match[3]}`;
      }
      currentIndex++;
    }
    return line;
  });

  if (!changed) return rawMarkdown;
  return `${frontmatter}${updated.join(eol)}`;
}

export function parseMarkdownBlocks(
  body: string,
  lang: MarkdownUiLanguage = "tr"
): MarkdownBlock[] {
  const lines = body.split(/\r?\n/);
  const blocks: MarkdownBlock[] = [];
  let mdBuffer: string[] = [];
  let inFence = false;

  const flushMd = () => {
    if (mdBuffer.length === 0) return;
    const text = mdBuffer.join("\n").trim();
    if (text) {
      blocks.push({ type: "markdown", content: text });
    }
    mdBuffer = [];
  };

  let i = 0;
  while (i < lines.length) {
    const line = lines[i];

    if (FENCE_RE.test(line)) {
      inFence = !inFence;
      mdBuffer.push(line);
      i++;
      continue;
    }

    if (inFence) {
      mdBuffer.push(line);
      i++;
      continue;
    }

    // Obsidian callout block
    const calloutMatch = line.match(CALLOUT_HEADER_RE);
    if (calloutMatch) {
      flushMd();
      const rawType = calloutMatch[1].toLowerCase();
      const style = CALLOUT_STYLES[rawType] ?? CALLOUT_STYLES.note;
      const defaultTitle = lang === "en" ? style.defaultTitleEn : style.defaultTitle;
      const title = calloutMatch[2].trim() || defaultTitle;
      const contentLines: string[] = [];
      i++;
      while (i < lines.length && /^\s*>/.test(lines[i])) {
        contentLines.push(lines[i].replace(/^\s*>\s?/, ""));
        i++;
      }
      blocks.push({
        type: "callout",
        calloutType: rawType,
        title,
        emoji: style.emoji,
        className: style.className,
        content: contentLines.join("\n").trim(),
      });
      continue;
    }

    // GFM pipe table block
    if (
      i + 1 < lines.length &&
      isTableRowLine(line) &&
      TABLE_SEP_RE.test(lines[i + 1])
    ) {
      flushMd();
      const headers = splitTableCells(line);
      const alignments = parseAlignments(lines[i + 1]);
      const rows: string[][] = [];
      i += 2;
      while (i < lines.length && isTableRowLine(lines[i]) && lines[i].trim() !== "") {
        rows.push(splitTableCells(lines[i]));
        i++;
      }
      blocks.push({
        type: "table",
        headers,
        alignments,
        rows,
      });
      continue;
    }

    mdBuffer.push(line);
    i++;
  }

  flushMd();
  return blocks;
}
