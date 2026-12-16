import { mkdir } from "node:fs/promises";
import path from "node:path";
import type { Page } from "@playwright/test";

export interface ScenarioBridgeSnapshot {
  openCalls: number;
  saveCalls: number;
  savedBytes: number;
  savedFileName: string | null;
}

export type Checkpoint = (name: string) => Promise<string>;

const scenarioOverlayScript = (fixtureBytes: number[]) => {
  let contents = new Uint8Array(fixtureBytes).buffer;
  const state = {
    openCalls: 0,
    saveCalls: 0,
    savedBytes: 0,
    savedFileName: null as string | null,
  };

  const copyContents = () => contents.slice(0);
  const recordSavedContents = (nextContents: ArrayBuffer) => {
    contents = nextContents.slice(0);
    state.savedBytes = contents.byteLength;
    state.saveCalls += 1;
    state.savedFileName = "PunchPress Stress.design";
  };

  Object.defineProperty(window, "electron", {
    configurable: true,
    value: {
      documentFiles: {
        getRecentDocuments: async () => [],
        openDocument: async () => {
          state.openCalls += 1;
          return {
            contents: copyContents(),
            fileHandle: "/scenario/PunchPress Stress.design",
            fileName: "PunchPress Stress.design",
          };
        },
        saveDocument: async (input: { contents: ArrayBuffer }) => {
          recordSavedContents(input.contents);
          return {
            canceled: false,
            fileHandle: "/scenario/PunchPress Stress.design",
            fileName: "PunchPress Stress.design",
          };
        },
      },
    },
  });

  Object.defineProperty(window, "__PUNCHPRESS_SCENARIO__", {
    configurable: true,
    value: {
      snapshot: () => ({ ...state }),
      setOverlayVisible: (visible: boolean) => {
        const overlay = document.getElementById("punchpress-scenario-overlay");
        if (overlay) {
          overlay.dataset.visible = String(visible);
          overlay.style.display = visible ? "" : "none";
        }
      },
    },
  });

  const ensureOverlay = () => {
    if (document.getElementById("punchpress-scenario-overlay")) {
      return;
    }

    const overlay = document.createElement("div");
    overlay.id = "punchpress-scenario-overlay";
    overlay.dataset.visible = "true";
    overlay.innerHTML = `
      <div data-scenario-pointer></div>
      <div data-scenario-click></div>
      <div data-scenario-shortcut></div>
    `;
    overlay.style.cssText =
      "position:fixed;inset:0;z-index:2147483647;pointer-events:none;font-family:ui-sans-serif,system-ui,sans-serif";
    const pointer = overlay.querySelector("[data-scenario-pointer]");
    const click = overlay.querySelector("[data-scenario-click]");
    const shortcut = overlay.querySelector("[data-scenario-shortcut]");
    if (!(
      pointer instanceof HTMLElement &&
      click instanceof HTMLElement &&
      shortcut instanceof HTMLElement
    )) {
      return;
    }

    pointer.style.cssText =
      "position:fixed;width:14px;height:14px;margin:-7px 0 0 -7px;border:2px solid #f8fafc;border-radius:999px;background:#0f172a;box-shadow:0 0 0 2px #0f172a;transition:none";
    click.style.cssText =
      "position:fixed;width:30px;height:30px;margin:-15px 0 0 -15px;border:3px solid #f4a261;border-radius:999px;opacity:0";
    shortcut.style.cssText =
      "position:fixed;top:18px;left:50%;transform:translateX(-50%);padding:7px 12px;border-radius:999px;background:#17212b;color:#f6f1e8;font-size:13px;font-weight:700;letter-spacing:.04em;opacity:0;box-shadow:0 3px 12px #17212b66";
    document.documentElement.append(overlay);

    let clickTimer = 0;
    let shortcutTimer = 0;
    const setPosition = (element: HTMLElement, x: number, y: number) => {
      element.style.left = `${x}px`;
      element.style.top = `${y}px`;
    };
    document.addEventListener(
      "pointermove",
      (event) => setPosition(pointer, event.clientX, event.clientY),
      true
    );
    document.addEventListener(
      "pointerdown",
      (event) => {
        setPosition(click, event.clientX, event.clientY);
        click.style.opacity = "1";
        window.clearTimeout(clickTimer);
        clickTimer = window.setTimeout(() => {
          click.style.opacity = "0";
        }, 360);
      },
      true
    );
    document.addEventListener(
      "keydown",
      (event) => {
        const key =
          event.key.length === 1 ? event.key.toUpperCase() : event.key;
        const modifier = event.metaKey || event.ctrlKey ? "⌘/Ctrl + " : "";
        shortcut.textContent = `${modifier}${key}`;
        shortcut.style.opacity = "1";
        window.clearTimeout(shortcutTimer);
        shortcutTimer = window.setTimeout(() => {
          shortcut.style.opacity = "0";
        }, 700);
      },
      true
    );
  };

  if (document.body) {
    ensureOverlay();
  } else {
    document.addEventListener("DOMContentLoaded", ensureOverlay, {
      once: true,
    });
  }
};

export const installScenarioRecording = async (
  page: Page,
  fixtureBytes: Uint8Array
) => {
  await page.addInitScript(scenarioOverlayScript, [...fixtureBytes]);
};

export const getBridgeSnapshot = (page: Page) =>
  page.evaluate(() => {
    return (
      (
        window as typeof window & {
          __PUNCHPRESS_SCENARIO__?: {
            snapshot: () => ScenarioBridgeSnapshot;
          };
        }
      ).__PUNCHPRESS_SCENARIO__?.snapshot() ?? {
        openCalls: 0,
        saveCalls: 0,
        savedBytes: 0,
        savedFileName: null,
      }
    );
  });

export const setOverlayVisible = (page: Page, visible: boolean) =>
  page.evaluate((nextVisible) => {
    (
      window as typeof window & {
        __PUNCHPRESS_SCENARIO__?: {
          setOverlayVisible: (value: boolean) => void;
        };
      }
    ).__PUNCHPRESS_SCENARIO__?.setOverlayVisible(nextVisible);
  }, visible);

export const captureCheckpoint = async (
  page: Page,
  artifactDirectory: string,
  name: string
) => {
  await mkdir(artifactDirectory, { recursive: true });
  const screenshotPath = path.join(artifactDirectory, `${name}.png`);
  await setOverlayVisible(page, false);
  await page.screenshot({ path: screenshotPath, fullPage: false });
  await setOverlayVisible(page, true);
  return screenshotPath;
};

export const openStressDocument = async (page: Page) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Open", exact: true }).click();
  await page
    .getByTestId("canvas-stage")
    .waitFor({ state: "visible", timeout: 60_000 });
  await page.waitForFunction(() =>
    Boolean(window.__PUNCHPRESS_EDITOR__?.nodes.all.length)
  );
  await page.evaluate(() =>
    window.__PUNCHPRESS_EDITOR__?.nodes.fonts.requestLocal()
  );
  await page.waitForFunction(
    () => !window.__PUNCHPRESS_EDITOR__?.pendingViewportFocusFrame
  );
};
