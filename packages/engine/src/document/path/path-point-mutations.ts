import type {
  NodeDocument,
  VectorContourDocument,
  VectorPointTypeDocument,
  VectorSegmentDocument,
} from "@punchpress/punch-schema";
import type { Editor } from "../../editor";
import type {
  LegacyVectorNodeWithContours,
  PathEditingPointRef,
} from "../../nodes/node-capabilities-types";
import { getPathNodeContours } from "../../nodes/path/path-contours";
import {
  deleteVectorPoint as deleteVectorPointOnContours,
  setVectorPointType as setVectorPointTypeOnContours,
} from "../../nodes/vector/point-edit";
import { insertVectorPoint as insertVectorPointOnContours } from "../../nodes/vector/point-insert";
import {
  getUniformVectorCornerRadius,
  setVectorPointCornerRadius,
} from "../../nodes/vector/vector-corner-controls";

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
  const node = editor.getNode(nodeId);

  if (!(node && point && (node.type === "path" || node.type === "vector"))) {
    return false;
  }

  const nodeType = node.type;
  editor.run(() => {
    editor.getState().updateNodeById(nodeId, (currentNode: NodeDocument) => {
      if (currentNode.type !== nodeType) {
        return currentNode;
      }

      const contours = getContourOwnedContours(currentNode) ?? [];

      return {
        ...currentNode,
        contours: setVectorPointTypeOnContours(contours, {
          contourIndex: point.contourIndex,
          pointType,
          segmentIndex: point.segmentIndex,
        }),
      } as NodeDocument;
    });
  });

  return true;
};

export const setVectorPointTypes = (
  editor: Editor,
  nodeId: string,
  points: readonly PathEditingPointRef[] | null | undefined,
  pointType: VectorPointTypeDocument
) => {
  const node = editor.getNode(nodeId);

  if (!(
    node &&
    points &&
    points.length > 0 &&
    (node.type === "path" || node.type === "vector")
  )) {
    return false;
  }

  const nodeType = node.type;
  editor.run(() => {
    editor.getState().updateNodeById(nodeId, (currentNode: NodeDocument) => {
      if (currentNode.type !== nodeType) {
        return currentNode;
      }

      const contours = points.reduce(
        (nextContours, point) => {
          return setVectorPointTypeOnContours(nextContours, {
            contourIndex: point.contourIndex,
            pointType,
            segmentIndex: point.segmentIndex,
          });
        },
        getContourOwnedContours(currentNode) ?? []
      );

      return {
        ...currentNode,
        contours,
      } as NodeDocument;
    });
  });

  return true;
};

export const insertVectorPoint = (
  editor: Editor,
  nodeId: string,
  target: PathPointInsertTarget | null | undefined
) => {
  const node = editor.getNode(nodeId);

  if (!(node && target && (node.type === "path" || node.type === "vector"))) {
    return false;
  }

  const nodeType = node.type;
  editor.run(() => {
    editor.getState().updateNodeById(nodeId, (currentNode: NodeDocument) => {
      if (currentNode.type !== nodeType) {
        return currentNode;
      }

      return {
        ...currentNode,
        contours: insertPointIntoContours(
          getContourOwnedContours(currentNode) ?? [],
          target
        ),
      } as NodeDocument;
    });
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
  const node = editor.getNode(nodeId);
  const contours = getContourOwnedContours(node);

  if (!(
    node &&
    contours &&
    point &&
    (node.type === "path" || node.type === "vector")
  )) {
    return false;
  }

  const nodeType = node.type;
  const result = deleteVectorPointOnContours(contours, {
    contourIndex: point.contourIndex,
    segmentIndex: point.segmentIndex,
  });

  editor.run(() => {
    if (result.contours.length === 0) {
      editor.getState().deleteNodeById(nodeId);
      return;
    }

    editor.getState().updateNodeById(nodeId, (currentNode: NodeDocument) => {
      if (currentNode.type !== nodeType) {
        return currentNode;
      }

      return {
        ...currentNode,
        contours: result.contours,
      } as NodeDocument;
    });
    editor.getState().setPathEditingPoint(result.selectedPoint);
  });

  return true;
};

export const getVectorPointType = (
  editor: Editor,
  nodeId: string,
  point: PathEditingPointRef | null | undefined
): VectorPointTypeDocument | null => {
  const node = editor.getNode(nodeId);
  const contours = getContourOwnedContours(node);

  if (!(contours && point)) {
    return null;
  }

  return (
    contours[point.contourIndex]?.segments[point.segmentIndex]?.pointType ||
    null
  );
};
