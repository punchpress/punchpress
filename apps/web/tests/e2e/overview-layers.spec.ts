import { expect, type Page, test } from "@playwright/test";
import {
  createDefaultArtboardNode,
  createDefaultShapeNode,
  createSolidAppearance,
} from "@punchpress/engine";
import { createPunchFileFromNodes } from "@punchpress/punch-schema";
import { centerOn, readPixel, toScreen } from "./helpers/appearance-sweep";
import { disableSnapping, gotoEditor, loadDocument } from "./helpers/editor";

test.use({ hasTouch: true });

const blue = { x: 540, y: 360 };

const sibling = { x: 770, y: 360 };

const shape = (id: string, parentId: string, x: number, fill: string) => {
  const node = createDefaultShapeNode("ellipse");
  return {
    ...node,
    id,
    parentId,
    width: 140,
    height: 112,
    appearance: createSolidAppearance({ fill }),
    transform: { ...node.transform, x, y: blue.y },
  };
};

const openFrames = async (
  page: Page,
  layout: "loose" | "overlap" | "corner" | "simple" = "simple"
) => {
  const frame = createDefaultArtboardNode();
  const frames = Array.from({ length: 5 }, (_, i) => ({
    ...frame,
    id: "frame-" + i,
    width: 520,
    height: 280,
    background: "#ffffff",
    transform: { ...frame.transform, x: 400 + 730 * i, y: 240 },
  }));
  if (layout === "overlap") frames[1].transform = frames[0].transform;
  const cover = shape("cover", "frame-0", blue.x + 58, "#ff0000");
  cover.transform.y += 46;
  await gotoEditor(page);
  await loadDocument(
    page,
    createPunchFileFromNodes([
      ...frames,
      shape("blue", "frame-0", blue.x, "#0000ff"),
      shape("green", "frame-0", sibling.x, "#00ff00"),
      ...(layout === "corner" ? [cover] : []),
      ...(layout === "loose"
        ? [
            shape("front", "root", blue.x, "#ff0000"),
            shape("outside", "root", 185, "#ff0000"),
          ]
        : []),
    ])
  );
  await disableSnapping(page);
  await page.mouse.move(288, 150);
  await centerOn(page, blue, 0.32);
};

const sample = async (page: Page, point: typeof blue, rgb: number[]) => {
  const screen = await toScreen(page, point);
  await expect.poll(() => readPixel(page, screen)).toEqual(rgb);
  return screen;
};

test(
  "hovering and dragging a frame child works at low zoom and can be undone",
  { tag: ["@workspace", "@selection"] },
  async ({ page }) => {
    await openFrames(page);
    const start = await sample(page, blue, [0, 0, 255]);
    await page.mouse.move(start.x, start.y);
    await expect
      .poll(() =>
        page.evaluate(
          () => window.__PUNCHPRESS_EDITOR__.selection.hoveredNodeId
        )
      )
      .toBe("blue");
    await page.mouse.down();
    await page.mouse.move(start.x + 32, start.y, { steps: 6 });
    await page.mouse.up();
    const position = () =>
      page.evaluate(() => {
        const editor = window.__PUNCHPRESS_EDITOR__;
        return [
          editor.selection.id,
          Math.round(editor.nodes.get("blue").transform.x),
        ];
      });
    await expect.poll(position).toEqual(["blue", blue.x + 100]);
    await page.keyboard.press("ControlOrMeta+z");
    await expect.poll(position).toEqual(["blue", blue.x]);
  }
);

test(
  "tapping through an ellipse corner picks the visible layer and keeps its siblings visible",
  { tag: ["@workspace", "@layers"] },
  async ({ page }) => {
    await openFrames(page, "corner");
    await sample(page, sibling, [0, 255, 0]);
    const target = await sample(page, blue, [0, 0, 255]);
    await page.touchscreen.tap(target.x, target.y);
    await expect
      .poll(() =>
        page.evaluate(() => window.__PUNCHPRESS_EDITOR__.selection.id)
      )
      .toBe("blue");
    await sample(page, sibling, [0, 255, 0]);
  }
);

test(
  "loose artwork stays visible and follows frame stacking when zoomed out",
  { tag: ["@workspace", "@layers"] },
  async ({ page }) => {
    await openFrames(page, "loose");
    const at = await sample(page, blue, [255, 0, 0]);
    await sample(page, { x: 185, y: 360 }, [255, 0, 0]);
    await page.mouse.click(at.x, at.y);
    await expect
      .poll(() =>
        page.evaluate(() => window.__PUNCHPRESS_EDITOR__.selection.id)
      )
      .toBe("front");
    await page.evaluate(() => {
      const e = window.__PUNCHPRESS_EDITOR__;
      e.nodes.sendToBack("front");
      e.selection.clear();
    });
    await page.mouse.move(288, 150);
    await sample(page, blue, [0, 0, 255]);
  }
);

test(
  "an overlapping empty frame keeps lower artwork visible across zoom",
  { tag: ["@workspace", "@layers"] },
  async ({ page }) => {
    await openFrames(page, "overlap");
    await centerOn(page, blue, 1);
    await sample(page, blue, [0, 0, 255]);
    await centerOn(page, blue, 0.32);
    await sample(page, blue, [0, 0, 255]);
  }
);
