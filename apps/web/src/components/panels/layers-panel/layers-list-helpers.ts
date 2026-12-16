import type { Editor } from "@punchpress/engine";
import { type NodeDocument, ROOT_PARENT_ID } from "@punchpress/punch-schema";

export const DENSE_LAYER_CHILD_COUNT = 300;
export interface LayerRowEntry {
  group: boolean;
  contourIndex: number;
  branches: string;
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
  group = false,
  contourIndex = -1,
  branches,
  kind,
  nodeId,
}: {
  group?: boolean;
  contourIndex?: number;
  branches: string;
  kind: "contour" | "node";
  nodeId: string;
}) => {
  return `${group ? "group" : kind}|${branches}|${contourIndex}|${nodeId}`;
};

export const decodeLayerRow = (key: string): LayerRowEntry => {
  const [kind, branches, contourIndex, ...nodeIdParts] = key.split("|");

  return {
    group: kind === "group",
    contourIndex: Number(contourIndex),
    branches,
    kind: kind === "contour" ? "contour" : "node",
    nodeId: nodeIdParts.join("|"),
  };
};

const getLayerContourRows = (
  editor: Editor,
  nodeId: string,
  branches: string
) => {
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
    encodeLayerRow({
      contourIndex: index,
      branches: branches + (index === contourCount - 1 ? "└" : "├"),
      kind: "contour",
      nodeId,
    })
  );
};

export const getVisibleLayerRowKeys = (
  editor: Editor,
  collapsedGroupIds: ReadonlySet<string>,
  expandedDenseGroupIds: ReadonlySet<string>,
  query: string,
  parentId: string = ROOT_PARENT_ID,
  parentBranches = ""
): string[] => {
  return getDisplayedChildIds(editor, parentId).flatMap(
    (nodeId, index, siblings) => {
      const branches =
        parentId === ROOT_PARENT_ID
          ? ""
          : parentBranches + (index === siblings.length - 1 ? "└" : "├");
      const node = editor.nodes.get(nodeId);
      const group = node?.type === "group";
      if (query) {
        const row = editor.nodes.getLayerRow(nodeId);
        const label = [
          row?.label,
          node?.type,
          node?.layerColor,
          node?.locked ? "locked" : "",
          node?.visible ? "" : "hidden",
        ]
          .join(" ")
          .toLowerCase();
        return [
          ...(label.includes(query)
            ? [encodeLayerRow({ branches: "", kind: "node", nodeId, group })]
            : []),
          ...getVisibleLayerRowKeys(
            editor,
            collapsedGroupIds,
            expandedDenseGroupIds,
            query,
            nodeId
          ),
        ];
      }
      const childNodeIds = editor.nodes.getChildIds(nodeId);
      const isDenseContainer = childNodeIds.length > DENSE_LAYER_CHILD_COUNT;

      if (!(
        isContainerLayerNode(node) &&
        !collapsedGroupIds.has(nodeId) &&
        (!isDenseContainer || expandedDenseGroupIds.has(nodeId))
      )) {
        return [encodeLayerRow({ branches, kind: "node", nodeId, group })];
      }

      return [
        encodeLayerRow({ branches, kind: "node", nodeId, group }),
        ...getLayerContourRows(editor, nodeId, branches),
        ...getVisibleLayerRowKeys(
          editor,
          collapsedGroupIds,
          expandedDenseGroupIds,
          query,
          nodeId,
          branches
        ),
      ];
    }
  );
};

export interface LayerMove {
  activeId: string;
  overId: string;
  fraction: number;
}
export const getLayerDrop = (
  editor: Editor,
  { activeId, overId, fraction }: LayerMove
) => {
  const active = editor.nodes.get(activeId);
  const over = editor.nodes.get(overId);
  if (
    !active ||
    !over ||
    activeId === overId ||
    editor.nodes.isLocked(activeId) ||
    editor.nodes.isDescendantOf(overId, activeId)
  )
    return null;
  const inside =
    active.type !== "artboard" &&
    isContainerLayerNode(over) &&
    fraction >= 0.25 &&
    fraction <= 0.75;
  const parentId = inside ? overId : over.parentId;
  const parent = editor.nodes.get(parentId);
  const source = editor.nodes.get(active.parentId);
  if (
    editor.nodes.isLocked(parentId) ||
    (active.type === "artboard" && parentId !== ROOT_PARENT_ID) ||
    (parent?.type === "vector" && active.type !== "path") ||
    (source?.type === "vector" && parent?.type !== "vector")
  )
    return null;
  const position = inside ? "inside" : fraction < 0.5 ? "above" : "below";
  const siblings = editor.nodes
    .getChildIds(parentId)
    .filter((id) => id !== activeId);
  const beforeId = inside
    ? null
    : (siblings[siblings.indexOf(overId) + (position === "above" ? 1 : 0)] ??
      null);
  return { activeId, overId, parentId, beforeId, position };
};
