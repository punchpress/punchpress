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
import { getShapePathEditResult } from "../../nodes/shape/shape-engine";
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

const getContourOwnedContours = (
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

const deleteSelectedPointsFromContours = (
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

export const insertPathPoint = (
  editor: Editor,
  nodeId: string,
  target: PathPointInsertTarget | null | undefined
) => {
  const session = editor.getEditablePathSession(nodeId);

  if (!(session && target)) {
    return false;
  }

  if (session.nodeType === "shape") {
    const node = editor.getNode(nodeId);
    const nextContour = {
      closed: session.contours[target.contourIndex]?.closed ?? true,
      segments: target.segments,
    };
    const shapeEditResult =
      node?.type === "shape"
        ? getShapePathEditResult(node, [nextContour], "insert")
        : null;

    if (!(shapeEditResult && session.interactionPolicy.canInsertPoint)) {
      return false;
    }

    editor.run(() => {
      editor
        .getState()
        .updateNodeById(
          nodeId,
          shapeEditResult.kind === "shape"
            ? shapeEditResult.patch
            : shapeEditResult.node
        );
      editor.getState().setPathEditingPoint({
        contourIndex: target.contourIndex,
        segmentIndex: target.segmentIndex,
      });
    });

    return true;
  }

  return insertVectorPoint(editor, nodeId, target);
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

export const deletePathPoint = (
  editor: Editor,
  nodeId: string,
  point: PathEditingPointRef | null | undefined
) => {
  const session = editor.getEditablePathSession(nodeId);

  if (!(session && point)) {
    return false;
  }

  if (session.nodeType === "shape") {
    const node = editor.getNode(nodeId);

    if (node?.type !== "shape") {
      return false;
    }

    const result = deleteVectorPointOnContours(session.contours, {
      contourIndex: point.contourIndex,
      segmentIndex: point.segmentIndex,
    });
    const shapeEditResult = getShapePathEditResult(
      node,
      result.contours,
      "delete"
    );

    if (!shapeEditResult) {
      return false;
    }

    editor.run(() => {
      editor
        .getState()
        .updateNodeById(
          nodeId,
          shapeEditResult.kind === "shape"
            ? shapeEditResult.patch
            : shapeEditResult.node
        );
      editor.getState().setPathEditingPoint(result.selectedPoint);
    });

    return true;
  }

  return deleteVectorPoint(editor, nodeId, point);
};

export const deletePathPoints = (
  editor: Editor,
  nodeId: string,
  points: readonly PathEditingPointRef[] | null | undefined
) => {
  const session = editor.getEditablePathSession(nodeId);

  if (!(session && points && points.length > 0)) {
    return false;
  }

  if (session.nodeType === "shape") {
    const node = editor.getNode(nodeId);

    if (node?.type !== "shape") {
      return false;
    }

    const result = deleteSelectedPointsFromContours(session.contours, points);
    const shapeEditResult = result.didDelete
      ? getShapePathEditResult(node, result.contours, "delete")
      : null;

    if (!shapeEditResult) {
      return false;
    }

    editor.run(() => {
      editor
        .getState()
        .updateNodeById(
          nodeId,
          shapeEditResult.kind === "shape"
            ? shapeEditResult.patch
            : shapeEditResult.node
        );
      editor.getState().setPathEditingPoint(result.selectedPoint);
    });

    return true;
  }

  const node = editor.getNode(nodeId);

  if (!(node?.type === "path" || node?.type === "vector")) {
    return false;
  }

  const result = deleteSelectedPointsFromContours(session.contours, points);

  if (!result.didDelete) {
    return false;
  }

  editor.run(() => {
    if (result.contours.length === 0) {
      editor.getState().deleteNodeById(nodeId);
      return;
    }

    editor.getState().updateNodeById(nodeId, (currentNode: NodeDocument) => {
      if (!(currentNode.type === "path" || currentNode.type === "vector")) {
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

export const getPathPointType = (
  editor: Editor,
  nodeId: string,
  point: PathEditingPointRef | null | undefined
): VectorPointTypeDocument | null => {
  const session = editor.getEditablePathSession(nodeId);

  if (!point) {
    return null;
  }

  return (
    session?.contours?.[point.contourIndex]?.segments[point.segmentIndex]
      ?.pointType || null
  );
};

export const setPathPointType = (
  editor: Editor,
  nodeId: string,
  point: PathEditingPointRef | null | undefined,
  pointType: VectorPointTypeDocument
) => {
  const session = editor.getEditablePathSession(nodeId);

  if (!(session?.contours && point)) {
    return false;
  }

  if (session.nodeType === "shape") {
    const node = editor.getNode(nodeId);

    if (node?.type !== "shape") {
      return false;
    }

    const nextContours = setVectorPointTypeOnContours(session.contours, {
      contourIndex: point.contourIndex,
      pointType,
      segmentIndex: point.segmentIndex,
    });
    const shapeEditResult = getShapePathEditResult(
      node,
      nextContours,
      "point-type"
    );

    if (!shapeEditResult) {
      return false;
    }

    editor.run(() => {
      editor
        .getState()
        .updateNodeById(
          nodeId,
          shapeEditResult.kind === "shape"
            ? shapeEditResult.patch
            : shapeEditResult.node
        );
    });

    return true;
  }

  return setVectorPointType(editor, nodeId, point, pointType);
};

export const setPathPointTypes = (
  editor: Editor,
  nodeId: string,
  points: readonly PathEditingPointRef[] | null | undefined,
  pointType: VectorPointTypeDocument
) => {
  const session = editor.getEditablePathSession(nodeId);

  if (!(session?.contours && points && points.length > 0)) {
    return false;
  }

  if (session.nodeType === "shape") {
    const node = editor.getNode(nodeId);

    if (node?.type !== "shape") {
      return false;
    }

    const nextContours = points.reduce((currentContours, point) => {
      return setVectorPointTypeOnContours(currentContours, {
        contourIndex: point.contourIndex,
        pointType,
        segmentIndex: point.segmentIndex,
      });
    }, session.contours);
    const shapeEditResult = getShapePathEditResult(
      node,
      nextContours,
      "point-type"
    );

    if (!shapeEditResult) {
      return false;
    }

    editor.run(() => {
      editor
        .getState()
        .updateNodeById(
          nodeId,
          shapeEditResult.kind === "shape"
            ? shapeEditResult.patch
            : shapeEditResult.node
        );
    });

    return true;
  }

  return setVectorPointTypes(editor, nodeId, points, pointType);
};
