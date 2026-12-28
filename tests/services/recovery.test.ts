import { describe, it, expect, vi, beforeEach } from "vitest";
import { exists, readDir, remove } from "@tauri-apps/plugin-fs";
import {
  discardOrphanedRecording,
  findOrphanedRecordings,
} from "../../src/services/recovery";

describe("recovery service", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns empty array when recordingsDir is empty or missing", async () => {
    expect(await findOrphanedRecordings("")).toEqual([]);
    vi.mocked(exists).mockResolvedValueOnce(false);
    expect(await findOrphanedRecordings("/missing")).toEqual([]);
  });

  it("finds subdirectories with .wav chunks and discards them cleanly", async () => {
    vi.mocked(exists).mockResolvedValueOnce(true);
    vi.mocked(readDir)
      .mockResolvedValueOnce([
        { name: "empty-dir", isFile: false, isDirectory: true, isSymlink: false },
        { name: "meeting-a", isFile: false, isDirectory: true, isSymlink: false },
      ])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([
        { name: "sys-000.wav", isFile: true, isDirectory: false, isSymlink: false },
        { name: "mic-000.wav", isFile: true, isDirectory: false, isSymlink: false },
        { name: "notes.txt", isFile: true, isDirectory: false, isSymlink: false },
      ]);

    const orphaned = await findOrphanedRecordings("/recs");
    expect(orphaned).toHaveLength(1);
    expect(orphaned[0]).toEqual({
      dirPath: "/recs/meeting-a",
      name: "meeting-a",
      chunks: ["/recs/meeting-a/mic-000.wav", "/recs/meeting-a/sys-000.wav"],
    });

    await discardOrphanedRecording(orphaned[0]);
    expect(remove).toHaveBeenCalledWith("/recs/meeting-a/mic-000.wav");
    expect(remove).toHaveBeenCalledWith("/recs/meeting-a/sys-000.wav");
    expect(remove).toHaveBeenCalledWith("/recs/meeting-a", { recursive: true });
  });
});
