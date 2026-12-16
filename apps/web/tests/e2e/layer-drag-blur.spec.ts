import { expect, type Page, test } from "@playwright/test";
import {
  getStateSnapshot,
  gotoEditor,
  loadDocumentFixture,
} from "./helpers/editor";

const blurAndRelease = async (page: Page) => {
  await page.evaluate(() => window.dispatchEvent(new FocusEvent("blur")));
  await page.mouse.up();
};

test(
  "losing window focus cancels a canvas drag before release",
  { tag: ["@selection"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadDocumentFixture(page, "shape-node-transform.svg");
    const shape = page.locator('.canvas-node[data-node-id="shape-node"]');
    await shape.click();
    const before = await getStateSnapshot(page);
    const bounds = await shape.boundingBox();
    if (!bounds) throw new Error("Missing shape bounds");
    await page.mouse.down();
    await page.mouse.move(
      bounds.x + bounds.width / 2 + 75,
      bounds.y + bounds.height / 2 + 50,
      { steps: 6 }
    );
    const preview = () =>
      page.evaluate(
        () => !!window.__PUNCHPRESS_EDITOR__?.selection.preview.drag
      );
    await expect.poll(preview).toBe(true);

    await blurAndRelease(page);

    await expect.poll(preview).toBe(false);
    expect((await getStateSnapshot(page)).nodes).toEqual(before.nodes);
    expect(
      await page.evaluate(() => window.__PUNCHPRESS_EDITOR__?.history.canUndo)
    ).toBe(false);
  }
);

test(
  "losing window focus cancels a layer reorder before release",
  { tag: ["@layers"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadDocumentFixture(page, "properties-panel-selection.svg");
    const rows = page.locator("[data-layers-panel] [data-layer-row-id]");
    await expect(rows).toHaveCount(2);
    const order = () =>
      rows.evaluateAll((items) =>
        items.map((item) => item.getAttribute("data-layer-row-id"))
      );
    const before = await order();
    const target = await rows.last().boundingBox();
    if (!target) throw new Error("Missing drop target");
    await rows.first().hover();
    await page.mouse.down();
    await page.mouse.move(target.x + 48, target.y + target.height - 3, {
      steps: 8,
    });
    await expect(page.locator("[data-layer-insertion]")).toBeVisible();

    await blurAndRelease(page);

    await expect(page.locator("[data-layer-drag]")).toHaveCount(0);
    expect(await order()).toEqual(before);
    expect(
      await page.evaluate(() => window.__PUNCHPRESS_EDITOR__?.history.canUndo)
    ).toBe(false);
  }
);
