import { expect, type Page, test } from "@playwright/test";

const openSettings = async (page: Page) => {
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await page.goto("/");
  await button("Scratchpad").click();
  await button("Text (T)").waitFor();
  await page.keyboard.press("Meta+,");
  await expect(page.getByRole("dialog", { name: "Settings" })).toBeVisible();
  return button;
};

test(
  "search focuses an individual setting and reset applies per preference or to all",
  { tag: "@workspace" },
  async ({ page }) => {
    const button = await openSettings(page);
    await button("Dark").click();
    await button("Violet").click();
    await button("Reset selection color").click();
    await expect(button("Blue")).toHaveAttribute("aria-pressed", "true");
    await expect(button("Dark")).toHaveAttribute("aria-pressed", "true");
    await button("Shortcuts").click();
    const search = page.getByRole("searchbox", { name: "Search settings" });
    await search.fill("volume");
    await expect(button("Interface sounds")).toBeVisible();
    await search.press("Enter");
    await expect(button("Interface sounds")).toBeFocused();
    await button("Reset to defaults").click();
    await expect(button("System")).toHaveAttribute("aria-pressed", "true");
    await expect(button("Reset to defaults")).toHaveCount(0);
  }
);

test(
  "keystroke lookup distinguishes a tool from its shifted shortcut",
  { tag: "@workspace" },
  async ({ page }) => {
    const button = await openSettings(page);
    await button("Shortcuts").click();
    await button("Search by keystroke").click();
    const field = page.getByRole("searchbox", { name: "Find a tool" });
    await expect(field).toBeFocused();
    await page.keyboard.press("w");
    const panel = page.getByRole("region", { name: "Shortcuts" });
    await expect(panel).toContainText("Quick Selection");
    await expect(panel).not.toContainText("Magic Wand");
    await page.keyboard.press("Shift+w");
    await expect(panel).toContainText("Magic Wand");
    await expect(panel).not.toContainText("Quick Selection");
    await page.keyboard.press("Meta+w");
    await expect(panel).toContainText("Close tab");
    await page.keyboard.press("Control+Shift+Tab");
    await expect(panel).toContainText("Previous tab");
    await page.keyboard.press("Meta+4");
    await expect(panel).toContainText("Go to tab");
    await page.keyboard.press("Escape");
    await expect(field).toBeEditable();
    await expect(field).toHaveValue("");
  }
);

test(
  "diagnostics only includes the document when explicitly requested",
  { tag: "@workspace" },
  async ({ page }) => {
    const button = await openSettings(page);
    await page
      .context()
      .grantPermissions(["clipboard-read", "clipboard-write"]);
    const search = page.getByRole("searchbox", { name: "Search settings" });
    await search.fill("font catalog");
    await button("Diagnostic report").click();
    await expect(page.getByText("Font catalog", { exact: true })).toHaveCount(
      0
    );
    await expect(button("Refresh")).toHaveCount(0);
    await button("View JSON").click();
    await button("Refresh").click();
    const preview = page
      .getByRole("dialog", { name: "Settings" })
      .locator("pre");
    const check = page.getByRole("checkbox", {
      name: "Include document contents",
    });
    await expect(check).not.toBeChecked();
    await expect(preview).not.toContainText("serialized");
    await button("Copy report").click();
    const report = await page.evaluate(() => navigator.clipboard.readText());
    expect(report).toEqual(await preview.textContent());
    expect(Object.keys(JSON.parse(report))).toEqual([
      "Application",
      "Font catalog",
      "Font loading",
      "Window size",
      "Display scale",
    ]);
    await check.click();
    await expect(preview).toContainText("serialized");
    await button("Copy report").click();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toEqual(
      await preview.textContent()
    );
    await page.keyboard.press("Escape");
    await expect(check).toHaveCount(0);
    await page.keyboard.press("Meta+,");
    await expect(check).not.toBeChecked();
    await button("View JSON").click();
    await expect(preview).not.toContainText("serialized");
  }
);

test(
  "preset editing validates duplicates and guards changes",
  { tag: "@workspace" },
  async ({ page }) => {
    const button = await openSettings(page);
    await button("Size presets").click();
    await button("Edit 1000 px longest edge").click();
    const input = page.getByRole("spinbutton", { name: "Longest edge" });
    await input.fill("2000");
    await button("Save").click();
    await expect(page.getByRole("alert")).toContainText("already saved");
    await input.press("Escape");
    await page
      .getByRole("dialog", { name: "Discard preset changes?" })
      .getByRole("button", { name: "Cancel" })
      .click();
    await expect(input).toHaveValue("2000");
    await button("Dimensions").click();
    await page.getByRole("spinbutton", { name: "Width" }).fill("600");
    await page.getByRole("spinbutton", { name: "Height" }).fill("800");
    await button("Save").click();
    await button("Edit 600 × 800 px").click();
    await button("Scale").click();
    await page.getByRole("spinbutton", { name: "Scale" }).fill("75");
    await button("Save").click();
    await expect(button("Edit 75% scale")).toBeFocused();
  }
);

test(
  "Navigator style persists and resets with Appearance",
  { tag: "@workspace" },
  async ({ page }) => {
    const button = await openSettings(page);
    await expect(button("Miniature")).toHaveAttribute("aria-pressed", "true");
    await button("Pixel art").click();
    await expect(button("Pixel art")).toHaveAttribute("aria-pressed", "true");
    await openSettings(page);
    await expect(button("Pixel art")).toHaveAttribute("aria-pressed", "true");
    await button("Reset navigator").click();
    await expect(button("Miniature")).toHaveAttribute("aria-pressed", "true");
    await button("Pixel art").click();
    await button("Reset to defaults").click();
    await expect(button("Miniature")).toHaveAttribute("aria-pressed", "true");
  }
);
