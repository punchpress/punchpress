import { describe, expect, test } from "bun:test";
import {
  createDefaultArtboardNode,
  createDefaultImageNode,
  Editor,
  getMaskCoverage,
} from "@punchpress/engine";

const FRAME_ORIGIN = { x: 100, y: 50 };

// Black left of plane x = 100, white from there on.
const readVerticalEdge = ({ rect }) => {
  const data = new Uint8ClampedArray(rect.width * rect.height * 4);

  for (let row = 0; row < rect.height; row += 1) {
    for (let column = 0; column < rect.width; column += 1) {
      const offset = (row * rect.width + column) * 4;
      const value = rect.x + column < 100 ? 0 : 255;

      data[offset] = value;
      data[offset + 1] = value;
      data[offset + 2] = value;
      data[offset + 3] = 255;
    }
  }

  return { data, height: rect.height, width: rect.width };
};

const createScene = () => {
  const editor = new Editor({
    rasterSurface: {
      readPlanePixels: readVerticalEdge,
      resolveSurface: () => ({ beginStroke: () => null }),
    },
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
  editor.tools.setActive("pointer");
  editor.tools.current.onKeyDown({ event: {}, key: "l" });
  return editor;
};

interface Modifiers {
  altKey?: boolean;
  shiftKey?: boolean;
}

// Plane px are Frame-local: world = plane + FRAME_ORIGIN.
const world = ([x, y]: number[]) => ({
  x: x + FRAME_ORIGIN.x,
  y: y + FRAME_ORIGIN.y,
});

const drag = (
  editor: Editor,
  points: number[][],
  modifiers: Modifiers = {}
) => {
  const session = editor.tools.dispatchCanvasPointerDown({
    event: { altKey: false, shiftKey: false, ...modifiers },
    point: world(points[0]),
  });

  for (const point of points.slice(1)) {
    session.update({ dragDistancePx: 20, point: world(point) });
  }

  return session;
};

const click = (editor: Editor, point: number[], modifiers: Modifiers = {}) => {
  const session = editor.tools.dispatchCanvasPointerDown({
    event: { altKey: false, shiftKey: false, ...modifiers },
    point: world(point),
  });

  session?.complete({
    altKey: modifiers.altKey,
    dragDistancePx: 0,
    point: world(point),
    preserveAspectRatio: modifiers.shiftKey,
  });
};

const hover = (editor: Editor, point: number[], modifiers: Modifiers = {}) =>
  editor.tools.dispatchCanvasPointerMove({
    event: { altKey: false, shiftKey: false, ...modifiers },
    point: world(point),
  });

const press = (editor: Editor, code: string) =>
  editor.tools.handleCanvasShortcutKeyDown(
    {
      altKey: false,
      code,
      ctrlKey: false,
      key: code,
      metaKey: false,
      preventDefault: () => undefined,
      shiftKey: false,
    },
    code.toLowerCase()
  );

const coverage = (editor: Editor, x: number, y: number) =>
  getMaskCoverage(editor.pixelSelection.getMask(), x, y);

describe("Pixel Selection lasso", () => {
  test("a freehand drag closes back to its start, and Alt at release continues with straight segments", () => {
    const editor = createScene();

    expect(editor.tools.active).toBe("lasso");
    drag(editor, [
      [10, 10],
      [60, 10],
      [60, 40],
      [10, 40],
    ]).complete({ dragDistancePx: 20, point: world([10, 40]) });
    expect(editor.pixelSelection.getMask()?.rect).toEqual({
      height: 30,
      width: 50,
      x: 10,
      y: 10,
    });
    expect([
      coverage(editor, 10, 10),
      coverage(editor, 59, 39),
      coverage(editor, 60, 20),
    ]).toEqual([255, 255, 0]);

    drag(
      editor,
      [
        [100, 10],
        [150, 10],
      ],
      { shiftKey: true }
    ).complete({
      altKey: true,
      dragDistancePx: 20,
      point: world([150, 10]),
    });
    expect(editor.tools.current.hasActiveSession()).toBe(true);

    click(editor, [150, 40], { altKey: true });
    hover(editor, [150, 40]);
    expect(editor.tools.current.hasActiveSession()).toBe(false);
    expect([
      coverage(editor, 20, 20),
      coverage(editor, 145, 15),
      coverage(editor, 105, 35),
    ]).toEqual([255, 255, 0]);
  });

  test("polygonal clicks add vertices, Backspace drops the last, Shift snaps to 45°, and clicking the start closes", () => {
    const editor = createScene();

    editor.tools.current.onKeyDown({ event: { shiftKey: true }, key: "l" });
    expect(editor.tools.selectionToolSettings.lassoKind).toBe("polygonal");

    click(editor, [10, 10]);
    click(editor, [60, 10]);
    click(editor, [60, 40]);
    click(editor, [90, 90]);
    press(editor, "Backspace");
    hover(editor, [12, 41], { shiftKey: true });
    expect(editor.pixelSelection.getOverlay()?.previewPath).toBe(
      "M10 10L60 10L60 40L12 40"
    );

    click(editor, [10, 40]);
    click(editor, [11, 11]);
    expect(editor.tools.current.hasActiveSession()).toBe(false);
    expect(editor.pixelSelection.getMask()?.rect).toEqual({
      height: 30,
      width: 50,
      x: 10,
      y: 10,
    });

    click(editor, [100, 10]);
    click(editor, [150, 10]);
    press(editor, "Escape");
    expect(editor.tools.current.hasActiveSession()).toBe(false);
    expect(editor.pixelSelection.getOverlay()?.previewPath).toBeNull();
    expect(editor.pixelSelection.getMask()?.rect.x).toBe(10);
  });

  test("Backspace in an open path drops its last vertex, not the selected pixels", () => {
    const editor = createScene();

    editor.pixelSelection.selectRect({ height: 20, width: 20, x: 0, y: 0 });
    editor.tools.setSelectionToolSettings({ lassoKind: "polygonal" });
    click(editor, [100, 10], { shiftKey: true });
    click(editor, [150, 10]);
    click(editor, [150, 60]);
    press(editor, "Backspace");
    hover(editor, [120, 50]);

    expect(editor.pixelSelection.getOverlay()?.previewPath).toBe(
      "M100 10L150 10L120 50"
    );
  });

  test("magnetic segments snap onto a sharp edge in the plane composite", async () => {
    const editor = createScene();

    editor.tools.setSelectionToolSettings({ lassoKind: "magnetic" });
    click(editor, [40, 10]);
    for (let index = 0; index < 8; index += 1) {
      await Promise.resolve();
    }

    click(editor, [96, 10]);
    hover(editor, [96, 50]);
    click(editor, [96, 90]);
    press(editor, "Enter");

    expect(editor.tools.current.hasActiveSession()).toBe(false);
    expect([
      coverage(editor, 97, 50),
      coverage(editor, 98, 50),
      coverage(editor, 101, 50),
      coverage(editor, 60, 50),
    ]).toEqual([255, 255, 0, 0]);
  });
});
