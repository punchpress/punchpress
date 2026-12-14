import { expect, type Page, test } from "@playwright/test";
import type { DesktopUpdateStatus } from "@punchpress/desktop-ipc";
import { gotoEditor } from "./helpers/editor";

const sendStatus = (page: Page, status: DesktopUpdateStatus) =>
  page.evaluate((detail) => {
    window.dispatchEvent(new CustomEvent("update-status", { detail }));
  }, status);

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "electron", {
      configurable: true,
      value: {
        versions: { electron: "test" },
        updaterCommands: {
          currentRelease: {
            version: "0.13.5",
            notes: "Resized images stay where you drop them.",
          },
          check: () => {
            window.dispatchEvent(
              new CustomEvent("update-status", {
                detail: { phase: "up-to-date" },
              })
            );
            return Promise.resolve();
          },
          getStatus: () => Promise.resolve({ phase: "idle" }),
          onShow: (show: () => void) => {
            window.addEventListener("show-updates", show);
            return () => window.removeEventListener("show-updates", show);
          },
          onStatusChange: (listener: (status: DesktopUpdateStatus) => void) => {
            const receive = (event: CustomEvent<DesktopUpdateStatus>) =>
              listener(event.detail);
            window.addEventListener("update-status", receive);
            return () => window.removeEventListener("update-status", receive);
          },
          restartToUpdate: () => {
            document.body.dataset.restart = "requested";
            return Promise.resolve();
          },
        },
      },
    });
  });
  await gotoEditor(page);
});

test(
  "update readiness leaves Export in place and waits for a restart decision",
  { tag: ["@workspace"] },
  async ({ page }) => {
    const menu = page.getByRole("button", { name: "Open main menu" });
    const exportButton = page
      .locator("[data-titlebar]")
      .getByRole("button", { name: "Export" });
    const start = await exportButton.boundingBox();
    await sendStatus(page, {
      phase: "downloading",
      initiation: "automatic",
      percent: 54,
      version: "0.13.6",
    });
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await sendStatus(page, {
      phase: "ready",
      version: "0.13.6",
      notes:
        "Updates now wait until you quit PunchPress.\nOpen the PunchPress menu to see what changed or restart sooner.",
    });
    await expect(menu).toHaveAccessibleName("Open main menu, update ready");
    expect(await exportButton.boundingBox()).toEqual(start);
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await menu.click();
    const update = page.getByRole("menuitem", { name: "Update ready 0.13.6" });
    await expect(update).toBeVisible();
    await update.click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toContainText(
      "Updates now wait until you quit PunchPress."
    );
    await expect(dialog.getByRole("listitem")).toHaveCount(2);
    await dialog.getByRole("button", { name: "Later" }).click();
    await expect(menu).toHaveAccessibleName("Open main menu");
    await expect(page.locator("body")).not.toHaveAttribute(
      "data-restart",
      "requested"
    );
    await menu.click();
    await update.click();
    await dialog.getByRole("button", { name: "Restart now" }).click();
    await expect(page.locator("body")).toHaveAttribute(
      "data-restart",
      "requested"
    );
  }
);

test(
  "installed notes and manual update feedback share the dialog",
  { tag: ["@workspace"] },
  async ({ page }) => {
    await page.getByRole("button", { name: "Open main menu" }).click();
    await page.getByRole("menuitem", { name: "What’s new 0.13.5" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toContainText(
      "Resized images stay where you drop them."
    );
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    await page.evaluate(() => window.dispatchEvent(new Event("show-updates")));
    await sendStatus(page, {
      phase: "downloading",
      initiation: "manual",
      percent: 32,
      version: "0.13.6",
    });
    const progress = dialog.getByRole("progressbar", {
      name: "Downloading update",
    });
    await expect(progress).toHaveAttribute("aria-valuenow", "32");
    await sendStatus(page, {
      phase: "downloading",
      initiation: "manual",
      percent: 78,
      version: "0.13.6",
    });
    await expect(progress).toHaveAttribute("aria-valuenow", "78");
    await expect(dialog).toContainText("Downloading… 78%");
    await expect(dialog).toContainText("PunchPress 0.13.6");
    await expect(dialog).not.toContainText("Resized images");
    await sendStatus(page, { phase: "error" });
    await expect(progress).toHaveCount(0);
    await dialog.getByRole("button", { name: "Try again" }).click();
    await expect(dialog).toContainText("You’re up to date.");
  }
);
