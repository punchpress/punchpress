import type {
  NodeDocument,
  PathNodeDocument,
  VectorContourDocument,
} from "@punchpress/punch-schema";
import type { PathNodeWithLegacyContours } from "../vector/vector-types";

export const getPathNodeContours = (
  node: NodeDocument | PathNodeWithLegacyContours | null | undefined
): VectorContourDocument[] => {
  if (node?.type !== "path") {
    return [];
  }

  const pathNode = node as PathNodeWithLegacyContours;

  return Array.isArray(pathNode.contours) && pathNode.contours.length > 0
    ? pathNode.contours
    : [
        {
          closed: Boolean(pathNode.closed),
          segments: pathNode.segments || [],
        },
      ];
};

export const getPathNodeContour = (
  node: NodeDocument | PathNodeWithLegacyContours | null | undefined,
  contourIndex = 0
): VectorContourDocument | null => {
  return getPathNodeContours(node)[contourIndex] || null;
};

export const getPathNodePrimaryContour = (
  node: NodeDocument | PathNodeWithLegacyContours | null | undefined
): VectorContourDocument | null => {
  return getPathNodeContour(node, 0);
};

export const getPathNodeContourCount = (
  node: NodeDocument | PathNodeWithLegacyContours | null | undefined
) => {
  return getPathNodeContours(node).length;
};

export const withPathNodeContours = <TNode extends object>(
  node: TNode,
  contours: VectorContourDocument[]
): TNode & {
  closed: boolean;
  contours: VectorContourDocument[];
  segments: VectorContourDocument["segments"];
} => {
  const primaryContour = contours[0] || null;

  return {
    ...node,
    closed: primaryContour?.closed ?? false,
    contours,
    segments: primaryContour?.segments || [],
  };
};

export const normalizePathNodeContours = <
  TNode extends NodeDocument | PathNodeWithLegacyContours,
>(
  node: TNode
): TNode => {
  if (node?.type !== "path") {
    return node;
  }

  const pathNode = node as PathNodeWithLegacyContours;
  const primaryContour = Array.isArray(pathNode.contours)
    ? pathNode.contours[0]
    : null;

  // Already normalized: keep the object so undo, load, and unrelated writes
  // preserve node identity (and every cache keyed on it).
  if (
    primaryContour &&
    Array.isArray(pathNode.segments) &&
    pathNode.segments === primaryContour.segments &&
    typeof pathNode.closed === "boolean" &&
    pathNode.closed === primaryContour.closed
  ) {
    return node;
  }

  const hasLegacyContourPatch =
    Array.isArray(pathNode.segments) &&
    (pathNode.segments !== primaryContour?.segments ||
      (typeof pathNode.closed === "boolean" &&
        pathNode.closed !== primaryContour.closed));
  const contours = hasLegacyContourPatch
    ? [
        {
          closed: typeof pathNode.closed === "boolean" ? pathNode.closed : true,
          segments: pathNode.segments ?? [],
        },
      ]
    : getPathNodeContours(pathNode);

  return withPathNodeContours(pathNode as PathNodeDocument, contours) as TNode;
};
