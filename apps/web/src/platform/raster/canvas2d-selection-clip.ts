import {
  multiplyMatrix,
  type RasterDirtyRegion,
  type RasterMatrix,
  type RasterPlaneMask,
  type RasterStrokeContext,
} from "@punchpress/engine";
import { createMaskCanvas, getPixelRegion } from "./canvas2d-plane-pixels";
import {
  type Canvas2dRasterCapabilities,
  requireCanvas2dContext,
} from "./canvas2d-raster-capabilities";

/**
 * Brush and Eraser under a Pixel Selection. Dabs paint an unclipped copy
 * of the Canvas; each touched region then becomes
 * `painted * coverage + before * (1 - coverage)`, so unselected pixels keep
 * their exact bytes and feathered edges take partial paint.
 */
export interface Canvas2dSelectionClip {
  paint: (
    region: RasterDirtyRegion,
    painter: (context: CanvasRenderingContext2D) => void
  ) => void;
  /** Canvas px the selection can reach; null when it misses the Canvas. */
  region: RasterDirtyRegion | null;
}

export const createCanvas2dSelectionClip = ({
  canvas,
  capabilities,
  strokeContext,
}: {
  canvas: HTMLCanvasElement;
  capabilities: Canvas2dRasterCapabilities;
  strokeContext: Readonly<RasterStrokeContext>;
}): Canvas2dSelectionClip | null => {
  const { selection, target } = strokeContext;

  if (!selection) {
    return null;
  }

  const scaleX = target.pixelSize.width / target.bounds.width;
  const scaleY = target.pixelSize.height / target.bounds.height;
  const planeToPixels = multiplyMatrix(
    {
      a: scaleX,
      b: 0,
      c: 0,
      d: scaleY,
      e: -target.bounds.x * scaleX,
      f: -target.bounds.y * scaleY,
    },
    selection.planeToSurface
  );
  const roi = getPixelRegion(planeToPixels, selection.mask.rect, canvas);

  if (!roi) {
    return { paint: () => undefined, region: null };
  }

  if (coversCanvas(roi, canvas) && isFullySelected(selection.mask)) {
    return null;
  }

  const unselected = getUnselectedCanvas(
    capabilities,
    selection.mask,
    planeToPixels,
    roi
  );
  const layer = capabilities.createCanvas(roi.width, roi.height);
  const layerContext = requireCanvas2dContext(layer);
  const kept = capabilities.createCanvas(roi.width, roi.height);
  const keptContext = requireCanvas2dContext(kept);
  const scratch = capabilities.createCanvas(roi.width, roi.height);
  const scratchContext = requireCanvas2dContext(scratch);
  const context = requireCanvas2dContext(canvas);
  let ready: RasterDirtyRegion | null = null;

  // Copies the untouched Canvas into `layer` and its unselected share into
  // `kept`, only where a stroke reaches for the first time.
  const prepare = (area: RasterDirtyRegion) => {
    const next = ready ? union(ready, area) : area;

    for (const piece of subtract(next, ready)) {
      const x = piece.x - roi.x;
      const y = piece.y - roi.y;
      const { height, width } = piece;

      layerContext.drawImage(
        canvas,
        piece.x,
        piece.y,
        width,
        height,
        x,
        y,
        width,
        height
      );
      keptContext.globalCompositeOperation = "source-over";
      keptContext.drawImage(layer, x, y, width, height, x, y, width, height);
      keptContext.globalCompositeOperation = "destination-in";
      keptContext.drawImage(
        unselected,
        x,
        y,
        width,
        height,
        x,
        y,
        width,
        height
      );
    }
    ready = next;
  };

  return {
    paint: (region, painter) => {
      const area = intersect(region, roi);

      if (!area) {
        return;
      }

      prepare(area);
      layerContext.save();
      layerContext.setTransform(1, 0, 0, 1, -roi.x, -roi.y);
      painter(layerContext);
      layerContext.restore();

      const x = area.x - roi.x;
      const y = area.y - roi.y;
      const { height, width } = area;

      scratchContext.globalCompositeOperation = "copy";
      scratchContext.drawImage(layer, x, y, width, height, x, y, width, height);
      scratchContext.globalCompositeOperation = "destination-out";
      scratchContext.drawImage(
        unselected,
        x,
        y,
        width,
        height,
        x,
        y,
        width,
        height
      );

      context.save();
      context.setTransform(1, 0, 0, 1, 0, 0);
      context.clearRect(area.x, area.y, width, height);
      context.drawImage(
        kept,
        x,
        y,
        width,
        height,
        area.x,
        area.y,
        width,
        height
      );
      context.globalCompositeOperation = "lighter";
      context.drawImage(
        scratch,
        x,
        y,
        width,
        height,
        area.x,
        area.y,
        width,
        height
      );
      context.restore();
    },
    region: roi,
  };
};

