import { describe, it, expect } from "vitest";
import {
  destinationTextToNoteMarkdown,
  destinationTextToPreviewMarkdown,
  emailTextToMarkdown,
  slackMrkdwnToMarkdown,
} from "../../src/utils/transformMarkup";

const SLACK_UPDATE = [
  "*Checkout latency*",
  "• Summary: Payment step is 1.8s; the target is 1s.",
  "• Decision: Try query caching first.",
  "",
  "*Decisions*",
  "• Cache trial comes first.",
  "• Keep the old index until Monday.",
  "",
  "*Actions*",
  "☐ Ali — ship the cache trial by Friday",
  "☐ Selin — confirm the checkout copy with support",
].join("\n");

const SLACK_MARKDOWN = [
  "**Checkout latency**",
  "",
  "- Summary: Payment step is 1.8s; the target is 1s.",
  "- Decision: Try query caching first.",
  "",
  "**Decisions**",
  "",
  "- Cache trial comes first.",
  "- Keep the old index until Monday.",
  "",
  "**Actions**",
  "",
  "- [ ] Ali — ship the cache trial by Friday",
  "- [ ] Selin — confirm the checkout copy with support",
].join("\n");

const EMAIL_UPDATE = [
  "Subject: Checkout latency — follow-up",
  "",
  "Hi team,",
  "",
  "We agreed the payment step should land under 1 second. Query caching will be tried first.",
  "",
  "Decisions:",
  "- Cache trial comes first",
  "- Keep the old index until Monday",
  "",
  "Action items:",
  "- Ship the cache trial — Ali — Friday",
  "- Confirm the checkout copy — Selin — Friday",
  "",
  "Thanks",
].join("\n");

const EMAIL_MARKDOWN = [
  "**Subject:** Checkout latency — follow-up",
  "",
  "Hi team,",
  "",
  "We agreed the payment step should land under 1 second. Query caching will be tried first.",
  "",
  "Decisions:",
  "- Cache trial comes first",
  "- Keep the old index until Monday",
  "",
  "Action items:",
  "- Ship the cache trial — Ali — Friday",
  "- Confirm the checkout copy — Selin — Friday",
  "",
  "Thanks",
].join("\n");

describe("Transform markup spacing", () => {
  it("keeps Slack sections readable instead of double-spacing every line", () => {
    expect(
      slackMrkdwnToMarkdown("*Standup*\n• Ali done\n\n*Decisions*\n• Ship")
    ).toBe("**Standup**\n\n- Ali done\n\n**Decisions**\n\n- Ship");
  });

  it("appends a realistic Slack update as tight Markdown a person would write", () => {
    const converted = destinationTextToNoteMarkdown("slack-update", SLACK_UPDATE);
    expect(converted).toBe(SLACK_MARKDOWN);
    expect(converted).not.toMatch(/\n{3,}/);
    expect(destinationTextToPreviewMarkdown("slack-update", SLACK_UPDATE)).toBe(
      SLACK_MARKDOWN
    );

    const note = "# Q4 Checkout & Latency Review\n\nCheckout p95 will drop.";
    const appended = `${note}\n\n---\n\n## Slack / Teams\n\n${converted}\n`;
    expect(appended).toContain(
      "- Cache trial comes first.\n- Keep the old index until Monday."
    );
    expect(appended).not.toContain("- Cache trial comes first.\n\n- Keep the old index");
  });

  it("appends a realistic follow-up email without splitting list items", () => {
    const converted = emailTextToMarkdown(EMAIL_UPDATE);
    expect(converted).toBe(EMAIL_MARKDOWN);
    expect(converted).not.toMatch(/\n{3,}/);
    expect(
      destinationTextToNoteMarkdown("follow-up-email", EMAIL_UPDATE)
    ).toBe(EMAIL_MARKDOWN);
    expect(
      destinationTextToPreviewMarkdown("follow-up-email", EMAIL_UPDATE)
    ).toBe(EMAIL_MARKDOWN);

    const note = "# Q4 Checkout & Latency Review\n\nCheckout p95 will drop.";
    const appended = `${note}\n\n---\n\n## Follow-up Email\n\n${converted}\n`;
    expect(appended).toContain(
      "- Cache trial comes first\n- Keep the old index until Monday"
    );
    expect(appended).toContain(
      "- Ship the cache trial — Ali — Friday\n- Confirm the checkout copy — Selin — Friday"
    );
  });
});
