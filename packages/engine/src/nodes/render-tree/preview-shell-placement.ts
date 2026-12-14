import { type NodeDocument, ROOT_PARENT_ID } from "@punchpress/punch-schema";
import type { Editor } from "../../editor";
import { isContainerNode } from "../node-tree";

export const resolvePlacedPreviewNodeIds = (
  editor: Editor,
  placedNodeIds: readonly string[],
  previewNodeIds: readonly string[],
  committedNodeIdSet: ReadonlySet<string>
): string[] => {
  if (placedNodeIds.length === 0) {
    return [];
  }

  const placedNodeIdSet = new Set(placedNodeIds);

  if (previewNodeIds.every((nodeId) => placedNodeIdSet.has(nodeId))) {
    return [...previewNodeIds];
  }

  const previewNodeIdSet = new Set(previewNodeIds);
  const descendantsByRoot = getCoveredDescendantsByPreviewRoot(
    editor,
    placedNodeIds,
    previewNodeIdSet,
    committedNodeIdSet
  );
  const resolvedNodeIds: string[] = [];

  for (const previewNodeId of previewNodeIds) {
    const placedAncestorId = getPlacedPreviewAncestorId(
      editor,
      previewNodeId,
      placedNodeIdSet,
      previewNodeIdSet
    );

    if (placedAncestorId) {
      resolvedNodeIds.push(placedAncestorId);
    }

    resolvedNodeIds.push(...(descendantsByRoot.get(previewNodeId) || []));
  }

  return [...new Set(resolvedNodeIds)];
};

export const isCommittedPlacement = (
  editor: Editor,
  placedNodeId: string,
  committedNodeIdSet: ReadonlySet<string>
) => {
  if (committedNodeIdSet.has(placedNodeId)) {
    return true;
  }

  if (
    editor.tools.pathEditing.nodeId ||
    !isContainerNode(editor.nodes.get(placedNodeId))
  ) {
    return false;
  }

  const leafNodeIds = editor.nodes.getDescendantLeafIds(placedNodeId);

  return (
    leafNodeIds.length > 0 &&
    leafNodeIds.every((nodeId: string) => committedNodeIdSet.has(nodeId))
  );
};

const getCoveredDescendantsByPreviewRoot = (
  editor: Editor,
  placedNodeIds: readonly string[],
  previewNodeIdSet: ReadonlySet<string>,
  committedNodeIdSet: ReadonlySet<string>
) => {
  const descendantsByRoot = new Map<string, string[]>();

  for (const placedNodeId of placedNodeIds) {
    let currentNode = editor.nodes.get(placedNodeId);
    let isCovered: boolean | null = null;

    while (currentNode) {
      if (previewNodeIdSet.has(currentNode.id)) {
        isCovered ??= isCommittedPlacement(
          editor,
          placedNodeId,
          committedNodeIdSet
        );

        if (!isCovered) {
          break;
        }

        const descendants = descendantsByRoot.get(currentNode.id) || [];
        descendants.push(placedNodeId);
        descendantsByRoot.set(currentNode.id, descendants);
      }

      currentNode = getParentNode(editor, currentNode);
    }
  }

  return descendantsByRoot;
};

const getPlacedPreviewAncestorId = (
  editor: Editor,
  previewNodeId: string,
  placedNodeIdSet: ReadonlySet<string>,
  previewNodeIdSet: ReadonlySet<string>
) => {
  let currentNode = editor.nodes.get(previewNodeId);

  while (currentNode) {
    if (
      placedNodeIdSet.has(currentNode.id) &&
      canMapPreviewToPlacedNode(editor, currentNode.id, previewNodeIdSet)
    ) {
      return currentNode.id;
    }

    currentNode = getParentNode(editor, currentNode);
  }

  return null;
};

const canMapPreviewToPlacedNode = (
  editor: Editor,
  placedNodeId: string,
  previewNodeIdSet: ReadonlySet<string>
) => {
  if (editor.tools.pathEditing.nodeId) {
    return false;
  }

  if (previewNodeIdSet.has(placedNodeId)) {
    return true;
  }

  if (editor.nodes.get(placedNodeId)?.type !== "vector") {
    return false;
  }

  const renderedChildPathIds = editor.nodes
    .getChildIds(placedNodeId)
    .filter((childNodeId: string) => {
      return (
        editor.nodes.isEffectivelyVisible(childNodeId) &&
        editor.nodes.get(childNodeId)?.type === "path"
      );
    });

  return (
    renderedChildPathIds.length > 0 &&
    renderedChildPathIds.every((childNodeId: string) =>
      previewNodeIdSet.has(childNodeId)
    )
  );
};

const getParentNode = (editor: Editor, node: NodeDocument) => {
  return node.parentId && node.parentId !== ROOT_PARENT_ID
    ? editor.nodes.get(node.parentId)
    : null;
};
