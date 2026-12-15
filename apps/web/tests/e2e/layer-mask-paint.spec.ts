import { expect, type Page, test } from "@playwright/test";
import { createPunchFileFromNodes } from "@punchpress/punch-schema";
import {
  gotoEditor,
  loadDocument,
  resetViewport,
  setViewport,
} from "./helpers/editor";
import { encodePngDataUrl } from "./helpers/png";

const SIZE = 256;
const RED = [255, 0, 0, 255];
const CLEAR_RED = [255, 0, 0, 0];

const maskSettings = {
  density: 1,
  enabled: true,
  feather: 0,
  linked: true,
  placement: null,
};

const createImageDocument = (src: string, mask: unknown = null) =>
  createPunchFileFromNodes([
    {
      height: SIZE,
      id: "photo",
      mask,
      mimeType: "image/png",
      name: "Photo",
      opacity: 1,
      parentId: "root",
      src,
      transform: { rotation: 0, scaleX: 1, scaleY: 1, x: 320, y: 220 },
      type: "image",
      visible: true,
      width: SIZE,
    },
  ] as never);

const openPhoto = async (page: Page, src: string, mask: unknown = null) => {
  await gotoEditor(page);
  await loadDocument(page, createImageDocument(src, mask));
  await resetViewport(page);
  await setViewport(page, { x: 0, y: 0, zoom: 1 });

  const canvas = page.locator(
    '[data-node-id="photo"] [data-testid="raster-resident-canvas"] canvas'
  );

  await expect(canvas).toBeVisible();
  await page.evaluate(() =>
    window.__PUNCHPRESS_EDITOR__?.selection.select("photo")
  );
  return canvas;
};

// Straight RGBA of one resident canvas pixel.
const readPixel = (page: Page, x: number, y: number) =>
  page.evaluate(
    ([px, py]) =>
      Array.from(
        window.__PUNCHPRESS_EDITOR__?.rasterSurface
          .readSurfacePixels("photo")
          .data.slice((py * 256 + px) * 4, (py * 256 + px) * 4 + 4) ?? []
      ),
    [x, y]
  );

const readMaskValue = (page: Page, x: number, y: number) =>
  page.evaluate(
    ([px, py]) => {
      const plane =
        window.__PUNCHPRESS_EDITOR__?.appearance.masks.getPixels("photo");

      return plane
        ? plane.data[
            (py - plane.bounds.y) * plane.bounds.width + px - plane.bounds.x
          ]
        : null;
    },
    [x, y]
  );

test(
  "Brush on the mask target paints the saved mask and leaves the pixels",
  { tag: ["@raster", "@layers"] },
  async ({ page }) => {
    const canvas = await openPhoto(
      page,
      encodePngDataUrl(SIZE, SIZE, () => RED)
    );
    const box = await canvas.boundingBox();

    if (!box) {
      throw new Error("Expected the resident Raster canvas bounds");
    }

    await page.evaluate(() => {
      const editor = window.__PUNCHPRESS_EDITOR__;
      editor?.appearance.masks.add("hide");
      editor?.tools.setBrushSettings({ color: "#FFFFFF", size: 20 }, "brush");
    });
    await page.keyboard.press("b");
    await page.mouse.move(box.x + 80, box.y + 80);
    await page.mouse.down();
    await page.mouse.move(box.x + 128, box.y + 80, { steps: 12 });
    await page.mouse.up();

    expect(await readMaskValue(page, 100, 80)).toBe(255);
    expect(await readMaskValue(page, 200, 200)).toBe(0);
    expect(await readPixel(page, 100, 80)).toEqual(RED);

    const contents = await page.evaluate(
      () => window.__PUNCHPRESS_EDITOR__?.document.serializeAsync() ?? ""
    );

    await loadDocument(page, contents);

    expect(await readMaskValue(page, 100, 80)).toBe(255);
    expect(await readMaskValue(page, 200, 200)).toBe(0);
  }
);

test(
  "Apply bakes the mask into the resident pixels as one undo step",
  { tag: ["@raster", "@layers"] },
  async ({ page }) => {
    await openPhoto(
      page,
      encodePngDataUrl(SIZE, SIZE, () => RED),
      {
        ...maskSettings,
        assetId: null,
        bounds: { height: 100, width: 100, x: 0, y: 0 },
        outside: 0,
        src: encodePngDataUrl(100, 100, () => [0, 0, 0, 255]),
      }
    );

    expect(
      await page.evaluate(() =>
        window.__PUNCHPRESS_EDITOR__?.appearance.masks.apply()
      )
    ).toBe(true);

    expect(await readPixel(page, 50, 50)).toEqual(RED);
    expect(await readPixel(page, 200, 200)).toEqual([0, 0, 0, 0]);

    await page.evaluate(() => window.__PUNCHPRESS_EDITOR__?.history.undo());

    expect(await readPixel(page, 200, 200)).toEqual(RED);
    expect(
      await page.evaluate(
        () => window.__PUNCHPRESS_EDITOR__?.nodes.get("photo").mask.outside
      )
    ).toBe(0);
  }
);

test(
  "From Transparency keeps the color under clear resident pixels",
  { tag: ["@raster", "@layers"] },
  async ({ page }) => {
    await openPhoto(
      page,
      encodePngDataUrl(SIZE, SIZE, (x) => (x < 128 ? CLEAR_RED : RED))
    );

    expect(
      await page.evaluate(() =>
        window.__PUNCHPRESS_EDITOR__?.appearance.masks.add("transparency")
      )
    ).toBe(true);

    expect(await readPixel(page, 10, 10)).toEqual(RED);
    expect(await readMaskValue(page, 10, 10)).toBe(0);
    expect(await readMaskValue(page, 200, 10)).toBe(255);
  }
);

test(
  "alpha lock recolors a translucent edge without filling adjacent clear pixels",
  { tag: ["@layers", "@raster"] },
  async ({ page }) => {
    const canvas = await openPhoto(
      page,
      encodePngDataUrl(SIZE, SIZE, (x) =>
        x < 120 ? [255, 0, 0, 128] : CLEAR_RED
      )
    );
    const box = await canvas.boundingBox();
    if (!box) throw new Error("Expected an image canvas");
    await page.keyboard.press("Slash");
    await page.evaluate(() => {
      window.__PUNCHPRESS_EDITOR__?.tools.setBrushSettings(
        { color: "#FFFFFF", size: 48, hardness: 1 },
        "brush"
      );
    });
    await page.keyboard.press("b");
    await page.mouse.click(box.x + 120, box.y + 80);
    await expect
      .poll(() => readPixel(page, 114, 80))
      .toEqual([255, 255, 255, 128]);
    expect((await readPixel(page, 126, 80))[3]).toBe(0);
    await page.keyboard.press("ControlOrMeta+KeyZ");
    expect(await readPixel(page, 114, 80)).toEqual([255, 0, 0, 128]);
  }
);
