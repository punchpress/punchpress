import { expect, type Page, test } from "@playwright/test";
import { gotoEditor } from "./helpers/editor";

const createTab = async (page: Page, name: string) => {
  await page.getByRole("button", { name: "New file", exact: true }).click();
  await page.getByLabel("File name").fill(name);
  await page.getByRole("button", { name: "Create", exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(activeTab(page)).toHaveAccessibleName(name);
};

const activeTab = (page: Page) =>
  page.locator("[data-slot=tab-trigger][aria-current=page]");

test.describe("Tab shortcuts", { tag: "@workspace" }, () => {
  test.beforeEach(async ({ page }) => {
    await gotoEditor(page);
    await createTab(page, "First");
    await createTab(page, "Second");
    await createTab(page, "Third");
  });

  test("cycle in strip order, wrap both ways, and jump by number", async ({
    page,
  }) => {
    const visit = async (key: string, name: string) => {
      await page.keyboard.press(key);
      await expect(activeTab(page)).toHaveAccessibleName(name);
    };
    await visit("Control+Tab", "First");
    await visit("Control+Shift+Tab", "Third");
    await visit("Meta+Shift+[", "Second");
    await visit("Meta+Shift+]", "Third");
    await visit("Meta+1", "First");
    await visit("Meta+9", "Third");
    await visit("Control+2", "Second");
    await visit("Meta+8", "Second");
    await visit("Meta+Shift+2", "Second");
    await page.getByRole("button", { name: "Open main menu" }).click();
    await page.getByRole("menuitem", { name: "Home", exact: true }).click();
    await expect(page.getByLabel("Search designs")).toBeVisible();
    await visit("Control+Shift+Tab", "Third");
    await page.locator("[aria-current=page]").dispatchEvent("keydown", {
      key: "w",
      code: "KeyW",
      metaKey: true,
      repeat: true,
    });
    await expect(page.getByRole("dialog")).toHaveCount(0);
  });

  test("close uses the unsaved prompt and keeps a neighboring file active", async ({
    page,
  }) => {
    await page.keyboard.press("Meta+1");
    await expect(activeTab(page)).toHaveAccessibleName("First");
    await page.keyboard.press("Meta+w");
    const prompt = page.getByRole("dialog", {
      name: "Save changes before closing?",
    });
    await expect(prompt).toBeVisible();
    await page.keyboard.press("Control+Tab");
    await page.keyboard.press("Meta+3");
    await expect(activeTab(page)).toHaveAttribute("aria-label", "First");
    await prompt.getByRole("button", { name: "Cancel" }).click();
    await expect(prompt).toHaveCount(0);
    await expect(activeTab(page)).toHaveAccessibleName("First");
    for (const name of ["Second", "Third"]) {
      await page.keyboard.press("Control+w");
      await prompt
        .getByRole("button", { name: "Close Without Saving" })
        .click();
      await expect(prompt).toHaveCount(0);
      await expect(activeTab(page)).toHaveAccessibleName(name);
    }
    await page.keyboard.press("Meta+w");
    await prompt.getByRole("button", { name: "Close Without Saving" }).click();
    await expect(page.getByLabel("Search designs")).toBeVisible();
  });

  test("leave focused text and protected tabs alone", async ({ page }) => {
    await page.getByRole("button", { name: "Text (T)" }).click();
    await page
      .getByTestId("canvas-stage")
      .click({ position: { x: 400, y: 300 } });
    const text = page.getByTestId("canvas-text-input");
    await text.fill("typing");
    await page.keyboard.press("Meta+1");
    await page.keyboard.press("Meta+w");
    await expect(text).toBeFocused();
    await expect(activeTab(page)).toHaveAccessibleName("Third");
    await page.keyboard.press("Enter");
    await page.getByRole("button", { name: "Open main menu" }).click();
    await page
      .getByRole("menuitem", { name: "Scratchpad", exact: true })
      .click();
    await expect(activeTab(page)).toHaveAccessibleName("Scratchpad");
    await page.keyboard.press("Meta+w");
    await expect(activeTab(page)).toHaveAccessibleName("Scratchpad");
    await page.keyboard.press("Control+Tab");
    await expect(activeTab(page)).toHaveAccessibleName("First");
  });
});
