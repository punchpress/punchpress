import { expect, type Locator, type Page, test } from "@playwright/test";
import { createPunchFileFromNodes } from "@punchpress/punch-schema";
import {
  gotoEditor,
  loadDocument,
  resetViewport,
  setViewport,
} from "./helpers/editor";

const createRasterDocument = (src: string) =>
  createPunchFileFromNodes([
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
  ] as never);

// A 256 px Raster (transparent unless `fill` is given) with its left 100 px
// column selected.
const loadSelectedRaster = async (page: Page, fill?: string) => {
  await gotoEditor(page);
  const src = await page.evaluate((color) => {
    const canvas = document.createElement("canvas");
    const size = color ? 256 : 1;

    canvas.width = size;
    canvas.height = size;
    if (color) {
      const context = canvas.getContext("2d") as CanvasRenderingContext2D;

      context.fillStyle = color;
      context.fillRect(0, 0, size, size);
    }
    return canvas.toDataURL("image/png");
  }, fill);

  await loadDocument(page, createRasterDocument(src));
  await resetViewport(page);
  await setViewport(page, { x: 0, y: 0, zoom: 1 });

  const canvas = page.locator(
    '[data-node-id="clipped-raster"] [data-testid="raster-resident-canvas"] canvas'
  );

  await expect(canvas).toBeVisible();
  await page.evaluate(() => {
    const editor = window.__PUNCHPRESS_EDITOR__;

    editor.selection.select("clipped-raster");
    editor.pixelSelection.selectRect({ height: 256, width: 100, x: 0, y: 0 });
  });
  return canvas;
};

test(
  "a brush stroke across the selection edge paints only selected pixels",
  { tag: ["@raster"] },
  async ({ page }) => {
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

    await page.evaluate(() => window.__PUNCHPRESS_EDITOR__?.history.undo());
    expect(await sampleAlpha(canvas, { x: 60, y: 128 })).toBe(0);
  }
);

test(
  "Brush and Eraser inside a selection gap keep the document clean and preserve redo",
  { tag: ["@raster"] },
  async ({ page }) => {
    const canvas = await loadSelectedRaster(page, "#ff0000");
    const box = await canvas.boundingBox();
    if (!box) throw new Error("Raster missing");

    await page.evaluate(() => {
      const editor = window.__PUNCHPRESS_EDITOR__;
      editor.pixelSelection.selectRect(
        { height: 256, width: 56, x: 200, y: 0 },
        { mode: "add" }
      );
      editor.pixelSelection.invert();
      editor.history.undo();
      editor.tools.setBrushSettings({ size: 12 }, "brush");
      editor.tools.setBrushSettings({ size: 12 }, "eraser");
    });

    const history = () =>
      page.evaluate(() => {
        const editor = window.__PUNCHPRESS_EDITOR__;
        return {
          dirty: editor.document.isDirty,
          redo: editor.history.canRedo,
          steps: editor.history.getNumUndos(),
        };
      });
    const before = await history();
    expect(before).toMatchObject({ dirty: false, redo: true });

    for (const key of ["b", "e"]) {
      await page.keyboard.press(key);
      await page.mouse.move(box.x + 150, box.y + 80);
      await page.mouse.down();
      await page.mouse.move(box.x + 150, box.y + 160, { steps: 6 });
      await page.mouse.up();
      expect(await history()).toEqual(before);
    }
  }
);

test(
  "a long brush stroke across a feathered edge keeps unselected pixels and blends the feather",
  { tag: ["@raster"] },
  async ({ page }) => {
    const canvas = await loadSelectedRaster(page, "#ff0000");

    await page.evaluate(async () => {
      const editor = window.__PUNCHPRESS_EDITOR__;

      await editor.pixelSelection.feather(8);
      editor.tools.setBrushSettings(
        { color: "#000000", hardness: 1, size: 24 },
        "brush"
      );
    });
    const before = await readPixels(canvas);
    const box = await canvas.boundingBox();

    if (!box) {
      throw new Error("Expected the resident Raster canvas bounds");
    }

    // Back and forth across the edge so later dabs overlap earlier ones.
    await page.keyboard.press("b");
    await page.mouse.move(box.x + 230, box.y + 128);
    await page.mouse.down();
    await page.mouse.move(box.x + 30, box.y + 128, { steps: 24 });
    await page.mouse.move(box.x + 230, box.y + 140, { steps: 24 });
    await page.mouse.move(box.x + 30, box.y + 116, { steps: 24 });
    await page.mouse.up();

    await expect
      .poll(async () => (await readPixels(canvas)).at(128 * 256 * 4 + 40 * 4))
      .toBe(0);
    const after = await readPixels(canvas);
    const pixel = (pixels: number[], x: number, y: number) =>
      pixels.slice((y * 256 + x) * 4, (y * 256 + x) * 4 + 4);
    const changedOutside: number[][] = [];

    for (let y = 100; y < 160; y += 1) {
      for (let x = 130; x < 256; x += 1) {
        if (pixel(after, x, y).join() !== pixel(before, x, y).join()) {
          changedOutside.push([x, y]);
        }
      }
    }

    expect(changedOutside).toEqual([]);
    expect(pixel(after, 40, 128)).toEqual([0, 0, 0, 255]);
    const [red, green, blue, alpha] = pixel(after, 100, 128);

    expect(alpha).toBe(255);
    expect(red).toBeGreaterThan(20);
    expect(red).toBeLessThan(235);
    expect([green, blue]).toEqual([0, 0]);
  }
);

