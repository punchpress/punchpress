import { expect, mock, test } from "bun:test";
import {
  Editor,
  createDefaultArtboardNode,
  createDefaultImageNode,
  createDefaultShapeNode,
  createSolidAppearance,
} from "@punchpress/engine";
import { createPunchFileFromNodes } from "@punchpress/punch-schema";
import { exportDimensions } from "../../src/platform/export-size";

test("longest edge respects either orientation and rounds only the result", () => {
  expect(exportDimensions({ width: 4500, height: 3600 }, 1000)).toEqual({
    width: 1000,
    height: 800,
  });
  expect(exportDimensions({ width: 4500, height: 5400 }, 1000)).toEqual({
    width: 833,
    height: 1000,
  });
  expect(exportDimensions({ width: 48, height: 150 })).toEqual({
    width: 48,
    height: 150,
  });
});

test("export composites just the selected layers in paint order and leaves the source frame intact", async () => {
  const editor = new Editor();
  const frame = {
    ...createDefaultArtboardNode("Black"),
    background: "#123456",
    id: "f",
    width: 4500,
    height: 3600,
  };
  const shape = (id: string, x: number, color: string) => {
    const node = createDefaultShapeNode("ellipse");
    return {
      ...node,
      parentId: "f",
      id,
      width: 100,
      height: 80,
      transform: { ...node.transform, x, y: 200 },
      appearance: createSolidAppearance({ fill: color }),
    };
  };
  editor.document.load(
    createPunchFileFromNodes([
      frame,
      shape("first", 100, "#992222"),
      shape("other", 140, "#339900"),
      shape("last", 300, "#112299"),
    ])
  );
  const before = editor.document.serialize();
  const selection = await editor.document.exportLayers(["last", "first"]);
  expect(selection.width).toBe(300);
  expect(selection.height).toBe(80);
  expect(selection.svg).toContain("#992222");
  expect(selection.svg.indexOf("#112299")).toBeGreaterThan(
    selection.svg.indexOf("#992222")
  );
  expect(selection.svg).not.toContain("#339900");
  expect(selection.svg).not.toContain("#123456");
  const solid = await editor.document.exportLayers(["f"]);
  expect(solid.svg).toContain("#123456");
  const clear = await editor.document.exportLayers(["f"], {
    transparent: true,
  });
  expect(clear.svg).not.toContain("#123456");
  expect(clear.width).toBe(4500);
  expect(clear.height).toBe(3600);
  expect(editor.document.serialize()).toBe(before);
});

test("exportLayers skips snapshotting hidden raster layers while preserving hidden clip bases", async () => {
  const editor = new Editor();
  const frame = {
    ...createDefaultArtboardNode("Black"),
    background: "#123456",
    id: "f",
    width: 400,
    height: 300,
  };
  const visibleImage = {
    ...createDefaultImageNode({
      height: 100,
      name: "Visible",
      src: "data:image/png;base64,visible",
      width: 100,
    }),
    id: "visible-img",
    parentId: "f",
    visible: true,
  };
  const hiddenImage = {
    ...createDefaultImageNode({
      height: 100,
      name: "Hidden",
      src: "data:image/png;base64,hidden",
      width: 100,
    }),
    id: "hidden-img",
    parentId: "f",
    visible: false,
  };
  const clippedToHidden = {
    ...createDefaultImageNode({
      height: 100,
      name: "Clipped",
      src: "data:image/png;base64,clipped",
      width: 100,
    }),
    clipped: true,
    id: "clipped-img",
    parentId: "f",
    visible: true,
  };

  editor.document.load(
    createPunchFileFromNodes([
      frame,
      visibleImage,
      hiddenImage,
      clippedToHidden,
    ])
  );

  const snapshotSurfaceAsync = mock(async (nodeId: string) => ({
    pixelHeight: 100,
    pixelWidth: 100,
    src: `data:image/png;base64,snap-${nodeId}`,
  }));
  editor.rasterSurface = {
    snapshotSurfaceAsync,
  } as never;

  const result = await editor.document.exportLayers(["f"]);
  expect(snapshotSurfaceAsync).toHaveBeenCalledWith(
    "visible-img",
    expect.anything(),
    expect.anything()
  );
  expect(snapshotSurfaceAsync).not.toHaveBeenCalledWith(
    "hidden-img",
    expect.anything(),
    expect.anything()
  );
  expect(result.svg).toContain("snap-visible-img");
  expect(result.svg).not.toContain("base64,hidden");
  expect(result.svg).not.toContain("snap-clipped-img");
});
