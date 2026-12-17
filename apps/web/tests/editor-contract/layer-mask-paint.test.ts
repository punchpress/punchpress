import { describe, expect, test } from "bun:test";
import {
  createDefaultShapeNode,
  createSolidAppearance,
  Editor,
} from "@punchpress/engine";
import { getSnapshotNodes, parsePunchFile } from "@punchpress/punch-schema";
import { serve } from "bun";
import {
  decodePngDataUrl,
  encodePngDataUrl,
} from "../../../../packages/engine/src/appearance/masks/mask-png";

const IDENTITY = { rotation: 0, scaleX: 1, scaleY: 1, x: 0, y: 0 };

// Opaque red, except a fully transparent pixel at (0, 0) that keeps its color.
const createPhotoSrc = (size: number) => {
  const data = new Uint8ClampedArray(size * size * 4);

  for (let index = 0; index < data.length; index += 4) {
    data.set([255, 0, 0, 255], index);
  }
  data[3] = 0;

  return encodePngDataUrl({ data, height: size, width: size });
};

const createPhotoEditor = (size = 100) => {
  const editor = new Editor();
  editor.getState().loadNodes([
    {
      baseHeight: size,
      baseWidth: size,
      baseX: 0,
      baseY: 0,
      height: size,
      id: "photo",
      mimeType: "image/png",
      name: "Photo",
      opacity: 1,
      parentId: "root",
      src: createPhotoSrc(size),
      transform: IDENTITY,
      type: "image",
      visible: true,
      width: size,
    },
  ] as never);
  editor.selection.select("photo");
  return editor;
};

const paint = async (
  editor: Editor,
  color: string,
  points: { x: number; y: number }[],
  opacity = 1
) => {
  editor.tools.setActive("brush");
  editor.tools.setBrushSettings({
    color,
    flow: 1,
    hardness: 1,
    opacity,
    size: 10,
    smoothing: 0,
    spacing: 0.1,
  });
  await stroke(editor, points);
};

const stroke = async (editor: Editor, points: { x: number; y: number }[]) => {
  const [first, ...rest] = points;
  const session = editor.tools.current.onNodePointerDown({
    node: editor.nodes.get(editor.nodes.activeLayerId),
    point: first,
  });

  for (const point of rest) {
    session.update({ point });
  }
  await session.complete({ point: points.at(-1) });
};

const savedMask = (editor: Editor) =>
  (
    getSnapshotNodes(parsePunchFile(editor.document.serialize())).find(
      (node) => node.id === "photo"
    ) as any
  ).mask;

const maskValue = (editor: Editor, x: number, y: number) => {
  const plane = editor.appearance.masks.getPixels("photo");
  return plane?.data[
    (y - plane.bounds.y) * plane.bounds.width + x - plane.bounds.x
  ];
};

const maskValueOf = (editor: Editor, nodeId: string, x: number, y: number) => {
  const plane = editor.appearance.masks.getPixels(nodeId);
  return plane?.data[
    (y - plane.bounds.y) * plane.bounds.width + x - plane.bounds.x
  ];
};

const savedAlpha = (src: string, x: number, y: number, width: number) =>
  decodePngDataUrl(src)?.data[(y * width + x) * 4 + 3];

