import { expect, test } from "@playwright/test";
import { gotoEditor } from "./helpers/editor";

// The selection toolbar positions itself from canvas DOM layout rather than
// editor state, so it must follow a canvas resize without a selection change.
test(
  "the selection toolbar stays centered over the tool dock after a resize",
  { tag: ["@selection", "@workspace"] },
  async ({ page }) => {
    await gotoEditor(page);
    await page.evaluate(() => {
      const editor = window.__PUNCHPRESS_EDITOR__;
      editor.nodes.addShape({ x: 200, y: 200 }, "polygon");
      editor.selection.set(
        editor.nodes.all
          .filter((node) => node.type === "shape")
          .map((node) => node.id)
      );
    });

    const toolbar = page.locator(".canvas-selection-toolbar");
    const getOffset = () => {
      return page.evaluate(() => {
        const selection = document.querySelector(".canvas-selection-toolbar");
        const anchor = document.querySelector(".canvas-bottom-toolbar");

        if (!(selection && anchor)) {
          return null;
        }

        const selectionRect = selection.getBoundingClientRect();
        const anchorRect = anchor.getBoundingClientRect();

        return Math.abs(
          selectionRect.left +
            selectionRect.width / 2 -
            (anchorRect.left + anchorRect.width / 2)
        );
      });
    };

    await expect(toolbar).toBeVisible();
    await expect.poll(getOffset).toBeLessThan(2);

    const viewport = page.viewportSize();
    await page.setViewportSize({
      height: viewport?.height ?? 720,
      width: (viewport?.width ?? 1280) - 240,
    });

    await expect.poll(getOffset).toBeLessThan(2);
  }
);

test(
  "the tool dock uses square toolbar buttons and both toolbars fit a 1024px viewport",
  { tag: ["@selection", "@workspace"] },
  async ({ page }) => {
    await page.setViewportSize({ height: 720, width: 1024 });
    await gotoEditor(page);
    await page.evaluate(() => {
      const editor = window.__PUNCHPRESS_EDITOR__;
      editor.nodes.addShape({ x: 200, y: 200 }, "polygon");
      editor.selection.set(
        editor.nodes.all
          .filter((node) => node.type === "shape")
          .map((node) => node.id)
      );
    });
    await expect(page.locator(".canvas-selection-toolbar")).toBeVisible();

    const layout = await page.evaluate(() => {
      const dock = document.querySelector(".canvas-bottom-toolbar");
      const selection = document.querySelector(
        ".canvas-selection-toolbar [data-slot='toolbar']"
      );
      const buttonSize = Number.parseFloat(
        getComputedStyle(dock ?? document.documentElement).getPropertyValue(
          "--toolbar-button"
        )
      );
      const toRect = (element: Element | null) => {
        const rect = element?.getBoundingClientRect();
        return rect ? { left: rect.left, right: rect.right } : null;
      };
      // Each tool occupies one square hit target.
      const iconButtons = [
        ...(dock?.querySelectorAll("button:not([role='slider'])") ?? []),
      ].map((button) => {
        const rect = button.getBoundingClientRect();
        return { height: rect.height, width: rect.width };
      });

      return {
        buttonSize,
        dock: toRect(dock),
        iconButtons,
        selection: toRect(selection),
        viewportWidth: window.innerWidth,
      };
    });

    expect(layout.buttonSize).toBeGreaterThan(0);
    expect(layout.iconButtons.length).toBeGreaterThan(0);
    for (const button of layout.iconButtons) {
      expect(button).toEqual({
        height: layout.buttonSize,
        width: layout.buttonSize,
      });
    }

    for (const rect of [layout.dock, layout.selection]) {
      expect(rect).not.toBeNull();
      expect(rect?.left).toBeGreaterThanOrEqual(0);
      expect(rect?.right).toBeLessThanOrEqual(layout.viewportWidth);
    }
  }
);

test(
  "the dock hugs its tools and stays clear of the Navigator",
  { tag: ["@selection", "@workspace"] },
  async ({ page }) => {
    await gotoEditor(page);
    await page.evaluate(() => {
      const editor = window.__PUNCHPRESS_EDITOR__;
      editor.nodes.addArtboard({ x: 0, y: 0 });
      editor.nodes.addArtboard({ x: 12000, y: 0 });
    });
    await expect(
      page.getByRole("img", { name: "Canvas overview" })
    ).toBeVisible();
    for (const width of [540, 690, 739, 740, 759, 760, 960, 1040, 1120, 1280]) {
      await page.setViewportSize({ width, height: 700 });
      const layout = await page
        .locator(".canvas-bottom-toolbar")
        .evaluate((dock) => {
          const rect = dock.getBoundingClientRect();
          const last = dock.lastElementChild.getBoundingClientRect();
          const map = document
            .querySelector(".navigator-map")
            .getBoundingClientRect();
          return {
            center: (rect.left + rect.right) / 2,
            clear: rect.right < map.left || rect.top > map.bottom,
            endGap: rect.right - last.right,
            mapRight: map.right,
          };
        });
      expect(layout.center).toBeCloseTo(width / 2, 0);
      expect(layout.clear).toBe(true);
      expect(layout.endGap).toBeLessThanOrEqual(12);
      expect(layout.mapRight).toBeLessThanOrEqual(width);
    }
  }
);
