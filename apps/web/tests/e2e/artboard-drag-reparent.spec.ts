import { expect, test } from "@playwright/test";
import { createPunchFileFromNodes } from "@punchpress/punch-schema";
import {
  getDebugDump,
  gotoEditor,
  loadDocument,
  resetViewport,
  setViewport,
  waitForNodeReady,
} from "./helpers/editor";

const DOCUMENT = createPunchFileFromNodes([
  {
    background: "#ffffff",
    height: 260,
    id: "artboard-1",
    locked: false,
    name: "Artboard 1",
    parentId: "root",
    transform: { rotation: 0, scaleX: 1, scaleY: 1, x: 220, y: 160 },
    type: "artboard",
    visible: true,
    width: 340,
  },
  {
    appearance: {
      fills: [
        {
          enabled: true,
          id: "fill-1",
          opacity: 1,
          paint: { color: "#000000", kind: "solid" },
        },
      ],
      strokes: [],
    },
    font: {
      family: "Arial",
      fullName: "Arial",
      postscriptName: "ArialMT",
      style: "Regular",
    },
    fontSize: 40,
    id: "text-1",
    parentId: "artboard-1",
    text: "YOUR TEXT",
    tracking: 0,
    transform: { rotation: 0, scaleX: 1, scaleY: 1, x: 390, y: 290 },
    type: "text",
    visible: true,
    warp: { kind: "none" },
  },
] as never);

const getParentId = async (page) => {
  const dump = await getDebugDump(page);
  return dump?.nodes?.find((node) => node.id === "text-1")?.parentId ?? null;
};

test(
  "dragging text fully out of its artboard moves it onto the canvas",
  { tag: ["@workspace", "@layers"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadDocument(page, DOCUMENT);
    await waitForNodeReady(page, "text-1");
    await resetViewport(page);
    await setViewport(page, { x: -420, y: -80, zoom: 1 });

    const text = page.locator(".canvas-node[data-node-id='text-1']");
    const box = await text.boundingBox();

    if (!box) {
      throw new Error("Missing text bounds");
    }

    const start = { x: box.x + box.width / 2, y: box.y + box.height / 2 };

    // Select it first, then drag the selected box, as a user would.
    await page.mouse.click(start.x, start.y);
    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    await page.mouse.move(start.x - 400, start.y, { steps: 16 });
    await page.mouse.up();

    await expect.poll(() => getParentId(page)).toBe("root");
  }
);
