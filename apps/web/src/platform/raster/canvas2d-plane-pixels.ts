import {
  invertMatrix,
  multiplyMatrix,
  type RasterMatrix,
  type RasterPlaneMask,
  type RasterSurfaceResolver,
} from "@punchpress/engine";
import { getPixelRegion, getSurfaceToPixels } from "./canvas2d-pixel-rect";
import {
  type Canvas2dRasterCapabilities,
  requireCanvas2dContext,
} from "./canvas2d-raster-capabilities";
import type { Canvas2dRasterPresentation } from "./canvas2d-raster-display";
import {
  applyRasterPatches,
  type Canvas2dRasterSurface,
  captureRasterPatch,
} from "./canvas2d-raster-surface";

interface ResidentRecord {
  presentation: Canvas2dRasterPresentation;
  surface: Canvas2dRasterSurface;
}

type PlanePixelAccess = Required<
  Pick<
    RasterSurfaceResolver,
    "applyPlaneMask" | "extractPlanePixels" | "readPlanePixels"
  >
>;

/**
 * Masked pixel access in Selection Plane space over resident Canvases.
 * A target that is not resident, or has a stroke in flight, is refused.
 */
export const createCanvas2dPlanePixels = ({
  capabilities,
  getRecord,
  notifyPresentation,
  onPixelsMutated,
}: {
  capabilities: Canvas2dRasterCapabilities;
  getRecord: (targetId: string) => ResidentRecord | undefined;
  notifyPresentation: (targetId: string) => void;
  onPixelsMutated?: (targetId: string) => void;
}): PlanePixelAccess => {
  const getIdleRecord = (targetId: string) => {
    const record = getRecord(targetId);

    return record && record.surface.getUncommittedPatches().length === 0
      ? record
      : null;
  };

  const readPlanePixels: PlanePixelAccess["readPlanePixels"] = ({
    layers,
    rect,
  }) => {
    const records = layers.map((layer) => getIdleRecord(layer.targetId));

    if (records.some((record) => !record)) {
      return null;
    }

    const canvas = capabilities.createCanvas(rect.width, rect.height);
    const context = requireCanvas2dContext(canvas);

    layers.forEach((layer, index) => {
      const { canvas: source } = (records[index] as ResidentRecord)
        .presentation;
      const surfaceToPlane = invertMatrix(layer.planeToSurface);
      const pixelsToSurface = invertMatrix(
        getSurfaceToPixels(source, layer.bounds)
      );

      if (!(surfaceToPlane && pixelsToSurface)) {
        return;
      }

      const { height, width, x, y } = layer.visibleBounds;

      context.save();
      context.setTransform(1, 0, 0, 1, -rect.x, -rect.y);
      context.transform(...toArgs(surfaceToPlane));
      context.beginPath();
      context.rect(x, y, width, height);
      context.clip();
      context.transform(...toArgs(pixelsToSurface));
      context.globalAlpha = layer.opacity;
      context.drawImage(source, 0, 0);
      context.restore();
    });

    const image = context.getImageData(0, 0, rect.width, rect.height);

    return { data: image.data, height: rect.height, width: rect.width };
  };

  return {
    applyPlaneMask: ({ mask, operation, ...layer }) => {
      const { targetId } = layer;
      const record = getIdleRecord(targetId);

      if (!record) {
        return null;
      }

      const { canvas } = record.presentation;
      const surfaceToPixels = getSurfaceToPixels(canvas, layer.bounds);
      const planeToPixels = multiplyMatrix(
        surfaceToPixels,
        layer.planeToSurface
      );
      const region = getPixelRegion(planeToPixels, mask.rect, canvas);

      if (!region) {
        return null;
      }

      const context = requireCanvas2dContext(canvas);
      const before = captureRasterPatch({
        capabilities,
        region,
        source: canvas,
      });
      const maskCanvas = createMaskCanvas(capabilities, mask, operation);

      context.save();
      context.beginPath();
      context.rect(region.x, region.y, region.width, region.height);
      context.clip();
      if (operation === "clear") {
        // Delete and Cut reach only what the layer shows (and Cut copied);
        // pixels a crop hides survive. Fill may grow the layer, so it is not
        // clipped.
        const { height, width, x, y } = layer.visibleBounds;

        context.setTransform(...toArgs(surfaceToPixels));
        context.beginPath();
        context.rect(x, y, width, height);
        context.clip();
      }
      context.setTransform(...toArgs(planeToPixels));
      if (operation === "clear") {
        context.globalCompositeOperation = "destination-out";
      } else {
        context.globalAlpha = operation.opacity;
        if (operation.preserveTransparency) {
          context.globalCompositeOperation = "source-atop";
        }
      }
      context.drawImage(maskCanvas, mask.rect.x, mask.rect.y);
      context.restore();

      const after = captureRasterPatch({
        capabilities,
        region,
        source: canvas,
      });
      const apply = (patch: ReturnType<typeof captureRasterPatch>) => {
        applyRasterPatches(context, [patch]);
        onPixelsMutated?.(targetId);
        notifyPresentation(targetId);
      };

      onPixelsMutated?.(targetId);
      notifyPresentation(targetId);
      return { redo: () => apply(after), undo: () => apply(before) };
    },
    extractPlanePixels: async ({ mask, ...layer }) => {
      const pixels = readPlanePixels({
        layers: [{ ...layer, opacity: 1 }],
        plane: { height: mask.planeHeight, width: mask.planeWidth },
        rect: mask.rect,
      });

      if (!pixels) {
        return null;
      }

      for (let index = 0; index < mask.data.length; index += 1) {
        pixels.data[index * 4 + 3] =
          (pixels.data[index * 4 + 3] * mask.data[index]) / 255;
      }

      const canvas = capabilities.createCanvas(pixels.width, pixels.height);
      const context = requireCanvas2dContext(canvas);

      const image = context.createImageData(pixels.width, pixels.height);

      image.data.set(pixels.data);
      context.putImageData(image, 0, 0);
      return {
        rect: { ...mask.rect },
        src: await capabilities.encodeCanvas(canvas),
      };
    },
    readPlanePixels,
  };
};

// The mask as alpha, white for "clear" and the fill color otherwise.
const createMaskCanvas = (
  capabilities: Canvas2dRasterCapabilities,
  mask: RasterPlaneMask,
  operation: "clear" | { fill: string; opacity: number }
) => {
  const { height, width } = mask.rect;
  const canvas = capabilities.createCanvas(width, height);
  const context = requireCanvas2dContext(canvas);
  const image = context.createImageData(width, height);

  // White RGBA words with coverage as alpha (little-endian byte order).
  const pixels = new Uint32Array(image.data.buffer);

  for (let index = 0; index < mask.data.length; index += 1) {
    pixels[index] = mask.data[index] * 0x1_00_00_00 + 0xff_ff_ff;
  }

  context.putImageData(image, 0, 0);

  if (operation !== "clear") {
    context.globalCompositeOperation = "source-in";
    context.fillStyle = operation.fill;
    context.fillRect(0, 0, width, height);
  }

  return canvas;
};

const toArgs = (m: RasterMatrix) =>
  [m.a, m.b, m.c, m.d, m.e, m.f] as [
    number,
    number,
    number,
    number,
    number,
    number,
  ];
