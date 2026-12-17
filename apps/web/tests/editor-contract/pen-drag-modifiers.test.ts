import { expect, test } from "bun:test";
import { Editor } from "@punchpress/engine";

const place = (editor: Editor, x: number, y: number) => {
  const session = editor.tools.dispatchCanvasPointerDown({ point: { x, y } });
  if (!session) throw new Error("Expected a Pen placement");
  return session;
};

test("Shift constrains Pen handles on the first and next anchors", () => {
  const editor = new Editor();
  editor.tools.setActive("pen");
  for (const x of [220, 420]) {
    const session = place(editor, x, 140);
    const drag = {
      dragDistancePx: Math.hypot(60, 16),
      point: { x: x + 60, y: 156 },
      preserveAspectRatio: true,
    };
    session.update(drag);
    session.complete(drag);
  }
  const path = editor.nodes.get(editor.selection.id);
  if (path?.type !== "path") throw new Error("Missing drawn path");
  expect(path.segments).toHaveLength(2);
  for (const segment of path.segments) {
    expect(segment.handleOut.y).toBe(0);
    expect(segment.handleOut.x).toBeCloseTo(Math.hypot(60, 16), 2);
  }
});

test("releasing Space on an inserted point keeps the moved anchor as its handle origin", () => {
  const editor = new Editor();
  editor.tools.setActive("pen");
  for (const [x, y] of [
    [200, 200],
    [500, 200],
    [500, 400],
    [200, 400],
    [200, 200],
  ]) {
    place(editor, x, y).complete({ dragDistancePx: 0, point: { x, y } });
  }
  const id = editor.selection.id;
  const session = place(editor, 350, 200);
  session.update({ dragDistancePx: 60, point: { x: 410, y: 216 } });
  session.update({
    dragDistancePx: 90,
    point: { x: 435, y: 251 },
    spaceKey: true,
  });
  const preview = editor.nodes.get(id);
  if (preview?.type !== "path") throw new Error("Missing inserted point");
  expect(preview.segments).toHaveLength(5);
  const moved = preview.segments[1].point;
  session.complete({ dragDistancePx: 90, point: { x: 435, y: 251 } });
  const after = editor.nodes.get(id);
  if (after?.type !== "path") throw new Error("Missing path");
  expect(after.segments[1].point).toEqual(moved);
  expect(after.segments[1].handleOut).toEqual({ x: 60, y: 16 });
  editor.history.undo();
  expect(editor.nodes.get(id)?.segments).toHaveLength(4);
});

test("a handle pointing beyond the endpoint keeps the turn in canvas bounds and saved SVG", async () => {
  const editor = new Editor();
  editor.tools.setActive("pen");
  for (const [x, y] of [
    [600, 300],
    [800, 300],
    [800, 500],
  ]) {
    place(editor, x, y).complete({ point: { x, y }, dragDistancePx: 0 });
  }
  place(editor, 600, 500).complete({
    point: { x: 660, y: 500 },
    dragDistancePx: 60,
    preserveAspectRatio: true,
  });
  editor.tools.setActive("pointer");
  const geometry = editor.nodes.getGeometry(editor.nodes.all[0].id);
  const svg = await editor.document.saveSvgAsync();
  expect(geometry?.paths[0]?.d).toContain("C 200 200 -60 200 0 200");
  expect(geometry?.bbox.minX).toBeLessThan(-8);
  expect(svg).toContain("C 200 200 -60 200 0 200");
});
