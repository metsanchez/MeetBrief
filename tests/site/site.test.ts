import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import fs from "node:fs";
import path from "node:path";

const SITE_DIR = path.resolve(__dirname, "../../site");
const HTML = fs.readFileSync(path.join(SITE_DIR, "index.html"), "utf-8");
const CSS = fs.readFileSync(path.join(SITE_DIR, "styles.css"), "utf-8");
const JS = fs.readFileSync(path.join(SITE_DIR, "app.js"), "utf-8");

function mountSite(fetchImpl?: typeof fetch) {
  localStorage.clear();
  document.documentElement.dataset.theme = "dark";
  document.documentElement.lang = "en";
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

  // Execute the real site script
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

  it("enforces [hidden] { display: none !important } in site/styles.css", () => {
    expect(CSS).toMatch(/\[hidden\]\s*\{[^}]*display\s*:\s*none\s*!important/i);
  });

  it("loads with command palette, pipeline, wiped banner, and toast strictly hidden", () => {
    mountSite();

    expect((document.getElementById("cmd-overlay") as HTMLElement).hidden).toBe(true);
    expect((document.getElementById("mobile-nav-panel") as HTMLElement).hidden).toBe(true);
    expect((document.getElementById("sim-pipeline") as HTMLElement).hidden).toBe(true);
    expect((document.getElementById("notes-wiped-banner") as HTMLElement).hidden).toBe(true);
    expect((document.getElementById("site-toast") as HTMLElement).hidden).toBe(true);

    const capturePanel = document.querySelector('[data-panel="capture"]') as HTMLElement;
    const notesPanel = document.querySelector('[data-panel="notes"]') as HTMLElement;
    const splitPanel = document.querySelector('[data-panel="split"]') as HTMLElement;
    expect(capturePanel.hidden).toBe(false);
    expect(notesPanel.hidden).toBe(true);
    expect(splitPanel.hidden).toBe(true);

    const txPanel = document.querySelector('[data-rp-panel="transcript"]') as HTMLElement;
    const aiPanel = document.querySelector('[data-rp-panel="ai"]') as HTMLElement;
    expect(txPanel.hidden).toBe(false);
    expect(aiPanel.hidden).toBe(true);
  });

  it("opens and closes Command Palette via button, close X, backdrop, Escape, and Ctrl+K", () => {
    mountSite();

    const overlay = document.getElementById("cmd-overlay") as HTMLElement;
    const openBtn = document.getElementById("cmd-open-btn") as HTMLButtonElement;
    const closeBtn = document.getElementById("cmd-close-btn") as HTMLButtonElement;
    const input = document.getElementById("cmd-input") as HTMLInputElement;

    openBtn.click();
    expect(overlay.hidden).toBe(false);

    closeBtn.click();
    expect(overlay.hidden).toBe(true);

    window.dispatchEvent(new KeyboardEvent("keydown", { key: "k", ctrlKey: true }));
    expect(overlay.hidden).toBe(false);

    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    expect(overlay.hidden).toBe(true);

    openBtn.click();
    overlay.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    expect(overlay.hidden).toBe(true);

    // Filter + Enter toggles theme and closes palette
    openBtn.click();
    input.value = "theme";
    input.dispatchEvent(new Event("input"));
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" }));
    expect(overlay.hidden).toBe(true);
    expect(document.documentElement.dataset.theme).toBe("light");
  });

  it("runs live recording simulator, adds bookmark, wipes temp audio and switches to notes tab", () => {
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

    vi.advanceTimersByTime(3000);
    expect(document.getElementById("sim-clock")?.textContent).toBe("00:00:03");

    pauseBtn.click();
    expect(pauseBtn.textContent?.trim()).toBe("Resume");
    pauseBtn.click();
    expect(pauseBtn.textContent?.trim()).toBe("Pause");

    muteBtn.click();
    expect(muteBtn.textContent?.trim()).toBe("Unmute mic");

    const beforeCount = bmList.children.length;
    (document.querySelector('[data-bm-kind="action"]') as HTMLButtonElement).click();
    expect(bmList.children.length).toBe(beforeCount + 1);

    stopBtn.click();
    expect(pipeline.hidden).toBe(false);

    vi.advanceTimersByTime(2500);
    expect((document.querySelector('[data-panel="notes"]') as HTMLElement).hidden).toBe(false);
    expect((document.getElementById("notes-wiped-banner") as HTMLElement).hidden).toBe(false);
  });

  it("updates demo task counter, switches AI reformat tabs, privacy visualizer, and offline config JSON", () => {
    mountSite();

    // Notes checkboxes
    const checkboxes = document.querySelectorAll<HTMLInputElement>("#demo-tasks-list input[type='checkbox']");
    expect(document.getElementById("demo-task-count")?.textContent).toBe("1/3");
    checkboxes[1].click();
    expect(document.getElementById("demo-task-count")?.textContent).toBe("2/3");

    // AI Reformat right pane
    (document.querySelector('[data-rp="ai"]') as HTMLButtonElement).click();
    expect((document.querySelector('[data-rp-panel="transcript"]') as HTMLElement).hidden).toBe(true);
    expect((document.querySelector('[data-rp-panel="ai"]') as HTMLElement).hidden).toBe(false);
    (document.querySelector('[data-rf="slack"]') as HTMLButtonElement).click();
    expect(document.getElementById("rf-output")?.textContent).toContain("Q4 Planning Sync");

    // Privacy visualizer step 4
    (document.querySelector('[data-life="4"]') as HTMLButtonElement).click();
    expect(document.getElementById("fs-step-badge")?.classList.contains("is-wiped")).toBe(true);
    expect(document.getElementById("fs-tree")?.textContent).toContain("deleted");

    // Offline preset updates config.json preview with syntax highlight spans
    (document.querySelector('[data-preset="offline"]') as HTMLButtonElement).click();
    const codeEl = document.getElementById("config-preview-code") as HTMLElement;
    expect(codeEl.querySelectorAll(".json-key").length).toBeGreaterThan(0);
    expect(codeEl.querySelectorAll(".json-str").length).toBeGreaterThan(0);
    expect(codeEl.querySelectorAll(".json-bool").length).toBeGreaterThan(0);
    const parsed = JSON.parse(codeEl.textContent || "{}");
    expect(parsed.providerId).toBe("ollama");
    expect(parsed.transcriptionProviderId).toBe("local-whisper");
    expect(document.getElementById("combo-mode")?.textContent).toContain("100% offline");
  });

  it("toggles hero simulator button with live waveform, auto-plays privacy steps, and places terminal install inside #downloads", () => {
    mountSite();

    // Terminal install lives inside #downloads and recommended OS uses btn-primary
    const downloads = document.getElementById("downloads") as HTMLElement;
    expect(downloads.querySelector("#install-commands")).not.toBeNull();
    expect(downloads.querySelectorAll(".os-tab").length).toBe(3);
    expect(downloads.querySelector(".dl-card.is-recommended .dl-link.btn-primary")).not.toBeNull();

    // OS tab switching updates shell label and MeetBrief repo URL
    (downloads.querySelector('[data-build-os="macos"]') as HTMLButtonElement).click();
    expect(document.getElementById("build-shell-label")?.textContent).toBe("zsh");
    expect(document.getElementById("install-commands")?.textContent).toContain("github.com/metsanchez/MeetBrief.git");

    // Hero demo button toggles simulator active state & waveform immediately, second click stops & processes
    const heroBtn = document.getElementById("hero-try-demo-btn") as HTMLButtonElement;
    const preview = document.querySelector(".app-preview") as HTMLElement;
    const waveform = document.getElementById("sim-waveform") as HTMLElement;

    heroBtn.click();
    expect(heroBtn.classList.contains("is-live")).toBe(true);
    expect(preview.classList.contains("is-sim-active")).toBe(true);
    expect(waveform.classList.contains("is-active")).toBe(true);
    expect(document.getElementById("hero-demo-label")?.textContent).toBe("Stop & process demo");

    heroBtn.click();
    expect((document.getElementById("sim-pipeline") as HTMLElement).hidden).toBe(false);
    vi.advanceTimersByTime(2500);
    expect((document.querySelector('[data-panel="notes"]') as HTMLElement).hidden).toBe(false);
    expect((document.getElementById("notes-wiped-banner") as HTMLElement).hidden).toBe(false);
    expect(heroBtn.classList.contains("is-live")).toBe(false);

    // Privacy Play steps button auto-advances to step 4 (wiped)
    const fsPlayBtn = document.getElementById("fs-play-btn") as HTMLButtonElement;
    fsPlayBtn.click();
    expect(fsPlayBtn.classList.contains("is-playing")).toBe(true);
    vi.advanceTimersByTime(4500);
    expect(document.getElementById("fs-step-badge")?.classList.contains("is-wiped")).toBe(true);
    expect(fsPlayBtn.classList.contains("is-playing")).toBe(false);
  });

  it("switches EN <-> TR cleanly without circumflex letters and ignores legacy ZoomInOut releases", async () => {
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
        tag_name: "v0.2.0",
        name: "MeetBrief v0.2.0",
        draft: false,
        assets: [
          {
            name: "MeetBrief_0.2.0_x64-setup.exe",
            size: 5242880,
            browser_download_url: "https://example.com/MeetBrief_0.2.0_x64-setup.exe",
          },
        ],
      },
    ];

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => fakeReleases,
    });

    mountSite(fetchMock as unknown as typeof fetch);

    // Flush fetch + json + DOM microtasks
    for (let i = 0; i < 10; i++) {
      await Promise.resolve();
    }

    const winLink = document.getElementById("dl-win") as HTMLAnchorElement;
    expect(winLink.href).toBe("https://example.com/MeetBrief_0.2.0_x64-setup.exe");
    expect(document.getElementById("dl-win-meta")?.textContent).toContain("MeetBrief_0.2.0_x64-setup.exe");

    (document.querySelector('[data-lang="tr"]') as HTMLButtonElement).click();
    expect(document.documentElement.lang).toBe("tr");
    expect(document.body.textContent).not.toMatch(/[\u00e2\u00c2\u00ee\u00ce\u00fb\u00db]/);
  });

  it("toggles the mobile navigation drawer cleanly and closes on Escape or link click", () => {
    mountSite();

    const menuBtn = document.getElementById("mobile-menu-btn") as HTMLButtonElement;
    const navPanel = document.getElementById("mobile-nav-panel") as HTMLElement;
    expect(navPanel.hidden).toBe(true);
    expect(menuBtn.getAttribute("aria-expanded")).toBe("false");

    menuBtn.click();
    expect(navPanel.hidden).toBe(false);
    expect(menuBtn.getAttribute("aria-expanded")).toBe("true");

    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    expect(navPanel.hidden).toBe(true);
    expect(menuBtn.getAttribute("aria-expanded")).toBe("false");

    menuBtn.click();
    (navPanel.querySelector('a[href="#downloads"]') as HTMLAnchorElement).click();
    expect(navPanel.hidden).toBe(true);
    expect(menuBtn.getAttribute("aria-expanded")).toBe("false");
  });
});
