import { describe, expect, test } from "bun:test";
import {
  createPixelScene,
  FRAME_ORIGIN,
  settle,
} from "./pixel-selection-scene";

const RECT = { height: 40, width: 30, x: 10, y: 20 };

describe("Pixel Selection no-op changes", () => {
  test("a selection change that selects nothing new keeps Redo", () => {
    const { editor } = createPixelScene();

    editor.pixelSelection.selectRect(RECT);
    editor.undo();
    const steps = editor.history.undoStack.length;

    expect(editor.pixelSelection.set(null)).toBe(false);
    expect(
      editor.pixelSelection.selectRect(
        { height: 10, width: 10, x: 300, y: 300 },
        { mode: "add" }
      )
    ).toBe(false);
    expect(editor.history.undoStack.length).toBe(steps);
    expect(editor.canRedo).toBe(true);
  });

  test("reapplying the same selection adds no undo step", () => {
    const { editor } = createPixelScene();

    editor.pixelSelection.selectRect(RECT);
    const steps = editor.history.undoStack.length;

    expect(editor.pixelSelection.selectRect(RECT)).toBe(false);
    expect(editor.pixelSelection.selectRect(RECT, { mode: "add" })).toBe(false);
    expect(editor.history.undoStack.length).toBe(steps);
  });

  test("a Quick Selection stroke that selects nothing stays in New mode", async () => {
    const { editor } = createPixelScene();

    editor.setActiveTool("quickSelection");
    editor.setSelectionToolSettings({ quickSelectionMode: "replace" });
    const outside = { x: FRAME_ORIGIN.x - 80, y: FRAME_ORIGIN.y - 40 };
    const session = editor.dispatchCanvasPointerDown({
      event: {},
      point: outside,
    });

    session?.complete({ dragDistancePx: 0, point: outside });
    await settle();

    expect(editor.pixelSelection.current).toBeNull();
    expect(editor.selectionToolSettings.quickSelectionMode).toBe("replace");
  });
});
