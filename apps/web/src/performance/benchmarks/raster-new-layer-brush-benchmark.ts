import type { Editor } from "@punchpress/engine";
import { createPunchFileFromNodes } from "@punchpress/punch-schema";
import type { PerformanceBenchmarkDefinition } from "../performance-benchmark-types";

const FRAME_ID = "new-layer-brush-frame";
const EMPTY_LAYER_ID = "new-layer-brush-empty";
const FRAME_WIDTH = 4500;
const FRAME_HEIGHT = 5400;

export const rasterNewLayerBrushColdBenchmark: PerformanceBenchmarkDefinition =
  {
    defaultOptions: {
      frames: 24,
      nodeCount: 1,
      stepX: 0,
      stepY: 0,
      warmupFrames: 2,
    },
    description:
      "Creates a new empty layer above an existing painted layer in a 4500×5400 Frame, switches to Brush, and immediately draws a stroke with zero warmup.",
    id: "raster-new-layer-brush-cold",
    label: "Raster New Layer → Brush (Cold Startup)",
    setup: async ({ editor, waitForFrames }) => {
      editor.loadDocument(createFrameDocument());
      editor.select(FRAME_ID);
      setViewport(editor);
      await waitForFrames(2);

      // Paint an existing raster layer first so any autosave regression
      // would collide with the subsequent new-layer brush stroke.
      editor.setActiveTool("brush");
      editor.setBrushSettings(
        {
          hardness: 1,
          opacity: 1,
          size: 32,
          smoothing: 0.1,
          spacing: 0,
        },
        "brush"
      );
      const brush = editor.tools.get("brush");
      const firstSession = brush?.beginStroke?.({
        point: { x: 600, y: 600 },
      });
      firstSession?.update({ point: { x: 3900, y: 4800 } });
      await firstSession?.complete({ point: { x: 3900, y: 4800 } });

      // Prime the initial save snapshot for layer 1 so setup settles cleanly;
      // any re-encode of layer 1 during the timed new-layer workflow is a regression.
      await editor.serializeDocumentAsync();

      // Return to pointer tool and settle before timing the user workflow.
      editor.setActiveTool("pointer");
      await waitForFrames(2);
    },
    run: async ({
      editor,
      options,
      recordMetric,
      waitForFrame,
      waitForFrames,
    }) => {
      setViewport(editor);

      // User workflow: add new empty layer inside Frame, hover, switch to Brush, draw immediately.
      editor.insertNodes([
        {
          id: EMPTY_LAYER_ID,
          locked: false,
          name: "New Sketch Layer",
          opacity: 1,
          parentId: FRAME_ID,
          type: "empty",
          visible: true,
        },
      ]);
      editor.select(EMPTY_LAYER_ID);
      editor.setHoveredNode(FRAME_ID);
      editor.setActiveTool("brush");
      editor.setBrushSettings(
        {
          hardness: 1,
          opacity: 1,
          size: 28,
          smoothing: 0.1,
          spacing: 0,
        },
        "brush"
      );
      await waitForFrame();

      const frameElement = document.querySelector(
        `[data-artboard-body="${FRAME_ID}"]`
      );

      if (!(frameElement instanceof HTMLElement)) {
        throw new Error(
          "Unable to find Frame element for new-layer brush test"
        );
      }

      const rect = frameElement.getBoundingClientRect();
      const start = {
        x: rect.left + rect.width * 0.25,
        y: rect.top + rect.height * 0.3,
      };
      const end = {
        x: rect.left + rect.width * 0.78,
        y: rect.top + rect.height * 0.72,
      };
      const pointerId = 1;

      const pointerDownStart = performance.now();
      dispatchPointerEvent(frameElement, "pointerdown", start, pointerId);
      const pointerDownEnd = performance.now();
      recordMetric("brush.pointerDownMs", pointerDownEnd - pointerDownStart);

      try {
        for (let index = 1; index <= options.frames; index += 1) {
          const t = index / options.frames;
          dispatchPointerEvent(
            window,
            "pointermove",
            {
              x: start.x + (end.x - start.x) * t,
              y: start.y + (end.y - start.y) * t,
            },
            pointerId
          );
          await waitForFrame();
          if (index === 1) {
            recordMetric(
              "brush.firstPaintFrameMs",
              performance.now() - pointerDownStart
            );
          }
        }
      } finally {
        dispatchPointerEvent(window, "pointerup", end, pointerId);
      }

      await waitForFrames(2);

      const materialized = editor.getNode(EMPTY_LAYER_ID);
      if (!(
        materialized?.type === "image" &&
        editor.rasterSurface?.getPresentation?.(EMPTY_LAYER_ID)
      )) {
        throw new Error(
          "New empty layer did not materialize into a resident raster surface"
        );
      }
    },
    usesScratchDocument: true,
  };

const dispatchPointerEvent = (
  target: EventTarget,
  type: "pointerdown" | "pointermove" | "pointerup",
  point: { x: number; y: number },
  pointerId: number
) => {
  target.dispatchEvent(
    new PointerEvent(type, {
      bubbles: true,
      button: 0,
      buttons: type === "pointerup" ? 0 : 1,
      cancelable: true,
      clientX: point.x,
      clientY: point.y,
      pointerId,
      pointerType: "mouse",
    })
  );
};

const setViewport = (editor: Editor) => {
  editor.moveViewportTo({
    x: FRAME_WIDTH / 2,
    y: FRAME_HEIGHT / 2,
    zoom: 0.12,
  });
};

const createFrameDocument = () =>
  createPunchFileFromNodes([
    {
      background: "#ffffff",
      height: FRAME_HEIGHT,
      id: FRAME_ID,
      locked: false,
      name: "Frame",
      opacity: 1,
      parentId: "root",
      transform: {
        rotation: 0,
        scaleX: 1,
        scaleY: 1,
        x: 0,
        y: 0,
      },
      type: "artboard",
      visible: true,
      width: FRAME_WIDTH,
    },
  ]);
