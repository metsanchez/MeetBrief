import { describe, it, expect } from "vitest";
import {
  detectHostPlatform,
  obsidianConfigCandidates,
  obsidianConfigSegments,
  pathBasename,
} from "../../src/services/paths";

describe("paths", () => {
  it("detects Windows / macOS / Linux from userAgent", () => {
    expect(
      detectHostPlatform(
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"
      )
    ).toBe("windows");
    expect(
      detectHostPlatform(
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15"
      )
    ).toBe("macos");
    expect(
      detectHostPlatform("Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36")
    ).toBe("linux");
  });

  it("uses Windows AppData/Roaming Obsidian config segments", () => {
    expect(obsidianConfigSegments("windows")).toEqual([
      "AppData",
      "Roaming",
      "obsidian",
      "obsidian.json",
    ]);
  });

  it("uses macOS Application Support Obsidian config segments", () => {
    expect(obsidianConfigSegments("macos")).toEqual([
      "Library",
      "Application Support",
      "obsidian",
      "obsidian.json",
    ]);
  });

  it("uses Linux .config Obsidian config segments", () => {
    expect(obsidianConfigSegments("linux")).toEqual([
      ".config",
      "obsidian",
      "obsidian.json",
    ]);
  });

  it("lists Windows candidate first when platform is windows", () => {
    const candidates = obsidianConfigCandidates("windows");
    expect(candidates[0]).toEqual([
      "AppData",
      "Roaming",
      "obsidian",
      "obsidian.json",
    ]);
    expect(candidates).toHaveLength(3);
  });

  it("basename handles POSIX and Windows separators", () => {
    expect(pathBasename("/Users/me/Documents/MyVault")).toBe("MyVault");
    expect(pathBasename("C:\\Users\\me\\Documents\\MyVault")).toBe("MyVault");
    expect(pathBasename("C:/Users/me/Documents/MyVault")).toBe("MyVault");
    expect(pathBasename("C:\\Users\\me\\notes\\2026-04-10_sprint.md")).toBe(
      "2026-04-10_sprint.md"
    );
  });
});
