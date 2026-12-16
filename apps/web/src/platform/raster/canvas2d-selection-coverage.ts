import {
  invertMatrix,
  type RasterDirtyRegion,
  type RasterMatrix,
  type RasterPlaneMask,
} from "@punchpress/engine";
import { intersect, mapRect } from "./canvas2d-pixel-rect";
import {
  type Canvas2dRasterCapabilities,
  requireCanvas2dContext,
} from "./canvas2d-raster-capabilities";

export const createCoverageCanvas = (
  capabilities: Canvas2dRasterCapabilities,
  mask: RasterPlaneMask,
  planeToPixels: RasterMatrix,
  rect: RasterDirtyRegion
) => {
  const canvas = capabilities.createCanvas(rect.width, rect.height);
  const pixelsToPlane = invertMatrix(planeToPixels) as RasterMatrix;
  const reach = mapRect(pixelsToPlane, {
    height: rect.height + 4,
    width: rect.width + 4,
    x: rect.x - 2,
    y: rect.y - 2,
  });
  const source = intersect(
    {
      height: reach.height + 4,
      width: reach.width + 4,
      x: reach.x - 2,
      y: reach.y - 2,
    },
    mask.rect
  );

  if (!source) {
    return canvas;
  }

  const piece = capabilities.createCanvas(source.width, source.height);
  const pieceContext = requireCanvas2dContext(piece);
  const image = pieceContext.createImageData(source.width, source.height);
  const words = new Uint32Array(image.data.buffer);

  for (let row = 0; row < source.height; row += 1) {
    const from =
      (source.y - mask.rect.y + row) * mask.rect.width + source.x - mask.rect.x;

    for (let column = 0; column < source.width; column += 1) {
      words[row * source.width + column] =
        mask.data[from + column] * 0x1_00_00_00 + 0xff_ff_ff;
    }
  }
  pieceContext.putImageData(image, 0, 0);

  const context = requireCanvas2dContext(canvas);
  const { a, b, c, d, e, f } = planeToPixels;

  context.setTransform(a, b, c, d, e - rect.x, f - rect.y);
  context.drawImage(piece, source.x, source.y);
  piece.width = 0;
  return canvas;
};

export const hasSelectionCoverage = (
  mask: RasterPlaneMask,
  pixelsToPlane: RasterMatrix,
  region: RasterDirtyRegion
) => {
  const { data, rect } = mask;
  const { a, b, c, d, e, f } = pixelsToPlane;
  const aligned =
    a === 1 &&
    b === 0 &&
    c === 0 &&
    d === 1 &&
    Number.isInteger(e) &&
    Number.isInteger(f);
  const area = mapRect(pixelsToPlane, region);
  const source = intersect(
    rect,
    aligned
      ? area
      : {
          x: area.x - 1,
          y: area.y - 1,
          width: area.width + 2,
          height: area.height + 2,
        }
  );
  if (!source) return false;

  for (let row = source.y; row < source.y + source.height; row += 1) {
    const start = (row - rect.y) * rect.width + source.x - rect.x;
    for (let index = start; index < start + source.width; index += 1) {
      if (data[index] > 0) return true;
    }
  }
  return false;
};

const fullySelected = new WeakMap<RasterPlaneMask, Map<string, boolean>>();

export const isCanvasFullySelected = (
  mask: RasterPlaneMask,
  pixelsToPlane: RasterMatrix,
  canvas: HTMLCanvasElement
) => {
  const area = mapRect(pixelsToPlane, {
    height: canvas.height,
    width: canvas.width,
    x: 0,
    y: 0,
  });
  const key = [area.x, area.y, area.width, area.height].join();
  const answers = fullySelected.get(mask) ?? new Map<string, boolean>();
  let full = answers.get(key);

  if (full === undefined) {
    full = isRectFullySelected(mask, area);
    answers.set(key, full);
    fullySelected.set(mask, answers);
  }

  return full;
};

const isRectFullySelected = (
  mask: RasterPlaneMask,
  area: RasterDirtyRegion
) => {
  const { data, rect } = mask;

  if (
    area.x < rect.x ||
    area.y < rect.y ||
    area.x + area.width > rect.x + rect.width ||
    area.y + area.height > rect.y + rect.height
  ) {
    return false;
  }

  for (let row = area.y; row < area.y + area.height; row += 1) {
    const start = (row - rect.y) * rect.width + area.x - rect.x;

    for (let index = start; index < start + area.width; index += 1) {
      if (data[index] !== 255) {
        return false;
      }
    }
  }

  return true;
};
