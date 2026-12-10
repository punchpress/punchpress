import { describe, expect, test } from "bun:test";
import {
  createDefaultArtboardNode,
  createDefaultShapeNode,
  Editor,
} from "@punchpress/engine";

// A 280×180 shape centred on (2250, 2700): its box spans x 2110–2390 and
// y 2610–2790.
const createEditorWithShape = () => {
  const editor = new Editor();
  editor.insertNodes([{ ...createDefaultShapeNode(), id: "shape" }]);
  return editor;
};

const clickWithCommentTool = (editor: Editor, point, altKey = false) => {
  editor.setActiveTool("comment");
  editor.closeComments();
  const session = editor.dispatchCanvasPointerDown({ event: {}, point });
  session.complete({ altKey, dragDistancePx: 0, point });
  return editor.getState().comments.pending?.anchor;
};

const pinOf = (editor: Editor, threadId: string) => {
  const pin = editor.getCommentPins().find((p) => p.thread.id === threadId);
  return pin ? { x: Math.round(pin.x), y: Math.round(pin.y) } : null;
};

describe("comment node anchors", () => {
  test("a pin rides its node through move and rotate, survives delete, and re-attaches on undo", () => {
    const editor = createEditorWithShape();
    const anchor = clickWithCommentTool(editor, { x: 2390, y: 2700 }, true);

    expect(anchor).toEqual({
      isPrecise: true,
      shapeId: "shape",
      type: "shape",
      x: 1,
      y: 0.5,
    });

    const undosBefore = editor.history.getNumUndos();
    const threadId = editor.postComment(anchor, "Tighten this edge");
    editor.closeComments();

    expect(editor.history.getNumUndos()).toBe(undosBefore);
    expect(pinOf(editor, threadId)).toEqual({ x: 2390, y: 2700 });

    editor.updateNodes(["shape"], (node) => ({
      ...node,
      transform: { ...node.transform, x: node.transform.x + 100 },
    }));
    expect(pinOf(editor, threadId)).toEqual({ x: 2490, y: 2700 });

    editor.updateNodes(["shape"], (node) => ({
      ...node,
      transform: { ...node.transform, rotation: 90 },
    }));
    expect(pinOf(editor, threadId)).toEqual({ x: 2350, y: 2840 });

    editor.select("shape");
    editor.deleteSelected();

    expect(editor.store.get(threadId)).toMatchObject({
      anchor: { type: "point", x: 2350, y: 2840 },
    });

    editor.undo();

    expect(editor.store.get(threadId)).toMatchObject({
      anchor: { shapeId: "shape", type: "shape", x: 1, y: 0.5 },
    });
    expect(pinOf(editor, threadId)).toEqual({ x: 2350, y: 2840 });
  });

  test("deleting an artboard converts pins on its layers to points", () => {
    const editor = new Editor();
    const artboard = { ...createDefaultArtboardNode(), id: "board" };
    editor.insertNodes([
      artboard,
      { ...createDefaultShapeNode(), id: "inner", parentId: "board" },
    ]);
    const onBoard = clickWithCommentTool(editor, { x: 100, y: 100 });
    const onInner = clickWithCommentTool(editor, { x: 2250, y: 2700 });

    expect(onBoard).toMatchObject({ shapeId: "board", type: "shape" });
    expect(onInner).toMatchObject({ shapeId: "inner", type: "shape" });

    const boardThread = editor.postComment(onBoard, "Background too bright");
    const innerThread = editor.postComment(onInner, "Shape off centre");

    editor.select("board");
    editor.deleteSelected();

    expect(editor.store.get(boardThread)).toMatchObject({
      anchor: { type: "point" },
    });
    expect(editor.store.get(innerThread)).toMatchObject({
      anchor: { type: "point" },
    });
  });

  test("a click on empty canvas pins a point and a drag pins a region", () => {
    const editor = createEditorWithShape();

    expect(clickWithCommentTool(editor, { x: -50, y: -60 })).toEqual({
      type: "point",
      x: -50,
      y: -60,
    });

    editor.closeComments();
    const session = editor.dispatchCanvasPointerDown({
      event: {},
      point: { x: 300, y: 200 },
    });
    session.update({ dragDistancePx: 40, point: { x: 100, y: 260 } });

    expect(editor.getState().comments.regionDraft).toEqual({
      h: 60,
      w: 200,
      x: 100,
      y: 200,
    });

    session.complete({ dragDistancePx: 40, point: { x: 100, y: 260 } });

    expect(editor.getState().comments).toMatchObject({
      pending: {
        anchor: {
          h: 60,
          pinX: 0,
          pinY: 1,
          type: "region",
          w: 200,
          x: 100,
          y: 200,
        },
      },
      regionDraft: null,
    });
  });
});
