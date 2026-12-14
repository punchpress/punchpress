import type { NodeDocument } from "@punchpress/punch-schema";
import type { Editor } from "../editor";
import type { PathEditingPointRef } from "../nodes";
import {
  canRoundPathPoint as canEditorRoundPathPoint,
  getPathCornerRadiusStableMax as getEditorPathCornerRadiusStableMax,
  getPathCornerRadiusSummary as getEditorPathCornerRadiusSummary,
  getPathPointCornerControl as getEditorPathPointCornerControl,
  getPathPointCornerRadius as getEditorPathPointCornerRadius,
  setPathCornerRadius as setEditorPathCornerRadius,
  setPathPointCornerRadius as setEditorPathPointCornerRadius,
} from "./path/path-corner-actions";

export interface EditorDocumentPathCornersApi {
  canRoundPoint(
    nodeId?: string | null,
    point?: PathEditingPointRef | null
  ): boolean;
  getPointControl(
    nodeId?: string | null,
    point?: PathEditingPointRef | null
  ): { currentRadius: number; maxRadius: number } | null;
  getPointRadius(
    nodeId?: string | null,
    point?: PathEditingPointRef | null
  ): number;
  getStableMax(nodeId?: string | null): number;
  getSummary(nodeId?: string | null): {
    eligibleCount: number;
    isMixed: boolean;
    max: number;
    value: number | null;
  } | null;
  setPointRadius(
    cornerRadius: number,
    nodeId?: string | null,
    point?: PathEditingPointRef | null,
    sourceNode?: NodeDocument | null
  ): boolean;
  setRadius(
    cornerRadius: number,
    nodeId?: string | null,
    sourceNode?: NodeDocument | null
  ): boolean;
}

export const createEditorDocumentPathCornersApi = (
  editor: Editor
): EditorDocumentPathCornersApi => ({
  canRoundPoint(nodeId, point) {
    const resolvedNodeId =
      nodeId === undefined ? editor.tools.pathEditing.nodeId : nodeId;
    const resolvedPoint =
      point === undefined ? editor.tools.pathEditing.point : point;
    if (!(resolvedNodeId && resolvedPoint)) {
      return false;
    }

    return canEditorRoundPathPoint(editor, resolvedNodeId, resolvedPoint);
  },

  getPointRadius(nodeId, point) {
    const resolvedNodeId =
      nodeId === undefined ? editor.tools.pathEditing.nodeId : nodeId;
    const resolvedPoint =
      point === undefined ? editor.tools.pathEditing.point : point;
    if (!(resolvedNodeId && resolvedPoint)) {
      return 0;
    }

    return getEditorPathPointCornerRadius(
      editor,
      resolvedNodeId,
      resolvedPoint
    );
  },

  getPointControl(nodeId, point) {
    const resolvedNodeId =
      nodeId === undefined ? editor.tools.pathEditing.nodeId : nodeId;
    const resolvedPoint =
      point === undefined ? editor.tools.pathEditing.point : point;
    if (!(resolvedNodeId && resolvedPoint)) {
      return null;
    }

    return getEditorPathPointCornerControl(
      editor,
      resolvedNodeId,
      resolvedPoint
    );
  },

  getSummary(nodeId) {
    const resolvedNodeId =
      nodeId === undefined ? editor.tools.pathEditing.nodeId : nodeId;
    if (!resolvedNodeId) {
      return null;
    }

    return getEditorPathCornerRadiusSummary(editor, resolvedNodeId);
  },

  getStableMax(nodeId) {
    const resolvedNodeId =
      nodeId === undefined ? editor.tools.pathEditing.nodeId : nodeId;
    if (!resolvedNodeId) {
      return 0;
    }

    return getEditorPathCornerRadiusStableMax(editor, resolvedNodeId);
  },

  setPointRadius(cornerRadius, nodeId, point, sourceNode = null) {
    const resolvedNodeId =
      nodeId === undefined ? editor.tools.pathEditing.nodeId : nodeId;
    const resolvedPoint =
      point === undefined ? editor.tools.pathEditing.point : point;
    if (!(resolvedNodeId && resolvedPoint)) {
      return false;
    }

    return setEditorPathPointCornerRadius(
      editor,
      resolvedNodeId,
      resolvedPoint,
      cornerRadius,
      sourceNode
    );
  },

  setRadius(cornerRadius, nodeId, sourceNode = null) {
    const resolvedNodeId =
      nodeId === undefined ? editor.tools.pathEditing.nodeId : nodeId;
    if (!resolvedNodeId) {
      return false;
    }

    return setEditorPathCornerRadius(
      editor,
      resolvedNodeId,
      cornerRadius,
      sourceNode
    );
  },
});
