import type { RasterRect } from "../../raster/contracts";
import {
  applyMatrixToPoint,
  invertMatrix,
} from "../../selection/transform/node-transform-matrix";
import type { Matrix } from "./mask-plan";

// 8-bit mask values over integer `bounds` in mask space, one byte per unit.
export interface MaskPlane {
  bounds: RasterRect;
  data: Uint8ClampedArray;
}

// Any 8-bit grid: a selection's coverage, an image's alpha channel.
export interface ValueGrid {
  data: ArrayLike<number>;
  height: number;
  width: number;
}

export const createMaskPlane = (
  bounds: RasterRect,
  fill: number
): MaskPlane => {
  const data = new Uint8ClampedArray(bounds.width * bounds.height);

  if (fill) {
    data.fill(fill);
  }

  return { bounds: { ...bounds }, data };
};

const isIntegerTranslation = (matrix: Matrix) =>
  matrix.a === 1 &&
  matrix.b === 0 &&
  matrix.c === 0 &&
  matrix.d === 1 &&
  Number.isInteger(matrix.e) &&
  Number.isInteger(matrix.f);

// Places `grid` (pixel (i, j) covers [i, i+1) × [j, j+1)) in mask space
// through `matrix`, bilinear-sampling at target pixel centers. Target pixels
// that sample outside the grid blend toward `fill`.
export const resampleGrid = (
  grid: ValueGrid,
  matrix: Matrix,
  fill: number
): MaskPlane | null => {
  if (grid.width === 0 || grid.height === 0) {
    return null;
  }

  if (isIntegerTranslation(matrix)) {
    return {
      bounds: {
        height: grid.height,
        width: grid.width,
        x: matrix.e,
        y: matrix.f,
      },
      data: Uint8ClampedArray.from(grid.data),
    };
  }

  const inverse = invertMatrix(matrix);

  if (!inverse) {
    return null;
  }

  const bounds = getTransformedRect(matrix, {
    height: grid.height,
    width: grid.width,
    x: 0,
    y: 0,
  });
  const plane = createMaskPlane(bounds, 0);

  for (let row = 0; row < bounds.height; row += 1) {
    for (let column = 0; column < bounds.width; column += 1) {
      const source = applyMatrixToPoint(inverse, {
        x: bounds.x + column + 0.5,
        y: bounds.y + row + 0.5,
      });

      plane.data[row * bounds.width + column] = sampleBilinear(
        grid,
        source.x - 0.5,
        source.y - 0.5,
        fill
      );
    }
  }

  return plane;
};

// Pixel centers sit at integer (u, v); `fill` lies beyond the grid.
export const sampleBilinear = (
  grid: ValueGrid,
  u: number,
  v: number,
  fill: number
) => {
  const left = Math.floor(u);
  const top = Math.floor(v);
  const fx = u - left;
  const fy = v - top;
  const at = (x: number, y: number) =>
    x < 0 || y < 0 || x >= grid.width || y >= grid.height
      ? fill
      : grid.data[y * grid.width + x];
  const upper = at(left, top) * (1 - fx) + at(left + 1, top) * fx;
  const lower = at(left, top + 1) * (1 - fx) + at(left + 1, top + 1) * fx;

  return upper * (1 - fy) + lower * fy;
};

export const getTransformedRect = (matrix: Matrix, rect: RasterRect) => {
  const corners = [
    { x: rect.x, y: rect.y },
    { x: rect.x + rect.width, y: rect.y },
    { x: rect.x, y: rect.y + rect.height },
    { x: rect.x + rect.width, y: rect.y + rect.height },
  ].map((point) => applyMatrixToPoint(matrix, point));
  const minX = Math.floor(Math.min(...corners.map((point) => point.x)) + 1e-6);
  const minY = Math.floor(Math.min(...corners.map((point) => point.y)) + 1e-6);
  const maxX = Math.ceil(Math.max(...corners.map((point) => point.x)) - 1e-6);
  const maxY = Math.ceil(Math.max(...corners.map((point) => point.y)) - 1e-6);

  return { height: maxY - minY, width: maxX - minX, x: minX, y: minY };
};

