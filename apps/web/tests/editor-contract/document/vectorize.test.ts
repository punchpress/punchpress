import { expect, test } from "bun:test";
import {
  createDefaultImageNode,
  createDefaultShapeNode,
  Editor,
} from "@punchpress/engine";

type Drawing = Parameters<
  Editor["document"]["images"]["applyVectorization"]
>[1];
const drawing: Drawing = {
  width: 100,
  height: 80,
  layers: [
    {
      color: "#006040",
      loops: [
        [
          [10, 10],
          [20, 10],
          [70, 10],
          [70, 70],
          [10, 70],
          [10, 10],
        ],
      ],
    },
    {
      color: "#ffeeaa",
      loops: [
        [
          [10, 10],
          [70, 10],
          [70, 70],
          [10, 70],
          [10, 10],
        ],
        [
          [20, 20],
          [20, 60],
          [60, 60],
          [60, 20],
          [45, 18, 24, 18, 20, 20],
        ],
      ],
      opacity: 0.7,
    },
  ],
};

const setup = () => {
  const editor = new Editor();
  const image = createDefaultImageNode({
    width: 200,
    height: 160,
    name: "Patch",
    src: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=",
  });
  image.transform = { x: 120, y: 70, scaleX: 1.5, scaleY: 1, rotation: 90 };
  image.opacity = 0.8;
  const upper = createDefaultShapeNode();
  editor.getState().loadNodes([image, upper]);
  editor.selection.select(image.id);
  editor.history.reset();
  return { editor, image, upper };
};

test("a vector group stays registered to a rotated image, respects stacking, and undoes in one step", () => {
  const { editor, image, upper } = setup();
  expect(editor.document.images.canReplace(image.id)).toBe(true);
  expect(editor.document.images.applyVectorization(image.id, drawing)).toBe(
    true
  );
  const [group] = editor.selection.ids;
  expect(editor.nodes.getChildIds("root")).toEqual([image.id, group, upper.id]);
  expect(editor.nodes.get(image.id)?.visible).toBe(false);
  expect(editor.nodes.get(group)).toMatchObject({
    opacity: 0.8,
    type: "group",
  });
  const [base, top] = editor.nodes.getChildIds(group);
  expect(editor.nodes.get(base)).toMatchObject({
    type: "shape",
    shape: "polygon",
    width: 60,
    height: 60,
    transform: { x: 220, y: 120, rotation: 90, scaleX: 3, scaleY: 2 },
  });
  const path = editor.nodes.get(top);
  if (path?.type !== "path") throw new Error("Expected a compound path");
  expect(path.opacity).toBe(0.7);
  expect(path.fillRule).toBe("nonzero");
  expect(path.contours).toHaveLength(2);
  expect(path.contours[1].segments).toHaveLength(4);
  expect(path.contours[1].segments[0].handleIn).toEqual({ x: 4, y: -2 });
  expect(editor.history.undo()).toBe(true);
  expect(editor.nodes.all).toHaveLength(2);
  expect(editor.nodes.get(image.id)?.visible).toBe(true);
  expect(editor.history.redo()).toBe(true);
  expect(editor.nodes.getChildIds(group)).toEqual([base, top]);
});

test("a native save and reopen keeps the original bitmap and editable paint", async () => {
  const { editor, image } = setup();
  expect(editor.document.images.applyVectorization(image.id, drawing)).toBe(
    true
  );
  const [group] = editor.selection.ids;
  const reopened = new Editor();
  await reopened.document.design.load(
    await editor.document.design.save("Inks")
  );
  const [, path] = reopened.nodes.getChildIds(group);
  expect(reopened.nodes.get(image.id)).toMatchObject({
    type: "image",
    visible: false,
  });
  expect(reopened.nodes.get(path)).toMatchObject({
    type: "path",
    appearance: { fills: [{ paint: { color: "#ffeeaa" } }] },
  });
});

test("invalid or empty traces and locked sources leave the artwork untouched", () => {
  const { editor, image } = setup();
  expect(
    editor.document.images.applyVectorization(image.id, {
      ...drawing,
      layers: [],
    })
  ).toBe(false);
  expect(
    editor.document.images.applyVectorization(image.id, {
      ...drawing,
      layers: [...drawing.layers, { color: "no", loops: [] }],
    })
  ).toBe(false);
  expect(editor.nodes.all).toHaveLength(2);
  expect(editor.nodes.get(image.id)?.visible).toBe(true);
  editor.nodes.updateMany([image.id], (node) => ({ ...node, locked: true }));
  expect(editor.document.images.canReplace(image.id)).toBe(false);
  expect(editor.document.images.applyVectorization(image.id, drawing)).toBe(
    false
  );
});

