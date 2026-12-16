import type { Editor } from "@punchpress/engine";
import { type NodeDocument, ROOT_PARENT_ID } from "@punchpress/punch-schema";
import { matchesLayer, type LayerQuery } from "./layer-filter";

const DENSE_LAYER_CHILD_COUNT = 300;

export type DisclosureScope = "single" | "branch" | "roots" | "all";
export const isLayerExpanded = (
  expanded: ReadonlyMap<string, boolean>,
  nodeId: string,
  childCount: number
) => expanded.get(nodeId) ?? childCount <= DENSE_LAYER_CHILD_COUNT;

export const disclosureTargets = (
  editor: Editor,
  scope: DisclosureScope,
  nodeId?: string
) => {
  if (scope === "single" && nodeId) return [nodeId];
  const targets: string[] = [];
  const pending =
    nodeId && scope === "branch" ? [nodeId] : [...editor.nodes.layerIds];
  while (pending.length) {
    const id = pending.pop();
    if (!id) continue;
    const node = editor.nodes.get(id);
    if (!isContainerLayerNode(node)) continue;
    const children = editor.nodes.getChildIds(id);
    if (!children.length && getEditableContourCount(editor, id) <= 1) continue;
    targets.push(id);
    if (scope !== "roots") pending.push(...children);
  }
  return targets;
};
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
  expanded: ReadonlyMap<string, boolean>,
  query: LayerQuery | null,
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
        return [
          ...(node && matchesLayer(editor, node, query)
            ? [encodeLayerRow({ branches: "", kind: "node", nodeId, group })]
            : []),
          ...getVisibleLayerRowKeys(editor, expanded, query, nodeId),
        ];
      }
      const childNodeIds = editor.nodes.getChildIds(nodeId);

      if (!(
        isContainerLayerNode(node) &&
        isLayerExpanded(expanded, nodeId, childNodeIds.length)
      )) {
        return [encodeLayerRow({ branches, kind: "node", nodeId, group })];
      }

      return [
        encodeLayerRow({ branches, kind: "node", nodeId, group }),
        ...getLayerContourRows(editor, nodeId, branches),
        ...getVisibleLayerRowKeys(editor, expanded, query, nodeId, branches),
      ];
    }
  );
};
