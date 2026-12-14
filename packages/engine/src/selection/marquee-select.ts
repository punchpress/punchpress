import type { NodeDocument } from "@punchpress/punch-schema";
import type { Editor } from "../editor";
import {
  convexPolygonsOverlap,
  getConvexHull,
  type LegacyVectorNodeWithContours,
  type Point,
} from "../nodes";

type Bounds = { maxX: number; maxY: number; minX: number; minY: number };

export const getNodeIdsInMarquee = (editor: Editor, marquee: Bounds) => {
  const targetIds = new Set<string>();

  for (const node of editor.nodes.all) {
    if (editor.nodes.isEffectivelyVisible(node.id)) {
      const targetId = editor.nodes.getSelectionTargetId(node.id);

      if (targetId) {
        targetIds.add(targetId);
      }
    }
  }

  return [...targetIds].filter((nodeId) => {
    const corners = editor.nodes.getWorldCorners(nodeId);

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

  return editor.nodes.all
    .filter((node: NodeDocument) => {
      return (
        isEditableCurveNode(node) &&
        editor.nodes.isEffectivelyVisible(node.id) &&
        convexPolygonsOverlap(
          getConvexHull(editor.nodes.getWorldCorners(node.id)),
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