// The plane trimmed to the pixels that differ from `outside`; null when none do.
export const trimPlane = (
  plane: MaskPlane,
  outside: number
): MaskPlane | null => {
  const { height, width } = plane.bounds;
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;

  for (let row = 0; row < height; row += 1) {
    for (let column = 0; column < width; column += 1) {
      if (plane.data[row * width + column] !== outside) {
        minX = Math.min(minX, column);
        maxX = Math.max(maxX, column);
        minY = Math.min(minY, row);
        maxY = Math.max(maxY, row);
      }
    }
  }

  if (maxX < 0) {
    return null;
  }

  return cropPlane(
    plane,
    {
      height: maxY - minY + 1,
      width: maxX - minX + 1,
      x: plane.bounds.x + minX,
      y: plane.bounds.y + minY,
    },
    outside
  );
};

// `plane` read over `rect` (mask space), `outside` where it has no pixels.
export const cropPlane = (
  plane: MaskPlane,
  rect: RasterRect,
  outside: number
): MaskPlane => {
  const next = createMaskPlane(rect, outside);

  for (let row = 0; row < rect.height; row += 1) {
    const sourceRow = rect.y + row - plane.bounds.y;

    if (sourceRow < 0 || sourceRow >= plane.bounds.height) {
      continue;
    }

    const startX = Math.max(rect.x, plane.bounds.x);
    const endX = Math.min(
      rect.x + rect.width,
      plane.bounds.x + plane.bounds.width
    );

    if (endX <= startX) {
      continue;
    }

    const sourceOffset =
      sourceRow * plane.bounds.width + startX - plane.bounds.x;
    next.data.set(
      plane.data.subarray(sourceOffset, sourceOffset + endX - startX),
      row * rect.width + startX - rect.x
    );
  }

  return next;
};

// Gaussian blur by three box passes, padded with `outside` so edges blur
// against what lies beyond the plane.
export const blurPlane = (
  plane: MaskPlane,
  sigma: number,
  outside: number
): MaskPlane => {
  if (sigma <= 0) {
    return plane;
  }

  const pad = Math.ceil(sigma * 3);
  const padded = cropPlane(
    plane,
    {
      height: plane.bounds.height + pad * 2,
      width: plane.bounds.width + pad * 2,
      x: plane.bounds.x - pad,
      y: plane.bounds.y - pad,
    },
    outside
  );
  const { height, width } = padded.bounds;
  const values = Float32Array.from(padded.data);
  const scratch = new Float32Array(values.length);

  for (const radius of getBoxRadii(sigma)) {
    boxBlur(values, scratch, width, height, radius, 1, width);
    boxBlur(scratch, values, height, width, radius, width, 1);
  }

  return { bounds: padded.bounds, data: Uint8ClampedArray.from(values) };
};

// Box widths whose three passes approximate a Gaussian of `sigma`.
const getBoxRadii = (sigma: number) => {
  const ideal = Math.sqrt((12 * sigma * sigma) / 3 + 1);
  let lower = Math.floor(ideal);

  if (lower % 2 === 0) {
    lower -= 1;
  }

  const upper = lower + 2;
  const lowerCount = Math.round(
    (12 * sigma * sigma - 3 * lower * lower - 12 * lower - 9) / (-4 * lower - 4)
  );

  return [0, 1, 2].map((pass) => ((pass < lowerCount ? lower : upper) - 1) / 2);
};

// One running-sum box pass along lines of `length` samples; `step` walks a
// line, `lineStep` moves to the next line. Edges clamp.
const boxBlur = (
  source: Float32Array,
  target: Float32Array,
  length: number,
  lines: number,
  radius: number,
  step: number,
  lineStep: number
) => {
  const size = radius * 2 + 1;

  for (let line = 0; line < lines; line += 1) {
    const start = line * lineStep;
    const at = (index: number) =>
      source[start + Math.min(length - 1, Math.max(0, index)) * step];
    let sum = 0;

    for (let index = -radius; index <= radius; index += 1) {
      sum += at(index);
    }

    for (let index = 0; index < length; index += 1) {
      target[start + index * step] = sum / size;
      sum += at(index + radius + 1) - at(index - radius);
    }
  }
};
