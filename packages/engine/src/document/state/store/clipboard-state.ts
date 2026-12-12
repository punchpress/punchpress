import {
  type NodeDocument,
  PUNCH_CLIPBOARD_MIME_TYPE,
  ROOT_PARENT_ID,
} from "@punchpress/punch-schema";
import {
  createNodeMap,
  getAncestorNodeIds,
  getChildIdsByParent,
  getNodeParentId,
  getSubtreeNodeIds,
  getTreeOrderedNodes,
} from "../../../nodes/node-tree";
import type { Point } from "../../../nodes/primitives/geometry-types";
import { createDefaultNode, createId } from "../../../nodes/text/model";
import type {
  ClipboardContentInput,
  EditorStorePatch,
  EditorStoreState,
  FontDescriptorInput,
} from "./editor-store-types";
import { getSelectedNodeIds } from "./selection-state";

const getClipboardRootNodeIds = (
  nodes: readonly NodeDocument[],
  nodeIds: readonly string[]
) => {
  const selectedNodeIdSet = new Set(nodeIds);

  return nodeIds.filter((nodeId) => {
    return !getAncestorNodeIds(nodes, nodeId).some((ancestorId) => {
      return selectedNodeIdSet.has(ancestorId);
    });
  });
};

export const createClipboardContentState = (
  state: Pick<EditorStoreState, "nodes" | "selectedNodeIds">,
  nodeIds?: readonly string[]
) => {
  const selectedNodeIds = getSelectedNodeIds(state, nodeIds);

  if (selectedNodeIds.length === 0) {
    return null;
  }

  const rootNodeIds = getClipboardRootNodeIds(state.nodes, selectedNodeIds);
  const copiedNodeIds = new Set(
    rootNodeIds.flatMap((nodeId) => getSubtreeNodeIds(state.nodes, nodeId))
  );

  return {
    nodes: state.nodes.filter((node) => copiedNodeIds.has(node.id)),
    rootNodeIds,
    type: PUNCH_CLIPBOARD_MIME_TYPE,
    version: 1 as const,
  };
};

interface CloneClipboardOptions {
  offset?: Point;
  preserveRootParents?: boolean;
}

const cloneClipboardContentState = (
  content: ClipboardContentInput,
  {
    offset = { x: 0, y: 0 },
    preserveRootParents = false,
  }: CloneClipboardOptions = {}
) => {
  if (!(content?.nodes?.length && content?.rootNodeIds?.length)) {
    return null;
  }

  const idMap = new Map<string, string>(
    content.nodes.map((node) => [node.id, createId()])
  );
  const rootNodeIdSet = new Set(content.rootNodeIds);
  const selectedNodeIds = content.rootNodeIds
    .map((nodeId) => idMap.get(nodeId))
    .filter((id): id is string => Boolean(id));
  const unclippedRootIds = preserveRootParents
    ? new Set<string>()
    : getStrayClippedRootIds(content.nodes, rootNodeIdSet);
  const nodes: NodeDocument[] = content.nodes.map((node) => {
    const isRootNode = rootNodeIdSet.has(node.id);
    const mappedParentId = idMap.get(node.parentId);
    let parentId = mappedParentId || ROOT_PARENT_ID;

    if (isRootNode) {
      parentId = preserveRootParents ? getNodeParentId(node) : ROOT_PARENT_ID;
    }

    const id = idMap.get(node.id) ?? createId();
    const copy = {
      ...node,
      id,
      parentId,
      ...("transform" in node && node.transform
        ? {
            transform: {
              ...node.transform,
              x: node.transform.x + offset.x,
              y: node.transform.y + offset.y,
            },
          }
        : {}),
    } as NodeDocument;

    if (unclippedRootIds.has(node.id) && "clipped" in copy) {
      delete copy.clipped;
    }

    return copy;
  });

  return {
    nodes,
    selectedNodeIds,
    sourceRootNodeIds: content.rootNodeIds,
  };
};

