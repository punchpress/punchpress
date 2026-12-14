import { type NodeDocument, ROOT_PARENT_ID } from "@punchpress/punch-schema";
import type { Editor } from "../editor";
import type { Bounds, Point } from "../nodes";
import { measurePerf } from "../perf-hooks";
import { PERF_SPANS } from "../perf-labels";
import {
  getCurveNodeIdsTouchingMarquee as getEditorCurveNodeIdsTouchingMarquee,
  getNodeIdsInMarquee as getEditorNodeIdsInMarquee,
} from "./marquee-select";
import {
  clearSelection as clearEditorSelection,
  clearSelectionPreservingFocus as clearEditorSelectionPreservingFocus,
  deselect as deselectEditorNode,
  ensureSelected as ensureEditorSelected,
  isSelected as isEditorSelected,
  select as selectEditorNode,
  setSelectedNodes as setEditorSelectedNodes,
  toggleSelection as toggleEditorSelection,
} from "./selection-actions";
import {
  getSelectionBounds as getEditorSelectionBounds,
  getSelectionPreviewBounds as getEditorSelectionPreviewBounds,
} from "./selection-bounds";
import {
  clickInsideSelection as clickEditorInsideSelection,
  findBoundsNodeIdAtPoint,
  findPaintedNodeIdAtPoint,
  getSelectionPressIntent as getEditorSelectionPressIntent,
} from "./selection-press";
import type { SnapGuide } from "./snapping/snap-match";

export interface EditorSelectionSlice {
  clearSelection(): void;
  clearSelectionPreservingFocus(): void;
  clickInsideSelection(
    point: Point,
    options?: {
      detail?: number;
      metaKey?: boolean;
      shiftKey?: boolean;
      targetNodeId?: string | null;
    }
  ): boolean;
  deselect(nodeId: string): void;
  ensureSelected(nodeId: string): void;
  exitGroupFocus(): void;
  readonly focusedGroupId: string | null;
  getBoundsNodeIdAtPoint(point: Point): string | null;
  getCurveNodeIdsTouchingMarquee(marquee: Bounds): string[];
  getNodeIdAtPoint(point: Point): string | null;
  getNodeIdsInMarquee(marquee: Bounds): string[];
  getSelectionBounds(nodeIds?: readonly string[]): Bounds | null;
  getSelectionPressIntent(point: Point): "drag" | "exit-path-editing";
  getSelectionPreviewBounds(nodeIds?: readonly string[]): Bounds | null;
  readonly hoveredNodeId: string | null;
  readonly isHoveringSuppressed: boolean;
  isSelected(nodeId: string): boolean;
  select(nodeId: string | null): void;
  readonly selectedNode: NodeDocument | null;
  readonly selectedNodeId: string | null;
  readonly selectedNodeIds: string[];
  readonly selectedNodes: NodeDocument[];
  setFocusedGroup(nodeId: string | null): void;
  setHoveredNode(nodeId: string | null): void;
  setHoveringSuppressed(isHoveringSuppressed: boolean): void;
  setSelectedNodes(nodeIds: readonly string[]): void;
  setSnapGuides(guides: SnapGuide[]): void;
  setSnapping(enabled: boolean): void;
  readonly snapGuides: SnapGuide[];
  readonly snappingEnabled: boolean;
  toggleSelection(nodeId: string): void;
  toggleSnapping(): void;
}

