import type { RasterRect } from "../raster/contracts";
import { blitMask, copyMask, intersectRect, unionRect } from "./mask-blit";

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

/** True when both are empty or cover the same plane px identically. */
export const masksEqual = (
  first: SelectionMask | null,
  second: SelectionMask | null
) => {
  if (first === second) {
    return true;
  }

  if (!(first && second)) {
    return false;
  }

  const a = first.rect;
  const b = second.rect;

  if (
    first.planeWidth !== second.planeWidth ||
    first.planeHeight !== second.planeHeight ||
    a.x !== b.x ||
    a.y !== b.y ||
    a.width !== b.width ||
    a.height !== b.height
  ) {
    return false;
  }

  for (let index = 0; index < first.data.length; index += 1) {
    if (first.data[index] !== second.data[index]) {
      return false;
    }
  }

  return true;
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

/** Moves the mask by whole px, optionally onto a plane of another size. */
export const translateMask = (
  mask: SelectionMask,
  dx: number,
  dy: number,
  plane = { height: mask.planeHeight, width: mask.planeWidth }
) => {
  const moved = {
    ...mask.rect,
    x: mask.rect.x + Math.round(dx),
    y: mask.rect.y + Math.round(dy),
  };
  const rect = intersectRect(moved, { ...plane, x: 0, y: 0 });

  if (!rect) {
    return null;
  }

  const result = createMask(plane.width, plane.height, rect);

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
