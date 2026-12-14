import { expect, test } from "bun:test";
import {
  createDefaultArtboardNode,
  createDefaultImageNode,
  Editor,
} from "@punchpress/engine";
import { createCanvas2dRasterRuntime } from "../../src/platform/raster/canvas2d-raster-runtime";
import { createFakeCanvasBrowser } from "./fake-canvas-browser";
import { pressKey, settle } from "./pixel-selection-scene";

test("Delete on a moved Frame-child Raster keeps its painted Canvas and maps through it", async () => {
  const browser = createFakeCanvasBrowser();
  const runtime = createCanvas2dRasterRuntime(browser.capabilities);
  const requests: unknown[] = [];
  const editor = new Editor({
    rasterSurface: {
      ...runtime,
      applyPlaneMask: ({ bounds, planeToSurface }) => {
        requests.push({ bounds, planeToSurface });
        return null;
      },
    },
  });
  const frame = {
    ...createDefaultArtboardNode(),
    height: 100,
    id: "frame",
    transform: { rotation: 0, scaleX: 1, scaleY: 1, x: 0, y: 0 },
    width: 200,
  };
  const raster = {
    ...createDefaultImageNode({
      height: 100,
      src: "data:image/png;base64,saved",
      width: 100,
    }),
    id: "raster",
    parentId: frame.id,
    transform: { rotation: 0, scaleX: 1, scaleY: 1, x: 0, y: 0 },
  };

  editor.mount();
  editor.getState().loadNodes([frame, raster]);
  editor.selection.select(raster.id);
  editor.tools.setActive("brush");
  await editor.tools.current
    .onNodePointerDown({ node: raster, point: { x: 50, y: 50 } })
    ?.complete({ point: { x: 52, y: 50 } });
  const painted = runtime.getPresentation(raster.id)?.canvas;

  editor.nodes.update(raster.id, {
    transform: { ...editor.nodes.get(raster.id).transform, x: 150 },
  });
  editor.tools.setActive("marquee");
  editor.pixelSelection.selectRect({ height: 20, width: 20, x: 160, y: 10 });
  pressKey(editor, "Backspace");
  await settle();

  expect(runtime.getPresentation(raster.id)?.canvas).toBe(painted);
  expect(requests).toEqual([
    {
      bounds: { height: 100, width: 200, x: 0, y: 0 },
      planeToSurface: { a: 1, b: 0, c: 0, d: 1, e: -150, f: 0 },
    },
  ]);

  editor.dispose();
});