describe("layer mask painting", () => {
  test("white on Hide All reveals the dab and nothing else in the saved PNG", async () => {
    const editor = createPhotoEditor();
    editor.appearance.masks.add("hide");

    await paint(editor, "#FFFFFF", [{ x: 50, y: 50 }]);

    const mask = savedMask(editor);
    expect(mask.bounds).toEqual({ height: 100, width: 100, x: 0, y: 0 });
    expect(savedAlpha(mask.src, 50, 50, 100)).toBe(255);
    expect(savedAlpha(mask.src, 10, 10, 100)).toBe(0);
  });

  test("50% gray paints toward 128 and repeated strokes stay there", async () => {
    const editor = createPhotoEditor();
    editor.appearance.masks.add("hide");

    await paint(editor, "#808080", [{ x: 50, y: 50 }]);
    expect(maskValue(editor, 50, 50)).toBe(128);

    await paint(editor, "#808080", [{ x: 50, y: 50 }]);
    expect(maskValue(editor, 50, 50)).toBe(128);
  });

  test("Opacity caps one stroke however often its dabs overlap", async () => {
    const editor = createPhotoEditor();
    editor.appearance.masks.add("hide");

    await paint(
      editor,
      "#FFFFFF",
      [
        { x: 50, y: 50 },
        { x: 52, y: 50 },
        { x: 50, y: 50 },
      ],
      0.5
    );
    expect(maskValue(editor, 51, 50)).toBe(128);

    await paint(editor, "#FFFFFF", [{ x: 51, y: 50 }], 0.5);
    expect(maskValue(editor, 51, 50)).toBe(192);
  });

  test("undo removes the stroke and its allocation; redo brings both back", async () => {
    const editor = createPhotoEditor();
    editor.appearance.masks.add("hide");
    await paint(editor, "#FFFFFF", [{ x: 50, y: 50 }]);

    editor.history.undo();
    expect(editor.appearance.masks.getPixels("photo")).toBeNull();
    expect(savedMask(editor).src).toBeUndefined();

    editor.history.redo();
    expect(maskValue(editor, 50, 50)).toBe(255);
    expect(savedAlpha(savedMask(editor).src, 50, 50, 100)).toBe(255);
  });

  test("Opacity scales a dab's antialiased edge instead of flattening it", async () => {
    const editor = createPhotoEditor();
    editor.appearance.masks.add("hide");

    await paint(editor, "#FFFFFF", [{ x: 50.25, y: 50.5 }], 0.5);

    expect(maskValue(editor, 50, 50)).toBe(128);
    expect(maskValue(editor, 55, 50)).toBe(32);
  });

  test("brush colors paint their gray whether hex or rgb()", async () => {
    const editor = createPhotoEditor();
    editor.appearance.masks.add("hide");

    await paint(editor, "#fff", [{ x: 20, y: 20 }]);
    await paint(editor, "rgb(128, 128, 128)", [{ x: 50, y: 50 }]);

    expect(maskValue(editor, 20, 20)).toBe(255);
    expect(maskValue(editor, 50, 50)).toBe(128);
  });

  test("a stroke that never reaches the image allocates nothing and adds no undo step", async () => {
    const editor = createPhotoEditor();
    editor.appearance.masks.add("hide");
    const undoSteps = editor.history.getNumUndos();

    await paint(editor, "#FFFFFF", [
      { x: 400, y: 400 },
      { x: 420, y: 400 },
    ]);

    expect(editor.appearance.masks.getPixels("photo")).toBeNull();
    expect(editor.nodes.get("photo").mask.bounds).toEqual({
      height: 0,
      width: 0,
      x: 0,
      y: 0,
    });
    expect(editor.history.getNumUndos()).toBe(undoSteps);
  });

  test("undoing the first stroke hands listeners the painted plane, not a fresh blank one", async () => {
    const editor = createPhotoEditor();
    editor.appearance.masks.add("hide");
    await paint(editor, "#FFFFFF", [{ x: 50, y: 50 }]);
    const painted = editor.appearance.masks.getPixels("photo");
    const seen = new Set<unknown>();
    editor.appearance.masks.subscribePixels(() => {
      seen.add(editor.appearance.masks.getPixels("photo"));
    });

    editor.history.undo();

    expect([...seen].filter(Boolean)).toEqual([painted]);
    expect(editor.appearance.masks.getPixels("photo")).toBeNull();
  });

  test("a cancelled stroke restores the pixels and leaves the saved PNG current", async () => {
    const editor = createPhotoEditor();
    editor.appearance.masks.add("hide");
    await paint(editor, "#FFFFFF", [{ x: 50, y: 50 }]);
    const saved = savedMask(editor).src;
    const plane = editor.appearance.masks.getPixels("photo");
    const edits = editor.maskSurfaces.getEditCount(plane);
    const session = editor.tools.current.onNodePointerDown({
      node: editor.nodes.get("photo"),
      point: { x: 20, y: 20 },
    });

    session.cancel();

    expect(maskValue(editor, 20, 20)).toBe(0);
    expect(editor.maskSurfaces.getEditCount(plane)).toBe(edits);
    expect(savedMask(editor).src).toBe(saved);
  });

  test("undoing a relink brings back the unsaved strokes it resampled", async () => {
    const editor = createPhotoEditor();
    editor.appearance.masks.add("hide");
    await paint(editor, "#FFFFFF", [{ x: 50, y: 50 }]);
    editor.appearance.masks.set({ linked: false });
    editor.nodes.update("photo", (node) => ({
      ...node,
      transform: { ...node.transform, x: 30 },
    }));
    editor.appearance.masks.set({ linked: true });
    expect(maskValue(editor, 20, 50)).toBe(255);

    editor.history.undo();

    expect(editor.nodes.get("photo").mask.linked).toBe(false);
    expect(maskValue(editor, 50, 50)).toBe(255);
    expect(maskValue(editor, 20, 50)).toBe(0);
  });

  test("a deleted layer's plane is released once undo can no longer restore it", async () => {
    const editor = createPhotoEditor();
    editor.appearance.masks.add("hide");
    await paint(editor, "#FFFFFF", [{ x: 50, y: 50 }]);
    const painted = editor.appearance.masks.getPixels("photo");
    const mask = editor.nodes.get("photo").mask;
    editor.nodes.delete("photo");

    editor.history.undo();
    expect(editor.appearance.masks.getPixels("photo")).toBe(painted);
    editor.history.redo();
    editor.history.reset();

    expect(editor.maskSurfaces.get("photo", mask)).not.toBe(painted);
    expect(editor.maskSurfaces.get("photo", mask)?.data[50 * 100 + 50]).toBe(0);
  });

  test("Eraser on a mask paints white", async () => {
    const editor = createPhotoEditor();
    editor.appearance.masks.add("hide");
    editor.tools.setActive("eraser");
    const session = editor.tools.current.onNodePointerDown({
      node: editor.nodes.get("photo"),
      point: { x: 30, y: 30 },
    });
    await session.complete({ point: { x: 30, y: 30 } });

    expect(maskValue(editor, 30, 30)).toBe(255);
  });

  test("a saved mask reopens with its painted pixels", async () => {
    const editor = createPhotoEditor();
    editor.appearance.masks.add("hide");
    await paint(editor, "#FFFFFF", [{ x: 50, y: 50 }]);
    const reopened = new Editor();

    reopened.document.load(editor.document.serialize());

    expect(maskValue(reopened, 50, 50)).toBe(255);
    expect(maskValue(reopened, 10, 10)).toBe(0);
  });
});

