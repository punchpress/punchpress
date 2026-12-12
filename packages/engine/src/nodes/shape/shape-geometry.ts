import type {
  ShapeNodeDocument,
  VectorContourDocument,
  VectorHandleDocument,
  VectorSegmentDocument,
} from "@punchpress/punch-schema";
import { getPaintExtent } from "../../appearance/paint-extent";
import { clampCornerRadius } from "../../primitives/corner-radius";
import type {
  Bounds,
  BoundsEdges,
  Point,
} from "../../primitives/geometry-types";
import {
  buildRoundedPointShapePath,
  getRoundedPointShapeCorner,
} from "./shape-corner-controls";

const ELLIPSE_KAPPA = 0.552_284_749_830_793_6;

export const getStrokeInset = (node: ShapeNodeDocument) => {
  return getPaintExtent(node).outsideReach;
};

export const getDefaultPolygonPoints = (
  node: Pick<ShapeNodeDocument, "height" | "width">
): Point[] => {
  const halfWidth = node.width / 2;
  const halfHeight = node.height / 2;

  return [
    { x: -halfWidth, y: -halfHeight },
    { x: halfWidth, y: -halfHeight },
    { x: halfWidth, y: halfHeight },
    { x: -halfWidth, y: halfHeight },
  ];
};

export const getPolygonPointsBounds = (
  points: readonly Point[]
): BoundsEdges => {
  const xs = points.map((point) => point.x);
  const ys = points.map((point) => point.y);

  return {
    maxX: Math.max(...xs),
    maxY: Math.max(...ys),
    minX: Math.min(...xs),
    minY: Math.min(...ys),
  };
};

const getStarPoint = (
  radiusX: number,
  radiusY: number,
  angle: number
): Point => ({
  x: Math.cos(angle) * radiusX,
  y: Math.sin(angle) * radiusY,
});

export const getStarPoints = (
  node: Pick<ShapeNodeDocument, "height" | "width">
): Point[] => {
  const outerRadiusX = node.width / 2;
  const outerRadiusY = node.height / 2;
  const innerRadiusScale = 0.45;
  const innerRadiusX = outerRadiusX * innerRadiusScale;
  const innerRadiusY = outerRadiusY * innerRadiusScale;
  const step = Math.PI / 5;
  const points = Array.from({ length: 10 }, (_, index) => {
    const isOuterPoint = index % 2 === 0;
    const angle = -Math.PI / 2 + step * index;

    return getStarPoint(
      isOuterPoint ? outerRadiusX : innerRadiusX,
      isOuterPoint ? outerRadiusY : innerRadiusY,
      angle
    );
  });

  const xs = points.map((point) => point.x);
  const ys = points.map((point) => point.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);

  return points.map((point) => ({
    x: ((point.x - minX) / (maxX - minX) - 0.5) * node.width,
    y: ((point.y - minY) / (maxY - minY) - 0.5) * node.height,
  }));
};

export const getPolygonShapePoints = (
  node: Pick<ShapeNodeDocument, "height" | "points" | "shape" | "width">
): Point[] => {
  if (node?.shape === "polygon" && node.points && node.points.length >= 3) {
    return node.points;
  }

  return getDefaultPolygonPoints(node);
};

export const getStarShapePoints = (
  node: Pick<ShapeNodeDocument, "height" | "points" | "shape" | "width">
): Point[] => {
  if (node?.shape === "star" && node.points && node.points.length >= 3) {
    return node.points;
  }

  return getStarPoints(node);
};

export const getEllipseShapeContours = (
  node: Pick<ShapeNodeDocument, "height" | "width">
): VectorContourDocument[] => {
  const radiusX = node.width / 2;
  const radiusY = node.height / 2;
  const handleX = radiusX * ELLIPSE_KAPPA;
  const handleY = radiusY * ELLIPSE_KAPPA;

  return [
    {
      closed: true,
      segments: [
        {
          handleIn: { x: -handleX, y: 0 },
          handleOut: { x: handleX, y: 0 },
          point: { x: 0, y: -radiusY },
          pointType: "smooth",
        },
        {
          handleIn: { x: 0, y: -handleY },
          handleOut: { x: 0, y: handleY },
          point: { x: radiusX, y: 0 },
          pointType: "smooth",
        },
        {
          handleIn: { x: handleX, y: 0 },
          handleOut: { x: -handleX, y: 0 },
          point: { x: 0, y: radiusY },
          pointType: "smooth",
        },
        {
          handleIn: { x: 0, y: handleY },
          handleOut: { x: 0, y: -handleY },
          point: { x: -radiusX, y: 0 },
          pointType: "smooth",
        },
      ],
    },
  ];
};

