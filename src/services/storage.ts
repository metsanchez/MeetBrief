import type {
  ActionItem,
  CustomTemplate,
  MeetingNote,
  MeetingType,
  OutputLanguage,
  RecordingBookmark,
  SavedNote,
} from "../types";
import { detectMeetingLanguage } from "../utils/markdown";
import { getBasename, joinPath } from "../utils/path";

type EffectiveLanguage = "en" | "tr";

const MEETING_TYPE_LABELS_TR: Record<string, string> = {
  general: "Genel",
  detailed: "Detaylı Not",
  keypoints: "Ana noktalar",
  standup: "Standup",
  retrospective: "Retrospektif",
  "one-on-one": "1:1",
  planning: "Planlama",
  "client-call": "Müşteri",
  "tech-review": "Teknik İnceleme",
};

const MEETING_TYPE_LABELS_EN: Record<string, string> = {
  general: "General",
  detailed: "Detailed Notes",
  keypoints: "Key Points",
  standup: "Standup",
  retrospective: "Retrospective",
  "one-on-one": "1:1",
  planning: "Planning",
  "client-call": "Client Call",
  "tech-review": "Tech Review",
};

const BOOKMARK_KIND_LABELS_TR: Record<string, string> = {
  highlight: "Önemli",
  decision: "Karar",
  action: "Görev",
  question: "Soru",
  note: "Not",
};

const BOOKMARK_KIND_LABELS_EN: Record<string, string> = {
  highlight: "Highlight",
  decision: "Decision",
  action: "Action",
  question: "Question",
  note: "Note",
};

const UNSPECIFIED_VALUES = new Set([
  "",
  "belirtilmedi",
  "not specified",
  "unspecified",
  "none",
  "n/a",
  "-",
  "yok",
]);

export interface NoteSaveOptions {
  customTemplates?: CustomTemplate[];
  bookmarks?: RecordingBookmark[];
  outputLanguage?: OutputLanguage;
}

function topicsHeading(meetingType: string, isEn: boolean): string {
  const headings: Record<string, { en: string; tr: string }> = {
    standup: { en: "## Updates", tr: "## Güncellemeler" },
    retrospective: { en: "## Retrospective", tr: "## Retrospektif" },
    "client-call": { en: "## Client discussion", tr: "## Müşteri görüşmesi" },
    "tech-review": { en: "## Technical review", tr: "## Teknik inceleme" },
    keypoints: { en: "## Key points", tr: "## Ana noktalar" },
    detailed: { en: "## Discussion", tr: "## Tartışma" },
    planning: { en: "## Plan", tr: "## Plan" },
    "one-on-one": { en: "## Conversation", tr: "## Görüşme" },
  };
  const match = headings[meetingType];
  if (match) return isEn ? match.en : match.tr;
  return isEn ? "## Topics" : "## Konular";
}

function isSpecified(value?: string): boolean {
  if (!value) return false;
  return !UNSPECIFIED_VALUES.has(value.trim().toLowerCase());
}

function escapeYamlString(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\r?\n/g, " ");
}

function detectEffectiveLanguage(
  note: MeetingNote,
  outputLanguage?: OutputLanguage
): EffectiveLanguage {
  if (outputLanguage === "en") return "en";
  if (outputLanguage === "tr") return "tr";
  if (outputLanguage === "auto") {
    const sample = [
      note.meeting_title,
      note.summary,
      ...note.key_decisions,
      ...note.topics.map((t) => `${t.title} ${t.discussion}`),
    ].join(" ");
    return detectMeetingLanguage(sample);
  }
  return "tr";
}

function formatActionItemLine(
  item: ActionItem,
  lang: EffectiveLanguage
): string {
  const task = item.task.trim();
  const hasAssignee = isSpecified(item.assignee);
  const hasDeadline = isSpecified(item.deadline);
  const dueLabel = lang === "en" ? "Due" : "Vade";

  const formattedAssignee = hasAssignee
    ? item.assignee.trim().startsWith("@")
      ? item.assignee.trim()
      : `@${item.assignee.trim()}`
    : "";

  if (hasAssignee && hasDeadline) {
    return `> - [ ] **${task}** — ${formattedAssignee} *(${dueLabel}: ${item.deadline.trim()})*`;
  }
  if (hasAssignee) {
    return `> - [ ] **${task}** — ${formattedAssignee}`;
  }
  if (hasDeadline) {
    return `> - [ ] **${task}** *(${dueLabel}: ${item.deadline.trim()})*`;
  }
  return `> - [ ] **${task}**`;
}

