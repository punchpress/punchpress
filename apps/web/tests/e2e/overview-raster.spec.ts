import { expect, type Page, test } from "@playwright/test";
import { createDefaultArtboardNode } from "@punchpress/engine";
import { createPunchFileFromNodes } from "@punchpress/punch-schema";
import { centerOn, readPixel, toScreen } from "./helpers/appearance-sweep";
import { gotoEditor, loadDocument } from "./helpers/editor";
import { encodePngDataUrl } from "./helpers/png";

const spot = { x: 640, y: 420 };
const red = [240, 20, 40];
const blue = [20, 68, 192];
const ink = [0, 0, 0];

const openPhoto = async (page: Page, cropped: boolean) => {
  await gotoEditor(page);
  const frame = createDefaultArtboardNode();
  const frames = Array.from({ length: 5 }, (_, i) => ({
    ...frame,
    height: 320,
    width: 480,
    id: "print-" + i,
    transform: { ...frame.transform, x: 400 + i * 650, y: 240 },
  }));
  await loadDocument(
    page,
    createPunchFileFromNodes([
      ...frames,
      {
        assetId: "photo-source",
        baseHeight: 180,
        baseWidth: 300,
        baseX: cropped ? -180 : 0,
        baseY: 0,
        height: 180,
        id: "photo",
        mimeType: "image/png",
        name: "Photo",
        opacity: 1,
        parentId: frames[0].id,
        pixelHeight: 180,
        pixelWidth: 300,
        src: encodePngDataUrl(300, 180, (x) =>
          x < 150 ? [240, 20, 40, 255] : [20, 68, 192, 255]
        ),
        transform: { rotation: 0, scaleX: 1, scaleY: 1, x: 590, y: 350 },
        type: "image",
        visible: true,
        width: cropped ? 120 : 300,
      },
    ])
  );
};

const expectColor = async (page: Page, zoom: number, color: number[]) => {
  await page.mouse.move(290, 150);
  await centerOn(page, spot, zoom);
  const screen = await toScreen(page, spot);
  await expect.poll(() => readPixel(page, screen)).toEqual(color);
  return screen;
};

test(
  "zooming out keeps the visible side of a cropped photo",
  { tag: ["@raster", "@workspace"] },
  async ({ page }) => {
    await openPhoto(page, true);
    await expectColor(page, 1, blue);
    await expectColor(page, 0.32, blue);
  }
);

test(
  "a zoomed-out artboard shows a photo after it loads, then tracks paint and Undo",
  { tag: ["@raster", "@workspace"] },
  async ({ page }) => {
    await openPhoto(page, false);
    await expectColor(page, 0.32, red);
    await expectColor(page, 1, red);
    await page.evaluate(() => {
      const editor = window.__PUNCHPRESS_EDITOR__;
      editor.selection.select("photo");
      editor.tools.setBrushSettings(
        { color: "#000000", hardness: 1, size: 32 },
        "brush"
      );
    });
    await page.keyboard.press("b");
    const screen = await toScreen(page, spot);
    await page.mouse.click(screen.x, screen.y);
    await page.keyboard.press("v");
    await page.evaluate(() => window.__PUNCHPRESS_EDITOR__.selection.clear());
    await expectColor(page, 1, ink);
    const preview = await expectColor(page, 0.32, ink);
    await page.keyboard.press("ControlOrMeta+z");
    await expect.poll(() => readPixel(page, preview)).toEqual(red);
    await page.keyboard.press("ControlOrMeta+Shift+z");
    await expect.poll(() => readPixel(page, preview)).toEqual(ink);
  }
);
