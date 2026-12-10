import { expect, type Locator, type Page, test } from "@playwright/test";
import {
  gotoEditor,
  loadDocument,
  resetViewport,
  setViewport,
} from "./helpers/editor";

const createRasterDocument = (src: string) =>
  JSON.stringify({
    nodes: [
      {
        assetId: "asset-clipped-raster",
        height: 256,
        id: "clipped-raster",
        mimeType: "image/png",
        name: "Clipped Raster",
        opacity: 1,
        parentId: "root",
        src,
        transform: { rotation: 0, scaleX: 1, scaleY: 1, x: 320, y: 220 },
        type: "image",
        visible: true,
        width: 256,
      },
    ],
    version: "1.8",
  });

// A transparent 256 px Raster with its left 100 px column selected.
const loadSelectedRaster = async (page: Page) => {
  await gotoEditor(page);
  const src = await page.evaluate(() => {
    const canvas = document.createElement("canvas");

    canvas.width = 1;
    canvas.height = 1;
    return canvas.toDataURL("image/png");
  });

  await loadDocument(page, createRasterDocument(src));
  await resetViewport(page);
  await setViewport(page, { x: 0, y: 0, zoom: 1 });

  const canvas = page.locator(
    '[data-node-id="clipped-raster"] [data-testid="raster-resident-canvas"] canvas'
  );

  await expect(canvas).toBeVisible();
  await page.evaluate(() => {
    const editor = window.__PUNCHPRESS_EDITOR__;

    editor.select("clipped-raster");
    editor.pixelSelection.selectRect({ height: 256, width: 100, x: 0, y: 0 });
  });
  return canvas;
};

test("a brush stroke across the selection edge paints only selected pixels", async ({
  page,
}) => {
  const canvas = await loadSelectedRaster(page);
  const box = await canvas.boundingBox();

  if (!box) {
    throw new Error("Expected the resident Raster canvas bounds");
  }

  // Starts outside the selection and drags into it.
  await page.keyboard.press("b");
  await page.mouse.move(box.x + 200, box.y + 128);
  await page.mouse.down();
  await page.mouse.move(box.x + 40, box.y + 128, { steps: 16 });
  await page.mouse.up();

  await expect.poll(() => sampleAlpha(canvas, { x: 60, y: 128 })).toBe(255);
  expect(await sampleAlpha(canvas, { x: 99, y: 128 })).toBe(255);
  expect(await sampleAlpha(canvas, { x: 100, y: 128 })).toBe(0);
  expect(await sampleAlpha(canvas, { x: 180, y: 128 })).toBe(0);

  await page.evaluate(() => window.__PUNCHPRESS_EDITOR__?.undo());
  expect(await sampleAlpha(canvas, { x: 60, y: 128 })).toBe(0);
});

test("Quick Mask tints unselected pixels and repaints only the brushed area", async ({
  page,
}) => {
  const canvas = await loadSelectedRaster(page);

  await page.keyboard.press("q");

  const tint = page.getByTestId("quick-mask-overlay");

  await expect(tint).toBeVisible();
  expect(await sampleAlpha(tint, { x: 50, y: 128 })).toBe(0);
  expect(await sampleAlpha(tint, { x: 180, y: 128 })).toBe(255);

  const box = await tint.boundingBox();

  if (!box) {
    throw new Error("Expected the Quick Mask overlay bounds");
  }

  await page.evaluate(() =>
    window.__PUNCHPRESS_EDITOR__.setBrushSettings(
      { color: "#000000", hardness: 1, size: 20 },
      "brush"
    )
  );
  await page.keyboard.press("b");
  await page.mouse.move(box.x + 50, box.y + 128);
  await page.mouse.down();
  await page.mouse.up();

  await expect.poll(() => sampleAlpha(tint, { x: 50, y: 128 })).toBe(255);
  expect(await sampleAlpha(tint, { x: 50, y: 60 })).toBe(0);

  await page.keyboard.press("q");
  await expect(tint).toHaveCount(0);
  expect(
    await page.evaluate(() =>
      window.__PUNCHPRESS_EDITOR__.nodes.map((node) => node.id)
    )
  ).toEqual(["clipped-raster"]);
  expect(await sampleAlpha(canvas, { x: 50, y: 128 })).toBe(0);
});

const sampleAlpha = (canvas: Locator, point: { x: number; y: number }) =>
  canvas.evaluate(
    (element: HTMLCanvasElement, samplePoint: { x: number; y: number }) =>
      element
        .getContext("2d")
        ?.getImageData(samplePoint.x, samplePoint.y, 1, 1)
        .data.at(3) || 0,
    point
  );
