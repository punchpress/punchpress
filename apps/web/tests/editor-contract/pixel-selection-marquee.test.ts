import { describe, expect, test } from "bun:test";
import {
  createDefaultArtboardNode,
  createDefaultImageNode,
  Editor,
  getMaskCoverage,
} from "@punchpress/engine";

const FRAME_ORIGIN = { x: 100, y: 50 };

const createScene = () => {
  const editor = new Editor({
    rasterSurface: { resolveSurface: () => null },
  });
  const frame = {
    ...createDefaultArtboardNode(),
    height: 100,
    id: "frame",
    transform: { rotation: 0, scaleX: 1, scaleY: 1, ...FRAME_ORIGIN },
    width: 200,
  };
  const raster = {
    ...createDefaultImageNode({
      height: 100,
      src: "data:image/png;base64,existing",
      width: 200,
    }),
    id: "raster",
    parentId: frame.id,
    transform: { rotation: 0, scaleX: 1, scaleY: 1, ...FRAME_ORIGIN },
  };

  editor.getState().loadNodes([frame, raster]);
  editor.selection.select(raster.id);
  editor.tools.setActive("marquee");
  return editor;
};

interface Modifiers {
  altKey?: boolean;
  shiftKey?: boolean;
}

// Plane px are Frame-local: world = plane + FRAME_ORIGIN.
const world = (x: number, y: number) => ({
  x: x + FRAME_ORIGIN.x,
  y: y + FRAME_ORIGIN.y,
});

const drag = (
  editor: Editor,
  from: { x: number; y: number },
  to: { x: number; y: number },
  modifiers: Modifiers = {}
) => {
  const session = editor.tools.dispatchCanvasPointerDown({
    event: { altKey: false, shiftKey: false, ...modifiers },
    point: world(from.x, from.y),
  });
  const update = { dragDistancePx: 20, point: world(to.x, to.y) };

  session.update(update);
  session.complete(update);
};

const coverage = (editor: Editor, x: number, y: number) =>
  getMaskCoverage(editor.pixelSelection.getMask(), x, y);

const shortcut = (
  editor: Editor,
  key: string,
  modifiers: { shiftKey?: boolean } = {}
) =>
  editor.tools.handleCanvasShortcutKeyDown(
    {
      altKey: false,
      code: `Key${key.toUpperCase()}`,
      ctrlKey: false,
      key,
      metaKey: true,
      preventDefault: () => undefined,
      shiftKey: false,
      ...modifiers,
    },
    key
  );

