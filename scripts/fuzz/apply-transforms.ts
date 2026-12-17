import type {
  NodePlacementSession,
  Editor,
} from "../../packages/engine/src/index";
import { getNodeWorldPoint } from "../../packages/engine/src/nodes";
import type { NodeDocument } from "../../packages/punch-schema/src/index";
import {
  actionPoint,
  bool,
  harnessError,
  number,
  optionalBool,
  point,
  shape,
  text,
} from "./action-fields";
import { type Checked, verify } from "./checks";
import { FuzzError } from "./errors";
import { documentHash, semanticDocument, stableStringify } from "./inspect";
import { createEditor, resolveNodeIndex } from "./scene";
import type { FuzzAction } from "./types";

export const drag = (
  editor: Editor,
  action: FuzzAction,
  cancel: boolean,
  checked: Checked
) => {
  const target = resolveNodeIndex(editor, action.index);
  editor.selection.set([target.id]);
  const before = cancel ? documentHash(editor) : null;
  const session = editor.selection.transform.beginDrag({
    duplicate: optionalBool(action, "duplicate"),
    nodeIds: [target.id],
  });
  if (!session) {
    checked({ skipped: "transform did not start" });
    return editor;
  }
  editor.selection.transform.updateDrag(session, {
    ...(action.offset
      ? { offset: point(action, "offset") }
      : { delta: point(action, "delta") }),
    lockAxis: optionalBool(action, "lockAxis"),
    snap: optionalBool(action, "snap"),
  });
  editor.selection.transform.endDrag(session, { cancel });
  if (cancel) {
    verify(
      documentHash(editor) === before,
      "Canceled drag changed the document."
    );
    checked("cancel-document");
  }
  return editor;
};

export const resize = (
  editor: Editor,
  action: FuzzAction,
  checked: Checked
) => {
  const target = resolveNodeIndex(editor, action.index);
  if (target.type !== "shape") {
    throw harnessError("Expected a shape for resize.");
  }
  const bounds = editor.nodes.getTransformBounds(target.id);
  if (!bounds) {
    throw new FuzzError(
      "product-error",
      "action",
      `Missing resize bounds: ${target.id}`
    );
  }
  const scale = number(action, "scale");
  const fraction = action.fromCenter ? (1 + scale) / 2 : scale;
  const corner = (ratio: number) =>
    getNodeWorldPoint(target, bounds, {
      x: bounds.minX + bounds.width * ratio,
      y: bounds.minY + bounds.height * ratio,
    });
  editor.selection.set([target.id]);
  const session = editor.selection.transform.beginResize({
    anchorCanvas: action.pointer
      ? corner(0)
      : { x: bounds.minX, y: bounds.minY },
    handle: "se",
    nodeId: target.id,
  });
  if (!session) {
    checked({ skipped: "transform did not start" });
    return;
  }
  editor.selection.transform.updateResize(session, {
    fromCenter: bool(action, "fromCenter"),
    preserveAspectRatio: bool(action, "preserveAspectRatio"),
    preview: true,
    scale,
    ...(action.pointer ? { pointCanvas: corner(fraction), snap: false } : {}),
  });
  void editor.selection.transform.commitResize(session);
};

export const rotate = (
  editor: Editor,
  action: FuzzAction,
  checked: Checked
) => {
  const target = resolveNodeIndex(editor, action.index);
  editor.selection.set([target.id]);
  const session = editor.selection.transform.beginRotate({ nodeId: target.id });
  if (!session) {
    checked({ skipped: "transform did not start" });
    return;
  }
  editor.selection.transform.updateRotate(session, {
    deltaRotation: number(action, "deltaRotation"),
    snapAngle: bool(action, "snapAngle"),
  });
  editor.selection.transform.commitRotate(session);
};

