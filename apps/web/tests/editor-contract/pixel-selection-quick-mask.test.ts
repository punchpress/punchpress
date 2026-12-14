import { describe, expect, test } from "bun:test";
import {
  createDefaultArtboardNode,
  createDefaultShapeNode,
  Editor,
  getMaskCoverage,
} from "@punchpress/engine";

// Frame plane at the world origin with no Raster in it.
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
  return editor;
};

const pressQ = (editor: Editor) =>
  editor.tools.handleCanvasShortcutKeyDown(
    {
      altKey: false,
      code: "KeyQ",
      ctrlKey: false,
      key: "q",
      metaKey: false,
      preventDefault: () => undefined,
      shiftKey: false,
    },
    "q"
  );

const dab = (editor: Editor, color: string) => {
  editor.tools.setBrushSettings(
    { color, hardness: 1, size: 10, smoothing: 0 },
    "brush"
  );
  editor.tools.setActive("brush");

  const point = { x: 50, y: 50 };
  const session = editor.tools.dispatchCanvasPointerDown({ event: {}, point });

  session.complete({ dragDistancePx: 0, point });
};

const coverage = (editor: Editor, points: [number, number][]) =>
  points.map(([x, y]) =>
    getMaskCoverage(editor.pixelSelection.getMask(), x, y)
  );

describe("Quick Mask", () => {
  test("black paint deselects under the dab without touching any Raster", () => {
    const editor = createScene();

    editor.pixelSelection.selectRect({ height: 60, width: 60, x: 20, y: 20 });
    pressQ(editor);
    expect(editor.pixelSelection.isQuickMask).toBe(true);

    dab(editor, "#000000");
    pressQ(editor);

    expect(editor.pixelSelection.isQuickMask).toBe(false);
    expect(
      coverage(editor, [
        [50, 50],
        [30, 30],
        [70, 70],
        [10, 10],
      ])
    ).toEqual([0, 255, 255, 0]);
    expect(editor.nodes.all.map((node) => node.type)).toEqual(["artboard"]);

    editor.history.undo();
    expect(editor.pixelSelection.isQuickMask).toBe(true);
    editor.history.undo();
    expect(coverage(editor, [[50, 50]])).toEqual([255]);
  });

  test("leaving Quick Mask releases the last stroke's plane buffer", () => {
    const editor = createScene();

    pressQ(editor);
    dab(editor, "#000000");
    expect(editor.pixelSelection.quickMask.getOverlay()?.stroke?.planeId).toBe(
      "frame"
    );

    pressQ(editor);
    pressQ(editor);
    expect(editor.pixelSelection.quickMask.getOverlay()?.stroke).toBeNull();
  });

  test("the Brush can paint Quick Mask over a shape layer it cannot rasterize", () => {
    const editor = createScene();

    editor
      .getState()
      .loadNodes([
        ...editor.nodes.all,
        { ...createDefaultShapeNode(), id: "shape", parentId: "frame" },
      ]);
    editor.selection.select("shape");
    editor.tools.setActive("brush");
    expect(editor.raster.canPaintAt({ x: 50, y: 50 })).toBe(false);

    pressQ(editor);
    expect(editor.raster.canPaintAt({ x: 50, y: 50 })).toBe(true);
  });

  test("white paint selects from an empty selection", () => {
    const editor = createScene();

    pressQ(editor);
    dab(editor, "#ffffff");
    pressQ(editor);

    expect(
      coverage(editor, [
        [50, 50],
        [53, 47],
        [60, 50],
      ])
    ).toEqual([255, 255, 0]);
    expect(editor.nodes.all.map((node) => node.type)).toEqual(["artboard"]);
  });
});
