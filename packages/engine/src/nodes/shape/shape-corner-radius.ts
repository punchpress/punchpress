import type { NodeDocument } from "@punchpress/punch-schema";
import type { PathEditingPointRef } from "../node-capabilities-types";
import {
  areCornerRadiiEquivalent,
  clampCornerRadius,
} from "../primitives/corner-radius";
import {
  getEffectiveShapeCornerRadii,
  getShapeCornerRadiusAt,
  getShapeEditablePathContours,
  isShapeNodeLike,
} from "./shape-contours";
import {
  canRoundPointShapePoint,
  getPointShapeCornerRadiusSummary,
  getRoundedPointShapeCorner,
} from "./shape-corner-controls";
import {
  getPolygonShapePoints,
  getRelativeHandle,
  getStarShapePoints,
} from "./shape-geometry";

const getNormalizedCornerRadiiPatch = (cornerRadii: readonly number[]) => {
  const [firstRadius = 0] = cornerRadii;
  const isUniform = cornerRadii.every((cornerRadius) => {
    return areCornerRadiiEquivalent(cornerRadius, firstRadius);
  });

  return isUniform
    ? {
        cornerRadii: undefined,
        cornerRadius: clampCornerRadius(firstRadius),
      }
    : {
        cornerRadii: cornerRadii.map((cornerRadius) =>
          clampCornerRadius(cornerRadius)
        ),
      };
};

export const canRoundShapePoint = (
  node: NodeDocument | null | undefined,
  point: PathEditingPointRef | null | undefined
) => {
  if (!(
    point &&
    isShapeNodeLike(node) &&
    (node.shape === "polygon" || node.shape === "star")
  )) {
    return false;
  }

  const contours = getShapeEditablePathContours(node);
  const contour = contours?.[point.contourIndex];
  const segment = contour?.segments?.[point.segmentIndex];

  if (!(contour && segment && segment.pointType === "corner")) {
    return false;
  }

  const points = contour.segments.map((currentSegment) => currentSegment.point);

  return canRoundPointShapePoint(points, point);
};

export const getShapePointCornerRadius = (
  node: NodeDocument | null | undefined,
  point: PathEditingPointRef | null | undefined
) => {
  const control = getShapePointCornerControl(node, point);

  if (!control) {
    return 0;
  }

  return control.currentRadius;
};

export const getShapePointCornerControl = (
  node: NodeDocument | null | undefined,
  point: PathEditingPointRef | null | undefined
) => {
  if (!(
    point &&
    isShapeNodeLike(node) &&
    (node.shape === "polygon" || node.shape === "star")
  )) {
    return null;
  }

  const contours = getShapeEditablePathContours(node);
  const contour = contours?.[point.contourIndex];
  const segment = contour?.segments?.[point.segmentIndex];

  if (!(contour && segment && segment.pointType === "corner")) {
    return null;
  }

  const points = contour.segments.map((currentSegment) => currentSegment.point);
  const cornerSummary = getPointShapeCornerRadiusSummary(
    points,
    node.cornerRadius,
    node.cornerRadii,
    [point]
  );

  if (!cornerSummary) {
    return null;
  }

  return {
    currentRadius: cornerSummary.value ?? 0,
    maxRadius: cornerSummary.max,
  };
};

export const getShapePointCornerCurveSegment = (
  node: NodeDocument | null | undefined,
  point: PathEditingPointRef | null | undefined
) => {
  if (!(
    isShapeNodeLike(node) &&
    point?.contourIndex === 0 &&
    canRoundShapePoint(node, point)
  )) {
    return null;
  }

  const points =
    node.shape === "polygon"
      ? getPolygonShapePoints(node)
      : getStarShapePoints(node);
  const corner = getRoundedPointShapeCorner(
    points,
    point.segmentIndex,
    getShapeCornerRadiusAt(node, point.segmentIndex)
  );

  if (!corner) {
    return null;
  }

  return {
    contourIndex: 0,
    endSegment: {
      handleIn: getRelativeHandle(corner.end, corner.controlOut),
      handleOut: { x: 0, y: 0 },
      point: { x: corner.end.x, y: corner.end.y },
      pointType: "corner" as const,
    },
    key: `${point.contourIndex}:${point.segmentIndex}`,
    startSegment: {
      handleIn: { x: 0, y: 0 },
      handleOut: getRelativeHandle(corner.start, corner.controlIn),
      point: { x: corner.start.x, y: corner.start.y },
      pointType: "corner" as const,
    },
  };
};

