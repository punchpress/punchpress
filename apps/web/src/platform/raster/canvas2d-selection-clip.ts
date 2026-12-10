import {
  multiplyMatrix,
  type RasterDirtyRegion,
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

  const copyCanvas = () => {
    const copy = capabilities.createCanvas(roi.width, roi.height);

    requireCanvas2dContext(copy).drawImage(
      canvas,
      roi.x,
      roi.y,
      roi.width,
      roi.height,
      0,
      0,
      roi.width,
      roi.height
    );
    return copy;
  };
  // Opaque where unselected: (1 - coverage) as alpha.
  const unselected = capabilities.createCanvas(roi.width, roi.height);
  const unselectedContext = requireCanvas2dContext(unselected);

  unselectedContext.fillStyle = "#fff";
  unselectedContext.fillRect(0, 0, roi.width, roi.height);
  unselectedContext.globalCompositeOperation = "destination-out";
  unselectedContext.setTransform(
    planeToPixels.a,
    planeToPixels.b,
    planeToPixels.c,
    planeToPixels.d,
    planeToPixels.e - roi.x,
    planeToPixels.f - roi.y
  );
  unselectedContext.drawImage(
    createMaskCanvas(capabilities, selection.mask, "clear"),
    selection.mask.rect.x,
    selection.mask.rect.y
  );

  const layer = copyCanvas();
  const layerContext = requireCanvas2dContext(layer);
  const kept = copyCanvas();
  const keptContext = requireCanvas2dContext(kept);

  keptContext.globalCompositeOperation = "destination-in";
  keptContext.drawImage(unselected, 0, 0);

  const scratch = capabilities.createCanvas(roi.width, roi.height);
  const scratchContext = requireCanvas2dContext(scratch);
  const context = requireCanvas2dContext(canvas);

  return {
    paint: (region, painter) => {
      const area = intersect(region, roi);

      if (!area) {
        return;
      }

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
