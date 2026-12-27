/**
 * Pure Markdown parser, Obsidian callout detector, GFM table parser,
 * and interactive task-list checkbox mutator (zero external dependencies).
 */

export interface CalloutStyle {
  emoji: string;
  className: string;
  defaultTitle: string;
}

export const CALLOUT_STYLES: Record<string, CalloutStyle> = {
  abstract: { emoji: "📝", className: "callout-abstract", defaultTitle: "Özet" },
  summary: { emoji: "📝", className: "callout-abstract", defaultTitle: "Özet" },
  check: { emoji: "✅", className: "callout-success", defaultTitle: "Kararlar" },
  success: { emoji: "✅", className: "callout-success", defaultTitle: "Önemli Kararlar" },
  todo: { emoji: "📋", className: "callout-todo", defaultTitle: "Aksiyon Maddeleri" },
  question: { emoji: "❓", className: "callout-question", defaultTitle: "Açık Sorular" },
  tip: { emoji: "💡", className: "callout-tip", defaultTitle: "Sonraki Adımlar" },
  note: { emoji: "📌", className: "callout-note", defaultTitle: "Not" },
  warning: { emoji: "⚠️", className: "callout-warning", defaultTitle: "Uyarı" },
  danger: { emoji: "🔴", className: "callout-danger", defaultTitle: "Dikkat" },
};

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

export function parseMarkdownBlocks(body: string): MarkdownBlock[] {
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
      const title = calloutMatch[2].trim() || style.defaultTitle;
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
