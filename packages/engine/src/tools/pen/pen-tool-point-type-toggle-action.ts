import type { VectorContourDocument } from "@punchpress/punch-schema";
import {
  getNodeLocalPoint,
  getNodeWorldPoint,
  type Point,
  setVectorPointHandlesFromAnchorDrag,
} from "../../nodes";
import type { PenTool } from "./pen-tool";
import {
  createPlacementSession,
  getNodeContour,
  getNodeContours,
  getPenDragHandle,
  isPenEditableNode,
  type PenEditableNode,
  type PenPlacementUpdateOptions,
  type PenPointTarget,
} from "./pen-tool-types";

interface PointTypeTogglePlacement {
  anchorCanvasPoint: Point;
  anchorLocalPoint: Point;
  baseContours: VectorContourDocument[];
  historyMark: string | null;
  initialPointType: "corner" | "smooth";
  nodeId: string;
  point: PenPointTarget;
}

const startPointTypeTogglePlacement = (
  tool: PenTool,
  node: PenEditableNode,
  target: PenPointTarget
) => {
  const bbox = tool.editor.nodes.getGeometry(node.id)?.bbox;
  const segment = getNodeContour(node, target.contourIndex)?.segments[
    target.segmentIndex
  ];

  if (!(bbox && segment)) {
    return null;
  }

  return {
    anchorCanvasPoint: getNodeWorldPoint(node, bbox, segment.point),
    anchorLocalPoint: segment.point,
    baseContours: getNodeContours(node),
    historyMark: null,
    initialPointType: segment.pointType || "corner",
    nodeId: node.id,
    point: target,
  } satisfies PointTypeTogglePlacement;
};

const ensurePointTypeTogglePlacementHistory = (
  tool: PenTool,
  placement: PointTypeTogglePlacement
) => {
  if (placement.historyMark) {
    return true;
  }

  const historyMark = tool.editor.history.mark("edit vector path");

  if (!historyMark) {
    return false;
  }

  placement.historyMark = historyMark;
  tool.editor.tools.pathEditing.setPoint(placement.point);
  return true;
};

const getPointTypeTogglePlacementContours = (
  tool: PenTool,
  placement: PointTypeTogglePlacement,
  point: Point | null | undefined,
  {
    dragDistancePx = 0,
    preserveAspectRatio: constrainAngle,
  }: PenPlacementUpdateOptions = {}
) => {
  const node = tool.editor.nodes.get(placement.nodeId);
  const bbox = tool.editor.nodes.getGeometry(placement.nodeId)?.bbox;

  if (!(isPenEditableNode(node) && bbox && point)) {
    return placement.baseContours;
  }

  const currentLocalPoint = getNodeLocalPoint(node, bbox, point);
  const dragHandle = getPenDragHandle({
    constrainAngle,
    anchorLocalPoint: placement.anchorLocalPoint,
    currentLocalPoint,
    dragDistancePx,
  });

  if (!dragHandle) {
    return placement.baseContours;
  }

  return setVectorPointHandlesFromAnchorDrag(placement.baseContours, {
    contourIndex: placement.point.contourIndex,
    segmentIndex: placement.point.segmentIndex,
    value: dragHandle,
  });
};

const updatePointTypeTogglePlacement = (
  tool: PenTool,
  placement: PointTypeTogglePlacement,
  point: Point | null | undefined,
  options: PenPlacementUpdateOptions = {}
) => {
  if (placement.initialPointType !== "corner") {
    return false;
  }

  const nextContours = getPointTypeTogglePlacementContours(
    tool,
    placement,
    point,
    options
  );

  if (nextContours === placement.baseContours && !placement.historyMark) {
    return false;
  }

  if (!ensurePointTypeTogglePlacementHistory(tool, placement)) {
    return false;
  }

  return tool.editor.document.paths.updateContours(
    placement.nodeId,
    nextContours
  );
};

const cancelPointTypeTogglePlacement = (
  tool: PenTool,
  placement: PointTypeTogglePlacement
) => {
  if (!placement.historyMark) {
    return false;
  }

  return tool.editor.history.revertToMark(placement.historyMark);
};

const completePointTypeTogglePlacement = (
  tool: PenTool,
  placement: PointTypeTogglePlacement,
  point: Point | null | undefined,
  options: PenPlacementUpdateOptions = {}
) => {
  const didAuthorHandles =
    placement.initialPointType === "corner"
      ? updatePointTypeTogglePlacement(tool, placement, point, options)
      : false;

  if (didAuthorHandles && placement.historyMark) {
    return tool.editor.history.commit(placement.historyMark);
  }

  if (placement.historyMark) {
    tool.editor.history.revertToMark(placement.historyMark);
    placement.historyMark = null;
  }

  const node = tool.editor.nodes.get(placement.nodeId);
  const segment = getNodeContour(node, placement.point.contourIndex)?.segments[
    placement.point.segmentIndex
  ];

  if (!segment) {
    return false;
  }

  const nextPointType = segment.pointType === "smooth" ? "corner" : "smooth";

  tool.editor.tools.pathEditing.setPoint(placement.point);
  const didToggle = tool.editor.document.paths.points.setType(
    nextPointType,
    placement.nodeId,
    placement.point
  );

  if (!didToggle) {
    return false;
  }

  tool.idleHoverTarget = null;
  tool.editor.selection.preview.notifyInteractionChanged();
  return true;
};

export const startPointTypeToggleAction = (
  tool: PenTool,
  node: PenEditableNode,
  target: PenPointTarget,
  point: Point
) => {
  const placement = startPointTypeTogglePlacement(tool, node, target);

  if (!placement) {
    return null;
  }

  return createPlacementSession(
    () => cancelPointTypeTogglePlacement(tool, placement),
    ({ point: nextPoint = point, ...options } = {}) =>
      completePointTypeTogglePlacement(tool, placement, nextPoint, options),
    ({ point: nextPoint = point, ...options } = {}) =>
      updatePointTypeTogglePlacement(tool, placement, nextPoint, options)
  );
};
