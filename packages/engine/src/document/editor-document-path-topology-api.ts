import type { Editor } from "../editor";
import type { PathEditingPointRef } from "../nodes";
import {
  canCloseVectorPathContour as canEditorCloseVectorPathContour,
  canJoinVectorPathEndpoints as canEditorJoinVectorPathEndpoints,
  canSplitVectorPath as canEditorSplitVectorPath,
  closeVectorPathContour as closeEditorVectorPathContour,
  joinVectorPathEndpoints as joinEditorVectorPathEndpoints,
  splitVectorPath as splitEditorVectorPath,
} from "./path/path-topology-actions";

export interface EditorDocumentPathTopologyApi {
  canCloseContour(
    nodeId?: string | null,
    point?: PathEditingPointRef | null
  ): boolean;
  canJoinEndpoints(
    nodeId?: string | null,
    points?: PathEditingPointRef[]
  ): boolean;
  canSplit(nodeId?: string | null, point?: PathEditingPointRef | null): boolean;
  closeContour(
    nodeId?: string | null,
    point?: PathEditingPointRef | null
  ): boolean;
  joinEndpoints(
    nodeId?: string | null,
    points?: PathEditingPointRef[]
  ): boolean;
  split(nodeId?: string | null, point?: PathEditingPointRef | null): boolean;
}

export const createEditorDocumentPathTopologyApi = (
  editor: Editor
): EditorDocumentPathTopologyApi => ({
  canSplit(nodeId, point) {
    const resolvedNodeId =
      nodeId === undefined ? editor.tools.pathEditing.nodeId : nodeId;
    const resolvedPoint =
      point === undefined ? editor.tools.pathEditing.point : point;
    if (!(resolvedNodeId && resolvedPoint)) {
      return false;
    }

    return canEditorSplitVectorPath(
      editor.nodes.get(resolvedNodeId),
      resolvedPoint
    );
  },

  split(nodeId, point) {
    const resolvedNodeId =
      nodeId === undefined ? editor.tools.pathEditing.nodeId : nodeId;
    const resolvedPoint =
      point === undefined ? editor.tools.pathEditing.point : point;
    if (!(resolvedNodeId && resolvedPoint)) {
      return false;
    }

    return splitEditorVectorPath(editor, resolvedNodeId, resolvedPoint);
  },

  canJoinEndpoints(nodeId, points) {
    const resolvedNodeId =
      nodeId === undefined ? editor.tools.pathEditing.nodeId : nodeId;
    const resolvedPoints = points ?? editor.tools.pathEditing.points;
    if (!(resolvedNodeId && resolvedPoints?.length > 0)) {
      return false;
    }

    return canEditorJoinVectorPathEndpoints(
      editor.nodes.get(resolvedNodeId),
      resolvedPoints
    );
  },

  joinEndpoints(nodeId, points) {
    const resolvedNodeId =
      nodeId === undefined ? editor.tools.pathEditing.nodeId : nodeId;
    const resolvedPoints = points ?? editor.tools.pathEditing.points;
    if (!(resolvedNodeId && resolvedPoints?.length > 0)) {
      return false;
    }

    return joinEditorVectorPathEndpoints(
      editor,
      resolvedNodeId,
      resolvedPoints
    );
  },

  canCloseContour(nodeId, point) {
    const resolvedNodeId =
      nodeId === undefined ? editor.tools.pathEditing.nodeId : nodeId;
    if (!resolvedNodeId) {
      return false;
    }

    return canEditorCloseVectorPathContour(
      editor.nodes.get(resolvedNodeId),
      point === undefined ? editor.tools.pathEditing.point : point
    );
  },

  closeContour(nodeId, point) {
    const resolvedNodeId =
      nodeId === undefined ? editor.tools.pathEditing.nodeId : nodeId;
    if (!resolvedNodeId) {
      return false;
    }

    return closeEditorVectorPathContour(
      editor,
      resolvedNodeId,
      point === undefined ? editor.tools.pathEditing.point : point
    );
  },
});