// Pasted roots land on top of the root stack, so a clipped root would clip
// to whatever layer is there. It pastes as a normal layer, as in Photoshop,
// unless it was copied with the layers below it in its stack.
const getStrayClippedRootIds = (
  nodes: readonly NodeDocument[],
  rootNodeIdSet: ReadonlySet<string>
) => {
  const stray = new Set<string>();
  let previousRoot: { parentId: string } | null = null;

  for (const node of nodes) {
    if (!rootNodeIdSet.has(node.id)) {
      continue;
    }

    if (
      "clipped" in node &&
      node.clipped &&
      previousRoot?.parentId !== node.parentId
    ) {
      stray.add(node.id);
    }

    previousRoot = node;
  }

  return stray;
};

const insertNodesAfterSourceRoots = (
  stateNodes: readonly NodeDocument[],
  nodes: readonly NodeDocument[],
  sourceRootNodeIds: readonly string[],
  selectedNodeIds: readonly string[]
) => {
  const nextNodes = [...stateNodes, ...nodes];
  const nodesById = createNodeMap(nextNodes);
  const childIdsByParent = getChildIdsByParent(nextNodes);

  selectedNodeIds.forEach((selectedNodeId, index) => {
    const sourceRootNodeId = sourceRootNodeIds[index];
    const sourceNode = sourceRootNodeId
      ? nodesById.get(sourceRootNodeId)
      : null;

    if (!sourceNode) {
      return;
    }

    const parentId = getNodeParentId(sourceNode);
    const siblingIds = (childIdsByParent.get(parentId) || []).filter(
      (nodeId) => nodeId !== selectedNodeId
    );
    const sourceIndex = siblingIds.indexOf(sourceRootNodeId);

    if (sourceIndex === -1) {
      return;
    }

    siblingIds.splice(sourceIndex + 1, 0, selectedNodeId);
    childIdsByParent.set(parentId, siblingIds);
  });

  return getTreeOrderedNodes(nodesById, childIdsByParent);
};

export interface InsertClipboardContentOptions {
  insertAfterSourceRoots?: boolean;
  offset?: Point;
  preserveRootParents?: boolean;
}

export const insertClipboardContentState = (
  state: Pick<EditorStoreState, "nodes">,
  content: ClipboardContentInput,
  {
    insertAfterSourceRoots = false,
    offset = { x: 0, y: 0 },
    preserveRootParents = false,
  }: InsertClipboardContentOptions = {}
): EditorStorePatch => {
  const clonedContent = cloneClipboardContentState(content, {
    offset,
    preserveRootParents,
  });

  if (!clonedContent) {
    return {};
  }

  return {
    nodes: insertAfterSourceRoots
      ? insertNodesAfterSourceRoots(
          state.nodes,
          clonedContent.nodes,
          clonedContent.sourceRootNodeIds,
          clonedContent.selectedNodeIds
        )
      : [...state.nodes, ...clonedContent.nodes],
    selectedNodeIds: clonedContent.selectedNodeIds,
  };
};

export const pasteClipboardContentState = (
  state: Pick<EditorStoreState, "nodes">,
  content: ClipboardContentInput,
  { offset = { x: 0, y: 0 } }: { offset?: Point } = {}
): EditorStorePatch => {
  return insertClipboardContentState(state, content, { offset });
};

export const pasteTextState = (
  state: Pick<EditorStoreState, "nodes">,
  text: string,
  font: FontDescriptorInput,
  point?: Point | null
): EditorStorePatch => {
  if (typeof text !== "string" || text.length === 0) {
    return {};
  }

  const node = createDefaultNode(font);
  node.text = text;

  if (point) {
    node.transform = {
      ...node.transform,
      x: point.x,
      y: point.y,
    };
  }

  return {
    activeTool: "pointer",
    editingNodeId: null,
    editingOriginalText: "",
    editingText: "",
    focusedGroupId: null,
    nodes: [...state.nodes, node],
    pathEditingNodeId: null,
    pathEditingPoint: null,
    pathEditingPoints: [],
    selectedNodeIds: [node.id],
  };
};
