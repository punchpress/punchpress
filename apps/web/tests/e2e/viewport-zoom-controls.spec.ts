import { expect, test } from "@playwright/test";
import { gotoEditor, resetViewport } from "./helpers/editor";

const getViewportZoom = (page) => {
  return page.evaluate(() => {
    return window.__PUNCHPRESS_EDITOR__?.viewport.zoom || null;
  });
};

test(
  "rapid Zoom In clicks apply every requested zoom step",
  { tag: ["@workspace"] },
  async ({ page }) => {
    await gotoEditor(page);
    await resetViewport(page);

    await page.getByRole("slider", { name: "Canvas zoom" }).click();
    const zoomIn = page.getByRole("button", { name: "Zoom in" });
    const box = await zoomIn.boundingBox();

    if (!box) {
      throw new Error("Missing Zoom In control");
    }

    for (let index = 0; index < 5; index += 1) {
      await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    }

    await expect.poll(() => getViewportZoom(page)).toBeCloseTo(1.18 ** 5, 2);
  }
);

test(
  "trackpad pinch cannot zoom the browser page inside the editor shell",
  { tag: ["@workspace"] },
  async ({ page }) => {
    await gotoEditor(page);

    const prevented = await page.getByText("Layers", { exact: true }).evaluate(
      (element) =>
        !element.dispatchEvent(
          new WheelEvent("wheel", {
            bubbles: true,
            cancelable: true,
            ctrlKey: true,
            deltaY: -12,
          })
        )
    );

    expect(prevented).toBe(true);
  }
);

test(
  "dragging the zoom percentage horizontally scrubs zoom",
  { tag: ["@workspace"] },
  async ({ page }) => {
    await gotoEditor(page);
    await resetViewport(page);

    const zoom = page.getByRole("slider", { name: "Canvas zoom" });
    const box = await zoom.boundingBox();

    if (!box) {
      throw new Error("Missing canvas zoom scrub control");
    }

    const start = { x: box.x + box.width / 2, y: box.y + box.height / 2 };

    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    await page.mouse.move(start.x + 120, start.y, { steps: 8 });
    await page.mouse.up();

    await expect.poll(() => getViewportZoom(page)).toBeCloseTo(2, 2);
    await expect(zoom).toHaveAttribute("aria-valuenow", "200");
    await expect(page.getByRole("button", { name: "Zoom in" })).toHaveCount(0);
  }
);

test(
  "a zoom scrub interrupted by window blur settles the camera",
  { tag: ["@workspace"] },
  async ({ page }) => {
    await gotoEditor(page);
    await resetViewport(page);

    const zoom = page.getByRole("slider", { name: "Canvas zoom" });
    const box = await zoom.boundingBox();

    if (!box) {
      throw new Error("Missing canvas zoom scrub control");
    }

    const start = { x: box.x + box.width / 2, y: box.y + box.height / 2 };

    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    await page.mouse.move(start.x + 120, start.y, { steps: 8 });
    await expect(zoom).toHaveAttribute("data-scrubbing", "true");

    // The pointer is released outside the window: no pointer end arrives.
    await page.evaluate(() => {
      window.dispatchEvent(new Event("blur"));
    });

    await expect(zoom).not.toHaveAttribute("data-scrubbing", "true");
    const settled = await page.evaluate(() => {
      const editor = window.__PUNCHPRESS_EDITOR__;

      return {
        interacting: editor?.viewport.isInteracting,
        live: editor?.viewport.zoom,
        store: editor?.getState().viewport.zoom,
      };
    });

    expect(settled.interacting).toBe(false);
    expect(settled.store).toBe(settled.live);
    expect(settled.live).toBeCloseTo(2, 2);
    await page.mouse.up();
  }
);

test(
  "Navigator pans without changing zoom and can refit the artwork",
  { tag: ["@workspace"] },
  async ({ page }) => {
    await gotoEditor(page);
    await page.evaluate(() => {
      const e = window.__PUNCHPRESS_EDITOR__;
      e.addShapeNode({ x: 300, y: 300 }, "rectangle");
      e.setSelectedNodes([]);
    });
    await page.getByRole("slider", { name: "Canvas zoom" }).click();
    const map = page.getByRole("img", { name: "Canvas overview" });
    const camera = () =>
      page.evaluate(() => window.__PUNCHPRESS_EDITOR__.viewport.getState());
    await page.getByRole("button", { name: "100%", exact: true }).click();
    const start = await camera();
    await map.click({ position: { x: 25, y: 55 } });
    const moved = await camera();
    expect(moved.zoom).toBe(1);
    expect(moved.x).not.toBe(start.x);
    await page.getByRole("button", { name: "Fit all" }).click();
    await expect.poll(async () => (await camera()).x).not.toBe(moved.x);
  }
);
