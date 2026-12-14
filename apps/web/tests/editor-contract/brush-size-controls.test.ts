import { describe, expect, test } from "bun:test";
import { BRUSH_SIZE_RANGE, Editor } from "@punchpress/engine";

const createKeyEvent = (key: string, code: string) => {
  let prevented = false;

  return {
    event: {
      altKey: false,
      code,
      ctrlKey: false,
      key,
      metaKey: false,
      preventDefault: () => {
        prevented = true;
      },
      shiftKey: false,
      target: null,
    },
    wasPrevented: () => prevented,
  };
};

describe("Brush size controls", () => {
  test("brush size accepts large values up to the engine limit", () => {
    const editor = new Editor();

    editor.tools.setBrushSettings({ size: 1000 }, "eraser");
    expect(editor.tools.getBrushSettings("eraser")?.size).toBe(1000);

    editor.tools.setBrushSettings({ size: 90_000 }, "eraser");
    expect(editor.tools.getBrushSettings("eraser")?.size).toBe(
      BRUSH_SIZE_RANGE.max
    );
    expect(BRUSH_SIZE_RANGE.max).toBe(5000);
  });

  test("stepping brush size snaps to coarser steps as the brush grows", () => {
    const editor = new Editor();
    const stepFrom = (size: number, direction: 1 | -1) => {
      editor.tools.setBrushSettings({ size }, "brush");
      editor.tools.stepBrushSize(direction, "brush");
      return editor.tools.getBrushSettings("brush")?.size;
    };

    expect(stepFrom(9, 1)).toBe(10);
    expect(stepFrom(10, -1)).toBe(9);
    expect(stepFrom(24, 1)).toBe(30);
    expect(stepFrom(24, -1)).toBe(20);
    expect(stepFrom(100, -1)).toBe(90);
    expect(stepFrom(450, 1)).toBe(500);
    expect(stepFrom(1000, 1)).toBe(1250);
    expect(stepFrom(1, -1)).toBe(1);
    expect(stepFrom(5000, 1)).toBe(5000);
  });

  test("bracket keys resize the active brush instead of reordering layers", () => {
    const editor = new Editor();
    editor.nodes.addShape({ x: 0, y: 0 }, "polygon");
    editor.nodes.addShape({ x: 400, y: 0 }, "polygon");
    expect(editor.selection.ids).toHaveLength(1);
    const nodeIds = editor.nodes.all.map((node) => node.id);
    editor.tools.setActive("eraser");
    editor.tools.setBrushSettings({ size: 24 }, "eraser");

    const grow = createKeyEvent("]", "BracketRight");
    editor.tools.handleCanvasShortcutKeyDown(grow.event, "]");
    expect(editor.tools.getBrushSettings("eraser")?.size).toBe(30);
    expect(grow.wasPrevented()).toBe(true);

    editor.tools.handleCanvasShortcutKeyDown(
      createKeyEvent("[", "BracketLeft").event,
      "["
    );
    expect(editor.tools.getBrushSettings("eraser")?.size).toBe(20);
    expect(editor.nodes.all.map((node) => node.id)).toEqual(nodeIds);
  });
});
