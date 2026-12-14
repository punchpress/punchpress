import type { VectorContourDocument } from "@punchpress/punch-schema";
import type { Editor } from "../editor";
import {
  getVectorPathEditingChildId,
  type PathEditingPointRef,
} from "../nodes";
import { getPathEditingInspectorState as getEditorPathEditingInspectorState } from "../selection";
import {
  startPathEditing as startEditorPathEditing,
  stopPathEditing as stopEditorPathEditing,
} from "./interaction/interaction-actions";
import {
  clearPathEditingPreview as clearEditorPathEditingPreview,
  commitPathEditingPreview as commitEditorPathEditingPreview,
  getPathEditingPreview as getEditorPathEditingPreview,
  getPathEditingPreviewContours as getEditorPathEditingPreviewContours,
  notifyPathEditingPreviewChanged as notifyEditorPathEditingPreviewChanged,
  type PathEditingPreviewState,
  setPathEditingPreview as setEditorPathEditingPreview,
  subscribePathEditingPreview as subscribeEditorPathEditingPreview,
} from "./interaction/path-editing-preview";

export interface EditorPathEditingApi {
  canEdit(nodeId?: string | null): boolean;
  canStart(nodeId?: string | null): boolean;
  clearPreview(nodeId?: string | null): boolean;
  clearSelection(): void;
  commitPreview(nodeId?: string | null): boolean;
  ensureTargetForPointSelection(): void;
  getEntryNodeId(nodeId?: string | null): string | null;
  getInspectorState(nodeId?: string | null): {
    pathCornerRadiusStableMax: number;
    pathCornerRadiusSummary: {
      eligibleCount: number;
      isMixed: boolean;
      max: number;
      value: number | null;
    } | null;
    pathPointCornerMax: number;
    pathPointCornerRadius: number;
    selectedPathPoint: PathEditingPointRef | null;
    showsPathPointCornerRadius: boolean;
  };
  getPreview(nodeId?: string | null): PathEditingPreviewState | null;
  getPreviewContours(nodeId?: string | null): VectorContourDocument[] | null;
  getPreviewRevision(): number;
  getTargetNodeId(nodeId?: string | null): string | null;
  getVisualOwnerNodeId(nodeId?: string | null): string | null;
  isActive(nodeId?: string | null): boolean;
  readonly nodeId: string | null;
  notifyPreviewChanged(): void;
  readonly point: PathEditingPointRef | null;
  readonly points: PathEditingPointRef[];
  setNodeId(nodeId: string | null): void;
  setPoint(point: PathEditingPointRef | null): void;
  setPoints(
    points: readonly PathEditingPointRef[],
    primaryPoint?: PathEditingPointRef | null
  ): void;
  setPreview(
    nodeId: Parameters<typeof setEditorPathEditingPreview>[1],
    contours: Parameters<typeof setEditorPathEditingPreview>[2],
    options?: Parameters<typeof setEditorPathEditingPreview>[3]
  ): boolean;
  sharesVisualOwner(
    nodeId: string | null | undefined,
    otherNodeId?: string | null
  ): boolean;
  start(nodeId?: string | null): boolean;
  stop(): boolean;
  subscribePreview(listener: () => void): () => void;
  toggle(nodeId?: string | null): boolean;
}

