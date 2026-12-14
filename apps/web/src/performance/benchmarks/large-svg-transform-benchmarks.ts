import type { PerformanceBenchmarkDefinition } from "../performance-benchmark-types";
import {
  getBenchmarkSelectionColor,
  getRootSelectionBounds,
  recordLargeSvgStats,
  setupLargeSvgDocument,
} from "./large-svg-benchmark-helpers";

export const largeSvgResizeBenchmark: PerformanceBenchmarkDefinition = {
  defaultOptions: {
    frames: 120,
    nodeCount: 0,
    stepX: 0,
    stepY: 0,
    warmupFrames: 12,
  },
  description:
    "Loads the large SVG fixture and resizes the selected root group through the editor resize session path.",
  id: "large-svg-resize",
  label: "Large SVG Resize",
  setup: (context) =>
    setupLargeSvgDocument(context, {
      selectRoot: true,
      viewport: { x: 550, y: 1000, zoom: 0.14 },
    }),
  run: async ({ editor, options, waitForFrame }) => {
    recordLargeSvgStats(editor);

    const { bounds, rootId } = getRootSelectionBounds(editor);
    const session = editor.selection.transform.beginResize({
      anchorCanvas: { x: bounds.minX, y: bounds.minY },
      direction: [1, 1],
      nodeIds: [rootId],
    });

    if (!session) {
      throw new Error("Unable to start large SVG resize benchmark session.");
    }

    for (let index = 0; index < options.frames; index += 1) {
      await waitForFrame();

      const progress = index / Math.max(1, options.frames - 1);
      const wave = Math.sin(progress * Math.PI * 2);
      const scale = 1 + wave * 0.08;

      editor.selection.transform.updateResize(session, { scale });
    }

    void editor.selection.transform.commitResize(session);
  },
  usesScratchDocument: true,
};

export const largeSvgRotateBenchmark: PerformanceBenchmarkDefinition = {
  defaultOptions: {
    frames: 120,
    nodeCount: 0,
    stepX: 0,
    stepY: 0,
    warmupFrames: 12,
  },
  description:
    "Loads the large SVG fixture and rotates the selected root group through the editor rotation session path.",
  id: "large-svg-rotate",
  label: "Large SVG Rotate",
  setup: (context) =>
    setupLargeSvgDocument(context, {
      selectRoot: true,
      viewport: { x: 550, y: 1000, zoom: 0.1 },
    }),
  run: async ({ editor, options, waitForFrame }) => {
    recordLargeSvgStats(editor);

    const { rootId } = getRootSelectionBounds(editor);
    const session = editor.selection.transform.beginRotate({
      nodeIds: [rootId],
    });

    if (!session) {
      throw new Error("Unable to start large SVG rotate benchmark session.");
    }

    for (let index = 0; index < options.frames; index += 1) {
      await waitForFrame();

      const progress = index / Math.max(1, options.frames - 1);
      const wave = Math.sin(progress * Math.PI * 2);

      editor.selection.transform.updateRotate(session, {
        deltaRotation: wave * 28,
      });
    }

    editor.selection.transform.commitRotate(session);
  },
  usesScratchDocument: true,
};

export const largeSvgSelectionColorBenchmark: PerformanceBenchmarkDefinition = {
  defaultOptions: {
    frames: 60,
    nodeCount: 0,
    stepX: 0,
    stepY: 0,
    warmupFrames: 8,
  },
  description:
    "Loads the large SVG fixture and scrubs a selection color through the editor color mutation path.",
  id: "large-svg-selection-color",
  label: "Large SVG Selection Color",
  setup: async (context) => {
    await setupLargeSvgDocument(context, {
      selectRoot: true,
      viewport: { x: 550, y: 1000, zoom: 0.18 },
    });
    getBenchmarkSelectionColor(context.editor);
  },
  run: async ({ editor, options, waitForFrame }) => {
    recordLargeSvgStats(editor);
    const selectionColor = getBenchmarkSelectionColor(editor);
    const session = editor.selection.colors.beginChange(selectionColor.id);

    if (!session) {
      throw new Error("Unable to begin large SVG selection color session.");
    }

    let nextColor = selectionColor.value;
    for (let index = 0; index < options.frames; index += 1) {
      const progress = index / Math.max(1, options.frames - 1);
      const red = Math.round(0x20 + progress * 0xcf)
        .toString(16)
        .padStart(2, "0");
      nextColor = `#${red}99b8`;

      editor.selection.colors.updateChange(session, nextColor);
      await waitForFrame();
    }

    editor.selection.colors.commitChange(session, nextColor);
  },
  usesScratchDocument: true,
};
