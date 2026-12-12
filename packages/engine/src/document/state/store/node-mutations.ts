import type { NodeDocument } from "@punchpress/punch-schema";
import {
  normalizePathNodeContours,
  withPathNodeContours,
} from "../../../nodes/path/path-contours";
import type {
  EditorStorePatch,
  EditorStoreState,
  NodePatch,
  NodeUpdater,
} from "./editor-store-types";

export const applyNodeUpdate = (
  node: NodeDocument,
  updater: NodeUpdater
): NodeDocument => {
  const mergeNodeUpdate = (
    nextNode: NodeDocument | NodePatch | null | undefined
  ): NodeDocument => {
    if (!(nextNode && typeof nextNode === "object")) {
      return node;
    }

    const nodeTransform = "transform" in node ? node.transform : undefined;
    const nextTransform =
      "transform" in nextNode ? nextNode.transform : undefined;
    const mergedNode = {
      ...node,
      ...nextNode,
      ...(nextTransform
        ? {
            transform: {
              ...nodeTransform,
              ...nextTransform,
            },
          }
        : nodeTransform
          ? { transform: nodeTransform }
          : {}),
    } as NodeDocument;

    return node.type === "path" &&
      "contours" in nextNode &&
      Array.isArray(nextNode.contours)
      ? (withPathNodeContours(mergedNode, nextNode.contours) as NodeDocument)
      : normalizePathNodeContours(mergedNode);
  };

  if (typeof updater === "function") {
    return mergeNodeUpdate(updater(node));
  }

  return mergeNodeUpdate(updater);
};

export const mapNodeById = (
  nodes: readonly NodeDocument[],
  targetId: string,
  updater: NodeUpdater
): NodeDocument[] => {
  return nodes.map((node) => {
    if (node.id !== targetId) {
      return node;
    }

    return applyNodeUpdate(node, updater);
  });
};

export const mapNodesByIds = (
  nodes: readonly NodeDocument[],
  targetIds: readonly string[],
  updater: NodeUpdater
): NodeDocument[] => {
  if (targetIds.length === 0) {
    return [...nodes];
  }

  const targetIdSet = new Set(targetIds);

  return nodes.map((node) => {
    if (!targetIdSet.has(node.id)) {
      return node;
    }

    return applyNodeUpdate(node, updater);
  });
};

export const orderNodesByIds = (
  nodes: readonly NodeDocument[],
  orderedIds: readonly string[]
): NodeDocument[] => {
  if (orderedIds.length !== nodes.length) {
    return [...nodes];
  }

  const nodesById = new Map(nodes.map((node) => [node.id, node]));
  const orderedNodes = orderedIds
    .map((nodeId) => nodesById.get(nodeId))
    .filter((node): node is NodeDocument => Boolean(node));

  return orderedNodes.length === nodes.length ? orderedNodes : [...nodes];
};

export const withDocumentMutation = (
  _unusedState: EditorStoreState,
  nextState: EditorStorePatch
): EditorStorePatch => {
  return nextState;
};
