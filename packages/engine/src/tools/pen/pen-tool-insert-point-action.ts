import type { VectorContourDocument } from "@punchpress/punch-schema";
import {
  getNodeLocalPoint,
  getNodeWorldPoint,
  type Point,
  replaceVectorContourSegment,
} from "../../nodes";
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
  const bbox = tool.editor.nodes.getGeometry(node.id)?.bbox;
  const insertedPoint = target.segments[target.segmentIndex]?.point;
  const historyMark = tool.editor.history.mark("edit vector path");

  if (!(bbox && insertedPoint && historyMark)) {
    return null;
  }

  const anchorCanvasPoint = getNodeWorldPoint(node, bbox, insertedPoint);
  const didInsert = tool.editor.document.paths.points.insertVector(
    target,
    node.id
  );

  if (!didInsert) {
    tool.editor.history.revertToMark(historyMark);
    return null;
  }

  const insertedNode = tool.editor.nodes.get(node.id);

  if (!isPenEditableNode(insertedNode)) {
    tool.editor.history.revertToMark(historyMark);
    return null;
  }

  tool.idleHoverTarget = null;
  tool.editor.selection.preview.notifyInteractionChanged();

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
  {
    dragDistancePx = 0,
    preserveAspectRatio: constrainAngle,
    spaceKey = false,
  }: PenPlacementUpdateOptions = {}
) => {
  const node = tool.editor.nodes.get(placement.nodeId);
  const bbox = tool.editor.nodes.getGeometry(placement.nodeId)?.bbox;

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

    placement.baseContours = replaceVectorContourSegment(
      placement.baseContours,
      {
        contourIndex: placement.point.contourIndex,
        point: placement.anchorLocalPoint,
        segmentIndex: placement.point.segmentIndex,
      }
    );
    return replaceVectorContourSegment(getNodeContours(node), {
      ...placement.point,
      point: placement.anchorLocalPoint,
    });
  }

  const currentLocalPoint = getNodeLocalPoint(node, bbox, point);
  const dragHandle = getPenDragHandle({
    constrainAngle,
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

  return tool.editor.document.paths.updateContours(
    placement.nodeId,
    nextContours,
    {
      pinnedLocalPoint: placement.anchorLocalPoint,
      pinnedWorldPoint: placement.anchorCanvasPoint,
    }
  );
};

const cancelInsertPointPlacement = (
  tool: PenTool,
  placement: InsertPointPlacement
) => {
  return tool.editor.history.revertToMark(placement.historyMark);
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

  return tool.editor.history.commit(placement.historyMark);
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