export function sanitizeVaultFilename(rawName: string): string {
  const base = rawName
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, "-")
    .replace(/\.\.+/g, ".")
    .replace(/-+/g, "-")
    .replace(/^[-.\s]+|[-.\s]+$/g, "");

  if (!base) return "meetbrief-note.md";
  return base.toLowerCase().endsWith(".md") ? base : `${base}.md`;
}

function formatDiscussion(discussion: string): string {
  const trimmed = discussion.trim();
  const parts = trimmed.split(/\r?\n/);
  if (parts.length <= 1) return trimmed;
  return parts
    .map((line, index) =>
      index < parts.length - 1 ? `${line.trimEnd()}  ` : line.trimEnd()
    )
    .join("\n");
}

export function formatNoteAsMarkdown(
  note: MeetingNote,
  meetingType?: MeetingType,
  tags?: string[],
  options?: NoteSaveOptions
): string {
  const lang = detectEffectiveLanguage(note, options?.outputLanguage);
  const isEn = lang === "en";
  const lines: string[] = [];
  const type = meetingType ?? "general";
  const typeLabels = isEn ? MEETING_TYPE_LABELS_EN : MEETING_TYPE_LABELS_TR;
  const bookmarkLabels = isEn
    ? BOOKMARK_KIND_LABELS_EN
    : BOOKMARK_KIND_LABELS_TR;

  const customLabel = options?.customTemplates?.find(
    (t) => t.id === type
  )?.name;
  const typeLabel = typeLabels[type] ?? customLabel ?? type;

  const defaultTag = isEn ? "meeting" : "toplantı";
  const seenTags = new Set<string>();
  const allTags: string[] = [];
  const pushTag = (tag: string) => {
    const trimmed = tag.trim();
    if (!trimmed) return;
    const key = trimmed.toLowerCase();
    if (seenTags.has(key)) return;
    seenTags.add(key);
    allTags.push(trimmed);
  };

  if (type !== "general") {
    pushTag(typeLabel);
  }
  for (const t of tags ?? []) {
    pushTag(t);
  }
  pushTag(defaultTag);

  const durationText = isSpecified(note.duration)
    ? note.duration.trim()
    : isEn
      ? "Not specified"
      : "Belirtilmedi";

  lines.push("---");
  lines.push(`title: "${escapeYamlString(note.meeting_title)}"`);
  lines.push(`date: ${note.date}`);
  lines.push(`duration: "${escapeYamlString(durationText)}"`);
  lines.push(`type: ${type}`);
  lines.push(`language: ${lang}`);
  lines.push(
    `tags: [${allTags.map((t) => `"${escapeYamlString(t)}"`).join(", ")}]`
  );
  if (note.participants.length > 0) {
    lines.push(
      `participants: [${note.participants
        .map((p) => `"${escapeYamlString(p)}"`)
        .join(", ")}]`
    );
  }
  lines.push("---");
  lines.push("");

  lines.push(`# ${note.meeting_title}`);
  lines.push("");
  if (note.participants.length > 0) {
    lines.push(
      isEn
        ? `**Participants:** ${note.participants.join(", ")}`
        : `**Katılımcılar:** ${note.participants.join(", ")}`
    );
    lines.push("");
  }
  lines.push(
    isEn
      ? `**Duration:** ${durationText}  ·  **Date:** ${note.date}  ·  **Type:** ${typeLabel}`
      : `**Süre:** ${durationText}  ·  **Tarih:** ${note.date}  ·  **Tür:** ${typeLabel}`
  );
  lines.push("");
  lines.push("---");
  lines.push("");

  // --- Executive Summary callout ---
  lines.push(
    isEn ? "> [!abstract] Executive Summary" : "> [!abstract] Özet"
  );
  (note.summary || (isEn ? "No summary provided." : "Özet belirtilmedi."))
    .split("\n")
    .forEach((line) => {
      lines.push(`> ${line}`);
    });
  lines.push("");

  // --- Key Decisions callout ---
  if (note.key_decisions.length > 0) {
    lines.push(
      isEn ? "> [!success] Key Decisions" : "> [!success] Önemli Kararlar"
    );
    note.key_decisions.forEach((d) => lines.push(`> - ${d}`));
    lines.push("");
  }

  // --- Topics ---
  if (note.topics.length > 0) {
    lines.push(topicsHeading(type, isEn));
    lines.push("");
    note.topics.forEach((topic, i) => {
      lines.push(`### ${i + 1}. ${topic.title}`);
      if (isSpecified(topic.timestamp)) {
        lines.push(`*⏱ ${topic.timestamp.trim()}*`);
      }
      lines.push("");
      if (topic.discussion.trim()) {
        lines.push(formatDiscussion(topic.discussion));
        lines.push("");
      }

      if (topic.decisions.length > 0) {
        lines.push(isEn ? "> [!check] Decisions" : "> [!check] Kararlar");
        topic.decisions.forEach((d) => {
          lines.push(`> - ${d}`);
        });
        lines.push("");
      }

      if (topic.action_items.length > 0) {
        lines.push(
          isEn ? "> [!todo] Action Items" : "> [!todo] Görevler"
        );
        topic.action_items.forEach((a) => {
          lines.push(formatActionItemLine(a, lang));
        });
        lines.push("");
      }
    });
  }

  // --- Open Questions callout ---
  if (note.open_questions.length > 0) {
    lines.push(
      isEn ? "> [!question] Open Questions" : "> [!question] Açık Sorular"
    );
    note.open_questions.forEach((q) => lines.push(`> - ${q}`));
    lines.push("");
  }

  // --- Next Steps with checkboxes ---
  if (note.next_steps.length > 0) {
    lines.push(isEn ? "> [!tip] Next Steps" : "> [!tip] Sonraki Adımlar");
    note.next_steps.forEach((s) => lines.push(`> - [ ] ${s}`));
    lines.push("");
  }

  // --- Live Recording Bookmarks ---
  if (options?.bookmarks && options.bookmarks.length > 0) {
    lines.push(
      isEn ? "> [!note] Live Bookmarks" : "> [!note] Canlı Yer İmleri"
    );
    options.bookmarks.forEach((b) => {
      const label = bookmarkLabels[b.kind] ?? (isEn ? "Note" : "Not");
      const body =
        b.text.trim() || (isEn ? "Flagged moment" : "İşaretlenen an");
      lines.push(`> - **${b.formattedTime}** (${label}): ${body}`);
    });
    lines.push("");
  }

  return lines.join("\n");
}

