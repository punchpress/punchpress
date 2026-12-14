import { describe, expect, test } from "bun:test";
import { Editor } from "@punchpress/engine";

describe("leaving Pen path editing", () => {
  test("Pointer restores object selection after closing a drawn path", () => {
    const editor = new Editor();
    editor.tools.setActive("pen");
    clickPen(editor, { x: 120, y: 140 });
    clickPen(editor, { x: 260, y: 140 });
    clickPen(editor, { x: 200, y: 240 });
    clickPen(editor, { x: 120, y: 140 });
    const nodeId = editor.selection.id;
    const node = editor.nodes.get(nodeId);
    expect(node?.type).toBe("path");
    expect(editor.tools.pathEditing.nodeId).toBe(nodeId);

    editor.tools.setActive("pointer");

    expect(editor.tools.pathEditing.nodeId).toBeNull();
    expect(editor.tools.pathEditing.points).toEqual([]);
    expect(editor.selection.id).toBe(nodeId);
    expect(editor.nodes.get(nodeId)).toEqual(node);
    expect(editor.history.undo()).toBe(true);
    expect(editor.nodes.get(nodeId)).toMatchObject({ closed: false });
  });

  test("leaving an open path commits the drawing and clears point editing", () => {
    const editor = new Editor();
    editor.tools.setActive("pen");
    clickPen(editor, { x: 120, y: 140 });
    clickPen(editor, { x: 260, y: 140 });
    const nodeId = editor.selection.id;

    editor.tools.setActive("shape");

    expect(editor.tools.pathEditing.nodeId).toBeNull();
    expect(editor.selection.id).toBe(nodeId);
    expect(editor.nodes.all).toHaveLength(1);
    expect(editor.history.undo()).toBe(true);
    const node = editor.nodes.get(nodeId);
    if (node?.type !== "path") {
      throw new Error("Expected the drawn path after undo");
    }
    expect(node.segments).toHaveLength(1);
  });

  test("Node retains direct editing when taking over from Pen", () => {
    const editor = new Editor();
    editor.tools.setActive("pen");
    clickPen(editor, { x: 120, y: 140 });
    clickPen(editor, { x: 260, y: 140 });
    const nodeId = editor.selection.id;

    editor.tools.setActive("node");

    expect(editor.tools.pathEditing.nodeId).toBe(nodeId);
    expect(editor.tools.getPenPreviewState()).toBeNull();
    editor.tools.setActive("pointer");
    expect(editor.tools.pathEditing.nodeId).toBeNull();
  });
});

const clickPen = (editor: Editor, point: { x: number; y: number }) => {
  const session = editor.tools.dispatchCanvasPointerDown({ point });
  if (!session) {
    throw new Error("Expected a Pen placement session");
  }
  if (session.complete({ dragDistancePx: 0, point }) !== true) {
    throw new Error("Expected Pen placement to complete");
  }
};
