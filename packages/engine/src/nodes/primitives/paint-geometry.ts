import type { Bounds, PaintedHitRegion } from "./geometry-types";

export const inflateGeometryBounds = (
  bounds: Bounds,
  inset: number
): Bounds => {
  if (inset === 0) {
    return bounds;
  }

  return {
    height: bounds.height + inset * 2,
    maxX: bounds.maxX + inset,
    maxY: bounds.maxY + inset,
    minX: bounds.minX - inset,
    minY: bounds.minY - inset,
    width: bounds.width + inset * 2,
  };
};

export const applyPaintStyleToHitRegions = (
  hitRegions: readonly PaintedHitRegion[] | undefined,
  paintStyle: {
    fill: string | null;
    insideReach: number;
    outsideReach: number;
    stroke: string | null;
  }
): PaintedHitRegion[] => {
  if (!hitRegions?.length) {
    return [];
  }

  const filled = Boolean(paintStyle.fill && paintStyle.fill !== "none");
  const stroked = Boolean(
    paintStyle.stroke &&
    paintStyle.stroke !== "none" &&
    (paintStyle.insideReach > 0 || paintStyle.outsideReach > 0)
  );

  return hitRegions.map((region) => {
    if (!region.paints) {
      return region;
    }

    return {
      ...region,
      filled,
      strokeInsideReach: paintStyle.insideReach,
      strokeOutsideReach: paintStyle.outsideReach,
      stroked,
    };
  });
};
