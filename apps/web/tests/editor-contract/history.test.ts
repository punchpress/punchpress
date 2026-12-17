import { describe, expect, test } from "bun:test";
import { Editor } from "@punchpress/engine";

const ARIAL_FONT = {
  family: "Arial",
  fullName: "Arial",
  postscriptName: "ArialMT",
  style: "Regular",
} as const;

describe("Editor history", () => {
  test("a partial Redo reports only the steps that can be undone", () => {
    const editor = createEditor();
    editor.nodes.addShape({ x: 300, y: 300 });
    const id = editor.selection.id!;
    editor.history.reset();
    for (const width of [200, 220, 260]) editor.nodes.update(id, { width });

    editor.history.undo();
    editor.history.undo();
    editor.history.redo();
    expect(editor.nodes.get(id)?.width).toBe(220);
    expect(editor.history.getNumUndos()).toBe(2);
    editor.history.redo();
    expect(editor.history.getNumUndos()).toBe(3);
    expect(editor.nodes.get(id)?.width).toBe(260);
  });

  test("a completed save marks its serialized snapshot through undo and redo", () => {
    const editor = createEditor();

    editor.nodes.addShape({ x: 100, y: 100 });
    const savedSnapshot = editor.document.serialize();
    const checkpoint = editor.document.createSaveCheckpoint();

    editor.nodes.addShape({ x: 200, y: 200 });
    editor.document.markSaved(checkpoint);

    expect(editor.document.isDirty).toBe(true);
    expect(editor.document.serialize()).not.toBe(savedSnapshot);

    editor.history.undo();
    expect(editor.document.isDirty).toBe(false);

    editor.history.redo();
    expect(editor.document.isDirty).toBe(true);
  });

  test("marks the serialized checkpoint saved without clearing a newer edit", () => {
    const editor = createEditor();

    createTextNode(editor, { text: "before save", x: 10, y: 10 });
    const checkpoint = editor.document.createSaveCheckpoint();
    editor.selection.transform.moveBy({ x: 20, y: 0 });

    editor.document.markSaved(checkpoint);

    expect(editor.document.isDirty).toBe(true);
    expect(editor.history.undo()).toBe(true);
    expect(editor.document.isDirty).toBe(false);
  });

  test("undo and redo restore a created node", () => {
    const editor = createEditor();

    createTextNode(editor, {
      text: "UNDO REDO",
      x: 240,
      y: 240,
    });

    expect(editor.getDebugDump().nodes.map((node) => node.text)).toEqual([
      "UNDO REDO",
    ]);

    editor.history.undo();
    expect(editor.getDebugDump().nodes).toHaveLength(0);

    editor.history.redo();
    expect(editor.getDebugDump().nodes.map((node) => node.text)).toEqual([
      "UNDO REDO",
    ]);
  });

  test("undo and redo restore a created shape node", () => {
    const editor = createEditor();

    editor.tools.setNextShapeKind("ellipse");
    editor.nodes.addShape({
      x: 320,
      y: 240,
    });

    expect(editor.getDebugDump().nodes).toMatchObject([
      {
        shape: "ellipse",
        type: "shape",
      },
    ]);

    editor.history.undo();
    expect(editor.getDebugDump().nodes).toHaveLength(0);

    editor.history.redo();
    expect(editor.getDebugDump().nodes).toMatchObject([
      {
        shape: "ellipse",
        type: "shape",
      },
    ]);
  });

  test("a marked drag session records a single history step", () => {
    const editor = createEditor();
    const nodeId = createTextNode(editor, {
      text: "DRAG ME",
      x: 320,
      y: 260,
    });

    const beforeDump = editor.getDebugDump();
    const beforeNode = getDebugNode(beforeDump, nodeId);
    const moveSession = editor.selection.transform.beginMove({ nodeId });

    if (!(moveSession && beforeNode.frame)) {
      throw new Error("Expected a move session and frame");
    }

    expect(editor.history.hasOpenStep).toBe(false);

    const historyMark = editor.history.mark("move selection");

    if (!historyMark) {
      throw new Error("Expected a history mark");
    }

    expect(editor.history.hasOpenStep).toBe(true);

    editor.selection.transform.updateMove(moveSession, {
      left: beforeNode.frame.bounds.minX + 70,
      top: beforeNode.frame.bounds.minY + 45,
    });
    editor.selection.transform.updateMove(moveSession, {
      left: beforeNode.frame.bounds.minX + 140,
      top: beforeNode.frame.bounds.minY + 80,
    });
    editor.selection.transform.commitMove(moveSession);
    editor.history.commit(historyMark);
    expect(editor.history.hasOpenStep).toBe(false);

    const afterDrag = getDebugNode(editor.getDebugDump(), nodeId);

    expect(afterDrag.transform.x - beforeNode.transform.x).toBeCloseTo(140, 6);
    expect(afterDrag.transform.y - beforeNode.transform.y).toBeCloseTo(80, 6);

    editor.history.undo();

    const afterUndo = getDebugNode(editor.getDebugDump(), nodeId);

    expect(afterUndo.transform.x).toBeCloseTo(beforeNode.transform.x, 6);
    expect(afterUndo.transform.y).toBeCloseTo(beforeNode.transform.y, 6);

    editor.history.redo();

    const afterRedo = getDebugNode(editor.getDebugDump(), nodeId);

    expect(afterRedo.transform.x).toBeCloseTo(afterDrag.transform.x, 6);
    expect(afterRedo.transform.y).toBeCloseTo(afterDrag.transform.y, 6);
  });

  test("reverting to a mark restores state without adding a history step", () => {
    const editor = createEditor();
    const nodeId = createTextNode(editor, {
      text: "RESET ME",
      x: 260,
      y: 180,
    });

    editor.history.reset();

    const beforeNode = getDebugNode(editor.getDebugDump(), nodeId);
    const historyMark = editor.history.mark("move selection");

    if (!historyMark) {
      throw new Error("Expected a history mark");
    }

    editor.selection.transform.moveBy({
      x: 90,
      y: 55,
    });

    const movedNode = getDebugNode(editor.getDebugDump(), nodeId);

    expect(movedNode.transform.x).toBeCloseTo(beforeNode.transform.x + 90, 6);
    expect(movedNode.transform.y).toBeCloseTo(beforeNode.transform.y + 55, 6);

    editor.history.revertToMark(historyMark);

    const revertedNode = getDebugNode(editor.getDebugDump(), nodeId);

    expect(revertedNode.transform.x).toBeCloseTo(beforeNode.transform.x, 6);
    expect(revertedNode.transform.y).toBeCloseTo(beforeNode.transform.y, 6);
    expect(editor.history.canUndo).toBe(false);
    expect(editor.history.canRedo).toBe(false);
  });
});

const createEditor = () => {
  const editor = new Editor();

  editor.nodes.fonts.applyLocalCatalog({
    error: "",
    fonts: [{ ...ARIAL_FONT, id: "arialmt" }],
    state: "ready",
  });

  return editor;
};

const createTextNode = (editor, { text, x, y }) => {
  editor.nodes.addText({ x, y });
  editor.tools.textEditing.setText(text);
  editor.tools.textEditing.finalize();

  if (!editor.selection.id) {
    throw new Error("Expected a selected node after creating text");
  }

  return editor.selection.id;
};

const getDebugNode = (dump, nodeId) => {
  const node = dump.nodes.find((item) => item.id === nodeId);

  if (!node) {
    throw new Error(`Missing node ${nodeId} in debug dump`);
  }

  return node;
};
