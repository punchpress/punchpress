import { describe, expect, test } from "bun:test";
import {
  createDefaultArtboardNode,
  createDefaultImageNode,
  Editor,
  preparePlaneLayer,
} from "@punchpress/engine";

const createScene = (resident: boolean) => {
  const editor = new Editor({
    rasterSurface: {
      resolveSurface: () => (resident ? { beginStroke: () => null } : null),
    },
  });
  const frame = {
    ...createDefaultArtboardNode(),
    height: 100,
    id: "frame",
    transform: { rotation: 0, scaleX: 1, scaleY: 1, x: 100, y: 50 },
    width: 200,
  };
  const raster = {
    ...createDefaultImageNode({
      height: 40,
      src: "data:image/png;base64,existing",
      width: 50,
    }),
    id: "raster",
    opacity: 0.5,
    parentId: frame.id,
    transform: { rotation: 0, scaleX: 1, scaleY: 1, x: 150, y: 80 },
  };

  editor.getState().loadNodes([frame, raster]);
  editor.selection.select(raster.id);
  return editor;
};

describe("Pixel Selection plane layers", () => {
  test("maps Frame plane px into a child Raster's surface units, Canvas bounds, and visible box", async () => {
    const editor = createScene(true);
    const plane = editor.pixelSelection.getPlane();

    expect(await preparePlaneLayer(editor, plane, "raster")).toEqual({
      bounds: { height: 100, width: 200, x: -50, y: -30 },
      opacity: 0.5,
      planeToSurface: { a: 1, b: 0, c: 0, d: 1, e: -50, f: -30 },
      targetId: "raster",
      visibleBounds: { height: 40, width: 50, x: 0, y: 0 },
    });
  });

  test("refuses a Raster with a pending resize or no resident surface", async () => {
    const resizing = createScene(true);
    resizing.rasterResizeOperations.set("raster", Symbol("resize"));

    expect(
      await preparePlaneLayer(
        resizing,
        resizing.pixelSelection.getPlane(),
        "raster"
      )
    ).toBeNull();

    const evicted = createScene(false);
    expect(
      await preparePlaneLayer(
        evicted,
        evicted.pixelSelection.getPlane(),
        "raster"
      )
    ).toBeNull();
  });
});
