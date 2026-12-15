import { expect, test } from "@playwright/test";
import { createPunchFileFromNodes } from "@punchpress/punch-schema";
import { gotoEditor, loadDocument } from "./helpers/editor";
import { decodePng } from "./helpers/png";
import { BLUE, GREEN, MASK_SCENE_NODES, RED } from "./mask-scene";

const exportPng = async (page) => {
  await page.evaluate(() => {
    const record = { bytes: [] as number[] };
    window.__SAVE_PICKER__ = record;
    window.showSaveFilePicker = () =>
      Promise.resolve({
        createWritable: async () => ({
          close: () => Promise.resolve(),
          write: async (blob: Blob) => {
            record.bytes = [...new Uint8Array(await blob.arrayBuffer())];
          },
        }),
        name: "Masks.png",
      });
  });
  await page.keyboard.press("ControlOrMeta+Alt+Shift+KeyS");
  await page.getByRole("button", { name: "Export PNG" }).click();
  await expect
    .poll(() => page.evaluate(() => window.__SAVE_PICKER__.bytes.length))
    .toBeGreaterThan(0);

  const bytes = await page.evaluate(() => window.__SAVE_PICKER__.bytes);
  const png = decodePng(Buffer.from(bytes));

  return (x: number, y: number) => {
    const offset = (y * png.width + x) * 4;
    return [...png.data.subarray(offset, offset + 4)];
  };
};

test(
  "PNG export shows layer masks, vector masks, and clipping",
  { tag: ["@raster", "@workspace"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadDocument(
      page,
      createPunchFileFromNodes(MASK_SCENE_NODES as never)
    );
    await page.evaluate(() => window.__PUNCHPRESS_EDITOR__?.selection.set([]));

    const pixel = await exportPng(page);

    // Hide All with a painted square: the image shows only inside it.
    expect(pixel(30, 30)).toEqual(GREEN);
    expect(pixel(14, 14)[3]).toBe(0);

    // Feather 8 (σ 4) softens the square's edge to about half.
    expect(pixel(70, 30)[3]).toBeGreaterThan(90);
    expect(pixel(70, 30)[3]).toBeLessThan(170);
    expect(pixel(80, 30)[3]).toBeGreaterThanOrEqual(240);
    expect(pixel(62, 12)[3]).toBeLessThanOrEqual(3);

    // The clipped texture takes the base's alpha exactly (source-atop).
    expect(pixel(120, 30)).toEqual(RED);
    const edge = pixel(140, 30);
    expect(Math.abs(edge[3] - 128)).toBeLessThanOrEqual(2);
    expect(edge[0]).toBeGreaterThanOrEqual(253);
    expect(edge[2]).toBeLessThanOrEqual(2);
    expect(pixel(104, 4)[3]).toBe(0);

    // A circle vector mask.
    expect(pixel(180, 30)).toEqual(GREEN);
    expect(pixel(163, 13)[3]).toBe(0);

    // The base's shadow paints under the clip group but does not clip.
    expect(pixel(215, 15)).toEqual(RED);
    expect(pixel(255, 55)).toEqual(BLUE);
    expect(pixel(205, 5)[3]).toBe(0);

    // A group mask in the group's parent space.
    expect(pixel(300, 30)).toEqual(GREEN);
    expect(pixel(285, 15)[3]).toBe(0);

    // An unlinked mask keeps its document placement.
    expect(pixel(40, 80)).toEqual(GREEN);
    expect(pixel(20, 80)[3]).toBe(0);

    // Reveal All keeps the outside; density 0.5 half-hides the painted square.
    expect(pixel(62, 62)).toEqual(GREEN);
    expect(Math.abs(pixel(80, 80)[3] - 128)).toBeLessThanOrEqual(2);

    // An inverted vector mask hides the circle and keeps the rest.
    expect(pixel(130, 80)[3]).toBe(0);
    expect(pixel(112, 62)).toEqual(GREEN);
  }
);
