import { expect, test } from "@playwright/test";
import { createDefaultShapeNode } from "@punchpress/engine";
import { createPunchFileFromNodes } from "@punchpress/punch-schema";
import {
  disableSnapping,
  dragNodeBy,
  expectCoordinateShift,
  gotoEditor,
  loadDocument,
  resizeSelectionFromCorner,
  resizeSelectionFromEdge,
  setViewport,
  waitForNodeReady,
  waitForSelectionHandles,
} from "./helpers/editor";

for (const { width, height, rotation, handle, drag } of [
  {
    width: 291.75,
    height: 21.01,
    rotation: 77.94,
    handle: "s",
    drag: { x: -20, y: 4 },
  },
  { width: 18, height: 280, rotation: 0, handle: "e", drag: { x: 20, y: 0 } },
  { width: 18, height: 18, rotation: 0, handle: "se", drag: { x: 20, y: 20 } },
]) {
  test(
    `dragging the center moves a selected ${width} × ${height} shape at half zoom`,
    { tag: ["@selection", "@vector"] },
    async ({ page }) => {
      const shape = createDefaultShapeNode("polygon");
      await gotoEditor(page);
      await loadDocument(
        page,
        createPunchFileFromNodes([
          {
            ...shape,
            width,
            height,
            transform: { ...shape.transform, x: 1200, y: 680, rotation },
          },
        ])
      );
      await setViewport(page, { x: 0, y: 0, zoom: 0.5 });
      await disableSnapping(page);
      await page.evaluate(
        (id) => window.__PUNCHPRESS_EDITOR__?.selection.select(id),
        shape.id
      );
      await waitForSelectionHandles(page);
      const before = await waitForNodeReady(page, shape.id);
      await dragNodeBy(page, shape.id, { x: 31, y: -14 });
      const after = await waitForNodeReady(page, shape.id);
      expect([after.width, after.height, after.rotation]).toEqual([
        before.width,
        before.height,
        before.rotation,
      ]);
      expectCoordinateShift(before, after, { x: 62, y: -28 }, 1);
      if (handle === "se") {
        await resizeSelectionFromCorner(page, { corner: handle, drag });
      } else {
        await resizeSelectionFromEdge(page, { edge: handle, drag });
      }
      const resized = await waitForNodeReady(page, shape.id);
      expect(resized.width * resized.height).toBeGreaterThan(
        after.width * after.height
      );
    }
  );
}
