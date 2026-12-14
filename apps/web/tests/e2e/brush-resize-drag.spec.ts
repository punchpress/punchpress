import { expect, test } from "@playwright/test";
import { gotoEditor, setViewport } from "./helpers/editor";

test(
  "Ctrl+Option drag resizes the eraser without a context menu",
  { tag: ["@raster"] },
  async ({ page }) => {
    await gotoEditor(page);
    await setViewport(page, { x: 0, y: 0, zoom: 1 });
    await page.keyboard.press("e");
    await page.evaluate(() => {
      window.__PUNCHPRESS_EDITOR__?.tools.setBrushSettings(
        { size: 24 },
        "eraser"
      );
    });

    const stage = await page.getByTestId("canvas-stage").boundingBox();

    if (!stage) {
      throw new Error("Missing canvas stage");
    }

    const start = { x: stage.x + 300, y: stage.y + 300 };

    await page.mouse.move(start.x, start.y);
    await page.keyboard.down("Control");
    await page.keyboard.down("Alt");
    await page.mouse.down();
    await page.mouse.move(start.x + 50, start.y, { steps: 5 });
    await page.mouse.up();
    await page.keyboard.up("Alt");
    await page.keyboard.up("Control");

    await expect
      .poll(() =>
        page.evaluate(
          () =>
            window.__PUNCHPRESS_EDITOR__?.tools.getBrushSettings("eraser")?.size
        )
      )
      .toBe(124);
    await expect(page.getByRole("menu")).toHaveCount(0);
    expect(
      await page.evaluate(
        () => window.__PUNCHPRESS_EDITOR__?.tools.brushResizeAnchor
      )
    ).toBeNull();
  }
);