export const editorSelectionSlice: EditorSelectionSlice & ThisType<Editor> = {
  get hoveredNodeId() {
    return this.getState().hoveredNodeId;
  },

  get focusedGroupId() {
    return this.getState().focusedGroupId;
  },

  get isHoveringSuppressed() {
    return this.getState().isHoveringSuppressed;
  },

  get selectedNode() {
    return this.getNode(this.selectedNodeId);
  },

  get selectedNodes() {
    return this.selectedNodeIds
      .map((nodeId) => this.getNode(nodeId))
      .filter((node): node is NodeDocument => Boolean(node));
  },

  get selectedNodeId() {
    return this.selectedNodeIds.at(-1) || null;
  },

  get selectedNodeIds() {
    return this.getState().selectedNodeIds;
  },

  get snapGuides() {
    return this.getState().snapGuides;
  },

  get snappingEnabled() {
    return this.getState().snappingEnabled;
  },

  setSnapping(enabled) {
    this.getState().setSnappingEnabled(enabled);
  },

  toggleSnapping() {
    this.setSnapping(!this.snappingEnabled);
  },

  setSnapGuides(guides) {
    if (guides.length === 0 && this.snapGuides.length === 0) {
      return;
    }

    this.getState().setSnapGuides(guides);
  },

  clearSelection() {
    this.raster.commitCrop();
    clearEditorSelection(this);
  },

  clearSelectionPreservingFocus() {
    this.raster.commitCrop();
    clearEditorSelectionPreservingFocus(this);
  },

  select(nodeId) {
    if (
      this.raster.cropSession &&
      (this.selectedNodeIds.length !== 1 || this.selectedNodeId !== nodeId)
    ) {
      this.raster.commitCrop();
    }
    selectEditorNode(this, nodeId);
  },

  setSelectedNodes(nodeIds) {
    if (
      this.raster.cropSession &&
      (nodeIds.length !== 1 || nodeIds[0] !== this.selectedNodeId)
    ) {
      this.raster.commitCrop();
    }
    setEditorSelectedNodes(this, nodeIds);
  },

  toggleSelection(nodeId) {
    if (this.raster.cropSession) {
      this.raster.commitCrop();
    }
    toggleEditorSelection(this, nodeId);
  },

  deselect(nodeId) {
    if (this.raster.cropSession) {
      this.raster.commitCrop();
    }
    deselectEditorNode(this, nodeId);
  },

  ensureSelected(nodeId) {
    ensureEditorSelected(this, nodeId);
  },

  isSelected(nodeId) {
    return isEditorSelected(this, nodeId);
  },

  getSelectionPressIntent(point) {
    return getEditorSelectionPressIntent(this, point);
  },

  clickInsideSelection(point, options) {
    return clickEditorInsideSelection(this, point, options);
  },

  getBoundsNodeIdAtPoint(point) {
    return findBoundsNodeIdAtPoint(this, point);
  },

  getNodeIdAtPoint(point) {
    return (
      findPaintedNodeIdAtPoint(this, point) ||
      findBoundsNodeIdAtPoint(this, point)
    );
  },

  getNodeIdsInMarquee(marquee) {
    return getEditorNodeIdsInMarquee(this, marquee);
  },

  getCurveNodeIdsTouchingMarquee(marquee) {
    return getEditorCurveNodeIdsTouchingMarquee(this, marquee);
  },

  getSelectionBounds(nodeIds) {
    return getEditorSelectionBounds(this, nodeIds ?? this.selectedNodeIds);
  },

  getSelectionPreviewBounds(nodeIds) {
    return getEditorSelectionPreviewBounds(
      this,
      nodeIds ?? this.selectedNodeIds
    );
  },

  setHoveredNode(nodeId) {
    return measurePerf(PERF_SPANS.hoverNodeSet, () => {
      this.getState().setHoveredNodeId(nodeId);
    });
  },

  setFocusedGroup(nodeId) {
    this.getState().setFocusedGroupId(nodeId);
  },

  exitGroupFocus() {
    if (!this.focusedGroupId) {
      return;
    }

    const currentFocusedGroupId = this.focusedGroupId;
    const focusedGroup = this.getNode(currentFocusedGroupId);
    const nextFocusedGroupId =
      focusedGroup?.parentId && focusedGroup.parentId !== ROOT_PARENT_ID
        ? focusedGroup.parentId
        : null;

    this.getState().setFocusedGroupId(nextFocusedGroupId);
    this.getState().selectNode(currentFocusedGroupId);
  },

  setHoveringSuppressed(isHoveringSuppressed) {
    this.getState().setHoveringSuppressed(isHoveringSuppressed);
  },
};
