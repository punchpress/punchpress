import { ROOT_PARENT_ID } from "@punchpress/punch-schema";
import type { Editor } from "../editor";

interface LayerMove {
  activeId: string;
  overId: string;
  fraction: number;
}

const selectedRoots = (editor: Editor, ids: readonly string[]) => {
  if (ids.length < 2) return [...ids];
  const selected = new Set(ids);
  return editor.nodes.all
    .filter((node) => {
      if (!selected.has(node.id)) return false;
      let parent = editor.nodes.get(node.parentId);
      while (parent) {
        if (selected.has(parent.id)) return false;
        parent = editor.nodes.get(parent.parentId);
      }
      return true;
    })
    .map((node) => node.id);
};

const planDrop = (
  editor: Editor,
  { activeId, overId, fraction }: LayerMove
) => {
  const over = editor.nodes.get(overId);
  const active = editor.nodes.get(activeId);
  if (!active || !over || activeId === overId) return null;
  const ids = selectedRoots(
    editor,
    editor.selection.isSelected(activeId) ? editor.selection.ids : [activeId]
  );
  const inside =
    active.type !== "artboard" &&
    ["artboard", "group", "vector"].includes(over.type) &&
    fraction >= 0.25 &&
    fraction <= 0.75;
  const parentId = inside ? overId : over.parentId;
  const parent = editor.nodes.get(parentId);
  if (!ids.length || editor.nodes.isLocked(parentId)) return null;
  for (const id of ids) {
    const node = editor.nodes.get(id);
    if (
      !node ||
      id === overId ||
      editor.nodes.isLocked(id) ||
      editor.nodes.isDescendantOf(overId, id) ||
      (node.type === "artboard" && parentId !== ROOT_PARENT_ID) ||
      (parent?.type === "vector" && node.type !== "path") ||
      (editor.nodes.get(node.parentId)?.type === "vector" &&
        parent?.type !== "vector")
    )
      return null;
  }
  const position = inside ? "inside" : fraction < 0.5 ? "above" : "below";
  let beforeId: string | null = inside ? null : overId;
  if (position === "above") {
    const siblings = editor.nodes.getChildIds(parentId);
    let index = siblings.indexOf(overId) + 1;
    const moving = new Set(ids);
    while (index < siblings.length && moving.has(siblings[index])) index++;
    beforeId = siblings[index] ?? null;
  }
  return { ids, activeId, overId, position, parentId, beforeId };
};

export const createLayerInteractions = (editor: Editor) => ({
  selectLayerRows(ids: readonly string[]) {
    if (editor.raster.cropSession) editor.raster.commitCrop();
    editor.tools.textEditing.finishIfNeeded();
    editor.getState().selectNodes(ids);
  },
  getLayerDrop(move: LayerMove) {
    return planDrop(editor, move);
  },
  moveLayers(move: LayerMove) {
    const plan = planDrop(editor, move);
    if (!plan) return null;
    editor.tools.textEditing.finishIfNeeded();
    editor.run(() => {
      for (const id of plan.ids)
        editor.nodes.moveToParent(id, plan.parentId, plan.beforeId);
    });
    return plan;
  },
  lockLayers(ids: readonly string[]) {
    editor.tools.textEditing.finishIfNeeded();
    const targets = selectedRoots(editor, ids).filter(
      (id) => !editor.nodes.isLocked(id)
    );
    if (!targets.length) return;
    editor.run(() => {
      editor.getState().updateNodesById(targets, { locked: true });
      editor.getState().selectNodes(editor.selection.ids);
    });
  },
  setLayersVisible(ids: readonly string[], visible: boolean) {
    editor.tools.textEditing.finishIfNeeded();
    const targets = new Set(ids);
    if (visible) {
      for (const id of ids) {
        let parent = editor.nodes.get(editor.nodes.get(id)?.parentId);
        while (parent) {
          if (!parent.visible) targets.add(parent.id);
          parent = editor.nodes.get(parent.parentId);
        }
      }
    }
    editor.run(() => {
      for (const id of targets) {
        const node = editor.nodes.get(id);
        if (node && node.visible !== visible)
          editor.getState().toggleNodeVisibilityById(id);
      }
    });
  },
  beginVisibilityPaint(id: string) {
    editor.tools.textEditing.finishIfNeeded();
    const visible = !editor.nodes.isEffectivelyVisible(id);
    const mark = editor.history.mark("paint layer visibility");
    const visited = new Set<string>();
    const paint = (ids: readonly string[]) => {
      const fresh = ids.filter((key) => !visited.has(key));
      if (!fresh.length) return;
      for (const key of fresh) visited.add(key);
      editor.nodes.setLayersVisible(fresh, visible);
    };
    paint([id]);
    return {
      paint,
      finish: (cancel = false) =>
        cancel
          ? editor.history.revertToMark(mark)
          : editor.history.commit(mark),
    };
  },
});
