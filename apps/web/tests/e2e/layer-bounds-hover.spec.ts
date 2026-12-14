import { expect, test } from "@playwright/test";
import { createPunchFileFromNodes } from "@punchpress/punch-schema";
import { gotoEditor, waitForNodeReady } from "./helpers/editor";

const TEXT_NODE = {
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
  fontSize: 120,
  id: "text-node",
  parentId: "root",
  text: "A    A",
  tracking: 0,
  transform: { rotation: 0, scaleX: 1, scaleY: 1, x: 600, y: 400 },
  type: "text",
  visible: true,
  warp: { kind: "none" },
};

const BEHIND_SHAPE = {
  appearance: {
    fills: [
      {
        enabled: true,
        id: "fill-1",
        opacity: 1,
        paint: { color: "#3366ff", kind: "solid" },
      },
    ],
    strokes: [],
  },
  height: 500,
  id: "shape-node",
  parentId: "root",
  shape: "ellipse",
  transform: { rotation: 0, scaleX: 1, scaleY: 1, x: 600, y: 400 },
  type: "shape",
  visible: true,
  width: 900,
};

const UNFILLED_SHAPE = {
  ...BEHIND_SHAPE,
  appearance: {
    fills: [],
    strokes: [
      {
        align: "center" as const,
        cap: "round" as const,
        enabled: true,
        id: "stroke-1",
        join: "round" as const,
        miterLimit: 4,
        opacity: 1,
        paint: { color: "#3366ff", kind: "solid" as const },
        width: 6,
      },
    ],
  },
  transform: { ...BEHIND_SHAPE.transform, x: 600, y: 900 },
};

const loadNodes = async (page, nodes) => {
  await page.evaluate(
    (contents) => {
      window.__PUNCHPRESS_EDITOR__?.document.load(contents);
    },
    createPunchFileFromNodes(nodes as never)
  );
  await waitForNodeReady(page, "text-node");
  await page.keyboard.press("Escape");
};

// The client point in the middle of the widest stretch of the text's box,
// along its vertical center, where the pointer misses every letter.
const getLetterGapPoint = (page) => {
  return page.evaluate(() => {
    const editor = window.__PUNCHPRESS_EDITOR__;
    const element = document.querySelector(
      ".canvas-node[data-node-id='text-node']"
    );
    const host = editor?.hostRef?.getBoundingClientRect();
    const viewer = editor?.viewerRef;

    if (!(editor && element && host && viewer)) {
      return null;
    }

    const rect = element.getBoundingClientRect();
    const y = rect.top + rect.height / 2;
    let run = { length: 0, start: 0 };
    let best = run;

    for (let x = rect.left + 1; x < rect.right - 1; x += 1) {
      const isMiss = !editor.nodes.hitTestPoint("text-node", {
        x: viewer.getScrollLeft() + (x - host.left) / editor.viewport.zoom,
        y: viewer.getScrollTop() + (y - host.top) / editor.viewport.zoom,
      });

      run = isMiss
        ? { length: run.length + 1, start: run.length ? run.start : x }
        : { length: 0, start: 0 };
      best = run.length > best.length ? run : best;
    }

    return best.length > 4 ? { x: best.start + best.length / 2, y } : null;
  });
};

const readPointerTargets = (page) => {
  return page.evaluate(() => {
    const editor = window.__PUNCHPRESS_EDITOR__;

    return {
      hovered: editor?.selection.hoveredNodeId ?? null,
      selected: editor?.selection.ids ?? [],
    };
  });
};

test(
  "hovering and clicking between letters targets the text",
  { tag: ["@selection", "@layers"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadNodes(page, [TEXT_NODE]);

    const gap = await getLetterGapPoint(page);

    expect(gap).not.toBeNull();

    if (!gap) {
      return;
    }

    await page.mouse.move(gap.x, gap.y);
    await expect
      .poll(async () => (await readPointerTargets(page)).hovered)
      .toBe("text-node");

    await page.mouse.down();
    await page.mouse.up();
    await expect
      .poll(async () => (await readPointerTargets(page)).selected)
      .toEqual(["text-node"]);
  }
);

test(
  "between letters, artwork behind the text takes the hover and click",
  { tag: ["@selection", "@layers"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadNodes(page, [BEHIND_SHAPE, TEXT_NODE]);

    const gap = await getLetterGapPoint(page);

    expect(gap).not.toBeNull();

    if (!gap) {
      return;
    }

    await page.mouse.move(gap.x, gap.y);
    await expect
      .poll(async () => (await readPointerTargets(page)).hovered)
      .toBe("shape-node");

    await page.mouse.down();
    await page.mouse.up();
    await expect
      .poll(async () => (await readPointerTargets(page)).selected)
      .toEqual(["shape-node"]);
  }
);

test(
  "hovering inside an unfilled shape targets the shape",
  { tag: ["@selection", "@layers"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadNodes(page, [UNFILLED_SHAPE, TEXT_NODE]);

    const center = await page.evaluate(() => {
      const rect = document
        .querySelector(".canvas-node[data-node-id='shape-node']")
        ?.getBoundingClientRect();

      return rect
        ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
        : null;
    });

    expect(center).not.toBeNull();

    if (!center) {
      return;
    }

    await page.mouse.move(center.x, center.y);
    await expect
      .poll(async () => (await readPointerTargets(page)).hovered)
      .toBe("shape-node");
  }
);
