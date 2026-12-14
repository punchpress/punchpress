import type {
  PerformanceBenchmarkContext,
  PerformanceBenchmarkDefinition,
} from "../performance-benchmark-types";
import { APPEARANCE_ARTBOARD_CENTER } from "./appearance-benchmark-scene";
import {
  captureViewportHost,
  getCameraCenteredOn,
  getLadderZoom,
  getPanCamera,
  getPingPongProgress,
  positionViewport,
  probeViewportTrajectory,
} from "./viewport-motion";

export const APPEARANCE_ZOOM_LADDER = [1, 0.5, 0.35, 0.21, 0.1, 0.05, 0.01];

const PAN_ZOOM = 0.21;
const PAN_RADIUS_PX = { x: 240, y: 160 };
const PINCH_WOBBLE_PX = { x: 60, y: 40 };
const NODE_COUNT = 200;

export interface AppearanceViewportVariant {
  ids: { pan: string; pinch: string; stops: string };
  label: string;
  load: (context: PerformanceBenchmarkContext) => Promise<void>;
  scene: string;
}

const getPinchCamera = (
  host: ReturnType<typeof captureViewportHost>,
  index: number,
  frames: number
) => {
  const zoom = getLadderZoom(
    APPEARANCE_ZOOM_LADDER,
    getPingPongProgress(index, frames)
  );
  const camera = getCameraCenteredOn(host, APPEARANCE_ARTBOARD_CENTER, zoom);
  const phase = (index / frames) * Math.PI * 4;

  return {
    x: camera.x + (Math.sin(phase) * PINCH_WOBBLE_PX.x) / zoom,
    y: camera.y + (Math.cos(phase) * PINCH_WOBBLE_PX.y) / zoom,
    zoom,
  };
};

const getPanStep = (
  host: ReturnType<typeof captureViewportHost>,
  index: number,
  frames: number
) => {
  return getPanCamera(host, APPEARANCE_ARTBOARD_CENTER, PAN_ZOOM, {
    frames,
    index,
    radiusPx: PAN_RADIUS_PX,
  });
};

const createPinchBenchmark = (
  variant: AppearanceViewportVariant
): PerformanceBenchmarkDefinition => ({
  defaultOptions: {
    frames: 281,
    nodeCount: NODE_COUNT,
    stepX: 0,
    stepY: 0,
    warmupFrames: 12,
  },
  description: `Continuous anchored pinch: ${variant.scene}, zoomed down the 100→1% ladder and back up with a small screen-space wobble; the middle frame lands on 1%.`,
  id: variant.ids.pinch,
  label: `Appearance Pinch (${variant.label})`,
  setup: async (context) => {
    await variant.load(context);

    const { editor, options } = context;
    const host = captureViewportHost(editor);
    const middle = Math.floor((options.frames - 1) / 2);

    probeViewportTrajectory(
      editor,
      (index) => getPinchCamera(host, index, options.frames),
      [0, Math.floor(middle / 2), middle, options.frames - 1]
    );
    await context.waitForFrames(4);
  },
  run: async ({ editor, options, recordMetric, waitForFrame }) => {
    const host = captureViewportHost(editor);
    const session = editor.viewport.beginContinuousZoom("pinch");

    editor.viewport.setInteracting(true);

    try {
      for (let index = 0; index < options.frames; index += 1) {
        await waitForFrame();
        editor.viewport.moveTo(getPinchCamera(host, index, options.frames));
      }
    } finally {
      const endedAt = performance.now();

      editor.viewport.endContinuousZoom(session, "end");
      editor.viewport.setInteracting(false);
      await waitForFrame();
      await waitForFrame();
      recordMetric("zoom.settleMs", performance.now() - endedAt);
    }
  },
  usesScratchDocument: true,
});

const createPanBenchmark = (
  variant: AppearanceViewportVariant
): PerformanceBenchmarkDefinition => ({
  defaultOptions: {
    frames: 240,
    nodeCount: NODE_COUNT,
    stepX: 0,
    stepY: 0,
    warmupFrames: 12,
  },
  description: `Fixed-zoom translation: ${variant.scene}, panned around a ${PAN_RADIUS_PX.x} × ${PAN_RADIUS_PX.y} px screen-space ellipse at ${PAN_ZOOM * 100}% zoom.`,
  id: variant.ids.pan,
  label: `Appearance Pan (${variant.label})`,
  setup: async (context) => {
    await variant.load(context);

    const { editor, options } = context;
    const host = captureViewportHost(editor);

    probeViewportTrajectory(
      editor,
      (index) => getPanStep(host, index, options.frames),
      [0, Math.floor(options.frames / 4), Math.floor(options.frames / 2)]
    );
    await context.waitForFrames(4);
  },
  run: async ({ editor, options, waitForFrame }) => {
    const host = captureViewportHost(editor);

    editor.viewport.setInteracting(true);

    try {
      for (let index = 1; index <= options.frames; index += 1) {
        await waitForFrame();
        editor.viewport.moveTo(getPanStep(host, index, options.frames));
      }
    } finally {
      editor.viewport.setInteracting(false);
    }
  },
  usesScratchDocument: true,
});

const createZoomStopsBenchmark = (
  variant: AppearanceViewportVariant
): PerformanceBenchmarkDefinition => ({
  defaultOptions: {
    frames: 12,
    nodeCount: NODE_COUNT,
    stepX: 0,
    stepY: 0,
    warmupFrames: 12,
  },
  description: `Explicit zoom stops: ${variant.scene}, jumped to each ladder stop (100→1→100%) and held for the dwell frames; records zoomStop.settleMs.`,
  id: variant.ids.stops,
  label: `Appearance Zoom Stops (${variant.label})`,
  setup: async (context) => {
    await variant.load(context);
    positionViewport(
      context.editor,
      getCameraCenteredOn(
        captureViewportHost(context.editor),
        APPEARANCE_ARTBOARD_CENTER,
        APPEARANCE_ZOOM_LADDER[0]
      )
    );
    await context.waitForFrames(4);
  },
  run: async ({ editor, options, recordMetric, waitForFrame }) => {
    const host = captureViewportHost(editor);
    const stops = [
      ...APPEARANCE_ZOOM_LADDER.slice(1),
      ...APPEARANCE_ZOOM_LADDER.slice(0, -1).reverse(),
    ];

    for (const zoom of stops) {
      const startedAt = performance.now();

      editor.viewport.moveTo(
        getCameraCenteredOn(host, APPEARANCE_ARTBOARD_CENTER, zoom)
      );
      await waitForFrame();
      await waitForFrame();
      recordMetric("zoomStop.settleMs", performance.now() - startedAt);

      for (let index = 2; index < options.frames; index += 1) {
        await waitForFrame();
      }
    }
  },
  usesScratchDocument: true,
});

export const createVariantBenchmarks = (variant: AppearanceViewportVariant) => {
  return [
    createPinchBenchmark(variant),
    createPanBenchmark(variant),
    createZoomStopsBenchmark(variant),
  ];
};
