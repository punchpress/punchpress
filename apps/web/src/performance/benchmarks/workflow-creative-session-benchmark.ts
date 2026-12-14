import {
  createDefaultArtboardNode,
  createDefaultShapeNode,
  createSolidAppearance,
} from "@punchpress/engine";
import { createPunchFileFromNodes } from "@punchpress/punch-schema";
import type { PerformanceBenchmarkDefinition } from "../performance-benchmark-types";

const FRAME_ID = "session-frame";
const EMPTY_LAYER_ID = "session-sketch-layer";
const MASKED_SHAPE_ID = "session-masked-shape";
const UNRELATED_SHAPE_ID = "session-unrelated-shape";
const FRAME_WIDTH = 1600;
const FRAME_HEIGHT = 1200;

export const workflowCreativeSessionBenchmark: PerformanceBenchmarkDefinition =
  {
    defaultOptions: {
      frames: 12,
      nodeCount: 40,
      stepX: 0,
      stepY: 0,
      warmupFrames: 2,
    },
    description:
      "Multi-step creative session exercising new layer -> brush, snapping drag across 40 nodes, layer mask painting, unrelated drag next to a masked layer, Quick Mask + marquee selection, comments pan/zoom, and undo/redo.",
    id: "workflow-creative-session",
    label: "Workflow — Real Creative Session",
    setup: async ({ editor, options, waitForFrames }) => {
      editor.document.load(createSessionDocument(options.nodeCount));
      editor.selection.select(FRAME_ID);
      editor.viewport.moveTo({
        x: FRAME_WIDTH / 2,
        y: FRAME_HEIGHT / 2,
        zoom: 0.45,
      });
      await waitForFrames(4);
    },
    run: async ({
      editor,
      options,
      recordMetric,
      waitForFrame,
      waitForFrames,
    }) => {
      const brushStart = performance.now();
      editor.nodes.insert([
        {
          id: EMPTY_LAYER_ID,
          name: "Sketch",
          opacity: 1,
          parentId: FRAME_ID,
          type: "empty",
          visible: true,
        },
      ]);
      editor.selection.select(EMPTY_LAYER_ID);
      editor.tools.setActive("brush");
      editor.tools.setBrushSettings(
        { hardness: 0.8, opacity: 1, size: 32, smoothing: 0.1, spacing: 0 },
        "brush"
      );
      const brushTool = editor.tools.get("brush") as
        | {
            beginStroke?: (input: { point: { x: number; y: number } }) => {
              complete: (input: { point: { x: number; y: number } }) => unknown;
              update: (input: { point: { x: number; y: number } }) => void;
            } | null;
          }
        | undefined;
      const brushSession = brushTool?.beginStroke?.({
        point: { x: 240, y: 240 },
      });
      for (let i = 1; i <= options.frames; i += 1) {
        const t = i / options.frames;
        brushSession?.update({
          point: { x: 240 + 900 * t, y: 240 + 600 * t },
        });
        await waitForFrame();
      }
      await brushSession?.complete({ point: { x: 1140, y: 840 } });
      recordMetric("session.newLayerBrushMs", performance.now() - brushStart);

      const snapStart = performance.now();
      editor.tools.setActive("pointer");
      editor.selection.select(UNRELATED_SHAPE_ID);
      const dragSession = editor.selection.transform.beginDrag({
        nodeIds: [UNRELATED_SHAPE_ID],
      });
      for (let i = 1; i <= options.frames; i += 1) {
        const frameStart = performance.now();
        editor.selection.transform.updateDrag(dragSession, {
          offset: { x: i * 18, y: i * 9 },
          snap: true,
        });
        recordMetric("session.snapStepMs", performance.now() - frameStart);
        await waitForFrame();
      }
      editor.selection.transform.endDrag(dragSession);
      recordMetric("session.snappingDragMs", performance.now() - snapStart);

      const maskStart = performance.now();
      editor.selection.select(MASKED_SHAPE_ID);
      void editor.appearance.masks.add("reveal", MASKED_SHAPE_ID);
      editor.appearance.masks.edit("mask", MASKED_SHAPE_ID);
      editor.tools.setActive("brush");
      editor.tools.setBrushSettings(
        {
          color: "#000000",
          hardness: 0.5,
          opacity: 1,
          size: 80,
          smoothing: 0.1,
          spacing: 0.15,
        },
        "brush"
      );
      const maskStroke = brushTool?.beginStroke?.({
        point: { x: 300, y: 300 },
      });
      for (let i = 1; i <= options.frames; i += 1) {
        const t = i / options.frames;
        const stepStart = performance.now();
        maskStroke?.update({ point: { x: 300 + 400 * t, y: 300 + 250 * t } });
        recordMetric("session.maskDabStepMs", performance.now() - stepStart);
        await waitForFrame();
      }
      await maskStroke?.complete({ point: { x: 700, y: 550 } });
      editor.appearance.masks.edit("content", MASKED_SHAPE_ID);
      recordMetric("session.maskPaintMs", performance.now() - maskStart);

      const quickMaskStart = performance.now();
      editor.selection.select(EMPTY_LAYER_ID);
      editor.pixelSelection.selectRect({
        height: 360,
        width: 480,
        x: 200,
        y: 200,
      });
      await waitForFrame();
      const qmToggleIn = performance.now();
      editor.pixelSelection.toggleQuickMask();
      recordMetric("session.quickMaskEnterMs", performance.now() - qmToggleIn);
      await waitForFrame();
      const qmToggleOut = performance.now();
      editor.pixelSelection.toggleQuickMask();
      recordMetric("session.quickMaskExitMs", performance.now() - qmToggleOut);
      editor.pixelSelection.deselect();
      await waitForFrame();
      recordMetric("session.quickMaskMs", performance.now() - quickMaskStart);

      const commentsStart = performance.now();
      for (let i = 0; i < 16; i += 1) {
        editor.collaboration.postComment(
          {
            type: "point",
            x: 150 + (i % 4) * 320,
            y: 150 + Math.floor(i / 4) * 240,
          },
          `Review note ${i + 1}`
        );
      }
      await waitForFrame();
      for (let i = 1; i <= options.frames; i += 1) {
        editor.viewport.moveTo({
          x: FRAME_WIDTH / 2 + i * 24,
          y: FRAME_HEIGHT / 2 + i * 12,
          zoom: 0.45 + i * 0.02,
        });
        await waitForFrame();
      }
      recordMetric("session.commentsPanMs", performance.now() - commentsStart);

      const undoStart = performance.now();
      editor.history.undo();
      await waitForFrame();
      editor.history.undo();
      await waitForFrame();
      editor.history.redo();
      await waitForFrames(2);
      recordMetric("session.undoRedoMs", performance.now() - undoStart);
    },
    usesScratchDocument: true,
  };

