import { expect, test } from "@playwright/test";
import { gotoEditor, loadDocumentFixture, pauseForUi } from "./helpers/editor";

const ANCHOR_ID = "shape-node";

// Adds a second shape below-right of the fixture shape and returns both frames.
const setupScene = async (page) => {
  await gotoEditor(page);
  await loadDocumentFixture(page, "shape-node-transform.svg");

  return page.evaluate((anchorId) => {
    const editor = window.__PUNCHPRESS_EDITOR__;
    const anchor = editor.nodes.getSelectionFrame(anchorId).bounds;
    editor.nodes.addShape(
      { x: anchor.maxX + 120, y: anchor.maxY + 80 },
      "polygon"
    );
    const movingId = editor.selection.id;

    return {
      anchor,
      moving: editor.nodes.getSelectionFrame(movingId).bounds,
      movingId,
      zoom: editor.viewport.zoom,
    };
  }, ANCHOR_ID);
};

const getMinX = (page, nodeId) => {
  return page.evaluate((id) => {
    return window.__PUNCHPRESS_EDITOR__.nodes.getSelectionFrame(id).bounds.minX;
  }, nodeId);
};

const startDragToward = async (page, scene) => {
  const box = await page
    .locator(`[data-node-id="${scene.movingId}"]`)
    .boundingBox();

  if (!box) {
    throw new Error("Missing moving node");
  }

  const start = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  const dx = (scene.anchor.minX - scene.moving.minX) * scene.zoom + 2;

  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(start.x + dx, start.y - 20, { steps: 12 });
};

test(
  "dragging near another object snaps and shows a guide on the aligned edge",
  { tag: ["@selection"] },
  async ({ page }) => {
    const scene = await setupScene(page);
    await pauseForUi(page);
    await startDragToward(page, scene);

    const guide = page.locator(
      `[data-testid="snap-guides"] line[data-axis="x"][data-position="${scene.anchor.minX}"]`
    );
    await expect(guide).toHaveCount(1);

    const anchorBox = await page
      .locator(`[data-node-id="${ANCHOR_ID}"]`)
      .boundingBox();
    const guideBox = await guide.boundingBox();
    expect(Math.abs((guideBox?.x ?? 0) - (anchorBox?.x ?? 0))).toBeLessThan(
      1.5
    );

    await page.mouse.up();
    await pauseForUi(page);

    await expect(page.locator('[data-testid="snap-guides"]')).toHaveCount(0);
    expect(await getMinX(page, scene.movingId)).toBeCloseTo(
      scene.anchor.minX,
      1
    );
  }
);

test(
  "holding Command while dragging turns snapping off",
  { tag: ["@selection"] },
  async ({ page }) => {
    const scene = await setupScene(page);
    await pauseForUi(page);
    await page.keyboard.down("Meta");
    await startDragToward(page, scene);

    await expect(page.locator('[data-testid="snap-guides"]')).toHaveCount(0);

    await page.mouse.up();
    await page.keyboard.up("Meta");
    await pauseForUi(page);

    expect(await getMinX(page, scene.movingId)).toBeCloseTo(
      scene.anchor.minX + 2 / scene.zoom,
      0
    );
  }
);
