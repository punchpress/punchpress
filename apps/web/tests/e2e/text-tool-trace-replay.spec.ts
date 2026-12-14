import { expect, test } from "@playwright/test";
import { createPunchFileFromNodes } from "@punchpress/punch-schema";
import {
  getStateSnapshot,
  gotoEditor,
  loadDocument,
  pauseForUi,
} from "./helpers/editor";

const TRACE_REPLAY_DOCUMENT = createPunchFileFromNodes([
  {
    id: "e47a3c2f-401a-4730-a333-00525e2a5508",
    name: "Trace group",
    parentId: "root",
    transform: {
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      x: 0,
      y: 0,
    },
    type: "group",
    visible: true,
  },
  {
    appearance: {
      fills: [
        {
          enabled: true,
          id: "fill-1",
          opacity: 1,
          paint: { color: "#ffffff", kind: "solid" },
        },
      ],
      strokes: [
        {
          enabled: true,
          id: "stroke-1",
          opacity: 1,
          paint: { color: "#000000", kind: "solid" },
          align: "center",
          cap: "round",
          join: "round",
          miterLimit: 4,
          width: 12,
        },
      ],
    },
    font: {
      family: "Arial",
      fullName: "Arial",
      postscriptName: "ArialMT",
      style: "Regular",
    },
    fontSize: 400,
    id: "7d66512e-2d6a-49ec-b4bf-0c20de59dac7",
    parentId: "e47a3c2f-401a-4730-a333-00525e2a5508",
    text: "YOUR TEXT",
    tracking: 10,
    transform: {
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      x: 467.71,
      y: 633.26,
    },
    type: "text",
    visible: true,
    warp: {
      bend: 0.4,
      kind: "arch",
    },
  },
  {
    appearance: {
      fills: [
        {
          enabled: true,
          id: "fill-1",
          opacity: 1,
          paint: { color: "#ffffff", kind: "solid" },
        },
      ],
      strokes: [
        {
          enabled: true,
          id: "stroke-1",
          opacity: 1,
          paint: { color: "#000000", kind: "solid" },
          align: "center",
          cap: "round",
          join: "round",
          miterLimit: 4,
          width: 12,
        },
      ],
    },
    font: {
      family: "Arial",
      fullName: "Arial",
      postscriptName: "ArialMT",
      style: "Regular",
    },
    fontSize: 400,
    id: "3f6ca148-c07e-48ae-8429-047c36c8e371",
    parentId: "e47a3c2f-401a-4730-a333-00525e2a5508",
    text: "YOUR TEXT",
    tracking: 10,
    transform: {
      rotation: -22.73,
      scaleX: 1,
      scaleY: 1,
      x: 532.29,
      y: 501.52,
    },
    type: "text",
    visible: true,
    warp: {
      bend: 0.4,
      kind: "arch",
    },
  },
] as never);

const TRACE_ZOOM = 0.445_612_442_210_268_24;
// The trace was recorded in a taller window; its raw client points now land on
// the bottom tool dock. Shift the whole replay up so it stays on the canvas
// while keeping every point in the same place relative to the artwork.
const TRACE_CLIENT_OFFSET_Y = -300;
const shiftTracePoint = (point: { x: number; y: number }) => ({
  x: point.x,
  y: point.y + TRACE_CLIENT_OFFSET_Y,
});
const TRACE_ANCHOR = {
  canvas: { x: 749.81, y: 1010.67 },
  client: shiftTracePoint({ x: 852.92, y: 688.31 }),
};
const TRACE_TEXT_ATTEMPTS = [
  {
    down: { x: 852.92, y: 688.31 },
    up: { x: 852.92, y: 688.31 },
  },
  {
    down: { x: 811.67, y: 699.32 },
    move: { x: 811.67, y: 699.09 },
    up: { x: 811.67, y: 699.09 },
  },
  {
    down: { x: 772.63, y: 718.35 },
    move: { x: 772.63, y: 718.11 },
    up: { x: 772.63, y: 718.11 },
  },
].map((attempt) => ({
  down: shiftTracePoint(attempt.down),
  move: "move" in attempt ? shiftTracePoint(attempt.move) : undefined,
  up: shiftTracePoint(attempt.up),
}));

