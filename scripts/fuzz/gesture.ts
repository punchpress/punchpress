import type { Editor } from "../../packages/engine/src/index";
import { bool, harnessError, number } from "./action-fields";
import { historyState, checkHistory, verify, type Checked } from "./checks";
import { selectRows, shapeIds } from "./layer-checks";
import type { FuzzAction } from "./types";

export const runGesture = (
  editor: Editor,
  action: FuzzAction,
  checked: Checked
) => {
  if (action.indexes)
    selectRows(editor, shapeIds(editor, action.indexes), action);
  if (action.additive) checked("cross-parent-selection");
  const ids = [...editor.selection.ids];
  if (!ids.length || ids.some((id) => editor.nodes.get(id)?.type !== "shape"))
    throw harnessError("Gesture requires selected shapes.");
  const before = historyState(editor);
  const bounds = editor.selection.getBounds();
  if (!bounds) throw harnessError("Expected selection bounds.");
  if (action.kind === "drag") {
    drag(editor, action, ids, checked);
    if (action.cancel) {
      verify(
        before === historyState(editor),
        "Cancel failed to restore the document."
      );
      verify(
        editor.selection.ids.join() === ids.join(),
        "Cancel failed to restore the selection."
      );
      checked("cancel-selection");
      return;
    }
  } else if (action.kind === "resize") {
    const scale = number(action, "scale");
    const session = editor.selection.transform.beginResize({
      nodeIds: ids,
      direction: [1, 1],
      anchorCanvas: { x: bounds.minX, y: bounds.minY },
    });
    if (!session || ids.length < 2)
      throw harnessError("Expected multi-resize session.");
    for (const factor of [(1 + scale) / 2, scale]) {
      editor.selection.transform.updateResize(session, {
        scale: factor,
        preview: true,
      });
      const preview = editor.selection.getPreviewBounds();
      verify(
        !!preview &&
          Math.abs(preview.width - bounds.width * factor) < 0.01 &&
          Math.abs(preview.height - bounds.height * factor) < 0.01,
        "Multi-resize preview has incorrect dimensions."
      );
    }
    void editor.selection.transform.commitResize(session);
    verify(before !== historyState(editor), "Multi-resize did not commit.");
    checked("multi-resize");
  } else if (action.kind === "rotate") {
    const angle = number(action, "angle");
    const session = editor.selection.transform.beginRotate({ nodeIds: ids });
    if (!session || ids.length < 2)
      throw harnessError("Expected multi-rotation session.");
    for (const deltaRotation of [angle / 2, angle])
      editor.selection.transform.updateRotate(session, { deltaRotation });
    editor.selection.transform.commitRotate(session);
    verify(before !== historyState(editor), "Multi-rotation did not commit.");
    checked("multi-rotate");
  } else throw harnessError("Unknown gesture.");
  checkHistory(editor, before, checked);
};

const drag = (
  editor: Editor,
  action: FuzzAction,
  ids: string[],
  checked: Checked
) => {
  const duplicate = bool(action, "duplicate");
  const cancel = bool(action, "cancel");
  const existing = editor.nodes.all.map((n) => n.id);
  const original = ids.map((id) => editor.nodes.getWorldBounds(id));
  const session = editor.selection.transform.beginDrag({
    nodeIds: ids,
    duplicate,
  });
  if (!session || !Array.isArray(action.moves) || !action.moves.length)
    throw harnessError("Expected drag session with moves.");
  let horizontal: boolean | undefined;
  for (const move of action.moves) {
    editor.selection.transform.updateDrag(session, {
      offset: { x: number(move, "x"), y: number(move, "y") },
      lockAxis: bool(move, "lockAxis"),
      snap: bool(move, "snap"),
    });
    const delta = session.moveSession.previewDelta;
    const zoom = editor.viewport.zoom;
    const x = Math.abs(move.x);
    const y = Math.abs(move.y);
    if (move.lockAxis) {
      if (horizontal === undefined && Math.hypot(x, y) * zoom < 6) {
        verify(!delta.x && !delta.y, "Shift drag moved inside the dead zone.");
        checked("axis-dead-zone");
        continue;
      }
      if (horizontal === undefined || x > y * 1.4 || y > x * 1.4)
        horizontal = x >= y;
      verify(
        delta.x === (horizontal ? move.x : 0) &&
          delta.y === (horizontal ? 0 : move.y),
        "Shift drag failed to hold the expected axis."
      );
      checked("axis-lock");
    } else {
      horizontal = undefined;
      const tolerance =
        move.snap && editor.selection.snappingEnabled ? 6 / zoom + 0.01 : 0.01;
      verify(
        Math.abs(delta.x - move.x) <= tolerance &&
          Math.abs(delta.y - move.y) <= tolerance,
        "Drag preview exceeded the snapping tolerance."
      );
      checked(move.snap ? "snap-preview" : "free-preview");
    }
  }
  editor.selection.transform.endDrag(session, { cancel });
  checked(ids.length > 1 ? "multi-drag" : "single-drag");
  if (cancel) return;
  const moved = editor.selection.ids;
  if (duplicate) {
    verify(
      moved.length === ids.length &&
        moved.every((id) => !existing.includes(id)),
      "Duplicate drag selected incorrect copies."
    );
    verify(
      ids.every(
        (id, i) =>
          JSON.stringify(editor.nodes.getWorldBounds(id)) ===
          JSON.stringify(original[i])
      ),
      "Duplicate drag moved original artwork."
    );
    checked("duplicate-selection");
  }
  const last = action.moves.at(-1);
  if (!last.snap && !last.lockAxis) {
    const bounds = moved.map((id) => editor.nodes.getWorldBounds(id));
    for (const b of original) {
      const i = bounds.findIndex(
        (m) =>
          m &&
          b &&
          Math.abs(m.minX - b.minX - last.x) < 0.01 &&
          Math.abs(m.minY - b.minY - last.y) < 0.01
      );
      verify(
        i !== -1,
        "Drag did not translate all selected shapes by the final offset."
      );
      bounds.splice(i, 1);
    }
    checked("drag-offset");
  }
};
