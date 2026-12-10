import { expect, test } from "@playwright/test";
import { gotoEditor } from "./helpers/editor";

const TAB_BAR_HEIGHT = 40;
const PANE_INSET = 8;

// Studio floats over a full-window canvas below the title bar: the tool rail
// 8px from the left edge, and one right column 8px from the right edge with
// the selection's cards on top and Layers docked at the bottom.
test("inspector and layers cards float over a full-window canvas", async ({
  page,
}) => {
  await page.setViewportSize({ height: 720, width: 1280 });
  await gotoEditor(page);
  await page.evaluate(() => {
    const editor = window.__PUNCHPRESS_EDITOR__;

    editor?.loadDocument(
      JSON.stringify({
        nodes: [
          {
            background: "#ffffff",
            height: 600,
            id: "pane-artboard",
            locked: false,
            name: "Artboard",
            parentId: "root",
            transform: { rotation: 0, scaleX: 1, scaleY: 1, x: 0, y: 0 },
            type: "artboard",
            visible: true,
            width: 800,
          },
        ],
        version: "1.8",
      })
    );
    editor?.setSelectedNodes(["pane-artboard"]);
  });
  await expect(page.locator("[data-properties-panel]")).toBeVisible();

  const layout = await page.evaluate(() => {
    const box = (selector: string) => {
      const rect = document.querySelector(selector)?.getBoundingClientRect();

      return rect
        ? {
            bottom: rect.bottom,
            left: rect.left,
            right: rect.right,
            top: rect.top,
          }
        : null;
    };

    return {
      canvas: box(".canvas-host"),
      layers: box("[data-layers-panel]"),
      rail: box("[data-slot='rail'][aria-label='Tools']"),
      inspector: box("[data-properties-panel]"),
    };
  });

  expect(layout.canvas).toEqual({ bottom: 720, left: 0, right: 1280, top: 0 });
  expect(layout.inspector?.right).toBe(1280 - PANE_INSET);
  expect(layout.inspector?.top).toBe(TAB_BAR_HEIGHT + PANE_INSET);
  expect(layout.inspector?.bottom).toBeLessThanOrEqual(720 - PANE_INSET);
  expect(layout.layers?.right).toBe(1280 - PANE_INSET);
  expect(layout.layers?.bottom).toBe(720 - PANE_INSET);
  expect(layout.inspector?.bottom).toBeLessThan(layout.layers?.top ?? 0);
  expect(layout.rail?.left).toBe(PANE_INSET);
});

// Layers keeps one height as its list changes, and collapses to its header in
// place, like an inspector section.
test("Layers holds a fixed height and collapses to its header", async ({
  page,
}) => {
  await page.setViewportSize({ height: 720, width: 1280 });
  await gotoEditor(page);

  const panel = page.locator("[data-layers-panel]");
  const emptyBox = await panel.boundingBox();

  await page.evaluate(() => {
    const editor = window.__PUNCHPRESS_EDITOR__;
    for (let index = 0; index < 30; index += 1) {
      editor?.addShapeNode({ x: index * 20, y: 0 }, "polygon");
    }
  });

  expect(await panel.boundingBox()).toEqual(emptyBox);

  await panel.getByRole("button", { exact: true, name: "Layers" }).click();

  await expect(page.getByTestId("layers-list")).toHaveCount(0);
  const collapsedBox = await panel.boundingBox();
  expect(collapsedBox?.height).toBeLessThan(60);
  expect((collapsedBox?.y ?? 0) + (collapsedBox?.height ?? 0)).toBe(
    720 - PANE_INSET
  );
});
