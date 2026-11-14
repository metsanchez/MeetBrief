import type { MeetingNote, MeetingType, SavedNote } from "../types";
import { pathBasename } from "./paths";

const MEETING_TYPE_LABELS: Record<MeetingType, string> = {
  general: "Genel",
  standup: "Standup",
  retrospective: "Retrospektif",
  "one-on-one": "1:1",
  planning: "Planlama",
};

export class StorageService {
  static noteToMarkdown(note: MeetingNote, meetingType?: MeetingType, tags?: string[]): string {
    const lines: string[] = [];
    const type = meetingType ?? "general";

    const allTags = [...(tags ?? [])];
    if (type !== "general") {
      allTags.unshift(MEETING_TYPE_LABELS[type]);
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
    lines.push(`**Süre:** ${note.duration}  ·  **Tarih:** ${note.date}  ·  **Tür:** ${MEETING_TYPE_LABELS[type]}`);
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


    return lines.join("\n");
  }

  static generateFilename(note: MeetingNote): string {
    const slug = note.meeting_title
      .toLowerCase()
      .replace(/[^a-z0-9\sğüşıöçĞÜŞİÖÇ-]/g, "")
      .replace(/\s+/g, "-")
      .replace(/-+/g, "-")
      .replace(/^-|-$/g, "");

    return `${note.date}_${slug}.md`;
  }

  static async saveNote(
    notesDir: string,
    note: MeetingNote,
    meetingType?: MeetingType,
    tags?: string[]
  ): Promise<string> {
    const { mkdir, writeTextFile } = await import("@tauri-apps/plugin-fs");
    const { join } = await import("@tauri-apps/api/path");

    await mkdir(notesDir, { recursive: true });
    const filename = StorageService.generateFilename(note);
    const filePath = await join(notesDir, filename);
    const markdown = StorageService.noteToMarkdown(note, meetingType, tags);

    await writeTextFile(filePath, markdown);
    return filePath;
  }

  static async copyToObsidian(
    filePath: string,
    vaultPath: string
  ): Promise<void> {
    const { copyFile, mkdir } = await import("@tauri-apps/plugin-fs");
    const { join, basename } = await import("@tauri-apps/api/path");

    const targetDir = await join(vaultPath, "ZoomInOut");
    await mkdir(targetDir, { recursive: true });
    let filename: string;
    try {
      filename = await basename(filePath);
    } catch {
      filename = pathBasename(filePath);
    }
    await copyFile(filePath, await join(targetDir, filename));
  }

  static async listNotes(notesDir: string): Promise<SavedNote[]> {
    const { readDir, readTextFile } = await import("@tauri-apps/plugin-fs");
    const { join } = await import("@tauri-apps/api/path");

    try {
      const entries = await readDir(notesDir);
      const notes: SavedNote[] = [];

      for (const e of entries) {
        if (!e.name?.endsWith(".md")) continue;

        const path = await join(notesDir, e.name);
        let tags: string[] = [];
        let content = "";

        try {
          content = await readTextFile(path);
          const frontmatterMatch = content.match(/^---\n([\s\S]*?)\n---/);
          if (frontmatterMatch) {
            const tagsMatch = frontmatterMatch[1].match(/tags:\s*\[(.*?)\]/);
            if (tagsMatch) {
              tags = tagsMatch[1]
                .split(",")
                .map((t) => t.trim().replace(/^"|"$/g, ""))
                .filter(Boolean);
            }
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
        });
      }

      return notes.sort((a, b) => b.date.localeCompare(a.date));
    } catch {
      return [];
    }
  }
}
