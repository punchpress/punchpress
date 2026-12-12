import type {
  NodeDocument,
  ShapeNodeDocument,
  VectorContourDocument,
  VectorHandleDocument,
  VectorSegmentDocument,
} from "@punchpress/punch-schema";
import {
  areCornerRadiiEquivalent,
  clampCornerRadius,
} from "../../primitives/corner-radius";
import type { Bounds, Point } from "../../primitives/geometry-types";
import type { PathEditingPointRef } from "../node-capabilities-types";
import {
  canRoundPointShapePoint,
  getPointShapeCornerRadiusSummary,
  getRoundedPointShapeCorner,
} from "./shape-corner-controls";
import {
  buildShapeNodePath,
  getClosedShapeBounds,
  getEllipseShapeContours,
  getPolygonPointsBounds,
  getPolygonShapePoints,
  getRelativeHandle,
  getRoundedPointShapeContours,
  getStarShapePoints,
  getStrokeInset,
  toShapeContour,
} from "./shape-geometry";

export { buildShapeNodePath };

const HANDLE_EPSILON = 0.01;

const isShapeNodeLike = (
  node: NodeDocument | null | undefined
): node is ShapeNodeDocument => {
  return Boolean(node && node.type === "shape");
};

const getShapeCornerRadiusAt = (
  node: ShapeNodeDocument,
  segmentIndex: number
) => {
  return clampCornerRadius(
    typeof node.cornerRadii?.[segmentIndex] === "number"
      ? node.cornerRadii[segmentIndex]
      : (node.cornerRadius ?? 0)
  );
};

const getEffectiveShapeCornerRadii = (
  node: ShapeNodeDocument,
  points: readonly Point[]
) => {
  return points.map((_, segmentIndex) => {
    return getShapeCornerRadiusAt(node, segmentIndex);
  });
};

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

const cloneHandle = (handle: VectorHandleDocument): VectorHandleDocument => ({
  x: handle.x,
  y: handle.y,
});

const cloneSegment = (
  segment: VectorSegmentDocument
): VectorSegmentDocument => ({
  ...segment,
  handleIn: cloneHandle(segment.handleIn),
  handleOut: cloneHandle(segment.handleOut),
  point: cloneHandle(segment.point),
});

export const getShapeNodeBounds = (node: ShapeNodeDocument): Bounds => {
  const strokeInset = getStrokeInset(node);
  if (
    (node.shape === "polygon" || node.shape === "star") &&
    node.points?.length
  ) {
    return getClosedShapeBounds(
      node.shape === "polygon"
        ? getPolygonShapePoints(node)
        : getStarShapePoints(node),
      strokeInset
    );
  }

  const halfWidth = node.width / 2;
  const halfHeight = node.height / 2;

  return {
    height: node.height + strokeInset * 2,
    maxX: halfWidth + strokeInset,
    maxY: halfHeight + strokeInset,
    minX: -halfWidth - strokeInset,
    minY: -halfHeight - strokeInset,
    width: node.width + strokeInset * 2,
  };
};

const getShapeOperationContoursValid = (
  contours: readonly VectorContourDocument[] | null | undefined
) => {
  return Boolean(
    contours?.length === 1 &&
    contours[0]?.closed &&
    contours[0].segments.length >= 3
  );
};

const hasBezierSegments = (contours: readonly VectorContourDocument[]) => {
  return contours.some((contour) =>
    contour.segments.some((segment) => {
      return (
        segment.pointType !== "corner" ||
        Math.hypot(segment.handleIn.x, segment.handleIn.y) > HANDLE_EPSILON ||
        Math.hypot(segment.handleOut.x, segment.handleOut.y) > HANDLE_EPSILON
      );
    })
  );
};

