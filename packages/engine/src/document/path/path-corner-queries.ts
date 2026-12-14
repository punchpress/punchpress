import type {
  NodeDocument,
  VectorContourDocument,
} from "@punchpress/punch-schema";
import type { Editor } from "../../editor";
import {
  canRoundShapePoint,
  canRoundVectorPoint,
  getEligibleVectorCornerPoints,
  getPathNodeContours,
  getShapeCornerRadiusSummaryForPoints,
  getShapeEditablePathContours,
  getShapePointCornerControl,
  getStableVectorCornerRadiusMax,
  getVectorCornerRadiusSummary,
  getVectorPointCornerControl,
  type LegacyVectorNodeWithContours,
  type PathEditingPointRef,
} from "../../nodes";

export const getScopedCornerPoints = (editor: Editor, nodeId: string) => {
  return editor.tools.pathEditing.points.length > 0 &&
    (!editor.tools.pathEditing.nodeId ||
      editor.tools.pathEditing.nodeId === nodeId)
    ? editor.tools.pathEditing.points
    : null;
};

const getScopedCornerSummaryPoints = (
  editor: Editor,
  nodeId: string,
  contours: VectorContourDocument[]
) => {
  const scopedPoints = getScopedCornerPoints(editor, nodeId);

  if (!scopedPoints?.length) {
    return null;
  }

  return getEligibleVectorCornerPoints(contours, scopedPoints).length > 0
    ? scopedPoints
    : null;
};

export const getContourOwnedNodeContours = (
  node: NodeDocument | null | undefined
): VectorContourDocument[] | null => {
  if (node?.type === "path") {
    return getPathNodeContours(node);
  }

  if (node?.type === "vector") {
    return (node as LegacyVectorNodeWithContours).contours ?? [];
  }

  return null;
};

export const canRoundPathPoint = (
  editor: Editor,
  nodeId: string,
  point: PathEditingPointRef | null | undefined
) => {
  const node = editor.nodes.get(nodeId);

  if (!point) {
    return false;
  }

  if (node?.type === "shape") {
    return canRoundShapePoint(node, point);
  }

  const contours = getContourOwnedNodeContours(node);
  return contours ? canRoundVectorPoint(contours, point) : false;
};

export const getPathPointCornerControl = (
  editor: Editor,
  nodeId: string,
  point: PathEditingPointRef | null | undefined
) => {
  const node = editor.nodes.get(nodeId);

  if (!point) {
    return null;
  }

  if (node?.type === "shape") {
    return getShapePointCornerControl(node, point);
  }

  const contours = getContourOwnedNodeContours(node);
  return contours ? getVectorPointCornerControl(contours, point) : null;
};

export const getPathPointCornerRadius = (
  editor: Editor,
  nodeId: string,
  point: PathEditingPointRef | null | undefined
) => {
  return getPathPointCornerControl(editor, nodeId, point)?.currentRadius ?? 0;
};

export const getPathCornerRadiusSummary = (editor: Editor, nodeId: string) => {
  const node = editor.nodes.get(nodeId);

  if (!node) {
    return null;
  }

  if (node.type === "shape") {
    return getShapeCornerRadiusSummaryForPoints(
      node,
      getScopedCornerSummaryPoints(
        editor,
        nodeId,
        getShapeEditablePathContours(node) ?? []
      )
    );
  }

  const contours = getContourOwnedNodeContours(node);

  if (!contours) {
    return null;
  }

  return getVectorCornerRadiusSummary(
    contours,
    getScopedCornerSummaryPoints(editor, nodeId, contours)
  );
};

export const getPathCornerRadiusStableMax = (
  editor: Editor,
  nodeId: string
) => {
  const node = editor.nodes.get(nodeId);

  if (!node) {
    return 0;
  }

  if (node.type === "shape") {
    return (
      getShapeCornerRadiusSummaryForPoints(
        node,
        getScopedCornerSummaryPoints(
          editor,
          nodeId,
          getShapeEditablePathContours(node) ?? []
        )
      )?.max || 0
    );
  }

  const contours = getContourOwnedNodeContours(node);

  if (!contours) {
    return 0;
  }

  return getStableVectorCornerRadiusMax(
    contours,
    getScopedCornerSummaryPoints(editor, nodeId, contours)
  );
};
