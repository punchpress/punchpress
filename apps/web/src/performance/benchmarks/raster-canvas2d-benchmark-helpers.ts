import { incrementPerfCounter } from "@punchpress/engine";
import { createPunchFileFromNodes } from "@punchpress/punch-schema";
import type { PerformanceBenchmarkContext } from "../performance-benchmark-types";

export const TARGET_ID = "raster-canvas2d-benchmark";
export const TARGET_WIDTH = 4500;
export const TARGET_HEIGHT = 5400;
export const EXPLORATORY_PLANE_SIZE = 10_000;

export const setBenchmarkViewport = (
  editor: PerformanceBenchmarkContext["editor"],
  viewport: { x: number; y: number; zoom: number }
) => {
  editor.viewport.moveTo(viewport);
};

export const assertHighZoomPresentation = (
  editor: PerformanceBenchmarkContext["editor"]
) => {
  const grid = document.querySelector('[data-pixel-grid-kind="frame"]');
  const raster = document.querySelector(
    `[data-node-id="${TARGET_ID}"] [data-raster-sampling="exact"]`
  );
  const preview = document.querySelector(
    `[data-node-id="${TARGET_ID}"] [data-raster-preview-active="true"]`
  );

  if (!(grid && raster && !preview)) {
    throw new Error(
      [
        "High-zoom Raster presentation was not exact and grid-aligned",
        `grid=${Boolean(grid)}`,
        `raster=${Boolean(raster)}`,
        `preview=${Boolean(preview)}`,
        `sampling=${document.querySelector(`[data-node-id="${TARGET_ID}"] [data-raster-sampling]`)?.getAttribute("data-raster-sampling") || "missing"}`,
        `editorZoom=${editor.viewport.zoom}`,
        `storeZoom=${editor.getState().viewport.zoom}`,
      ].join(" ")
    );
  }
};

export const runRasterStrokeCase = async (
  { editor, options, waitForFrame, waitForFrames }: PerformanceBenchmarkContext,
  {
    assertBeforeComplete,
    counter,
    end,
    operation,
    pointAtProgress,
    preserveViewport = false,
    size,
    start,
    zoom,
  }: {
    assertBeforeComplete?: () => Promise<void> | void;
    counter: string;
    end: { x: number; y: number };
    operation: "brush" | "eraser";
    pointAtProgress?: (progress: number) => { x: number; y: number };
    preserveViewport?: boolean;
    size: number;
    start: { x: number; y: number };
    zoom: number;
  }
) => {
  if (!preserveViewport) {
    editor.viewport.moveTo({ x: 0, y: 0, zoom });
  }
  editor.tools.setActive(operation);
  editor.tools.setBrushSettings(
    {
      hardness: 1,
      opacity: 1,
      size,
      spacing: 0,
    },
    operation
  );
  await waitForFrames(2);

  const node = editor.nodes.get(TARGET_ID);
  if (!node) {
    throw new Error(`Unable to find target node ${TARGET_ID}`);
  }
  const session = editor.tools.current.onNodePointerDown({
    node,
    point: start,
  }) as {
    complete: (info: { point: { x: number; y: number } }) => unknown;
    update: (info: { point: { x: number; y: number } }) => void;
  } | null;

  if (!session) {
    throw new Error(`Unable to start ${operation} Canvas2D Raster benchmark`);
  }

  incrementPerfCounter(counter);

  for (let index = 1; index <= options.frames; index += 1) {
    await waitForFrame();
    const progress = index / options.frames;

    session.update({
      point: pointAtProgress?.(progress) ?? {
        x: start.x + (end.x - start.x) * progress,
        y: start.y + (end.y - start.y) * progress,
      },
    });
  }

  await assertBeforeComplete?.();
  await session.complete({ point: end });
  await waitForFrames(2);
};

export const getExactVisibleSourceBounds = () => {
  const exact = document.querySelector<HTMLCanvasElement>(
    `[data-node-id="${TARGET_ID}"] canvas[data-raster-exact-backing="true"]`
  );

  if (!exact) {
    const node = document.querySelector(`[data-node-id="${TARGET_ID}"]`);
    const debugEditor = window.__PUNCHPRESS_EDITOR__;

    throw new Error(
      `Expected exact Raster canvas: node=${Boolean(node)} sampling=${node?.querySelector("[data-raster-sampling]")?.getAttribute("data-raster-sampling") || "missing"} resident=${Boolean(node?.querySelector("[data-raster-source-canvas]"))} zoom=${debugEditor?.viewport.zoom} storeZoom=${debugEditor?.getState().viewport.zoom}`
    );
  }

  return {
    height: Number(exact.dataset.rasterNativeSourceHeight),
    width: Number(exact.dataset.rasterNativeSourceWidth),
    x: Number(exact.dataset.rasterNativeSourceX),
    y: Number(exact.dataset.rasterNativeSourceY),
  };
};

