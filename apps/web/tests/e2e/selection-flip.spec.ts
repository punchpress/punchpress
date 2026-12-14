import { expect, test } from "@playwright/test";
import { gotoEditor, loadDocumentFixture, pauseForUi } from "./helpers/editor";

const IMAGE_ID = "flip-image";

// Inserts a 400x200 image whose left half is red and right half is blue.
const insertSplitImage = (page) => {
  return page.evaluate((id) => {
    const canvas = document.createElement("canvas");
    canvas.width = 400;
    canvas.height = 200;
    const context = canvas.getContext("2d");
    context.fillStyle = "#ff0000";
    context.fillRect(0, 0, 200, 200);
    context.fillStyle = "#0000ff";
    context.fillRect(200, 0, 200, 200);
    const editor = window.__PUNCHPRESS_EDITOR__;

    editor.nodes.insert([
      {
        assetId: `asset-${id}`,
        baseHeight: 200,
        baseWidth: 400,
        baseX: 0,
        baseY: 0,
        height: 200,
        id,
        mimeType: "image/png",
        name: "Split",
        opacity: 1,
        parentId: "root",
        pixelHeight: 200,
        pixelWidth: 400,
        src: canvas.toDataURL("image/png"),
        transform: { rotation: 0, scaleX: 1, scaleY: 1, x: 600, y: 300 },
        type: "image",
        visible: true,
        width: 400,
      },
    ]);
    editor.selection.select(id);
  }, IMAGE_ID);
};

// Reads one screen pixel from a real page screenshot.
const readScreenPixel = async (page, point) => {
  const png = (await page.screenshot()).toString("base64");

  return page.evaluate(
    async ({ base64, x, y }) => {
      const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
      const bitmap = await createImageBitmap(new Blob([bytes]));
      const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
      const context = canvas.getContext("2d");
      context.drawImage(bitmap, 0, 0);
      const scale = bitmap.width / window.innerWidth;
      const [r, g, b] = context.getImageData(
        Math.round(x * scale),
        Math.round(y * scale),
        1,
        1
      ).data;

      return { b, g, r };
    },
    { base64: png, ...point }
  );
};

const getImageQuarterPoints = async (page) => {
  const box = await page.locator(`[data-node-id="${IMAGE_ID}"]`).boundingBox();

  if (!box) {
    throw new Error("Missing image node");
  }

  return {
    left: { x: box.x + box.width * 0.25, y: box.y + box.height / 2 },
    right: { x: box.x + box.width * 0.75, y: box.y + box.height / 2 },
  };
};

test(
  "Shift+H mirrors an image on screen and keeps it in place",
  { tag: ["@selection"] },
  async ({ page }) => {
    await gotoEditor(page);
    await insertSplitImage(page);
    await pauseForUi(page);

    const points = await getImageQuarterPoints(page);
    await expect
      .poll(async () => (await readScreenPixel(page, points.left)).r)
      .toBeGreaterThan(200);

    await page.keyboard.press("Shift+H");
    await pauseForUi(page);

    await expect
      .poll(async () => (await readScreenPixel(page, points.left)).b)
      .toBeGreaterThan(200);
    expect((await readScreenPixel(page, points.right)).r).toBeGreaterThan(200);
    expect(await getImageQuarterPoints(page)).toEqual(points);
  }
);

test(
  "the canvas context menu flips the clicked selection",
  { tag: ["@selection"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadDocumentFixture(page, "shape-node-transform.svg");
    const node = page.locator('[data-node-id="shape-node"]');

    await node.click();
    await page.locator(".canvas-single-selection").click({ button: "right" });
    await page.getByRole("menuitem", { name: "Flip vertical" }).click();
    await pauseForUi(page);

    const scaleY = await page.evaluate(() => {
      return window.__PUNCHPRESS_EDITOR__.nodes.get("shape-node").transform
        .scaleY;
    });
    expect(scaleY).toBe(-1);
  }
);

test(
  "erasing a flipped image removes pixels under the cursor",
  { tag: ["@selection"] },
  async ({ page }) => {
    await gotoEditor(page);
    await insertSplitImage(page);
    await page.keyboard.press("Shift+H");
    await pauseForUi(page);
    const points = await getImageQuarterPoints(page);

    await page.keyboard.press("e");
    await page.evaluate(() => {
      window.__PUNCHPRESS_EDITOR__.tools.setBrushSettings(
        { size: 40 },
        "eraser"
      );
    });
    await page.mouse.move(points.left.x, points.left.y);
    await page.mouse.down();
    await page.mouse.move(points.left.x + 4, points.left.y, { steps: 2 });
    await page.mouse.up();
    await page.keyboard.press("v");
    await page.mouse.move(10, 10);
    await pauseForUi(page);

    // Erased pixels show the canvas behind them instead of blue; the mirrored
    // spot on the right stays red.
    await expect
      .poll(async () => (await readScreenPixel(page, points.left)).g)
      .toBeGreaterThan(200);
    const right = await readScreenPixel(page, points.right);
    expect(right.r).toBeGreaterThan(200);
    expect(right.g).toBeLessThan(60);
  }
);
