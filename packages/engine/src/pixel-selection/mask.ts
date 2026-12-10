import type { RasterRect } from "../raster/contracts";

/**
 * 8-bit coverage over a region of interest of a Selection Plane. `rect` is
 * integer, inside the plane, and non-empty; `data` holds rect.width *
 * rect.height coverage values (0..255). Masks are immutable values, so
 * history entries share references. An empty selection is `null`, never a
 * mask.
 */
export type SelectionMask = {
  readonly data: Uint8ClampedArray;
  readonly planeHeight: number;
  readonly planeWidth: number;
  readonly rect: Readonly<RasterRect>;
};

export type SelectionMode = "add" | "intersect" | "replace" | "subtract";

export const createMask = (
  planeWidth: number,
  planeHeight: number,
  rect: RasterRect
): SelectionMask => ({
  data: new Uint8ClampedArray(rect.width * rect.height),
  planeHeight,
  planeWidth,
  rect,
});

export const createFullMask = (planeWidth: number, planeHeight: number) => {
  const mask = createMask(planeWidth, planeHeight, {
    height: planeHeight,
    width: planeWidth,
    x: 0,
    y: 0,
  });

  mask.data.fill(255);
  return mask;
};

export const getMaskCoverage = (
  mask: SelectionMask | null,
  x: number,
  y: number
) => {
  if (!mask) {
    return 0;
  }

  const { rect } = mask;
  const localX = Math.floor(x) - rect.x;
  const localY = Math.floor(y) - rect.y;

  if (
    localX < 0 ||
    localY < 0 ||
    localX >= rect.width ||
    localY >= rect.height
  ) {
    return 0;
  }

  return mask.data[localY * rect.width + localX];
};

export const combineMasks = (
  base: SelectionMask | null,
  next: SelectionMask | null,
  mode: SelectionMode
): SelectionMask | null => {
  if (mode === "replace") {
    return next;
  }

  if (!(base && next)) {
    return mode === "add" ? base || next : mode === "subtract" ? base : null;
  }

  if (mode === "add") {
    const rect = unionRect(base.rect, next.rect);
    const result = createMask(base.planeWidth, base.planeHeight, rect);

    copyMask(result, base);
    blitMask(result, next, "max");
    return result;
  }

  if (mode === "subtract") {
    const result = cloneMask(base);

    blitMask(result, next, "subtract");
    return trimMask(result);
  }

  const rect = intersectRect(base.rect, next.rect);

  if (!rect) {
    return null;
  }

  const result = createMask(base.planeWidth, base.planeHeight, rect);

  copyMask(result, base);
  blitMask(result, next, "min");
  return trimMask(result);
};

export const invertMask = (
  mask: SelectionMask | null,
  planeWidth: number,
  planeHeight: number
) => {
  const result = createFullMask(planeWidth, planeHeight);

  if (mask) {
    blitMask(result, mask, "subtract");
  }

  return trimMask(result);
};

export const translateMask = (mask: SelectionMask, dx: number, dy: number) => {
  const moved = {
    ...mask.rect,
    x: mask.rect.x + Math.round(dx),
    y: mask.rect.y + Math.round(dy),
  };
  const rect = intersectRect(moved, {
    height: mask.planeHeight,
    width: mask.planeWidth,
    x: 0,
    y: 0,
  });

  if (!rect) {
    return null;
  }

  const result = createMask(mask.planeWidth, mask.planeHeight, rect);

  copyMask(result, { ...mask, rect: moved });
  return trimMask(result);
};

/** Shrinks the mask to its non-zero coverage; `null` when nothing is left. */
export const trimMask = (mask: SelectionMask): SelectionMask | null => {
  const { data, rect } = mask;
  const { width, height } = rect;
  const rowHasCoverage = (y: number) => {
    const offset = y * width;

    for (let x = 0; x < width; x += 1) {
      if (data[offset + x] !== 0) {
        return true;
      }
    }

    return false;
  };
  let top = 0;

  while (top < height && !rowHasCoverage(top)) {
    top += 1;
  }

  if (top === height) {
    return null;
  }

  let bottom = height - 1;

  while (!rowHasCoverage(bottom)) {
    bottom -= 1;
  }

  const columnHasCoverage = (x: number) => {
    for (let y = top; y <= bottom; y += 1) {
      if (data[y * width + x] !== 0) {
        return true;
      }
    }

    return false;
  };
  let left = 0;

  while (!columnHasCoverage(left)) {
    left += 1;
  }

  let right = width - 1;

  while (!columnHasCoverage(right)) {
    right -= 1;
  }

  if (left === 0 && top === 0 && right === width - 1 && bottom === height - 1) {
    return mask;
  }

  const trimmed = createMask(mask.planeWidth, mask.planeHeight, {
    height: bottom - top + 1,
    width: right - left + 1,
    x: rect.x + left,
    y: rect.y + top,
  });

  copyMask(trimmed, mask);
  return trimmed;
};

const cloneMask = (mask: SelectionMask): SelectionMask => ({
  ...mask,
  data: new Uint8ClampedArray(mask.data),
});

type BlitOperation = "max" | "min" | "subtract";

/**
 * Combines `source` into `target` where the rects overlap. "subtract"
 * scales target coverage by the source's uncovered share.
 */
const blitMask = (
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

const copyMask = (target: SelectionMask, source: SelectionMask) => {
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

const unionRect = (a: RasterRect, b: RasterRect): RasterRect => {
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
