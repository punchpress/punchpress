import type { VectorContourDocument } from "@punchpress/punch-schema";
import type { Editor } from "../editor";
import type { PathEditingPointRef } from "../nodes/node-capabilities-types";
import { getVectorPathEditingChildId } from "../nodes/vector/vector-path-composition";
import { getPathEditingInspectorState as getEditorPathEditingInspectorState } from "../selection/inspection/path/path-edit-inspector";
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

export interface EditorPathEditingSlice {
  canEditNodePath(nodeId?: string | null): boolean;
  canStartPathEditing(nodeId?: string | null): boolean;
  clearPathEditingPreview(nodeId?: string | null): boolean;
  clearPathEditingSelection(): void;
  commitPathEditingPreview(nodeId?: string | null): boolean;
  ensurePathEditingTargetForPointSelection(): void;
  getPathEditingEntryNodeId(nodeId?: string | null): string | null;
  getPathEditingInspectorState(nodeId?: string | null): {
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
  getPathEditingPreview(nodeId?: string | null): PathEditingPreviewState | null;
  getPathEditingPreviewContours(
    nodeId?: string | null
  ): VectorContourDocument[] | null;
  getPathEditingPreviewRevision(): number;
  getPathEditingTargetNodeId(nodeId?: string | null): string | null;
  getPathEditingVisualOwnerNodeId(nodeId?: string | null): string | null;
  isPathEditing(nodeId?: string | null): boolean;
  notifyPathEditingPreviewChanged(): void;
  readonly pathEditingNodeId: string | null;
  readonly pathEditingPoint: PathEditingPointRef | null;
  readonly pathEditingPoints: PathEditingPointRef[];
  setPathEditingNodeId(nodeId: string | null): void;
  setPathEditingPoint(point: PathEditingPointRef | null): void;
  setPathEditingPoints(
    points: readonly PathEditingPointRef[],
    primaryPoint?: PathEditingPointRef | null
  ): void;
  setPathEditingPreview(
    nodeId: Parameters<typeof setEditorPathEditingPreview>[1],
    contours: Parameters<typeof setEditorPathEditingPreview>[2],
    options?: Parameters<typeof setEditorPathEditingPreview>[3]
  ): boolean;
  sharesPathEditingVisualOwner(
    nodeId: string | null | undefined,
    otherNodeId?: string | null
  ): boolean;
  startPathEditing(nodeId?: string | null): boolean;
  stopPathEditing(): boolean;
  subscribePathEditingPreview(listener: () => void): () => void;
  togglePathEditing(nodeId?: string | null): boolean;
}

export const editorPathEditingSlice: EditorPathEditingSlice & ThisType<Editor> =
  {
    get pathEditingNodeId() {
      return this.getState().pathEditingNodeId;
    },

    get pathEditingPoint() {
      return this.getState().pathEditingPoint;
    },

    get pathEditingPoints() {
      return this.getState().pathEditingPoints;
    },

    canEditNodePath(nodeId) {
      const targetNodeId = this.getPathEditingEntryNodeId(
        nodeId === undefined ? this.selectedNodeId : nodeId
      );
      return Boolean(this.getNodeEditCapabilities(targetNodeId)?.canEditPath);
    },

    canStartPathEditing(nodeId) {
      const targetNodeId = this.getPathEditingEntryNodeId(
        nodeId === undefined ? this.selectedNodeId : nodeId
      );
      return Boolean(
        this.getNodeEditCapabilities(targetNodeId)?.requiresPathEditing
      );
    },

    isPathEditing(nodeId) {
      const resolvedNodeId =
        nodeId === undefined ? this.pathEditingNodeId : nodeId;
      return Boolean(
        resolvedNodeId && this.pathEditingNodeId === resolvedNodeId
      );
    },

    getPathEditingTargetNodeId(nodeId) {
      const node = this.getNode(
        nodeId === undefined ? this.selectedNodeId : nodeId
      );

      if (!node) {
        return null;
      }

      if (node.type === "vector" && this.isPathEditing(node.id)) {
        return getVectorPathEditingChildId(this, node.id);
      }

      return node.id;
    },

    getPathEditingEntryNodeId(nodeId) {
      const resolvedNodeId =
        nodeId === undefined ? this.selectedNodeId : nodeId;
      const node = this.getNode(resolvedNodeId);

      if (node?.type === "vector") {
        return getVectorPathEditingChildId(this, node.id) || node.id;
      }

      return this.getPathEditingTargetNodeId(resolvedNodeId);
    },

    getPathEditingVisualOwnerNodeId(nodeId) {
      const resolvedNodeId =
        nodeId === undefined ? this.pathEditingNodeId : nodeId;
      if (!resolvedNodeId) {
        return null;
      }

      return this.getSelectionTargetNodeId(resolvedNodeId) || resolvedNodeId;
    },

    sharesPathEditingVisualOwner(nodeId, otherNodeId) {
      const resolvedOtherNodeId =
        otherNodeId === undefined ? this.pathEditingNodeId : otherNodeId;
      if (!(nodeId && resolvedOtherNodeId)) {
        return false;
      }

      return (
        this.getPathEditingVisualOwnerNodeId(nodeId) ===
        this.getPathEditingVisualOwnerNodeId(resolvedOtherNodeId)
      );
    },

    setPathEditingNodeId(nodeId) {
      this.getState().setPathEditingNodeId(nodeId);
    },

    ensurePathEditingTargetForPointSelection() {
      if (this.pathEditingNodeId) {
        return;
      }

      const targetNodeId = this.getPathEditingEntryNodeId(this.selectedNodeId);

      if (!(targetNodeId && this.canEditNodePath(targetNodeId))) {
        return;
      }

      this.getState().setPathEditingNodeId(targetNodeId);
    },

    setPathEditingPoint(point) {
      if (point) {
        this.ensurePathEditingTargetForPointSelection();
      }

      this.getState().setPathEditingPoint(point);
    },

    setPathEditingPoints(points, primaryPoint = null) {
      if ((points?.length || 0) > 0) {
        this.ensurePathEditingTargetForPointSelection();
      }

      this.getState().setPathEditingPoints(points, primaryPoint);
    },

    clearPathEditingSelection() {
      this.ensurePathEditingTargetForPointSelection();
      this.getState().setPathEditingPoints([]);
    },

    getPathEditingInspectorState(nodeId) {
      return getEditorPathEditingInspectorState(
        this,
        this.getPathEditingTargetNodeId(
          nodeId === undefined ? this.selectedNodeId : nodeId
        )
      );
    },

    startPathEditing(nodeId) {
      return startEditorPathEditing(
        this,
        this.getPathEditingEntryNodeId(
          nodeId === undefined ? this.selectedNodeId : nodeId
        )
      );
    },

    stopPathEditing() {
      return stopEditorPathEditing(this);
    },

    togglePathEditing(nodeId) {
      const targetNodeId = this.getPathEditingEntryNodeId(
        nodeId === undefined ? this.selectedNodeId : nodeId
      );

      if (this.isPathEditing(targetNodeId)) {
        return this.stopPathEditing();
      }

      return this.startPathEditing(targetNodeId);
    },

    getPathEditingPreview(nodeId) {
      return getEditorPathEditingPreview(
        this,
        nodeId === undefined ? this.pathEditingNodeId : nodeId
      );
    },

    getPathEditingPreviewContours(nodeId) {
      return getEditorPathEditingPreviewContours(
        this,
        nodeId === undefined ? this.pathEditingNodeId : nodeId
      );
    },

    setPathEditingPreview(nodeId, contours, options) {
      return setEditorPathEditingPreview(this, nodeId, contours, options);
    },

    clearPathEditingPreview(nodeId) {
      return clearEditorPathEditingPreview(
        this,
        nodeId === undefined ? this.pathEditingNodeId : nodeId
      );
    },

    commitPathEditingPreview(nodeId) {
      return commitEditorPathEditingPreview(
        this,
        nodeId === undefined ? this.pathEditingNodeId : nodeId
      );
    },

    getPathEditingPreviewRevision() {
      return this.pathEditingPreviewRevision;
    },

    notifyPathEditingPreviewChanged() {
      notifyEditorPathEditingPreviewChanged(this);
    },

    subscribePathEditingPreview(listener) {
      return subscribeEditorPathEditingPreview(this, listener);
    },
  };
