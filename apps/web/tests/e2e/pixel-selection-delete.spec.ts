import { expect, type Locator, test } from "@playwright/test";
import { createPunchFileFromNodes } from "@punchpress/punch-schema";
import {
  gotoEditor,
  loadDocument,
  resetViewport,
  setViewport,
} from "./helpers/editor";

const RASTER_ID = "painted-raster";

const createPaintedNode = (src: string) => ({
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
});

const createPaintedDocument = (src: string) =>
  createPunchFileFromNodes([createPaintedNode(src)] as never);

test(
  "Delete clears marquee-selected pixels, Shift+F5 opens Fill, and Cmd+J lifts them to a new layer",
  { tag: ["@raster"] },
  async ({ page }) => {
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
      (id) => window.__PUNCHPRESS_EDITOR__?.selection.select(id),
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
      (id) => window.__PUNCHPRESS_EDITOR__?.nodes.get(id),
      liftedId
    );
    expect({
      height: lifted?.height,
      width: lifted?.width,
      x: lifted?.transform.x,
      y: lifted?.transform.y,
    }).toEqual({ height: 80, width: 80, x: 360, y: 260 });
  }
);

test(
  "a cropped Raster reads and clears the pixels its selection shows",
  { tag: ["@raster"] },
  async ({ page }) => {
    await gotoEditor(page);
    const src = await page.evaluate(() => {
      const canvas = document.createElement("canvas");
      const context = canvas.getContext("2d") as CanvasRenderingContext2D;

      canvas.width = 256;
      canvas.height = 256;
      context.fillStyle = "#ff0000";
      context.fillRect(0, 0, 128, 256);
      context.fillStyle = "#0000ff";
      context.fillRect(128, 0, 128, 256);
      return canvas.toDataURL("image/png");
    });

    await loadDocument(page, createPaintedDocument(src));
    await resetViewport(page);
    await setViewport(page, { x: 0, y: 0, zoom: 1 });
    await expect(
      page.locator(
        `[data-node-id="${RASTER_ID}"] [data-testid="raster-resident-canvas"] canvas`
      )
    ).toBeVisible();

    const result = await page.evaluate(async (id) => {
      const editor = window.__PUNCHPRESS_EDITOR__;
      const readPlane = async () => {
        const png = await editor.pixelSelection.exportPlaneImage();
        const bitmap = await createImageBitmap(png as Blob);
        const canvas = document.createElement("canvas");
        const context = canvas.getContext("2d") as CanvasRenderingContext2D;

        canvas.width = bitmap.width;
        canvas.height = bitmap.height;
        context.drawImage(bitmap, 0, 0);
        const at = (x: number) => [...context.getImageData(x, 128, 1, 1).data];

        return { at10: at(10), at60: at(60), width: bitmap.width };
      };

      editor.selection.select(id);
      editor.raster.startCrop(id);
      editor.raster.updateCrop({ height: 256, width: 128, x: 128, y: 0 });
      editor.raster.commitCrop();
      editor.pixelSelection.selectRect({ height: 256, width: 20, x: 0, y: 0 });
      const cropped = await readPlane();

      await editor.pixelSelection.clear();
      return { cleared: await readPlane(), cropped };
    }, RASTER_ID);

    expect(result).toEqual({
      cleared: { at10: [0, 0, 0, 0], at60: [0, 0, 255, 255], width: 128 },
      cropped: { at10: [0, 0, 255, 255], at60: [0, 0, 255, 255], width: 128 },
    });
  }
);

test(
  "Delete over a cropped Frame-child Raster keeps the pixels its crop hides",
  { tag: ["@raster"] },
  async ({ page }) => {
    await gotoEditor(page);
    const src = await page.evaluate(() => {
      const canvas = document.createElement("canvas");
      const context = canvas.getContext("2d") as CanvasRenderingContext2D;

      canvas.width = 256;
      canvas.height = 256;
      context.fillStyle = "#ff0000";
      context.fillRect(0, 0, 256, 256);
      return canvas.toDataURL("image/png");
    });
    const placement = { rotation: 0, scaleX: 1, scaleY: 1, x: 320, y: 220 };

    await loadDocument(
      page,
      createPunchFileFromNodes([
        {
          background: "#ffffff",
          height: 256,
          id: "frame",
          locked: false,
          name: "Frame",
          parentId: "root",
          transform: placement,
          type: "artboard",
          visible: true,
          width: 256,
        },
        {
          ...createPaintedNode(src),
          parentId: "frame",
        },
      ] as never)
    );
    await resetViewport(page);
    await setViewport(page, { x: 0, y: 0, zoom: 1 });
    await expect(
      page.locator(
        `[data-node-id="${RASTER_ID}"] [data-testid="raster-resident-canvas"] canvas`
      )
    ).toBeVisible();

    const alpha = await page.evaluate(async (id) => {
      const editor = window.__PUNCHPRESS_EDITOR__;

      editor.selection.select(id);
      editor.raster.startCrop(id);
      editor.raster.updateCrop({ height: 256, width: 128, x: 128, y: 0 });
      editor.raster.commitCrop();
      const node = editor.nodes.get(id);
      const { bounds } = editor.rasterSurface.getSurfaceGeometry(id, {
        height: node.baseHeight ?? node.height,
        width: node.baseWidth ?? node.width,
        x: node.baseX ?? 0,
        y: node.baseY ?? 0,
      });
      const { canvas } = editor.rasterSurface.getPresentation(id);
      const context = canvas.getContext("2d") as CanvasRenderingContext2D;
      const at = (x: number) =>
        context.getImageData(
          Math.floor(((x - bounds.x) * canvas.width) / bounds.width),
          Math.floor(((128 - bounds.y) * canvas.height) / bounds.height),
          1,
          1
        ).data[3];
      const hiddenBefore = at(-64);

      editor.pixelSelection.selectRect({ height: 256, width: 256, x: 0, y: 0 });
      await editor.pixelSelection.clear();

      return { hidden: at(-64), hiddenBefore, visible: at(64) };
    }, RASTER_ID);

    expect(alpha).toEqual({ hidden: 255, hiddenBefore: 255, visible: 0 });
  }
);

const getImageNodeIds = (page) =>
  page.evaluate(() =>
    (window.__PUNCHPRESS_EDITOR__?.nodes.all ?? [])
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
