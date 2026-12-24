import type { RasterDirtyRegion } from "@punchpress/engine";
import {
  type Canvas2dRasterCapabilities,
  requireCanvas2dContext,
} from "./canvas2d-raster-capabilities";

export interface Canvas2dRasterPatch {
  canvas: HTMLCanvasElement;
  region: RasterDirtyRegion;
}

export const createStrokePatch = (
  context: CanvasRenderingContext2D,
  {
    after,
    before,
  }: { after: Canvas2dRasterPatch; before: Canvas2dRasterPatch },
  notifyPresentationChanged: () => void,
  onPixelsMutated: (region: RasterDirtyRegion) => void
) => ({
  redo: () => {
    applyRasterPatches(context, [after]);
    onPixelsMutated(after.region);
    notifyPresentationChanged();
  },
  undo: () => {
    applyRasterPatches(context, [before]);
    onPixelsMutated(after.region);
    notifyPresentationChanged();
  },
});

export const captureRasterPatch = ({
  capabilities,
  region,
  source,
}: {
  capabilities: Canvas2dRasterCapabilities;
  region: RasterDirtyRegion;
  source: HTMLCanvasElement;
}): Canvas2dRasterPatch => {
  const canvas = capabilities.createCanvas(region.width, region.height);
  const context = requireCanvas2dContext(canvas);

  context.drawImage(
    source,
    region.x,
    region.y,
    region.width,
    region.height,
    0,
    0,
    region.width,
    region.height
  );

  return { canvas, region };
};

export const applyRasterPatches = (
  context: CanvasRenderingContext2D,
  patches: readonly Canvas2dRasterPatch[]
) => {
  for (const patch of patches) {
    context.clearRect(
      patch.region.x,
      patch.region.y,
      patch.region.width,
      patch.region.height
    );
    context.drawImage(patch.canvas, patch.region.x, patch.region.y);
  }
};

export const createCombinedBeforePatch = ({
  capabilities,
  dirtyRegion,
  patches,
}: {
  capabilities: Canvas2dRasterCapabilities;
  dirtyRegion: RasterDirtyRegion | null;
  patches: readonly Canvas2dRasterPatch[];
}) => {
  if (!dirtyRegion) {
    return null;
  }

  const combined = {
    canvas: capabilities.createCanvas(dirtyRegion.width, dirtyRegion.height),
    region: dirtyRegion,
  };
  const context = requireCanvas2dContext(combined.canvas);

  for (const patch of patches) {
    const x = patch.region.x - dirtyRegion.x;
    const y = patch.region.y - dirtyRegion.y;

    context.drawImage(patch.canvas, x, y);
  }

  return combined;
};

// WARNING: Copying from a canvas that keeps changing can make the browser snapshot all of it. Save strips ahead of the stroke, not per dab (2026-12).
export const growRollbackBounds = (
  previous: RasterDirtyRegion | null,
  dirty: RasterDirtyRegion,
  canvas: HTMLCanvasElement
): RasterDirtyRegion => {
  if (!previous) return dirty;

  const [x, width] = growInterval(
    [previous.x, previous.width],
    [dirty.x, dirty.width],
    canvas.width
  );
  const [y, height] = growInterval(
    [previous.y, previous.height],
    [dirty.y, dirty.height],
    canvas.height
  );
  return { x, y, width, height };
};

const growInterval = (
  [start, length]: [number, number],
  [next, size]: [number, number],
  limit: number
) => {
  const end = start + length;
  const extra = Math.ceil(length / 2);
  const low = next < start ? Math.max(0, Math.min(next, start - extra)) : start;
  const high =
    next + size > end
      ? Math.min(limit, Math.max(next + size, end + extra))
      : end;
  return [low, high - low] as const;
};

export const subtractContainedRect = (
  outer: RasterDirtyRegion,
  inner: RasterDirtyRegion | null
): RasterDirtyRegion[] => {
  if (!inner) {
    return [outer];
  }

  const outerMaxX = outer.x + outer.width;
  const outerMaxY = outer.y + outer.height;
  const innerMaxX = inner.x + inner.width;
  const innerMaxY = inner.y + inner.height;
  const regions = [
    { height: inner.y - outer.y, width: outer.width, x: outer.x, y: outer.y },
    {
      height: outerMaxY - innerMaxY,
      width: outer.width,
      x: outer.x,
      y: innerMaxY,
    },
    {
      height: inner.height,
      width: inner.x - outer.x,
      x: outer.x,
      y: inner.y,
    },
    {
      height: inner.height,
      width: outerMaxX - innerMaxX,
      x: innerMaxX,
      y: inner.y,
    },
  ];

  return regions.filter(({ height, width }) => height > 0 && width > 0);
};

export const unionRects = (
  first: RasterDirtyRegion | null,
  second: RasterDirtyRegion
): RasterDirtyRegion => {
  if (!first) {
    return second;
  }

  const x = Math.min(first.x, second.x);
  const y = Math.min(first.y, second.y);
  const maxX = Math.max(first.x + first.width, second.x + second.width);
  const maxY = Math.max(first.y + first.height, second.y + second.height);

  return {
    height: maxY - y,
    width: maxX - x,
    x,
    y,
  };
};