export class StorageService {
  static formatNoteAsMarkdown = formatNoteAsMarkdown;

  static noteToMarkdown(
    note: MeetingNote,
    meetingType?: MeetingType,
    tags?: string[],
    options?: NoteSaveOptions
  ): string {
    return formatNoteAsMarkdown(note, meetingType, tags, options);
  }

  static generateFilename(
    note: MeetingNote,
    outputLanguage?: OutputLanguage
  ): string {
    const slug = note.meeting_title
      .toLowerCase()
      .replace(/[^a-z0-9\sğüşıöçĞÜŞİÖÇ-]/g, "")
      .replace(/\s+/g, "-")
      .replace(/-+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 80)
      .replace(/-$/, "");

    const safeSlug = slug || (outputLanguage === "en" ? "meeting" : "toplanti");
    const safeDate = /^\d{4}-\d{2}-\d{2}$/.test(note.date)
      ? note.date
      : new Date().toISOString().slice(0, 10);
    return `${safeDate}_${safeSlug}.md`;
  }

  static async saveNote(
    notesDir: string,
    note: MeetingNote,
    meetingType?: MeetingType,
    tags?: string[],
    options?: NoteSaveOptions
  ): Promise<string> {
    const { mkdir, writeTextFile, exists } = await import(
      "@tauri-apps/plugin-fs"
    );

    await mkdir(notesDir, { recursive: true });
    const baseFilename = StorageService.generateFilename(
      note,
      options?.outputLanguage
    );
    let filePath = joinPath(notesDir, baseFilename);

    if (typeof exists === "function") {
      const stem = baseFilename.replace(/\.md$/, "");
      let suffix = 2;
      while (await exists(filePath)) {
        filePath = joinPath(notesDir, `${stem}-${suffix}.md`);
        suffix++;
      }
    }

    const markdown = StorageService.formatNoteAsMarkdown(
      note,
      meetingType,
      tags,
      options
    );

    await writeTextFile(filePath, markdown);
    return filePath;
  }

