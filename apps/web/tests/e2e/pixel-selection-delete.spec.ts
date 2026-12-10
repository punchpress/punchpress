import { expect, type Locator, test } from "@playwright/test";
import {
  gotoEditor,
  loadDocument,
  resetViewport,
  setViewport,
} from "./helpers/editor";

const RASTER_ID = "painted-raster";

const createPaintedDocument = (src: string) =>
  JSON.stringify({
    nodes: [
      {
        assetId: "asset-painted-raster",
        height: 256,
        id: RASTER_ID,
        mimeType: "image/png",
        name: "Painted",
        opacity: 1,
        parentId: "root",
        src,
        transform: { rotation: 0, scaleX: 1, scaleY: 1, x: 320, y: 220 },
        type: "image",
        visible: true,
        width: 256,
      },
    ],
    version: "1.12",
  });

test("Delete clears marquee-selected pixels, Shift+F5 opens Fill, and Cmd+J lifts them to a new layer", async ({
  page,
}) => {
  await gotoEditor(page);
  const src = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");

    canvas.width = 256;
    canvas.height = 256;
    if (context) {
      context.fillStyle = "#d94a2b";
      context.fillRect(0, 0, 256, 256);
    }
    return canvas.toDataURL("image/png");
  });

  await loadDocument(page, createPaintedDocument(src));
  await resetViewport(page);
  await setViewport(page, { x: 0, y: 0, zoom: 1 });
  await page.evaluate(
    (id) => window.__PUNCHPRESS_EDITOR__?.select(id),
    RASTER_ID
  );

  const canvas = page.locator(
    `[data-node-id="${RASTER_ID}"] [data-testid="raster-resident-canvas"] canvas`
  );

  await expect(canvas).toBeVisible();
  await expect.poll(() => sampleAlpha(canvas, { x: 80, y: 80 })).toBe(255);
  const box = await canvas.boundingBox();

  if (!box) {
    throw new Error("Expected the resident Raster canvas bounds");
  }

  await page.keyboard.press("m");
  await page.mouse.move(box.x + 40, box.y + 40);
  await page.mouse.down();
  await page.mouse.move(box.x + 120, box.y + 120, { steps: 8 });
  await page.mouse.up();
  await expect(page.getByTestId("pixel-selection-overlay")).toBeVisible();
  await expect(page.getByTestId("pixel-selection-task-bar")).toBeVisible();

  await page.keyboard.press("Delete");

  await expect.poll(() => sampleAlpha(canvas, { x: 80, y: 80 })).toBe(0);
  expect(await sampleAlpha(canvas, { x: 200, y: 200 })).toBe(255);
  expect(await sampleAlpha(canvas, { x: 20, y: 20 })).toBe(255);
  expect(await getImageNodeIds(page)).toEqual([RASTER_ID]);

  await page.keyboard.press("Shift+F5");
  await expect(page.getByRole("dialog", { name: "Fill" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: "Fill" })).toBeHidden();

  await page.keyboard.press("ControlOrMeta+j");

  await expect.poll(() => getImageNodeIds(page)).toHaveLength(2);
  const [, liftedId] = await getImageNodeIds(page);
  const lifted = await page.evaluate(
    (id) => window.__PUNCHPRESS_EDITOR__?.getNode(id),
    liftedId
  );
  expect({
    height: lifted?.height,
    width: lifted?.width,
    x: lifted?.transform.x,
    y: lifted?.transform.y,
  }).toEqual({ height: 80, width: 80, x: 360, y: 260 });
});

const getImageNodeIds = (page) =>
  page.evaluate(() =>
    (window.__PUNCHPRESS_EDITOR__?.nodes ?? [])
      .filter((node) => node.type === "image")
      .map((node) => node.id)
  );

const sampleAlpha = (canvas: Locator, point: { x: number; y: number }) =>
  canvas.evaluate(
    (element: HTMLCanvasElement, samplePoint: { x: number; y: number }) =>
      element
        .getContext("2d")
        ?.getImageData(samplePoint.x, samplePoint.y, 1, 1)
        .data.at(3) || 0,
    point
  );
