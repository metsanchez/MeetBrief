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
    expect((document.getElementById("notes-wiped-banner") as HTMLElement | null)?.hidden ?? true).toBe(true);
    expect((document.getElementById("site-toast") as HTMLElement).hidden).toBe(true);

    expect((document.getElementById("sc-meter-sys") as HTMLElement).style.transform).toBe("scaleX(0)");
    expect((document.getElementById("sc-meter-mic") as HTMLElement).style.transform).toBe("scaleX(0)");
    expect(document.querySelector(".app-preview")).toBeNull();
    expect(document.getElementById("hero-try-demo-btn")?.getAttribute("href")).toBe("#app-showcase");
    expect(document.querySelector(".hero-still")).not.toBeNull();
    expect(document.querySelector(".hero-still-orb")?.textContent).toMatch(/Start Recording/);
    expect(document.querySelector(".hero-still")?.textContent).toContain("Import Audio File");

    // Proper ARIA tab roles on OS tabs, showcase nav, and transform tabs
    document.querySelectorAll(".os-tab, .showcase-nav-btn, .transform-tab").forEach((el) => {
      expect(el.getAttribute("role")).toBe("tab");
      expect(el.hasAttribute("aria-selected")).toBe(true);
    });

    // Apple Silicon .dmg is enabled by default with direct v0.2.2 link even offline
    const macArm = document.getElementById("dl-mac-arm") as HTMLAnchorElement;
    expect(macArm.hasAttribute("aria-disabled")).toBe(false);
    expect(macArm.href).toContain("MeetBrief_0.2.2_aarch64.dmg");
  });

  it("runs interactive One-Click Native-App Transformer across Slack, Jira, Email, Executive, Client, and Obsidian Markdown with zero preamble", () => {
    mountSite();

    const fileLabel = document.getElementById("transform-file-label") as HTMLElement;
    const outputCode = document.getElementById("transform-output-code") as HTMLElement;
    const nativeFrame = document.getElementById("transform-native-frame") as HTMLElement;

    expect(fileLabel.textContent).toBe("slack-update.txt");
    expect(nativeFrame.querySelector(".native-slack")).not.toBeNull();
    expect(outputCode.textContent).toContain("Q4 Checkout & Latency Review");
    expect(outputCode.textContent).toMatch(/^\*Q4 Checkout/);
    expect(outputCode.textContent).toContain("• Summary:");
    expect(outputCode.textContent).toContain("☐");
    expect(outputCode.textContent).not.toContain("**");
    expect(outputCode.textContent).not.toMatch(/^Here is/i);

    (document.querySelector('[data-tf="jira"]') as HTMLButtonElement).click();
    expect(fileLabel.textContent).toBe("jira-linear-ticket.md");
    expect(nativeFrame.querySelector(".native-jira")).not.toBeNull();
    expect(outputCode.textContent).toContain("## ");
    expect(outputCode.textContent).toContain("**Priority:**");
    expect(outputCode.textContent).toContain("Acceptance criteria:");
    expect(nativeFrame.querySelectorAll(".nf-jira-card").length).toBeGreaterThan(1);

    (document.querySelector('[data-tf="email"]') as HTMLButtonElement).click();
    expect(fileLabel.textContent).toBe("follow-up-email.txt");
    expect(nativeFrame.querySelector(".native-email")).not.toBeNull();
    expect(outputCode.textContent).toContain("Subject:");
    expect(outputCode.textContent).toContain("Action items:");
    expect(outputCode.textContent).toContain("— Selin — Tuesday");
    expect(outputCode.textContent).toMatch(/Thanks\s*$/);
    expect(outputCode.textContent).not.toContain("| Task |");
    expect(nativeFrame.querySelector(".nf-mail-table")).toBeNull();
    expect(nativeFrame.textContent).not.toMatch(/Best,\s*$/);

    (document.querySelector('[data-tf="exec"]') as HTMLButtonElement).click();
    expect(fileLabel.textContent).toBe("executive-brief.md");
    expect(outputCode.textContent).toMatch(/^Outcome:/);
    expect(outputCode.textContent).toContain("165 ms");
    expect((outputCode.textContent || "").split("\n").filter((line) => line.startsWith("- ")).length).toBeLessThanOrEqual(5);

    (document.querySelector('[data-tf="keys"]') as HTMLButtonElement).click();
    expect(fileLabel.textContent).toBe("key-takeaways.md");
    expect(nativeFrame.querySelector(".native-keys")).not.toBeNull();
    expect(outputCode.textContent).toContain("Owners:");
    expect(outputCode.textContent).toContain("Mert — ");

    (document.querySelector('[data-tf="detail"]') as HTMLButtonElement).click();
    expect(fileLabel.textContent).toBe("detailed-breakdown.md");
    expect(outputCode.textContent).toContain("## Composite checkout index");
    expect(outputCode.textContent).toContain("Rationale:");
    expect(outputCode.textContent).toContain("Options weighed:");
    expect(outputCode.textContent).toContain("## Open questions");

    (document.querySelector('[data-tf="client"]') as HTMLButtonElement).click();
    expect(fileLabel.textContent).toBe("client-recap.txt");
    expect(outputCode.textContent).toContain("Shared goal:");
    expect(outputCode.textContent).toContain("Work and dates:");

    (document.querySelector('[data-tf="en"]') as HTMLButtonElement).click();
    expect(fileLabel.textContent).toBe("q4-checkout-review.en.md");
    expect(outputCode.textContent).toContain("[!summary]");

    (document.querySelector('[data-tf="tr"]') as HTMLButtonElement).click();
    expect(fileLabel.textContent).toBe("q4-odeme-incelemesi.tr.md");
    expect(outputCode.textContent).toContain("Yönetici Özeti");

    (document.querySelector('[data-tf="markdown"]') as HTMLButtonElement).click();
    expect(fileLabel.textContent).toBe("2026-12-28_q4-checkout-review.md");
    expect(nativeFrame.querySelector(".native-markdown")).not.toBeNull();
    expect(outputCode.textContent).toContain("[!summary]");
    expect(outputCode.textContent).toContain("[!todo]");

    const leadIn = /^(here is|here's|işte|asagida|aşağıda)\b/i;
    ["slack", "jira", "email", "exec", "keys", "detail", "client", "en", "tr", "markdown"].forEach((kind) => {
      (document.querySelector(`[data-tf="${kind}"]`) as HTMLButtonElement).click();
      const body = (document.getElementById("transform-output-code")?.textContent || "").trim();
      const frameText = (document.getElementById("transform-native-frame")?.textContent || "").trim();
      expect(body).not.toMatch(leadIn);
      expect(frameText).not.toMatch(leadIn);
      expect(body.toLowerCase()).not.toContain("here is what we locked");
      expect(frameText.toLowerCase()).not.toContain("here is your");
    });
  });

  it("navigates the interactive living desktop app showcase across Capture, Notes, AI Assistant, Tasks, and Settings", () => {
    mountSite();

    expect(document.querySelectorAll(".sc-tpl-pill").length).toBe(9);
    expect(document.querySelector(".sc-tpl-grid")).not.toBeNull();
    expect(document.getElementById("sc-rec-toggle")?.classList.contains("sc-record-orb")).toBe(true);
    expect(document.querySelectorAll("[data-sc-jump]").length).toBe(9);
    expect((document.querySelector('[data-sc-panel="notes"]') as HTMLElement).hidden).toBe(false);
    expect((document.querySelector('[data-sc-panel="capture"]') as HTMLElement).hidden).toBe(true);
    (document.querySelector('[data-sc-view="capture"]') as HTMLButtonElement).click();
    (document.getElementById("sc-rec-toggle") as HTMLButtonElement).click();
    expect((document.getElementById("sc-pause-btn") as HTMLButtonElement).hidden).toBe(false);
    (document.getElementById("sc-pause-btn") as HTMLButtonElement).click();
    expect(document.getElementById("sc-pause-btn")?.textContent?.trim()).toBe("Resume");
    (document.getElementById("sc-mute-btn") as HTMLButtonElement).click();
    expect(document.getElementById("sc-mute-btn")?.textContent?.trim()).toBe("Mic Muted");
    (document.getElementById("sc-stop-btn") as HTMLButtonElement).click();
    expect((document.querySelector('[data-sc-panel="notes"]') as HTMLElement).hidden).toBe(false);

    (document.querySelector('[data-sc-view="notes"]') as HTMLButtonElement).click();
    expect((document.querySelector('[data-sc-panel="notes"]') as HTMLElement).hidden).toBe(false);
    expect((document.querySelector('[data-sc-panel="capture"]') as HTMLElement).hidden).toBe(true);

    (document.querySelector('[data-sc-view="ai"]') as HTMLButtonElement).click();
    (document.querySelector('[data-sc-q="ios"]') as HTMLButtonElement).click();
    expect(document.getElementById("sc-ai-answer")?.textContent).toContain("@Selin");

    (document.querySelector('[data-sc-view="tasks"]') as HTMLButtonElement).click();
    (document.querySelector('[data-sc-filter="done"]') as HTMLButtonElement).click();
    const visibleDone = Array.from(document.querySelectorAll("#sc-global-tasks li")).filter((li) => !(li as HTMLElement).hidden);
    expect(visibleDone.length).toBe(1);

    (document.querySelector('[data-sc-view="settings"]') as HTMLButtonElement).click();
    expect((document.querySelector('[data-sc-panel="settings"]') as HTMLElement).hidden).toBe(false);
    expect(document.getElementById("sc-setup-wizard")).not.toBeNull();
    expect(document.querySelector(".sc-settings-cats")?.textContent).toMatch(/Capture/);
    expect(document.querySelectorAll(".sc-cat-btn .sc-nav-icon, .sc-cat-btn svg").length).toBe(5);
    (document.querySelector('[data-sc-cat="ai"]') as HTMLButtonElement).click();
    expect((document.querySelector('[data-sc-cat-panel="ai"]') as HTMLElement).hidden).toBe(false);
    expect(document.querySelector('[data-sc-cat-panel="ai"]')?.textContent).toMatch(/Local Server Discovery/i);
    expect(document.getElementById("sc-scan-btn")?.textContent).toMatch(/Scan Local Servers/);
    (document.getElementById("sc-scan-btn") as HTMLButtonElement).click();
    expect((document.getElementById("sc-scan-btn") as HTMLButtonElement).disabled).toBe(true);
    vi.advanceTimersByTime(700);
    expect((document.getElementById("sc-scan-btn") as HTMLButtonElement).disabled).toBe(false);
  });

  it("runs the showcase capture deck, injects a dropped bookmark, and avoids a duplicate toast", () => {
    mountSite();

    (document.querySelector('[data-sc-view="capture"]') as HTMLButtonElement).click();
    const recBtn = document.getElementById("sc-rec-toggle") as HTMLButtonElement;
    const pauseBtn = document.getElementById("sc-pause-btn") as HTMLButtonElement;
    const muteBtn = document.getElementById("sc-mute-btn") as HTMLButtonElement;
    const stopBtn = document.getElementById("sc-stop-btn") as HTMLButtonElement;

    recBtn.click();
    expect(recBtn.hidden).toBe(true);
    expect(pauseBtn.hidden).toBe(false);
    expect(muteBtn.hidden).toBe(false);
    expect(stopBtn.hidden).toBe(false);

    vi.advanceTimersByTime(3000);
    expect(document.getElementById("sc-cap-clock")?.textContent).toBe("00:00:03");

    pauseBtn.click();
    expect(pauseBtn.textContent?.trim()).toBe("Resume");
    pauseBtn.click();
    expect(pauseBtn.textContent?.trim()).toBe("Pause");

    muteBtn.click();
    expect(muteBtn.textContent?.trim()).toBe("Mic Muted");

    const bmList = document.getElementById("sc-bookmark-list") as HTMLUListElement;
    (document.querySelector('[data-bm-kind="action"]') as HTMLButtonElement).click();
    expect(bmList.children.length).toBe(1);
    expect(bmList.textContent).toContain("00:00:03");
    expect(bmList.textContent).toContain("Action");

    vi.advanceTimersByTime(3000);
    expect((document.getElementById("site-toast") as HTMLElement).hidden).toBe(true);

    stopBtn.click();
    expect((document.querySelector('[data-sc-panel="notes"]') as HTMLElement).hidden).toBe(false);
    expect((document.getElementById("site-toast") as HTMLElement).hidden).toBe(true);
  });

  it("defaults Split AI to 100% offline, renders comparison table, and updates gallery & privacy visualizer", () => {
    mountSite();

    const codeEl = document.getElementById("config-preview-code") as HTMLElement;
    const defaultParsed = JSON.parse(codeEl.textContent || "{}");
    expect(defaultParsed.providerId).toBe("ollama");
    expect(defaultParsed.chatModel).toBe("auto-detected-model");
    expect(defaultParsed.transcriptionProviderId).toBe("local-whisper");
    expect(defaultParsed.transcriptionModel).toBe("auto-detected-model");
    expect(codeEl.textContent).not.toContain("qwen3.5:9b");
    expect(HTML + JS).not.toContain("qwen3.5:9b");
    expect(document.getElementById("sc-ollama-model")?.textContent).toMatch(/any installed local model/i);
    expect(document.querySelector('option[value="ollama"]')?.textContent).toMatch(/any installed model/i);
    expect(document.getElementById("combo-mode")?.textContent).toContain("100% offline");
    expect(codeEl.querySelectorAll(".json-key").length).toBeGreaterThan(0);
    expect(codeEl.querySelectorAll(".json-str").length).toBeGreaterThan(0);
    expect(codeEl.querySelectorAll(".json-bool").length).toBeGreaterThan(0);

    (document.querySelector('[data-preset="fast"]') as HTMLButtonElement).click();
    const fastParsed = JSON.parse(codeEl.textContent || "{}");
    expect(fastParsed.providerId).toBe("openrouter");
    expect(fastParsed.chatModel).toBe("auto-fetched-from-provider");
    expect(fastParsed.transcriptionProviderId).toBe("groq");
    expect(fastParsed.transcriptionModel).toBe("auto-fetched-from-provider");

    (document.querySelector('[data-preset="enterprise"]') as HTMLButtonElement).click();
    const entParsed = JSON.parse(codeEl.textContent || "{}");
    expect(entParsed.providerId).toBe("anthropic");
    expect(entParsed.chatModel).toBe("auto-fetched-from-provider");
    expect(entParsed.transcriptionProviderId).toBe("openai");
    expect(entParsed.transcriptionModel).toBe("auto-fetched-from-provider");

    // Comparison table covers MeetBrief, Granola, Meetily, Hyprnote / Anarlog + Obsidian Vault sync
    const compareText = document.getElementById("compare")?.textContent || "";
    expect(compareText).toContain("Granola");
    expect(compareText).toContain("Meetily");
    expect(compareText).toContain("Hyprnote");
    expect(compareText).toContain("obsidian.json");

    // Showcase note checkboxes
    const checkboxes = document.querySelectorAll<HTMLInputElement>("#sc-note-tasks-list input[type='checkbox']");
    expect(document.getElementById("sc-note-task-count")?.textContent).toBe("1/3");
    checkboxes[1].click();
    expect(document.getElementById("sc-note-task-count")?.textContent).toBe("2/3");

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
    expect(document.title).toBe("MeetBrief · Bilgisayarınızda toplantı notları");
    (document.querySelector('[data-lang="en"]') as HTMLButtonElement).click();
    expect(document.title).toBe("MeetBrief · Meeting notes on your computer");
  });

  it("switches EN <-> TR localized GitHub doc links, options, showcase, and transforms with zero circumflexes", () => {
    mountSite();

    // Default EN doc links
    expect(document.querySelector('[data-doc-link="security"]')?.getAttribute("href")).toContain("/SECURITY.md");
    expect(document.querySelector('[data-doc-link="contributing"]')?.getAttribute("href")).toContain("/CONTRIBUTING.md");
    expect(document.querySelector('[data-doc-link="conduct"]')?.getAttribute("href")).toContain("/CODE_OF_CONDUCT.md");
    expect(document.querySelector('[data-doc-link="installGuide"]')?.getAttribute("href")).toContain("/docs/install-first-run.md");

    // Switch to TR
    (document.querySelector('[data-lang="tr"]') as HTMLButtonElement).click();
    expect(document.documentElement.lang).toBe("tr");
    expect(document.body.textContent).not.toMatch(/[\u00e2\u00c2\u00ee\u00ce\u00fb\u00db]/);
    expect(document.querySelector('[data-doc-link="readme"]')?.getAttribute("href")).toContain("/README.tr.md");
    expect(document.querySelector('[data-doc-link="security"]')?.getAttribute("href")).toContain("/SECURITY.tr.md");
    expect(document.querySelector('[data-doc-link="contributing"]')?.getAttribute("href")).toContain("/CONTRIBUTING.tr.md");
    expect(document.querySelector('[data-doc-link="conduct"]')?.getAttribute("href")).toContain("/CODE_OF_CONDUCT.tr.md");
    expect(document.querySelector('[data-doc-link="installGuide"]')?.getAttribute("href")).toContain("/docs/install-first-run.tr.md");
    expect(document.querySelector('option[value="ollama"]')?.textContent).toBe("Ollama (Yerel · kurulu herhangi bir model)");
    expect(document.getElementById("transform-file-label")?.textContent).toBe("slack-ozeti.txt");
    (document.querySelector('[data-tf="jira"]') as HTMLButtonElement).click();
    expect(document.getElementById("transform-output-code")?.textContent).toContain("**Öncelik:**");
    expect(document.getElementById("transform-output-code")?.textContent).toContain("Kabul kriterleri:");
    (document.querySelector('[data-tf="email"]') as HTMLButtonElement).click();
    expect(document.getElementById("transform-output-code")?.textContent).toContain("Konu:");
    expect(document.getElementById("transform-output-code")?.textContent).toContain("Aksiyonlar:");
    expect(document.getElementById("sc-ollama-model")?.textContent).toMatch(/herhangi bir yerel model/i);
    expect(document.body.textContent).toContain("9 AI dönüştürme");
  });

  it("keeps the static Apple Silicon link and refreshes offline download meta when language changes", async () => {
    mountSite();
    for (let i = 0; i < 10; i++) {
      await Promise.resolve();
    }

    const arm = document.getElementById("dl-mac-arm") as HTMLAnchorElement;
    expect(arm.hasAttribute("aria-disabled")).toBe(false);
    expect(arm.getAttribute("href")).toContain("MeetBrief_0.2.2_aarch64.dmg");
    const winHref = (document.getElementById("dl-win") as HTMLAnchorElement).getAttribute("href") || "";
    const hrefVersion = (winHref.match(/\/download\/(v[\d.]+)\//) || [])[1];
    expect(hrefVersion).toBeTruthy();
    expect(document.getElementById("dl-win-meta")?.textContent).toContain(hrefVersion);
    expect(document.getElementById("dl-mac-meta")?.textContent).toContain(hrefVersion);
    expect(document.getElementById("dl-win-meta")?.textContent).not.toMatch(/loading/i);
    expect(document.getElementById("dl-mac-meta")?.textContent).not.toMatch(/loading/i);
    expect(document.getElementById("dl-linux-meta")?.textContent).not.toMatch(/loading/i);

    (document.querySelector('[data-lang="tr"]') as HTMLButtonElement).click();
    expect(document.getElementById("dl-win-meta")?.textContent).toContain("v0.2.2");
    expect(document.getElementById("dl-mac-meta")?.textContent).toContain("v0.2.2");
    expect(document.getElementById("dl-linux-meta")?.textContent).toContain("v0.2.2");
    expect(document.getElementById("dl-win-meta")?.textContent).not.toContain("yükleniyor");

    (document.querySelector('[data-lang="en"]') as HTMLButtonElement).click();
    expect(document.getElementById("dl-mac-meta")?.textContent).toMatch(/v0\.2\.2/);
    expect(document.getElementById("dl-mac-meta")?.textContent).not.toMatch(/loading/i);
    expect(arm.getAttribute("href")).toContain("MeetBrief_0.2.2_aarch64.dmg");
  });

  it("picks the newest release per platform when the latest release is missing macOS Apple Silicon DMG", async () => {
    const partialReleases = [
      {
        tag_name: "v0.4.0",
        name: "MeetBrief v0.4.0",
        html_url: "https://github.com/metsanchez/MeetBrief/releases/tag/v0.4.0",
        draft: false,
        assets: [
          {
            name: "MeetBrief_0.4.0_x64-setup.exe",
            size: 5242880,
            browser_download_url: "https://example.com/MeetBrief_0.4.0_x64-setup.exe",
          },
          {
            name: "MeetBrief_0.4.0_amd64.AppImage",
            size: 83886080,
            browser_download_url: "https://example.com/MeetBrief_0.4.0_amd64.AppImage",
          },
        ],
      },
      {
        tag_name: "v0.3.0",
        name: "MeetBrief v0.3.0",
        html_url: "https://github.com/metsanchez/MeetBrief/releases/tag/v0.3.0",
        draft: false,
        assets: [
          {
            name: "MeetBrief_0.3.0_aarch64.dmg",
            size: 7500000,
            browser_download_url: "https://example.com/MeetBrief_0.3.0_aarch64.dmg",
          },
          {
            name: "MeetBrief_0.3.0_x64.dmg",
            size: 7864320,
            browser_download_url: "https://example.com/MeetBrief_0.3.0_x64.dmg",
          },
        ],
      },
    ];

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => partialReleases,
    });
    mountSite(fetchMock as unknown as typeof fetch);
    for (let i = 0; i < 10; i++) {
      await Promise.resolve();
    }

    expect(document.getElementById("release-pill-text")?.textContent).toBe("v0.4.0 beta");
    expect((document.getElementById("dl-win") as HTMLAnchorElement).href).toBe("https://example.com/MeetBrief_0.4.0_x64-setup.exe");
    expect(document.getElementById("dl-win-meta")?.textContent).toContain("0.4.0");
    expect((document.getElementById("dl-mac-arm") as HTMLAnchorElement).href).toBe("https://example.com/MeetBrief_0.3.0_aarch64.dmg");
    expect(document.getElementById("dl-mac-meta")?.textContent).toContain("v0.3.0");
  });

  it("points the hero CTA at the showcase, auto-plays privacy steps, and toggles mobile nav drawer", () => {
    mountSite();

    const downloads = document.getElementById("downloads") as HTMLElement;
    expect(downloads.querySelector("#install-commands")).not.toBeNull();
    expect(downloads.querySelectorAll(".os-tab").length).toBe(3);

    (downloads.querySelector('[data-build-os="macos"]') as HTMLButtonElement).click();
    expect(document.getElementById("build-shell-label")?.textContent).toBe("zsh");
    expect(document.getElementById("install-commands")?.textContent).toContain("github.com/metsanchez/MeetBrief.git");

    const heroBtn = document.getElementById("hero-try-demo-btn") as HTMLAnchorElement;
    expect(heroBtn.tagName).toBe("A");
    expect(heroBtn.getAttribute("href")).toBe("#app-showcase");
    expect(document.getElementById("app-showcase")).not.toBeNull();
    expect(document.body.textContent).not.toContain("Nothing here is a still photograph");
    expect(document.body.textContent).not.toContain("Bu bir fotoğraf değil");
    expect(document.body.textContent).not.toContain("the same Tauri 2 + Rust screens");
    expect(document.body.textContent).toMatch(/clickable HTML replica/i);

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

  it("keeps transform picker compact, streams a destination rewrite, and disables motion under reduced motion", () => {
    mountSite();

    const tabs = document.querySelector(".transform-tabs") as HTMLElement;
    expect(getComputedStyle(tabs).display === "grid" || CSS.includes("grid-template-columns")).toBe(true);
    expect(document.querySelectorAll(".transform-tab").length).toBe(10);

    (document.querySelector('[data-tf="email"]') as HTMLButtonElement).click();
    const frame = document.getElementById("transform-native-frame") as HTMLElement;
    expect(frame.classList.contains("is-streaming") || frame.querySelector(".is-streaming, .nf-stream-line")).toBeTruthy();
    expect(document.getElementById("transform-output-code")?.textContent).toContain("Subject:");
    expect(frame.textContent).toContain("Thanks");

    expect(CSS).toMatch(/@media \(prefers-reduced-motion: reduce\)[\s\S]*animation:\s*none/);
    expect(CSS).toMatch(/prefers-reduced-motion: reduce[\s\S]*\.hero-copy/);
    expect(JS).toContain("prefers-reduced-motion");
    expect(JS).toContain("stopShowcaseTour");
  });

  it("keeps a complete hero still, a short lead, and a phone layout that shows the product", () => {
    mountSite();

    const lead = document.querySelector(".hero-lead")?.textContent || "";
    expect(lead.length).toBeLessThan(180);
    expect(lead).not.toMatch(/CORS|17 presets|Ollama/i);
    expect(document.querySelector(".hero-still-import")).not.toBeNull();
    expect(document.querySelector(".hero-still-consent")).not.toBeNull();
    expect(CSS).toMatch(/\.hero-still\s*\{[^}]*overflow:\s*visible/);
    expect(CSS).toMatch(/@media \(max-width: 1024px\)[\s\S]*\.hero-still/);
    expect(HTML.indexOf("hero-still")).toBeLessThan(HTML.indexOf("hero-spec-strip"));

    (document.querySelector('[data-lang="tr"]') as HTMLButtonElement).click();
    const trLead = document.querySelector(".hero-lead")?.textContent || "";
    expect(trLead.length).toBeLessThan(180);
    expect(trLead).not.toMatch(/CORS|Ollama/i);
  });

  it("follows the download button version and uses a version-free fallback when the version is unknown", async () => {
    mountSite();
    for (let i = 0; i < 10; i++) {
      await Promise.resolve();
    }

    const win = document.getElementById("dl-win") as HTMLAnchorElement;
    const version = ((win.getAttribute("href") || "").match(/\/download\/(v[\d.]+)\//) || [])[1];
    expect(document.getElementById("dl-win-meta")?.textContent).toContain(version);

    ["dl-win", "dl-win-msi", "dl-mac-arm", "dl-mac-x64", "dl-linux", "dl-linux-deb", "dl-linux-rpm"].forEach((id) => {
      const link = document.getElementById(id) as HTMLAnchorElement | null;
      if (link) link.setAttribute("href", "https://github.com/metsanchez/MeetBrief/releases");
    });
    (document.querySelector('[data-lang="tr"]') as HTMLButtonElement).click();
    const unknownMeta = document.getElementById("dl-win-meta")?.textContent || "";
    expect(unknownMeta).not.toMatch(/v\d+\.\d+/);
    expect(unknownMeta).not.toMatch(/loading|yükleniyor/i);
    expect(unknownMeta.length).toBeGreaterThan(8);
  });

  it("switches the hero still and every showcase view to Turkish with no leftover English labels", () => {
    mountSite();
    (document.querySelector('[data-lang="tr"]') as HTMLButtonElement).click();

    const englishLabels = [
      "TEMPLATE",
      "Detailed Notes",
      "Key Points",
      "Start Recording",
      "Import Audio File",
      "Retrospective",
      "Client Call",
      "Tech Review",
      "Weekly Infra Sync",
      "3 open tasks",
      "Meeting title (optional)",
      "Google Meet detected",
      "AI Assistant",
      "Setup Wizard",
      "Scan Local Servers",
      "Meeting Mode",
      "Microphone Only",
      "Default Microphone",
      "Background (Fast)",
      "Recording Mode",
      "Local Server Discovery",
      "Split View",
      "Live Bookmarks",
      "Stop Recording",
      "System Audio",
      "RECORDING",
      "Copy Open Tasks",
      "ONE-CLICK TRANSFORMS",
      "One-Click Transforms",
      "CHAT WITH MEETING NOTE",
      "Chat with Meeting Note",
      "Cancel Recording",
      "AI Asistan",
      "Aksiyon maddeleri",
      "Capture & Detection",
      "Language & Templates",
      "AI & Providers",
      "Storage & Obsidian",
      "Appearance & Shortcuts",
    ];

    const collect = () => {
      const hero = document.querySelector(".hero-still")?.textContent || "";
      const showcase = document.getElementById("app-showcase")?.textContent || "";
      return hero + "\n" + showcase;
    };

    const assertTurkishReplica = (blob: string) => {
      englishLabels.forEach((label) => {
        expect(blob).not.toContain(label);
      });
    };

    expect(document.querySelector(".hero-still")?.textContent).toContain("Kaydı Başlat");
    expect(document.querySelector(".hero-still")?.textContent).toContain("Ses Dosyası İçe Aktar");
    expect(document.querySelector(".hero-still")?.textContent).toContain("Şablon");
    expect(document.querySelector(".hero-still")?.textContent).toContain("Detaylı Not");
    expect(document.querySelector(".hero-still")?.textContent).toContain("Ana noktalar");
    expect(document.querySelector(".hero-still")?.textContent).toContain("Toplantı adı (isteğe bağlı)");
    assertTurkishReplica(collect());

    (document.querySelector('[data-sc-view="capture"]') as HTMLButtonElement).click();
    expect(document.getElementById("sc-panel-capture")?.textContent).toContain("Kaydı Başlat");
    expect(document.getElementById("sc-panel-capture")?.textContent).toContain("Ses Dosyası İçe Aktar");
    assertTurkishReplica(collect());

    (document.getElementById("sc-rec-toggle") as HTMLButtonElement).click();
    expect(document.getElementById("sc-panel-capture")?.textContent).toContain("Kaydı Bitir");
    expect(document.getElementById("sc-panel-capture")?.textContent).toContain("Sistem Sesi");
    assertTurkishReplica(collect());
    (document.getElementById("sc-stop-btn") as HTMLButtonElement).click();

    (document.querySelector('[data-sc-view="notes"]') as HTMLButtonElement).click();
    expect(document.getElementById("sc-panel-notes")?.textContent).toContain("Yan Yana");
    expect(document.getElementById("sc-panel-notes")?.textContent).toContain("Transkript");
    assertTurkishReplica(collect());

    (document.querySelector('[data-sc-view="ai"]') as HTMLButtonElement).click();
    expect(document.getElementById("sc-panel-ai")?.textContent).toContain("Hızlı dönüşümler");
    expect(document.querySelector('[data-sc-view="ai"]')?.textContent).toContain("Yapay zeka");
    assertTurkishReplica(collect());

    (document.querySelector('[data-sc-view="tasks"]') as HTMLButtonElement).click();
    expect(document.getElementById("sc-panel-tasks")?.textContent).toContain("Açık Görevleri Kopyala");
    assertTurkishReplica(collect());

    (document.querySelector('[data-sc-view="settings"]') as HTMLButtonElement).click();
    expect(document.getElementById("sc-setup-wizard")?.textContent).toContain("Kurulum Sihirbazı");
    expect(document.getElementById("sc-panel-settings")?.textContent).toContain("Toplantı Modu");
    (document.querySelector('[data-sc-cat="ai"]') as HTMLButtonElement).click();
    expect(document.getElementById("sc-scan-btn")?.textContent).toContain("Yerel Sunucuları Tara");
    (document.getElementById("sc-scan-btn") as HTMLButtonElement).click();
    vi.advanceTimersByTime(700);
    (document.querySelector('[data-lang="en"]') as HTMLButtonElement).click();
    (document.querySelector('[data-lang="tr"]') as HTMLButtonElement).click();
    expect(document.getElementById("sc-ollama-model")?.textContent).toMatch(/yerel model/i);
    expect(document.getElementById("sc-whisper-model")?.textContent).toMatch(/Whisper/i);
    expect(document.getElementById("sc-ollama-model")?.textContent).not.toMatch(/fetched live/i);
    assertTurkishReplica(collect());
  });

  it("leads the hero in plain language and keeps technical specs off the first screen", () => {
    mountSite();

    const title = document.querySelector(".hero h1")?.textContent || "";
    const lead = document.querySelector(".hero-lead")?.textContent || "";
    const specs = document.querySelector(".hero-spec-strip")?.textContent || "";
    const firstScreen = title + " " + lead + " " + specs;

    expect(title).not.toMatch(/Split-AI|Split AI/i);
    expect(firstScreen).toMatch(/bot/i);
    expect(firstScreen).toMatch(/computer|your own/i);
    expect(firstScreen).toMatch(/AI you choose|whatever AI|the AI you/i);
    expect(firstScreen).toMatch(/delet|gone|wipe/i);
    expect(specs).not.toMatch(/17|loopback|preset/i);
    expect(document.body.textContent).not.toMatch(/Qwen/i);

    (document.querySelector('[data-lang="tr"]') as HTMLButtonElement).click();
    const trTitle = document.querySelector(".hero h1")?.textContent || "";
    const trLead = document.querySelector(".hero-lead")?.textContent || "";
    const trSpecs = document.querySelector(".hero-spec-strip")?.textContent || "";
    expect(trTitle).not.toMatch(/Ayrık/);
    expect(trTitle + " " + trLead).toMatch(/bot/i);
    expect(trTitle + " " + trLead).toMatch(/bilgisayar/i);
    expect(trSpecs).not.toMatch(/17|loopback|preset|hazır ayar/i);
    expect(document.body.textContent).not.toMatch(/Qwen/i);
  });

  it("matches Capture rectangles, a fine recording meter, and a Notes split view, and keeps the demo meeting about checkout work", () => {
    mountSite();

    const pill = document.querySelector(".sc-tpl-grid .sc-tpl-pill") as HTMLElement;
    const radius = getComputedStyle(pill).borderRadius;
    expect(radius === "999px" || radius === "50%" || CSS.includes(".sc-tpl-pill") && /border-radius:\s*999px/.test(CSS) && !CSS.includes(".sc-tpl-grid .sc-tpl-pill")).toBe(false);
    expect(CSS).toMatch(/\.sc-tpl-grid \.sc-tpl-pill\s*\{[^}]*border-radius:\s*6px/);
    expect(CSS).toMatch(/\.hero-still-grid span\s*\{[^}]*border:/);

    (document.querySelector('[data-sc-view="capture"]') as HTMLButtonElement).click();
    (document.getElementById("sc-rec-toggle") as HTMLButtonElement).click();
    expect(document.querySelectorAll("#sc-waveform span").length).toBeGreaterThanOrEqual(40);
    expect(CSS).toMatch(/\.sc-waveform span\s*\{[^}]*min-width:\s*1px/);
    expect(CSS).toMatch(/\.sc-waveform\.sim-waveform\.is-active span:nth-child\(n\)/);
    (document.getElementById("sc-stop-btn") as HTMLButtonElement).click();

    (document.querySelector('[data-sc-view="notes"]') as HTMLButtonElement).click();
    const notes = document.getElementById("sc-panel-notes") as HTMLElement;
    expect(notes.querySelector(".sc-note-split")).not.toBeNull();
    expect((document.getElementById("sc-note-doc") as HTMLElement).hidden).toBe(false);
    expect((document.getElementById("sc-note-tx") as HTMLElement).hidden).toBe(false);
    expect(notes.textContent).toMatch(/Split View|Yan Yana/);

    const demoBlob = [
      document.getElementById("sc-panel-notes")?.textContent || "",
      document.getElementById("transform-output-code")?.textContent || "",
    ].join("\n");
    expect(demoBlob).not.toMatch(/auto-wipe|temporary meeting audio|Temporary meeting audio|MeetBrief/i);
    (document.querySelector('[data-tf="keys"]') as HTMLButtonElement).click();
    expect(document.getElementById("transform-output-code")?.textContent).not.toMatch(/Temporary meeting audio|geçici toplantı sesi|auto-wipe/i);
    expect(document.getElementById("sc-note-doc")?.textContent).not.toMatch(/auto-wipe|temporary meeting audio|geçici toplantı sesi/i);
  });

  it("matches current app labels on the replica, shows Cancel Recording, and uses rectangle transform chips", () => {
    mountSite();

    expect(document.querySelector('[data-sc-view="ai"]')?.textContent).toContain("AI Assistant");
    expect(document.querySelector('[data-sc-note-tab="ai"]')?.textContent).toContain("AI Assistant");
    expect(document.getElementById("sc-panel-ai")?.textContent).toContain("One-Click Transforms");
    expect(document.getElementById("sc-panel-ai")?.textContent).toContain("Chat with Meeting Note");
    expect(document.getElementById("sc-panel-notes")?.textContent).toContain("Action Items");
    expect(document.getElementById("sc-panel-ai")?.textContent).not.toContain("TEK TIKLA");
    expect(CSS).toMatch(/\.tpl-chip\s*\{[^}]*border-radius:\s*6px/);
    expect(CSS).not.toMatch(/\.tpl-chip\s*\{[^}]*border-radius:\s*999px/);

    (document.querySelector('[data-sc-view="capture"]') as HTMLButtonElement).click();
    (document.getElementById("sc-rec-toggle") as HTMLButtonElement).click();
    const cancelBtn = document.getElementById("sc-cancel-btn") as HTMLButtonElement;
    expect(cancelBtn).not.toBeNull();
    expect(cancelBtn.hidden).toBe(false);
    expect(cancelBtn.textContent?.trim()).toBe("Cancel Recording");
    expect(document.getElementById("sc-mute-btn")?.textContent?.trim()).toBe("Mic On");
    (document.getElementById("sc-mute-btn") as HTMLButtonElement).click();
    expect(document.getElementById("sc-mute-btn")?.textContent?.trim()).toBe("Mic Muted");
    cancelBtn.click();
    expect(cancelBtn.textContent?.trim()).toBe("Are you sure? Recording will be deleted");
    cancelBtn.click();
    expect((document.getElementById("sc-capture-idle") as HTMLElement).hidden).toBe(false);
    expect((document.querySelector('[data-sc-panel="notes"]') as HTMLElement).hidden).toBe(true);
    expect((document.getElementById("sc-cancel-btn") as HTMLButtonElement).hidden).toBe(true);

    (document.querySelector('[data-lang="tr"]') as HTMLButtonElement).click();
    expect(document.querySelector(".hero-still")?.textContent).toContain("Ana noktalar");
    expect(document.querySelector('[data-sc-view="ai"]')?.textContent).toContain("Yapay zeka");
    expect(document.querySelector('[data-sc-note-tab="ai"]')?.textContent).toContain("Yapay zeka");
    expect(document.getElementById("app-showcase")?.textContent).not.toContain("AI Asistan");
    expect(document.getElementById("sc-panel-ai")?.textContent).toContain("Hızlı dönüşümler");
    expect(document.getElementById("sc-panel-ai")?.textContent).toContain("Toplantı notuyla sohbet");
    expect(document.getElementById("sc-panel-ai")?.textContent).not.toContain("TEK TIKLA DÖNÜŞTÜR");
    expect(document.getElementById("sc-panel-notes")?.textContent).toContain("Görevler");
    expect(document.getElementById("sc-panel-notes")?.textContent).not.toContain("Aksiyon maddeleri");
    expect(document.getElementById("sc-panel-ai")?.textContent).toContain("Hangi kararlar alındı?");
    expect(document.getElementById("sc-panel-ai")?.textContent).toContain("Benim görevlerim neler?");
    expect(document.getElementById("sc-panel-ai")?.textContent).toContain("Çözülmemiş engeller var mı?");

    (document.querySelector('[data-sc-view="capture"]') as HTMLButtonElement).click();
    (document.getElementById("sc-rec-toggle") as HTMLButtonElement).click();
    expect(document.getElementById("sc-cancel-btn")?.textContent?.trim()).toBe("Kaydı İptal Et");
    expect(document.getElementById("sc-pause-btn")?.textContent?.trim()).toBe("Duraklat");
    (document.getElementById("sc-pause-btn") as HTMLButtonElement).click();
    expect(document.getElementById("sc-pause-btn")?.textContent?.trim()).toBe("Devam Et");
    (document.getElementById("sc-mute-btn") as HTMLButtonElement).click();
    expect(document.getElementById("sc-mute-btn")?.textContent?.trim()).toBe("Mikrofon Kapalı");
    (document.getElementById("sc-cancel-btn") as HTMLButtonElement).click();
    expect(document.getElementById("sc-cancel-btn")?.textContent?.trim()).toBe("Emin misin? Kayıt silinecek");
    (document.getElementById("sc-cancel-btn") as HTMLButtonElement).click();
    expect((document.getElementById("sc-capture-idle") as HTMLElement).hidden).toBe(false);
  });

  it("includes ElevenLabs, Deepgram, AssemblyAI, Mistral Voxtral, and Fireworks in v0.4.0 Split AI combinator and highlights 1-click Local Whisper setup", () => {
    mountSite();

    const chatSelect = document.getElementById("chat-provider-select") as HTMLSelectElement;
    const sttSelect = document.getElementById("stt-provider-select") as HTMLSelectElement;
    const codeEl = document.getElementById("config-preview-code") as HTMLElement;

    expect(Array.from(chatSelect.options).some((o) => o.value === "fireworks")).toBe(true);

    const expectedStt = [
      { id: "elevenlabs", label: /ElevenLabs Scribe/i },
      { id: "deepgram", label: /Deepgram Nova-3/i },
      { id: "assemblyai", label: /AssemblyAI Universal/i },
      { id: "mistral", label: /Mistral Voxtral/i },
      { id: "fireworks", label: /Fireworks Whisper/i },
    ];

    expectedStt.forEach(({ id, label }) => {
      const opt = Array.from(sttSelect.options).find((o) => o.value === id);
      expect(opt).toBeTruthy();
      expect(opt?.textContent || "").toMatch(label);

      sttSelect.value = id;
      sttSelect.dispatchEvent(new Event("change"));
      const parsed = JSON.parse(codeEl.textContent || "{}");
      expect(parsed.transcriptionProviderId).toBe(id);
      expect(parsed.transcriptionModel).toBe("auto-fetched-from-provider");
    });

    chatSelect.value = "fireworks";
    chatSelect.dispatchEvent(new Event("change"));
    const fwParsed = JSON.parse(codeEl.textContent || "{}");
    expect(fwParsed.providerId).toBe("fireworks");
    expect(fwParsed.chatModel).toBe("auto-fetched-from-provider");

    expect(document.body.textContent).toContain("21 built-in local and cloud presets");
    expect(document.getElementById("sc-whisper-setup")?.textContent).toMatch(/Hardware-Aware One-Click Local Whisper/i);

    // Switch to TR and verify zero circumflexes + localized v0.4.0 spotlight
    (document.querySelector('[data-lang="tr"]') as HTMLButtonElement).click();
    expect(document.body.textContent).toContain("21 yerel ve bulut sağlayıcı");
    expect(document.getElementById("sc-whisper-setup")?.textContent).toMatch(/Donanım Algılayan Tek Tıkla Yerel Whisper/i);
    expect(document.body.textContent).not.toMatch(/[\u00e2\u00c2\u00ee\u00ce\u00fb\u00db]/);
  });
});
