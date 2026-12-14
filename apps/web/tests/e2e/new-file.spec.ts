import { expect, type Page, test } from "@playwright/test";
const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });
const preset = (page: Page) => page.getByRole("combobox", { name: "Preset" });
const choose = async (page: Page, name: string) => {
  await preset(page).click();
  await page.getByRole("option", { name: new RegExp(name) }).click();
};
test.describe("New File", { tag: "@workspace" }, () => {
  test("uses the preview layout, saves the last setup and resets the name", async ({
    page,
  }) => {
    await page.goto("/");
    await button(page, "New File").click();
    await expect(preset(page)).toHaveText("Amazon Merch");
    await page.getByLabel("File name").fill("December campaign");
    await choose(page, "Story");
    await button(page, "Add artboard").click();
    await button(page, "Black").click();
    await expect(page.getByText("2 × 1080 × 1920 px")).toBeVisible();
    await button(page, "Create").click();
    await expect(page.locator("[data-artboard-body]")).toHaveCount(2);
    await expect(
      page.getByText("December campaign", { exact: true })
    ).toBeVisible();
    const boards = await page.evaluate(() =>
      window.__PUNCHPRESS_EDITOR__?.nodes.all
        .filter((node) => node.type === "artboard")
        .map((node) => ({
          x: node.transform.x,
          y: node.transform.y,
          width: node.width,
          height: node.height,
          background: node.background,
        }))
    );
    expect(boards).toEqual([
      { width: 1080, height: 1920, x: 0, y: 0, background: "#000000" },
      { width: 1080, height: 1920, x: 1166, y: 0, background: "#000000" },
    ]);
    await page.reload();
    await button(page, "New File").click();
    await expect(preset(page)).toHaveText("Story");
    await expect(page.getByLabel("File name")).toHaveValue("");
    await expect(button(page, "Black")).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByText("2 × 1080 × 1920 px")).toBeVisible();
    await choose(page, "Square POD");
    await button(page, "Cancel").click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await button(page, "New File").click();
    await expect(preset(page)).toHaveText("Story");
  });
  test("custom dimensions validate and swap before creation", async ({
    page,
  }) => {
    await page.goto("/");
    await button(page, "New File").click();
    const width = page.getByRole("spinbutton", { name: "Width" });
    await width.fill("0");
    await expect(button(page, "Create")).toBeDisabled();
    await width.fill("1280");
    await page.getByRole("spinbutton", { name: "Height" }).fill("720");
    await expect(preset(page)).toHaveText("Custom Size");
    await button(page, "Swap width and height").click();
    await expect(width).toHaveValue("720");
    await button(page, "White").click();
    await width.press("Enter");
    await expect(page.locator("[data-artboard-body]")).toHaveCount(1);
    expect(
      await page.evaluate(() => window.__PUNCHPRESS_EDITOR__?.nodes.all[0])
    ).toMatchObject({ width: 720, height: 1280, background: "#ffffff" });
  });
  test("Blank Canvas opens an empty tab", async ({ page }) => {
    await page.goto("/");
    await button(page, "New File").click();
    await choose(page, "Blank Canvas");
    await expect(page.getByRole("spinbutton")).toHaveCount(0);
    await button(page, "Create").click();
    await expect(page.getByTestId("canvas-stage")).toBeVisible();
    await expect(page.locator("[data-artboard-body]")).toHaveCount(0);
    await expect(page.locator("[data-slot=tab-title]")).toHaveCount(1);
  });
});
