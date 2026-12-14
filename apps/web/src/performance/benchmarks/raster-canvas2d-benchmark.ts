import { PERF_COUNTERS } from "@punchpress/engine";
import type { PerformanceBenchmarkDefinition } from "../performance-benchmark-types";
import {
  createBenchmarkDocument,
  createOpaquePixelSource,
  runRasterStrokeCase,
  TARGET_HEIGHT,
  TARGET_ID,
  TARGET_WIDTH,
} from "./raster-canvas2d-benchmark-helpers";

export {
  rasterHighZoomBenchmark,
  rasterHighZoomBrushBenchmark,
} from "./raster-high-zoom-benchmarks";
export {
  rasterLargestSupportedPlaneBenchmark,
  rasterResizeBenchmark,
} from "./raster-resize-benchmarks";

export const rasterCanvas2dBenchmark: PerformanceBenchmarkDefinition = {
  defaultOptions: {
    frames: 60,
    nodeCount: 1,
    stepX: 0,
    stepY: 0,
    warmupFrames: 8,
  },
  description:
    "Paints a resident 4500×5400 Raster at pixel zoom, typical zoom, and extreme zoom-out, then runs a large Eraser stroke.",
  id: "raster-canvas2d-strokes",
  label: "Raster Canvas2D Strokes",
  setup: async ({ editor, waitForFrames }) => {
    const src = createOpaquePixelSource();

    editor.document.load(createBenchmarkDocument(src));
    await editor.rasterSurface?.ensureSurface?.({
      height: TARGET_HEIGHT,
      id: TARGET_ID,
      src,
      width: TARGET_WIDTH,
    });
    editor.selection.select(TARGET_ID);
    await waitForFrames(2);
  },
  run: async (context) => {
    await runRasterStrokeCase(context, {
      counter: PERF_COUNTERS.rasterBenchmarkPixelZoom,
      end: { x: 80, y: 80 },
      operation: "brush",
      size: 1,
      start: { x: 20, y: 20 },
      zoom: 16,
    });
    await runRasterStrokeCase(context, {
      counter: PERF_COUNTERS.rasterBenchmarkCommonHardRound,
      end: { x: 1200, y: 900 },
      operation: "brush",
      size: 24,
      start: { x: 300, y: 300 },
      zoom: 1,
    });
    await runRasterStrokeCase(context, {
      counter: PERF_COUNTERS.rasterBenchmarkLargeEraser,
      end: { x: 1800, y: 1800 },
      operation: "eraser",
      size: 500,
      start: { x: 600, y: 900 },
      zoom: 1,
    });
    await runRasterStrokeCase(context, {
      counter: PERF_COUNTERS.rasterBenchmarkExtremeZoomOut,
      end: { x: TARGET_WIDTH - 12, y: TARGET_HEIGHT - 12 },
      operation: "brush",
      size: 24,
      start: { x: 12, y: 12 },
      zoom: 0.04,
    });
    await context.editor.document.serializeAsync();
    await context.editor.document.export();
  },
  usesScratchDocument: true,
};

export const rasterCanvas2dExtremeDiagonalBenchmark: PerformanceBenchmarkDefinition =
  {
    defaultOptions: {
      frames: 60,
      nodeCount: 1,
      stepX: 0,
      stepY: 0,
      warmupFrames: 8,
    },
    description:
      "Paints a full-target diagonal across a resident 4500×5400 Raster at 4% zoom for trace capture.",
    id: "raster-canvas2d-extreme-diagonal",
    label: "Raster Canvas2D Extreme Diagonal",
    setup: async ({ editor, waitForFrames }) => {
      const src = createOpaquePixelSource();

      editor.document.load(createBenchmarkDocument(src));
      await editor.rasterSurface?.ensureSurface?.({
        height: TARGET_HEIGHT,
        id: TARGET_ID,
        src,
        width: TARGET_WIDTH,
      });
      editor.selection.select(TARGET_ID);
      await waitForFrames(2);
    },
    run: async (context) => {
      await runRasterStrokeCase(context, {
        counter: PERF_COUNTERS.rasterBenchmarkExtremeZoomOut,
        end: { x: TARGET_WIDTH - 12, y: TARGET_HEIGHT - 12 },
        operation: "brush",
        size: 24,
        start: { x: 12, y: 12 },
        zoom: 0.04,
      });
    },
    usesScratchDocument: true,
  };

export const rasterCanvas2dSquareBenchmark: PerformanceBenchmarkDefinition = {
  defaultOptions: {
    frames: 60,
    nodeCount: 1,
    stepX: 0,
    stepY: 0,
    warmupFrames: 8,
  },
  description:
    "Measures first Dab, held-stroke p95, edge re-entry, release, activation/decode, save, export, and memory on a resident 5000×5000 Raster at normal, 15%, and high pixel zoom.",
  id: "raster-canvas2d-square",
  label: "Raster Canvas2D Square",
  setup: async ({ editor, waitForFrames }) => {
    const src = createOpaquePixelSource();

    editor.document.load(createBenchmarkDocument(src, 5000, 5000));
    await editor.rasterSurface?.ensureSurface?.({
      height: 5000,
      id: TARGET_ID,
      src,
      width: 5000,
    });
    editor.selection.select(TARGET_ID);
    await waitForFrames(2);
  },
  run: async (context) => {
    await runRasterStrokeCase(context, {
      counter: PERF_COUNTERS.rasterBenchmarkCommonHardRound,
      end: { x: 4200, y: 2600 },
      operation: "brush",
      size: 106,
      start: { x: 800, y: 2400 },
      zoom: 1,
    });
    await runRasterStrokeCase(context, {
      counter: PERF_COUNTERS.rasterBenchmarkExtremeZoomOut,
      end: { x: 4950, y: 3400 },
      operation: "brush",
      pointAtProgress: (progress) => {
        const points = [
          { x: 50, y: 1600 },
          { x: -500, y: 2000 },
          { x: 5500, y: 2800 },
          { x: 4950, y: 3400 },
        ];
        const segmentProgress = progress * (points.length - 1);
        const index = Math.min(points.length - 2, Math.floor(segmentProgress));
        const local = segmentProgress - index;

        return {
          x: points[index].x + (points[index + 1].x - points[index].x) * local,
          y: points[index].y + (points[index + 1].y - points[index].y) * local,
        };
      },
      size: 106,
      start: { x: 50, y: 1600 },
      zoom: 0.15,
    });
    await runRasterStrokeCase(context, {
      counter: PERF_COUNTERS.rasterBenchmarkPixelZoom,
      end: { x: 120, y: 100 },
      operation: "brush",
      size: 4,
      start: { x: 40, y: 40 },
      zoom: 16,
    });
    await context.editor.document.serializeAsync();
    await context.editor.document.export();
  },
  usesScratchDocument: true,
};
