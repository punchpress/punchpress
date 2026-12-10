import type { RasterDab, RasterRect } from "../raster/contracts";
import {
  getBrushDabRenderBounds,
  getRasterDabCoverageAtPoint,
} from "../tools/brush-mask";
import { getBrushColorRgb } from "../tools/brush-settings";
import { createMask, type SelectionMask, trimMask } from "./mask";
import { copyMask, intersectRect, unionRect } from "./mask-blit";

/**
 * A Quick Mask stroke's working copy: the whole plane's coverage, painted
 * in place, plus the area changed since the overlay last drew.
 */
export type QuickMaskBuffer = {
  /** Plane-sized and mutable; never stored in history. */
  readonly mask: SelectionMask;
  dirty: RasterRect | null;
};

export const createQuickMaskBuffer = (
  planeWidth: number,
  planeHeight: number,
  mask: SelectionMask | null
): QuickMaskBuffer => {
  const buffer = createMask(planeWidth, planeHeight, {
    height: planeHeight,
    width: planeWidth,
    x: 0,
    y: 0,
  });

  if (mask) {
    copyMask(buffer, mask);
  }

  return { dirty: null, mask: buffer };
};

/** Quick Mask paint: black unselects, white selects, gray in between. */
export const getQuickMaskPaintValue = (color: string) => {
  const { b, g, r } = getBrushColorRgb(color);

  return Math.round(0.299 * r + 0.587 * g + 0.114 * b);
};

/** Stamps dabs toward `value` (0..255) with each dab's opacity and flow. */
export const paintQuickMaskDabs = (
  buffer: QuickMaskBuffer,
  dabs: readonly RasterDab[],
  value: number
) => {
  const { data, planeHeight, planeWidth } = buffer.mask;
  const plane = { height: planeHeight, width: planeWidth, x: 0, y: 0 };

  for (const dab of dabs) {
    const bounds = getBrushDabRenderBounds(dab);
    const rect = intersectRect(
      {
        height: bounds.maxY - bounds.minY,
        width: bounds.maxX - bounds.minX,
        x: bounds.minX,
        y: bounds.minY,
      },
      plane
    );

    if (!rect) {
      continue;
    }

    const strength = dab.opacity * dab.flow;
    const point = { x: 0, y: 0 };

    for (let y = rect.y; y < rect.y + rect.height; y += 1) {
      point.y = y + 0.5;

      for (let x = rect.x; x < rect.x + rect.width; x += 1) {
        point.x = x + 0.5;

        const alpha = getRasterDabCoverageAtPoint(dab, point) * strength;

        if (alpha > 0) {
          const index = y * planeWidth + x;

          data[index] += (value - data[index]) * alpha;
        }
      }
    }

    buffer.dirty = buffer.dirty ? unionRect(buffer.dirty, rect) : rect;
  }
};

/** The painted coverage as an immutable selection mask. */
export const finishQuickMaskBuffer = ({ mask }: QuickMaskBuffer) => {
  const trimmed = trimMask(mask);

  return trimmed === mask
    ? { ...mask, data: new Uint8ClampedArray(mask.data) }
    : trimmed;
};
