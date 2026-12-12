import type { VectorContourDocument } from "@punchpress/punch-schema";
import { getVectorPointCornerControl } from "../../nodes/vector/vector-corner-controls";
import type {
  VectorCornerDragIdentity,
  VectorCornerDragSession,
  VectorCornerWidgetGeometry,
  VectorPathPoint,
  VectorPoint2D,
} from "./types";

const ACTIVE_VECTOR_CORNER_ANCHOR_EPSILON = 0.5;

const isSameCornerAnchor = (
  from: VectorPoint2D | null | undefined,
  to: VectorPoint2D | null | undefined
) => {
  return (
    Math.hypot((to?.x || 0) - (from?.x || 0), (to?.y || 0) - (from?.y || 0)) <=
    ACTIVE_VECTOR_CORNER_ANCHOR_EPSILON
  );
};

export const getVectorCornerDragIdentity = (
  contours: VectorContourDocument[],
  point: VectorPathPoint
): VectorCornerDragIdentity | null => {
  const control = getVectorPointCornerControl(contours, point);

  if (!control) {
    return null;
  }

  return {
    anchor: control.anchor,
    contourIndex: control.contourIndex,
    key: control.key,
  };
};

export interface CreateVectorCornerDragSessionOptions {
  adjustedPoints?: VectorPathPoint[];
  contours: VectorContourDocument[];
  displayGeometry: VectorCornerWidgetGeometry | null;
  displayRadius: number;
  isAtMax?: boolean;
  maxRadius: number;
  point: VectorPathPoint;
}

export const createVectorCornerDragSession = ({
  adjustedPoints = [],
  contours,
  displayGeometry,
  displayRadius,
  isAtMax = false,
  maxRadius,
  point,
}: CreateVectorCornerDragSessionOptions): VectorCornerDragSession | null => {
  const identity = getVectorCornerDragIdentity(contours, point);

  if (!(identity && displayGeometry)) {
    return null;
  }

  return {
    adjustedPoints,
    displayGeometry,
    displayRadius,
    identity,
    isAtMax,
    maxRadius,
  };
};

export const getVectorCornerPointByIdentity = (
  contours: readonly VectorContourDocument[] | null | undefined,
  identity: VectorCornerDragIdentity | null = null
): VectorPathPoint | null => {
  if (!(contours && contours.length > 0 && identity)) {
    return null;
  }

  const mutableContours = contours as VectorContourDocument[];

  for (const [contourIndex, contour] of mutableContours.entries()) {
    for (const [segmentIndex] of contour.segments.entries()) {
      const point = {
        contourIndex,
        segmentIndex,
      };
      const control = getVectorPointCornerControl(mutableContours, point);

      if (
        control?.contourIndex === identity.contourIndex &&
        isSameCornerAnchor(control.anchor, identity.anchor)
      ) {
        return point;
      }
    }
  }

  for (const [contourIndex, contour] of mutableContours.entries()) {
    for (const [segmentIndex] of contour.segments.entries()) {
      const point = {
        contourIndex,
        segmentIndex,
      };
      const control = getVectorPointCornerControl(mutableContours, point);

      if (control?.key === identity.key) {
        return point;
      }
    }
  }

  return null;
};