  static async copyToObsidian(
    filePath: string,
    vaultPath: string
  ): Promise<string> {
    const { copyFile, mkdir } = await import("@tauri-apps/plugin-fs");

    const cleanVault = vaultPath.replace(/[\\/]+$/, "");
    const targetDir = joinPath(cleanVault, "MeetBrief");
    await mkdir(targetDir, { recursive: true });
    const filename = sanitizeVaultFilename(getBasename(filePath));
    const destPath = joinPath(targetDir, filename);
    await copyFile(filePath, destPath);
    return destPath;
  }

  static async listNotes(notesDir: string): Promise<SavedNote[]> {
    const { readDir, readTextFile } = await import("@tauri-apps/plugin-fs");

    try {
      const entries = await readDir(notesDir);
      const notes: SavedNote[] = [];

      for (const e of entries) {
        if (!e.name?.endsWith(".md")) continue;

        const path = joinPath(notesDir, e.name);
        let tags: string[] = [];
        let content = "";
        let pinned = false;

        try {
          content = await readTextFile(path);
          const frontmatterMatch = content.match(/^---\r?\n([\s\S]*?)\r?\n---/);
          if (frontmatterMatch) {
            const fm = frontmatterMatch[1];
            const tagsMatch = fm.match(/tags:\s*\[(.*?)\]/);
            if (tagsMatch) {
              tags = tagsMatch[1]
                .split(",")
                .map((t) => t.trim().replace(/^"|"$/g, ""))
                .filter(Boolean);
            }
            pinned = /^pinned:\s*true\s*$/im.test(fm);
          }
        } catch {
          /* non-critical */
        }

        notes.push({
          filename: e.name!,
          title: e
            .name!.replace(/^\d{4}-\d{2}-\d{2}_/, "")
            .replace(/\.md$/, "")
            .replace(/-/g, " "),
          date: e.name!.substring(0, 10),
          path,
          tags,
          content,
          pinned,
        });
      }

      return notes.sort((a, b) => {
        if (Boolean(a.pinned) !== Boolean(b.pinned)) {
          return a.pinned ? -1 : 1;
        }
        return (
          b.date.localeCompare(a.date) || b.filename.localeCompare(a.filename)
        );
      });
    } catch {
      return [];
    }
  }

  static async toggleNotePinned(notePath: string): Promise<boolean> {
    const { readTextFile, writeTextFile } = await import(
      "@tauri-apps/plugin-fs"
    );
    const raw = await readTextFile(notePath);
    const frontmatterMatch = raw.match(/^---\r?\n([\s\S]*?)\r?\n---/);

    let nextPinned: boolean;
    let updated: string;

    if (!frontmatterMatch) {
      nextPinned = true;
      updated = `---\npinned: true\n---\n\n${raw}`;
    } else {
      const eol = raw.includes("\r\n") ? "\r\n" : "\n";
      const fm = frontmatterMatch[1];
      const rest = raw.slice(frontmatterMatch[0].length);
      const isCurrentlyPinned = /^pinned:\s*true\s*$/im.test(fm);

      if (isCurrentlyPinned) {
        nextPinned = false;
        const remainingLines = fm
          .split(/\r?\n/)
          .filter((line) => !/^pinned:\s*.*$/i.test(line));
        if (remainingLines.some((line) => line.trim().length > 0)) {
          updated = `---${eol}${remainingLines.join(eol)}${eol}---${rest}`;
        } else {
          updated = rest.replace(/^\r?\n+/, "");
        }
      } else {
        nextPinned = true;
        const lines = fm.split(/\r?\n/);
        const existingIdx = lines.findIndex((line) =>
          /^pinned:\s*.*$/i.test(line)
        );
        if (existingIdx !== -1) {
          lines[existingIdx] = "pinned: true";
        } else {
          lines.push("pinned: true");
        }
        updated = `---${eol}${lines.join(eol)}${eol}---${rest}`;
      }
    }

    await writeTextFile(notePath, updated);
    return nextPinned;
  }
}