test(
  "Quick Mask tints unselected pixels and repaints only the brushed area",
  { tag: ["@raster"] },
  async ({ page }) => {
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
      window.__PUNCHPRESS_EDITOR__.tools.setBrushSettings(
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
        window.__PUNCHPRESS_EDITOR__.nodes.all.map((node) => node.id)
      )
    ).toEqual(["clipped-raster"]);
    expect(await sampleAlpha(canvas, { x: 50, y: 128 })).toBe(0);
  }
);

test(
  "Free Transform keeps an elliptical cutout live through preview, apply, undo and reopen",
  { tag: ["@raster", "@selection"] },
  async ({ page }) => {
    const canvas = await loadSelectedRaster(page, "#dd4422");
    const box = await canvas.boundingBox();
    if (!box) throw new Error("Raster missing");
    await page.evaluate(() =>
      window.__PUNCHPRESS_EDITOR__.pixelSelection.selectEllipse({
        x: 16,
        y: 24,
        width: 80,
        height: 80,
      })
    );
    await page
      .getByRole("button", { name: "Free Transform", exact: true })
      .click();
    await expect(page.getByTestId("free-transform")).toBeVisible();
    const start = { x: box.x + 36, y: box.y + 64 };
    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    await page.mouse.move(start.x + 120, start.y, { steps: 6 });
    await page.mouse.up();
    await expect.poll(() => sampleAlpha(canvas, { x: 56, y: 64 })).toBe(0);
    expect(await sampleAlpha(canvas, { x: 17, y: 25 })).toBe(255);
    await page.keyboard.press("Escape");
    await expect.poll(() => sampleAlpha(canvas, { x: 56, y: 64 })).toBe(255);
    await page.keyboard.press("Control+Alt+t");
    await expect(page.getByTestId("free-transform")).toBeVisible();
    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    await page.mouse.move(start.x + 120, start.y, { steps: 6 });
    await page.mouse.up();
    await page.keyboard.press("Enter");
    const selectionX = () =>
      page.evaluate(
        () => window.__PUNCHPRESS_EDITOR__.pixelSelection.getMask()?.rect.x
      );
    await expect.poll(selectionX).toBe(136);
    await page.keyboard.press("Control+z");
    expect(await selectionX()).toBe(16);
    expect(await sampleAlpha(canvas, { x: 56, y: 64 })).toBe(255);
    await page.keyboard.press("Control+Shift+z");
    expect(await selectionX()).toBe(136);
    const saved = await page.evaluate(() =>
      window.__PUNCHPRESS_EDITOR__.document.serializeAsync()
    );
    await loadDocument(page, saved);
    await expect.poll(() => sampleAlpha(canvas, { x: 56, y: 64 })).toBe(0);
    expect(await sampleAlpha(canvas, { x: 17, y: 25 })).toBe(255);
  }
);

test(
  "Hue preview preserves selection edges, reset and cancellation restore the original",
  { tag: ["@raster"] },
  async ({ page }) => {
    const canvas = await loadSelectedRaster(page, "#ff0000");
    const sample = (x: number) =>
      canvas.evaluate(
        (c: HTMLCanvasElement, x) =>
          Array.from(c.getContext("2d")?.getImageData(x, 110, 1, 1).data ?? []),
        x
      );
    await page.getByRole("button", { name: "Adjustments" }).click();
    await page.getByRole("menuitem", { name: "Hue / Saturation" }).click();
    const hue = page.locator('input[aria-label="Hue"]');
    await hue.fill("120");
    await expect.poll(() => sample(60)).toEqual([0, 255, 0, 255]);
    expect(await sample(120)).toEqual([255, 0, 0, 255]);
    const compare = page.getByRole("button", { name: "Show original" });
    await compare.click();
    await expect.poll(() => sample(60)).toEqual([255, 0, 0, 255]);
    await compare.click();
    await expect.poll(() => sample(60)).toEqual([0, 255, 0, 255]);
    await page.getByRole("button", { name: "Reset", exact: true }).click();
    await expect.poll(() => sample(60)).toEqual([255, 0, 0, 255]);
    await hue.fill("-120");
    await expect.poll(() => sample(60)).toEqual([0, 0, 255, 255]);
    await page.getByRole("button", { name: "Cancel", exact: true }).click();
    expect(await sample(60)).toEqual([255, 0, 0, 255]);
  }
);

const readPixels = (canvas: Locator) =>
  canvas.evaluate((element: HTMLCanvasElement) => [
    ...(element
      .getContext("2d")
      ?.getImageData(0, 0, element.width, element.height).data ?? []),
  ]);

const sampleAlpha = (canvas: Locator, point: { x: number; y: number }) =>
  canvas.evaluate(
    (element: HTMLCanvasElement, samplePoint: { x: number; y: number }) =>
      element
        .getContext("2d")
        ?.getImageData(samplePoint.x, samplePoint.y, 1, 1)
        .data.at(3) || 0,
    point
  );
