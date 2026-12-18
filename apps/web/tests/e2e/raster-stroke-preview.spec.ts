import { expect, type Page, test } from "@playwright/test";
import {
  createDefaultArtboardNode,
  createDefaultImageNode,
} from "@punchpress/engine";
import { createPunchFileFromNodes } from "@punchpress/punch-schema";
import { centerOn, toScreen } from "./helpers/appearance-sweep";
import { gotoEditor, loadDocument } from "./helpers/editor";
import { changedPixelRatio } from "./helpers/frame-pixels";
import { observeDrag } from "./helpers/observe-drag";
import { decodePng, encodePngDataUrl } from "./helpers/png";

test.beforeEach(async ({ page }) => {
  await gotoEditor(page);
});

test(
  "a fine Brush line stays visible while drawing and on release at print zoom",
  { tag: ["@raster"] },
  async ({ page }) => {
    const src = encodePngDataUrl(256, 256, () => [255, 255, 255, 255]);
    const { id, center } = await loadImage(page, src);
    await centerOn(page, center, 0.15);
    await selectBrush(page, id, 4);
    const { x, y } = await toScreen(page, center);
    const line = () =>
      greenChannel(page, {
        x: Math.round(x) - 9,
        y: Math.round(y),
        width: 18,
        height: 1,
      });
    await page.mouse.move(x - 14, y);
    await page.mouse.down();
    await page.mouse.move(x + 14, y, { steps: 6 });
    expect(Math.max(...(await line()))).toBeLessThan(230);
    await page.mouse.up();
    expect(Math.max(...(await line()))).toBeLessThan(230);
    await page.keyboard.press("ControlOrMeta+z");
    expect(Math.min(...(await line()))).toBe(255);
  }
);

test(
  "a one-pixel Brush stroke keeps its screen coverage during drawing, release and reopen",
  { tag: ["@raster"] },
  async ({ page }) => {
    const frame = createDefaultArtboardNode("Print");
    frame.width = 4383;
    frame.height = 5261;
    frame.transform.x = -0.375;
    frame.transform.y = 371.75;
    await loadDocument(page, createPunchFileFromNodes([frame]));
    const center = {
      x: frame.transform.x + Math.floor(frame.width / 2),
      y: frame.transform.y + Math.floor(frame.height / 2),
    };
    await centerOn(page, center, 0.32);
    await selectBrush(page, frame.id, 1);
    const point = await toScreen(page, center);
    const x = Math.round(point.x);
    const y = Math.round(point.y) - 3;
    const profile = () =>
      greenChannel(page, { x, y: y - 3, width: 1, height: 6 });

    const start = x - 116;
    const end = x + 116;
    const tipClearance = 6;
    const left = start + tipClearance;
    const samples = await observeDrag(
      page,
      async (waitForFrame) => {
        await page.mouse.move(start, y);
        await page.mouse.down();
        await page.mouse.move(end, y, { steps: 16 });
        await waitForFrame();
        await page.mouse.up();
      },
      (frame, previous) => {
        const { pointer, index, image } = frame;
        const right = Math.floor(pointer.x) - tipClearance;
        if (right < left) return null;
        const green = (column: number) =>
          Array.from(
            { length: 6 },
            (_, i) => image.data[4 * ((y - 3 + i) * image.width + column) + 1]
          );
        const trail = Array.from({ length: right - left + 1 }, (_, i) =>
          Math.min(...green(left + i))
        );
        const width =
          Math.floor(previous?.pointer.x ?? start) - tipClearance - left + 1;
        return {
          index,
          pointer,
          line: green(x),
          lightest: Math.max(...trail),
          changed:
            previous && width > 0
              ? changedPixelRatio(previous, frame, {
                  x: left,
                  y: y - 3,
                  width,
                  height: 6,
                })
              : 0,
        };
      }
    );
    const ink = samples.filter((sample) => sample !== null);
    const held = ink.findLast(
      ({ pointer }) => pointer.phase === "move" && pointer.x === end
    );
    if (
      !held ||
      !ink.some(({ pointer }) => pointer.phase === "move" && pointer.x < end) ||
      ink.at(-1)?.pointer.phase !== "up"
    ) {
      throw new Error(
        "Inconclusive recording. Expected moving, held and released Brush frames"
      );
    }
    for (const sample of ink) {
      expect(sample.lightest, JSON.stringify(sample)).toBeLessThan(245);
      expect(sample.changed, JSON.stringify(sample)).toBe(0);
    }
    expect(await profile()).toEqual(held.line);

    await page.evaluate(async () => {
      const editor = window.__PUNCHPRESS_EDITOR__;
      if (!editor) throw new Error("Expected the editor to be ready");
      const file = await editor.document.design.save("Fine line");
      await editor.document.design.load(file);
      editor.tools.setActive("brush");
    });
    await page.waitForFunction(() => {
      const editor = window.__PUNCHPRESS_EDITOR__;
      return editor && !editor.pendingViewportFocusFrame;
    });
    await centerOn(page, center, 0.32);
    expect(await profile()).toEqual(held.line);
  }
);