export const assertExactPixelMatchesSource = ({
  localX,
  localY,
}: {
  localX: number;
  localY: number;
}) => {
  const source = document.querySelector<HTMLCanvasElement>(
    `[data-node-id="${TARGET_ID}"] canvas[data-raster-source-canvas="true"]`
  );
  const exact = document.querySelector<HTMLCanvasElement>(
    `[data-node-id="${TARGET_ID}"] canvas[data-raster-exact-backing="true"]`
  );
  const sourceContext = source?.getContext("2d");
  const exactContext = exact?.getContext("2d");

  if (!(source && exact && sourceContext && exactContext)) {
    throw new Error("Expected resident and exact Raster canvases");
  }

  const sourceX = Number(exact.dataset.rasterNativeSourceX);
  const sourceY = Number(exact.dataset.rasterNativeSourceY);
  const sourceWidth = Number(exact.dataset.rasterNativeSourceWidth);
  const sourceHeight = Number(exact.dataset.rasterNativeSourceHeight);
  const destinationX = Number(exact.dataset.rasterNativeDestinationX);
  const destinationY = Number(exact.dataset.rasterNativeDestinationY);
  const destinationWidth = Number(exact.dataset.rasterNativeDestinationWidth);
  const destinationHeight = Number(exact.dataset.rasterNativeDestinationHeight);
  const exactX = Math.floor(
    destinationX + ((localX - sourceX) / sourceWidth) * destinationWidth
  );
  const exactY = Math.floor(
    destinationY + ((localY - sourceY) / sourceHeight) * destinationHeight
  );
  const sourcePixel = sourceContext.getImageData(localX, localY, 1, 1).data;
  const exactPixel = exactContext.getImageData(exactX, exactY, 1, 1).data;

  if (sourcePixel.some((channel, index) => channel !== exactPixel[index])) {
    throw new Error(
      `High-zoom Brush presentation lagged its resident surface: source=${[...sourcePixel].join(",")} exact=${[...exactPixel].join(",")}`
    );
  }
};

export const createOpaquePixelSource = () => {
  const canvas = document.createElement("canvas");

  canvas.width = 1;
  canvas.height = 1;

  const context = canvas.getContext("2d");

  if (!context) {
    throw new Error("Canvas2D is unavailable for the Raster benchmark fixture");
  }

  context.fillStyle = "#FFFFFF";
  context.fillRect(0, 0, 1, 1);
  return canvas.toDataURL("image/png");
};

export const createBenchmarkDocument = (
  src: string,
  width = TARGET_WIDTH,
  height = TARGET_HEIGHT
) =>
  createPunchFileFromNodes([
    {
      assetId: "asset-raster-canvas2d-benchmark",
      height,
      id: TARGET_ID,
      mimeType: "image/png",
      name: "Raster Canvas2D Benchmark",
      opacity: 1,
      parentId: "root",
      src,
      transform: { rotation: 0, scaleX: 1, scaleY: 1, x: 0, y: 0 },
      type: "image",
      visible: true,
      width,
    },
  ]);

export const createHighZoomBenchmarkDocument = (src: string) =>
  createPunchFileFromNodes([
    {
      background: "#ffffff",
      height: TARGET_HEIGHT,
      id: "raster-high-zoom-frame",
      locked: false,
      name: "Raster High Zoom Frame",
      opacity: 1,
      parentId: "root",
      transform: { rotation: 0, scaleX: 1, scaleY: 1, x: 0, y: 0 },
      type: "artboard",
      visible: true,
      width: TARGET_WIDTH,
    },
    {
      assetId: "asset-raster-high-zoom",
      height: TARGET_HEIGHT,
      id: TARGET_ID,
      mimeType: "image/png",
      name: "Raster High Zoom",
      opacity: 1,
      parentId: "raster-high-zoom-frame",
      src,
      transform: { rotation: 0, scaleX: 1, scaleY: 1, x: 0, y: 0 },
      type: "image",
      visible: true,
      width: TARGET_WIDTH,
    },
  ]);

export const createHighZoomBrushBenchmarkDocument = (src: string) =>
  createPunchFileFromNodes([
    {
      assetId: "asset-raster-high-zoom-brush",
      height: 720,
      id: TARGET_ID,
      mimeType: "image/png",
      name: "Raster High Zoom Brush",
      opacity: 1,
      parentId: "root",
      src,
      transform: { rotation: 0, scaleX: 1, scaleY: 1, x: 0, y: 0 },
      type: "image",
      visible: true,
      width: 720,
    },
  ]);
