import { expect, test } from "@playwright/test";
import {
  createDefaultArtboardNode,
  createDefaultShapeNode,
  createSolidAppearance,
} from "@punchpress/engine";
import { createPunchFileFromNodes } from "@punchpress/punch-schema";
import { readPixel } from "./helpers/appearance-sweep";
import { gotoEditor, loadDocument } from "./helpers/editor";

test(
  "the entire draggable viewport stays inside all four rounded corners",
  { tag: "@workspace" },
  async ({ page }) => {
    await gotoEditor(page);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.evaluate(() => {
      const editor = window.__PUNCHPRESS_EDITOR__;
      editor.nodes.addArtboard({ x: 0, y: 0 });
      editor.viewport.fitDocument();
    });
    const map = page.getByRole("img", { name: "Canvas overview" });
    await expect(map).toBeVisible();
    const bounds = await map.boundingBox();
    const box = page.locator("[data-navigator-view]");
    if (!bounds) throw new Error("Missing Navigator");
    for (const [dx, dy] of [
      [-1, 1],
      [1, 1],
      [1, -1],
      [-1, -1],
    ]) {
      await page.keyboard.press("Shift+Digit1");
      await page.keyboard.press("Shift+Digit0");
      const view = await box.boundingBox();
      if (!view) throw new Error("Missing viewport");
      await page.mouse.move(view.x + view.width / 2, view.y + view.height / 2);
      await page.mouse.down();
      await page.mouse.move(
        bounds.x + (dx > 0 ? bounds.width : 0),
        bounds.y + (dy > 0 ? bounds.height : 0)
      );
      await page.mouse.up();
      const moved = await box.boundingBox();
      if (!moved) throw new Error("Missing viewport after drag");
      const horizontal =
        dx < 0
          ? moved.x - bounds.x
          : bounds.x + bounds.width - moved.x - moved.width;
      const vertical =
        dy < 0
          ? moved.y - bounds.y
          : bounds.y + bounds.height - moved.y - moved.height;
      expect(horizontal).toBeGreaterThanOrEqual(4);
      expect(vertical).toBeCloseTo(horizontal, 0);
      expect(horizontal).toBeLessThanOrEqual(8);
    }
  }
);

test(
  "Navigator shows the artwork and updates when a layer is hidden",
  { tag: "@workspace" },
  async ({ page }) => {
    await gotoEditor(page);
    const frame = createDefaultArtboardNode();
    const layer = createDefaultShapeNode("ellipse");
    await loadDocument(
      page,
      createPunchFileFromNodes([
        {
          ...frame,
          id: "print",
          width: 800,
          height: 800,
          background: "#0000ff",
          transform: { ...frame.transform, x: 0, y: 0 },
        },
        {
          ...layer,
          id: "sun",
          parentId: "print",
          width: 600,
          height: 600,
          appearance: createSolidAppearance({ fill: "#ff0000" }),
          transform: { ...layer.transform, x: 400, y: 400 },
        },
      ])
    );
    const bounds = await page
      .getByRole("img", { name: "Canvas overview" })
      .boundingBox();
    if (!bounds) throw new Error("Missing Navigator");
    const color = () =>
      readPixel(page, {
        x: bounds.x + bounds.width / 2,
        y: bounds.y + bounds.height / 2,
      });
    await expect.poll(async () => (await color())[0]).toBeGreaterThan(220);
    await page.evaluate(() =>
      window.__PUNCHPRESS_EDITOR__.nodes.toggleVisibility("sun")
    );
    await expect.poll(async () => (await color())[0]).toBeLessThan(30);
    expect((await color())[2]).toBeGreaterThan(220);
  }
);
