import type { PathContour } from "../../primitives/geometry-types";
import { getBounds, mapContours } from "../../primitives/path-geometry";

export const applyArchWarp = (
  contours: readonly PathContour[],
  bend: number
) => {
  const bounds = getBounds(contours);
  const centerX = (bounds.minX + bounds.maxX) / 2;
  const halfWidth = Math.max(bounds.width / 2, 1);
  const halfHeight = Math.max(bounds.height / 2, 1);

  return mapContours(contours, (point) => {
    const u = (point.x - centerX) / halfWidth;
    return { x: point.x, y: point.y + bend * (1 - u * u) * halfHeight };
  });
};

export const applyWaveWarp = (
  contours: readonly PathContour[],
  amplitude: number,
  cycles: number
) => {
  const bounds = getBounds(contours);
  const centerX = (bounds.minX + bounds.maxX) / 2;
  const halfWidth = Math.max(bounds.width / 2, 1);

  return mapContours(contours, (point) => {
    const u = (point.x - centerX) / halfWidth;
    const normalized = (u + 1) / 2;
    return {
      x: point.x,
      y: point.y + amplitude * Math.sin(2 * Math.PI * cycles * normalized),
    };
  });
};

export const applySlantWarp = (
  contours: readonly PathContour[],
  rise: number
) => {
  const bounds = getBounds(contours);
  const centerX = (bounds.minX + bounds.maxX) / 2;
  const halfWidth = Math.max(bounds.width / 2, 1);

  return mapContours(contours, (point) => {
    const u = (point.x - centerX) / halfWidth;
    return { x: point.x, y: point.y + (rise * u) / 2 };
  });
};