export const getShapeCornerCurveSegments = (
  node: NodeDocument | null | undefined
) => {
  if (!(
    isShapeNodeLike(node) &&
    (node.shape === "polygon" || node.shape === "star")
  )) {
    return [];
  }

  const points =
    node.shape === "polygon"
      ? getPolygonShapePoints(node)
      : getStarShapePoints(node);

  return points.flatMap((_, segmentIndex) => {
    const curveSegment = getShapePointCornerCurveSegment(node, {
      contourIndex: 0,
      segmentIndex,
    });

    return curveSegment ? [curveSegment] : [];
  });
};

export const getShapeCornerRadiusSummary = (
  node: NodeDocument | null | undefined
) => {
  return getShapeCornerRadiusSummaryForPoints(node, null);
};

export const getShapeCornerRadiusSummaryForPoints = (
  node: NodeDocument | null | undefined,
  points: readonly PathEditingPointRef[] | null | undefined = null
) => {
  if (!(
    isShapeNodeLike(node) &&
    (node.shape === "polygon" || node.shape === "star")
  )) {
    return null;
  }

  return getPointShapeCornerRadiusSummary(
    node.shape === "polygon"
      ? getPolygonShapePoints(node)
      : getStarShapePoints(node),
    node.cornerRadius,
    node.cornerRadii,
    points
  );
};

export const setShapePointCornerRadius = (
  node: NodeDocument | null | undefined,
  point: PathEditingPointRef | null | undefined,
  cornerRadius: number
) => {
  if (!(
    isShapeNodeLike(node) &&
    canRoundShapePoint(node, point) &&
    point?.contourIndex === 0
  )) {
    return null;
  }

  const control = getShapePointCornerControl(node, point);

  if (!control) {
    return null;
  }

  const points =
    node.shape === "polygon"
      ? getPolygonShapePoints(node)
      : getStarShapePoints(node);
  const cornerRadii = getEffectiveShapeCornerRadii(node, points);

  cornerRadii[point.segmentIndex] = clampCornerRadius(
    cornerRadius,
    0,
    control.maxRadius
  );

  return getNormalizedCornerRadiiPatch(cornerRadii);
};

export const setShapeCornerRadius = (
  node: NodeDocument | null | undefined,
  cornerRadius: number,
  points: readonly PathEditingPointRef[] | null | undefined = null
) => {
  const summary = getShapeCornerRadiusSummaryForPoints(node, points);

  if (!(summary && isShapeNodeLike(node))) {
    return null;
  }

  const nextCornerRadius = clampCornerRadius(cornerRadius, 0, summary.max);

  if (!points?.length) {
    return {
      cornerRadii: undefined,
      cornerRadius: nextCornerRadius,
    };
  }

  const shapePoints =
    node.shape === "polygon"
      ? getPolygonShapePoints(node)
      : getStarShapePoints(node);
  const cornerRadii = getEffectiveShapeCornerRadii(node, shapePoints);

  for (const point of points) {
    if (point?.contourIndex !== 0 || !canRoundShapePoint(node, point)) {
      continue;
    }

    const control = getShapePointCornerControl(node, point);
    cornerRadii[point.segmentIndex] = clampCornerRadius(
      nextCornerRadius,
      0,
      control?.maxRadius ?? nextCornerRadius
    );
  }

  return getNormalizedCornerRadiiPatch(cornerRadii);
};
