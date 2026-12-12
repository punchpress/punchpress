import {
  applyMatrixToPoint,
  invertMatrix,
} from "../../selection/transform/node-transform-matrix";
import type { RasterRect } from "../contracts";
import { createMask, type SelectionMask, trimMask } from "./mask";
import { intersectRect } from "./mask-blit";
import type { AffineMatrix } from "./plane";

/**
 * Bilinearly resamples a mask through `matrix` (source plane px to plane
 * px). Coverage off the source reads 0; the result is clipped to the plane.
 */
export const resampleMask = (
  source: SelectionMask,
  matrix: AffineMatrix
): SelectionMask | null => {
  const inverse = invertMatrix(matrix);
  const rect = inverse ? getTransformedRect(source.rect, matrix) : null;
  const target = rect
    ? intersectRect(rect, {
        height: source.planeHeight,
        width: source.planeWidth,
        x: 0,
        y: 0,
      })
    : null;

  if (!(inverse && target)) {
    return null;
  }

  const result = createMask(source.planeWidth, source.planeHeight, target);
  const out = result.data;
  const { data, rect: from } = source;
  const stride = from.width;
  const lastX = from.width - 1;
  const lastY = from.height - 1;
  const { a, b, c, d, e, f } = inverse;

  for (let row = 0; row < target.height; row += 1) {
    // Source px coordinates of this row's first pixel center, relative to
    // the source rect and shifted so integer values land on centers.
    const centerY = target.y + row + 0.5;
    let sx = a * (target.x + 0.5) + c * centerY + e - from.x - 0.5;
    let sy = b * (target.x + 0.5) + d * centerY + f - from.y - 0.5;
    const offset = row * target.width;

    for (let column = 0; column < target.width; column += 1) {
      const x0 = Math.floor(sx);
      const y0 = Math.floor(sy);

      if (x0 >= 0 && y0 >= 0 && x0 < lastX && y0 < lastY) {
        const fx = sx - x0;
        const index = y0 * stride + x0;
        const top = data[index] + (data[index + 1] - data[index]) * fx;
        const below = index + stride;
        const bottom = data[below] + (data[below + 1] - data[below]) * fx;

        out[offset + column] = top + (bottom - top) * (sy - y0);
      } else if (x0 >= -1 && y0 >= -1 && x0 <= lastX && y0 <= lastY) {
        out[offset + column] = sampleEdge(source, x0, y0, sx - x0, sy - y0);
      }

      sx += a;
      sy += b;
    }
  }

  return trimMask(result);
};

// Bilinear sample where some of the four neighbors fall off the source.
const sampleEdge = (
  { data, rect }: SelectionMask,
  x0: number,
  y0: number,
  fx: number,
  fy: number
) => {
  const at = (x: number, y: number) =>
    x < 0 || y < 0 || x >= rect.width || y >= rect.height
      ? 0
      : data[y * rect.width + x];
  const top = at(x0, y0) * (1 - fx) + at(x0 + 1, y0) * fx;
  const bottom = at(x0, y0 + 1) * (1 - fx) + at(x0 + 1, y0 + 1) * fx;

  return top * (1 - fy) + bottom * fy;
};

const getTransformedRect = (
  rect: Readonly<RasterRect>,
  matrix: AffineMatrix
): RasterRect => {
  const corners = [
    { x: rect.x, y: rect.y },
    { x: rect.x + rect.width, y: rect.y },
    { x: rect.x, y: rect.y + rect.height },
    { x: rect.x + rect.width, y: rect.y + rect.height },
  ].map((point) => applyMatrixToPoint(matrix, point));
  const x = Math.floor(Math.min(...corners.map((point) => point.x)));
  const y = Math.floor(Math.min(...corners.map((point) => point.y)));

  return {
    height: Math.ceil(Math.max(...corners.map((point) => point.y))) - y,
    width: Math.ceil(Math.max(...corners.map((point) => point.x))) - x,
    x,
    y,
  };
};
