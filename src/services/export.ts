import {
  parseMarkdownBlocks,
  sanitizeUrl,
  stripFrontmatter,
  type MarkdownUiLanguage,
} from "../utils/markdown";
import { pickSavePath } from "./dialog";

export type ExportLanguage = MarkdownUiLanguage;

export interface ExportOptions {
  language?: ExportLanguage;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function renderInlineHtml(text: string): string {
  // Protect inline code spans first so *, ~, or links inside code aren't transformed
  const codeSpans: string[] = [];
  let working = text.replace(/`([^`]+)`/g, (_m, code: string) => {
    const idx = codeSpans.length;
    codeSpans.push(`<code>${escapeHtml(code)}</code>`);
    return `\uE000CODE${idx}\uE001`;
  });

  // Protect safe markdown links before escaping (supports balanced parens in URLs)
  const linkSpans: string[] = [];
  working = working.replace(
    /\[([^\]]+)\]\(((?:[^()\s]+|\([^()\s]*\))+)\)/g,
    (_m, label: string, url: string) => {
      const idx = linkSpans.length;
      const safe = sanitizeUrl(url);
      if (safe) {
        linkSpans.push(
          `<a href="${escapeHtml(safe)}" target="_blank" rel="noopener noreferrer">${escapeHtml(label)}</a>`
        );
      } else {
        linkSpans.push(escapeHtml(label));
      }
      return `\uE000LINK${idx}\uE001`;
    }
  );

  let html = escapeHtml(working);
  html = html.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  html = html.replace(/~~([^~]+)~~/g, "<del>$1</del>");
  html = html.replace(/\*([^*]+)\*/g, "<em>$1</em>");

  html = html.replace(
    /\uE000LINK(\d+)\uE001/g,
    (_m, i: string) => linkSpans[Number(i)] ?? ""
  );
  html = html.replace(
    /\uE000CODE(\d+)\uE001/g,
    (_m, i: string) => codeSpans[Number(i)] ?? ""
  );
  return html;
}

function markdownFragmentToHtml(md: string): string {
  const lines = md.split(/\r?\n/);
  const out: string[] = [];
  let listType: "ul" | "ol" | "task" | null = null;
  let inCode = false;
  let codeLang = "";
  let codeLines: string[] = [];
  let quoteLines: string[] = [];

  const closeList = () => {
    if (!listType) return;
    out.push(listType === "ol" ? "</ol>" : "</ul>");
    listType = null;
  };

  const closeQuote = () => {
    if (quoteLines.length === 0) return;
    out.push(
      `<blockquote>${quoteLines.map((q) => `<p>${renderInlineHtml(q)}</p>`).join("")}</blockquote>`
    );
    quoteLines = [];
  };

  const openList = (next: "ul" | "ol" | "task") => {
    if (listType === next) return;
    closeList();
    if (next === "ol") out.push("<ol>");
    else if (next === "task") out.push('<ul class="task-list">');
    else out.push("<ul>");
    listType = next;
  };

  for (const rawLine of lines) {
    const fenceMatch = rawLine.trim().match(/^(```|~~~)\s*([\w-]*)\s*$/);
    if (fenceMatch) {
      if (!inCode) {
        closeList();
        closeQuote();
        inCode = true;
        codeLang = fenceMatch[2] || "";
        codeLines = [];
      } else {
        const cls = codeLang ? ` class="language-${escapeHtml(codeLang)}"` : "";
        out.push(`<pre><code${cls}>${escapeHtml(codeLines.join("\n"))}</code></pre>`);
        inCode = false;
        codeLang = "";
        codeLines = [];
      }
      continue;
    }

    if (inCode) {
      codeLines.push(rawLine);
      continue;
    }

    const line = rawLine.trim();
    if (!line) {
      closeList();
      closeQuote();
      continue;
    }

    if (/^---+$/.test(line)) {
      closeList();
      closeQuote();
      out.push("<hr />");
      continue;
    }

    const quoteMatch = line.match(/^>\s?(.*)$/);
    if (quoteMatch) {
      closeList();
      if (quoteMatch[1].trim()) {
        quoteLines.push(quoteMatch[1].trim());
      }
      continue;
    }
    closeQuote();

    const hMatch = line.match(/^(#{1,6})\s+(.*)$/);
    if (hMatch) {
      closeList();
      const level = hMatch[1].length;
      out.push(`<h${level}>${renderInlineHtml(hMatch[2])}</h${level}>`);
      continue;
    }

    const taskMatch = line.match(/^[-*+]\s+\[([ xX])\]\s+(.*)$/);
    if (taskMatch) {
      openList("task");
      const checked = taskMatch[1].toLowerCase() === "x";
      out.push(
        `<li class="task-item${checked ? " checked" : ""}"><span class="task-box">${checked ? "☑" : "☐"}</span> <span>${renderInlineHtml(taskMatch[2])}</span></li>`
      );
      continue;
    }

    const olMatch = line.match(/^\d+\.\s+(.*)$/);
    if (olMatch) {
      openList("ol");
      out.push(`<li>${renderInlineHtml(olMatch[1])}</li>`);
      continue;
    }

    const liMatch = line.match(/^[-*+]\s+(.*)$/);
    if (liMatch) {
      openList("ul");
      out.push(`<li>${renderInlineHtml(liMatch[1])}</li>`);
      continue;
    }

    closeList();
    out.push(`<p>${renderInlineHtml(line)}</p>`);
  }

  if (inCode) {
    const cls = codeLang ? ` class="language-${escapeHtml(codeLang)}"` : "";
    out.push(`<pre><code${cls}>${escapeHtml(codeLines.join("\n"))}</code></pre>`);
  }
  closeQuote();
  closeList();
  return out.join("\n");
}

