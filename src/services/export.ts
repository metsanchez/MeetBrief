import { parseMarkdownBlocks, stripFrontmatter } from "../utils/markdown";
import { pickSavePath } from "./dialog";

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function renderInlineHtml(text: string): string {
  let html = escapeHtml(text);
  html = html.replace(/`([^`]+)`/g, "<code>$1</code>");
  html = html.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  html = html.replace(/~~([^~]+)~~/g, "<del>$1</del>");
  html = html.replace(/\*([^*]+)\*/g, "<em>$1</em>");
  return html;
}

function markdownFragmentToHtml(md: string): string {
  const lines = md.split(/\r?\n/);
  const out: string[] = [];
  let inList = false;

  const closeList = () => {
    if (inList) {
      out.push("</ul>");
      inList = false;
    }
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      closeList();
      continue;
    }

    if (line === "---") {
      closeList();
      out.push("<hr />");
      continue;
    }

    const hMatch = line.match(/^(#{1,4})\s+(.*)$/);
    if (hMatch) {
      closeList();
      const level = hMatch[1].length;
      out.push(`<h${level}>${renderInlineHtml(hMatch[2])}</h${level}>`);
      continue;
    }

    const taskMatch = line.match(/^[-*+]\s+\[([ xX])\]\s+(.*)$/);
    if (taskMatch) {
      if (!inList) {
        out.push('<ul class="task-list">');
        inList = true;
      }
      const checked = taskMatch[1].toLowerCase() === "x";
      out.push(
        `<li class="task-item${checked ? " checked" : ""}">${checked ? "☑" : "☐"} ${renderInlineHtml(taskMatch[2])}</li>`
      );
      continue;
    }

    const liMatch = line.match(/^[-*+]\s+(.*)$/);
    if (liMatch) {
      if (!inList) {
        out.push("<ul>");
        inList = true;
      }
      out.push(`<li>${renderInlineHtml(liMatch[1])}</li>`);
      continue;
    }

    closeList();
    out.push(`<p>${renderInlineHtml(line)}</p>`);
  }

  closeList();
  return out.join("\n");
}

export function exportAsPlainText(markdown: string): string {
  const { body } = stripFrontmatter(markdown);
  const blocks = parseMarkdownBlocks(body);
  const out: string[] = [];

  for (const block of blocks) {
    if (block.type === "callout") {
      out.push(`${block.emoji} ${block.title}`);
      out.push(stripInlineMarkers(block.content));
      out.push("");
    } else if (block.type === "table") {
      out.push(block.headers.join(" | "));
      for (const row of block.rows) {
        out.push(row.join(" | "));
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

function stripInlineMarkers(text: string): string {
  return text
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/^[-*+]\s+\[[ xX]\]\s+/gm, (m) => (m.toLowerCase().includes("x") ? "[x] " : "[ ] "))
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\*([^*]+)\*/g, "$1")
    .replace(/~~([^~]+)~~/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/^---+$/gm, "──────────");
}

export function exportAsSlackText(markdown: string): string {
  const { body } = stripFrontmatter(markdown);
  const blocks = parseMarkdownBlocks(body);
  const out: string[] = [];

  const convertInline = (text: string): string =>
    text
      .replace(/\*\*([^*]+)\*\*/g, "*$1*")
      .replace(/~~([^~]+)~~/g, "~$1~")
      .replace(/^#{1,6}\s+(.*)$/gm, "*$1*")
      .replace(/^[-*+]\s+\[([ xX])\]\s+(.*)$/gm, (_m, mark: string, rest: string) =>
        mark.toLowerCase() === "x" ? `☑ ${rest}` : `☐ ${rest}`
      )
      .replace(/^[-*+]\s+/gm, "• ");

  for (const block of blocks) {
    if (block.type === "callout") {
      out.push(`${block.emoji} *${block.title}*`);
      out.push(convertInline(block.content));
      out.push("");
    } else if (block.type === "table") {
      out.push(block.headers.map((h) => `*${h}*`).join(" | "));
      for (const row of block.rows) {
        out.push(row.join(" | "));
      }
      out.push("");
    } else {
      out.push(convertInline(block.content));
      out.push("");
    }
  }

  return out
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function exportAsHtml(markdown: string, title: string): string {
  const { body } = stripFrontmatter(markdown);
  const blocks = parseMarkdownBlocks(body);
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

  const safeTitle = escapeHtml(title || "MeetBrief Notu");
  return `<!doctype html>
