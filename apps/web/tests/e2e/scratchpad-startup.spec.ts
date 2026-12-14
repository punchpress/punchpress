import { expect, test } from "@playwright/test";
import {
  createDefaultArtboardNode,
  createDefaultShapeNode,
} from "@punchpress/engine";
import { createPunchFileFromNodes } from "@punchpress/punch-schema";
import { gotoEditor, loadDocument } from "./helpers/editor";

test(
  "Scratchpad first paints both restored artboards clear of the panels",
  { tag: ["@workspace"] },
  async ({ page }) => {
    await gotoEditor(page);
    const left = createDefaultArtboardNode("Left");
    const right = createDefaultArtboardNode("Right");
    right.transform.x = left.width + 200;
    const child = createDefaultShapeNode("ellipse");
    child.parentId = left.id;
    await loadDocument(page, createPunchFileFromNodes([left, child, right]));
    await page.getByRole("button", { name: "New file" }).click();
    await page.getByRole("button", { name: "Create" }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page.locator("[data-artboard-body]")).toHaveCount(1);

    await page.addInitScript(() => {
      const capture = () => {
        const stage = document.querySelector('[data-testid="canvas-stage"]');
        if (!stage) {
          requestAnimationFrame(capture);
          return;
        }
        const bodies = [...stage.querySelectorAll("[data-artboard-body]")];
        stage.setAttribute(
          "data-first-frame",
          JSON.stringify(bodies.map((body) => body.getBoundingClientRect()))
        );
      };
      requestAnimationFrame(capture);
    });
    await page.reload();
    await page.getByRole("button", { name: "Scratchpad", exact: true }).click();
    const stage = page.locator(
      '[data-testid="canvas-stage"][data-first-frame]'
    );
    const { first, current, start, end, top, bottom } = await stage.evaluate(
      (element) => {
        const rect = (selector: string) =>
          document.querySelector(selector)!.getBoundingClientRect();
        const bodies = [...element.querySelectorAll("[data-artboard-body]")];
        return {
          first: JSON.parse(
            element.getAttribute("data-first-frame")!
          ) as DOMRect[],
          current: bodies.map((body) => body.getBoundingClientRect().toJSON()),
          start: rect('aside[data-side="left"]').right,
          end: rect('aside[data-side="right"]').left,
          top: rect("[data-titlebar]").bottom,
          bottom: rect(".studio-dock").top,
        };
      }
    );
    expect(first).toHaveLength(2);
    expect(first).toEqual(current);
    for (const board of first) {
      expect(board.width).toBeGreaterThan(0);
      expect(board.left).toBeGreaterThan(start);
      expect(board.right).toBeLessThan(end);
      expect(board.top).toBeGreaterThan(top);
      expect(board.bottom).toBeLessThan(bottom);
    }
  }
);
