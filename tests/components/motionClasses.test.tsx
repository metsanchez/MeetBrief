import { describe, it, expect, vi } from "vitest";
import { render } from "@testing-library/react";
import { NoteDetailScreen } from "../../src/components/NoteDetailScreen";
import type { AppConfig, SavedNote } from "../../src/types";

vi.mock("../../src/services/storage", () => ({
  StorageService: vi.fn().mockImplementation(() => ({
    saveNote: vi.fn(),
  })),
}));

vi.mock("@tauri-apps/plugin-fs", () => ({
  readTextFile: vi.fn().mockResolvedValue("# Toplantı notu\n\nÖzet."),
  exists: vi.fn().mockResolvedValue(false),
  writeTextFile: vi.fn(),
  copyFile: vi.fn(),
}));

const config: AppConfig = {
  apiKey: "test",
  providerId: "openai",
  apiBaseUrl: "https://api.openai.com/v1",
  chatModel: "gpt-4o-mini",
  transcriptionModel: "whisper-1",
  notesDir: "/tmp/notes",
  recordingsDir: "/tmp/recordings",
  useLoopback: true,
  liveTranscription: false,
};

const note: SavedNote = {
  filename: "2026-11-14_meeting.md",
  title: "meeting",
  date: "2026-11-14",
  path: "/tmp/notes/2026-11-14_meeting.md",
};

describe("Motion sınıfları", () => {
  it("not detayı note-open açılış sınıfını taşır", () => {
    const { container } = render(
      <NoteDetailScreen
        note={note}
        config={config}
        onBack={vi.fn()}
        onDelete={vi.fn()}
      />
    );

    expect(container.querySelector(".note-detail-screen.note-open")).not.toBeNull();
  });
});
