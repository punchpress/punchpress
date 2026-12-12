import { isSamePathPoint } from "../../document/state/store/path/path-point-selection";
import type { Editor } from "../../editor";
import type { VectorPathPoint } from "./types";

const getSelectedDetectedCornerControl = (
  editor: Editor,
  nodeId: string | null | undefined,
  selectedPoint: VectorPathPoint | null | undefined
) => {
  const control =
    nodeId && selectedPoint
      ? editor.getPathPointCornerControl(nodeId, selectedPoint)
      : null;

  return control && "kind" in control && control.kind === "detected"
    ? control
    : null;
};

const isPointInSelectedDetectedCorner = (
  editor: Editor,
  nodeId: string | null | undefined,
  selectedPoint: VectorPathPoint | null | undefined,
  point: VectorPathPoint | null | undefined
) => {
  const control = getSelectedDetectedCornerControl(
    editor,
    nodeId,
    selectedPoint
  );

  return Boolean(
    control &&
    point &&
    "contourIndex" in control &&
    "startIndex" in control &&
    "endIndex" in control &&
    control.contourIndex === point.contourIndex &&
    (control.startIndex === point.segmentIndex ||
      control.endIndex === point.segmentIndex)
  );
};

export const shouldShowSelectedAnchorForPoint = (
  editor: Editor,
  nodeId: string | null | undefined,
  selectedPoints: readonly VectorPathPoint[] | null | undefined,
  selectedPoint: VectorPathPoint | null | undefined,
  point: VectorPathPoint | null | undefined
) => {
  if (!(
    point &&
    selectedPoints?.some((currentPoint) => isSamePathPoint(currentPoint, point))
  )) {
    return false;
  }

  return !isPointInSelectedDetectedCorner(editor, nodeId, selectedPoint, point);
};

export const shouldShowBezierHandlesForPoint = (
  editor: Editor,
  nodeId: string | null | undefined,
  selectedPoint: VectorPathPoint | null | undefined,
  point: VectorPathPoint | null | undefined
) => {
  if (!(nodeId && selectedPoint && point)) {
    return false;
  }

  if (isPointInSelectedDetectedCorner(editor, nodeId, selectedPoint, point)) {
    return false;
  }

  return isSamePathPoint(selectedPoint, point);
};
