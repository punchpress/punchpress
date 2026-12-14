import type { Editor } from "@punchpress/engine";
import { type NodeDocument, ROOT_PARENT_ID } from "@punchpress/punch-schema";

const LAYER_ROW_OVERSCAN = 8;

export interface LayerRowEntry {
  contourIndex: number;
  depth: number;
  kind: "contour" | "node";
  nodeId: string;
}

export const isContainerLayerNode = (node: NodeDocument | null | undefined) => {
  return (
    node?.type === "artboard" ||
    node?.type === "group" ||
    node?.type === "vector"
  );
};

export const getDisplayedChildIds = (
  editor: Editor,
  parentId: string = ROOT_PARENT_ID
) => {
  return [...editor.nodes.getChildIds(parentId)].reverse();
};

export const getEditableContourCount = (editor: Editor, nodeId: string) => {
  return editor.nodes.getEditableContours(nodeId).length;
};

export const encodeLayerRow = ({
  contourIndex = -1,
  depth,
  kind,
  nodeId,
}: {
  contourIndex?: number;
  depth: number;
  kind: "contour" | "node";
  nodeId: string;
}) => {
  return `${kind}|${depth}|${contourIndex}|${nodeId}`;
};

export const decodeLayerRow = (key: string): LayerRowEntry => {
  const [kind, depth, contourIndex, ...nodeIdParts] = key.split("|");

  return {
    contourIndex: Number(contourIndex),
    depth: Number(depth),
    kind: kind === "contour" ? "contour" : "node",
    nodeId: nodeIdParts.join("|"),
  };
};

const getLayerContourRows = (editor: Editor, nodeId: string, depth: number) => {
  const node = editor.nodes.get(nodeId);
  const childNodeIds = editor.nodes.getChildIds(nodeId);
  const contourCount = getEditableContourCount(editor, nodeId);

  if (!(
    isContainerLayerNode(node) &&
    childNodeIds.length === 0 &&
    contourCount > 1
  )) {
    return [];
  }

  return Array.from({ length: contourCount }, (_, index) =>
    encodeLayerRow({ contourIndex: index, depth, kind: "contour", nodeId })
  );
};

export const getVisibleLayerRowKeys = (
  editor: Editor,
  collapsedGroupIds: ReadonlySet<string>,
  expandedDenseGroupIds: ReadonlySet<string>,
  parentId: string = ROOT_PARENT_ID,
  depth = 0
): string[] => {
  return getDisplayedChildIds(editor, parentId).flatMap((nodeId) => {
    const node = editor.nodes.get(nodeId);
    const childNodeIds = editor.nodes.getChildIds(nodeId);
    const isDenseContainer = childNodeIds.length > 300;

    if (!(
      isContainerLayerNode(node) &&
      !collapsedGroupIds.has(nodeId) &&
      (!isDenseContainer || expandedDenseGroupIds.has(nodeId))
    )) {
      return [encodeLayerRow({ depth, kind: "node", nodeId })];
    }

    return [
      encodeLayerRow({ depth, kind: "node", nodeId }),
      ...getLayerContourRows(editor, nodeId, depth + 1),
      ...getVisibleLayerRowKeys(
        editor,
        collapsedGroupIds,
        expandedDenseGroupIds,
        nodeId,
        depth + 1
      ),
    ];
  });
};

export const getVirtualLayerRange = ({
  rowCount,
  rowHeight,
  scrollTop,
  viewportHeight,
}: {
  rowCount: number;
  rowHeight: number;
  scrollTop: number;
  viewportHeight: number;
}) => {
  if (!(rowHeight > 0)) {
    return { endIndex: rowCount, startIndex: 0 };
  }

  const visibleStartIndex = Math.floor(scrollTop / rowHeight);
  const visibleRowCount = Math.ceil(viewportHeight / rowHeight);
  const startIndex = Math.max(0, visibleStartIndex - LAYER_ROW_OVERSCAN);
  const endIndex = Math.min(
    rowCount,
    visibleStartIndex + visibleRowCount + LAYER_ROW_OVERSCAN
  );

  return { endIndex, startIndex };
};

const setDisplayedNodeOrder = (
  editor: Editor,
  displayedNodeIds: string[],
  parentId: string = ROOT_PARENT_ID
) => {
  const orderedNodeIds = [...displayedNodeIds].reverse();
  editor.nodes.setOrder(orderedNodeIds, parentId);
};

const movePathLayerNode = (
  editor: Editor,
  activeId: string,
  overNode: NodeDocument
) => {
  if (overNode.type === "vector") {
    editor.nodes.moveToParent(activeId, overNode.id, null);
    return true;
  }

  const targetParentId = overNode.parentId || ROOT_PARENT_ID;
  const targetParentNode =
    targetParentId === ROOT_PARENT_ID ? null : editor.nodes.get(targetParentId);

  if (targetParentNode?.type !== "vector") {
    return false;
  }

  const displayedTargetChildIds = getDisplayedChildIds(
    editor,
    targetParentId
  ).filter((nodeId) => nodeId !== activeId);
  const overIndex = displayedTargetChildIds.indexOf(overNode.id);

  if (overIndex < 0) {
    return false;
  }

  const beforeNodeId =
    overIndex > 0 ? displayedTargetChildIds[overIndex - 1] : null;

  editor.nodes.moveToParent(activeId, targetParentId, beforeNodeId);

  return true;
};

const reorderLayerSiblings = (
  editor: Editor,
  activeId: string,
  overId: string,
  parentId: string
) => {
  const displayedSiblingIds = getDisplayedChildIds(editor, parentId);
  const activeIndex = displayedSiblingIds.indexOf(activeId);
  const overIndex = displayedSiblingIds.indexOf(overId);

  if (activeIndex < 0 || overIndex < 0 || activeIndex === overIndex) {
    return;
  }

  const nextDisplayedSiblingIds = [...displayedSiblingIds];
  const [movedNodeId] = nextDisplayedSiblingIds.splice(activeIndex, 1);

  if (!movedNodeId) {
    return;
  }

  nextDisplayedSiblingIds.splice(overIndex, 0, movedNodeId);
  setDisplayedNodeOrder(editor, nextDisplayedSiblingIds, parentId);
};

export const moveLayerNode = (
  editor: Editor,
  activeId: string,
  overId: string
) => {
  const activeNode = editor.nodes.get(activeId);
  const overNode = editor.nodes.get(overId);

  if (!(activeNode && overNode) || activeId === overId) {
    return;
  }

  if (editor.nodes.isDescendantOf(overId, activeId)) {
    return;
  }

  if (
    activeNode.type === "path" &&
    movePathLayerNode(editor, activeId, overNode)
  ) {
    return;
  }

  if (overNode.type === "artboard" && activeNode.type !== "artboard") {
    editor.nodes.moveToParent(activeId, overNode.id, null);
    return;
  }

  const activeParentId = activeNode.parentId || ROOT_PARENT_ID;
  const overParentId = overNode.parentId || ROOT_PARENT_ID;

  if (activeParentId !== overParentId) {
    return;
  }

  reorderLayerSiblings(editor, activeId, overId, activeParentId);
};