test(
  "hidden pixels do not tint the edges of a crop at fractional zoom",
  { tag: ["@raster"] },
  async ({ page }) => {
    const src = encodePngDataUrl(256, 256, (x) => {
      if (x < 47 || x >= 209) return [150, 18, 214, 255];
      if (x >= 104 && x < 152) return [20, 170, 80, 255];
      return [0, 0, 0, 0];
    });
    const { id, center } = await loadImage(page, src);
    await page.evaluate((nodeId) => {
      const editor = window.__PUNCHPRESS_EDITOR__;
      if (!editor) throw new Error("Expected the editor to be ready");
      editor.selection.select(nodeId);
      editor.raster.startCrop();
      editor.raster.updateCrop({ x: 47, y: 0, width: 162, height: 256 });
      editor.raster.commitCrop();
      editor.tools.setActive("eraser");
    }, id);
    for (const zoom of [0.33, 1.5, 2]) {
      await centerOn(page, center, zoom);
      const { x, y } = await toScreen(page, center);
      const halfWidth = Math.ceil(81 * zoom) + 2;
      const row = decodePng(
        await page.screenshot({
          clip: {
            x: Math.round(x) - halfWidth,
            y: Math.round(y),
            width: 2 * halfWidth,
            height: 1,
          },
          scale: "css",
        })
      );
      expect(row.data[halfWidth * 4 + 1]).toBe(170);
      const tint = Array.from(
        { length: row.width },
        (_, i) => row.data[4 * i + 2] - row.data[4 * i + 1]
      );
      expect(Math.max(...tint)).toBeLessThan(10);
    }
  }
);

const loadImage = async (page: Page, src: string) => {
  const image = createDefaultImageNode({ src, width: 256, height: 256 });
  await loadDocument(page, createPunchFileFromNodes([image]));
  return {
    id: image.id,
    center: {
      x: image.transform.x + image.width / 2,
      y: image.transform.y + image.height / 2,
    },
  };
};

const selectBrush = (page: Page, id: string, size: number) =>
  page.evaluate(
    ({ nodeId, brushSize }) => {
      const editor = window.__PUNCHPRESS_EDITOR__;
      if (!editor) throw new Error("Expected the editor to be ready");
      editor.selection.select(nodeId);
      editor.tools.setActive("brush");
      editor.tools.setBrushSettings(
        {
          color: "#000000",
          size: brushSize,
          hardness: 1,
          smoothing: 0,
          spacing: 0,
        },
        "brush"
      );
    },
    { nodeId: id, brushSize: size }
  );

const greenChannel = async (
  page: Page,
  clip: { height: number; width: number; x: number; y: number }
) => {
  const { data, width, height } = decodePng(
    await page.screenshot({ clip, scale: "css" })
  );
  return Array.from({ length: width * height }, (_, i) => data[4 * i + 1]);
};
