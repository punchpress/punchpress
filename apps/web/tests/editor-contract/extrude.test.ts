import { expect, test } from "bun:test";
import {
  createDefaultShapeNode,
  Editor,
  getLeafEffectPresentation,
} from "@punchpress/engine";

const setup = () => {
  const editor = new Editor();
  const rect = {
    ...createDefaultShapeNode("polygon"),
    id: "box",
    width: 200,
    height: 100,
  };
  editor.getState().loadNodes([rect] as never);
  editor.selection.set(["box"]);
  return editor;
};

test("extrusion exports continuous side paths without filters, with undo", async () => {
  const e = setup();
  expect(e.appearance.effects.add("extrude")).toBe(true);
  e.appearance.effects.update(0, { x: 450, y: -40, color: "#880044" });
  const svg = (await e.document.export()).split("<metadata>")[0];
  expect(svg).toContain("#880044");
  expect(svg).not.toContain("<filter");
  expect(svg).not.toContain("<image");
  expect(svg.match(/<path/g)?.length).toBeGreaterThan(1);
  e.history.undo();
  expect(e.nodes.get("box").effects[0].x).toBe(8);
  e.history.undo();
  expect(e.nodes.get("box").effects?.length ?? 0).toBe(0);
});

test("the shadow covers the whole extrusion, hidden depth leaves original ink", () => {
  const e = setup();
  e.appearance.effects.add();
  const ink = () =>
    getLeafEffectPresentation(
      e.nodes.get("box"),
      e.nodes.getRenderGeometry("box")
    )?.ink;
  const before = ink();
  e.appearance.effects.add("extrude");
  e.appearance.effects.update(1, { x: -50, y: 20 });
  expect(ink()?.minX).toBe(before.minX - 50);
  expect(ink()?.maxY).toBe(before.maxY + 20);
  e.appearance.effects.update(1, { enabled: false });
  expect(ink()).toEqual(before);
});

test("SVG save and reopen keeps both bands editable", async () => {
  const e = setup();
  e.appearance.effects.add("extrude");
  e.appearance.effects.add("extrude");
  e.appearance.effects.update(1, { x: -40, y: 15, color: "#109988" });
  const reopened = new Editor();
  await reopened.document.loadSvg(await e.document.saveSvgAsync());
  expect(reopened.nodes.get("box").effects).toEqual(e.nodes.get("box").effects);
});