function stripInlineMarkers(text: string): string {
  const lines = text.split(/\r?\n/);
  const result: string[] = [];
  let inFence = false;

  for (const rawLine of lines) {
    if (/^\s*(```|~~~)/.test(rawLine)) {
      inFence = !inFence;
      continue;
    }
    if (inFence) {
      result.push(`  ${rawLine}`);
      continue;
    }

    let line = rawLine
      .replace(/^#{1,6}\s+/, "")
      .replace(/^>\s?/, "")
      .replace(/^[-*+]\s+\[([ xX])\]\s+/, (_m, mark: string) =>
        mark.toLowerCase() === "x" ? "[x] " : "[ ] "
      )
      .replace(/^[-*+]\s+/, "- ")
      .replace(/^---+$/, "──────────")
      .replace(/!\[([^\]]*)\]\(((?:[^()\s]+|\([^()\s]*\))+)\)/g, "$1")
      .replace(
        /\[([^\]]+)\]\(((?:[^()\s]+|\([^()\s]*\))+)\)/g,
        (_m, label: string, url: string) => {
          const safe = sanitizeUrl(url);
          if (!safe || safe === label) return label;
          return `${label} (${safe})`;
        }
      )
      .replace(/`([^`]+)`/g, "$1")
      .replace(/\*\*([^*]+)\*\*/g, "$1")
      .replace(/__([^_]+)__/g, "$1")
      .replace(/~~([^~]+)~~/g, "$1")
      .replace(/\*([^*]+)\*/g, "$1")
      .replace(/(^|\s)_([^_]+)_(?=\s|$|[.,;:!?])/g, "$1$2");

    result.push(line);
  }

  return result.join("\n");
}

export function exportAsPlainText(
  markdown: string,
  options?: ExportOptions
): string {
  const lang = options?.language ?? "tr";
  const { body } = stripFrontmatter(markdown);
  const blocks = parseMarkdownBlocks(body, lang);
  const out: string[] = [];

  for (const block of blocks) {
    if (block.type === "callout") {
      out.push(`${block.emoji} ${block.title}`);
      out.push(stripInlineMarkers(block.content));
      out.push("");
    } else if (block.type === "table") {
      out.push(block.headers.map((h) => stripInlineMarkers(h)).join(" | "));
      for (const row of block.rows) {
        out.push(row.map((cell) => stripInlineMarkers(cell)).join(" | "));
      }
      out.push("");
    } else {
      out.push(stripInlineMarkers(block.content));
      out.push("");
    }
  }

  return out
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function convertInlineToSlack(text: string): string {
  const lines = text.split(/\r?\n/);
  const result: string[] = [];
  let inFence = false;

  for (const rawLine of lines) {
    if (/^\s*(```|~~~)/.test(rawLine)) {
      inFence = !inFence;
      result.push("```");
      continue;
    }
    if (inFence) {
      result.push(rawLine);
      continue;
    }

    // Protect inline code spans
    const codes: string[] = [];
    let line = rawLine.replace(/`([^`]+)`/g, (_m, code: string) => {
      const idx = codes.length;
      codes.push(`\`${code}\``);
      return `\uE000C${idx}\uE001`;
    });

    line = line
      .replace(/^#{1,6}\s+(.*)$/, "*$1*")
      .replace(/^---+$/, "──────────")
      .replace(
        /^[-*+]\s+\[([ xX])\]\s+(.*)$/,
        (_m, mark: string, rest: string) =>
          mark.toLowerCase() === "x" ? `☑ ${rest}` : `☐ ${rest}`
      )
      .replace(/^[-*+]\s+/, "• ")
      .replace(
        /\[([^\]]+)\]\(((?:[^()\s]+|\([^()\s]*\))+)\)/g,
        (_m, label: string, url: string) => {
          const safe = sanitizeUrl(url);
          return safe ? `<${safe}|${label}>` : label;
        }
      )
      .replace(/\*\*([^*]+)\*\*/g, "*$1*")
      .replace(/~~([^~]+)~~/g, "~$1~");

    line = line.replace(
      /\uE000C(\d+)\uE001/g,
      (_m, i: string) => codes[Number(i)] ?? ""
    );
    result.push(line);
  }

  return result.join("\n");
}

export function exportAsSlackText(
  markdown: string,
  options?: ExportOptions
): string {
  const lang = options?.language ?? "tr";
  const { body } = stripFrontmatter(markdown);
  const blocks = parseMarkdownBlocks(body, lang);
  const out: string[] = [];

  for (const block of blocks) {
    if (block.type === "callout") {
      out.push(`${block.emoji} *${block.title}*`);
      out.push(convertInlineToSlack(block.content));
      out.push("");
    } else if (block.type === "table") {
      out.push(block.headers.map((h) => `*${h}*`).join(" | "));
      for (const row of block.rows) {
        out.push(row.join(" | "));
      }
      out.push("");
    } else {
      out.push(convertInlineToSlack(block.content));
      out.push("");
    }
  }

  return out
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function exportAsJiraText(
  markdown: string,
  title: string,
  options?: ExportOptions
): string {
  const lang = options?.language ?? "tr";
  const isEn = lang === "en";
  const { body } = stripFrontmatter(markdown);
  const lines = body.split(/\r?\n/);

  let inFence = false;
  let summaryLine = "";
  const tasks: Array<{
    checked: boolean;
    task: string;
    owner: string;
    due: string;
  }> = [];

  for (const rawLine of lines) {
    if (/^\s*(```|~~~)/.test(rawLine)) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;

    const taskMatch = rawLine.match(
      /^\s*(?:>\s*)*[-*+]\s+\[([ xX])\]\s+(.*)$/
    );
    if (taskMatch) {
      const checked = taskMatch[1].toLowerCase() === "x";
      const rest = taskMatch[2].trim();
      const parsed = rest.match(
        /^(.+?)\s+[—–-]\s+([^(\n]+?)(?:\s+\*?\((?:(?:Due|Vade):\s*)?([^)]+)\)\*?)?$/i
      );
      if (parsed) {
        tasks.push({
          checked,
          task: stripInlineMarkers(parsed[1].trim()),
          owner: stripInlineMarkers(parsed[2].trim()),
          due:
            parsed[3]?.trim() || (isEn ? "Not specified" : "Belirtilmedi"),
        });
      } else {
        tasks.push({
          checked,
          task: stripInlineMarkers(rest),
          owner: isEn ? "Unassigned" : "Atanmadı",
          due: isEn ? "Not specified" : "Belirtilmedi",
        });
      }
    } else if (
      !summaryLine &&
      rawLine.startsWith("> ") &&
      !/^>\s*\[!/.test(rawLine) &&
      !/^>\s*[-*+]/.test(rawLine)
    ) {
      summaryLine = stripInlineMarkers(rawLine.replace(/^>\s*/, "")).trim();
    }
  }

  const safeTitle =
    title?.trim() || (isEn ? "Meeting Action Items" : "Toplantı Aksiyonları");

  if (tasks.length === 0) {
    const plain = exportAsPlainText(markdown, options);
    return isEn
      ? `### ${safeTitle}\n\n**Description:**\n${plain}`
      : `### ${safeTitle}\n\n**Açıklama:**\n${plain}`;
  }

  const blocks = tasks.map((t, idx) => {
    if (isEn) {
      return [
        `### [${idx + 1}] ${t.task}`,
        `- **Status:** ${t.checked ? "Done" : "To Do"}`,
        `- **Owner:** ${t.owner}`,
        `- **Due Date:** ${t.due}`,
        `- **Priority:** Medium`,
        `- **Context:** From meeting "${safeTitle}"${summaryLine ? ` — ${summaryLine}` : ""}`,
        `- **Acceptance Criteria:**`,
        `  - [${t.checked ? "x" : " "}] ${t.task}`,
      ].join("\n");
    }
    return [
      `### [${idx + 1}] ${t.task}`,
      `- **Durum:** ${t.checked ? "Tamamlandı" : "Yapılacak"}`,
      `- **Sorumlu:** ${t.owner}`,
      `- **Vade:** ${t.due}`,
      `- **Öncelik:** Orta`,
      `- **Bağlam:** "${safeTitle}" toplantısından${summaryLine ? ` — ${summaryLine}` : ""}`,
      `- **Kabul Kriterleri:**`,
      `  - [${t.checked ? "x" : " "}] ${t.task}`,
    ].join("\n");
  });

  return blocks.join("\n\n");
}

export function exportAsHtml(
  markdown: string,
  title: string,
  options?: ExportOptions
): string {
  const lang: ExportLanguage = options?.language ?? "tr";
  const isEn = lang === "en";
  const { body } = stripFrontmatter(markdown);
  const blocks = parseMarkdownBlocks(body, lang);
  const htmlParts: string[] = [];

  for (const block of blocks) {
    if (block.type === "callout") {
      htmlParts.push(
        `<div class="callout ${escapeHtml(block.className)}">` +
          `<div class="callout-title">${escapeHtml(block.emoji)} ${escapeHtml(block.title)}</div>` +
          `<div class="callout-body">${markdownFragmentToHtml(block.content)}</div>` +
          `</div>`
      );
    } else if (block.type === "table") {
      const thead =
        "<thead><tr>" +
        block.headers
          .map(
            (h, i) =>
              `<th style="text-align:${block.alignments[i] ?? "left"}">${renderInlineHtml(h)}</th>`
          )
          .join("") +
        "</tr></thead>";
      const tbody =
        "<tbody>" +
        block.rows
          .map(
            (row) =>
              "<tr>" +
              row
                .map(
                  (cell, i) =>
                    `<td style="text-align:${block.alignments[i] ?? "left"}">${renderInlineHtml(cell)}</td>`
                )
                .join("") +
              "</tr>"
          )
          .join("") +
        "</tbody>";
      htmlParts.push(`<table>${thead}${tbody}</table>`);
    } else {
      htmlParts.push(markdownFragmentToHtml(block.content));
    }
  }

  const safeTitle = escapeHtml(
    title || (isEn ? "MeetBrief Note" : "MeetBrief Notu")
  );
  const footerText = isEn
    ? "Generated with MeetBrief"
    : "MeetBrief ile oluşturuldu";

  return `<!doctype html>
<html lang="${lang}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeTitle}</title>
  <style>
    * { box-sizing: border-box; }
    body { font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; color: #18181b; background: #ffffff; max-width: 780px; margin: 32px auto; padding: 0 24px; line-height: 1.68; }
    h1 { font-size: 26px; letter-spacing: -0.02em; border-bottom: 1px solid #e4e4e7; padding-bottom: 12px; margin-bottom: 16px; }
    h2 { font-size: 19px; margin-top: 28px; margin-bottom: 10px; }
    h3 { font-size: 15px; margin-top: 20px; margin-bottom: 6px; }
    h4, h5, h6 { font-size: 13px; text-transform: uppercase; letter-spacing: 0.04em; color: #52525b; margin-top: 16px; }
    p { margin: 0 0 12px; }
    ul, ol { margin: 0 0 14px; padding-left: 22px; }
    li { margin-bottom: 4px; }
    a { color: #4f46e5; text-decoration: none; border-bottom: 1px solid #c7d2fe; }
    hr { border: none; border-top: 1px solid #e4e4e7; margin: 20px 0; }
    blockquote { border-left: 3px solid #a1a1aa; background: #fafafa; margin: 14px 0; padding: 8px 14px; color: #3f3f46; border-radius: 0 6px 6px 0; }
    blockquote p:last-child { margin-bottom: 0; }
    code { background: #f4f4f5; padding: 2px 5px; border-radius: 4px; font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 0.88em; }
    pre { background: #18181b; color: #f4f4f5; padding: 14px 16px; border-radius: 8px; overflow-x: auto; margin: 16px 0; }
    pre code { background: transparent; color: inherit; padding: 0; font-size: 13px; line-height: 1.55; }
    .callout { border-left: 4px solid #6366f1; background: #f8fafc; padding: 12px 16px; border-radius: 6px; margin: 16px 0; break-inside: avoid; }
    .callout-success { border-color: #16a34a; background: #f0fdf4; }
    .callout-todo { border-color: #0d9488; background: #f0fdfa; }
    .callout-question { border-color: #9333ea; background: #faf5ff; }
    .callout-tip { border-color: #d97706; background: #fffbeb; }
    .callout-warning { border-color: #ea580c; background: #fff7ed; }
    .callout-danger { border-color: #dc2626; background: #fef2f2; }
    .callout-title { font-weight: 600; margin-bottom: 6px; }
    .callout-body > :last-child { margin-bottom: 0; }
    .task-list { list-style: none; padding-left: 4px; }
    .task-item { display: flex; align-items: baseline; gap: 6px; }
    .task-item.checked { color: #71717a; text-decoration: line-through; }
    table { width: 100%; border-collapse: collapse; margin: 16px 0; break-inside: avoid; }
    th, td { border: 1px solid #e4e4e7; padding: 8px 12px; }
    th { background: #f4f4f5; font-weight: 600; }
    .footer { margin-top: 40px; font-size: 12px; color: #71717a; border-top: 1px solid #e4e4e7; padding-top: 12px; }
    @media print {
      * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
      body { margin: 12mm; max-width: none; padding: 0; }
      pre, table, .callout { break-inside: avoid; }
    }
  </style>
</head>
<body>
${htmlParts.join("\n")}
  <div class="footer">${footerText}</div>
</body>
</html>`;
}

function formatSrtTime(totalSeconds: number): string {
  const safeSec = Math.max(0, totalSeconds);
  const totalMs = Math.round(safeSec * 1000);
  const ms = totalMs % 1000;
  const totalWholeSec = Math.floor(totalMs / 1000);
  const h = Math.floor(totalWholeSec / 3600);
  const m = Math.floor((totalWholeSec % 3600) / 60);
  const s = totalWholeSec % 60;
  return (
    `${String(h).padStart(2, "0")}:` +
    `${String(m).padStart(2, "0")}:` +
    `${String(s).padStart(2, "0")},` +
    `${String(ms).padStart(3, "0")}`
  );
}

const SRT_SECTION_SPLIT_RE = /---\s*(?:Bölüm|Section)\s+(\d+)[^-\n]*---/gi;
const SRT_SECTION_TEST_RE = /---\s*(?:Bölüm|Section)\s+(\d+)[^-\n]*---/i;

export function exportTranscriptAsSrt(
  transcript: string,
  chunkMinutes = 5
): string {
  const trimmed = transcript.trim();
  if (!trimmed) return "";

  const safeChunkMinutes = Math.max(1, chunkMinutes);
  const cues: Array<{ start: number; end: number; text: string }> = [];

  if (SRT_SECTION_TEST_RE.test(trimmed)) {
    const parts = trimmed.split(SRT_SECTION_SPLIT_RE).slice(1);
    let lastEnd = 0;
    for (let i = 0; i + 1 < parts.length; i += 2) {
      const idx = Math.max(0, parseInt(parts[i], 10) - 1);
      const sectionStart = Math.max(lastEnd, idx * safeChunkMinutes * 60);
      const blocks = parts[i + 1]
        .split(/\r?\n\r?\n/)
        .map((s) => s.trim())
        .filter(Boolean);
      if (blocks.length === 0) continue;
      const perLine = Math.max(
        10,
        Math.floor((safeChunkMinutes * 60) / Math.max(1, blocks.length))
      );
      blocks.forEach((text, j) => {
        const start = sectionStart + j * perLine;
        const end = start + perLine;
        cues.push({ start, end, text });
        lastEnd = end;
      });
    }
  } else {
    const blocks = trimmed
      .split(/\r?\n\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean);
    blocks.forEach((text, i) => {
      cues.push({ start: i * 15, end: (i + 1) * 15, text });
    });
  }

  return cues
    .map(
      (cue, idx) =>
        `${idx + 1}\n${formatSrtTime(cue.start)} --> ${formatSrtTime(cue.end)}\n${cue.text}`
    )
    .join("\n\n");
}

export async function saveExportedFile(
  content: string,
  defaultFilename: string,
  extension: string,
  filterName: string,
  options?: ExportOptions
): Promise<string | null> {
  const isEn = options?.language === "en";
  const targetPath = await pickSavePath({
    title: isEn ? `Save as ${filterName}` : `${filterName} olarak kaydet`,
    defaultPath: defaultFilename,
    filters: [{ name: filterName, extensions: [extension] }],
  });

  if (!targetPath) return null;

  const { writeTextFile } = await import("@tauri-apps/plugin-fs");
  await writeTextFile(targetPath, content);
  return targetPath;
}

export function printNoteAsPdf(
  markdown: string,
  title: string,
  options?: ExportOptions
): boolean {
  try {
    const html = exportAsHtml(markdown, title, options);
    const iframe = document.createElement("iframe");
    iframe.style.position = "fixed";
    iframe.style.right = "0";
    iframe.style.bottom = "0";
    iframe.style.width = "0";
    iframe.style.height = "0";
    iframe.style.border = "0";
    iframe.setAttribute("aria-hidden", "true");
    document.body.appendChild(iframe);

    const win = iframe.contentWindow;
    const doc = win?.document;
    if (!win || !doc) {
      iframe.remove();
      return false;
    }

    let cleanedUp = false;
    let printed = false;
    let fallbackCleanupTimer: ReturnType<typeof setTimeout> | null = null;
    let loadFallbackTimer: ReturnType<typeof setTimeout> | null = null;

    const cleanup = () => {
      if (cleanedUp) return;
      cleanedUp = true;
      if (fallbackCleanupTimer) clearTimeout(fallbackCleanupTimer);
      if (loadFallbackTimer) clearTimeout(loadFallbackTimer);
      win.removeEventListener?.("afterprint", cleanup);
      iframe.remove();
    };

    const triggerPrint = () => {
      if (printed || cleanedUp) return;
      printed = true;
      if (loadFallbackTimer) clearTimeout(loadFallbackTimer);
      win.addEventListener?.("afterprint", cleanup);
      fallbackCleanupTimer = setTimeout(cleanup, 15000);
      try {
        win.focus();
        win.print();
      } catch {
        cleanup();
      }
    };

    iframe.onload = triggerPrint;

    doc.open();
    doc.write(html);
    doc.close();

    // Fallback in case onload does not fire after synchronous doc.close() (e.g. jsdom / WebView2)
    loadFallbackTimer = setTimeout(triggerPrint, 120);
    return true;
  } catch {
    return false;
  }
}