export const createEditorPathEditingApi = (
  editor: Editor
): EditorPathEditingApi => {
  const api: EditorPathEditingApi = {
    get nodeId() {
      return editor.getState().pathEditingNodeId;
    },

    get point() {
      return editor.getState().pathEditingPoint;
    },

    get points() {
      return editor.getState().pathEditingPoints;
    },

    canEdit(nodeId) {
      const targetNodeId = api.getEntryNodeId(
        nodeId === undefined ? editor.selection.id : nodeId
      );
      return Boolean(
        editor.nodes.getEditCapabilities(targetNodeId)?.canEditPath
      );
    },

    canStart(nodeId) {
      const targetNodeId = api.getEntryNodeId(
        nodeId === undefined ? editor.selection.id : nodeId
      );
      return Boolean(
        editor.nodes.getEditCapabilities(targetNodeId)?.requiresPathEditing
      );
    },

    isActive(nodeId) {
      const resolvedNodeId = nodeId === undefined ? api.nodeId : nodeId;
      return Boolean(resolvedNodeId && api.nodeId === resolvedNodeId);
    },

    getTargetNodeId(nodeId) {
      const node = editor.nodes.get(
        nodeId === undefined ? editor.selection.id : nodeId
      );

      if (!node) {
        return null;
      }

      if (node.type === "vector" && api.isActive(node.id)) {
        return getVectorPathEditingChildId(editor, node.id);
      }

      return node.id;
    },

    getEntryNodeId(nodeId) {
      const resolvedNodeId =
        nodeId === undefined ? editor.selection.id : nodeId;
      const node = editor.nodes.get(resolvedNodeId);

      if (node?.type === "vector") {
        return getVectorPathEditingChildId(editor, node.id) || node.id;
      }

      return api.getTargetNodeId(resolvedNodeId);
    },

    getVisualOwnerNodeId(nodeId) {
      const resolvedNodeId = nodeId === undefined ? api.nodeId : nodeId;
      if (!resolvedNodeId) {
        return null;
      }

      return (
        editor.nodes.getSelectionTargetId(resolvedNodeId) || resolvedNodeId
      );
    },

    sharesVisualOwner(nodeId, otherNodeId) {
      const resolvedOtherNodeId =
        otherNodeId === undefined ? api.nodeId : otherNodeId;
      if (!(nodeId && resolvedOtherNodeId)) {
        return false;
      }

      return (
        api.getVisualOwnerNodeId(nodeId) ===
        api.getVisualOwnerNodeId(resolvedOtherNodeId)
      );
    },

    setNodeId(nodeId) {
      editor.getState().setPathEditingNodeId(nodeId);
    },

    ensureTargetForPointSelection() {
      if (api.nodeId) {
        return;
      }

      const targetNodeId = api.getEntryNodeId(editor.selection.id);

      if (!(targetNodeId && api.canEdit(targetNodeId))) {
        return;
      }

      editor.getState().setPathEditingNodeId(targetNodeId);
    },

    setPoint(point) {
      if (point) {
        api.ensureTargetForPointSelection();
      }

      editor.getState().setPathEditingPoint(point);
    },

    setPoints(points, primaryPoint = null) {
      if ((points?.length || 0) > 0) {
        api.ensureTargetForPointSelection();
      }

      editor.getState().setPathEditingPoints(points, primaryPoint);
    },

    clearSelection() {
      api.ensureTargetForPointSelection();
      editor.getState().setPathEditingPoints([]);
    },

    getInspectorState(nodeId) {
      return getEditorPathEditingInspectorState(
        editor,
        api.getTargetNodeId(nodeId === undefined ? editor.selection.id : nodeId)
      );
    },

    start(nodeId) {
      return startEditorPathEditing(
        editor,
        api.getEntryNodeId(nodeId === undefined ? editor.selection.id : nodeId)
      );
    },

    stop() {
      return stopEditorPathEditing(editor);
    },

    toggle(nodeId) {
      const targetNodeId = api.getEntryNodeId(
        nodeId === undefined ? editor.selection.id : nodeId
      );

      if (api.isActive(targetNodeId)) {
        return api.stop();
      }

      return api.start(targetNodeId);
    },

    getPreview(nodeId) {
      return getEditorPathEditingPreview(
        editor,
        nodeId === undefined ? api.nodeId : nodeId
      );
    },

    getPreviewContours(nodeId) {
      return getEditorPathEditingPreviewContours(
        editor,
        nodeId === undefined ? api.nodeId : nodeId
      );
    },

    setPreview(nodeId, contours, options) {
      return setEditorPathEditingPreview(editor, nodeId, contours, options);
    },

    clearPreview(nodeId) {
      return clearEditorPathEditingPreview(
        editor,
        nodeId === undefined ? api.nodeId : nodeId
      );
    },

    commitPreview(nodeId) {
      return commitEditorPathEditingPreview(
        editor,
        nodeId === undefined ? api.nodeId : nodeId
      );
    },

    getPreviewRevision() {
      return editor.pathEditingPreviewRevision;
    },

    notifyPreviewChanged() {
      notifyEditorPathEditingPreviewChanged(editor);
    },

    subscribePreview(listener) {
      return subscribeEditorPathEditingPreview(editor, listener);
    },
  };

  return api;
};
