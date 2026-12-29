import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import fs from "node:fs";
import path from "node:path";

const SITE_DIR = path.resolve(__dirname, "../../site");
const HTML = fs.readFileSync(path.join(SITE_DIR, "index.html"), "utf-8");
const CSS = fs.readFileSync(path.join(SITE_DIR, "styles.css"), "utf-8");
const JS = fs.readFileSync(path.join(SITE_DIR, "app.js"), "utf-8");

function mountSite(fetchImpl?: typeof fetch, userAgent?: string) {
  localStorage.clear();
  document.documentElement.dataset.theme = "dark";
  document.documentElement.lang = "en";
  if (userAgent !== undefined) {
    Object.defineProperty(navigator, "userAgent", {
      value: userAgent,
      configurable: true,
    });
  } else {
    Object.defineProperty(navigator, "userAgent", {
      value: "Mozilla/5.0 (Windows NT 10.0; Win64; x64)",
      configurable: true,
    });
  }

  let metaDesc = document.querySelector('meta[name="description"]');
  if (!metaDesc) {
    metaDesc = document.createElement("meta");
    metaDesc.setAttribute("name", "description");
    document.head.appendChild(metaDesc);
  }

  const bodyMatch = HTML.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
  if (!bodyMatch) throw new Error("Could not parse site/index.html body");
  document.body.innerHTML = bodyMatch[1].replace(/<script[\s\S]*?<\/script>/gi, "");

  Object.defineProperty(Element.prototype, "scrollIntoView", {
    value: vi.fn(),
    configurable: true,
  });

  if (fetchImpl) {
    vi.stubGlobal("fetch", fetchImpl);
  } else {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
  }

  new Function(JS)();
}