test("a shape's first mask stroke allocates its ink plus a 64-unit margin", async () => {
  const editor = new Editor();
  const shape = {
    ...createDefaultShapeNode("ellipse"),
    id: "badge",
    transform: { ...IDENTITY, x: 200, y: 100 },
  };
  editor.getState().loadNodes([shape] as never);
  editor.selection.select("badge");
  editor.appearance.masks.add("hide");
  const bbox = editor.nodes.getGeometry("badge").bbox;
  editor.tools.setActive("brush");
  editor.tools.setBrushSettings({ color: "#FFFFFF", size: 4, smoothing: 0 });

  const session = editor.tools.current.onNodePointerDown({
    node: editor.nodes.get("badge"),
    point: { x: 200 + bbox.minX + 1, y: 100 + bbox.minY + 1 },
  });
  await session.complete({
    point: { x: 200 + bbox.minX + 1, y: 100 + bbox.minY + 1 },
  });

  const plane = editor.appearance.masks.getPixels("badge");
  expect(plane?.bounds).toEqual({
    height: Math.ceil(bbox.maxY) - Math.floor(bbox.minY) + 128,
    width: Math.ceil(bbox.maxX) - Math.floor(bbox.minX) + 128,
    x: Math.floor(bbox.minX) - 64,
    y: Math.floor(bbox.minY) - 64,
  });
  expect(
    plane?.data[
      (Math.floor(bbox.minY) + 1 - plane.bounds.y) * plane.bounds.width +
        Math.floor(bbox.minX) +
        1 -
        plane.bounds.x
    ]
  ).toBe(255);
});