export const editPath = (
  editor: Editor,
  action: FuzzAction,
  checked?: Checked
) => {
  const target = resolveNodeIndex(editor, action.index);
  const pointRef = actionPoint(action);
  editor.selection.set([target.id]);
  editor.tools.setActive("node");
  if (!editor.tools.pathEditing.start(target.id)) {
    throw harnessError(`Path editing did not start: ${target.id}`);
  }
  editor.tools.pathEditing.setPoint(pointRef);
  const operation = text(action, "operation");
  if (operation === "move") {
    editor.document.paths.points.moveSelectedBy(
      point(action, "delta"),
      target.id
    );
  } else if (operation === "type") {
    editor.document.paths.points.setType(
      text(action, "pointType") as "corner" | "smooth",
      target.id,
      pointRef
    );
  } else if (operation === "radius") {
    if (editor.document.paths.corners.canRoundPoint(target.id, pointRef)) {
      editor.document.paths.corners.setPointRadius(
        number(action, "radius"),
        target.id,
        pointRef
      );
    } else {
      checked?.({ skipped: "point cannot be rounded" });
    }
  } else {
    throw harnessError(`Invalid path operation: ${operation}`);
  }
  editor.tools.pathEditing.stop();
  editor.tools.setActive("pointer");
};

export const editText = (editor: Editor, action: FuzzAction) => {
  const target = resolveNodeIndex(editor, action.index);
  if (target.type !== "text") {
    throw harnessError("Expected text for editing.");
  }
  editor.tools.setActive("text");
  editor.tools.textEditing.start(target);
  editor.tools.textEditing.setText(text(action, "text"));
  if (bool(action, "cancel")) {
    editor.tools.textEditing.cancel();
  } else {
    editor.tools.textEditing.finalize();
  }
  editor.tools.setActive("pointer");
};

export const placement = (editor: Editor, action: FuzzAction) => {
  editor.tools.setActive("shape");
  const start = point(action, "start");
  const end = point(action, "end");
  editor.tools.setNextShapeKind(shape(action, "shape"));
  const session = editor.tools.dispatchCanvasPointerDown({ point: start });
  if (!isPlacementSession(session)) {
    throw harnessError("Shape placement did not create a session.");
  }
  const options = {
    dragDistancePx: Math.hypot(end.x - start.x, end.y - start.y),
    point: end,
    preserveAspectRatio: bool(action, "preserveAspectRatio"),
  };
  session.update(options);
  if (bool(action, "cancel")) {
    session.cancel();
  } else {
    session.complete(options);
  }
  editor.tools.setActive("pointer");
};

export const historyRoundtrip = (
  editor: Editor,
  action: FuzzAction,
  checked: Checked
) => {
  const target = resolveNodeIndex(editor, action.index);
  editor.selection.set([target.id]);
  const before = documentHash(editor);
  editor.selection.transform.moveBy(point(action, "delta"));
  const moved = documentHash(editor);
  if (before === moved) {
    checked({ skipped: "move did not change the document" });
    return;
  }
  editor.history.undo();
  verify(
    documentHash(editor) === before,
    "Undo did not restore the pre-move document."
  );
  editor.history.redo();
  verify(
    documentHash(editor) === moved,
    "Redo did not restore the moved document."
  );
  checked("move-undo-redo");
};

export const saveReopen = (editor: Editor) => {
  const serialized = editor.document.serialize();
  const reopened = createEditor();
  try {
    reopened.document.load(serialized);
    verify(
      stableStringify(semanticDocument(editor)) ===
        stableStringify(semanticDocument(reopened)),
      "Save/reopen changed the semantic document."
    );
  } catch (error) {
    reopened.dispose();
    throw error;
  }
  return reopened;
};

export const pressNode = (
  editor: Editor,
  target: NodeDocument,
  shiftKey: boolean
) => {
  const bounds = editor.nodes.getWorldBounds(target.id);
  const point = bounds
    ? { x: bounds.minX + bounds.width / 2, y: bounds.minY + bounds.height / 2 }
    : { x: 0, y: 0 };
  editor.tools.dispatchNodePointerDown({
    event: {
      preventDefault: () => undefined,
      shiftKey,
      stopPropagation: () => undefined,
    },
    node: target,
    point,
  });
};

const isPlacementSession = (value: unknown): value is NodePlacementSession => {
  if (!value || typeof value !== "object") {
    return false;
  }
  const session = value as Record<string, unknown>;
  return (
    typeof session.cancel === "function" &&
    typeof session.complete === "function" &&
    typeof session.update === "function"
  );
};
