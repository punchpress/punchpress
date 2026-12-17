import { describe, expect, test } from "bun:test";
import { Editor } from "@punchpress/engine";

const RESIZE_MODIFIERS = { altKey: true, ctrlKey: true };

const startResize = (editor: Editor, point = { x: 100, y: 100 }) => {
  return editor.tools.dispatchCanvasPointerDown({
    event: RESIZE_MODIFIERS,
    point,
  });
};

describe("Brush resize drag", () => {
  test("Ctrl+Option drag resizes the brush around a fixed anchor without painting", () => {
    const editor = new Editor();
    editor.tools.setActive("eraser");
    editor.tools.setBrushSettings({ size: 24 }, "eraser");
    const nodeCount = editor.nodes.all.length;

    const session = startResize(editor);
    expect(editor.tools.brushResizeAnchor).toEqual({ x: 100, y: 100 });

    session.update({ point: { x: 150, y: 40 } });
    expect(editor.tools.getBrushSettings("eraser")?.size).toBe(124);

    session.update({ point: { x: 60, y: 100 } });
    expect(editor.tools.getBrushSettings("eraser")?.size).toBe(1);

    session.update({ point: { x: 400, y: 100 } });
    session.complete({ point: { x: 400, y: 100 } });

    expect(editor.tools.getBrushSettings("eraser")?.size).toBe(624);
    expect(editor.tools.brushResizeAnchor).toBeNull();
    expect(editor.nodes.all.length).toBe(nodeCount);
  });

  test("switching tools during a size drag ignores later motion and release", () => {
    const editor = new Editor();
    editor.tools.setActive("brush");
    editor.tools.setBrushSettings({ size: 40 }, "brush");
    const session = startResize(editor);
    session.update({ point: { x: 140, y: 100 } });
    expect(editor.tools.getBrushSettings("brush")?.size).toBe(120);

    editor.tools.setActive("pointer");
    session.update({ point: { x: 150, y: 100 } });
    session.complete({ point: { x: 180, y: 100 } });

    expect(editor.tools.getBrushSettings("brush")?.size).toBe(40);
    expect(editor.tools.brushResizeAnchor).toBeNull();
  });

  test("cancelling a resize drag restores the starting size", () => {
    const editor = new Editor();
    editor.tools.setActive("brush");
    editor.tools.setBrushSettings({ size: 40 }, "brush");

    const session = startResize(editor);
    session.update({ point: { x: 300, y: 100 } });
    session.cancel();

    expect(editor.tools.getBrushSettings("brush")?.size).toBe(40);
    expect(editor.tools.brushResizeAnchor).toBeNull();
  });
});