const alignViewportToTraceAnchor = async (page) => {
  await page.evaluate(
    ({ anchor, zoom }) => {
      const editor = window.__PUNCHPRESS_EDITOR__;
      const host = editor?.hostRef;
      const viewer = editor?.viewerRef;

      if (!(editor && host && viewer)) {
        return false;
      }

      const rect = host.getBoundingClientRect();
      const scrollLeft = anchor.canvas.x - (anchor.client.x - rect.left) / zoom;
      const scrollTop = anchor.canvas.y - (anchor.client.y - rect.top) / zoom;

      viewer.setTo?.({
        x: scrollLeft,
        y: scrollTop,
        zoom,
      });
      editor.viewport.setZoom(zoom);
      editor.onViewportChange?.();

      return true;
    },
    {
      anchor: TRACE_ANCHOR,
      zoom: TRACE_ZOOM,
    }
  );
};

const replayTextAttempts = async (page) => {
  await page.keyboard.press("t");
  await pauseForUi(page);

  for (const attempt of TRACE_TEXT_ATTEMPTS) {
    await page.mouse.move(attempt.down.x, attempt.down.y);
    await page.mouse.down();

    if (attempt.move) {
      await page.mouse.move(attempt.move.x, attempt.move.y);
    }

    await page.mouse.up();
    await pauseForUi(page);
  }
};

test(
  "trace replay creates a text node when clicking with the text tool",
  { tag: ["@text"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadDocument(page, TRACE_REPLAY_DOCUMENT);
    await alignViewportToTraceAnchor(page);
    await pauseForUi(page);
    await page.evaluate(() => {
      const editor = window.__PUNCHPRESS_EDITOR__;

      if (!editor) {
        return;
      }

      window.__TRACE_DISPATCH_CANVAS_POINTER_DOWN_COUNT__ = 0;

      if (editor.__TRACE_ORIGINAL_DISPATCH_CANVAS_POINTER_DOWN__) {
        editor.tools.dispatchCanvasPointerDown =
          editor.__TRACE_ORIGINAL_DISPATCH_CANVAS_POINTER_DOWN__;
      }

      editor.__TRACE_ORIGINAL_DISPATCH_CANVAS_POINTER_DOWN__ =
        editor.tools.dispatchCanvasPointerDown.bind(editor);
      editor.tools.dispatchCanvasPointerDown = (info) => {
        window.__TRACE_DISPATCH_CANVAS_POINTER_DOWN_COUNT__ += 1;
        return editor.__TRACE_ORIGINAL_DISPATCH_CANVAS_POINTER_DOWN__(info);
      };
    });

    await expect
      .poll(async () => (await getStateSnapshot(page)).activeTool)
      .toBe("pointer");
    await expect(page.locator("[data-node-id]")).toHaveCount(2);

    await replayTextAttempts(page);
    await expect
      .poll(async () => (await getStateSnapshot(page)).nodes.length)
      .toBe(4);
    await expect(page.locator("[data-node-id]")).toHaveCount(3);
  }
);

test(
  "placing a new text node uses the starter text preset",
  { tag: ["@text"] },
  async ({ page }) => {
    await gotoEditor(page);

    const stage = page.getByTestId("canvas-stage");
    const stageBox = await stage.boundingBox();

    expect(stageBox).not.toBeNull();

    if (!stageBox) {
      return;
    }

    await page.keyboard.press("t");
    await pauseForUi(page);
    await page.mouse.click(stageBox.x + stageBox.width * 0.5, stageBox.y + 240);

    const snapshot = await getStateSnapshot(page);
    const textNode = snapshot.nodes.find(
      (node) => node.id === snapshot.selectedNodeId
    );

    expect(textNode).toMatchObject({
      appearance: {
        fills: [{ enabled: true, opacity: 1, paint: { color: "#000000" } }],
        strokes: [],
      },
      fontSize: 100,
      text: "YOUR TEXT",
      tracking: 0,
      type: "text",
      warp: {
        kind: "none",
      },
    });
    await expect(page.getByTestId("appearance-fills-item")).toHaveCount(1);
    await expect(page.getByTestId("appearance-strokes-item")).toHaveCount(0);
  }
);