describe("copies keep unsaved mask strokes", () => {
  test("painting a duplicate's mask survives a native save without changing the original", async () => {
    const editor = createPhotoEditor();
    editor.appearance.masks.add("transparency");
    editor.nodes.duplicateForDrag("photo");
    const [copyId] = editor.selection.ids;
    editor.appearance.masks.edit("mask", copyId);
    await paint(editor, "#000000", [{ x: 50, y: 50 }]);
    expect(maskValueOf(editor, copyId, 50, 50)).toBe(0);

    const reopened = new Editor();
    await reopened.document.design.load(
      await editor.document.design.save("Copy")
    );

    expect(maskValueOf(reopened, "photo", 50, 50)).toBe(255);
    expect(maskValueOf(reopened, copyId, 50, 50)).toBe(0);
  });

  test("a duplicate paints with the strokes and keeps its own pixels", async () => {
    const editor = createPhotoEditor();
    editor.appearance.masks.add("hide");
    await paint(editor, "#FFFFFF", [{ x: 50, y: 50 }]);

    editor.nodes.duplicate("photo");
    const [copyId] = editor.selection.ids;
    editor.appearance.masks.edit("mask", "photo");
    await paint(editor, "#FFFFFF", [{ x: 20, y: 20 }]);

    expect(copyId).not.toBe("photo");
    expect(maskValueOf(editor, copyId, 50, 50)).toBe(255);
    expect(maskValueOf(editor, copyId, 20, 20)).toBe(0);
    expect(maskValueOf(editor, "photo", 20, 20)).toBe(255);
  });

  test("copy and paste carry the strokes through the clipboard", async () => {
    const editor = createPhotoEditor();
    editor.appearance.masks.add("hide");
    await paint(editor, "#FFFFFF", [{ x: 50, y: 50 }]);
    const content = editor.document.clipboard.copy();
    const target = new Editor();

    target.document.clipboard.paste(content);

    const [pastedId] = target.selection.ids;
    expect(maskValueOf(target, pastedId, 50, 50)).toBe(255);
    expect(maskValueOf(target, pastedId, 10, 10)).toBe(0);
  });
});

test("a vector drawing child paths takes mask strokes and has thumbnails", async () => {
  const corner = (x: number, y: number) => ({
    handleIn: { x: 0, y: 0 },
    handleOut: { x: 0, y: 0 },
    point: { x, y },
    pointType: "corner",
  });
  const triangle = (id: string, x: number) => ({
    appearance: createSolidAppearance({
      fill: "#ffffff",
      stroke: "#000000",
      strokeWidth: 3,
    }),
    closed: true,
    fillRule: "nonzero",
    id,
    parentId: "badge",
    segments: [corner(0, 0), corner(120, 0), corner(120, 80)],
    transform: { ...IDENTITY, x, y: 180 },
    type: "path",
    visible: true,
  });
  const editor = new Editor();
  editor.getState().loadNodes([
    {
      id: "badge",
      name: "Badge",
      parentId: "root",
      transform: IDENTITY,
      type: "vector",
      visible: true,
    },
    triangle("left", 180),
    triangle("right", 380),
  ] as never);
  editor.selection.select("badge");
  editor.appearance.masks.add("hide");
  editor.tools.setActive("brush");
  editor.tools.setBrushSettings({ color: "#FFFFFF", size: 4, smoothing: 0 });

  await stroke(editor, [{ x: 200, y: 185 }]);

  expect(editor.appearance.masks.getPixels("badge")?.bounds).toEqual({
    height: 212,
    width: 452,
    x: 114,
    y: 114,
  });
  expect(maskValueOf(editor, "badge", 200, 185)).toBe(255);
  expect(editor.document.getLayerThumbnail("badge", "mask")?.frame).toEqual({
    height: 83,
    width: 323,
    x: 178.5,
    y: 178.5,
  });
  expect(editor.document.getLayerThumbnail("badge", "content")?.frame).toEqual({
    height: 84,
    width: 324,
    x: 178,
    y: 178,
  });
});