const toShapePoints = (contours: readonly VectorContourDocument[]): Point[] => {
  return contours[0].segments.map((segment) => ({
    x: segment.point.x,
    y: segment.point.y,
  }));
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

export const createVectorNodeFromShapeContours = (
  node: ShapeNodeDocument,
  contours: readonly VectorContourDocument[]
) => {
  return {
    appearance: node.appearance,
    contours,
    fillRule: "nonzero" as const,
    id: node.id,
    opacity: node.opacity ?? 1,
    parentId: node.parentId,
    transform: node.transform,
    type: "vector" as const,
    visible: node.visible,
  };
};

export const createPathNodeFromShapeContour = (
  node: ShapeNodeDocument,
  contour: VectorContourDocument
) => {
  const segments = contour.segments.map(cloneSegment);
  return {
    appearance: node.appearance,
    closed: contour.closed,
    contours: [{ closed: contour.closed, segments }],
    fillRule: "nonzero" as const,
    id: node.id,
    opacity: node.opacity ?? 1,
    parentId: node.parentId,
    segments,
    transform: { ...node.transform },
    type: "path" as const,
    visible: node.visible,
  };
};

export const supportsShapeEditablePath = (
  node: NodeDocument | null | undefined
): node is ShapeNodeDocument => {
  return Boolean(
    isShapeNodeLike(node) &&
    (node.shape === "polygon" ||
      node.shape === "star" ||
      node.shape === "ellipse")
  );
};

export const getShapeEditablePathContours = (
  node: NodeDocument | null | undefined
): VectorContourDocument[] | null => {
  if (!supportsShapeEditablePath(node)) {
    return null;
  }

  switch (node.shape) {
    case "ellipse":
      return getEllipseShapeContours(node);
    case "star":
      return toShapeContour(getStarShapePoints(node));
    case "polygon":
    default:
      return toShapeContour(getPolygonShapePoints(node));
  }
};

export const getShapeRenderedPathContours = (
  node: NodeDocument | null | undefined
): VectorContourDocument[] | null => {
  if (!supportsShapeEditablePath(node)) {
    return null;
  }

  switch (node.shape) {
    case "ellipse":
      return getEllipseShapeContours(node);
    case "star":
      return getRoundedPointShapeContours(
        getStarShapePoints(node),
        node.cornerRadius ?? 0,
        node.cornerRadii
      );
    case "polygon":
    default:
      return getRoundedPointShapeContours(
        getPolygonShapePoints(node),
        node.cornerRadius ?? 0,
        node.cornerRadii
      );
  }
};

export const createPathNodeFromShape = (
  node: NodeDocument | null | undefined
) => {
  if (!isShapeNodeLike(node)) {
    return null;
  }

  const contours = getShapeRenderedPathContours(node);
  const contour = contours?.[0];

  if (!(contours?.length === 1 && contour)) {
    return null;
  }

  return createPathNodeFromShapeContour(node, contour);
};

export const getShapePathEditResult = (
  node: NodeDocument | null | undefined,
  contours: readonly VectorContourDocument[] | null | undefined,
  operation = "replace"
) => {
  if (!(supportsShapeEditablePath(node) && contours && contours.length > 0)) {
    return null;
  }

  if (node.shape === "ellipse") {
    return {
      kind: "vector" as const,
      node: createVectorNodeFromShapeContours(node, contours),
    };
  }

  if (!getShapeOperationContoursValid(contours)) {
    return null;
  }

  const shouldConvertToVector =
    hasBezierSegments(contours) ||
    operation === "point-type" ||
    (node.shape === "star" &&
      (operation === "insert" || operation === "delete"));

  if (shouldConvertToVector) {
    return {
      kind: "vector" as const,
      node: createVectorNodeFromShapeContours(node, contours),
    };
  }

  const points = toShapePoints(contours);
  const { maxX, maxY, minX, minY } = getPolygonPointsBounds(points);

  return {
    kind: "shape" as const,
    patch: {
      cornerRadii:
        contours[0].segments.length ===
        getEffectiveShapeCornerRadii(
          node,
          node.shape === "polygon"
            ? getPolygonShapePoints(node)
            : getStarShapePoints(node)
        ).length
          ? node.cornerRadii
          : undefined,
      height: maxY - minY,
      points,
      shape: node.shape,
      width: maxX - minX,
    },
  };
};
