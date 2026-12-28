import type { GlobalActionItem, SavedNote } from "../types";
import { stripFrontmatter, toggleCheckboxInMarkdown } from "../utils/markdown";
import { StorageService } from "./storage";

const FENCE_RE = /^\s*(```|~~~)/;
const TASK_LINE_RE = /^(\s*(?:>\s*)*[-*+]\s+\[)([ xX])(\]\s+)(.*)$/;

// Matches "**Task** — Assignee *(Deadline)*" with optional deadline
const FULL_ACTION_RE =
  /^\*\*(.+?)\*\*\s+[—–-]\s+(.+?)(?:\s+\*\((.+?)\)\*)?$/;
// Matches "**Task** *(Deadline)*" without assignee
const TASK_DEADLINE_RE = /^\*\*(.+?)\*\*\s+\*\((.+?)\)\*$/;
// Matches bare "**Task**"
const BOLD_TASK_RE = /^\*\*(.+?)\*\*$/;

function parseActionItemText(rawText: string): {
  task: string;
  assignee?: string;
  deadline?: string;
} {
  const trimmed = rawText.trim();

  const fullMatch = trimmed.match(FULL_ACTION_RE);
  if (fullMatch) {
    const task = fullMatch[1].trim();
    const assignee = fullMatch[2].trim() || undefined;
    const deadline = fullMatch[3]?.trim() || undefined;
    return { task, assignee, deadline };
  }

  const deadlineMatch = trimmed.match(TASK_DEADLINE_RE);
  if (deadlineMatch) {
    return {
      task: deadlineMatch[1].trim(),
      deadline: deadlineMatch[2].trim() || undefined,
    };
  }

  const boldMatch = trimmed.match(BOLD_TASK_RE);
  if (boldMatch) {
    return { task: boldMatch[1].trim() };
  }

  return { task: trimmed };
}

export function extractActionItemsFromNote(note: SavedNote): GlobalActionItem[] {
  if (!note.content) return [];

  const { body } = stripFrontmatter(note.content);
  const lines = body.split(/\r?\n/);
  const items: GlobalActionItem[] = [];

  let inFence = false;
  let checkboxIndex = 0;

  for (const line of lines) {
    if (FENCE_RE.test(line)) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;

    const match = line.match(TASK_LINE_RE);
    if (!match) continue;

    const checked = match[2].toLowerCase() === "x";
    const text = match[4].trim();
    const parsed = parseActionItemText(text);

    items.push({
      id: `${note.path}#${checkboxIndex}`,
      notePath: note.path,
      noteTitle: note.title,
      noteDate: note.date,
      checkboxIndex,
      checked,
      text,
      task: parsed.task,
      ...(parsed.assignee ? { assignee: parsed.assignee } : {}),
      ...(parsed.deadline ? { deadline: parsed.deadline } : {}),
    });

    checkboxIndex++;
  }

  return items;
}

export async function loadAllActionItems(
  notesDir: string
): Promise<GlobalActionItem[]> {
  const notes = await StorageService.listNotes(notesDir);
  return notes.flatMap((note) => extractActionItemsFromNote(note));
}

export async function toggleGlobalActionItem(
  item: GlobalActionItem
): Promise<boolean> {
  const { readTextFile, writeTextFile } = await import("@tauri-apps/plugin-fs");
  const raw = await readTextFile(item.notePath);
  const updated = toggleCheckboxInMarkdown(raw, item.checkboxIndex);
  if (updated !== raw) {
    await writeTextFile(item.notePath, updated);
    return !item.checked;
  }
  return item.checked;
}

export function formatOpenActionItemsMarkdown(
  items: GlobalActionItem[]
): string {
  const openItems = items.filter((item) => !item.checked);
  if (openItems.length === 0) return "";

  const groups = new Map<
    string,
    { noteTitle: string; noteDate: string; items: GlobalActionItem[] }
  >();

  for (const item of openItems) {
    const key = `${item.notePath}::${item.noteDate}::${item.noteTitle}`;
    let group = groups.get(key);
    if (!group) {
      group = {
        noteTitle: item.noteTitle,
        noteDate: item.noteDate,
        items: [],
      };
      groups.set(key, group);
    }
    group.items.push(item);
  }

  const sections: string[] = [];
  for (const group of groups.values()) {
    const header = group.noteDate
      ? `### ${group.noteTitle} (${group.noteDate})`
      : `### ${group.noteTitle}`;
    const lines = group.items.map((item) => `- [ ] ${item.text}`);
    sections.push(`${header}\n${lines.join("\n")}`);
  }

  return sections.join("\n\n");
}
