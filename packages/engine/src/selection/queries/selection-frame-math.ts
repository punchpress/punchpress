import { getConvexHull } from "../../nodes/primitives/convex-polygon";
import type { Bounds, Point } from "../../nodes/primitives/geometry-types";
import { rotatePointAround } from "../../nodes/primitives/rotation";

interface OrientedSelectionFrame {
  area: number;
  bounds: Bounds;
  rotation: number;
}

export const applyPreviewDeltaToBounds = (
  bounds: Bounds | null | undefined,
  previewDelta: Point | null | undefined
): Bounds | null => {
  if (!bounds) {
    return null;
  }

  if (!previewDelta) {
    return bounds;
  }

  return {
    ...bounds,
    maxX: bounds.maxX + previewDelta.x,
    maxY: bounds.maxY + previewDelta.y,
    minX: bounds.minX + previewDelta.x,
    minY: bounds.minY + previewDelta.y,
  };
};

export const normalizeRotationDelta = (rotation: number) => {
  let nextRotation = rotation;

  while (nextRotation > 180) {
    nextRotation -= 360;
  }

  while (nextRotation < -180) {
    nextRotation += 360;
  }

  return nextRotation;
};

export const normalizeSelectionFrameRotation = (rotation: number) => {
  let nextRotation = normalizeRotationDelta(rotation);

  while (nextRotation <= -90) {
    nextRotation += 180;
  }

  while (nextRotation > 90) {
    nextRotation -= 180;
  }

  return Number.parseFloat(nextRotation.toFixed(2));
};

export const getOrientedSelectionFrame = (
  worldCorners: Point[]
): Omit<OrientedSelectionFrame, "area"> | null => {
  if (worldCorners.length === 0) {
    return null;
  }

  if (worldCorners.length === 1) {
    return {
      bounds: {
        height: 0,
        maxX: worldCorners[0].x,
        maxY: worldCorners[0].y,
        minX: worldCorners[0].x,
        minY: worldCorners[0].y,
        width: 0,
      },
      rotation: 0,
    };
  }

  const hull = getConvexHull(worldCorners);
  const candidateRotations = new Set(
    hull.map((point, index) => {
      const nextPoint = hull[(index + 1) % hull.length];

      return normalizeSelectionFrameRotation(
        (Math.atan2(nextPoint.y - point.y, nextPoint.x - point.x) * 180) /
          Math.PI
      );
    })
  );
  let bestFrame: OrientedSelectionFrame | null = null;

  for (const rotation of candidateRotations) {
    const unrotatedCorners = worldCorners.map((point) =>
      rotatePointAround(point, { x: 0, y: 0 }, -rotation)
    );
    const minX = Math.min(...unrotatedCorners.map((point) => point.x));
    const minY = Math.min(...unrotatedCorners.map((point) => point.y));
    const maxX = Math.max(...unrotatedCorners.map((point) => point.x));
    const maxY = Math.max(...unrotatedCorners.map((point) => point.y));
    const width = maxX - minX;
    const height = maxY - minY;
    const area = width * height;

    if (bestFrame && bestFrame.area <= area) {
      continue;
    }

    const worldCenter = rotatePointAround(
      { x: minX + width / 2, y: minY + height / 2 },
      { x: 0, y: 0 },
      rotation
    );

    bestFrame = {
      area,
      bounds: {
        height,
        maxX: worldCenter.x + width / 2,
        maxY: worldCenter.y + height / 2,
        minX: worldCenter.x - width / 2,
        minY: worldCenter.y - height / 2,
        width,
      },
      rotation,
    };
  }

  return bestFrame
    ? { bounds: bestFrame.bounds, rotation: bestFrame.rotation }
    : null;
};

export const getSelectionFrameAtRotation = (
  worldCorners: readonly Point[],
  rotation: number
): Omit<OrientedSelectionFrame, "area"> | null => {
  if (worldCorners.length === 0) {
    return null;
  }

  const unrotatedCorners = worldCorners.map((point) =>
    rotatePointAround(point, { x: 0, y: 0 }, -rotation)
  );
  const minX = Math.min(...unrotatedCorners.map((point) => point.x));
  const minY = Math.min(...unrotatedCorners.map((point) => point.y));
  const maxX = Math.max(...unrotatedCorners.map((point) => point.x));
  const maxY = Math.max(...unrotatedCorners.map((point) => point.y));
  const width = maxX - minX;
  const height = maxY - minY;
  const worldCenter = rotatePointAround(
    { x: minX + width / 2, y: minY + height / 2 },
    { x: 0, y: 0 },
    rotation
  );

  return {
    bounds: {
      height,
      maxX: worldCenter.x + width / 2,
      maxY: worldCenter.y + height / 2,
      minX: worldCenter.x - width / 2,
      minY: worldCenter.y - height / 2,
      width,
    },
    rotation,
  };
};
