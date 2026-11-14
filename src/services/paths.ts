/** Platform-agnostic path helpers (Windows `\` / POSIX `/`). */

export type HostPlatform = "macos" | "windows" | "linux" | "unknown";

export function detectHostPlatform(
  ua: string = typeof navigator !== "undefined" ? navigator.userAgent : ""
): HostPlatform {
  if (/Windows/i.test(ua)) return "windows";
  if (/Mac OS X|Macintosh|Mac OS/i.test(ua)) return "macos";
  if (/Linux/i.test(ua)) return "linux";
  return "unknown";
}

/** Relative segments from homeDir to Obsidian's obsidian.json. */
export function obsidianConfigSegments(platform: HostPlatform): string[] {
  switch (platform) {
    case "windows":
      return ["AppData", "Roaming", "obsidian", "obsidian.json"];
    case "linux":
      return [".config", "obsidian", "obsidian.json"];
    case "macos":
    default:
      return ["Library", "Application Support", "obsidian", "obsidian.json"];
  }
}

/** Candidate configs to try when platform is unknown or primary path misses. */
export function obsidianConfigCandidates(
  platform: HostPlatform = detectHostPlatform()
): string[][] {
  const primary = obsidianConfigSegments(platform);
  const all: HostPlatform[] = ["windows", "macos", "linux"];
  const rest = all
    .filter((p) => p !== (platform === "unknown" ? "macos" : platform))
    .map(obsidianConfigSegments);
  const seen = new Set<string>();
  const out: string[][] = [];
  for (const segs of [primary, ...rest]) {
    const key = segs.join("\0");
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(segs);
  }
  return out;
}

/** Basename that accepts both `/` and `\` separators. */
export function pathBasename(filePath: string): string {
  const trimmed = filePath.replace(/[\\/]+$/, "");
  const parts = trimmed.split(/[\\/]/);
  return parts[parts.length - 1] || filePath;
}
