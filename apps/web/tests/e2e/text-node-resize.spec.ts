import { expect, test } from "@playwright/test";
import {
  expectHandleAlignedToNodeCorner,
  getSelectionSnapshot,
  gotoEditor,
  loadDocumentFixture,
  pauseForUi,
  waitForNodeReady,
  waitForSelectionHandles,
  zoomIn,
} from "./helpers/editor";

const resizeSingleNodeFromCorner = async (page, { corner, drag }) => {
  await page.evaluate(
    async ({ corner, drag }) => {
      const handle = document.querySelector(
        `.canvas-single-selection .moveable-control.moveable-${corner}`
      );
      const rect = handle?.getBoundingClientRect?.();

      if (!(handle instanceof Element && rect)) {
        throw new Error(`Missing ${corner} single-node resize handle`);
      }

      const start = {
        x: rect.x + rect.width / 2,
        y: rect.y + rect.height / 2,
      };
      const end = {
        x: start.x + (drag?.x || 0),
        y: start.y + (drag?.y || 0),
      };
      const dispatchPointer = (target, type, point, buttons) => {
        target.dispatchEvent(
          new PointerEvent(type, {
            bubbles: true,
            button: 0,
            buttons,
            clientX: point.x,
            clientY: point.y,
            pointerId: 1,
            pointerType: "mouse",
          })
        );
      };

      dispatchPointer(handle, "pointerdown", start, 1);

      for (let step = 1; step <= 24; step += 1) {
        const progress = step / 24;
        dispatchPointer(
          window,
          "pointermove",
          {
            x: start.x + (end.x - start.x) * progress,
            y: start.y + (end.y - start.y) * progress,
          },
          1
        );
        await new Promise((resolve) => requestAnimationFrame(resolve));
      }

      dispatchPointer(window, "pointerup", end, 0);
    },
    { corner, drag }
  );
};

test(
  "resizes a text node and keeps the selection aligned through zoom",
  { tag: ["@text", "@selection"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadDocumentFixture(page, "text-node-resize.svg");
    const nodeId = "resize-node";

    await page.locator(`[data-node-id="${nodeId}"]`).click();

    const before = await waitForNodeReady(page, nodeId);
    await pauseForUi(page);

    await resizeSingleNodeFromCorner(page, {
      corner: "se",
      drag: { x: 56, y: 56 },
    });
    await pauseForUi(page);

    await expect
      .poll(async () => {
        const snapshot = await waitForNodeReady(page, nodeId);
        return {
          fontSize: snapshot.fontSize,
          height: snapshot.elementRect?.height ?? 0,
          width: snapshot.elementRect?.width ?? 0,
        };
      })
      .toMatchObject({
        fontSize: expect.any(Number),
        height: expect.any(Number),
        width: expect.any(Number),
      });

    const afterResize = await waitForNodeReady(page, nodeId);
    expect(afterResize.fontSize).toBeGreaterThan(before.fontSize);
    expect(afterResize.bbox.width).toBeGreaterThan(before.bbox.width);
    expect(afterResize.elementRect.width).toBeGreaterThan(
      before.elementRect.width
    );
    expect(afterResize.elementRect.height).toBeGreaterThan(
      before.elementRect.height
    );

    const selectionAtDefaultZoom = await waitForSelectionHandles(page);
    expectHandleAlignedToNodeCorner(
      selectionAtDefaultZoom.handles.nw,
      afterResize.elementRect,
      "nw"
    );
    expectHandleAlignedToNodeCorner(
      selectionAtDefaultZoom.handles.se,
      afterResize.elementRect,
      "se"
    );

    await zoomIn(page, 2);
    await pauseForUi(page);

    await expect
      .poll(async () => (await getSelectionSnapshot(page)).zoom)
      .toBeGreaterThan(1);

    const afterZoom = await waitForNodeReady(page, nodeId);
    const selectionAtZoom = await waitForSelectionHandles(page);

    expectHandleAlignedToNodeCorner(
      selectionAtZoom.handles.nw,
      afterZoom.elementRect,
      "nw"
    );
    expectHandleAlignedToNodeCorner(
      selectionAtZoom.handles.se,
      afterZoom.elementRect,
      "se"
    );
  }
);

test(
  "resizing from the lower-left corner keeps the upper-right corner anchored",
  { tag: ["@text", "@selection"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadDocumentFixture(page, "text-node-move.svg");
    const nodeId = "move-node";

    await page.locator(`[data-node-id="${nodeId}"]`).click();

    const before = await waitForNodeReady(page, nodeId);
    await pauseForUi(page);

    await resizeSingleNodeFromCorner(page, {
      corner: "sw",
      drag: { x: -56, y: 56 },
    });
    await pauseForUi(page);

    const afterResize = await waitForNodeReady(page, nodeId);

    expect(afterResize.fontSize).toBeGreaterThan(before.fontSize);
    expect(afterResize.elementRect.width).toBeGreaterThan(
      before.elementRect.width
    );
    expect(afterResize.elementRect.height).toBeGreaterThan(
      before.elementRect.height
    );
    expect(afterResize.elementRect.right).toBeCloseTo(
      before.elementRect.right,
      1
    );
    expect(afterResize.elementRect.top).toBeCloseTo(before.elementRect.top, 1);

    const selection = await waitForSelectionHandles(page);
    expectHandleAlignedToNodeCorner(
      selection.handles.ne,
      afterResize.elementRect,
      "ne"
    );
    expectHandleAlignedToNodeCorner(
      selection.handles.sw,
      afterResize.elementRect,
      "sw"
    );
  }
);
