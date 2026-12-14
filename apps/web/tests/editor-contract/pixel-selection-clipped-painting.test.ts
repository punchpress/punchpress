import { describe, expect, test } from "bun:test";
import {
  createDefaultArtboardNode,
  createDefaultImageNode,
  Editor,
} from "@punchpress/engine";

interface Stroke {
  context: { selection?: unknown };
  dabs: { center: { x: number; y: number } }[];
}

// A Frame at (100, 50) holding a 50x40 Raster at (150, 80): Raster surface
// units are Frame plane px shifted by (-50, -30).
const createScene = () => {
  const strokes: Stroke[] = [];
  const surface = {
    beginStroke: (context) => {
      const stroke: Stroke = { context, dabs: [] };

      strokes.push(stroke);
      return {
        applyDabs: (dabs) => stroke.dabs.push(...dabs),
        cancel: () => undefined,
        commit: () => ({ dirtyRegion: null, targetId: "raster" }),
      };
    },
  };
  const editor = new Editor({
    rasterSurface: { resolveSurface: () => surface },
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
    parentId: frame.id,
    transform: { rotation: 0, scaleX: 1, scaleY: 1, x: 150, y: 80 },
  };

  editor.getState().loadNodes([frame, raster]);
  editor.selection.select(raster.id);
  editor.tools.setBrushSettings({ size: 4, smoothing: 0 }, "brush");
  editor.tools.setActive("brush");
  return { editor, strokes };
};

const paint = async (
  editor: Editor,
  from: { x: number; y: number },
  to: { x: number; y: number }
) => {
  const session = editor.tools.dispatchCanvasPointerDown({
    event: {},
    point: from,
  });

  session.update({ dragDistancePx: 20, point: to });
  await session.complete({ dragDistancePx: 20, point: to });
};

describe("Painting clipped to the Pixel Selection", () => {
  test("a stroke from outside the selection carries the mask into the Raster", async () => {
    const { editor, strokes } = createScene();

    editor.pixelSelection.selectRect({ height: 20, width: 20, x: 60, y: 40 });
    await paint(editor, { x: 140, y: 95 }, { x: 170, y: 95 });

    expect(strokes).toHaveLength(1);
    expect(strokes[0].context.selection).toEqual({
      mask: editor.pixelSelection.getMask(),
      planeToSurface: { a: 1, b: 0, c: 0, d: 1, e: -50, f: -30 },
    });
    expect(strokes[0].dabs.at(-1)?.center).toEqual({ x: 20, y: 15 });
  });

  test("without a selection strokes are unclipped; in Quick Mask they skip the Raster", async () => {
    const { editor, strokes } = createScene();

    await paint(editor, { x: 160, y: 95 }, { x: 170, y: 95 });
    expect(strokes).toHaveLength(1);
    expect(strokes[0].context.selection).toBeUndefined();

    editor.pixelSelection.selectRect({ height: 20, width: 20, x: 60, y: 40 });
    editor.pixelSelection.toggleQuickMask();
    await paint(editor, { x: 160, y: 95 }, { x: 170, y: 95 });
    expect(strokes).toHaveLength(1);
  });
});
