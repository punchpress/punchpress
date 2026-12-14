import { PERF_COUNTERS } from "@punchpress/engine";
import type { PerformanceBenchmarkDefinition } from "../performance-benchmark-types";
import {
  assertExactPixelMatchesSource,
  assertHighZoomPresentation,
  createHighZoomBenchmarkDocument,
  createHighZoomBrushBenchmarkDocument,
  createOpaquePixelSource,
  getExactVisibleSourceBounds,
  runRasterStrokeCase,
  setBenchmarkViewport,
  TARGET_HEIGHT,
  TARGET_ID,
  TARGET_WIDTH,
} from "./raster-canvas2d-benchmark-helpers";

export const rasterHighZoomBenchmark: PerformanceBenchmarkDefinition = {
  defaultOptions: {
    frames: 60,
    nodeCount: 2,
    stepX: 0.125,
    stepY: 0.125,
    warmupFrames: 8,
  },
  description:
    "Pans a production 4500×5400 Frame and resident Raster at 12,800% with exact samples and its pixel grid visible.",
  id: "raster-high-zoom",
  label: "Raster High Zoom",
  setup: async ({ editor, waitForFrames }) => {
    const src = createOpaquePixelSource();

    editor.document.load(createHighZoomBenchmarkDocument(src));
    await editor.rasterSurface?.ensureSurface?.({
      height: TARGET_HEIGHT,
      id: TARGET_ID,
      src,
      width: TARGET_WIDTH,
    });
    editor.selection.select(TARGET_ID);
    setBenchmarkViewport(editor, {
      x: TARGET_WIDTH / 2,
      y: TARGET_HEIGHT / 2,
      zoom: 128,
    });
    await waitForFrames(8);
  },
  run: async ({ editor, options, waitForFrame, waitForFrames }) => {
    setBenchmarkViewport(editor, {
      x: TARGET_WIDTH / 2,
      y: TARGET_HEIGHT / 2,
      zoom: 128,
    });
    await waitForFrames(2);
    assertHighZoomPresentation(editor);
    editor.viewport.setInteracting(true);

    try {
      for (let index = 0; index < options.frames; index += 1) {
        const progress = index / Math.max(1, options.frames - 1);
        const phase = progress * Math.PI * 2;

        setBenchmarkViewport(editor, {
          x: TARGET_WIDTH / 2 + Math.cos(phase) * options.stepX,
          y: TARGET_HEIGHT / 2 + Math.sin(phase) * options.stepY,
          zoom: 128,
        });
        await waitForFrame();
      }
    } finally {
      editor.viewport.setInteracting(false);
    }

    assertHighZoomPresentation(editor);
  },
  usesScratchDocument: true,
};

export const rasterHighZoomBrushBenchmark: PerformanceBenchmarkDefinition = {
  defaultOptions: {
    frames: 120,
    nodeCount: 1,
    stepX: 0,
    stepY: 0,
    warmupFrames: 8,
  },
  description:
    "Draws a continuous 24 px Hard Round curve on a resident 720×720 Raster at 1,097% with exact samples and its pixel grid visible.",
  id: "raster-high-zoom-brush",
  label: "Raster High Zoom Brush",
  setup: async ({ editor, waitForFrames }) => {
    const src = createOpaquePixelSource();

    editor.document.load(createHighZoomBrushBenchmarkDocument(src));
    await editor.rasterSurface?.ensureSurface?.({
      height: 720,
      id: TARGET_ID,
      src,
      width: 720,
    });
    editor.selection.select(TARGET_ID);
    setBenchmarkViewport(editor, {
      x: 360,
      y: 360,
      zoom: 10.97,
    });
    await waitForFrames(8);
  },
  run: async (context) => {
    setBenchmarkViewport(context.editor, {
      x: 360,
      y: 360,
      zoom: 10.97,
    });
    await context.waitForFrames(2);
    const visible = getExactVisibleSourceBounds();
    const center = {
      x: visible.x + visible.width / 2,
      y: visible.y + visible.height / 2,
    };
    const radius = Math.min(visible.width, visible.height) / 4;
    const end = { x: center.x - radius, y: center.y };

    await runRasterStrokeCase(context, {
      assertBeforeComplete: async () => {
        await context.waitForFrames(2);
        assertExactPixelMatchesSource({
          localX: Math.floor(end.x),
          localY: Math.floor(end.y),
        });
      },
      counter: PERF_COUNTERS.rasterBenchmarkPixelZoom,
      end,
      operation: "brush",
      pointAtProgress: (progress) => {
        const phase = progress * Math.PI * 3;

        return {
          x: center.x + Math.cos(phase) * radius,
          y: center.y + Math.sin(phase) * radius,
        };
      },
      preserveViewport: true,
      size: 24,
      start: { x: center.x + radius, y: center.y },
      zoom: 10.97,
    });
  },
  usesScratchDocument: true,
};