<html lang="tr">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeTitle}</title>
  <style>
    body { font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; color: #18181b; max-width: 780px; margin: 32px auto; padding: 0 24px; line-height: 1.65; }
    h1 { font-size: 24px; border-bottom: 1px solid #e4e4e7; padding-bottom: 12px; margin-bottom: 16px; }
    h2 { font-size: 18px; margin-top: 28px; }
    h3 { font-size: 15px; margin-top: 20px; }
    hr { border: none; border-top: 1px solid #e4e4e7; margin: 20px 0; }
    code { background: #f4f4f5; padding: 2px 5px; border-radius: 4px; font-size: 0.9em; }
    .callout { border-left: 4px solid #6366f1; background: #f8fafc; padding: 12px 16px; border-radius: 6px; margin: 16px 0; }
    .callout-success { border-color: #16a34a; background: #f0fdf4; }
    .callout-todo { border-color: #d97706; background: #fffbeb; }
    .callout-question { border-color: #9333ea; background: #faf5ff; }
    .callout-warning { border-color: #ea580c; background: #fff7ed; }
    .callout-danger { border-color: #dc2626; background: #fef2f2; }
    .callout-title { font-weight: 600; margin-bottom: 6px; }
    .task-list { list-style: none; padding-left: 4px; }
    .task-item.checked { color: #71717a; text-decoration: line-through; }
    table { width: 100%; border-collapse: collapse; margin: 16px 0; }
    th, td { border: 1px solid #e4e4e7; padding: 8px 12px; }
    th { background: #f4f4f5; font-weight: 600; }
    .footer { margin-top: 40px; font-size: 12px; color: #71717a; border-top: 1px solid #e4e4e7; padding-top: 12px; }
    @media print { body { margin: 0; max-width: none; } }
  </style>
</head>
<body>
${htmlParts.join("\n")}
  <div class="footer">MeetBrief ile oluşturuldu</div>
</body>
</html>`;
}

function formatSrtTime(totalSeconds: number): string {
  const sec = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")},000`;
}

export function exportTranscriptAsSrt(
  transcript: string,
  chunkMinutes = 5
): string {
  const trimmed = transcript.trim();
  if (!trimmed) return "";

  const sectionRe = /---\s*Bölüm\s+(\d+)\s*---/g;
  const cues: Array<{ start: number; end: number; text: string }> = [];

  if (sectionRe.test(trimmed)) {
    const parts = trimmed.split(/---\s*Bölüm\s+(\d+)\s*---/).slice(1);
    for (let i = 0; i + 1 < parts.length; i += 2) {
      const idx = Math.max(0, parseInt(parts[i], 10) - 1);
      const sectionStart = idx * chunkMinutes * 60;
      const lines = parts[i + 1]
        .split(/\r?\n\r?\n/)
        .map((s) => s.trim())
        .filter(Boolean);
      const perLine = Math.max(10, Math.floor((chunkMinutes * 60) / Math.max(1, lines.length)));
      lines.forEach((text, j) => {
        const start = sectionStart + j * perLine;
        const end = start + perLine;
        cues.push({ start, end, text });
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
  filterName: string
): Promise<string | null> {
  const targetPath = await pickSavePath({
    title: `${filterName} olarak kaydet`,
    defaultPath: defaultFilename,
    filters: [{ name: filterName, extensions: [extension] }],
  });

  if (!targetPath) return null;

  const { writeTextFile } = await import("@tauri-apps/plugin-fs");
  await writeTextFile(targetPath, content);
  return targetPath;
}

export function printNoteAsPdf(markdown: string, title: string): boolean {
  try {
    const html = exportAsHtml(markdown, title);
    const iframe = document.createElement("iframe");
    iframe.style.position = "fixed";
    iframe.style.right = "0";
    iframe.style.bottom = "0";
    iframe.style.width = "0";
    iframe.style.height = "0";
    iframe.style.border = "0";
    document.body.appendChild(iframe);

    const doc = iframe.contentWindow?.document;
    if (!doc) {
      iframe.remove();
      return false;
    }

    doc.open();
    doc.write(html);
    doc.close();

    setTimeout(() => {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
      setTimeout(() => iframe.remove(), 1000);
    }, 100);
    return true;
  } catch {
    return false;
  }
}
