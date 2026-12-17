import type {
  NodeDocument,
  VectorContourDocument,
  VectorPointTypeDocument,
  VectorSegmentDocument,
} from "@punchpress/punch-schema";
import type { Editor } from "../../editor";
import {
  deleteVectorPoint as deleteVectorPointOnContours,
  getPathNodeContours,
  getUniformVectorCornerRadius,
  insertVectorPoint as insertVectorPointOnContours,
  type LegacyVectorNodeWithContours,
  type PathEditingPointRef,
  setVectorPointCornerRadius,
  setVectorPointType as setVectorPointTypeOnContours,
} from "../../nodes";
import { updateVectorContours } from "./editable-path-actions";

export interface PathPointInsertTarget {
  contourIndex: number;
  segmentIndex: number;
  segments: VectorSegmentDocument[];
}

export const getContourOwnedContours = (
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

const toDescendingDeletionOrder = (
  points: readonly PathEditingPointRef[] | null | undefined
) => {
  return [...(points || [])].sort((a, b) => {
    if (a.contourIndex !== b.contourIndex) {
      return b.contourIndex - a.contourIndex;
    }

    return b.segmentIndex - a.segmentIndex;
  });
};

export const deleteSelectedPointsFromContours = (
  contours: VectorContourDocument[],
  points: readonly PathEditingPointRef[]
) => {
  let nextContours = contours;
  let selectedPoint: PathEditingPointRef | null = null;
  let didDelete = false;

  for (const point of toDescendingDeletionOrder(points)) {
    const result = deleteVectorPointOnContours(nextContours, {
      contourIndex: point.contourIndex,
      segmentIndex: point.segmentIndex,
    });

    if (result.contours === nextContours) {
      continue;
    }

    nextContours = result.contours;
    selectedPoint = result.selectedPoint;
    didDelete = true;
  }

  return {
    contours: nextContours,
    didDelete,
    selectedPoint,
  };
};

const insertPointIntoContours = (
  baseContours: VectorContourDocument[],
  target: PathPointInsertTarget
) => {
  const inheritedCornerRadius = getUniformVectorCornerRadius(baseContours);
  const insertedContours = insertVectorPointOnContours(baseContours, {
    ...target,
    segments: target.segments,
  });

  return typeof inheritedCornerRadius === "number" &&
    target.segments[target.segmentIndex]?.pointType === "corner"
    ? setVectorPointCornerRadius(
        insertedContours,
        {
          contourIndex: target.contourIndex,
          segmentIndex: target.segmentIndex,
        },
        inheritedCornerRadius
      ) || insertedContours
    : insertedContours;
};

export const setVectorPointType = (
  editor: Editor,
  nodeId: string,
  point: PathEditingPointRef | null | undefined,
  pointType: VectorPointTypeDocument
) => {
  return point
    ? setVectorPointTypes(editor, nodeId, [point], pointType)
    : false;
};

export const setVectorPointTypes = (
  editor: Editor,
  nodeId: string,
  points: readonly PathEditingPointRef[] | null | undefined,
  pointType: VectorPointTypeDocument
) => {
  const contours = getContourOwnedContours(editor.nodes.get(nodeId));
  if (!(contours && points?.length)) return false;
  const next = points.reduce(
    (current, { contourIndex, segmentIndex }) =>
      setVectorPointTypeOnContours(current, {
        contourIndex,
        pointType,
        segmentIndex,
      }),
    contours
  );
  return updateVectorContours(editor, nodeId, next);
};

export const insertVectorPoint = (
  editor: Editor,
  nodeId: string,
  target: PathPointInsertTarget | null | undefined
) => {
  const contours = getContourOwnedContours(editor.nodes.get(nodeId));
  if (!(contours && target)) return false;
  editor.run(() => {
    updateVectorContours(
      editor,
      nodeId,
      insertPointIntoContours(contours, target)
    );
    editor.getState().setPathEditingPoint({
      contourIndex: target.contourIndex,
      segmentIndex: target.segmentIndex,
    });
  });

  return true;
};

export const deleteVectorPoint = (
  editor: Editor,
  nodeId: string,
  point: PathEditingPointRef | null | undefined
) => {
  const node = editor.nodes.get(nodeId);
  const contours = getContourOwnedContours(node);

  if (!(
    node &&
    contours &&
    point &&
    (node.type === "path" || node.type === "vector")
  )) {
    return false;
  }

  const result = deleteVectorPointOnContours(contours, {
    contourIndex: point.contourIndex,
    segmentIndex: point.segmentIndex,
  });

  editor.run(() => {
    if (result.contours.length === 0) {
      editor.getState().deleteNodeById(nodeId);
      return;
    }

    updateVectorContours(editor, nodeId, result.contours);
    editor.getState().setPathEditingPoint(result.selectedPoint);
  });

  return true;
};

export const getVectorPointType = (
  editor: Editor,
  nodeId: string,
  point: PathEditingPointRef | null | undefined
): VectorPointTypeDocument | null => {
  const node = editor.nodes.get(nodeId);
  const contours = getContourOwnedContours(node);

  if (!(contours && point)) {
    return null;
  }

  return (
    contours[point.contourIndex]?.segments[point.segmentIndex]?.pointType ||
    null
  );
};
