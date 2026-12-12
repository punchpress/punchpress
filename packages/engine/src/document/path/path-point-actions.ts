import type {
  NodeDocument,
  VectorPointTypeDocument,
} from "@punchpress/punch-schema";
import type { Editor } from "../../editor";
import type { PathEditingPointRef } from "../../nodes/node-capabilities-types";
import { getShapePathEditResult } from "../../nodes/shape/shape-engine";
import {
  deleteVectorPoint as deleteVectorPointOnContours,
  setVectorPointType as setVectorPointTypeOnContours,
} from "../../nodes/vector/point-edit";
import {
  deleteSelectedPointsFromContours,
  deleteVectorPoint,
  insertVectorPoint,
  type PathPointInsertTarget,
  setVectorPointType,
  setVectorPointTypes,
} from "./path-point-mutations";

export {
  deleteVectorPoint,
  getVectorPointType,
  insertVectorPoint,
  type PathPointInsertTarget,
  setVectorPointType,
  setVectorPointTypes,
} from "./path-point-mutations";

const commitShapePathEdit = (
  editor: Editor,
  nodeId: string,
  shapeEditResult: NonNullable<ReturnType<typeof getShapePathEditResult>>,
  nextSelectedPoint?: PathEditingPointRef | null
) => {
  editor.run(() => {
    editor
      .getState()
      .updateNodeById(
        nodeId,
        shapeEditResult.kind === "shape"
          ? shapeEditResult.patch
          : shapeEditResult.node
      );
    if (nextSelectedPoint !== undefined) {
      editor.getState().setPathEditingPoint(nextSelectedPoint);
    }
  });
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

    commitShapePathEdit(editor, nodeId, shapeEditResult, {
      contourIndex: target.contourIndex,
      segmentIndex: target.segmentIndex,
    });
    return true;
  }

  return insertVectorPoint(editor, nodeId, target);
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

    commitShapePathEdit(editor, nodeId, shapeEditResult, result.selectedPoint);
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

    commitShapePathEdit(editor, nodeId, shapeEditResult, result.selectedPoint);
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

    commitShapePathEdit(editor, nodeId, shapeEditResult);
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

    commitShapePathEdit(editor, nodeId, shapeEditResult);
    return true;
  }

  return setVectorPointTypes(editor, nodeId, points, pointType);
};
