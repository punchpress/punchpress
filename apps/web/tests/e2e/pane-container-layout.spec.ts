import { expect, test } from "@playwright/test";
import { createPunchFileFromNodes } from "@punchpress/punch-schema";
import { gotoEditor } from "./helpers/editor";

test(
  "inspector and layers cards float over a full-window canvas",
  { tag: ["@workspace"] },
  async ({ page }) => {
    await page.setViewportSize({ height: 720, width: 1280 });
    await gotoEditor(page);
    const paneDocument = createPunchFileFromNodes([
      {
        background: "#ffffff",
        height: 600,
        id: "pane-artboard",
        locked: false,
        name: "Artboard",
        opacity: 1,
        parentId: "root",
        transform: { rotation: 0, scaleX: 1, scaleY: 1, x: 0, y: 0 },
        type: "artboard",
        visible: true,
        width: 800,
      },
    ]);
    await page.evaluate((contents) => {
      const editor = window.__PUNCHPRESS_EDITOR__;

      editor?.document.load(contents);
      editor?.selection.set(["pane-artboard"]);
    }, paneDocument);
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

    expect(layout.canvas).toEqual({
      bottom: 720,
      left: 0,
      right: 1280,
      top: 0,
    });
    for (const pane of [layout.layers, layout.rail, layout.inspector]) {
      expect(pane?.left).toBeGreaterThan(0);
      expect(pane?.top).toBeGreaterThan(0);
      expect(pane?.right).toBeLessThan(1280);
      expect(pane?.bottom).toBeLessThan(720);
    }
    expect(layout.layers.right).toBeLessThan(layout.rail.left);
    expect(layout.rail.right).toBeLessThan(layout.inspector.left);
    for (const name of ["layers", "properties"]) {
      const toggle = page.getByRole("button", {
        name: `Toggle ${name}`,
        exact: true,
      });
      const pane = page.locator(`[data-${name}-panel]`);
      await toggle.click();
      await expect(pane).toBeHidden();
      await toggle.click();
      await expect(pane).toBeVisible();
    }
  }
);

test(
  "Layers grows with content and collapses in place",
  { tag: ["@workspace"] },
  async ({ page }) => {
    await page.setViewportSize({ height: 720, width: 1280 });
    await gotoEditor(page);

    const panel = page.locator("[data-layers-panel]");
    const emptyBox = await panel.boundingBox();

    await page.evaluate(() => {
      const editor = window.__PUNCHPRESS_EDITOR__;
      for (let index = 0; index < 30; index += 1) {
        editor?.nodes.addShape({ x: index * 20, y: 0 }, "polygon");
      }
    });

    const fullBox = await panel.boundingBox();
    expect(fullBox.height).toBeGreaterThan(emptyBox.height);
    expect(fullBox.y + fullBox.height).toBeLessThanOrEqual(720 - 82);

    await panel.getByRole("button", { exact: true, name: "Layers" }).click();

    await expect(page.getByTestId("layers-list")).toHaveCount(0);
    const collapsedBox = await panel.boundingBox();
    expect(collapsedBox?.height).toBeLessThan(60);
    expect(collapsedBox.y).toBe(emptyBox.y);
  }
);

test(
  "a tool family opens above the dock and remembers the chosen tool",
  { tag: ["@workspace"] },
  async ({ page }) => {
    await gotoEditor(page);
    const rectangle = page.getByRole("button", {
      name: "Rectangle (R)",
      exact: true,
    });
    await rectangle.click({ button: "right" });
    const menu = page.getByRole("menu");
    await expect(menu).toBeVisible();
    const rect = await rectangle.boundingBox();
    const box = await menu.boundingBox();
    expect(box.y + box.height).toBeLessThan(rect.y);
    await menu.getByRole("menuitem", { name: "Star" }).click();
    const star = page.getByRole("button", { name: "Star (S)" });
    await expect(star).toHaveAttribute("aria-pressed", "true");
    await page.getByRole("button", { name: "Pointer (V)" }).click();
    await expect(star).toHaveAttribute("aria-pressed", "false");
    await star.click({ delay: 420 });
    await expect(menu).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();
  }
);
