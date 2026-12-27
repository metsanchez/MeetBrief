import { describe, it, expect } from "vitest";
import {
  getBasename,
  getDirname,
  joinPath,
  sanitizeFilenamePart,
} from "../../src/utils/path";

describe("path utilities", () => {
  describe("getBasename", () => {
    it.each([
      { input: "/home/alice/notes/meeting.md", expected: "meeting.md" },
      { input: "/home/alice/notes/", expected: "notes" },
      { input: "C:\\Users\\user\\.meetbrief\\sys-000.wav", expected: "sys-000.wav" },
      { input: "C:\\Users\\user\\Vault\\", expected: "Vault" },
      { input: "\\\\server\\share\\folder\\file.txt", expected: "file.txt" },
      { input: "meeting.md", expected: "meeting.md" },
      { input: "/", expected: "" },
      { input: "C:\\", expected: "" },
      { input: "", expected: "" },
    ])("extracts basename from $input -> $expected", ({ input, expected }) => {
      expect(getBasename(input)).toBe(expected);
    });
  });

  describe("getDirname", () => {
    it.each([
      { input: "/home/alice/notes/meeting.md", expected: "/home/alice/notes" },
      { input: "/home/alice/notes/", expected: "/home/alice" },
      { input: "C:\\Users\\user\\.meetbrief\\sys-000.wav", expected: "C:\\Users\\user\\.meetbrief" },
      { input: "C:\\Users\\user\\Vault\\", expected: "C:\\Users\\user" },
      { input: "\\\\server\\share\\folder\\file.txt", expected: "\\\\server\\share\\folder" },
      { input: "meeting.md", expected: "" },
      { input: "", expected: "" },
    ])("extracts dirname from $input -> $expected", ({ input, expected }) => {
      expect(getDirname(input)).toBe(expected);
    });
  });

  describe("joinPath", () => {
    it("joins unix paths with forward slash", () => {
      expect(joinPath("/Users/alice/Vault/", "MeetBrief", "note.md")).toBe(
        "/Users/alice/Vault/MeetBrief/note.md"
      );
    });

    it("joins windows paths with backslash", () => {
      expect(joinPath("C:\\Users\\user\\Vault\\", "MeetBrief", "note.md")).toBe(
        "C:\\Users\\user\\Vault\\MeetBrief\\note.md"
      );
    });

    it("joins UNC paths with backslash", () => {
      expect(joinPath("\\\\server\\share\\", "MeetBrief", "note.md")).toBe(
        "\\\\server\\share\\MeetBrief\\note.md"
      );
    });
  });

  describe("sanitizeFilenamePart", () => {
    it("removes path traversal and Windows forbidden characters", () => {
      expect(sanitizeFilenamePart("../secret/file")).toBe("secret-file");
      expect(sanitizeFilenamePart("Q1 / Q2: Plan? *Draft*")).toBe("Q1-Q2-Plan-Draft");
    });

    it("strips control characters and trims dots/hyphens", () => {
      expect(sanitizeFilenamePart("  ..hello\x00world..  ")).toBe("hello-world");
    });

    it("returns fallback for empty or punctuation-only strings", () => {
      expect(sanitizeFilenamePart("")).toBe("toplanti");
      expect(sanitizeFilenamePart("///:::***?")).toBe("toplanti");
      expect(sanitizeFilenamePart("..")).toBe("toplanti");
      expect(sanitizeFilenamePart("   ", "varsayilan")).toBe("varsayilan");
    });

    it("truncates overly long names to 80 characters", () => {
      const long = "a".repeat(120);
      expect(sanitizeFilenamePart(long).length).toBeLessThanOrEqual(80);
    });
  });
});
