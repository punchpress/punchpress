import { type NodeDocument, ROOT_PARENT_ID } from "@punchpress/punch-schema";
import type { EffectPresentation } from "../appearance/effects/effect-filter";
import type { Editor } from "../editor";
import type { EditorSelectionDragPreview } from "../editor-types";
import { buildNodeCapabilityGeometry } from "./node-capabilities";
import type { NodeRenderGeometry } from "./node-capabilities-types";
import { isArtboardNode, isGroupNode } from "./node-tree";
import type { Bounds } from "./primitives/geometry-types";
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

export interface EditorNodeTreeSlice {
  readonly activeLayer: NodeDocument | null;
  readonly activeLayerId: string | null;
  buildPreviewNodeGeometry(node: NodeDocument): NodeRenderGeometry | null;
  readonly geometryById: Map<string, NodeRenderGeometry | null>;
  getChildNodeIds(parentId?: string): string[];
  getDescendantLeafNodeIds(nodeId: string): string[];
  getEffectiveSelectionNodeIds(nodeIds?: readonly string[]): string[];
  getLayerPreviewClip(layerId: string, clip: Bounds | null): Bounds | null;
  getLayerPreviewEffects(
    layerId: string,
    effects: EffectPresentation | null
  ): EffectPresentation | null;
  getNode(nodeId: string | null | undefined): NodeDocument | null;
  getNodeArtRevision(nodeId: string): number;
  getNodeElement(nodeId: string): HTMLElement | null;
  getNodeTransformElement(nodeId: string): HTMLElement | null;
  getPreviewPresentationPlan(
    preview?: EditorSelectionDragPreview | null
  ): PreviewPresentationPlan;
  getRenderTree(): RenderTree;
  getSelectionTargetNodeId(nodeId: string | null | undefined): string | null;
  isActiveLayer(nodeId: string | null | undefined): boolean;
  isArtboardNode(nodeId: string | null | undefined): boolean;
  isDescendantOf(
    nodeId: string | null | undefined,
    ancestorId: string | null | undefined
  ): boolean;
  isGroupNode(nodeId: string | null | undefined): boolean;
  isNodeEffectivelyVisible(nodeId: string | null | undefined): boolean;
  readonly layerNodeIds: string[];
  readonly nodes: NodeDocument[];
  notifyPlacementSurfaceApplied(): void;
  registerNodeElement(nodeId: string, element: HTMLElement | null): void;
  registerNodeTransformElement(
    nodeId: string,
    element: HTMLElement | null
  ): void;
  subscribePlacementSurface(listener: () => void): () => void;
}

export const editorNodeTreeSlice: EditorNodeTreeSlice & ThisType<Editor> = {
  get geometryById() {
    return this.geometry.getAll(this.nodes, this.fontRevision);
  },

  buildPreviewNodeGeometry(node) {
    const font = "font" in node ? this.fonts.getLoadedFont(node.font) : null;

    return buildNodeCapabilityGeometry(node, font);
  },

  get nodes() {
    return this.getState().nodes;
  },

  get layerNodeIds() {
    return [...this.getChildNodeIds(ROOT_PARENT_ID)].reverse();
  },

  get activeLayer() {
    return this.getNode(this.activeLayerId);
  },

  get activeLayerId() {
    return this.getState().activeLayerId;
  },

  getNode(nodeId) {
    return this.nodeTree.getNode(this.nodes, nodeId);
  },

  getChildNodeIds(parentId = ROOT_PARENT_ID) {
    return this.nodeTree.getChildNodeIds(this.nodes, parentId);
  },

  getDescendantLeafNodeIds(nodeId) {
    return this.nodeTree.getDescendantLeafNodeIds(this.nodes, nodeId);
  },

  getEffectiveSelectionNodeIds(nodeIds) {
    return this.nodeTree.getEffectiveSelectionNodeIds(
      this.nodes,
      nodeIds ?? this.selectedNodeIds
    );
  },

  getNodeArtRevision(nodeId) {
    return this.nodeTree.getArtRevision(this.nodes, nodeId);
  },

  getSelectionTargetNodeId(nodeId) {
    return this.nodeTree.getSelectionTargetNodeId(
      this.nodes,
      nodeId,
      this.focusedGroupId
    );
  },

  isDescendantOf(nodeId, ancestorId) {
    return this.nodeTree.isDescendantOf(this.nodes, nodeId, ancestorId);
  },

  isGroupNode(nodeId) {
    return isGroupNode(this.getNode(nodeId));
  },

  isArtboardNode(nodeId) {
    return isArtboardNode(this.getNode(nodeId));
  },

  isActiveLayer(nodeId) {
    return Boolean(nodeId && this.activeLayerId === nodeId);
  },

  isNodeEffectivelyVisible(nodeId) {
    const node = this.getNode(nodeId);
    if (!node || node.visible === false) {
      return false;
    }

    if (node.parentId === ROOT_PARENT_ID) {
      return true;
    }

    return this.isNodeEffectivelyVisible(node.parentId);
  },

  getRenderTree() {
    return getEditorRenderTree(this);
  },

  getLayerPreviewEffects(layerId, effects) {
    return getEditorLayerPreviewEffects(this, layerId, effects);
  },

  getLayerPreviewClip(layerId, clip) {
    return getEditorLayerPreviewClip(this, layerId, clip);
  },

  getPreviewPresentationPlan(preview) {
    return getEditorPreviewPresentationPlan(
      this,
      preview === undefined ? this.selectionDragPreview : preview
    );
  },

  registerNodeElement(nodeId, element) {
    if (element) {
      this.nodeElements.set(nodeId, element);
    } else {
      this.nodeElements.delete(nodeId);
    }
  },

  registerNodeTransformElement(nodeId, element) {
    const currentElement = this.nodeTransformElements.get(nodeId) || null;

    if (currentElement === element) {
      return;
    }

    if (element) {
      this.nodeTransformElements.set(nodeId, element);
    } else {
      this.nodeTransformElements.delete(nodeId);
    }

    this.notifyInteractionPreviewChanged();
  },

  getNodeElement(nodeId) {
    return this.nodeElements.get(nodeId) || null;
  },

  getNodeTransformElement(nodeId) {
    return this.nodeTransformElements.get(nodeId) || null;
  },

  notifyPlacementSurfaceApplied() {
    for (const listener of this.placementSurfaceListeners) {
      listener();
    }
  },

  subscribePlacementSurface(listener) {
    this.placementSurfaceListeners.add(listener);

    return () => {
      this.placementSurfaceListeners.delete(listener);
    };
  },
};