// Strokes repeat under one selection, so the last mask's rasterized
// inverse is kept. One entry only: history holds many masks.
let lastUnselected: {
  canvas: HTMLCanvasElement;
  key: string;
  mask: RasterPlaneMask;
} | null = null;

// Opaque where unselected: (1 - coverage) as alpha, in Canvas px of `roi`.
const getUnselectedCanvas = (
  capabilities: Canvas2dRasterCapabilities,
  mask: RasterPlaneMask,
  planeToPixels: RasterMatrix,
  roi: RasterDirtyRegion
) => {
  const { a, b, c, d, e, f } = planeToPixels;
  const key = [a, b, c, d, e, f, roi.x, roi.y, roi.width, roi.height].join();

  if (lastUnselected?.mask === mask && lastUnselected.key === key) {
    return lastUnselected.canvas;
  }

  const canvas = capabilities.createCanvas(roi.width, roi.height);
  const context = requireCanvas2dContext(canvas);

  context.fillStyle = "#fff";
  context.fillRect(0, 0, roi.width, roi.height);
  context.globalCompositeOperation = "destination-out";
  context.setTransform(a, b, c, d, e - roi.x, f - roi.y);
  context.drawImage(
    createMaskCanvas(capabilities, mask, "clear"),
    mask.rect.x,
    mask.rect.y
  );
  lastUnselected = { canvas, key, mask };
  return canvas;
};

const coversCanvas = (roi: RasterDirtyRegion, canvas: HTMLCanvasElement) =>
  roi.x === 0 &&
  roi.y === 0 &&
  roi.width === canvas.width &&
  roi.height === canvas.height;

const fullySelected = new WeakMap<RasterPlaneMask, boolean>();

const isFullySelected = (mask: RasterPlaneMask) => {
  let full = fullySelected.get(mask);

  if (full === undefined) {
    const { data } = mask;
    let index = 0;

    while (index < data.length && data[index] === 255) {
      index += 1;
    }
    full = index === data.length;
    fullySelected.set(mask, full);
  }

  return full;
};

const union = (
  a: RasterDirtyRegion,
  b: RasterDirtyRegion
): RasterDirtyRegion => {
  const x = Math.min(a.x, b.x);
  const y = Math.min(a.y, b.y);

  return {
    height: Math.max(a.y + a.height, b.y + b.height) - y,
    width: Math.max(a.x + a.width, b.x + b.width) - x,
    x,
    y,
  };
};

// `outer` minus `inner`, where `inner` lies inside `outer`.
const subtract = (
  outer: RasterDirtyRegion,
  inner: RasterDirtyRegion | null
): RasterDirtyRegion[] => {
  if (!inner) {
    return [outer];
  }

  const innerRight = inner.x + inner.width;
  const innerBottom = inner.y + inner.height;

  return [
    { height: inner.y - outer.y, width: outer.width, x: outer.x, y: outer.y },
    {
      height: outer.y + outer.height - innerBottom,
      width: outer.width,
      x: outer.x,
      y: innerBottom,
    },
    { height: inner.height, width: inner.x - outer.x, x: outer.x, y: inner.y },
    {
      height: inner.height,
      width: outer.x + outer.width - innerRight,
      x: innerRight,
      y: inner.y,
    },
  ].filter(({ height, width }) => height > 0 && width > 0);
};

export const intersect = (
  a: RasterDirtyRegion,
  b: RasterDirtyRegion
): RasterDirtyRegion | null => {
  const x = Math.max(a.x, b.x);
  const y = Math.max(a.y, b.y);
  const right = Math.min(a.x + a.width, b.x + b.width);
  const bottom = Math.min(a.y + a.height, b.y + b.height);

  return right > x && bottom > y
    ? { height: bottom - y, width: right - x, x, y }
    : null;
};
