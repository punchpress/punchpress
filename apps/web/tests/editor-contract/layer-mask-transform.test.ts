import { describe, expect, test } from "bun:test";
import {
  createDefaultShapeNode,
  Editor,
  getCompositePlan,
} from "@punchpress/engine";
import { encodePngDataUrl } from "../../../../packages/engine/src/appearance/masks/mask-png";

const IDENTITY = { rotation: 0, scaleX: 1, scaleY: 1, x: 0, y: 0 };

const corner = (x: number, y: number) => ({
  handleIn: { x: 0, y: 0 },
  handleOut: { x: 0, y: 0 },
  point: { x, y },
  pointType: "corner",
});

// A vector mask whose one contour is the polygon through `points`.
const vectorMask = (points: [number, number][], extra = {}) => ({
  contours: [{ closed: true, segments: points.map(([x, y]) => corner(x, y)) }],
  density: 1,
  enabled: true,
  feather: 0,
  fillRule: "nonzero",
  invert: false,
  linked: true,
  placement: null,
  ...extra,
});

const points = (editor: Editor, nodeId: string) =>
  editor.nodes
    .get(nodeId)
    .vectorMask.contours[0].segments.map(({ point }) => [
      Math.round(point.x * 1000) / 1000,
      Math.round(point.y * 1000) / 1000,
    ]);

const image = (id: string, parentId: string, x: number, extra = {}) => ({
  baseHeight: 10,
  baseWidth: 10,
  baseX: 0,
  baseY: 0,
  height: 10,
  id,
  mimeType: "image/png",
  name: id,
  opacity: 1,
  parentId,
  src: encodePngDataUrl({
    data: new Uint8ClampedArray(400).fill(255),
    height: 10,
    width: 10,
  }),
  transform: { ...IDENTITY, x, y: 0 },
  type: "image",
  visible: true,
  width: 10,
  ...extra,
});

// Group "art" spans (0, 0)–(30, 10): images at x 0 and 20.
const createGroupEditor = (groupExtra = {}, childExtra = {}) => {
  const editor = new Editor();
  editor.getState().loadNodes([
    {
      id: "art",
      name: "Art",
      opacity: 1,
      parentId: "root",
      transform: IDENTITY,
      type: "group",
      visible: true,
      ...groupExtra,
    },
    image("left", "art", 0, childExtra),
    image("right", "art", 20),
  ] as never);
  editor.selection.select("art");
  return editor;
};

const square = [
  [0, 0],
  [10, 0],
  [10, 10],
  [0, 10],
] as [number, number][];

describe("group masks follow the group", () => {
  test("moving a group carries its linked masks, pixels included", () => {
    const editor = createGroupEditor({ vectorMask: vectorMask(square) });
    editor.appearance.masks.add({
      coverage: {
        data: new Uint8ClampedArray([255]),
        height: 1,
        matrix: { a: 1, b: 0, c: 0, d: 1, e: 2, f: 3 },
        width: 1,
      },
    });

    editor.selection.transform.moveBy({ x: 10, y: 5 });

    expect(points(editor, "art")).toEqual([
      [10, 5],
      [20, 5],
      [20, 15],
      [10, 15],
    ]);
    expect(editor.appearance.masks.getPixels("art")).toEqual({
      bounds: { height: 1, width: 1, x: 12, y: 8 },
      data: new Uint8ClampedArray([255]),
    });

    editor.history.undo();
    expect(points(editor, "art")[0]).toEqual([0, 0]);
    expect(editor.appearance.masks.getPixels("art")?.bounds).toEqual({
      height: 1,
      width: 1,
      x: 2,
      y: 3,
    });
  });

  test("a dragged group's own unlinked mask stays; its children's move along", () => {
    const placement = [1, 0, 0, 1, 0, 0];
    const editor = createGroupEditor(
      { vectorMask: vectorMask(square, { linked: false, placement }) },
      { vectorMask: vectorMask(square, { linked: false, placement }) }
    );
    const drag = editor.selection.transform.beginDrag({ nodeIds: ["art"] });

    editor.selection.transform.updateDrag(drag, { offset: { x: 7, y: 0 } });
    editor.selection.transform.endDrag(drag);

    expect(editor.nodes.get("art").vectorMask.placement).toEqual(placement);
    expect(editor.nodes.get("left").vectorMask.placement).toEqual([
      1, 0, 0, 1, 7, 0,
    ]);
    expect(editor.nodes.get("left").transform.x).toBe(7);
  });

  test("rotating a group turns its linked mask about the selection center", () => {
    const editor = createGroupEditor({ vectorMask: vectorMask(square) });

    editor.selection.transform.rotateBy({ deltaRotation: 90 });

    // 90° about (15, 5).
    expect(points(editor, "art")).toEqual([
      [20, -10],
      [20, 0],
      [10, 0],
      [10, -10],
    ]);
  });

  test("flipping a group mirrors its linked mask across the selection center", () => {
    const editor = createGroupEditor({ vectorMask: vectorMask(square) });

    editor.selection.transform.flip("horizontal");

    expect(points(editor, "art")).toEqual([
      [30, 0],
      [20, 0],
      [20, 10],
      [30, 10],
    ]);
  });

  test("resizing a group scales its linked mask about the anchor", () => {
    const editor = createGroupEditor({ vectorMask: vectorMask(square) });

    editor.selection.transform.resizeFromCorner({ corner: "se", scale: 2 });

    expect(points(editor, "art")).toEqual([
      [0, 0],
      [20, 0],
      [20, 20],
      [0, 20],
    ]);
  });
});

