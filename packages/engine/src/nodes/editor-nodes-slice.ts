import {
  createLocalFontDescriptor,
  type NodeDocument,
  type ShapeKindDocument,
} from "@punchpress/punch-schema";
import {
  addEmptyLayer as addEditorEmptyLayer,
  bringToFront as bringEditorToFront,
  deleteNode as deleteEditorNode,
  deleteSelected as deleteEditorSelected,
  duplicate as duplicateEditorNodes,
  groupSelected as groupEditorSelected,
  insertNodes as insertEditorNodes,
  moveNodeToParent as moveEditorNodeToParent,
  renameGroup as renameEditorGroup,
  sendToBack as sendEditorToBack,
  setNodeOrder as setEditorNodeOrder,
  toggleVisibility as toggleEditorVisibility,
  ungroup as ungroupEditorNodes,
  updateNode as updateEditorNode,
  updateNodes as updateEditorNodes,
  updateSelectedNode as updateEditorSelectedNode,
} from "../document/node-actions";
import type {
  FontDescriptorInput,
  NodeUpdater,
} from "../document/state/store/editor-store-types";
import type { Editor } from "../editor";
import {
  addArtboardNode as addEditorArtboardNode,
  addShapeNode as addEditorShapeNode,
  addTextNode as addEditorTextNode,
  addVectorNode as addEditorVectorNode,
} from "../tools/editing/editing-actions";
import { beginNodePlacement as beginEditorNodePlacement } from "./placement/node-placement";
import type { NodePlacementSession } from "./placement/shape-placement";
import type { Point } from "./primitives/geometry-types";

export interface EditorNodesSlice {
  addArtboardNode(point?: Point): string | null;
  addEmptyLayer(): string | null;
  addShapeNode(point?: Point, shape?: ShapeKindDocument): void;
  addTextNode(point?: Point): string;
  addVectorNode(point?: Point): void;
  beginNodePlacement(
    options?: Parameters<typeof beginEditorNodePlacement>[1]
  ): NodePlacementSession | null;
  bringToFront(nodeId?: string): void;
  deleteNode(nodeId: string): void;
  deleteSelected(): void;
  duplicate(nodeId?: string): void;
  groupSelected(): void;
  insertNodes(
    nodes: NodeDocument[],
    options?: { at?: { x: number; y: number } | null }
  ): void;
  moveNodeToParent(
    nodeId: string,
    parentId: string,
    beforeNodeId?: string | null
  ): void;
  renameGroup(nodeId: string, name: string): void;
  sendToBack(nodeId?: string): void;
  setNodeOrder(nodeIds: readonly string[], parentId?: string): void;
  setSelectedFont(font: FontDescriptorInput): string | null;
  setSelectedText(text: string): string | null;
  toggleVisibility(nodeId: string): void;
  ungroup(nodeId?: string): void;
  updateNode(nodeId: string, updater: NodeUpdater): void;
  updateNodes(nodeIds: readonly string[], updater: NodeUpdater): void;
  updateSelectedNode(updater: NodeUpdater): void;
}

export const editorNodesSlice: EditorNodesSlice & ThisType<Editor> = {
  addArtboardNode(point) {
    return addEditorArtboardNode(this, point);
  },

  addTextNode(point) {
    return addEditorTextNode(this, point);
  },

  addShapeNode(point, shape) {
    addEditorShapeNode(this, point, shape);
  },

  addVectorNode(point) {
    addEditorVectorNode(this, point);
  },

  addEmptyLayer() {
    return addEditorEmptyLayer(this);
  },

  insertNodes(nodes, options) {
    insertEditorNodes(this, nodes, options);
  },

  deleteSelected() {
    for (const nodeId of this.selectedNodeIds) {
      this.cancelRasterResize(nodeId);
    }
    deleteEditorSelected(this);
  },

  deleteNode(nodeId) {
    this.cancelRasterResize(nodeId);
    deleteEditorNode(this, nodeId);
  },

  duplicate(nodeId) {
    duplicateEditorNodes(this, nodeId);
  },

  groupSelected() {
    groupEditorSelected(this);
  },

  ungroup(nodeId) {
    ungroupEditorNodes(this, nodeId);
  },

  setSelectedText(text) {
    if (!this.selectedNode) {
      return null;
    }

    updateEditorSelectedNode(this, { text });
    return this.selectedNodeId;
  },

  setSelectedFont(font) {
    if (!this.selectedNode) {
      return null;
    }

    updateEditorSelectedNode(this, {
      font: createLocalFontDescriptor(font),
    });
    return this.selectedNodeId;
  },

  setNodeOrder(nodeIds, parentId) {
    setEditorNodeOrder(this, nodeIds, parentId);
  },

  moveNodeToParent(nodeId, parentId, beforeNodeId) {
    moveEditorNodeToParent(this, nodeId, parentId, beforeNodeId);
  },

  renameGroup(nodeId, name) {
    renameEditorGroup(this, nodeId, name);
  },

  toggleVisibility(nodeId) {
    toggleEditorVisibility(this, nodeId);
  },

  sendToBack(nodeId) {
    sendEditorToBack(this, nodeId);
  },

  bringToFront(nodeId) {
    bringEditorToFront(this, nodeId);
  },

  updateNode(nodeId, updater) {
    updateEditorNode(this, nodeId, updater);
  },

  updateNodes(nodeIds, updater) {
    updateEditorNodes(this, nodeIds, updater);
  },

  updateSelectedNode(updater) {
    updateEditorSelectedNode(this, updater);
  },

  beginNodePlacement(options) {
    return beginEditorNodePlacement(this, options);
  },
};
