import type { Editor } from "../editor";
import type { PathEditingPointRef, Point } from "../nodes";
import { moveSelectedPathPointsBy as moveEditorSelectedPathPointsBy } from "./path/editable-path-actions";
import {
  deletePathPoint as deleteEditorPathPoint,
  deletePathPoints as deleteEditorPathPoints,
  deleteVectorPoint as deleteEditorVectorPoint,
  getPathPointType as getEditorPathPointType,
  getVectorPointType as getEditorVectorPointType,
  insertPathPoint as insertEditorPathPoint,
  insertVectorPoint as insertEditorVectorPoint,
  type PathPointInsertTarget,
  setPathPointType as setEditorPathPointType,
  setPathPointTypes as setEditorPathPointTypes,
  setVectorPointType as setEditorVectorPointType,
  setVectorPointTypes as setEditorVectorPointTypes,
} from "./path/path-point-actions";

export interface EditorDocumentPathPointsApi {
  delete(nodeId?: string | null, point?: PathEditingPointRef | null): boolean;
  deleteMany(nodeId?: string | null, points?: PathEditingPointRef[]): boolean;
  deleteVector(
    nodeId?: string | null,
    point?: PathEditingPointRef | null
  ): boolean;
  getType(
    nodeId?: string | null,
    point?: PathEditingPointRef | null
  ): "corner" | "smooth" | null;
  getVectorType(
    nodeId: string,
    point?: PathEditingPointRef | null
  ): "corner" | "smooth" | null;
  insert(target: PathPointInsertTarget, nodeId?: string | null): boolean;
  insertVector(target: PathPointInsertTarget, nodeId?: string | null): boolean;
  moveSelectedBy(delta: Point, nodeId?: string | null): boolean;
  setType(
    pointType: "corner" | "smooth",
    nodeId?: string | null,
    point?: PathEditingPointRef | null
  ): boolean;
  setVectorType(
    pointType: "corner" | "smooth",
    nodeId?: string | null,
    point?: PathEditingPointRef | null
  ): boolean;
}

export const createEditorDocumentPathPointsApi = (
  editor: Editor
): EditorDocumentPathPointsApi => ({
  deleteVector(nodeId, point) {
    const resolvedNodeId =
      nodeId === undefined ? editor.tools.pathEditing.nodeId : nodeId;
    const resolvedPoint =
      point === undefined ? editor.tools.pathEditing.point : point;
    if (!(resolvedNodeId && resolvedPoint)) {
      return false;
    }

    return deleteEditorVectorPoint(editor, resolvedNodeId, resolvedPoint);
  },

  delete(nodeId, point) {
    const resolvedNodeId =
      nodeId === undefined ? editor.tools.pathEditing.nodeId : nodeId;
    const resolvedPoint =
      point === undefined ? editor.tools.pathEditing.point : point;
    if (!(resolvedNodeId && resolvedPoint)) {
      return false;
    }

    return deleteEditorPathPoint(editor, resolvedNodeId, resolvedPoint);
  },

  deleteMany(nodeId, points) {
    const resolvedNodeId =
      nodeId === undefined ? editor.tools.pathEditing.nodeId : nodeId;
    const resolvedPoints = points ?? editor.tools.pathEditing.points;
    if (!(resolvedNodeId && resolvedPoints?.length > 0)) {
      return false;
    }

    return deleteEditorPathPoints(editor, resolvedNodeId, resolvedPoints);
  },

  getVectorType(nodeId, point) {
    return getEditorVectorPointType(
      editor,
      nodeId,
      point === undefined ? editor.tools.pathEditing.point : point
    );
  },

  getType(nodeId, point) {
    const resolvedNodeId =
      nodeId === undefined ? editor.tools.pathEditing.nodeId : nodeId;
    const resolvedPoint =
      point === undefined ? editor.tools.pathEditing.point : point;
    if (!(resolvedNodeId && resolvedPoint)) {
      return null;
    }

    return getEditorPathPointType(editor, resolvedNodeId, resolvedPoint);
  },

  setVectorType(pointType, nodeId, point) {
    const resolvedNodeId =
      nodeId === undefined ? editor.tools.pathEditing.nodeId : nodeId;
    if (!resolvedNodeId) {
      return false;
    }

    const resolvedPoint =
      point === undefined ? editor.tools.pathEditing.point : point;
    if (resolvedPoint) {
      return setEditorVectorPointType(
        editor,
        resolvedNodeId,
        resolvedPoint,
        pointType
      );
    }

    if (editor.tools.pathEditing.points.length === 0) {
      return false;
    }

    return setEditorVectorPointTypes(
      editor,
      resolvedNodeId,
      editor.tools.pathEditing.points,
      pointType
    );
  },

  setType(pointType, nodeId, point) {
    const resolvedNodeId =
      nodeId === undefined ? editor.tools.pathEditing.nodeId : nodeId;
    if (!resolvedNodeId) {
      return false;
    }

    const resolvedPoint =
      point === undefined ? editor.tools.pathEditing.point : point;
    if (resolvedPoint) {
      return setEditorPathPointType(
        editor,
        resolvedNodeId,
        resolvedPoint,
        pointType
      );
    }

    if (editor.tools.pathEditing.points.length === 0) {
      return false;
    }

    return setEditorPathPointTypes(
      editor,
      resolvedNodeId,
      editor.tools.pathEditing.points,
      pointType
    );
  },

  insertVector(target, nodeId) {
    const resolvedNodeId =
      nodeId === undefined ? editor.tools.pathEditing.nodeId : nodeId;
    if (!resolvedNodeId) {
      return false;
    }

    return insertEditorVectorPoint(editor, resolvedNodeId, target);
  },

  insert(target, nodeId) {
    const resolvedNodeId =
      nodeId === undefined ? editor.tools.pathEditing.nodeId : nodeId;
    if (!resolvedNodeId) {
      return false;
    }

    return insertEditorPathPoint(editor, resolvedNodeId, target);
  },

  moveSelectedBy(delta, nodeId) {
    const resolvedNodeId =
      nodeId === undefined ? editor.tools.pathEditing.nodeId : nodeId;
    if (!(resolvedNodeId && delta)) {
      return false;
    }

    return moveEditorSelectedPathPointsBy(editor, resolvedNodeId, delta);
  },
});
