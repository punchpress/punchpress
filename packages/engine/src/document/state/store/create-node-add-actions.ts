import {
  type LocalFontDescriptor,
  ROOT_PARENT_ID,
  type ShapeKindDocument,
} from "@punchpress/punch-schema";
import {
  createDefaultArtboardNode,
  getNextArtboardName,
} from "../../../nodes/artboard/model";
import {
  createDefaultEmptyNode,
  getNextLayerName,
} from "../../../nodes/empty/model";
import { createDefaultPathNode } from "../../../nodes/path/model";
import { normalizePathNodeContours } from "../../../nodes/path/path-contours";
import type { Point } from "../../../nodes/primitives/geometry-types";
import { createDefaultShapeNode } from "../../../nodes/shape/model";
import { createDefaultNode } from "../../../nodes/text/model";
import type {
  AddNodeOptions,
  EditorStoreSet,
  FontDescriptorInput,
} from "./editor-store-types";
import { withDocumentMutation } from "./node-mutations";

export const createNodeAddActions = (
  set: EditorStoreSet,
  resolveDefaultFont: () => LocalFontDescriptor
) => {
  return {
    addArtboardNode: (
      point?: Point | null,
      options: AddNodeOptions = {}
    ): string | null => {
      const activatePointer = options.activatePointer !== false;
      const nodePatch = options.patch ? { ...options.patch } : {};
      let insertedNodeId: string | null = null;

      if (point) {
        nodePatch.transform = {
          ...nodePatch.transform,
          x: point.x,
          y: point.y,
        };
      }

      set((state) => {
        const node = createDefaultArtboardNode(
          nodePatch.name || getNextArtboardName(state.nodes)
        );
        const patchedTransform = nodePatch.transform;

        Object.assign(node, {
          ...nodePatch,
          transform: node.transform,
        });

        if (patchedTransform) {
          node.transform = {
            ...node.transform,
            ...patchedTransform,
          };
        }

        insertedNodeId = node.id;

        return withDocumentMutation(state, {
          activeTool: activatePointer ? "pointer" : state.activeTool,
          editingNodeId: null,
          editingOriginalText: "",
          editingText: "",
          focusedGroupId: null,
          nodes: [...state.nodes, node],
          pathEditingNodeId: null,
          pathEditingPoint: null,
          pathEditingPoints: [],
          selectedNodeIds: [node.id],
        });
      });

      return insertedNodeId;
    },

    addEmptyNode: (): string | null => {
      let insertedNodeId: string | null = null;

      set((state) => {
        const node = createDefaultEmptyNode(getNextLayerName(state.nodes));
        insertedNodeId = node.id;

        return withDocumentMutation(state, {
          editingNodeId: null,
          editingOriginalText: "",
          editingText: "",
          focusedGroupId: null,
          nodes: [...state.nodes, node],
          pathEditingNodeId: null,
          pathEditingPoint: null,
          pathEditingPoints: [],
          selectedNodeIds: [node.id],
        });
      });

      return insertedNodeId;
    },

    addShapeNode: (
      point?: Point | null,
      shape?: ShapeKindDocument,
      options: AddNodeOptions = {}
    ): string => {
      const node = createDefaultShapeNode(shape);
      const activatePointer = options.activatePointer !== false;
      const nodePatch = options.patch || null;

      if (point) {
        node.transform = {
          ...node.transform,
          x: point.x,
          y: point.y,
        };
      }

      if (nodePatch) {
        Object.assign(node, nodePatch);

        if (nodePatch.transform) {
          node.transform = {
            ...node.transform,
            ...nodePatch.transform,
          };
        }
      }

      set((state) =>
        withDocumentMutation(state, {
          activeTool: activatePointer ? "pointer" : state.activeTool,
          editingNodeId: null,
          editingOriginalText: "",
          editingText: "",
          focusedGroupId: null,
          nodes: [...state.nodes, node],
          pathEditingNodeId: null,
          pathEditingPoint: null,
          pathEditingPoints: [],
          selectedNodeIds: [node.id],
        })
      );

      return node.id;
    },

    addTextNode: (
      point?: Point | null,
      font?: FontDescriptorInput,
      options: AddNodeOptions = {}
    ): string => {
      const node = createDefaultNode(font || resolveDefaultFont());
      const nodePatch = options.patch || null;

      if (point) {
        node.transform = {
          ...node.transform,
          x: point.x,
          y: point.y,
        };
      }

      if (nodePatch) {
        Object.assign(node, nodePatch);

        if (nodePatch.transform) {
          node.transform = {
            ...node.transform,
            ...nodePatch.transform,
          };
        }
      }

      set((state) =>
        withDocumentMutation(state, {
          activeTool: "pointer",
          editingNodeId: node.id,
          editingOriginalText: node.text,
          editingText: node.text,
          focusedGroupId: null,
          nodes: [...state.nodes, node],
          pathEditingNodeId: null,
          pathEditingPoint: null,
          pathEditingPoints: [],
          selectedNodeIds: [node.id],
        })
      );

      return node.id;
    },

    addVectorNode: (
      point?: Point | null,
      options: AddNodeOptions = {}
    ): string => {
      const node = createDefaultPathNode(ROOT_PARENT_ID);
      const activatePointer = options.activatePointer !== false;
      const nodePatch = options.patch || null;

      if (point) {
        node.transform = {
          ...node.transform,
          x: point.x,
          y: point.y,
        };
      }

      if (nodePatch) {
        Object.assign(node, nodePatch.path || nodePatch);
      }

      const normalizedNode = normalizePathNodeContours(node);

      set((state) =>
        withDocumentMutation(state, {
          activeTool: activatePointer ? "pointer" : state.activeTool,
          editingNodeId: null,
          editingOriginalText: "",
          editingText: "",
          focusedGroupId: null,
          nodes: [...state.nodes, normalizedNode],
          pathEditingNodeId: null,
          pathEditingPoint: null,
          pathEditingPoints: [],
          selectedNodeIds: [normalizedNode.id],
        })
      );

      return normalizedNode.id;
    },

    addPathNode: (
      parentId: string | null | undefined,
      point?: Point | null,
      options: AddNodeOptions = {}
    ): string => {
      const resolvedParentId = parentId || ROOT_PARENT_ID;
      const node = createDefaultPathNode(resolvedParentId);
      const activatePointer = options.activatePointer !== false;
      const nodePatch = options.patch || null;
      const selectionNodeId =
        options.selectionNodeId ||
        (resolvedParentId === ROOT_PARENT_ID ? node.id : resolvedParentId);

      if (point) {
        node.transform = {
          ...node.transform,
          x: point.x,
          y: point.y,
        };
      }

      if (nodePatch) {
        Object.assign(node, nodePatch);

        if (nodePatch.transform) {
          node.transform = {
            ...node.transform,
            ...nodePatch.transform,
          };
        }
      }

      const normalizedNode = normalizePathNodeContours(node);

      set((state) =>
        withDocumentMutation(state, {
          activeTool: activatePointer ? "pointer" : state.activeTool,
          editingNodeId: null,
          editingOriginalText: "",
          editingText: "",
          focusedGroupId: state.focusedGroupId,
          nodes: [...state.nodes, normalizedNode],
          pathEditingNodeId: null,
          pathEditingPoint: null,
          pathEditingPoints: [],
          selectedNodeIds: [selectionNodeId],
        })
      );

      return normalizedNode.id;
    },
  };
};
