import type { Editor } from "../../packages/engine/src/index";
import {
  bool,
  harnessError,
  integer,
  number,
  point,
  shape,
  text,
} from "./action-fields";
import {
  drag,
  editPath,
  editText,
  historyRoundtrip,
  placement,
  pressNode,
  resize,
  rotate,
  saveReopen,
} from "./apply-transforms";
import { resolveNodeIndex } from "./scene";
import type { FuzzAction } from "./types";

export const applyAction = (editor: Editor, action: FuzzAction): Editor => {
  switch (action.op) {
    case "add-artboard":
      editor.nodes.addArtboard(point(action, "point"));
      return editor;
    case "add-empty":
      editor.nodes.addEmptyLayer();
      return editor;
    case "add-shape":
      editor.nodes.addShape(point(action, "point"), shape(action, "shape"));
      return editor;
    case "add-text": {
      const nodeId = editor.nodes.addText(point(action, "point"));
      editor.tools.textEditing.setText(text(action, "text"));
      editor.tools.textEditing.finalize();
      if (!editor.nodes.get(nodeId)) {
        throw harnessError(`Text node disappeared: ${nodeId}`);
      }
      return editor;
    }
    case "add-vector":
      editor.nodes.addVector(point(action, "point"));
      return editor;
    case "set-tool":
      editor.tools.setActive(text(action, "tool"));
      return editor;
    case "select-one":
      editor.selection.select(node(editor, action).id);
      return editor;
    case "select-many":
      editor.selection.set(
        indexes(editor, action).map(
          (index) => resolveNodeIndex(editor, index).id
        )
      );
      return editor;
    case "toggle-selection":
      editor.selection.toggle(node(editor, action).id);
      return editor;
    case "pointer-press":
      pressNode(editor, node(editor, action), bool(action, "shift"));
      return editor;
    case "node-press":
      editor.tools.setActive("node");
      pressNode(editor, node(editor, action), false);
      editor.tools.setActive("pointer");
      return editor;
    case "group":
      editor.selection.set(
        indexes(editor, action).map(
          (index) => resolveNodeIndex(editor, index).id
        )
      );
      editor.nodes.group();
      return editor;
    case "ungroup":
      editor.nodes.ungroup(node(editor, action).id);
      return editor;
    case "reparent": {
      const child = node(editor, action);
      const parentIndex = integer(action, "parentIndex");
      const parentId =
        parentIndex < 0 ? "root" : resolveNodeIndex(editor, parentIndex).id;
      editor.nodes.moveToParent(child.id, parentId);
      return editor;
    }
    case "reorder": {
      const target = node(editor, action);
      const edge = text(action, "edge");
      if (edge === "front") {
        editor.nodes.bringToFront(target.id);
      } else if (edge === "back") {
        editor.nodes.sendToBack(target.id);
      } else {
        throw harnessError(`Invalid reorder edge: ${edge}`);
      }
      return editor;
    }
    case "duplicate":
      editor.nodes.duplicate(node(editor, action).id);
      return editor;
    case "delete":
      editor.nodes.delete(node(editor, action).id);
      return editor;
    case "toggle-visibility":
      editor.nodes.toggleVisibility(node(editor, action).id);
      return editor;
    case "move":
      return drag(editor, action, false);
    case "cancel-drag":
      return drag(editor, action, true);
    case "artboard-drag":
      return drag(editor, action, false);
    case "resize":
      resize(editor, action);
      return editor;
    case "rotate":
      rotate(editor, action);
      return editor;
    case "edit-path":
      editPath(editor, action);
      return editor;
    case "edit-text":
      editText(editor, action);
      return editor;
    case "placement":
      placement(editor, action);
      return editor;
    case "history-roundtrip":
      historyRoundtrip(editor, action);
      return editor;
    case "save-reopen":
      return saveReopen(editor);
    case "undo":
      editor.history.undo();
      return editor;
    case "redo":
      editor.history.redo();
      return editor;
    case "viewport":
      editor.viewport.set({
        x: number(action, "x"),
        y: number(action, "y"),
        zoom: number(action, "zoom"),
      });
      return editor;
    case "hit-test":
      editor.selection.getNodeIdAtPoint(point(action, "point"));
      return editor;
    default:
      throw harnessError(`Unknown action: ${String(action.op)}`);
  }
};

const node = (editor: Editor, action: FuzzAction) =>
  resolveNodeIndex(editor, action.index);

const indexes = (editor: Editor, action: FuzzAction) => {
  if (!Array.isArray(action.indexes) || action.indexes.length === 0) {
    throw harnessError("Expected a non-empty node index list.");
  }
  return action.indexes.map((value) => {
    if (typeof value !== "number") {
      throw harnessError(`Invalid node index: ${String(value)}`);
    }
    resolveNodeIndex(editor, value);
    return value;
  });
};
