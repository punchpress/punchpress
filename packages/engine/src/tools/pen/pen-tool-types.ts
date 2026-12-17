import type {
  NodeDocument,
  PathNodeDocument,
  VectorContourDocument,
} from "@punchpress/punch-schema";
import type { Editor } from "../../editor";
import { round } from "../../math";
import {
  constrainHandleAngle,
  getGestureTolerancePx,
  getPathNodeContours,
  hasPointerMovedWithin,
  type LegacyVectorNodeWithContours,
  type Point,
} from "../../nodes";

export type PenEditableNode = LegacyVectorNodeWithContours | PathNodeDocument;

export interface PenPointTarget {
  contourIndex: number;
  segmentIndex: number;
}

export interface PenContinuationTarget extends PenPointTarget {
  endpoint: "end" | "start";
}

export interface PenInsertTarget extends PenPointTarget {
  segments: VectorContourDocument["segments"];
}

export interface PenPlacementUpdateOptions {
  dragDistancePx?: number;
  point?: Point;
  preserveAspectRatio?: boolean;
  spaceKey?: boolean;
}

export type PenHoverIntent =
  | "add"
  | "close"
  | "continue"
  | "convert-to-corner"
  | "convert-to-smooth"
  | "delete";

export interface PenDraftPlacement {
  anchorCanvasPoint: Point;
  anchorLocalPoint: Point;
  currentCanvasPoint: Point;
  dragHandle: Point | null;
  kind: "first-point" | "next-point";
  target: null | {
    segmentIndex: number;
    type: "start-anchor";
  };
}

export interface PenAuthoringSession {
  contourIndex: number;
  draft: PenDraftPlacement | null;
  hasAuthoredChange: boolean;
  hasPlacedInitialPoint: boolean;
  historyName: string;
  historyMark: string | null;
  hoverPoint: Point | null;
  hoverTarget: PenDraftPlacement["target"];
  nodeId: string;
}

export interface PenHoverState {
  contourIndex: number;
  intent: PenHoverIntent;
  nodeId: string;
  point: Point;
  role: "anchor" | "segment";
  segmentIndex: number;
}

export const isPenEditableNode = (
  node: NodeDocument | null | undefined
): node is PenEditableNode => {
  return node?.type === "path" || node?.type === "vector";
};

export const isPenSelectionActive = (
  editor: Editor,
  node: NodeDocument | null | undefined
): node is PenEditableNode => {
  if (!isPenEditableNode(node)) {
    return false;
  }

  return editor.selection.ids.some((selectedNodeId: string) => {
    return (
      selectedNodeId === node.id ||
      editor.nodes.isDescendantOf(node.id, selectedNodeId)
    );
  });
};

export const getNodeContours = (
  node: NodeDocument | PenEditableNode | null | undefined
): VectorContourDocument[] => {
  if (node?.type === "path") {
    return getPathNodeContours(node);
  }

  if (node?.type === "vector") {
    return (node as LegacyVectorNodeWithContours).contours ?? [];
  }

  return [];
};

export const getNodeContour = (
  node: NodeDocument | PenEditableNode | null | undefined,
  contourIndex: number
) => {
  return getNodeContours(node)[contourIndex] || null;
};

export const getContourSegmentCount = (
  node: NodeDocument | PenEditableNode | null | undefined,
  contourIndex: number
) => {
  return getNodeContour(node, contourIndex)?.segments.length || 0;
};

export const getZeroHandle = (): Point => ({ x: 0, y: 0 });

export const isSamePoint = (a: Point, b: Point) => {
  return hasPointerMovedWithin(a, b, "pointEpsilon");
};

export const roundHandle = (handle: Point): Point => {
  return {
    x: round(handle.x, 2),
    y: round(handle.y, 2),
  };
};

export const getPenDragHandle = ({
  anchorLocalPoint,
  currentLocalPoint,
  constrainAngle,
  dragDistancePx = 0,
}: {
  anchorLocalPoint: Point;
  currentLocalPoint: Point;
  constrainAngle?: boolean;
  dragDistancePx?: number;
}) => {
  if (dragDistancePx < getGestureTolerancePx("penHandleLength")) {
    return null;
  }

  const vector = {
    x: currentLocalPoint.x - anchorLocalPoint.x,
    y: currentLocalPoint.y - anchorLocalPoint.y,
  };
  return roundHandle(constrainAngle ? constrainHandleAngle(vector) : vector);
};

export const createPlacementSession = <TResult>(
  onCancel: () => TResult,
  onComplete: (options?: PenPlacementUpdateOptions) => TResult,
  onUpdate: (options?: PenPlacementUpdateOptions) => TResult
) => {
  return {
    cancel: onCancel,
    cancelOnEscape: true,
    complete: onComplete,
    update: onUpdate,
  };
};
