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
import { createLayerActions } from "./layer-actions";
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
  renameLayer as renameEditorLayer,
  toggleLayerLock,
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
export interface EditorNodeActionsApi extends ReturnType<
  typeof createLayerActions
> {
  addArtboard(point?: Point): string | null;
  addArtboardInCurrentView(): string | null;
  addEmptyLayer(): string | null;
  addShape(point?: Point, shape?: ShapeKindDocument): void;
  addText(point?: Point): string;
  addVector(point?: Point): void;
  beginPlacement(
    options?: Parameters<typeof beginEditorNodePlacement>[1]
  ): NodePlacementSession | null;
  bringToFront(nodeId?: string): void;
  delete(nodeId: string): void;
  deleteSelected(): void;
  duplicate(nodeId?: string): void;
  duplicateForDrag(nodeId?: string): void;
  group(): void;
  insert(
    nodes: NodeDocument[],
    options?: { at?: { x: number; y: number } | null }
  ): void;
  insertDocumentRecipe(
    document: { nodes: readonly NodeDocument[] },
    options?: { targetCenter?: { x: number; y: number } | null }
  ): { insertedCount: number; skippedImageCount: number };
  moveToParent(
    nodeId: string,
    parentId: string,
    beforeNodeId?: string | null
  ): void;
  renameLayer(nodeId: string, name: string): void;
  sendToBack(nodeId?: string): void;
  setOrder(nodeIds: readonly string[], parentId?: string): void;
  setSelectedFont(font: FontDescriptorInput): string | null;
  setSelectedText(text: string): string | null;
  toggleLock(nodeId: string): void;
  toggleVisibility(nodeId: string): void;
  ungroup(nodeId?: string): void;
  update(nodeId: string, updater: NodeUpdater): void;
  updateMany(nodeIds: readonly string[], updater: NodeUpdater): void;
  updateSelected(updater: NodeUpdater): void;
}

export const createEditorNodeActionsApi = (
  editor: Editor
): EditorNodeActionsApi => {
  const api: EditorNodeActionsApi = {
    ...createLayerActions(editor),
    addArtboardInCurrentView() {
      const shouldFitArtboard = editor.nodes.all.every(
        (node) => node.type === "empty"
      );
      const viewportCenter = editor.viewport.getCenter() || {
        x: ARTBOARD_WIDTH / 2,
        y: ARTBOARD_HEIGHT / 2,
      };
      const nodeId = api.addArtboard({
        x: viewportCenter.x - ARTBOARD_WIDTH / 2,
        y: viewportCenter.y - ARTBOARD_HEIGHT / 2,
      });

      if (nodeId && shouldFitArtboard) {
        editor.viewport.scheduleFocus([nodeId], {
          paddingX: ARTBOARD_WIDTH * 0.1,
          paddingY: ARTBOARD_HEIGHT * 0.1,
        });
      }

      return nodeId;
    },

    addArtboard(point) {
      return addEditorArtboardNode(editor, point);
    },

    addText(point) {
      return addEditorTextNode(editor, point);
    },

    addShape(point, shape) {
      addEditorShapeNode(editor, point, shape);
    },

    addVector(point) {
      addEditorVectorNode(editor, point);
    },

    addEmptyLayer() {
      return addEditorEmptyLayer(editor);
    },

    insertDocumentRecipe(document, options) {
      const { nodes, skippedImageCount } = recipeToComponentNodes(
        document,
        options
      );

      if (nodes.length > 0) {
        insertComponentNodes(editor, nodes, options ?? {});
      }

      return { insertedCount: nodes.length, skippedImageCount };
    },

    insert(nodes, options) {
      insertEditorNodes(editor, nodes, options);
    },

    deleteSelected() {
      for (const nodeId of editor.selection.ids) {
        editor.raster.cancelResize(nodeId);
      }
      deleteEditorSelected(editor);
    },

    delete(nodeId) {
      editor.raster.cancelResize(nodeId);
      deleteEditorNode(editor, nodeId);
    },

    duplicate(nodeId) {
      duplicateEditorNodes(editor, nodeId);
    },

    duplicateForDrag(nodeId) {
      duplicateEditorNodesForDrag(editor, nodeId);
    },

    group() {
      groupEditorSelected(editor);
    },

    ungroup(nodeId) {
      ungroupEditorNodes(editor, nodeId);
    },

    setSelectedText(text) {
      if (!editor.selection.node) {
        return null;
      }

      updateEditorSelectedNode(editor, { text });
      return editor.selection.id;
    },

    setSelectedFont(font) {
      if (!editor.selection.node) {
        return null;
      }

      updateEditorSelectedNode(editor, {
        font: createLocalFontDescriptor(font),
      });
      return editor.selection.id;
    },

    setOrder(nodeIds, parentId) {
      setEditorNodeOrder(editor, nodeIds, parentId);
    },

    moveToParent(nodeId, parentId, beforeNodeId) {
      moveEditorNodeToParent(editor, nodeId, parentId, beforeNodeId);
    },

    renameLayer(nodeId, name) {
      renameEditorLayer(editor, nodeId, name);
    },

    toggleLock(nodeId) {
      toggleLayerLock(editor, nodeId);
    },
    toggleVisibility(nodeId) {
      toggleEditorVisibility(editor, nodeId);
    },

    sendToBack(nodeId) {
      sendEditorToBack(editor, nodeId);
    },

    bringToFront(nodeId) {
      bringEditorToFront(editor, nodeId);
    },

    update(nodeId, updater) {
      updateEditorNode(editor, nodeId, updater);
    },

    updateMany(nodeIds, updater) {
      updateEditorNodes(editor, nodeIds, updater);
    },

    updateSelected(updater) {
      updateEditorSelectedNode(editor, updater);
    },

    beginPlacement(options) {
      return beginEditorNodePlacement(editor, options);
    },
  };

  return api;
};