describe("MeetBrief GitHub Pages site", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("enforces [hidden] { display: none !important } and omits Command Palette completely", () => {
    expect(CSS).toMatch(/\[hidden\]\s*\{[^}]*display\s*:\s*none\s*!important/i);
    mountSite();

    expect(document.getElementById("cmd-overlay")).toBeNull();
    expect(document.getElementById("cmd-open-btn")).toBeNull();
    expect(document.getElementById("cmd-input")).toBeNull();
  });

  it("loads with drawers, pipeline, wiped banner, and toast strictly hidden and 0% idle meters", () => {
    mountSite();

    expect((document.getElementById("mobile-nav-panel") as HTMLElement).hidden).toBe(true);
    expect((document.getElementById("sim-pipeline") as HTMLElement).hidden).toBe(true);
    expect((document.getElementById("notes-wiped-banner") as HTMLElement).hidden).toBe(true);
    expect((document.getElementById("notes-bookmarks-block") as HTMLElement).hidden).toBe(true);
    expect((document.getElementById("site-toast") as HTMLElement).hidden).toBe(true);

    expect((document.getElementById("sim-meter-sys") as HTMLElement).style.width).toBe("0%");
    expect((document.getElementById("sim-meter-mic") as HTMLElement).style.width).toBe("0%");

    const capturePanel = document.querySelector('[data-panel="capture"]') as HTMLElement;
    const notesPanel = document.querySelector('[data-panel="notes"]') as HTMLElement;
    const splitPanel = document.querySelector('[data-panel="split"]') as HTMLElement;
    expect(capturePanel.hidden).toBe(false);
    expect(notesPanel.hidden).toBe(true);
    expect(splitPanel.hidden).toBe(true);

    // Proper ARIA tab roles on OS tabs, right-pane tabs, gallery tabs, and transform tabs
    document.querySelectorAll(".os-tab, .rp-tab, .preview-tab, .gallery-tab, .transform-tab").forEach((el) => {
      expect(el.getAttribute("role")).toBe("tab");
      expect(el.hasAttribute("aria-selected")).toBe(true);
    });
  });

  it("runs interactive One-Click Template Transformer across Slack, Jira, Email, Executive, and Obsidian Markdown", () => {
    mountSite();

    const fileLabel = document.getElementById("transform-file-label") as HTMLElement;
    const outputCode = document.getElementById("transform-output-code") as HTMLElement;

    expect(fileLabel.textContent).toBe("slack-update.txt");
    expect(outputCode.textContent).toContain("Q4 Checkout & Latency Review");

    (document.querySelector('[data-tf="jira"]') as HTMLButtonElement).click();
    expect(fileLabel.textContent).toBe("jira-linear-ticket.md");
    expect(outputCode.textContent).toContain("Acceptance Criteria");

    (document.querySelector('[data-tf="email"]') as HTMLButtonElement).click();
    expect(fileLabel.textContent).toBe("follow-up-email.txt");
    expect(outputCode.textContent).toContain("Subject:");

    (document.querySelector('[data-tf="exec"]') as HTMLButtonElement).click();
    expect(fileLabel.textContent).toBe("executive-brief.md");
    expect(outputCode.textContent).toContain("Executive Brief");

    (document.querySelector('[data-tf="markdown"]') as HTMLButtonElement).click();
    expect(fileLabel.textContent).toBe("2026-12-28_q4-checkout-review.md");
    expect(outputCode.textContent).toContain("[!summary]");
    expect(outputCode.textContent).toContain("[!todo]");
  });

  it("runs workflow preview simulator, injects dropped bookmarks into Notes tab, and avoids duplicate toast", () => {
    mountSite();

    const recBtn = document.getElementById("sim-rec-btn") as HTMLButtonElement;
    const pauseBtn = document.getElementById("sim-pause-btn") as HTMLButtonElement;
    const muteBtn = document.getElementById("sim-mute-btn") as HTMLButtonElement;
    const stopBtn = document.getElementById("sim-stop-btn") as HTMLButtonElement;
    const pipeline = document.getElementById("sim-pipeline") as HTMLElement;
    const bmList = document.getElementById("sim-bookmark-list") as HTMLUListElement;

    recBtn.click();
    expect(recBtn.hidden).toBe(true);
    expect(pauseBtn.hidden).toBe(false);
    expect(muteBtn.hidden).toBe(false);
    expect(stopBtn.hidden).toBe(false);
    expect(bmList.children.length).toBe(0);

    vi.advanceTimersByTime(3000);
    expect(document.getElementById("sim-clock")?.textContent).toBe("00:00:03");

    pauseBtn.click();
    expect(pauseBtn.textContent?.trim()).toBe("Resume");
    pauseBtn.click();
    expect(pauseBtn.textContent?.trim()).toBe("Pause");

    muteBtn.click();
    expect(muteBtn.textContent?.trim()).toBe("Unmute mic");

    (document.querySelector('[data-bm-kind="action"]') as HTMLButtonElement).click();
    expect(bmList.children.length).toBe(1);

    vi.advanceTimersByTime(3000);
    expect((document.getElementById("site-toast") as HTMLElement).hidden).toBe(true);

    stopBtn.click();
    expect(pipeline.hidden).toBe(false);

    vi.advanceTimersByTime(2500);
    expect((document.querySelector('[data-panel="notes"]') as HTMLElement).hidden).toBe(false);
    expect((document.getElementById("notes-wiped-banner") as HTMLElement).hidden).toBe(false);
    expect((document.getElementById("site-toast") as HTMLElement).hidden).toBe(true);

    const notesBmBlock = document.getElementById("notes-bookmarks-block") as HTMLElement;
    const notesBmList = document.getElementById("notes-bookmarks-list") as HTMLUListElement;
    expect(notesBmBlock.hidden).toBe(false);
    expect(notesBmList.children.length).toBe(1);
    expect(notesBmList.textContent).toContain("00:00:03");
    expect(notesBmList.textContent).toContain("Action");
  });

  it("defaults Split AI to 100% offline, renders comparison table, and updates gallery & privacy visualizer", () => {
    mountSite();

    const codeEl = document.getElementById("config-preview-code") as HTMLElement;
    const defaultParsed = JSON.parse(codeEl.textContent || "{}");
    expect(defaultParsed.providerId).toBe("ollama");
    expect(defaultParsed.chatModel).toBe("qwen3.5:9b");
    expect(defaultParsed.transcriptionProviderId).toBe("local-whisper");
    expect(defaultParsed.transcriptionModel).toBe("large-v3-turbo");
    expect(document.getElementById("combo-mode")?.textContent).toContain("100% offline");
    expect(codeEl.querySelectorAll(".json-key").length).toBeGreaterThan(0);
    expect(codeEl.querySelectorAll(".json-str").length).toBeGreaterThan(0);
    expect(codeEl.querySelectorAll(".json-bool").length).toBeGreaterThan(0);

    (document.querySelector('[data-preset="fast"]') as HTMLButtonElement).click();
    const fastParsed = JSON.parse(codeEl.textContent || "{}");
    expect(fastParsed.providerId).toBe("openrouter");
    expect(fastParsed.chatModel).toBe("anthropic/claude-sonnet-5-6");
    expect(fastParsed.transcriptionProviderId).toBe("groq");
    expect(fastParsed.transcriptionModel).toBe("whisper-large-v3-turbo");

    (document.querySelector('[data-preset="enterprise"]') as HTMLButtonElement).click();
    const entParsed = JSON.parse(codeEl.textContent || "{}");
    expect(entParsed.providerId).toBe("anthropic");
    expect(entParsed.chatModel).toBe("claude-sonnet-5-6");
    expect(entParsed.transcriptionProviderId).toBe("openai");
    expect(entParsed.transcriptionModel).toBe("gpt-4o-transcribe");

    const chatSelect = document.getElementById("chat-provider-select") as HTMLSelectElement;
    chatSelect.value = "openai";
    chatSelect.dispatchEvent(new Event("change"));
    expect(JSON.parse(codeEl.textContent || "{}").chatModel).toBe("gpt-6.2-sol");

    chatSelect.value = "gemini";
    chatSelect.dispatchEvent(new Event("change"));
    expect(JSON.parse(codeEl.textContent || "{}").chatModel).toBe("gemini-3.8-flash");

    chatSelect.value = "groq";
    chatSelect.dispatchEvent(new Event("change"));
    expect(JSON.parse(codeEl.textContent || "{}").chatModel).toBe("openai/gpt-oss-120b");

    chatSelect.value = "deepseek";
    chatSelect.dispatchEvent(new Event("change"));
    expect(JSON.parse(codeEl.textContent || "{}").chatModel).toBe("deepseek-flash");

    chatSelect.value = "xai";
    chatSelect.dispatchEvent(new Event("change"));
    expect(JSON.parse(codeEl.textContent || "{}").chatModel).toBe("grok-4.7");

    // Comparison table covers MeetBrief, Granola, Meetily, Hyprnote / Anarlog + Obsidian Vault sync
    const compareText = document.getElementById("compare")?.textContent || "";
    expect(compareText).toContain("Granola");
    expect(compareText).toContain("Meetily");
    expect(compareText).toContain("Hyprnote");
    expect(compareText).toContain("obsidian.json");

    // Notes checkboxes & AI Reformat
    const checkboxes = document.querySelectorAll<HTMLInputElement>("#demo-tasks-list input[type='checkbox']");
    expect(document.getElementById("demo-task-count")?.textContent).toBe("1/3");
    checkboxes[1].click();
    expect(document.getElementById("demo-task-count")?.textContent).toBe("2/3");

    (document.querySelector('[data-rp="ai"]') as HTMLButtonElement).click();
    expect((document.querySelector('[data-rp-panel="ai"]') as HTMLElement).hidden).toBe(false);
    (document.querySelector('[data-rf="slack"]') as HTMLButtonElement).click();
    expect(document.getElementById("rf-output")?.textContent).toContain("Q4 Checkout & Latency Review");

    // Gallery tabs
    (document.querySelector('[data-shot="settings"]') as HTMLButtonElement).click();
    expect((document.querySelector('[data-shot-panel="capture"]') as HTMLElement).hidden).toBe(true);
    expect((document.querySelector('[data-shot-panel="settings"]') as HTMLElement).hidden).toBe(false);

    // Privacy visualizer step 4
    (document.querySelector('[data-life="4"]') as HTMLButtonElement).click();
    expect(document.getElementById("fs-step-badge")?.classList.contains("is-wiped")).toBe(true);
    expect(document.getElementById("fs-tree")?.textContent).toContain("deleted");
  });

  it("detects iPhone and Android UAs as mobile without mislabeling macOS or Linux", () => {
    mountSite(undefined, "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148");
    expect((document.getElementById("mobile-desktop-notice") as HTMLElement).hidden).toBe(false);
    expect(document.querySelector(".dl-card.is-recommended")).toBeNull();
    expect((document.querySelector('[data-os-badge="macos"]') as HTMLElement).hidden).toBe(true);

    mountSite(undefined, "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Mobile Safari/537.36");
    expect((document.getElementById("mobile-desktop-notice") as HTMLElement).hidden).toBe(false);
    expect(document.querySelector(".dl-card.is-recommended")).toBeNull();
    expect((document.querySelector('[data-os-badge="linux"]') as HTMLElement).hidden).toBe(true);
  });

  it("binds all real release assets, enables Apple Silicon when aarch64 DMG exists, and ignores legacy ZoomInOut", async () => {
    const fakeReleases = [
      {
        tag_name: "v0.1.0",
        name: "ZoomInOut v0.1.0",
        draft: false,
        assets: [
          {
            name: "ZoomInOut_0.1.0_x64-setup.exe",
            size: 3000000,
            browser_download_url: "https://example.com/ZoomInOut_0.1.0_x64-setup.exe",
          },
        ],
      },
      {
        tag_name: "v0.2.1",
        name: "MeetBrief v0.2.1",
        html_url: "https://github.com/metsanchez/MeetBrief/releases/tag/v0.2.1",
        draft: false,
        assets: [
          {
            name: "MeetBrief_0.2.1_x64-setup.exe",
            size: 5242880,
            browser_download_url: "https://example.com/MeetBrief_0.2.1_x64-setup.exe",
          },
          {
            name: "MeetBrief_0.2.1_x64_en-US.msi",
            size: 6291456,
            browser_download_url: "https://example.com/MeetBrief_0.2.1_x64_en-US.msi",
          },
          {
            name: "MeetBrief_0.2.1_aarch64.dmg",
            size: 7500000,
            browser_download_url: "https://example.com/MeetBrief_0.2.1_aarch64.dmg",
          },
          {
            name: "MeetBrief_0.2.1_x64.dmg",
            size: 7864320,
            browser_download_url: "https://example.com/MeetBrief_0.2.1_x64.dmg",
          },
          {
            name: "MeetBrief_0.2.1_amd64.AppImage",
            size: 83886080,
            browser_download_url: "https://example.com/MeetBrief_0.2.1_amd64.AppImage",
          },
          {
            name: "MeetBrief_0.2.1_amd64.deb",
            size: 8388608,
            browser_download_url: "https://example.com/MeetBrief_0.2.1_amd64.deb",
          },
          {
            name: "MeetBrief-0.2.1-1.x86_64.rpm",
            size: 8388608,
            browser_download_url: "https://example.com/MeetBrief-0.2.1-1.x86_64.rpm",
          },
        ],
      },
    ];

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => fakeReleases,
    });

    mountSite(fetchMock as unknown as typeof fetch);

    for (let i = 0; i < 10; i++) {
      await Promise.resolve();
    }

    expect(document.getElementById("release-pill-text")?.textContent).toBe("v0.2.1 beta");
    expect(document.getElementById("hero-download-btn")?.textContent?.trim()).toBe("Download v0.2.1");
    (document.querySelector('[data-lang="tr"]') as HTMLButtonElement).click();
    expect(document.getElementById("hero-download-btn")?.textContent?.trim()).toBe("v0.2.1 indir");
    (document.querySelector('[data-lang="en"]') as HTMLButtonElement).click();
    expect(document.getElementById("hero-download-btn")?.textContent?.trim()).toBe("Download v0.2.1");
    expect((document.getElementById("dl-win") as HTMLAnchorElement).href).toBe("https://example.com/MeetBrief_0.2.1_x64-setup.exe");
    expect((document.getElementById("dl-win-msi") as HTMLAnchorElement).href).toBe("https://example.com/MeetBrief_0.2.1_x64_en-US.msi");
    expect((document.getElementById("dl-mac-arm") as HTMLAnchorElement).href).toBe("https://example.com/MeetBrief_0.2.1_aarch64.dmg");
    expect((document.getElementById("dl-mac-arm") as HTMLAnchorElement).hasAttribute("aria-disabled")).toBe(false);
    expect((document.getElementById("dl-linux") as HTMLAnchorElement).href).toBe("https://example.com/MeetBrief_0.2.1_amd64.AppImage");
    expect((document.getElementById("dl-linux-deb") as HTMLAnchorElement).href).toBe("https://example.com/MeetBrief_0.2.1_amd64.deb");
    expect((document.getElementById("dl-linux-rpm") as HTMLAnchorElement).href).toBe("https://example.com/MeetBrief-0.2.1-1.x86_64.rpm");

    expect(document.body.textContent).not.toContain("Skype");
    expect(document.body.textContent).toContain("15 meeting apps");

    // Verify dynamic sync even when a newer tag (v0.2.3) ships ahead of static HTML fallback
    const newerFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => [{ tag_name: "v0.2.3", name: "MeetBrief v0.2.3", draft: false, assets: [] }],
    });
    mountSite(newerFetch as unknown as typeof fetch);
    for (let i = 0; i < 10; i++) {
      await Promise.resolve();
    }
    expect(document.getElementById("release-pill-text")?.textContent).toBe("v0.2.3 beta");
    expect(document.getElementById("hero-download-btn")?.textContent?.trim()).toBe("Download v0.2.3");
    (document.querySelector('[data-lang="tr"]') as HTMLButtonElement).click();
    expect(document.getElementById("hero-download-btn")?.textContent?.trim()).toBe("v0.2.3 indir");
    expect(document.title).toBe("MeetBrief — Ayrık AI Toplantı Notları ve Obsidian Markdown Stüdyosu");
    (document.querySelector('[data-lang="en"]') as HTMLButtonElement).click();
    expect(document.title).toBe("MeetBrief — Split-AI Meeting Notes & Obsidian Markdown Studio");
  });

  it("switches EN <-> TR screenshots, localized GitHub doc links, options, and transforms with zero circumflexes", () => {
    mountSite();

    // Default EN screenshots & doc links
    expect(document.querySelector('img[data-shot-img="capture"]')?.getAttribute("src")).toBe("./screenshots/en/capture.png");
    expect(document.querySelector('[data-doc-link="security"]')?.getAttribute("href")).toContain("/SECURITY.md");
    expect(document.querySelector('[data-doc-link="contributing"]')?.getAttribute("href")).toContain("/CONTRIBUTING.md");
    expect(document.querySelector('[data-doc-link="conduct"]')?.getAttribute("href")).toContain("/CODE_OF_CONDUCT.md");
    expect(document.querySelector('[data-doc-link="installGuide"]')?.getAttribute("href")).toContain("/docs/install-first-run.md");

    // Switch to TR
    (document.querySelector('[data-lang="tr"]') as HTMLButtonElement).click();
    expect(document.documentElement.lang).toBe("tr");
    expect(document.body.textContent).not.toMatch(/[\u00e2\u00c2\u00ee\u00ce\u00fb\u00db]/);
    expect(document.querySelector('img[data-shot-img="capture"]')?.getAttribute("src")).toBe("./screenshots/tr/capture.png");
    expect(document.querySelector('img[data-shot-img="notes"]')?.getAttribute("src")).toBe("./screenshots/tr/notes.png");
    expect(document.querySelector('img[data-shot-img="settings"]')?.getAttribute("src")).toBe("./screenshots/tr/settings.png");
    expect(document.querySelector('[data-doc-link="readme"]')?.getAttribute("href")).toContain("/README.tr.md");
    expect(document.querySelector('[data-doc-link="security"]')?.getAttribute("href")).toContain("/SECURITY.tr.md");
    expect(document.querySelector('[data-doc-link="contributing"]')?.getAttribute("href")).toContain("/CONTRIBUTING.tr.md");
    expect(document.querySelector('[data-doc-link="conduct"]')?.getAttribute("href")).toContain("/CODE_OF_CONDUCT.tr.md");
    expect(document.querySelector('[data-doc-link="installGuide"]')?.getAttribute("href")).toContain("/docs/install-first-run.tr.md");
    expect(document.querySelector('option[value="ollama"]')?.textContent).toBe("Ollama (Yerel · qwen3.5:9b)");
    expect(document.getElementById("transform-file-label")?.textContent).toBe("slack-ozeti.txt");
  });

  it("toggles hero preview button, auto-plays privacy steps, and toggles mobile nav drawer", () => {
    mountSite();

    const downloads = document.getElementById("downloads") as HTMLElement;
    expect(downloads.querySelector("#install-commands")).not.toBeNull();
    expect(downloads.querySelectorAll(".os-tab").length).toBe(3);

    (downloads.querySelector('[data-build-os="macos"]') as HTMLButtonElement).click();
    expect(document.getElementById("build-shell-label")?.textContent).toBe("zsh");
    expect(document.getElementById("install-commands")?.textContent).toContain("github.com/metsanchez/MeetBrief.git");

    const heroBtn = document.getElementById("hero-try-demo-btn") as HTMLButtonElement;
    heroBtn.click();
    expect(heroBtn.classList.contains("is-live")).toBe(true);
    expect(document.getElementById("sim-waveform")?.classList.contains("is-active")).toBe(true);

    heroBtn.click();
    vi.advanceTimersByTime(2500);
    expect((document.querySelector('[data-panel="notes"]') as HTMLElement).hidden).toBe(false);
    expect(heroBtn.classList.contains("is-live")).toBe(false);

    const fsPlayBtn = document.getElementById("fs-play-btn") as HTMLButtonElement;
    fsPlayBtn.click();
    expect(fsPlayBtn.classList.contains("is-playing")).toBe(true);
    vi.advanceTimersByTime(4500);
    expect(document.getElementById("fs-step-badge")?.classList.contains("is-wiped")).toBe(true);
    expect(fsPlayBtn.classList.contains("is-playing")).toBe(false);

    const menuBtn = document.getElementById("mobile-menu-btn") as HTMLButtonElement;
    const navPanel = document.getElementById("mobile-nav-panel") as HTMLElement;
    menuBtn.click();
    expect(navPanel.hidden).toBe(false);
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    expect(navPanel.hidden).toBe(true);
  });
});
