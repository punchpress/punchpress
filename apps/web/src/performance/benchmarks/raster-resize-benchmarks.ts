import { incrementPerfCounter, PERF_COUNTERS } from "@punchpress/engine";
import type { PerformanceBenchmarkDefinition } from "../performance-benchmark-types";
import {
  createBenchmarkDocument,
  createOpaquePixelSource,
  EXPLORATORY_PLANE_SIZE,
  runRasterStrokeCase,
  TARGET_HEIGHT,
  TARGET_ID,
  TARGET_WIDTH,
} from "./raster-canvas2d-benchmark-helpers";

export const rasterResizeBenchmark: PerformanceBenchmarkDefinition = {
  defaultOptions: {
    frames: 1,
    nodeCount: 1,
    stepX: 0,
    stepY: 0,
    warmupFrames: 4,
  },
  description:
    "Resizes one resident 4500×5400 Raster to 3600×4320, gates synchronous pointer-release scheduling below 50 ms, and records the 97.2 MB resident plus 62.208 MB transient RGBA planes.",
  id: "raster-resize",
  label: "Raster Resize",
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
  run: async ({ editor, waitForFrames }) => {
    const frame = editor.nodes.getTransformFrame(TARGET_ID);

    if (!frame?.bounds) {
      throw new Error("Expected the Raster resize transform frame");
    }

    const session = editor.selection.transform.beginResize({
      anchorCanvas: {
        x: frame.bounds.minX,
        y: frame.bounds.minY,
      },
      direction: [1, 1],
      nodeId: TARGET_ID,
    });

    editor.selection.transform.updateResize(session, { scale: 0.8 });
    incrementPerfCounter(
      PERF_COUNTERS.rasterResizeResidentBytes,
      TARGET_WIDTH * TARGET_HEIGHT * 4
    );
    incrementPerfCounter(
      PERF_COUNTERS.rasterResizeTransientBytes,
      3600 * 4320 * 4
    );
    const pointerReleaseStartedAt = performance.now();
    const completion = editor.selection.transform.commitResize(session);
    const pointerReleaseDurationMs =
      performance.now() - pointerReleaseStartedAt;

    if (pointerReleaseDurationMs >= 50) {
      throw new Error(
        `Raster pointer release blocked for ${pointerReleaseDurationMs.toFixed(2)} ms`
      );
    }

    await completion;
    await waitForFrames(2);

    const presentation = editor.rasterSurface?.getPresentation?.(TARGET_ID);

    if (
      presentation?.canvas.width !== 3600 ||
      presentation.canvas.height !== 4320
    ) {
      throw new Error("Raster resize did not publish the target pixel plane");
    }
  },
  usesScratchDocument: true,
};

export const rasterLargestSupportedPlaneBenchmark: PerformanceBenchmarkDefinition =
  {
    defaultOptions: {
      frames: 30,
      nodeCount: 1,
      stepX: 0,
      stepY: 0,
      warmupFrames: 4,
    },
    description:
      "Exploratory first-dab, held-stroke, release, encode, and export case on a 10000×10000 resident Raster at the current 100M-pixel area cap; not a product size promise.",
    id: "raster-largest-supported-plane-exploratory",
    label: "Raster Largest Supported Plane — Exploratory",
    setup: async ({ editor, waitForFrames }) => {
      const src = createOpaquePixelSource();

      editor.document.load(
        createBenchmarkDocument(
          src,
          EXPLORATORY_PLANE_SIZE,
          EXPLORATORY_PLANE_SIZE
        )
      );
      await editor.rasterSurface?.ensureSurface?.({
        height: EXPLORATORY_PLANE_SIZE,
        id: TARGET_ID,
        src,
        width: EXPLORATORY_PLANE_SIZE,
      });
      editor.selection.select(TARGET_ID);
      await waitForFrames(2);
    },
    run: async (context) => {
      await runRasterStrokeCase(context, {
        counter: PERF_COUNTERS.rasterBenchmarkCommonHardRound,
        end: { x: 5600, y: 5200 },
        operation: "brush",
        size: 106,
        start: { x: 4400, y: 4800 },
        zoom: 0.12,
      });
      await context.editor.document.serializeAsync();
      await context.editor.document.export();
    },
    usesScratchDocument: true,
  };