test("ink batches merge separated details without crossing intervening paint or changing source loops", () => {
  const { editor, image } = setup();
  const mark = (x: number, color: string): Drawing["layers"][number] => ({
    color,
    loops: [
      [
        [x, 0],
        [x + 8, 8],
        [x, 8],
        [x, 0],
      ],
    ],
  });
  const first = mark(0, "#ff0000");
  const layers = [
    first,
    mark(16, "#00ff00"),
    mark(32, "#ff0000"),
    mark(18, "#ff0000"),
  ];
  expect(
    editor.document.images.applyVectorization(image.id, { ...drawing, layers })
  ).toBe(true);
  const ids = editor.nodes.getChildIds(editor.selection.ids[0]);
  expect(ids).toHaveLength(3);
  const batch = editor.nodes.get(ids[0]);
  if (batch?.type !== "path") throw new Error("Expected a compound path");
  expect(batch.contours).toHaveLength(2);
  expect(first.loops).toHaveLength(1);
  expect(editor.nodes.get(ids[1])).toMatchObject({
    appearance: { fills: [{ paint: { color: "#00ff00" } }] },
  });
  expect(editor.nodes.get(ids[2])).toMatchObject({
    appearance: { fills: [{ paint: { color: "#ff0000" } }] },
  });
});

test("an exact ellipse becomes a shape while an irregular highlight keeps its handles", () => {
  const { editor, image } = setup();
  const k = 5.522847498307936;
  const oval = (offset: number): Drawing["layers"][number] => ({
    color: "#221100",
    loops: [
      [
        [20, 10],
        [20, 10 + k, 10 + k, 20, 10, 20],
        [10 - k, 20, 0, 10 + k, 0, 10],
        [0, 10 - k, 10 - k, 0, 10, 0],
        [10 + k, 0, 20 + offset, 10 - k, 20, 10],
      ],
    ],
  });
  expect(
    editor.document.images.applyVectorization(image.id, {
      ...drawing,
      layers: [oval(0), oval(1)],
    })
  ).toBe(true);
  const ids = editor.nodes.getChildIds(editor.selection.ids[0]);
  expect(editor.nodes.get(ids[0])).toMatchObject({
    type: "shape",
    shape: "ellipse",
    width: 20,
    height: 20,
  });
  expect(editor.nodes.get(ids[1])).toMatchObject({ type: "path" });
});

test("a linear ramp stays in the source frame when the path is inset", () => {
  const { editor, image } = setup();
  const layer: Drawing["layers"][number] = {
    ...drawing.layers[0],
    gradient: {
      kind: "linear",
      x1: 10,
      y1: 40,
      x2: 70,
      y2: 40,
      stops: [
        { offset: 0, color: "#ff0000" },
        { offset: 1, color: "#0000ff" },
      ],
    },
  };
  expect(
    editor.document.images.applyVectorization(image.id, {
      ...drawing,
      layers: [layer],
    })
  ).toBe(true);
  const [id] = editor.nodes.getChildIds(editor.selection.ids[0]);
  expect(editor.nodes.get(id)).toMatchObject({
    type: "path",
    appearance: {
      fills: [
        {
          paint: {
            kind: "linear-gradient",
            start: { x: 0, y: 0.5 },
            end: { x: 1, y: 0.5 },
          },
        },
      ],
    },
  });
});

test("editing an ink beyond the first twelve changes all of its overlapping paths", () => {
  const { editor, image } = setup();
  const layers = Array.from({ length: 14 }, (_, i) => ({
    ...drawing.layers[0],
    color: `#3344${i.toString(16).padStart(2, "0")}`,
  }));
  layers.push(layers[13]);
  expect(
    editor.document.images.applyVectorization(image.id, { ...drawing, layers })
  ).toBe(true);
  const colors = editor.selection.colors.list();
  expect(colors).toHaveLength(14);
  expect(colors[13].usageCount).toBe(2);
  expect(editor.selection.colors.set(colors[13].id, "#ff0099")).toBe(true);
  expect(editor.selection.colors.list()[13]).toMatchObject({
    value: "#ff0099",
    usageCount: 2,
  });
});
