import { expect, test } from "@playwright/test";
import {
  getNodeSnapshot,
  getSelectionSnapshot,
  gotoEditor,
  loadDocumentFixture,
  pauseForUi,
  waitForNodeReady,
} from "./helpers/editor";

const NODE_ID = "shape-node";

const getRectCenter = (rect) => ({
  x: rect.left + rect.width / 2,
  y: rect.top + rect.height / 2,
});

const selectShape = async (page) => {
  await gotoEditor(page);
  await loadDocumentFixture(page, "shape-node-transform.svg");
  await page.locator(`[data-node-id="${NODE_ID}"]`).click();
  await pauseForUi(page);
  return waitForNodeReady(page, NODE_ID);
};

test(
  "Option-dragging a corner resizes the shape around its center",
  { tag: ["@selection"] },
  async ({ page }) => {
    const before = await selectShape(page);
    const { handles } = await getSelectionSnapshot(page);
    const start = getRectCenter(handles.se);

    await page.mouse.move(start.x, start.y);
    await page.keyboard.down("Alt");
    await page.mouse.down();
    await page.mouse.move(start.x + 40, start.y + 30, { steps: 6 });
    await page.mouse.up();
    await page.keyboard.up("Alt");
    await pauseForUi(page);

    const after = await waitForNodeReady(page, NODE_ID);
    const beforeCenter = getRectCenter(before.elementRect);
    const afterCenter = getRectCenter(after.elementRect);

    expect(after.elementRect.width).toBeCloseTo(
      before.elementRect.width + 80,
      0
    );
    expect(after.elementRect.height).toBeCloseTo(
      before.elementRect.height + 60,
      0
    );
    expect(afterCenter.x).toBeCloseTo(beforeCenter.x, 0);
    expect(afterCenter.y).toBeCloseTo(beforeCenter.y, 0);
  }
);

test(
  "pressing Shift mid-drag locks the move axis without moving the mouse",
  { tag: ["@selection"] },
  async ({ page }) => {
    const before = await selectShape(page);
    const start = getRectCenter(before.elementRect);

    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    await page.mouse.move(start.x + 120, start.y + 25, { steps: 6 });
    await page.keyboard.down("Shift");
    await page.mouse.up();
    await page.keyboard.up("Shift");
    await pauseForUi(page);

    const after = await getNodeSnapshot(page, NODE_ID);
    const zoom = (await getSelectionSnapshot(page)).zoom;

    expect(after?.x).toBeCloseTo(before.x + 120 / zoom, 0);
    expect(after?.y).toBe(before.y);
  }
);

test(
  "Shift-dragging a rotated shape mostly downward moves it straight down on screen",
  { tag: ["@selection"] },
  async ({ page }) => {
    await selectShape(page);
    await page.evaluate((id) => {
      window.__PUNCHPRESS_EDITOR__.nodes.update(id, {
        transform: { rotation: 45 },
      });
    }, NODE_ID);
    await pauseForUi(page);
    const node = page.locator(`[data-node-id="${NODE_ID}"]`);
    const start = await node.boundingBox();
    const startCenter = {
      x: start.x + start.width / 2,
      y: start.y + start.height / 2,
    };

    // A real hand drag: mostly down, drifting right by up to ~40 degrees.
    await page.mouse.move(startCenter.x, startCenter.y);
    await page.keyboard.down("Shift");
    await page.mouse.down();
    for (const [dx, dy] of [
      [6, 8],
      [30, 40],
      [70, 90],
      [95, 120],
    ]) {
      await page.mouse.move(startCenter.x + dx, startCenter.y + dy);
    }
    const during = await node.boundingBox();
    await page.mouse.up();
    await page.keyboard.up("Shift");
    await pauseForUi(page);
    const after = await node.boundingBox();

    for (const box of [during, after]) {
      expect(box.x + box.width / 2).toBeCloseTo(startCenter.x, 0);
      expect(box.y + box.height / 2 - startCenter.y).toBeCloseTo(120, 0);
    }
  }
);