describe("baking masks into image pixels", () => {
  test("Apply multiplies the image's alpha by the mask and removes it", () => {
    const editor = createPhotoEditor(4);
    editor.appearance.masks.add({
      coverage: {
        data: new Uint8ClampedArray([255, 255, 255, 255]),
        height: 2,
        matrix: { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 },
        width: 2,
      },
    });
    const before = editor.nodes.get("photo").src;

    expect(editor.appearance.masks.apply()).toBe(true);

    const { mask, src } = editor.nodes.get("photo");
    expect(mask).toBeNull();
    expect(savedAlpha(src, 1, 1, 4)).toBe(255);
    expect(savedAlpha(src, 3, 3, 4)).toBe(0);

    editor.history.undo();
    expect(editor.nodes.get("photo").src).toBe(before);
    expect(editor.nodes.get("photo").mask.outside).toBe(0);
  });

  test("From Transparency moves alpha into the mask and keeps hidden color", () => {
    const editor = createPhotoEditor(4);

    expect(editor.appearance.masks.add("transparency")).toBe(true);

    const pixels = decodePngDataUrl(editor.nodes.get("photo").src);
    expect(Array.from(pixels?.data.slice(0, 4) ?? [])).toEqual([
      255, 0, 0, 255,
    ]);
    expect(maskValue(editor, 0, 0)).toBe(0);
    expect(maskValue(editor, 1, 0)).toBe(255);
  });
});

