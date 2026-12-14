import {
  createLocalFontDescriptor,
  type NodeDocument,
  type ShapeKindDocument,
} from "@punchpress/punch-schema";
import { ARTBOARD_HEIGHT, ARTBOARD_WIDTH } from "../constants";
import type { Editor } from "../editor";
import {
  beginNodePlacement as beginEditorNodePlacement,
  type NodePlacementSession,
  type Point,
} from "../nodes";
import {
  addEmptyLayer as addEditorEmptyLayer,
  bringToFront as bringEditorToFront,
  deleteNode as deleteEditorNode,
  deleteSelected as deleteEditorSelected,
  duplicate as duplicateEditorNodes,
  duplicateForDrag as duplicateEditorNodesForDrag,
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
} from "./node-actions";
import {
  addArtboardNode as addEditorArtboardNode,
  addShapeNode as addEditorShapeNode,
  addTextNode as addEditorTextNode,
  addVectorNode as addEditorVectorNode,
} from "./node-add-actions";
import {
  insertComponentNodes,
  recipeToComponentNodes,
} from "./recipe-component-nodes";
import type {
  FontDescriptorInput,
  NodeUpdater,
} from "./state/store/editor-store-types";

export interface EditorNodesSlice {
  addArtboardInCurrentView(): string | null;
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
  duplicateForDrag(nodeId?: string): void;
  groupSelected(): void;
  insertDocumentRecipe(
    document: { nodes: readonly NodeDocument[] },
    options?: { targetCenter?: { x: number; y: number } | null }
  ): { insertedCount: number; skippedImageCount: number };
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
  addArtboardInCurrentView() {
    const shouldFitArtboard = this.nodes.every((node) => node.type === "empty");
    const viewportCenter = this.viewport.getCenter() || {
      x: ARTBOARD_WIDTH / 2,
      y: ARTBOARD_HEIGHT / 2,
    };
    const nodeId = this.addArtboardNode({
      x: viewportCenter.x - ARTBOARD_WIDTH / 2,
      y: viewportCenter.y - ARTBOARD_HEIGHT / 2,
    });

    if (nodeId && shouldFitArtboard) {
      this.viewport.scheduleFocus([nodeId], {
        paddingX: ARTBOARD_WIDTH * 0.1,
        paddingY: ARTBOARD_HEIGHT * 0.1,
      });
    }

    return nodeId;
  },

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

  insertDocumentRecipe(document, options) {
    const { nodes, skippedImageCount } = recipeToComponentNodes(
      document,
      options
    );

    if (nodes.length > 0) {
      insertComponentNodes(this, nodes, options ?? {});
    }

    return { insertedCount: nodes.length, skippedImageCount };
  },

  insertNodes(nodes, options) {
    insertEditorNodes(this, nodes, options);
  },

  deleteSelected() {
    for (const nodeId of this.selectedNodeIds) {
      this.raster.cancelResize(nodeId);
    }
    deleteEditorSelected(this);
  },

  deleteNode(nodeId) {
    this.raster.cancelResize(nodeId);
    deleteEditorNode(this, nodeId);
  },

  duplicate(nodeId) {
    duplicateEditorNodes(this, nodeId);
  },

  duplicateForDrag(nodeId) {
    duplicateEditorNodesForDrag(this, nodeId);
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
