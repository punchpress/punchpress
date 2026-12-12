import type {
  PathNodeDocument,
  ShapeNodeDocument,
  VectorContourDocument,
  VectorNodeDocument,
} from "@punchpress/punch-schema";
import { buildNodeCapabilityGeometry } from "../../nodes/node-capabilities";
import type { Bounds } from "../../nodes/primitives/geometry-types";
import { round } from "../../nodes/primitives/math";
import type {
  PaperMatrixLike,
  PaperPathLike,
  PaperPointLike,
  PaperScopeLike,
} from "../../nodes/primitives/paper-types";
import {
  getNodeRotation,
  getNodeScaleX,
  getNodeScaleY,
  getNodeX,
  getNodeY,
} from "../../nodes/text/model";

export const BOOLEAN_OPERATIONS = [
  "unite",
  "subtract",
  "intersect",
  "exclude",
] as const;

export type BooleanOperation = (typeof BOOLEAN_OPERATIONS)[number];

export interface BooleanSourceEntry {
  node: PathNodeDocument | ShapeNodeDocument | VectorNodeDocument;
  pathNodes: PathNodeDocument[];
}

export const roundBooleanCoordinate = (value: number) => {
  return round(value, 3);
};

const roundHandle = (point: { x: number; y: number }) => {
  return {
    x: roundBooleanCoordinate(point.x),
    y: roundBooleanCoordinate(point.y),
  };
};

const transformHandle = (
  matrix: PaperMatrixLike,
  point: PaperPointLike,
  handle: PaperPointLike
) => {
  const transformedPoint = matrix.transform(point);
  const transformedHandlePoint = matrix.transform(point.add(handle));

  return transformedHandlePoint.subtract(transformedPoint);
};

export const createContourFromPaperPath = (
  path: PaperPathLike,
  center: PaperPointLike
): VectorContourDocument => {
  const matrix = path.globalMatrix;

  return {
    closed: path.closed,
    segments: path.segments.map((segment) => {
      const transformedPoint = matrix.transform(segment.point);
      const handleIn = transformHandle(matrix, segment.point, segment.handleIn);
      const handleOut = transformHandle(
        matrix,
        segment.point,
        segment.handleOut
      );

      return {
        handleIn: roundHandle(handleIn),
        handleOut: roundHandle(handleOut),
        point: roundHandle(transformedPoint.subtract(center)),
        pointType: segment.isSmooth() ? "smooth" : "corner",
      };
    }),
  };
};

export const getPaperResultPaths = (item: PaperPathLike): PaperPathLike[] => {
  if (item.className === "CompoundPath") {
    return item.children.filter((child) => {
      return child.className === "Path" && child.segments.length > 0;
    });
  }

  if (item.className === "Path") {
    return item.segments.length > 0 ? [item] : [];
  }

  return [];
};

const applyLeafNodeTransform = (
  scope: PaperScopeLike,
  item: PaperPathLike,
  node: PathNodeDocument | ShapeNodeDocument,
  bbox: Bounds
) => {
  const center = new scope.Point(
    (bbox.minX + bbox.maxX) / 2,
    (bbox.minY + bbox.maxY) / 2
  );
  const rotation = getNodeRotation(node) || 0;
  const scaleX = getNodeScaleX(node) ?? 1;
  const scaleY = getNodeScaleY(node) ?? 1;

  if (rotation) {
    item.rotate(rotation, center);
  }

  if (scaleX !== 1 || scaleY !== 1) {
    item.scale(scaleX, scaleY, center);
  }

  item.translate(new scope.Point(getNodeX(node), getNodeY(node)));
};

const createPaperItemFromLeafNode = (
  scope: PaperScopeLike,
  node: PathNodeDocument | ShapeNodeDocument
): PaperPathLike | null => {
  const geometry = buildNodeCapabilityGeometry(node, null);

  if (!(geometry?.bbox && geometry.paths.length > 0)) {
    return null;
  }

  const pathItems = geometry.paths
    .map((path) => scope.PathItem.create(path.d))
    .filter((item): item is PaperPathLike => Boolean(item));

  if (pathItems.length === 0) {
    return null;
  }

  const item =
    pathItems.length === 1
      ? pathItems[0]
      : pathItems.reduce((compoundPath, pathItem) => {
          pathItem.addTo(compoundPath);
          return compoundPath;
        }, new scope.CompoundPath());

  item.fillRule =
    node.type === "path" && node.fillRule === "evenodd" ? "evenodd" : "nonzero";
  applyLeafNodeTransform(scope, item, node, geometry.bbox);
  return item;
};

export const createPaperItemFromSource = (
  scope: PaperScopeLike,
  source: BooleanSourceEntry
): PaperPathLike | null => {
  if (source.node.type === "path" || source.node.type === "shape") {
    return createPaperItemFromLeafNode(scope, source.node);
  }

  const childItems = source.pathNodes
    .map((pathNode) => createPaperItemFromLeafNode(scope, pathNode))
    .filter((item): item is PaperPathLike => Boolean(item));

  if (childItems.length === 0) {
    return null;
  }

  if (childItems.length === 1) {
    return childItems[0];
  }

  const compoundPath = new scope.CompoundPath();

  for (const childItem of childItems) {
    childItem.addTo(compoundPath);
  }

  compoundPath.fillRule = source.pathNodes.some(
    (pathNode) => pathNode.fillRule === "evenodd"
  )
    ? "evenodd"
    : "nonzero";

  return compoundPath;
};

export const performBooleanOperation = (
  operation: BooleanOperation,
  sourceItems: readonly PaperPathLike[]
): PaperPathLike | null => {
  const [firstItem, ...restItems] = sourceItems;

  if (!firstItem) {
    return null;
  }

  if (operation === "subtract") {
    return restItems.reduce((resultItem, item) => {
      return resultItem.subtract(item);
    }, firstItem);
  }

  let methodName: "unite" | "intersect" | "exclude" = "exclude";

  if (operation === "unite") {
    methodName = "unite";
  } else if (operation === "intersect") {
    methodName = "intersect";
  }

  return restItems.reduce((resultItem, item) => {
    return resultItem[methodName](item);
  }, firstItem);
};
