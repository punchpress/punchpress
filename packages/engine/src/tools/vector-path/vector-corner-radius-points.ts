import type { VectorContourDocument } from "@punchpress/punch-schema";
import {
  getStableVectorCornerRadiusMax,
  getVectorPointCornerControl,
} from "../../nodes/vector/vector-corner-controls";
import type {
  VectorCornerCurveSegment,
  VectorCornerDragScope,
  VectorCornerDragSession,
  VectorPathPoint,
} from "./types";
import { getVectorCornerPointByIdentity } from "./vector-corner-drag-session";

const MAXED_VECTOR_CORNER_RADIUS_EPSILON = 0.5;

const getUniqueCornerHandlePoints = (
  points: readonly VectorPathPoint[],
  contours: VectorContourDocument[]
): VectorPathPoint[] => {
  const seenCornerKeys = new Set<string>();

  return points.flatMap((point) => {
    const control = getVectorPointCornerControl(contours, point);

    if (!(control && !seenCornerKeys.has(control.key))) {
      return [];
    }

    seenCornerKeys.add(control.key);
    return [point];
  });
};

const getAllCornerHandlePoints = (
  contours: VectorContourDocument[] | null | undefined
): VectorPathPoint[] => {
  if (!contours?.length) {
    return [];
  }

  return getUniqueCornerHandlePoints(
    contours.flatMap((contour, contourIndex) => {
      return contour.segments.map((_, segmentIndex) => {
        return {
          contourIndex,
          segmentIndex,
        };
      });
    }),
    contours
  );
};

const getSelectedCornerHandlePoints = (
  contours: VectorContourDocument[] | null | undefined,
  selectedPoints: readonly VectorPathPoint[] | null | undefined
): VectorPathPoint[] => {
  if (!(
    contours &&
    contours.length > 0 &&
    selectedPoints &&
    selectedPoints.length > 0
  )) {
    return [];
  }

  return getUniqueCornerHandlePoints(selectedPoints, contours);
};

const getCurveSegmentFromPoint = (
  contours: VectorContourDocument[],
  point: VectorPathPoint
): VectorCornerCurveSegment | null => {
  const control = getVectorPointCornerControl(contours, point);

  if (control?.kind !== "detected" || !("endIndex" in control)) {
    return null;
  }

  return {
    contourIndex: control.contourIndex,
    endIndex: control.endIndex,
    startIndex: control.startIndex,
  };
};

const getExplicitCurveSegmentFromPoint = (
  cornerCurveSegments: readonly VectorCornerCurveSegment[] | null | undefined,
  point: VectorPathPoint | null | undefined
): VectorCornerCurveSegment | null => {
  if (!(cornerCurveSegments && cornerCurveSegments.length > 0 && point)) {
    return null;
  }

  const key = `${point.contourIndex}:${point.segmentIndex}`;

  return (
    cornerCurveSegments.find((segment) => {
      return segment.key === key;
    }) || null
  );
};

export const getVisibleVectorCornerHandles = (
  contours: VectorContourDocument[] | null | undefined,
  selectedPoints: readonly VectorPathPoint[] = [],
  activeDragSession: VectorCornerDragSession | null = null
): { dragScope: VectorCornerDragScope; points: VectorPathPoint[] } => {
  if (activeDragSession) {
    const activePoint = getVectorCornerPointByIdentity(
      contours,
      activeDragSession.identity
    );

    return {
      dragScope: activePoint ? "active" : null,
      points: activePoint ? [activePoint] : [],
    };
  }

  const selectedHandlePoints = getSelectedCornerHandlePoints(
    contours,
    selectedPoints
  );

  if (selectedPoints.length > 0) {
    return {
      dragScope: selectedHandlePoints.length > 0 ? "selected" : null,
      points: selectedHandlePoints,
    };
  }

  const allHandlePoints = getAllCornerHandlePoints(contours);

  return {
    dragScope: allHandlePoints.length > 0 ? "all" : null,
    points: allHandlePoints,
  };
};

