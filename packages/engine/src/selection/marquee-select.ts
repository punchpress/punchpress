import type { NodeDocument } from "@punchpress/punch-schema";
import type { Editor } from "../editor";
import type { LegacyVectorNodeWithContours } from "../nodes/node-capabilities-types";
import {
  convexPolygonsOverlap,
  getConvexHull,
} from "../nodes/primitives/convex-polygon";
import type { Point } from "../nodes/primitives/geometry-types";

type Bounds = { maxX: number; maxY: number; minX: number; minY: number };

// Pointer marquee: the selection targets whose whole rotated outline sits
// inside the marquee.
export const getNodeIdsInMarquee = (editor: Editor, marquee: Bounds) => {
  const targetIds = new Set<string>();

  for (const node of editor.nodes) {
    if (editor.isNodeEffectivelyVisible(node.id)) {
      const targetId = editor.getSelectionTargetNodeId(node.id);

      if (targetId) {
        targetIds.add(targetId);
      }
    }
  }

  return [...targetIds].filter((nodeId) => {
    const corners = editor.getNodeWorldCorners(nodeId);

    return (
      corners.length > 0 &&
      corners.every((point: Point) => {
        return (
          point.x >= marquee.minX &&
          point.x <= marquee.maxX &&
          point.y >= marquee.minY &&
          point.y <= marquee.maxY
        );
      })
    );
  });
};

// Node tool marquee: visible curve layers whose rotated outline crosses the
// marquee.
export const getCurveNodeIdsTouchingMarquee = (
  editor: Editor,
  marquee: Bounds
) => {
  const marqueeOutline = [
    { x: marquee.minX, y: marquee.minY },
    { x: marquee.maxX, y: marquee.minY },
    { x: marquee.maxX, y: marquee.maxY },
    { x: marquee.minX, y: marquee.maxY },
  ];

  return editor.nodes
    .filter((node: NodeDocument) => {
      return (
        isEditableCurveNode(node) &&
        editor.isNodeEffectivelyVisible(node.id) &&
        convexPolygonsOverlap(
          getConvexHull(editor.getNodeWorldCorners(node.id)),
          marqueeOutline
        )
      );
    })
    .map((node: NodeDocument) => node.id);
};

export const isEditableCurveNode = (node: NodeDocument | null | undefined) => {
  return (
    node?.type === "path" ||
    node?.type === "shape" ||
    (node?.type === "vector" &&
      Array.isArray((node as LegacyVectorNodeWithContours).contours) &&
      ((node as LegacyVectorNodeWithContours).contours?.length ?? 0) > 0)
  );
};
