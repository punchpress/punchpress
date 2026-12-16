import { type NodeDocument, ROOT_PARENT_ID } from "@punchpress/punch-schema";
import type { Editor } from "../editor";
import type { Bounds, Point } from "../nodes";
import { measurePerf } from "../perf-hooks";
import { PERF_SPANS } from "../perf-labels";
import {
  createEditorSelectionColorsApi,
  type EditorSelectionColorsApi,
} from "./editor-selection-colors-api";
import {
  createEditorSelectionPreviewApi,
  type EditorSelectionPreviewApi,
} from "./editor-selection-preview-api";
import {
  createEditorSelectionPropertiesApi,
  type EditorSelectionPropertiesApi,
} from "./editor-selection-properties-api";
import {
  createEditorSelectionTransformApi,
  type EditorSelectionTransformApi,
} from "./editor-selection-transform-api";
import {
  getCurveNodeIdsTouchingMarquee as getEditorCurveNodeIdsTouchingMarquee,
  getNodeIdsInMarquee as getEditorNodeIdsInMarquee,
} from "./marquee-select";
import { canPickNodeAtPoint } from "./pick-visibility";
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

export interface EditorSelectionApi extends EditorSelectionPropertiesApi {
  canPickAt(nodeId: string, point: Point): boolean;
  clear(): void;
  clearPreservingFocus(): void;
  clickInside(
    point: Point,
    options?: {
      detail?: number;
      metaKey?: boolean;
      shiftKey?: boolean;
      targetNodeId?: string | null;
    }
  ): boolean;
  readonly colors: EditorSelectionColorsApi;
  deselect(nodeId: string): void;
  ensure(nodeId: string): void;
  exitGroupFocus(): void;
  readonly focusedGroupId: string | null;
  getBounds(nodeIds?: readonly string[]): Bounds | null;
  getBoundsNodeIdAtPoint(point: Point): string | null;
  getCurveNodeIdsTouchingMarquee(marquee: Bounds): string[];
  getNodeIdAtPoint(point: Point): string | null;
  getNodeIdsInMarquee(marquee: Bounds): string[];
  getPressIntent(point: Point): "drag" | "exit-path-editing";
  getPreviewBounds(nodeIds?: readonly string[]): Bounds | null;
  readonly hoveredNodeId: string | null;
  readonly id: string | null;
  readonly ids: string[];
  readonly isHoveringSuppressed: boolean;
  isSelected(nodeId: string): boolean;
  readonly node: NodeDocument | null;
  readonly nodes: NodeDocument[];
  readonly preview: EditorSelectionPreviewApi;
  select(nodeId: string | null): void;
  set(nodeIds: readonly string[]): void;
  setFocusedGroup(nodeId: string | null): void;
  setHoveredNode(nodeId: string | null): void;
  setHoveringSuppressed(isHoveringSuppressed: boolean): void;
  setSnapGuides(guides: SnapGuide[]): void;
  setSnapping(enabled: boolean): void;
  readonly snapGuides: SnapGuide[];
  readonly snappingEnabled: boolean;
  toggle(nodeId: string): void;
  toggleSnapping(): void;
  readonly transform: EditorSelectionTransformApi;
}