export const getVisibleVectorCornerHandlePoints = (
  contours: VectorContourDocument[] | null | undefined,
  selectedPoints: readonly VectorPathPoint[] = [],
  activeDragSession: VectorCornerDragSession | null = null
) => {
  return getVisibleVectorCornerHandles(
    contours,
    selectedPoints,
    activeDragSession
  ).points;
};

export const shouldAdjustSelectedCornerPoints = (
  dragScope: VectorCornerDragScope,
  selectedPoints: readonly VectorPathPoint[]
) => {
  return (
    dragScope === "all" ||
    (dragScope === "selected" && selectedPoints.length > 0)
  );
};

export const getHoveredVectorCornerCurveSegment = (
  contours: VectorContourDocument[] | null | undefined,
  hoveredPoint: VectorPathPoint | null | undefined,
  cornerCurveSegments: readonly VectorCornerCurveSegment[] = []
): VectorCornerCurveSegment | null => {
  if (!(contours && contours.length > 0 && hoveredPoint)) {
    return null;
  }

  return (
    getExplicitCurveSegmentFromPoint(cornerCurveSegments, hoveredPoint) ||
    getCurveSegmentFromPoint(contours, hoveredPoint)
  );
};

export const getVectorCornerCurveSegmentsForPoints = (
  contours: VectorContourDocument[] | null | undefined,
  points: readonly VectorPathPoint[] = [],
  cornerCurveSegments: readonly VectorCornerCurveSegment[] = []
): VectorCornerCurveSegment[] => {
  if (!(contours && contours.length > 0 && points.length > 0)) {
    return [];
  }

  return points.flatMap((point) => {
    const curveSegment =
      getExplicitCurveSegmentFromPoint(cornerCurveSegments, point) ||
      getCurveSegmentFromPoint(contours, point);

    return curveSegment ? [curveSegment] : [];
  });
};

export const getMaxedVectorCornerCurveSegments = (
  contours: VectorContourDocument[] | null | undefined,
  selectedPoints: readonly VectorPathPoint[] = [],
  stableMaxRadius: number | null = null,
  activeDragSession: VectorCornerDragSession | null = null,
  cornerCurveSegments: readonly VectorCornerCurveSegment[] = []
): VectorCornerCurveSegment[] => {
  if (!contours?.length) {
    return [];
  }

  const visibleHandles = getVisibleVectorCornerHandles(
    contours,
    selectedPoints
  );
  const maxRadius =
    typeof stableMaxRadius === "number"
      ? stableMaxRadius
      : getStableVectorCornerRadiusMax(contours, [...selectedPoints]);
  const maxedSegments = visibleHandles.points.flatMap((point) => {
    const control = getVectorPointCornerControl(contours, point);

    if (
      control?.kind !== "detected" ||
      maxRadius - control.currentRadius > MAXED_VECTOR_CORNER_RADIUS_EPSILON
    ) {
      return [];
    }

    const explicitSegment = getExplicitCurveSegmentFromPoint(
      cornerCurveSegments,
      point
    );

    if (explicitSegment) {
      return [explicitSegment];
    }

    return "endIndex" in control
      ? [
          {
            contourIndex: control.contourIndex,
            endIndex: control.endIndex,
            startIndex: control.startIndex,
          },
        ]
      : [];
  });

  if (!activeDragSession?.isAtMax) {
    return maxedSegments;
  }

  const activePoint = getVectorCornerPointByIdentity(
    contours,
    activeDragSession.identity
  );
  const activeSegment =
    activePoint &&
    (getExplicitCurveSegmentFromPoint(cornerCurveSegments, activePoint) ||
      getCurveSegmentFromPoint(contours, activePoint));

  if (!activeSegment) {
    return maxedSegments;
  }

  const hasActiveSegment = maxedSegments.some((segment) => {
    return (
      segment.contourIndex === activeSegment.contourIndex &&
      segment.startIndex === activeSegment.startIndex &&
      segment.endIndex === activeSegment.endIndex &&
      segment.key === activeSegment.key
    );
  });

  return hasActiveSegment ? maxedSegments : [...maxedSegments, activeSegment];
};