describe("Pixel Selection marquee", () => {
  test("replace, add, subtract, and intersect combine at literal pixels", () => {
    const editor = createScene();

    drag(editor, { x: 10, y: 10 }, { x: 50, y: 40 });
    expect(editor.pixelSelection.getPlane()?.id).toBe("frame");
    expect([
      coverage(editor, 10, 10),
      coverage(editor, 49, 39),
      coverage(editor, 9, 10),
      coverage(editor, 50, 39),
    ]).toEqual([255, 255, 0, 0]);

    drag(editor, { x: 40, y: 30 }, { x: 80, y: 70 }, { shiftKey: true });
    expect([coverage(editor, 10, 10), coverage(editor, 70, 60)]).toEqual([
      255, 255,
    ]);

    drag(editor, { x: 0, y: 0 }, { x: 20, y: 20 }, { altKey: true });
    expect([coverage(editor, 10, 10), coverage(editor, 25, 15)]).toEqual([
      0, 255,
    ]);

    drag(
      editor,
      { x: 30, y: 20 },
      { x: 60, y: 50 },
      { altKey: true, shiftKey: true }
    );
    expect([
      coverage(editor, 45, 35),
      coverage(editor, 25, 25),
      coverage(editor, 70, 60),
    ]).toEqual([255, 0, 0]);
    expect(editor.pixelSelection.getMask()?.rect).toEqual({
      height: 30,
      width: 30,
      x: 30,
      y: 20,
    });
  });

  test("undoing a selection step keeps the active tool and selected layer", () => {
    const editor = createScene();

    drag(editor, { x: 10, y: 10 }, { x: 50, y: 40 });
    drag(editor, { x: 60, y: 10 }, { x: 90, y: 40 });
    editor.history.undo();

    expect([
      editor.tools.active,
      editor.selection.ids,
      coverage(editor, 20, 20),
      coverage(editor, 70, 20),
    ]).toEqual(["marquee", ["raster"], 255, 0]);

    editor.history.redo();
    expect([editor.tools.active, coverage(editor, 70, 20)]).toEqual([
      "marquee",
      255,
    ]);
  });

  test("deselect, reselect, and undo/redo restore selections without dirtying", () => {
    const editor = createScene();

    editor.document.markSaved();
    drag(editor, { x: 10, y: 10 }, { x: 50, y: 40 });
    expect(editor.document.isDirty).toBe(false);

    shortcut(editor, "d");
    expect(editor.pixelSelection.current).toBeNull();

    shortcut(editor, "d", { shiftKey: true });
    expect(coverage(editor, 20, 20)).toBe(255);

    editor.history.undo();
    expect(editor.pixelSelection.current).toBeNull();
    editor.history.undo();
    expect(coverage(editor, 20, 20)).toBe(255);
    editor.history.undo();
    expect(editor.pixelSelection.current).toBeNull();
    expect(editor.document.isDirty).toBe(false);

    editor.history.redo();
    expect(coverage(editor, 20, 20)).toBe(255);
  });

  test("invert, select all, click-to-deselect, and Escape cancel", () => {
    const editor = createScene();

    drag(editor, { x: 10, y: 10 }, { x: 50, y: 40 });
    shortcut(editor, "i", { shiftKey: true });
    expect([coverage(editor, 20, 20), coverage(editor, 199, 99)]).toEqual([
      0, 255,
    ]);

    shortcut(editor, "a");
    expect(editor.pixelSelection.getMask()?.rect).toEqual({
      height: 100,
      width: 200,
      x: 0,
      y: 0,
    });

    const cancelled = editor.tools.dispatchCanvasPointerDown({
      event: {},
      point: world(150, 150),
    });
    cancelled.update({ dragDistancePx: 20, point: world(180, 180) });
    cancelled.cancel();
    expect(coverage(editor, 199, 99)).toBe(255);

    const click = editor.tools.dispatchCanvasPointerDown({
      event: {},
      point: world(300, 300),
    });
    click.complete({ dragDistancePx: 0, point: world(300, 300) });
    expect(editor.pixelSelection.current).toBeNull();
  });

  test("⌘A selects all pixels from any tool while the active layer is on a plane", () => {
    const editor = createScene();

    editor.tools.setActive("pointer");
    expect(shortcut(editor, "a")).toBe(true);
    expect(editor.pixelSelection.getMask()?.rect).toEqual({
      height: 100,
      width: 200,
      x: 0,
      y: 0,
    });

    const empty = new Editor({ rasterSurface: { resolveSurface: () => null } });

    expect(shortcut(empty, "a")).toBe(false);
    expect(empty.pixelSelection.current).toBeNull();
  });

  test("dragging inside a selection moves its outline and arrows nudge it", () => {
    const editor = createScene();

    drag(editor, { x: 10, y: 10 }, { x: 50, y: 40 });
    drag(editor, { x: 20, y: 20 }, { x: 25, y: 30 });
    expect(editor.pixelSelection.getMask()?.rect).toEqual({
      height: 30,
      width: 40,
      x: 15,
      y: 20,
    });

    editor.tools.current.getShortcuts().ArrowRight({ shiftKey: true });
    expect(editor.pixelSelection.getMask()?.rect.x).toBe(25);

    editor.history.undo();
    editor.history.undo();
    expect(editor.pixelSelection.getMask()?.rect.x).toBe(10);
  });

  test("Shift-drag constrains to a square and M / Shift+M pick the marquee shape", () => {
    const editor = createScene();

    editor.tools.setActive("pointer");
    editor.tools.current.onKeyDown({ event: {}, key: "m" });
    expect(editor.tools.active).toBe("marquee");

    const session = editor.tools.dispatchCanvasPointerDown({
      event: {},
      point: world(10, 10),
    });
    session.complete({
      dragDistancePx: 20,
      point: world(50, 30),
      preserveAspectRatio: true,
    });
    expect(editor.pixelSelection.getMask()?.rect).toEqual({
      height: 40,
      width: 40,
      x: 10,
      y: 10,
    });

    editor.tools.current.onKeyDown({ event: { shiftKey: true }, key: "m" });
    expect(editor.tools.selectionToolSettings.marqueeShape).toBe("ellipse");

    drag(editor, { x: 100, y: 0 }, { x: 140, y: 40 });
    expect([coverage(editor, 120, 20), coverage(editor, 101, 1)]).toEqual([
      255, 0,
    ]);
  });

  test("selection hides on another plane and drops when its Frame is deleted", () => {
    const editor = createScene();

    drag(editor, { x: 10, y: 10 }, { x: 50, y: 40 });
    expect(editor.pixelSelection.getContourPath()).toBe(
      "M10 10L50 10L50 40L10 40Z"
    );

    editor.nodes.delete("frame");
    expect(editor.pixelSelection.current).toBeNull();
  });
});
