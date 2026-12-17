import type { Editor } from "../../packages/engine/src/index";
import { harnessError, number } from "./action-fields";
import { historyState, checkHistory, verify, type Checked } from "./checks";
import { resolveNodeIndex } from "./scene";
import type { FuzzAction } from "./types";

export const dropLayers = (
  editor: Editor,
  action: FuzzAction,
  checked: Checked
) => {
  const over = resolveNodeIndex(editor, action.over);
  const ids = shapeIds(editor, action.indexes);
  const fraction = number(action, "fraction");
  const siblings = editor.nodes.getChildIds(over.parentId);
  const moving = siblings.filter((id) => ids.includes(id));
  if (moving.length !== ids.length || moving.includes(over.id))
    throw harnessError("Expected sibling layers.");
  const expected = siblings.filter((id) => !ids.includes(id));
  expected.splice(
    expected.indexOf(over.id) + (fraction < 0.5 ? 1 : 0),
    0,
    ...moving
  );
  selectRows(editor, ids, action);
  const before = historyState(editor);
  const move = { activeId: ids[0], overId: over.id, fraction };
  if (!editor.nodes.getLayerDrop(move))
    throw harnessError("Invalid drop target.");
  editor.nodes.moveLayers(move);
  verify(
    editor.nodes.getChildIds(over.parentId).join() === expected.join(),
    "Layer drop changed sibling order incorrectly."
  );
  checked(ids.length > 1 ? "multi-drop" : "single-drop");
  checkHistory(editor, before, checked);
};

export const selectRows = (
  editor: Editor,
  ids: string[],
  action: FuzzAction
) => {
  if (action.additive) {
    for (const [i, id] of ids.entries()) {
      const parent = editor.nodes.get(id)?.parentId;
      editor.selection.setFocusedGroup(
        parent && parent !== "root" ? parent : null
      );
      if (i === 0) editor.selection.select(id);
      else editor.nodes.selectLayerRows([...editor.selection.ids, id]);
    }
    verify(
      editor.selection.ids.length === ids.length &&
        ids.every((id) => editor.selection.ids.includes(id)),
      "Additive row selection lost a target."
    );
    return;
  }
  if (action.focusParent) {
    const parent = editor.nodes.get(ids[0])?.parentId;
    editor.selection.setFocusedGroup(
      parent && parent !== "root" ? parent : null
    );
  }
  editor.nodes.selectLayerRows(ids);
};

export const shapeIds = (editor: Editor, indexes: unknown) => {
  if (!Array.isArray(indexes) || !indexes.length)
    throw harnessError("Expected shape indexes.");
  return indexes.map((i) => {
    const node = resolveNodeIndex(editor, i);
    if (
      node.type !== "shape" ||
      !node.visible ||
      editor.nodes.isLocked(node.id)
    )
      throw harnessError("Expected editable shapes.");
    return node.id;
  });
};

export const probeHit = (
  editor: Editor,
  action: FuzzAction,
  checked: Checked
) => {
  const prediction = predictHit(editor, action.index);
  if ("skipped" in prediction) {
    checked(prediction);
    return;
  }
  verify(
    editor.selection.getNodeIdAtPoint(prediction.point) ===
      prediction.hits.at(-1),
    "Hit test missed the frontmost shape center."
  );
  checked(prediction.hits.length > 1 ? "overlap-hit" : "center-hit");
};

export const predictHit = (
  editor: Editor,
  index: unknown
):
  | { point: { x: number; y: number }; hits: string[] }
  | { skipped: string } => {
  const target = resolveNodeIndex(editor, index);
  if (target.type !== "shape" || target.parentId !== "root") {
    return { skipped: "target is not a root shape" };
  }
  const { x, y } = target.transform;
  const hits = [];
  for (const id of editor.nodes.getChildIds()) {
    const node = editor.nodes.get(id);
    if (!node?.visible) continue;
    const b = editor.nodes.getWorldBounds(id);
    if (
      !b ||
      x < b.minX - 10 ||
      x > b.maxX + 10 ||
      y < b.minY - 10 ||
      y > b.maxY + 10
    )
      continue;
    if (
      node.type !== "shape" ||
      node.transform.x !== x ||
      node.transform.y !== y ||
      b.width < 5 ||
      b.height < 5
    ) {
      return { skipped: "cannot predict the top layer at this point" };
    }
    hits.push(id);
  }
  if (!hits.length) return { skipped: "no visible shape at the target" };
  return { point: { x, y }, hits };
};