export const getClosedShapeBounds = (
  points: readonly Point[],
  strokeInset: number
): Bounds => {
  const { maxX, maxY, minX, minY } = getPolygonPointsBounds(points);

  return {
    height: maxY - minY + strokeInset * 2,
    maxX: maxX + strokeInset,
    maxY: maxY + strokeInset,
    minX: minX - strokeInset,
    minY: minY - strokeInset,
    width: maxX - minX + strokeInset * 2,
  };
};

export const toShapeContour = (
  points: readonly Point[]
): VectorContourDocument[] => [
  {
    closed: true,
    segments: points.map((point) => ({
      handleIn: { x: 0, y: 0 },
      handleOut: { x: 0, y: 0 },
      point: { x: point.x, y: point.y },
      pointType: "corner",
    })),
  },
];

export const getRelativeHandle = (
  point: Point,
  handle: Point
): VectorHandleDocument => ({
  x: handle.x - point.x,
  y: handle.y - point.y,
});

export const getRoundedPointShapeContours = (
  points: readonly Point[],
  cornerRadius: number | undefined,
  cornerRadii: readonly number[] | null | undefined = null
): VectorContourDocument[] => {
  const hasRoundedCorner = points?.some((_, index) => {
    return (
      clampCornerRadius(
        typeof cornerRadii?.[index] === "number"
          ? cornerRadii[index]
          : (cornerRadius ?? 0)
      ) > 0
    );
  });

  if (!(points?.length >= 3 && hasRoundedCorner)) {
    return toShapeContour(points);
  }

  const segments: VectorSegmentDocument[] = points.flatMap((point, index) => {
    const corner = getRoundedPointShapeCorner(
      points,
      index,
      typeof cornerRadii?.[index] === "number"
        ? cornerRadii[index]
        : (cornerRadius ?? 0)
    );

    if (!corner) {
      return [
        {
          handleIn: { x: 0, y: 0 },
          handleOut: { x: 0, y: 0 },
          point: { x: point.x, y: point.y },
          pointType: "corner" as const,
        },
      ];
    }

    return [
      {
        handleIn: { x: 0, y: 0 },
        handleOut: getRelativeHandle(corner.start, corner.controlIn),
        point: { x: corner.start.x, y: corner.start.y },
        pointType: "corner" as const,
      },
      {
        handleIn: getRelativeHandle(corner.end, corner.controlOut),
        handleOut: { x: 0, y: 0 },
        point: { x: corner.end.x, y: corner.end.y },
        pointType: "corner" as const,
      },
    ];
  });

  return [{ closed: true, segments }];
};

const pointsToClosedPath = (points: readonly Point[]) =>
  points
    .map((point, index) => `${index === 0 ? "M" : "L"} ${point.x} ${point.y}`)
    .concat("Z")
    .join(" ");

export const buildShapeNodePath = (node: ShapeNodeDocument): string => {
  switch (node.shape) {
    case "polygon":
      return (node.cornerRadius ?? 0) > 0 ||
        node.cornerRadii?.some((value) => value > 0)
        ? buildRoundedPointShapePath(
            getPolygonShapePoints(node),
            node.cornerRadius,
            node.cornerRadii
          )
        : node.points && node.points.length >= 3
          ? pointsToClosedPath(getPolygonShapePoints(node))
          : pointsToClosedPath(getDefaultPolygonPoints(node));
    case "star":
      return (node.cornerRadius ?? 0) > 0 ||
        node.cornerRadii?.some((value) => value > 0)
        ? buildRoundedPointShapePath(
            getStarShapePoints(node),
            node.cornerRadius,
            node.cornerRadii
          )
        : node.points && node.points.length >= 3
          ? pointsToClosedPath(getStarShapePoints(node))
          : pointsToClosedPath(getStarPoints(node));
    case "ellipse": {
      const radiusX = node.width / 2;
      const radiusY = node.height / 2;
      return `M ${-radiusX} 0 A ${radiusX} ${radiusY} 0 1 0 ${radiusX} 0 A ${radiusX} ${radiusY} 0 1 0 ${-radiusX} 0 Z`;
    }
    default:
      return pointsToClosedPath(getDefaultPolygonPoints(node));
  }
};
