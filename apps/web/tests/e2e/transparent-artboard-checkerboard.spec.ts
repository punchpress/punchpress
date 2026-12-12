import { expect, test } from "@playwright/test";
import { createPunchFileFromNodes } from "@punchpress/punch-schema";
import { gotoEditor, loadDocument, setViewport } from "./helpers/editor";

test(
  "transparent artboards show square checker tiles at a constant screen size",
  { tag: ["@workspace"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadDocument(
      page,
      createPunchFileFromNodes([
        {
          background: null,
          height: 5400,
          id: "artboard",
          locked: false,
          name: "Transparent",
          parentId: "root",
          transform: { rotation: 0, scaleX: 1, scaleY: 1, x: 0, y: 0 },
          type: "artboard",
          visible: true,
          width: 4500,
        },
      ] as never)
    );
    await setViewport(page, { x: 0, y: 0, zoom: 0.16 });

    const tile = await page
      .locator(".canvas-artboard-checkerboard")
      .evaluate((element) => {
        const [width, height] = window
          .getComputedStyle(element)
          .backgroundSize.split(" ")
          .map((value) => Number.parseFloat(value));

        return { height, width };
      });

    expect(tile.width).toBeCloseTo(100, 0);
    expect(tile.height).toBeCloseTo(tile.width, 3);
  }
);
