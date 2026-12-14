import type { PerformanceBenchmarkDefinition } from "../performance-benchmark-types";
import {
  getLargeSvgRootId,
  recordLargeSvgStats,
  setupLargeSvgDocument,
} from "./large-svg-benchmark-helpers";

export {
  loadLargeSvgDocument,
  recordLargeSvgStats,
} from "./large-svg-benchmark-helpers";
export {
  largeSvgResizeBenchmark,
  largeSvgRotateBenchmark,
  largeSvgSelectionColorBenchmark,
} from "./large-svg-transform-benchmarks";
export {
  largeSvgPanBenchmark,
  largeSvgPointerDragBenchmark,
  largeSvgViewportBenchmark,
} from "./large-svg-viewport-benchmarks";

export const largeSvgSelectBenchmark: PerformanceBenchmarkDefinition = {
  defaultOptions: {
    frames: 12,
    nodeCount: 0,
    stepX: 0,
    stepY: 0,
    warmupFrames: 4,
  },
  description:
    "Loads the large SVG fixture and measures root selection/property color aggregation.",
  id: "large-svg-select",
  label: "Large SVG Select",
  setup: (context) =>
    setupLargeSvgDocument(context, {
      viewport: { x: 550, y: 1000, zoom: 0.18 },
    }),
  run: async ({ editor, options, waitForFrame }) => {
    recordLargeSvgStats(editor);

    const rootId = getLargeSvgRootId(editor);

    for (let index = 0; index < options.frames; index += 1) {
      editor.selection.set([]);
      editor.selection.set([rootId]);
      editor.selection.getProperties();
      await waitForFrame();
    }
  },
  usesScratchDocument: true,
};

export const largeSvgHoverBenchmark: PerformanceBenchmarkDefinition = {
  defaultOptions: {
    frames: 24,
    nodeCount: 0,
    stepX: 0,
    stepY: 0,
    warmupFrames: 4,
  },
  description:
    "Loads the large SVG fixture and measures hover enter/leave state updates.",
  id: "large-svg-hover",
  label: "Large SVG Hover",
  setup: (context) =>
    setupLargeSvgDocument(context, {
      viewport: { x: 550, y: 1000, zoom: 0.18 },
    }),
  run: async ({ editor, options, waitForFrame }) => {
    recordLargeSvgStats(editor);

    const rootId = getLargeSvgRootId(editor);

    for (let index = 0; index < options.frames; index += 1) {
      editor.selection.setHoveredNode(rootId);
      editor.nodes.getHoveredPreview();
      editor.selection.setHoveredNode(null);
      editor.nodes.getHoveredPreview();
      await waitForFrame();
    }
  },
  usesScratchDocument: true,
};

export const largeSvgDeselectBenchmark: PerformanceBenchmarkDefinition = {
  defaultOptions: {
    frames: 24,
    nodeCount: 0,
    stepX: 0,
    stepY: 0,
    warmupFrames: 4,
  },
  description:
    "Loads the large SVG fixture and measures clearing a selected root vector.",
  id: "large-svg-deselect",
  label: "Large SVG Deselect",
  setup: (context) =>
    setupLargeSvgDocument(context, {
      selectRoot: true,
      viewport: { x: 550, y: 1000, zoom: 0.18 },
    }),
  run: async ({ editor, options, waitForFrame }) => {
    recordLargeSvgStats(editor);

    const rootId = getLargeSvgRootId(editor);

    for (let index = 0; index < options.frames; index += 1) {
      editor.selection.clear();
      editor.selection.getProperties();
      editor.selection.set([rootId]);
      await waitForFrame();
    }
  },
  usesScratchDocument: true,
};

const findEmptyCanvasPoint = () => {
  if (typeof document === "undefined") {
    return null;
  }

  const minX = 48;
  const maxX = window.innerWidth - 48;
  const minY = 48;
  const maxY = window.innerHeight - 48;

  for (let x = minX; x <= maxX; x += 64) {
    for (let y = minY; y <= maxY; y += 64) {
      const target = document.elementFromPoint(x, y);

      if (
        target instanceof Element &&
        target.closest(".canvas-surface, .canvas-vector-paper") &&
        !target.closest(
          [
            "[data-node-id]",
            ".canvas-moveable",
            ".canvas-selection-toolbar",
            "aside",
          ].join(",")
        )
      ) {
        return { x, y };
      }
    }
  }

  return null;
};

export const largeSvgPointerDeselectBenchmark: PerformanceBenchmarkDefinition =
  {
    defaultOptions: {
      frames: 24,
      nodeCount: 0,
      stepX: 0,
      stepY: 0,
      warmupFrames: 4,
    },
    description:
      "Loads the large SVG fixture and measures deselecting it through an empty-canvas pointer click.",
    id: "large-svg-pointer-deselect",
    label: "Large SVG Pointer Deselect",
    setup: (context) =>
      setupLargeSvgDocument(context, {
        selectRoot: true,
        viewport: { x: 550, y: 1000, zoom: 0.18 },
      }),
    run: async ({ editor, options, waitForFrame }) => {
      recordLargeSvgStats(editor);

      const rootId = getLargeSvgRootId(editor);
      const point = findEmptyCanvasPoint();

      if (!point) {
        throw new Error("Unable to find empty canvas point.");
      }

      const dispatchPointerEvent = (type: "pointerdown" | "pointerup") => {
        const target = document.elementFromPoint(point.x, point.y);

        if (!target) {
          throw new Error("Unable to find empty canvas target.");
        }

        target.dispatchEvent(
          new PointerEvent(type, {
            bubbles: true,
            button: 0,
            buttons: type === "pointerup" ? 0 : 1,
            cancelable: true,
            clientX: point.x,
            clientY: point.y,
            pointerId: 1,
            pointerType: "mouse",
          })
        );
      };

      for (let index = 0; index < options.frames; index += 1) {
        editor.selection.set([rootId]);
        await waitForFrame();

        dispatchPointerEvent("pointerdown");
        dispatchPointerEvent("pointerup");
        await waitForFrame();
      }
    },
    usesScratchDocument: true,
  };

export const largeSvgTextDeselectBenchmark: PerformanceBenchmarkDefinition = {
  defaultOptions: {
    frames: 24,
    nodeCount: 0,
    stepX: 0,
    stepY: 0,
    warmupFrames: 4,
  },
  description:
    "Loads the large SVG fixture and measures clearing selection from a simple text node while the SVG remains visible.",
  id: "large-svg-text-deselect",
  label: "Large SVG Text Deselect",
  setup: async (context) => {
    const { editor, waitForFrames } = context;
    await setupLargeSvgDocument(context, {
      viewport: { x: 550, y: 1000, zoom: 0.18 },
      warmupFrames: 0,
    });
    editor.nodes.addText({ x: 900, y: 900 });
    editor.tools.textEditing.finalize();
    await waitForFrames(12);
  },
  run: async ({ editor, options, waitForFrame }) => {
    recordLargeSvgStats(editor);

    const textNode = editor.nodes.all.find(
      (node: { id: string; type: string }) => node.type === "text"
    );

    if (!textNode) {
      throw new Error("Large SVG benchmark did not create a text node.");
    }

    for (let index = 0; index < options.frames; index += 1) {
      editor.selection.set([textNode.id]);
      await waitForFrame();

      editor.selection.clear();
      editor.selection.getProperties();
      await waitForFrame();
    }
  },
  usesScratchDocument: true,
};