const createShape = (
  id: string,
  fill: string,
  rect: { height: number; width: number; x: number; y: number }
) => {
  const base = createDefaultShapeNode("polygon");

  return {
    ...base,
    appearance: createSolidAppearance({ fill }),
    height: rect.height,
    id,
    parentId: FRAME_ID,
    transform: { ...base.transform, x: rect.x, y: rect.y },
    width: rect.width,
  };
};

const createSessionDocument = (shapeCount: number) => {
  const frame = createDefaultArtboardNode("Session Frame");
  const nodes: Record<string, unknown>[] = [
    {
      ...frame,
      height: FRAME_HEIGHT,
      id: FRAME_ID,
      transform: { ...frame.transform, x: 0, y: 0 },
      width: FRAME_WIDTH,
    },
    createShape(MASKED_SHAPE_ID, "#3b82f6", {
      height: 520,
      width: 640,
      x: 220,
      y: 220,
    }),
    createShape(UNRELATED_SHAPE_ID, "#ef4444", {
      height: 120,
      width: 140,
      x: 100,
      y: 100,
    }),
  ];

  const count = Math.max(4, shapeCount);
  for (let index = 0; index < count; index += 1) {
    const col = index % 8;
    const row = Math.floor(index / 8);

    nodes.push(
      createShape(
        `session-grid-shape-${index}`,
        index % 2 === 0 ? "#e2e8f0" : "#cbd5e1",
        {
          height: 70,
          width: 120,
          x: 80 + col * 180,
          y: 80 + row * 160,
        }
      )
    );
  }

  return createPunchFileFromNodes(nodes as never[]);
};
