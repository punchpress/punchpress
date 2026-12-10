import type { RasterRect } from "../raster/contracts";
import type { SelectionMask } from "./mask";

type BlitOperation = "max" | "min" | "subtract";

/**
 * Combines `source` into `target` where the rects overlap. "subtract"
 * scales target coverage by the source's uncovered share.
 */
export const blitMask = (
  target: SelectionMask,
  source: SelectionMask,
  operation: BlitOperation
) => {
  const overlap = intersectRect(target.rect, source.rect);

  if (!overlap) {
    return;
  }

  const t = target.rect;
  const s = source.rect;
  const targetData = target.data;
  const sourceData = source.data;

  for (let y = overlap.y; y < overlap.y + overlap.height; y += 1) {
    const targetStart = (y - t.y) * t.width + (overlap.x - t.x);
    const sourceOffset = (y - s.y) * s.width + (overlap.x - s.x) - targetStart;
    const targetEnd = targetStart + overlap.width;

    if (operation === "max") {
      for (let index = targetStart; index < targetEnd; index += 1) {
        const value = sourceData[index + sourceOffset];
        if (value > targetData[index]) {
          targetData[index] = value;
        }
      }
    } else if (operation === "min") {
      for (let index = targetStart; index < targetEnd; index += 1) {
        const value = sourceData[index + sourceOffset];
        if (value < targetData[index]) {
          targetData[index] = value;
        }
      }
    } else {
      for (let index = targetStart; index < targetEnd; index += 1) {
        const value = sourceData[index + sourceOffset];
        if (value !== 0) {
          targetData[index] = (targetData[index] * (255 - value)) / 255;
        }
      }
    }
  }
};

export const copyMask = (target: SelectionMask, source: SelectionMask) => {
  const overlap = intersectRect(target.rect, source.rect);

  if (!overlap) {
    return;
  }

  const t = target.rect;
  const s = source.rect;

  for (let y = overlap.y; y < overlap.y + overlap.height; y += 1) {
    const sourceStart = (y - s.y) * s.width + (overlap.x - s.x);

    target.data.set(
      source.data.subarray(sourceStart, sourceStart + overlap.width),
      (y - t.y) * t.width + (overlap.x - t.x)
    );
  }
};

export const unionRect = (a: RasterRect, b: RasterRect): RasterRect => {
  const x = Math.min(a.x, b.x);
  const y = Math.min(a.y, b.y);

  return {
    height: Math.max(a.y + a.height, b.y + b.height) - y,
    width: Math.max(a.x + a.width, b.x + b.width) - x,
    x,
    y,
  };
};

export const intersectRect = (
  a: RasterRect,
  b: RasterRect
): RasterRect | null => {
  const x = Math.max(a.x, b.x);
  const y = Math.max(a.y, b.y);
  const right = Math.min(a.x + a.width, b.x + b.width);
  const bottom = Math.min(a.y + a.height, b.y + b.height);

  return right > x && bottom > y
    ? { height: bottom - y, width: right - x, x, y }
    : null;
};
