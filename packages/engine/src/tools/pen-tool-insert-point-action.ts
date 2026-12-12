import type { VectorContourDocument } from "@punchpress/punch-schema";
import type { Point } from "../nodes/primitives/geometry-types";
import {
  getNodeLocalPoint,
  getNodeWorldPoint,
} from "../nodes/primitives/rotation";
import { replaceVectorContourSegment } from "../nodes/vector/vector-contour-operations";
import type { PenTool } from "./pen-tool";
import {
  createPlacementSession,
  getNodeContours,
  getPenDragHandle,
  isPenEditableNode,
  type PenEditableNode,
  type PenInsertTarget,
  type PenPlacementUpdateOptions,
  type PenPointTarget,
} from "./pen-tool-types";

interface InsertPointPlacement {
  anchorCanvasPoint: Point;
  anchorLocalPoint: Point;
  baseContours: VectorContourDocument[];
  currentCanvasPoint: Point;
  historyMark: string;
  nodeId: string;
  point: PenPointTarget;
}

const startInsertPointPlacement = (
  tool: PenTool,
  node: PenEditableNode,
  target: PenInsertTarget
) => {
  const bbox = tool.editor.getNodeGeometry(node.id)?.bbox;
  const insertedPoint = target.segments[target.segmentIndex]?.point;
  const historyMark = tool.editor.markHistoryStep("edit vector path");

  if (!(bbox && insertedPoint && historyMark)) {
    return null;
  }

  const anchorCanvasPoint = getNodeWorldPoint(node, bbox, insertedPoint);
  const didInsert = tool.editor.insertVectorPoint(target, node.id);

  if (!didInsert) {
    tool.editor.revertToMark(historyMark);
    return null;
  }

  const insertedNode = tool.editor.getNode(node.id);

  if (!isPenEditableNode(insertedNode)) {
    tool.editor.revertToMark(historyMark);
    return null;
  }

  tool.idleHoverTarget = null;
  tool.editor.notifyInteractionPreviewChanged();

  return {
    anchorCanvasPoint,
    anchorLocalPoint: insertedPoint,
    baseContours: getNodeContours(insertedNode),
    currentCanvasPoint: anchorCanvasPoint,
    historyMark,
    nodeId: node.id,
    point: {
      contourIndex: target.contourIndex,
      segmentIndex: target.segmentIndex,
    },
  } satisfies InsertPointPlacement;
};

const getInsertPointPlacementContours = (
  tool: PenTool,
  placement: InsertPointPlacement,
  point: Point | null | undefined,
  { dragDistancePx = 0, spaceKey = false }: PenPlacementUpdateOptions = {}
) => {
  const node = tool.editor.getNode(placement.nodeId);
  const bbox = tool.editor.getNodeGeometry(placement.nodeId)?.bbox;

  if (!(isPenEditableNode(node) && bbox && point)) {
    return placement.baseContours;
  }

  const nextCanvasPoint = {
    x: Math.round(point.x * 100) / 100,
    y: Math.round(point.y * 100) / 100,
  };

  if (spaceKey) {
    placement.anchorCanvasPoint = {
      x:
        Math.round(
          (placement.anchorCanvasPoint.x +
            (nextCanvasPoint.x - placement.currentCanvasPoint.x)) *
            100
        ) / 100,
      y:
        Math.round(
          (placement.anchorCanvasPoint.y +
            (nextCanvasPoint.y - placement.currentCanvasPoint.y)) *
            100
        ) / 100,
    };
    placement.anchorLocalPoint = {
      x:
        Math.round(
          getNodeLocalPoint(node, bbox, placement.anchorCanvasPoint).x * 100
        ) / 100,
      y:
        Math.round(
          getNodeLocalPoint(node, bbox, placement.anchorCanvasPoint).y * 100
        ) / 100,
    };
    placement.currentCanvasPoint = nextCanvasPoint;

    return replaceVectorContourSegment(getNodeContours(node), {
      contourIndex: placement.point.contourIndex,
      point: placement.anchorLocalPoint,
      segmentIndex: placement.point.segmentIndex,
    });
  }

  const currentLocalPoint = getNodeLocalPoint(node, bbox, point);
  const dragHandle = getPenDragHandle({
    anchorLocalPoint: placement.anchorLocalPoint,
    currentLocalPoint,
    dragDistancePx,
  });

  placement.currentCanvasPoint = nextCanvasPoint;

  if (!dragHandle) {
    return placement.baseContours;
  }

  return replaceVectorContourSegment(placement.baseContours, {
    contourIndex: placement.point.contourIndex,
    handleIn: {
      x: -dragHandle.x,
      y: -dragHandle.y,
    },
    handleOut: dragHandle,
    pointType: "smooth",
    segmentIndex: placement.point.segmentIndex,
  });
};

const updateInsertPointPlacement = (
  tool: PenTool,
  placement: InsertPointPlacement,
  point: Point | null | undefined,
  options: PenPlacementUpdateOptions = {}
) => {
  const nextContours = getInsertPointPlacementContours(
    tool,
    placement,
    point,
    options
  );

  return tool.editor.updateVectorContours(placement.nodeId, nextContours, {
    pinnedLocalPoint: placement.anchorLocalPoint,
    pinnedWorldPoint: placement.anchorCanvasPoint,
  });
};

const cancelInsertPointPlacement = (
  tool: PenTool,
  placement: InsertPointPlacement
) => {
  return tool.editor.revertToMark(placement.historyMark);
};

const completeInsertPointPlacement = (
  tool: PenTool,
  placement: InsertPointPlacement,
  point: Point | null | undefined,
  options: PenPlacementUpdateOptions = {}
) => {
  if (!updateInsertPointPlacement(tool, placement, point, options)) {
    return false;
  }

  return tool.editor.commitHistoryStep(placement.historyMark);
};

export const startInsertPointAction = (
  tool: PenTool,
  node: PenEditableNode,
  target: PenInsertTarget,
  point: Point
) => {
  const placement = startInsertPointPlacement(tool, node, target);

  if (!placement) {
    return null;
  }

  return createPlacementSession(
    () => cancelInsertPointPlacement(tool, placement),
    ({ point: nextPoint = point, ...options } = {}) =>
      completeInsertPointPlacement(tool, placement, nextPoint, options),
    ({ point: nextPoint = point, ...options } = {}) =>
      updateInsertPointPlacement(tool, placement, nextPoint, options)
  );
};