describe("resizes scale linked masks with the content", () => {
  test("a shape's linked mask stretches with its width and height", () => {
    const editor = new Editor();
    editor.getState().loadNodes([
      {
        ...createDefaultShapeNode("ellipse"),
        height: 40,
        id: "badge",
        transform: IDENTITY,
        vectorMask: vectorMask([
          [-20, -20],
          [20, -20],
          [20, 20],
        ]),
        width: 40,
      },
    ] as never);
    editor.selection.select("badge");

    editor.selection.transform.resizeFromCorner({ corner: "se", scale: 1.5 });

    expect(editor.nodes.get("badge").width).toBe(60);
    expect(points(editor, "badge")).toEqual([
      [-30, -30],
      [30, -30],
      [30, 30],
    ]);
  });

  test("a shape's resize preview stretches its linked mask as commit will", () => {
    const editor = new Editor();
    editor.getState().loadNodes([
      {
        ...createDefaultShapeNode("ellipse"),
        height: 40,
        id: "badge",
        transform: IDENTITY,
        vectorMask: vectorMask([
          [-20, -20],
          [20, -20],
          [20, 20],
        ]),
        width: 40,
      },
    ] as never);
    editor.selection.select("badge");
    const session = editor.selection.transform.beginResize({
      anchorCanvas: { x: -20, y: -20 },
      handle: "se",
      nodeId: "badge",
      pointerCanvas: { x: 20, y: 20 },
    });
    editor.selection.transform.updateResize(session, {
      pointCanvas: { x: 60, y: 20 },
      preview: true,
    });

    const plan = getCompositePlan(editor, "badge", {
      nodeId: "badge",
      nodeUpdate: editor.selection.preview.drag?.resize?.nodeUpdate,
    });
    const node = plan?.unit.kind === "node" ? plan.unit.node : null;
    const matrix = node?.vectorMaskMatrix;
    const corner = matrix && {
      x: matrix.a * 20 + matrix.c * 20 + matrix.e,
      y: matrix.b * 20 + matrix.d * 20 + matrix.f,
    };

    expect(corner).toEqual({ x: 60, y: 20 });
  });

  test("a group resize scales each child's linked pixel mask in its own space", () => {
    const editor = createGroupEditor();
    editor.appearance.masks.add(
      {
        coverage: {
          data: new Uint8ClampedArray([255, 255, 255, 255]),
          height: 2,
          matrix: { a: 1, b: 0, c: 0, d: 1, e: 2, f: 2 },
          width: 2,
        },
      },
      "left"
    );
    editor.selection.select("art");

    editor.selection.transform.resizeFromCorner({ corner: "se", scale: 2 });

    expect(editor.nodes.get("left").baseWidth).toBe(20);
    expect(editor.appearance.masks.getPixels("left")?.bounds).toEqual({
      height: 4,
      width: 4,
      x: 4,
      y: 4,
    });
  });

  test("crop shifts a linked vector mask with the image's content", () => {
    const editor = new Editor();
    editor
      .getState()
      .loadNodes([
        image("photo", "root", 0, { vectorMask: vectorMask(square) }),
      ] as never);
    editor.selection.select("photo");

    editor.raster.startCrop("photo");
    editor.raster.updateCrop({ height: 6, width: 6, x: 3, y: 2 });
    editor.raster.commitCrop();

    expect(points(editor, "photo")[0]).toEqual([-3, -2]);
  });

  test("Image > Crop to a selection shifts a linked vector mask too", () => {
    const editor = new Editor({
      rasterSurface: { resolveSurface: () => null },
    });
    editor
      .getState()
      .loadNodes([
        image("photo", "root", 0, { vectorMask: vectorMask(square) }),
      ] as never);
    editor.selection.select("photo");

    editor.pixelSelection.selectRect({ height: 6, width: 6, x: 3, y: 2 });
    editor.pixelSelection.crop();

    expect(points(editor, "photo")[0]).toEqual([-3, -2]);
  });
});

describe("moving an unlinked mask alone", () => {
  const createUnlinkedEditor = () => {
    const editor = new Editor();
    editor.getState().loadNodes([
      image("photo", "root", 0, {
        vectorMask: vectorMask(square, {
          linked: false,
          placement: [1, 0, 0, 1, 0, 0],
        }),
      }),
    ] as never);
    editor.selection.select("photo");
    editor.appearance.masks.edit("vectorMask");
    return editor;
  };

  test("dragging with the mask targeted moves the mask, not the layer", () => {
    const editor = createUnlinkedEditor();
    const drag = editor.selection.transform.beginDrag({ nodeIds: ["photo"] });

    editor.selection.transform.updateDrag(drag, { offset: { x: 4, y: 6 } });
    editor.selection.transform.endDrag(drag);

    expect(editor.nodes.get("photo").transform.x).toBe(0);
    expect(editor.nodes.get("photo").vectorMask.placement).toEqual([
      1, 0, 0, 1, 4, 6,
    ]);

    editor.history.undo();
    expect(editor.nodes.get("photo").vectorMask.placement).toEqual([
      1, 0, 0, 1, 0, 0,
    ]);
  });

  test("nudging with the mask targeted moves the mask", () => {
    const editor = createUnlinkedEditor();

    editor.selection.transform.moveBy({ x: 1, y: 0 });

    expect(editor.nodes.get("photo").transform.x).toBe(0);
    expect(editor.nodes.get("photo").vectorMask.placement).toEqual([
      1, 0, 0, 1, 1, 0,
    ]);
  });

  test("moveMask refuses a linked mask", () => {
    const editor = new Editor();
    editor
      .getState()
      .loadNodes([
        image("photo", "root", 0, { vectorMask: vectorMask(square) }),
      ] as never);

    expect(editor.appearance.masks.move({ x: 1, y: 0 }, "photo")).toBe(false);
    expect(points(editor, "photo")[0]).toEqual([0, 0]);
  });
});
