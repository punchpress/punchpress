import type { Editor } from "@punchpress/engine";
import { ROOT_PARENT_ID } from "@punchpress/punch-schema";
import { useValue } from "./use-value";

type LayerRow = NonNullable<ReturnType<Editor["getLayerRow"]>>;

export type LayerTreeItem = LayerRow & { children: LayerTreeItem[] };

interface CachedTree {
  activeLayerId: string | null;
  nodes: unknown;
  selectedNodeIds: readonly string[];
  tree: LayerTreeItem[];
}

const treeCache = new WeakMap<Editor, CachedTree>();

// The layer tree front to back, as the Layers panel lists it. Rebuilt only
// when the nodes, selection, or active layer change, not on hover or pan.
export const useLayers = (): LayerTreeItem[] => {
  return useValue(readLayerTree, Object.is);
};

const readLayerTree = (editor: Editor) => {
  const { activeLayerId, nodes, selectedNodeIds } = editor;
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
  return [...editor.getChildNodeIds(parentId)]
    .reverse()
    .map((nodeId) => {
      const row = editor.getLayerRow(nodeId);

      return row ? { ...row, children: getLayerTree(editor, nodeId) } : null;
    })
    .filter((item): item is LayerTreeItem => item !== null);
};
