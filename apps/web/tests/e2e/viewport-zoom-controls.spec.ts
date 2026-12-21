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

    const zoomIn = page.getByRole("button", { name: "Zoom in" });
    const box = await zoomIn.boundingBox();

    if (!box) {
      throw new Error("Missing Zoom In control");
    }

    for (let index = 0; index < 5; index += 1) {
      await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    }

    await expect.poll(() => getViewportZoom(page)).toBeCloseTo(32, 2);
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
    await expect(page.getByRole("button", { name: "Zoom in" })).toBeVisible();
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
      e.nodes.addShape({ x: 300, y: 300 }, "rectangle");
      e.selection.set([]);
    });
    const map = page.getByRole("img", { name: "Canvas overview" });
    const camera = () =>
      page.evaluate(() => window.__PUNCHPRESS_EDITOR__.viewport.getState());
    await page.keyboard.press("Shift+Digit0");
    const start = await camera();
    const box = await map.boundingBox();
    if (!box) throw new Error("Missing Navigator");
    await page.mouse.move(box.x + 90, box.y + 55);
    await page.mouse.down();
    expect(await camera()).toEqual(start);
    await page.mouse.move(box.x + 110, box.y + 55);
    await page.mouse.up();
    const moved = await camera();
    expect(moved.zoom).toBe(1);
    expect(moved.x).not.toBe(start.x);
    await page.getByRole("button", { name: "Fit all" }).click();
    await expect.poll(async () => (await camera()).x).toBeCloseTo(start.x, 1);
  }
);

test(
  "Navigator jumps, restores its collapsed state and honors reduced motion",
  { tag: ["@workspace"] },
  async ({ page }) => {
    await gotoEditor(page);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.evaluate(() => {
      const e = window.__PUNCHPRESS_EDITOR__;
      e.nodes.addArtboard({ x: 0, y: 0 });
      e.viewport.fitDocument();
    });
    const map = page.getByRole("img", { name: "Canvas overview" });
    await expect(map).toBeVisible();
    await page.keyboard.press("Shift+Digit0");
    const before = await page.locator("[data-navigator-view]").boundingBox();
    await map.click({ position: { x: 116, y: 92 } });
    const after = await page.locator("[data-navigator-view]").boundingBox();
    expect(after.y).toBeGreaterThan(before.y);
    expect(await getViewportZoom(page)).toBe(1);
    await page.keyboard.press("Shift+Digit3");
    expect(await getViewportZoom(page)).toBeLessThan(0.2);
    expect(
      await page.evaluate(
        () => window.__PUNCHPRESS_EDITOR__.viewport.continuousZoom
      )
    ).toBeNull();
    await page.getByRole("button", { name: "Collapse Navigator" }).click();
    await expect(map).toHaveCount(0);
    await page.reload();
    await page.getByRole("button", { name: "Scratchpad", exact: true }).click();
    await page
      .getByLabel("Tools", { exact: true })
      .getByRole("button", { name: "Add artboard" })
      .click();
    await expect(map).toHaveCount(0);
    await page.getByRole("button", { name: "Expand Navigator" }).click();
    await expect(map).toBeVisible();
  }
);

test(
  "a Fit flight yields to a middle button drag at the current zoom",
  { tag: ["@workspace"] },
  async ({ page }) => {
    await gotoEditor(page);
    await page.evaluate(() => {
      const e = window.__PUNCHPRESS_EDITOR__;
      e.nodes.addArtboard({ x: 0, y: 0 });
      e.viewport.moveTo({ x: 500, y: 700, zoom: 8 });
    });
    await page.mouse.move(600, 350);
    await page.keyboard.press("Shift+Digit1");
    await page.waitForFunction(
      () =>
        window.__PUNCHPRESS_EDITOR__.viewport.continuousZoom?.owner ===
          "flight" && window.__PUNCHPRESS_EDITOR__.viewport.zoom < 8
    );
    await page.mouse.down({ button: "middle" });
    const state = () =>
      page.evaluate(() => window.__PUNCHPRESS_EDITOR__.viewport.getState());
    const start = await state();
    await page.mouse.move(680, 380, { steps: 4 });
    await page.mouse.up({ button: "middle" });
    const end = await state();
    expect(end.zoom).toBe(start.zoom);
    expect((start.x - end.x) * end.zoom).toBeCloseTo(80, 1);
    expect((start.y - end.y) * end.zoom).toBeCloseTo(30, 1);
    expect(
      await page.evaluate(
        () => window.__PUNCHPRESS_EDITOR__.viewport.isInteracting
      )
    ).toBe(false);
  }
);

test(
  "WebKit gesture events use cumulative scale around the pointer",
  { tag: ["@workspace"] },
  async ({ page }) => {
    await gotoEditor(page);
    await resetViewport(page);
    const result = await page.locator(".canvas-host").evaluate((host) => {
      const gesture = (type: string, scale: number) =>
        host.dispatchEvent(
          Object.assign(new Event(type, { cancelable: true, bubbles: true }), {
            clientX: 500,
            clientY: 350,
            scale,
          })
        );
      const prevented = !gesture("gesturestart", 1);
      gesture("gesturechange", 1.2);
      gesture("gesturechange", 1.5);
      gesture("gestureend", 1.5);
      const camera = window.__PUNCHPRESS_EDITOR__.viewport;
      return { ...camera.getState(), prevented, active: camera.isInteracting };
    });
    expect(result.prevented).toBe(true);
    expect(result.active).toBe(false);
    expect(result.zoom).toBe(1.5);
    expect(result.x + 500 / result.zoom).toBeCloseTo(500, 2);
    expect(result.y + 350 / result.zoom).toBeCloseTo(350, 2);
  }
);

test(
  "zoom options and command search share the keyboard stops",
  { tag: ["@workspace"] },
  async ({ page }) => {
    await gotoEditor(page);
    await resetViewport(page);
    await page.keyboard.press("=");
    expect(await getViewportZoom(page)).toBe(2);
    await page.getByRole("button", { name: "Zoom options" }).click();
    await page.getByRole("menuitem", { name: /Actual size/ }).click();
    expect(await getViewportZoom(page)).toBe(1);
    await page.keyboard.press("ControlOrMeta+K");
    await page.getByPlaceholder("Type a command or search...").fill("zoom out");
    await page.getByRole("option", { name: /Zoom out/ }).click();
    expect(await getViewportZoom(page)).toBe(0.5);
    await expect(
      page.getByRole("region", { name: "Navigator" }).getByRole("status")
    ).toHaveText("Zoom 50%");
  }
);
