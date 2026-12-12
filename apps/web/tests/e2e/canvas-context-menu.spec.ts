import { expect, test } from "@playwright/test";
import { createPunchFileFromNodes } from "@punchpress/punch-schema";
import { clickNodeCenter } from "./helpers/canvas";
import {
  getDebugDump,
  getSelectionSnapshot,
  gotoEditor,
  loadDocument,
} from "./helpers/editor";

const CANVAS_CONTEXT_MENU_DOCUMENT = createPunchFileFromNodes([
  {
    cornerRadius: 0,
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
    height: 110,
    id: "shape-a",
    parentId: "root",
    shape: "polygon",
    transform: {
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      x: 180,
      y: 180,
    },
    type: "shape",
    visible: true,
    width: 140,
  },
  {
    cornerRadius: 0,
    appearance: {
      fills: [
        {
          enabled: true,
          id: "fill-1",
          opacity: 1,
          paint: { color: "#ff6633", kind: "solid" },
        },
      ],
      strokes: [],
    },
    height: 120,
    id: "shape-b",
    parentId: "root",
    shape: "ellipse",
    transform: {
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      x: 390,
      y: 220,
    },
    type: "shape",
    visible: true,
    width: 130,
  },
  {
    cornerRadius: 0,
    appearance: {
      fills: [
        {
          enabled: true,
          id: "fill-1",
          opacity: 1,
          paint: { color: "#22aa66", kind: "solid" },
        },
      ],
      strokes: [],
    },
    height: 100,
    id: "shape-c",
    parentId: "root",
    shape: "polygon",
    transform: {
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      x: 600,
      y: 220,
    },
    type: "shape",
    visible: true,
    width: 120,
  },
] as never);

const CANVAS_CONTEXT_MENU_VECTOR_DOCUMENT = createPunchFileFromNodes([
  {
    closed: true,
    appearance: {
      fills: [
        {
          enabled: true,
          id: "fill-1",
          opacity: 1,
          paint: { color: "#3366ff", kind: "solid" },
        },
      ],
      strokes: [
        {
          enabled: true,
          id: "stroke-1",
          opacity: 1,
          paint: { color: "#111111", kind: "solid" },
          align: "center",
          cap: "round",
          join: "round",
          miterLimit: 4,
          width: 6,
        },
      ],
    },
    fillRule: "nonzero",
    id: "path-back",
    parentId: "root",
    segments: [
      {
        handleIn: { x: 0, y: 0 },
        handleOut: { x: 0, y: 0 },
        point: { x: -120, y: -90 },
        pointType: "corner",
      },
      {
        handleIn: { x: 0, y: 0 },
        handleOut: { x: 0, y: 0 },
        point: { x: 120, y: -90 },
        pointType: "corner",
      },
      {
        handleIn: { x: 0, y: 0 },
        handleOut: { x: 0, y: 0 },
        point: { x: 120, y: 90 },
        pointType: "corner",
      },
      {
        handleIn: { x: 0, y: 0 },
        handleOut: { x: 0, y: 0 },
        point: { x: -120, y: 90 },
        pointType: "corner",
      },
    ],
    transform: {
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      x: 420,
      y: 260,
    },
    type: "path",
    visible: true,
  },
  {
    closed: true,
    appearance: {
      fills: [
        {
          enabled: true,
          id: "fill-1",
          opacity: 1,
          paint: { color: "#ff3366", kind: "solid" },
        },
      ],
      strokes: [
        {
          enabled: true,
          id: "stroke-1",
          opacity: 1,
          paint: { color: "#111111", kind: "solid" },
          align: "center",
          cap: "round",
          join: "round",
          miterLimit: 4,
          width: 6,
        },
      ],
    },
    fillRule: "nonzero",
    id: "path-front",
    parentId: "root",
    segments: [
      {
        handleIn: { x: 0, y: 0 },
        handleOut: { x: 0, y: 0 },
        point: { x: -80, y: -40 },
        pointType: "corner",
      },
      {
        handleIn: { x: 0, y: 0 },
        handleOut: { x: 0, y: 0 },
        point: { x: 80, y: -40 },
        pointType: "corner",
      },
      {
        handleIn: { x: 0, y: 0 },
        handleOut: { x: 0, y: 0 },
        point: { x: 80, y: 40 },
        pointType: "corner",
      },
      {
        handleIn: { x: 0, y: 0 },
        handleOut: { x: 0, y: 0 },
        point: { x: -80, y: 40 },
        pointType: "corner",
      },
    ],
    transform: {
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      x: 720,
      y: 260,
    },
    type: "path",
    visible: true,
  },
] as never);

