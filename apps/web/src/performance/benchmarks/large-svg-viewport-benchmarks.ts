import type {
  PerformanceBenchmarkDefinition,
  ResolvedPerformanceBenchmarkOptions,
} from "../performance-benchmark-types";
import {
  recordLargeSvgStats,
  setupLargeSvgDocument,
} from "./large-svg-benchmark-helpers";
import {
  captureViewportHost,
  getPanCamera,
  probeViewportTrajectory,
} from "./viewport-motion";

const LARGE_SVG_VIEWPORT = { x: 550, y: 1000, zoom: 0.18 };
const LARGE_SVG_PAN_RADIUS_PX = { x: 240, y: 160 };

const getDragPathPoint = (
  index: number,
  {
    frames,
    stepX,
    stepY,
  }: {
    frames: number;
    stepX: number;
    stepY: number;
  }
) => {
  const progress = Math.min(1, Math.max(0, index / Math.max(1, frames)));
  const phase = progress * Math.PI * 2;

  return {
    x: Math.cos(phase * 1.08) * stepX * 20 + Math.sin(phase * 0.7) * stepX * 5,
    y: Math.sin(phase * 0.96) * stepY * 24 + Math.cos(phase * 1.2) * stepY * 4,
  };
};

const getLargeSvgViewportCamera = (
  index: number,
  options: ResolvedPerformanceBenchmarkOptions
) => {
  const point = getDragPathPoint(index, options);
  const progress = index / Math.max(1, options.frames - 1);

  return {
    x: LARGE_SVG_VIEWPORT.x + point.x,
    y: LARGE_SVG_VIEWPORT.y + point.y,
    zoom: LARGE_SVG_VIEWPORT.zoom - progress * 0.08,
  };
};

const getLargeSvgPanCamera = (
  host: ReturnType<typeof captureViewportHost>,
  index: number,
  frames: number
) => {
  const zoom = LARGE_SVG_VIEWPORT.zoom;

  return getPanCamera(
    host,
    {
      x: LARGE_SVG_VIEWPORT.x + host.width / zoom / 2,
      y: LARGE_SVG_VIEWPORT.y + host.height / zoom / 2,
    },
    zoom,
    { frames, index, radiusPx: LARGE_SVG_PAN_RADIUS_PX }
  );
};

export const largeSvgPointerDragBenchmark: PerformanceBenchmarkDefinition = {
  defaultOptions: {
    frames: 160,
    nodeCount: 0,
    stepX: 9,
    stepY: 4,
    warmupFrames: 12,
  },
  description:
    "Loads the large SVG fixture and drags it through the canvas pointer-event path.",
  id: "large-svg-pointer-drag",
  label: "Large SVG Pointer Drag",
  setup: (context) =>
    setupLargeSvgDocument(context, {
      selectRoot: true,
      viewport: { x: 550, y: 1000, zoom: 0.12 },
    }),
  run: async ({ editor, options, waitForFrame }) => {
    recordLargeSvgStats(editor);

    const rootId = editor.selectedNodeIds[0];
    const nodeElement =
      document.querySelector(`.canvas-node[data-node-id="${rootId}"]`) ||
      document.querySelector(".canvas-node");

    if (!(nodeElement instanceof HTMLElement)) {
      throw new Error("Unable to find large SVG canvas node.");
    }

    const rect = nodeElement.getBoundingClientRect();
    const origin = {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
    };
    const pointerId = 1;
    const dispatchPointerEvent = (
      target: EventTarget,
      type: "pointerdown" | "pointermove" | "pointerup",
      point: { x: number; y: number }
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

    dispatchPointerEvent(nodeElement, "pointerdown", origin);

    try {
      for (let index = 0; index < options.frames; index += 1) {
        await waitForFrame();

        const point = getDragPathPoint(index + 1, options);
        dispatchPointerEvent(window, "pointermove", {
          x: origin.x + point.x,
          y: origin.y + point.y,
        });
      }
    } finally {
      dispatchPointerEvent(window, "pointerup", origin);
    }
  },
  usesScratchDocument: true,
};

export const largeSvgViewportBenchmark: PerformanceBenchmarkDefinition = {
  defaultOptions: {
    frames: 160,
    nodeCount: 0,
    stepX: 18,
    stepY: 7,
    warmupFrames: 12,
  },
  description:
    "Loads the large SVG fixture with its root selected and pans while zooming 18% -> 10% for a deterministic 160-frame pass.",
  id: "large-svg-viewport",
  label: "Large SVG Viewport",
  setup: async (context) => {
    await setupLargeSvgDocument(context, {
      selectRoot: true,
      viewport: LARGE_SVG_VIEWPORT,
    });
    probeViewportTrajectory(
      context.editor,
      (index) => getLargeSvgViewportCamera(index, context.options),
      [0, Math.floor(context.options.frames / 2), context.options.frames - 1]
    );
  },
  run: async ({ editor, options, waitForFrame }) => {
    recordLargeSvgStats(editor);
    editor.viewport.setInteracting(true);

    try {
      for (let index = 0; index < options.frames; index += 1) {
        await waitForFrame();
        editor.viewport.moveTo(getLargeSvgViewportCamera(index, options));
      }
    } finally {
      editor.viewport.setInteracting(false);
    }
  },
  usesScratchDocument: true,
};

export const largeSvgPanBenchmark: PerformanceBenchmarkDefinition = {
  ...largeSvgViewportBenchmark,
  defaultOptions: { ...largeSvgViewportBenchmark.defaultOptions, frames: 240 },
  description:
    "Loads the large SVG fixture with its root selected and pans a 240 x 160 px screen-space ellipse at a fixed 18% zoom.",
  id: "large-svg-pan",
  label: "Large SVG Pan",
  setup: async (context) => {
    await setupLargeSvgDocument(context, {
      selectRoot: true,
      viewport: LARGE_SVG_VIEWPORT,
    });

    const host = captureViewportHost(context.editor);
    const frames = context.options.frames;

    probeViewportTrajectory(
      context.editor,
      (index) => getLargeSvgPanCamera(host, index, frames),
      [0, Math.floor(frames / 4), Math.floor(frames / 2)]
    );
  },
  run: async ({ editor, options, waitForFrame }) => {
    recordLargeSvgStats(editor);

    const host = captureViewportHost(editor);

    editor.viewport.setInteracting(true);

    try {
      for (let index = 1; index <= options.frames; index += 1) {
        await waitForFrame();
        editor.viewport.moveTo(
          getLargeSvgPanCamera(host, index, options.frames)
        );
      }
    } finally {
      editor.viewport.setInteracting(false);
    }
  },
};
