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
import { FuzzError } from "./errors";
import { documentHash, semanticDocument, stableStringify } from "./inspect";
import { createEditor } from "./scene";
import type { FuzzAction } from "./types";

export const drag = (editor: Editor, action: FuzzAction, cancel: boolean) => {
  const target = resolveTarget(editor, action);
  editor.selection.set([target.id]);
  const before = cancel ? documentHash(editor) : null;
  const session = editor.selection.transform.beginDrag({
    duplicate: optionalBool(action, "duplicate"),
    nodeIds: [target.id],
  });
  if (!session) {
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
  if (cancel && documentHash(editor) !== before) {
    throw new FuzzError(
      "product-error",
      "action",
      "Canceled drag changed the document."
    );
  }
  return editor;
};

export const resize = (editor: Editor, action: FuzzAction) => {
  const target = resolveTarget(editor, action);
  if (target.type !== "shape") {
    return;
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

export const rotate = (editor: Editor, action: FuzzAction) => {
  const target = resolveTarget(editor, action);
  editor.selection.set([target.id]);
  const session = editor.selection.transform.beginRotate({ nodeId: target.id });
  if (!session) {
    return;
  }
  editor.selection.transform.updateRotate(session, {
    deltaRotation: number(action, "deltaRotation"),
    snapAngle: bool(action, "snapAngle"),
  });
  editor.selection.transform.commitRotate(session);
};

export const editPath = (editor: Editor, action: FuzzAction) => {
  const target = resolveTarget(editor, action);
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
    }
  } else {
    throw harnessError(`Invalid path operation: ${operation}`);
  }
  editor.tools.pathEditing.stop();
  editor.tools.setActive("pointer");
};

export const editText = (editor: Editor, action: FuzzAction) => {
  const target = resolveTarget(editor, action);
  if (target.type !== "text") {
    return;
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

export const historyRoundtrip = (editor: Editor, action: FuzzAction) => {
  const target = resolveTarget(editor, action);
  editor.selection.set([target.id]);
  const before = documentHash(editor);
  editor.selection.transform.moveBy(point(action, "delta"));
  const moved = documentHash(editor);
  if (before === moved) return;
  editor.history.undo();
  if (documentHash(editor) !== before) {
    throw new FuzzError(
      "product-error",
      "action",
      "Undo did not restore the pre-move document."
    );
  }
  editor.history.redo();
  if (documentHash(editor) !== moved) {
    throw new FuzzError(
      "product-error",
      "action",
      "Redo did not restore the moved document."
    );
  }
};

export const saveReopen = (editor: Editor) => {
  const serialized = editor.document.serialize();
  const reopened = createEditor();
  try {
    reopened.document.load(serialized);
    if (
      stableStringify(semanticDocument(editor)) !==
      stableStringify(semanticDocument(reopened))
    ) {
      throw new FuzzError(
        "product-error",
        "action",
        "Save/reopen changed the semantic document."
      );
    }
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

const resolveTarget = (editor: Editor, action: FuzzAction) => {
  const index = action.index;
  if (
    typeof index !== "number" ||
    !Number.isInteger(index) ||
    index < 0 ||
    index >= editor.nodes.all.length
  ) {
    throw harnessError(`Invalid node index: ${String(index)}`);
  }
  const target = editor.nodes.all[index];
  if (!target) {
    throw harnessError(`Missing node at index: ${index}`);
  }
  return target;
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
