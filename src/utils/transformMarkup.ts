import type { NoteReformatKind } from "../services/noteChat";

const SLACK_BOLD_RE = /(^|[^*])\*([^*\n]+)\*(?!\*)/g;
const EMAIL_SUBJECT_RE = /^(Subject|Konu):\s*(.+)$/im;
const HEADING_RE = /^(?:#{1,6}\s+\S|\*\*[^*\n].*\*\*)$/;

function convertDestinationMarkers(line: string): string {
  return line.replace(/^•\s+/, "- ").replace(/^☐\s+/, "- [ ] ");
}

function isHeading(line: string): boolean {
  return HEADING_RE.test(line.trim());
}

function lastContentLine(lines: string[]): string | null {
  for (let i = lines.length - 1; i >= 0; i--) {
    if (lines[i] !== "") return lines[i];
  }
  return null;
}

function preserveDestinationLineBreaks(text: string): string {
  const source = text.split(/\r?\n/).map(convertDestinationMarkers);
  const out: string[] = [];

  for (const line of source) {
    if (line.trim() === "") {
      if (out.length > 0 && out[out.length - 1] !== "") out.push("");
      continue;
    }

    const prev = out.length > 0 ? out[out.length - 1] : null;
    const prevContent = lastContentLine(out);
    const needsBlankBeforeHeading =
      isHeading(line) && out.length > 0 && prev !== "";
    const needsBlankAfterHeading =
      prevContent !== null && isHeading(prevContent) && prev !== "";

    if (needsBlankBeforeHeading) {
      out.push("");
    } else if (needsBlankAfterHeading) {
      out.push("");
    }

    out.push(line);
  }

  while (out.length > 0 && out[out.length - 1] === "") out.pop();
  return out.join("\n");
}

export function slackMrkdwnToMarkdown(text: string): string {
  return preserveDestinationLineBreaks(text.replace(SLACK_BOLD_RE, "$1**$2**"));
}

export function emailTextToMarkdown(text: string): string {
  return preserveDestinationLineBreaks(
    text.replace(EMAIL_SUBJECT_RE, "**$1:** $2")
  );
}

export function destinationTextToNoteMarkdown(
  kind: NoteReformatKind | null,
  text: string
): string {
  if (kind === "slack-update") return slackMrkdwnToMarkdown(text);
  if (kind === "follow-up-email") return emailTextToMarkdown(text);
  return text;
}

export function destinationTextToPreviewMarkdown(
  kind: NoteReformatKind | null,
  text: string
): string {
  return destinationTextToNoteMarkdown(kind, text);
}
