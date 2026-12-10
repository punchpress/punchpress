import {
  invertMatrix,
  multiplyMatrix,
  type RasterMatrix,
  type RasterPlaneMask,
  type RasterRect,
  type RasterSurfaceResolver,
} from "@punchpress/engine";
import {
  type Canvas2dRasterCapabilities,
  requireCanvas2dContext,
} from "./canvas2d-raster-capabilities";
import {
  type Canvas2dRasterPresentation,
  getCanvas2dRasterDisplay,
} from "./canvas2d-raster-display";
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
    | "applyPlaneMask"
    | "encodeMaskPng"
    | "extractPlanePixels"
    | "readPlanePixels"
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
}: {
  capabilities: Canvas2dRasterCapabilities;
  getRecord: (targetId: string) => ResidentRecord | undefined;
  notifyPresentation: (targetId: string) => void;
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
      const presentation = (records[index] as ResidentRecord).presentation;
      const surfaceToPlane = invertMatrix(
        getPlaneToPixels(presentation, layer.planeToSurface)
      );

      if (!surfaceToPlane) {
        return;
      }

      context.setTransform(1, 0, 0, 1, -rect.x, -rect.y);
      context.transform(...toArgs(surfaceToPlane));
      context.globalAlpha = layer.opacity;
      context.drawImage(presentation.canvas, 0, 0);
    });

    const image = context.getImageData(0, 0, rect.width, rect.height);

    return { data: image.data, height: rect.height, width: rect.width };
  };

  return {
    applyPlaneMask: ({ mask, operation, planeToSurface, targetId }) => {
      const record = getIdleRecord(targetId);

      if (!record) {
        return null;
      }

      const { canvas } = record.presentation;
      const planeToPixels = getPlaneToPixels(
        record.presentation,
        planeToSurface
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
      context.setTransform(...toArgs(planeToPixels));
      if (operation === "clear") {
        context.globalCompositeOperation = "destination-out";
      } else {
        context.globalAlpha = operation.opacity;
      }
      context.drawImage(maskCanvas, mask.rect.x, mask.rect.y);
      context.restore();

      const after = captureRasterPatch({
        capabilities,
        region,
        source: canvas,
      });
      const apply = (patch) => {
        applyRasterPatches(context, [patch]);
        notifyPresentation(targetId);
      };

      notifyPresentation(targetId);
      return { redo: () => apply(after), undo: () => apply(before) };
    },
    encodeMaskPng: (mask) => {
      const canvas = capabilities.createCanvas(
        mask.planeWidth,
        mask.planeHeight
      );
      const context = requireCanvas2dContext(canvas);
      const image = context.createImageData(mask.planeWidth, mask.planeHeight);

      for (let index = 0; index < image.data.length; index += 4) {
        image.data[index + 3] = 255;
      }

      forEachMaskPixel(mask, (x, y, value) => {
        const offset = (y * mask.planeWidth + x) * 4;

        image.data[offset] = value;
        image.data[offset + 1] = value;
        image.data[offset + 2] = value;
      });
      context.putImageData(image, 0, 0);
      return toBlob(canvas);
    },
    extractPlanePixels: async ({ mask, planeToSurface, targetId }) => {
      const pixels = readPlanePixels({
        layers: [{ opacity: 1, planeToSurface, targetId }],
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

// Plane px -> surface-local units -> resident canvas px.
const getPlaneToPixels = (
  presentation: Canvas2dRasterPresentation,
  planeToSurface: RasterMatrix
): RasterMatrix => {
  const display = getCanvas2dRasterDisplay(presentation);
  const scaleX = presentation.canvas.width / display.width;
  const scaleY = presentation.canvas.height / display.height;

  return multiplyMatrix(
    {
      a: scaleX,
      b: 0,
      c: 0,
      d: scaleY,
      e: -display.x * scaleX,
      f: -display.y * scaleY,
    },
    planeToSurface
  );
};

export const getPixelRegion = (
  matrix: RasterMatrix,
  rect: Readonly<RasterRect>,
  canvas: HTMLCanvasElement
) => {
  const corners = [
    [rect.x, rect.y],
    [rect.x + rect.width, rect.y],
    [rect.x, rect.y + rect.height],
    [rect.x + rect.width, rect.y + rect.height],
  ].map(([x, y]) => ({
    x: matrix.a * x + matrix.c * y + matrix.e,
    y: matrix.b * x + matrix.d * y + matrix.f,
  }));
  const x = Math.max(0, Math.floor(Math.min(...corners.map((p) => p.x))));
  const y = Math.max(0, Math.floor(Math.min(...corners.map((p) => p.y))));
  const right = Math.min(
    canvas.width,
    Math.ceil(Math.max(...corners.map((p) => p.x)))
  );
  const bottom = Math.min(
    canvas.height,
    Math.ceil(Math.max(...corners.map((p) => p.y)))
  );

  return right > x && bottom > y
    ? { height: bottom - y, width: right - x, x, y }
    : null;
};

// The mask as alpha, white for "clear" and the fill color otherwise.
export const createMaskCanvas = (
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

const forEachMaskPixel = (
  mask: RasterPlaneMask,
  visit: (x: number, y: number, value: number) => void
) => {
  const { rect } = mask;

  for (let row = 0; row < rect.height; row += 1) {
    for (let column = 0; column < rect.width; column += 1) {
      visit(
        rect.x + column,
        rect.y + row,
        mask.data[row * rect.width + column]
      );
    }
  }
};

const toBlob = (canvas: HTMLCanvasElement) =>
  new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) {
        resolve(blob);
      } else {
        reject(new Error("Could not encode the selection mask."));
      }
    }, "image/png");
  });

const toArgs = (m: RasterMatrix) =>
  [m.a, m.b, m.c, m.d, m.e, m.f] as [
    number,
    number,
    number,
    number,
    number,
    number,
  ];
