import {
  type ArtboardNodeDocument,
  type NodeDocument,
  ROOT_PARENT_ID,
} from "@punchpress/punch-schema";
import type { EffectPresentation } from "../appearance";
import type { Editor } from "../editor";
import type { EditorSelectionDragPreview } from "../editor-types";
import { buildNodeCapabilityGeometry } from "./node-capabilities";
import type { NodeRenderGeometry } from "./node-capabilities-types";
import { isArtboardNode, isGroupNode } from "./node-tree";
import type { Bounds } from "./primitives/geometry-types";
import { cullRenderTree as cullEditorRenderTree } from "./render-tree/cull-render-tree";
import {
  getLayerPreviewClip as getEditorLayerPreviewClip,
  getLayerPreviewEffects as getEditorLayerPreviewEffects,
} from "./render-tree/layer-preview";
import {
  getPreviewPresentationPlan as getEditorPreviewPresentationPlan,
  type PreviewPresentationPlan,
} from "./render-tree/preview-placement";
import {
  getRenderTree as getEditorRenderTree,
  type RenderTree,
} from "./render-tree/render-tree";
import {
  getSpatialIndex as getEditorSpatialIndex,
  type SpatialIndex,
} from "./spatial-index";

export interface EditorNodeTreeApi {
  readonly activeLayer: NodeDocument | null;
  readonly activeLayerId: string | null;
  readonly all: NodeDocument[];
  buildPreviewGeometry(node: NodeDocument): NodeRenderGeometry | null;
  readonly geometryById: Map<string, NodeRenderGeometry | null>;
  get(nodeId: string | null | undefined): NodeDocument | null;
  getOwningFrame(
    nodeId: string | null | undefined
  ): ArtboardNodeDocument | null;
  getArtRevision(nodeId: string): number;
  getChildIds(parentId?: string): string[];
  getDescendantLeafIds(nodeId: string): string[];
  getEffectiveSelectionIds(nodeIds?: readonly string[]): string[];
  getElement(nodeId: string): HTMLElement | null;
  getLayerPreviewClip(layerId: string, clip: Bounds | null): Bounds | null;
  getLayerPreviewEffects(
    layerId: string,
    effects: EffectPresentation | null
  ): EffectPresentation | null;
  getPreviewPresentationPlan(
    preview?: EditorSelectionDragPreview | null
  ): PreviewPresentationPlan;
  getCulledRenderTree(
    cullBounds: Bounds | null,
    pinnedNodeIds?: ReadonlySet<string>,
    previousCulled?: RenderTree | null
  ): RenderTree;
  getRenderTree(): RenderTree;
  getSpatialIndex(): SpatialIndex;
  getSelectionTargetId(nodeId: string | null | undefined): string | null;
  getTransformElement(nodeId: string): HTMLElement | null;
  isActiveLayer(nodeId: string | null | undefined): boolean;
  isArtboard(nodeId: string | null | undefined): boolean;
  isDescendantOf(
    nodeId: string | null | undefined,
    ancestorId: string | null | undefined
  ): boolean;
  isLocked(nodeId: string): boolean;
  isEffectivelyVisible(nodeId: string | null | undefined): boolean;
  isGroup(nodeId: string | null | undefined): boolean;
  readonly layerIds: string[];
  notifyPlacementSurfaceApplied(): void;
  registerElement(nodeId: string, element: HTMLElement | null): void;
  registerTransformElement(nodeId: string, element: HTMLElement | null): void;
  subscribePlacementSurface(listener: () => void): () => void;
}

