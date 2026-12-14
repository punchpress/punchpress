import { expect, test } from "@playwright/test";
import { gotoEditor, pauseForUi, setViewport } from "./helpers/editor";

const IMAGE_SIZE = { height: 5400, width: 4500 };
const ERASER_SIZE = 1728;
const ZOOM = 0.15;

const insertRedImage = (page) => {
  return page.evaluate(({ height, width }) => {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    context.fillStyle = "#ff0000";
    context.fillRect(0, 0, width, height);
    const editor = window.__PUNCHPRESS_EDITOR__;

    editor.nodes.insert([
      {
        assetId: "asset-red",
        baseHeight: height,
        baseWidth: width,
        baseX: 0,
        baseY: 0,
        height,
        id: "red-image",
        mimeType: "image/png",
        name: "Red",
        opacity: 1,
        parentId: "root",
        pixelHeight: height,
        pixelWidth: width,
        src: canvas.toDataURL("image/png"),
        transform: { rotation: 0, scaleX: 1, scaleY: 1, x: 0, y: 0 },
        type: "image",
        visible: true,
        width,
      },
    ]);
    editor.selection.select("red-image");
  }, IMAGE_SIZE);
};

// Returns how red each sample just inside the leading (top) edge is.
const readLeadingEdgeRedness = async (page, center, radius) => {
  const png = (await page.screenshot()).toString("base64");

  return page.evaluate(
    async ({ base64, center, radius }) => {
      const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
      const bitmap = await createImageBitmap(new Blob([bytes]));
      const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
      const context = canvas.getContext("2d");
      context.drawImage(bitmap, 0, 0);
      const scale = bitmap.width / window.innerWidth;

      return [-0.6, -0.3, 0, 0.3, 0.6].map((offset) => {
        const angle = -Math.PI / 2 + offset;
        const x = center.x + Math.cos(angle) * radius * 0.9;
        const y = center.y + Math.sin(angle) * radius * 0.9;
        const [r, g] = context.getImageData(
          Math.round(x * scale),
          Math.round(y * scale),
          1,
          1
        ).data;

        return r - g;
      });
    },
    { base64: png, center, radius }
  );
};

test(
  "a large eraser paused mid-drag erases up to its leading edge",
  { tag: ["@raster"] },
  async ({ page }) => {
    await gotoEditor(page);
    await insertRedImage(page);
    await setViewport(page, { x: 0, y: 0, zoom: ZOOM });
    await pauseForUi(page);
    await page.keyboard.press("e");
    await page.evaluate((size) => {
      window.__PUNCHPRESS_EDITOR__.tools.setBrushSettings({ size }, "eraser");
    }, ERASER_SIZE);

    const box = await page.locator('[data-node-id="red-image"]').boundingBox();
    if (!box) {
      throw new Error("Missing image node");
    }
    const radius = (ERASER_SIZE * ZOOM) / 2;
    const start = { x: box.x + box.width / 2, y: box.y + box.height * 0.6 };
    const end = { x: start.x, y: start.y - radius * 0.8 };

    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    await page.mouse.move(end.x, end.y, { steps: 10 });

    // The button is still held: the stroke must catch up while the cursor rests.
    await expect
      .poll(async () =>
        Math.max(...(await readLeadingEdgeRedness(page, end, radius)))
      )
      .toBeLessThan(40);

    await page.mouse.up();
  }
);
