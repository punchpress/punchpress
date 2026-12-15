import {
  type BlendMode,
  type NodeDocument,
  ROOT_PARENT_ID,
} from "@punchpress/punch-schema";
import type { Editor } from "../editor";
import { createCompositeActions } from "./merge-layers";
export const createLayerActions = (editor: Editor) => {
  let soloState:
    | {
        id: string;
        original: Map<string, boolean>;
        expected: Map<string, boolean>;
      }
    | undefined;
  const targets = (): readonly string[] =>
    editor.selection.ids.length
      ? editor.selection.ids
      : editor.nodes.activeLayerId
        ? [editor.nodes.activeLayerId]
        : [];
  return {
    ...createCompositeActions(editor, targets),
    setBlend(mode: BlendMode, ids: readonly string[] = targets()) {
      editor.nodes.updateMany(ids, (node) =>
        node.type === "artboard" ||
        node.type === "empty" ||
        editor.nodes.get(node.parentId)?.type === "vector"
          ? node
          : { ...node, blendMode: mode === "normal" ? undefined : mode }
      );
    },
    toggleAlphaLock(ids: readonly string[] = targets()) {
      const lock = ids.some((id) => {
        const n = editor.nodes.get(id);
        return n?.type === "image" && !n.alphaLocked;
      });
      editor.nodes.updateMany(ids, (node) =>
        node.type === "image" ? { ...node, alphaLocked: lock } : node
      );
    },
    solo(id: string) {
      let current = editor.nodes.get(id);
      if (!current) return;
      const visibility = new Map<string, boolean>();
      while (current) {
        const parent = current.parentId;
        for (const sibling of editor.nodes.getChildIds(parent)) {
          const node = editor.nodes.get(sibling);
          if (
            parent === ROOT_PARENT_ID &&
            current.type !== "artboard" &&
            node?.type === "artboard"
          )
            continue;
          visibility.set(sibling, sibling === current.id);
        }
        if (
          parent === ROOT_PARENT_ID ||
          editor.nodes.get(parent)?.type === "artboard"
        )
          break;
        current = editor.nodes.get(parent);
      }
      const valid =
        soloState &&
        [...soloState.expected].every(
          ([key, value]) => editor.nodes.get(key)?.visible === value
        )
          ? soloState
          : undefined;
      const original = new Map(valid?.original);
      for (const key of visibility.keys())
        if (!original.has(key))
          original.set(key, editor.nodes.get(key)?.visible !== false);
      const restore = valid?.id === id;
      const next = restore ? original : new Map([...original, ...visibility]);
      soloState = { id, original, expected: restore ? valid.expected : next };
      editor.run(() => {
        for (const [key, visible] of next) {
          if (editor.nodes.get(key)?.visible !== visible)
            editor.getState().updateNodeById(key, (node: NodeDocument) => ({
              ...node,
              visible,
            }));
        }
      });
    },
  };
};
