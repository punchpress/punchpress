import type { Editor } from "@punchpress/engine";
import { ROOT_PARENT_ID } from "@punchpress/punch-schema";
import { useValue } from "./use-value";

type LayerRow = NonNullable<ReturnType<Editor["getLayerRow"]>>;

export type LayerTreeItem = LayerRow & { children: LayerTreeItem[] };

// The layer tree front to back, as the Layers panel lists it.
export const useLayers = (): LayerTreeItem[] => {
  return useValue((editor) => getLayerTree(editor, ROOT_PARENT_ID));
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