describe("images the editor must decode first", () => {
  const createJpegEditor = () => {
    const editor = new Editor();
    editor.getState().loadNodes([
      {
        height: 2,
        id: "photo",
        mimeType: "image/jpeg",
        name: "Photo",
        opacity: 1,
        parentId: "root",
        src: "data:image/jpeg;base64,/9j/",
        transform: IDENTITY,
        type: "image",
        visible: true,
        width: 2,
      },
    ] as never);
    editor.selection.select("photo");
    editor.appearance.masks.add({
      coverage: {
        data: new Uint8ClampedArray([255, 0, 255, 0]),
        height: 2,
        matrix: { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 },
        width: 2,
      },
    });
    return editor;
  };

  // The browser's decoder, standing in for a 2 × 2 opaque white JPEG.
  const withBrowserDecoder = async (run: () => Promise<void>) => {
    const globals = globalThis as Record<string, unknown>;
    const saved = [globals.createImageBitmap, globals.OffscreenCanvas];
    globals.createImageBitmap = async () => ({
      close: () => undefined,
      height: 2,
      width: 2,
    });
    globals.OffscreenCanvas = class {
      getContext() {
        return {
          drawImage: () => undefined,
          getImageData: () => ({ data: new Uint8ClampedArray(16).fill(255) }),
        };
      }
    };

    try {
      await run();
    } finally {
      [globals.createImageBitmap, globals.OffscreenCanvas] = saved;
    }
  };

  test("Apply decodes a JPEG with no resident pixels and bakes the mask", async () => {
    const editor = createJpegEditor();

    await withBrowserDecoder(async () => {
      expect(await editor.appearance.masks.apply()).toBe(true);
    });

    const { mask, mimeType, src } = editor.nodes.get("photo");
    expect(mask).toBeNull();
    expect(mimeType).toBe("image/png");
    expect(savedAlpha(src, 0, 0, 2)).toBe(255);
    expect(savedAlpha(src, 1, 0, 2)).toBe(0);
  });

  test("From Transparency keeps hidden color in a PNG served from a host", async () => {
    const png = Buffer.from(createPhotoSrc(4).split(",")[1], "base64");
    const server = serve({
      fetch: () =>
        new Response(png, { headers: { "content-type": "image/png" } }),
      port: 0,
    });
    const editor = new Editor();
    editor.getState().loadNodes([
      {
        ...createPhotoEditor(4).nodes.get("photo"),
        src: `http://localhost:${server.port}/photo.png`,
      },
    ] as never);
    editor.selection.select("photo");

    try {
      expect(await editor.appearance.masks.add("transparency")).toBe(true);
    } finally {
      server.stop();
    }

    const pixels = decodePngDataUrl(editor.nodes.get("photo").src);
    expect(Array.from(pixels?.data.slice(0, 4) ?? [])).toEqual([
      255, 0, 0, 255,
    ]);
    expect(maskValue(editor, 0, 0)).toBe(0);
    expect(maskValue(editor, 1, 0)).toBe(255);
  });

  test("Apply leaves the mask when the image cannot be decoded", async () => {
    const editor = createJpegEditor();

    expect(await editor.appearance.masks.apply()).toBe(false);

    expect(editor.nodes.get("photo").mask.outside).toBe(0);
  });

  test("relinking a mask whose pixels cannot be decoded keeps it in place", () => {
    const editor = new Editor();
    editor.getState().loadNodes([
      {
        ...createPhotoEditor(10).nodes.get("photo"),
        mask: {
          assetId: null,
          bounds: { height: 4, width: 4, x: 0, y: 0 },
          density: 1,
          enabled: true,
          feather: 0,
          linked: false,
          outside: 0,
          placement: [1, 0, 0, 1, 5, 5],
          src: "https://example.test/mask.png",
        },
      },
    ] as never);
    editor.selection.select("photo");

    editor.appearance.masks.set({ linked: true });

    expect(editor.nodes.get("photo").mask).toMatchObject({
      linked: false,
      placement: [1, 0, 0, 1, 5, 5],
    });
  });
});

describe("linked image masks follow the image's plane", () => {
  test("crop moves painted mask pixels with the content", async () => {
    const editor = createPhotoEditor();
    editor.appearance.masks.add("hide");
    await paint(editor, "#FFFFFF", [{ x: 50, y: 50 }]);

    editor.raster.startCrop("photo");
    editor.raster.updateCrop({ height: 60, width: 60, x: 30, y: 20 });
    editor.raster.commitCrop();

    const mask = savedMask(editor);
    expect(mask.bounds).toEqual({ height: 100, width: 100, x: -30, y: -20 });
    expect(savedAlpha(mask.src, 50, 50, 100)).toBe(255);
    expect(maskValue(editor, 20, 30)).toBe(255);

    editor.history.undo();
    expect(maskValue(editor, 50, 50)).toBe(255);
  });

  test("resize resamples the mask with the pixels", async () => {
    const editor = new Editor({
      rasterSurface: {
        resampleSurface: async () => ({
          redo: () => undefined,
          undo: () => undefined,
        }),
        resolveSurface: () => null,
      },
    });
    editor
      .getState()
      .loadNodes([
        { ...createPhotoEditor(10).nodes.get("photo"), id: "photo" },
      ] as never);
    editor.selection.select("photo");
    editor.appearance.masks.add({
      coverage: {
        data: new Uint8ClampedArray([255, 255, 255, 255]),
        height: 2,
        matrix: { a: 1, b: 0, c: 0, d: 1, e: 4, f: 4 },
        width: 2,
      },
    });

    expect(await editor.raster.resize("photo", { width: 20 })).toBe(true);

    expect(editor.appearance.masks.getPixels("photo")?.bounds).toEqual({
      height: 4,
      width: 4,
      x: 8,
      y: 8,
    });
    expect(maskValue(editor, 9, 9)).toBe(255);
  });
});
