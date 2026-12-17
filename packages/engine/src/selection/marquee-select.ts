import type { NodeDocument } from "@punchpress/punch-schema";
import type { Editor } from "../editor";
import {
  convexPolygonsOverlap,
  getConvexHull,
  type LegacyVectorNodeWithContours,
  type Point,
} from "../nodes";

type Bounds = { maxX: number; maxY: number; minX: number; minY: number };

const SPATIAL_MARQUEE_NODE_THRESHOLD = 64;

const toQueryRect = (marquee: Bounds) => {
  const minX = Math.min(marquee.minX, marquee.maxX);
  const maxX = Math.max(marquee.minX, marquee.maxX);
  const minY = Math.min(marquee.minY, marquee.maxY);
  const maxY = Math.max(marquee.minY, marquee.maxY);

  return {
    height: maxY - minY,
    maxX,
    maxY,
    minX,
    minY,
    width: maxX - minX,
  };
};

export const getNodeIdsInMarquee = (editor: Editor, marquee: Bounds) => {
  const targetIds = new Set<string>();

  if (editor.nodes.all.length > SPATIAL_MARQUEE_NODE_THRESHOLD) {
    const candidates = editor.nodes
      .getSpatialIndex()
      .queryBounds(toQueryRect(marquee));

    for (const nodeId of candidates) {
      const targetId = editor.nodes.getSelectionTargetId(nodeId);

      if (targetId) {
        targetIds.add(targetId);
      }
    }
  } else {
    for (const node of editor.nodes.all) {
      if (editor.nodes.isEffectivelyVisible(node.id)) {
        const targetId = editor.nodes.getSelectionTargetId(node.id);

        if (targetId) {
          targetIds.add(targetId);
        }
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
  const candidates =
    editor.nodes.all.length > SPATIAL_MARQUEE_NODE_THRESHOLD
      ? editor.nodes.getSpatialIndex().queryBounds(toQueryRect(marquee))
      : null;

  if (candidates && candidates.size === 0) {
    return [];
  }

  const marqueeOutline = [
    { x: marquee.minX, y: marquee.minY },
    { x: marquee.maxX, y: marquee.minY },
    { x: marquee.maxX, y: marquee.maxY },
    { x: marquee.minX, y: marquee.maxY },
  ];

  const matching: string[] = [];

  for (const node of editor.nodes.all) {
    if (
      (!candidates || candidates.has(node.id)) &&
      isEditableCurveNode(node) &&
      editor.nodes.isEffectivelyVisible(node.id) &&
      convexPolygonsOverlap(
        getConvexHull(editor.nodes.getWorldCorners(node.id)),
        marqueeOutline
      )
    ) {
      matching.push(node.id);
    }
  }

  return matching;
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
