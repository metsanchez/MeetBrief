import type {
  CustomTemplate,
  MeetingNote,
  MeetingType,
  RecordingBookmark,
  SavedNote,
} from "../types";
import { getBasename, joinPath } from "../utils/path";

const MEETING_TYPE_LABELS: Record<string, string> = {
  general: "Genel",
  standup: "Standup",
  retrospective: "Retrospektif",
  "one-on-one": "1:1",
  planning: "Planlama",
};

const BOOKMARK_KIND_LABELS: Record<string, string> = {
  highlight: "Önemli",
  decision: "Karar",
  action: "Aksiyon",
  question: "Soru",
  note: "Not",
};

export interface NoteSaveOptions {
  customTemplates?: CustomTemplate[];
  bookmarks?: RecordingBookmark[];
}

export class StorageService {
  static noteToMarkdown(
    note: MeetingNote,
    meetingType?: MeetingType,
    tags?: string[],
    options?: NoteSaveOptions
  ): string {
    const lines: string[] = [];
    const type = meetingType ?? "general";
    const customLabel = options?.customTemplates?.find((t) => t.id === type)?.name;
    const typeLabel = MEETING_TYPE_LABELS[type] ?? customLabel ?? type;

    const allTags = [...(tags ?? [])];
    if (type !== "general") {
      allTags.unshift(typeLabel);
    }
    allTags.push("toplantı");

    lines.push("---");
    lines.push(`tags: [${allTags.map((t) => `"${t}"`).join(", ")}]`);
    lines.push(`type: ${type}`);
    lines.push("---");
    lines.push("");

    lines.push(`# ${note.meeting_title}`);
    lines.push("");
    if (note.participants.length > 0) {
      lines.push(`**Katılımcılar:** ${note.participants.join(", ")}`);
    }
    lines.push(`**Süre:** ${note.duration}  ·  **Tarih:** ${note.date}  ·  **Tür:** ${typeLabel}`);
    lines.push("");
    lines.push("---");
    lines.push("");

    // --- Summary callout ---
    lines.push("> [!abstract] Özet");
    note.summary.split("\n").forEach((line) => {
      lines.push(`> ${line}`);
    });
    lines.push("");

    // --- Topics ---
    if (note.topics.length > 0) {
      lines.push("## 📋 Konular");
      lines.push("");
      note.topics.forEach((topic, i) => {
        lines.push(`### ${i + 1}. ${topic.title}`);
        if (topic.timestamp) {
          lines.push(`*⏱ ${topic.timestamp}*`);
        }
        lines.push("");
        lines.push(topic.discussion);
        lines.push("");

        if (topic.decisions.length > 0) {
          lines.push("> [!check] Kararlar");
          topic.decisions.forEach((d) => {
            lines.push(`> - ${d}`);
          });
          lines.push("");
        }

        if (topic.action_items.length > 0) {
          lines.push("> [!todo] Aksiyon Maddeleri");
          topic.action_items.forEach((a) => {
            lines.push(`> - [ ] **${a.task}** — ${a.assignee} *(${a.deadline})*`);
          });
          lines.push("");
        }
      });
    }

    // --- Key decisions callout ---
    if (note.key_decisions.length > 0) {
      lines.push("> [!success] Önemli Kararlar");
      note.key_decisions.forEach((d) => lines.push(`> - ${d}`));
      lines.push("");
    }

    // --- Open questions callout ---
    if (note.open_questions.length > 0) {
      lines.push("> [!question] Açık Sorular");
      note.open_questions.forEach((q) => lines.push(`> - ${q}`));
      lines.push("");
    }

    // --- Next steps with checkboxes ---
    if (note.next_steps.length > 0) {
      lines.push("> [!tip] Sonraki Adımlar");
      note.next_steps.forEach((s) => lines.push(`> - [ ] ${s}`));
      lines.push("");
    }

    // --- Live recording bookmarks ---
    if (options?.bookmarks && options.bookmarks.length > 0) {
      lines.push("> [!note] Canlı Yer İmleri");
      options.bookmarks.forEach((b) => {
        const label = BOOKMARK_KIND_LABELS[b.kind] ?? "Not";
        const body = b.text.trim() || "İşaretlenen an";
        lines.push(`> - **${b.formattedTime}** (${label}): ${body}`);
      });
      lines.push("");
    }

    return lines.join("\n");
  }

  static generateFilename(note: MeetingNote): string {
    const slug = note.meeting_title
      .toLowerCase()
      .replace(/[^a-z0-9\sğüşıöçĞÜŞİÖÇ-]/g, "")
      .replace(/\s+/g, "-")
      .replace(/-+/g, "-")
      .replace(/^-|-$/g, "");

    const safeSlug = slug || "toplanti";
    return `${note.date}_${safeSlug}.md`;
  }

  static async saveNote(
    notesDir: string,
    note: MeetingNote,
    meetingType?: MeetingType,
    tags?: string[],
    options?: NoteSaveOptions
  ): Promise<string> {
    const { mkdir, writeTextFile, exists } = await import("@tauri-apps/plugin-fs");

    await mkdir(notesDir, { recursive: true });
    const baseFilename = StorageService.generateFilename(note);
    let filePath = joinPath(notesDir, baseFilename);

    if (typeof exists === "function") {
      const stem = baseFilename.replace(/\.md$/, "");
      let suffix = 2;
      while (await exists(filePath)) {
        filePath = joinPath(notesDir, `${stem}-${suffix}.md`);
        suffix++;
      }
    }

    const markdown = StorageService.noteToMarkdown(note, meetingType, tags, options);

    await writeTextFile(filePath, markdown);
    return filePath;
  }

  static async copyToObsidian(
    filePath: string,
    vaultPath: string
  ): Promise<void> {
    const { copyFile, mkdir } = await import("@tauri-apps/plugin-fs");

    const cleanVault = vaultPath.replace(/[\\/]+$/, "");
    const targetDir = joinPath(cleanVault, "MeetBrief");
    await mkdir(targetDir, { recursive: true });
    const filename = getBasename(filePath);
    await copyFile(filePath, joinPath(targetDir, filename));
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
        } catch { /* non-critical */ }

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
        return b.date.localeCompare(a.date) || b.filename.localeCompare(a.filename);
      });
    } catch {
      return [];
    }
  }

  static async toggleNotePinned(notePath: string): Promise<boolean> {
    const { readTextFile, writeTextFile } = await import("@tauri-apps/plugin-fs");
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
        const existingIdx = lines.findIndex((line) => /^pinned:\s*.*$/i.test(line));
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
