import type { OrphanedRecording } from "../types";
import { joinPath } from "../utils/path";

export async function findOrphanedRecordings(
  recordingsDir: string
): Promise<OrphanedRecording[]> {
  if (!recordingsDir || !recordingsDir.trim()) {
    return [];
  }

  try {
    const { readDir } = await import("@tauri-apps/plugin-fs");
    const entries = await readDir(recordingsDir);
    const orphaned: OrphanedRecording[] = [];

    for (const entry of entries) {
      if (!entry.isDirectory || !entry.name) continue;

      const dirPath = joinPath(recordingsDir, entry.name);
      try {
        const children = await readDir(dirPath);
        const wavNames = children
          .filter(
            (child) =>
              Boolean(child.name) &&
              !child.isDirectory &&
              child.name!.toLowerCase().endsWith(".wav")
          )
          .map((child) => child.name!)
          .sort((a, b) => a.localeCompare(b));

        if (wavNames.length > 0) {
          orphaned.push({
            dirPath,
            name: entry.name,
            chunks: wavNames.map((name) => joinPath(dirPath, name)),
          });
        }
      } catch {
        // Skip unreadable subdirectories
      }
    }

    return orphaned.sort((a, b) => a.name.localeCompare(b.name));
  } catch {
    return [];
  }
}

export async function discardOrphanedRecording(
  rec: OrphanedRecording
): Promise<void> {
  const { remove } = await import("@tauri-apps/plugin-fs");

  for (const chunk of rec.chunks) {
    try {
      await remove(chunk);
    } catch {
      // Best-effort cleanup
    }
  }

  try {
    await remove(rec.dirPath, { recursive: true });
  } catch {
    // Best-effort cleanup
  }
}
