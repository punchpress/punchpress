import type {
  NodeDocument,
  ShapeNodeDocument,
  VectorContourDocument,
  VectorHandleDocument,
  VectorSegmentDocument,
} from "@punchpress/punch-schema";
import { clampCornerRadius } from "../primitives/corner-radius";
import type { Bounds, Point } from "../primitives/geometry-types";
import {
  getClosedShapeBounds,
  getEllipseShapeContours,
  getPolygonPointsBounds,
  getPolygonShapePoints,
  getRoundedPointShapeContours,
  getStarShapePoints,
  getStrokeInset,
  toShapeContour,
} from "./shape-geometry";

const HANDLE_EPSILON = 0.01;

export const isShapeNodeLike = (
  node: NodeDocument | null | undefined
): node is ShapeNodeDocument => {
  return Boolean(node && node.type === "shape");
};

export const getShapeCornerRadiusAt = (
  node: ShapeNodeDocument,
  segmentIndex: number
) => {
  return clampCornerRadius(
    typeof node.cornerRadii?.[segmentIndex] === "number"
      ? node.cornerRadii[segmentIndex]
      : (node.cornerRadius ?? 0)
  );
};

export const getEffectiveShapeCornerRadii = (
  node: ShapeNodeDocument,
  points: readonly Point[]
) => {
  return points.map((_, segmentIndex) => {
    return getShapeCornerRadiusAt(node, segmentIndex);
  });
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

export const getShapeNodeBounds = (
  node: ShapeNodeDocument,
  strokeInsetOverride?: number
): Bounds => {
  const strokeInset = strokeInsetOverride ?? getStrokeInset(node);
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
