/**
 * Cross-platform path and filename utilities (Windows + macOS + Linux).
 */

function stripTrailingSeparators(p: string): string {
  // Preserve bare root paths like "/" or "C:\"
  if (/^[a-zA-Z]:[\\/]$/.test(p) || p === "/" || p === "\\") {
    return p;
  }
  return p.replace(/[\\/]+$/, "");
}

export function getBasename(filePath: string): string {
  if (!filePath) return "";
  const trimmed = stripTrailingSeparators(filePath);
  if (/^[a-zA-Z]:[\\/]?$/.test(trimmed) || trimmed === "/" || trimmed === "\\") {
    return "";
  }
  const parts = trimmed.split(/[/\\]/).filter((part) => part.length > 0);
  return parts.length > 0 ? parts[parts.length - 1] : "";
}

export function getDirname(filePath: string): string {
  if (!filePath) return "";
  const trimmed = stripTrailingSeparators(filePath);
  const lastSlash = trimmed.lastIndexOf("/");
  const lastBackslash = trimmed.lastIndexOf("\\");
  const idx = Math.max(lastSlash, lastBackslash);
  if (idx <= 0) {
    return "";
  }
  return trimmed.slice(0, idx);
}

export function joinPath(base: string, ...segments: string[]): string {
  const sep = base.includes("\\") && !base.includes("/") ? "\\" : "/";
  const parts: string[] = [];

  if (base) {
    parts.push(base.replace(/[\\/]+$/, ""));
  }

  for (const segment of segments) {
    if (!segment) continue;
    const cleaned = segment.replace(/^[\\/]+|[\\/]+$/g, "");
    if (cleaned) {
      parts.push(cleaned);
    }
  }

  if (parts.length === 0) return "";
  return parts.join(sep);
}

export function sanitizeFilenamePart(
  raw: string,
  fallback = "toplanti"
): string {
  if (!raw) return fallback;

  let cleaned = "";
  for (const ch of raw) {
    const code = ch.charCodeAt(0);
    if (code < 0x20 || code === 0x7f) {
      cleaned += "-";
    } else {
      cleaned += ch;
    }
  }

  cleaned = cleaned
    .replace(/\.\.+/g, "-")
    .replace(/[<>:"/\\|?*]+/g, "-")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^[.\-\s]+|[.\-\s]+$/g, "");

  if (cleaned.length > 80) {
    cleaned = cleaned.slice(0, 80).replace(/^[.\-\s]+|[.\-\s]+$/g, "");
  }

  if (!cleaned || cleaned === "." || cleaned === "..") {
    return fallback;
  }

  return cleaned;
}

export function isMacPlatform(): boolean {
  if (typeof navigator === "undefined") {
    return false;
  }
  const platform = navigator.platform || navigator.userAgent || "";
  return /mac/i.test(platform);
}
