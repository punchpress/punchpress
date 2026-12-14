import { describe, expect, test } from "bun:test";
import {
  createDefaultArtboardNode,
  Editor,
  getMaskCoverage,
} from "@punchpress/engine";

// Frame plane at the world origin, so plane px equal world units.
const createScene = () => {
  const editor = new Editor({
    rasterSurface: { resolveSurface: () => null },
  });
  const frame = {
    ...createDefaultArtboardNode(),
    height: 100,
    id: "frame",
    transform: { rotation: 0, scaleX: 1, scaleY: 1, x: 0, y: 0 },
    width: 200,
  };

  editor.getState().loadNodes([frame]);
  editor.selection.select(frame.id);
  editor.tools.setActive("marquee");
  editor.pixelSelection.selectRect({ height: 20, width: 20, x: 10, y: 10 });
  return editor;
};

const drag = (
  editor: Editor,
  from: { x: number; y: number },
  to: { x: number; y: number },
  modifiers: { altKey?: boolean; preserveAspectRatio?: boolean } = {}
) => {
  const session = editor.tools.dispatchCanvasPointerDown({
    event: { altKey: false, shiftKey: false },
    point: from,
  });
  const update = { dragDistancePx: 20, point: to, ...modifiers };

  session.update(update);
  session.complete(update);
};

const coverage = (editor: Editor, points: [number, number][]) =>
  points.map(([x, y]) =>
    getMaskCoverage(editor.pixelSelection.getMask(), x, y)
  );

describe("Transform Selection", () => {
  test("dragging a corner handle scales the selection x2 on commit", () => {
    const editor = createScene();

    expect(editor.pixelSelection.transform.begin()).toBe(true);
    drag(editor, { x: 30, y: 30 }, { x: 50, y: 50 });
    expect(coverage(editor, [[45, 45]])).toEqual([0]);

    expect(editor.pixelSelection.transform.commit()).toBe(true);
    expect(editor.pixelSelection.transform.session).toBeNull();
    // Bilinear resampling leaves a 1 px soft edge on the scaled square.
    expect(
      coverage(editor, [
        [11, 11],
        [48, 48],
        [10, 30],
        [9, 9],
        [50, 50],
      ])
    ).toEqual([255, 255, 191, 0, 0]);
    expect(editor.pixelSelection.getMask()?.rect).toEqual({
      height: 40,
      width: 40,
      x: 10,
      y: 10,
    });

    editor.history.undo();
    expect(
      coverage(editor, [
        [25, 25],
        [35, 35],
      ])
    ).toEqual([255, 0]);
  });

  test("drag inside moves and Alt scales from the center", () => {
    const editor = createScene();

    editor.pixelSelection.transform.begin();
    drag(editor, { x: 20, y: 20 }, { x: 60, y: 40 });
    drag(editor, { x: 70, y: 50 }, { x: 80, y: 60 }, { altKey: true });
    editor.pixelSelection.transform.commit();

    expect(editor.pixelSelection.getMask()?.rect).toEqual({
      height: 40,
      width: 40,
      x: 40,
      y: 20,
    });
  });

  test("Escape cancels without a history step", () => {
    const editor = createScene();
    const escapeKey = {
      altKey: false,
      code: "Escape",
      ctrlKey: false,
      key: "Escape",
      metaKey: false,
      preventDefault: () => undefined,
      shiftKey: false,
    };

    editor.pixelSelection.transform.begin();
    drag(editor, { x: 30, y: 30 }, { x: 50, y: 50 });
    editor.tools.handleCanvasShortcutKeyDown(escapeKey, "escape");

    expect(editor.pixelSelection.transform.session).toBeNull();
    expect(editor.pixelSelection.getMask()?.rect).toEqual({
      height: 20,
      width: 20,
      x: 10,
      y: 10,
    });
    editor.history.undo();
    expect(editor.pixelSelection.getMask()).toBeNull();
  });

  test("arrows nudge the box and other selection keys wait for the commit", () => {
    const editor = createScene();
    const press = (key: string, code: string, modifiers = {}) => {
      const event = {
        altKey: false,
        code,
        ctrlKey: false,
        key,
        metaKey: false,
        preventDefault: () => undefined,
        shiftKey: false,
        ...modifiers,
      };
      const lowered = key.toLowerCase();

      return (
        editor.tools.handleEditingShortcutKeyDown(event, lowered) ||
        editor.tools.handleCanvasShortcutKeyDown(event, lowered)
      );
    };

    editor.pixelSelection.transform.begin();
    drag(editor, { x: 30, y: 30 }, { x: 50, y: 50 });
    press("ArrowRight", "ArrowRight", { shiftKey: true });
    press("ArrowDown", "ArrowDown");
    press("i", "KeyI", { metaKey: true, shiftKey: true });
    press("Backspace", "Backspace");
    press("d", "KeyD", { metaKey: true });

    expect(editor.pixelSelection.transform.session).not.toBeNull();
    editor.pixelSelection.transform.commit();
    expect(editor.pixelSelection.getMask()?.rect).toEqual({
      height: 40,
      width: 40,
      x: 20,
      y: 11,
    });
  });

  test("the transform warps only its own plane's outline", () => {
    const editor = createScene();
    const other = {
      ...createDefaultArtboardNode(),
      height: 100,
      id: "other",
      transform: { rotation: 0, scaleX: 1, scaleY: 1, x: 300, y: 0 },
      width: 100,
    };

    editor.getState().insertNodes([other]);
    editor.selection.select("frame");
    editor.pixelSelection.transform.begin();
    drag(editor, { x: 30, y: 30 }, { x: 50, y: 50 });
    editor.selection.select(other.id);
    editor.pixelSelection.setPreview({
      kind: "outline",
      path: "M0 0H10V10H0Z",
      planeId: other.id,
    });

    const matrix = editor.pixelSelection.getOverlay()?.planeToWorld;

    expect(
      matrix && [
        matrix.a * 20 + matrix.c * 20 + matrix.e,
        matrix.b * 20 + matrix.d * 20 + matrix.f,
      ]
    ).toEqual([320, 20]);
  });
});