export const createEditorSelectionApi = (
  editor: Editor
): EditorSelectionApi => {
  const colors = createEditorSelectionColorsApi(editor);
  const preview = createEditorSelectionPreviewApi(editor);
  const properties = createEditorSelectionPropertiesApi(editor);
  const transform = createEditorSelectionTransformApi(editor);

  const api: EditorSelectionApi = {
    ...properties,
    colors,
    preview,
    transform,

    get hoveredNodeId() {
      return editor.getState().hoveredNodeId;
    },

    get focusedGroupId() {
      return editor.getState().focusedGroupId;
    },

    get isHoveringSuppressed() {
      return editor.getState().isHoveringSuppressed;
    },

    get node() {
      return editor.nodes.get(api.id);
    },

    get nodes() {
      return api.ids
        .map((nodeId) => editor.nodes.get(nodeId))
        .filter((node): node is NodeDocument => Boolean(node));
    },

    get id() {
      return api.ids.at(-1) || null;
    },

    get ids() {
      return editor.getState().selectedNodeIds;
    },

    get snapGuides() {
      return editor.getState().snapGuides;
    },

    get snappingEnabled() {
      return editor.getState().snappingEnabled;
    },

    setSnapping(enabled) {
      editor.getState().setSnappingEnabled(enabled);
    },

    toggleSnapping() {
      api.setSnapping(!api.snappingEnabled);
    },

    setSnapGuides(guides) {
      if (guides.length === 0 && api.snapGuides.length === 0) {
        return;
      }

      editor.getState().setSnapGuides(guides);
    },

    clear() {
      editor.raster.commitCrop();
      clearEditorSelection(editor);
    },

    clearPreservingFocus() {
      editor.raster.commitCrop();
      clearEditorSelectionPreservingFocus(editor);
    },

    select(nodeId) {
      if (
        editor.raster.cropSession &&
        (api.ids.length !== 1 || api.id !== nodeId)
      ) {
        editor.raster.commitCrop();
      }
      selectEditorNode(editor, nodeId);
    },

    set(nodeIds) {
      if (
        editor.raster.cropSession &&
        (nodeIds.length !== 1 || nodeIds[0] !== api.id)
      ) {
        editor.raster.commitCrop();
      }
      setEditorSelectedNodes(editor, nodeIds);
    },

    toggle(nodeId) {
      if (editor.raster.cropSession) {
        editor.raster.commitCrop();
      }
      toggleEditorSelection(editor, nodeId);
    },

    deselect(nodeId) {
      if (editor.raster.cropSession) {
        editor.raster.commitCrop();
      }
      deselectEditorNode(editor, nodeId);
    },

    ensure(nodeId) {
      ensureEditorSelected(editor, nodeId);
    },

    isSelected(nodeId) {
      return isEditorSelected(editor, nodeId);
    },

    getPressIntent(point) {
      return getEditorSelectionPressIntent(editor, point);
    },

    clickInside(point, options) {
      return clickEditorInsideSelection(editor, point, options);
    },

    canPickAt(nodeId, point) {
      return canPickNodeAtPoint(editor, nodeId, point);
    },

    getBoundsNodeIdAtPoint(point) {
      return findBoundsNodeIdAtPoint(editor, point);
    },

    getNodeIdAtPoint(point) {
      return (
        findPaintedNodeIdAtPoint(editor, point) ||
        findBoundsNodeIdAtPoint(editor, point)
      );
    },

    getNodeIdsInMarquee(marquee) {
      return getEditorNodeIdsInMarquee(editor, marquee);
    },

    getCurveNodeIdsTouchingMarquee(marquee) {
      return getEditorCurveNodeIdsTouchingMarquee(editor, marquee);
    },

    getBounds(nodeIds) {
      return getEditorSelectionBounds(editor, nodeIds ?? api.ids);
    },

    getPreviewBounds(nodeIds) {
      return getEditorSelectionPreviewBounds(editor, nodeIds ?? api.ids);
    },

    setHoveredNode(nodeId) {
      return measurePerf(PERF_SPANS.hoverNodeSet, () => {
        editor.getState().setHoveredNodeId(nodeId);
      });
    },

    setFocusedGroup(nodeId) {
      editor.getState().setFocusedGroupId(nodeId);
    },

    exitGroupFocus() {
      if (!api.focusedGroupId) {
        return;
      }

      const currentFocusedGroupId = api.focusedGroupId;
      const focusedGroup = editor.nodes.get(currentFocusedGroupId);
      const nextFocusedGroupId =
        focusedGroup?.parentId && focusedGroup.parentId !== ROOT_PARENT_ID
          ? focusedGroup.parentId
          : null;

      editor.getState().setFocusedGroupId(nextFocusedGroupId);
      editor.getState().selectNode(currentFocusedGroupId);
    },

    setHoveringSuppressed(isHoveringSuppressed) {
      editor.getState().setHoveringSuppressed(isHoveringSuppressed);
    },
  };

  return api;
};
