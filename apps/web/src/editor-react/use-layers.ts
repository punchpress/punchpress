import type { Editor } from "@punchpress/engine";
import { ROOT_PARENT_ID } from "@punchpress/punch-schema";
import { useValue } from "./use-value";

type LayerRow = NonNullable<ReturnType<Editor["nodes"]["getLayerRow"]>>;

export type LayerTreeItem = LayerRow & { children: LayerTreeItem[] };

interface CachedTree {
  activeLayerId: string | null;
  nodes: unknown;
  selectedNodeIds: readonly string[];
  tree: LayerTreeItem[];
}

const treeCache = new WeakMap<Editor, CachedTree>();

export const useLayers = (): LayerTreeItem[] => {
  return useValue(readLayerTree, Object.is);
};

const readLayerTree = (editor: Editor) => {
  const { activeLayerId, all: nodes } = editor.nodes;
  const selectedNodeIds = editor.selection.ids;
  const cached = treeCache.get(editor);

  if (
    cached &&
    cached.nodes === nodes &&
    cached.selectedNodeIds === selectedNodeIds &&
    cached.activeLayerId === activeLayerId
  ) {
    return cached.tree;
  }

  const tree = getLayerTree(editor, ROOT_PARENT_ID);
  treeCache.set(editor, { activeLayerId, nodes, selectedNodeIds, tree });
  return tree;
};

const getLayerTree = (editor: Editor, parentId: string): LayerTreeItem[] => {
  return [...editor.nodes.getChildIds(parentId)]
    .reverse()
    .map((nodeId) => {
      const row = editor.nodes.getLayerRow(nodeId);

      return row ? { ...row, children: getLayerTree(editor, nodeId) } : null;
    })
    .filter((item): item is LayerTreeItem => item !== null);
};