export const createEditorNodeTreeApi = (editor: Editor): EditorNodeTreeApi => {
  const api: EditorNodeTreeApi = {
    get geometryById() {
      return editor.geometry.getAll(api.all, editor.nodes.fonts.revision);
    },

    buildPreviewGeometry(node) {
      const font =
        "font" in node ? editor.fonts.getLoadedFont(node.font) : null;

      return buildNodeCapabilityGeometry(node, font);
    },

    get all() {
      return editor.getState().nodes;
    },

    get layerIds() {
      return [...api.getChildIds(ROOT_PARENT_ID)].reverse();
    },

    get activeLayer() {
      return api.get(api.activeLayerId);
    },

    get activeLayerId() {
      return editor.getState().activeLayerId;
    },

    get(nodeId) {
      return editor.nodeTree.getNode(api.all, nodeId);
    },

    getOwningFrame(nodeId) {
      let node = api.get(nodeId);
      while (node) {
        if (node.type === "artboard") return node;
        node = api.get(node.parentId);
      }
      return null;
    },

    getChildIds(parentId = ROOT_PARENT_ID) {
      return editor.nodeTree.getChildNodeIds(api.all, parentId);
    },

    getDescendantLeafIds(nodeId) {
      return editor.nodeTree.getDescendantLeafNodeIds(api.all, nodeId);
    },

    getEffectiveSelectionIds(nodeIds) {
      return editor.nodeTree.getEffectiveSelectionNodeIds(
        api.all,
        nodeIds ?? editor.selection.ids
      );
    },

    getArtRevision(nodeId) {
      return editor.nodeTree.getArtRevision(api.all, nodeId);
    },

    getSelectionTargetId(nodeId) {
      return editor.nodeTree.getSelectionTargetNodeId(
        api.all,
        nodeId,
        editor.selection.focusedGroupId
      );
    },

    isDescendantOf(nodeId, ancestorId) {
      return editor.nodeTree.isDescendantOf(api.all, nodeId, ancestorId);
    },

    isGroup(nodeId) {
      return isGroupNode(api.get(nodeId));
    },

    isArtboard(nodeId) {
      return isArtboardNode(api.get(nodeId));
    },

    isActiveLayer(nodeId) {
      return Boolean(nodeId && api.activeLayerId === nodeId);
    },

    isLocked(nodeId) {
      let node = api.get(nodeId);
      while (node) {
        if (node.locked) return true;
        node = api.get(node.parentId);
      }
      return false;
    },
    isEffectivelyVisible(nodeId) {
      const node = api.get(nodeId);
      if (!node || node.visible === false) {
        return false;
      }

      if (node.parentId === ROOT_PARENT_ID) {
        return true;
      }

      return api.isEffectivelyVisible(node.parentId);
    },

    getCulledRenderTree(cullBounds, pinnedNodeIds, previousCulled) {
      return cullEditorRenderTree(
        editor,
        getEditorRenderTree(editor),
        cullBounds,
        pinnedNodeIds,
        previousCulled
      );
    },

    getRenderTree() {
      return getEditorRenderTree(editor);
    },

    getSpatialIndex() {
      return getEditorSpatialIndex(editor);
    },

    getLayerPreviewEffects(layerId, effects) {
      return getEditorLayerPreviewEffects(editor, layerId, effects);
    },

    getLayerPreviewClip(layerId, clip) {
      return getEditorLayerPreviewClip(editor, layerId, clip);
    },

    getPreviewPresentationPlan(preview) {
      return getEditorPreviewPresentationPlan(
        editor,
        preview === undefined ? editor.selection.preview.drag : preview
      );
    },

    registerElement(nodeId, element) {
      if (element) {
        editor.nodeElements.set(nodeId, element);
      } else {
        editor.nodeElements.delete(nodeId);
      }
    },

    registerTransformElement(nodeId, element) {
      const currentElement = editor.nodeTransformElements.get(nodeId) || null;

      if (currentElement === element) {
        return;
      }

      if (element) {
        editor.nodeTransformElements.set(nodeId, element);
      } else {
        editor.nodeTransformElements.delete(nodeId);
      }

      editor.selection.preview.notifyInteractionChanged();
    },

    getElement(nodeId) {
      return editor.nodeElements.get(nodeId) || null;
    },

    getTransformElement(nodeId) {
      return editor.nodeTransformElements.get(nodeId) || null;
    },

    notifyPlacementSurfaceApplied() {
      for (const listener of editor.placementSurfaceListeners) {
        listener();
      }
    },

    subscribePlacementSurface(listener) {
      editor.placementSurfaceListeners.add(listener);

      return () => {
        editor.placementSurfaceListeners.delete(listener);
      };
    },
  };

  return api;
};