const getCanvasNode = (page, nodeId: string) => {
  return page.locator(`.canvas-node[data-node-id="${nodeId}"]`);
};

test(
  "right-clicking a selected canvas node preserves multi-selection and duplicates the full target set",
  { tag: ["@selection", "@workspace"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadDocument(page, CANVAS_CONTEXT_MENU_DOCUMENT);

    await getCanvasNode(page, "shape-a").click();
    await page.keyboard.down("Shift");
    await getCanvasNode(page, "shape-b").click();
    await page.keyboard.up("Shift");

    await expect
      .poll(async () => (await getSelectionSnapshot(page)).selectedNodeIds)
      .toEqual(["shape-a", "shape-b"]);

    await clickNodeCenter(page, "shape-b", { button: "right" });

    await expect
      .poll(async () => (await getSelectionSnapshot(page)).selectedNodeIds)
      .toEqual(["shape-a", "shape-b"]);

    await page.getByRole("menuitem", { name: "Duplicate" }).click();

    await expect
      .poll(async () => {
        const dump = await getDebugDump(page);

        return dump?.nodes.filter((node) => node.type === "shape").length;
      })
      .toBe(5);
  }
);

test(
  "right-clicking an unselected canvas node collapses the context target to that node",
  { tag: ["@selection", "@workspace"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadDocument(page, CANVAS_CONTEXT_MENU_DOCUMENT);

    await getCanvasNode(page, "shape-a").click();
    await page.keyboard.down("Shift");
    await getCanvasNode(page, "shape-b").click();
    await page.keyboard.up("Shift");

    await expect
      .poll(async () => (await getSelectionSnapshot(page)).selectedNodeIds)
      .toEqual(["shape-a", "shape-b"]);

    await getCanvasNode(page, "shape-c").click({ button: "right" });

    await expect
      .poll(async () => (await getSelectionSnapshot(page)).selectedNodeIds)
      .toEqual(["shape-c"]);

    await page.getByRole("menuitem", { name: "Duplicate" }).click();

    await expect
      .poll(async () => {
        const dump = await getDebugDump(page);

        return dump?.nodes.filter((node) => node.type === "shape").length;
      })
      .toBe(4);
  }
);

test(
  "canvas node context menu exposes compound actions from the shared node menu",
  { tag: ["@selection", "@workspace"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadDocument(page, CANVAS_CONTEXT_MENU_VECTOR_DOCUMENT);

    await getCanvasNode(page, "path-back").click();
    await page.keyboard.down("Shift");
    await getCanvasNode(page, "path-front").click();
    await page.keyboard.up("Shift");

    await clickNodeCenter(page, "path-front", { button: "right" });

    await expect(
      page.getByRole("menuitem", { name: "Make Compound Path" })
    ).toBeVisible();
  }
);

test(
  "canvas node context menu uses chrome menu density and fits the viewport",
  { tag: ["@selection", "@workspace"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadDocument(page, CANVAS_CONTEXT_MENU_DOCUMENT);

    await getCanvasNode(page, "shape-c").click({ button: "right" });
    const popup = page.locator('[data-slot="context-menu-popup"]');
    await expect(popup).toBeVisible();

    const itemHeights = await popup
      .getByRole("menuitem")
      .evaluateAll((items) =>
        items.map((item) => item.getBoundingClientRect().height)
      );
    expect(itemHeights.length).toBeGreaterThan(0);
    for (const height of itemHeights) {
      expect(height).toBe(24);
    }

    const box = await popup.boundingBox();
    const viewport = page.viewportSize();
    if (!(box && viewport)) {
      throw new Error("Context menu popup or viewport has no size");
    }
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(viewport.width);
    expect(box.y + box.height).toBeLessThanOrEqual(viewport.height);
  }
);
