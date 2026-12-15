import { expect, test } from "bun:test";
import { Editor, createDefaultShapeNode } from "@punchpress/engine";
const setup = () => {
  const editor = new Editor();
  editor.getState().loadNodes(
    ["base", "art", "hidden"].map((id) => ({
      ...createDefaultShapeNode(),
      id,
      visible: id !== "hidden",
    }))
  );
  editor.selection.select("art");
  return editor;
};
test("solo restores the exact hidden rows and undo returns to solo", () => {
  const editor = setup();
  const visible = () =>
    editor.nodes.all.filter((node) => node.visible).map((node) => node.id);
  editor.nodes.solo("art");
  expect(visible()).toEqual(["art"]);
  editor.nodes.solo("art");
  expect(visible()).toEqual(["base", "art"]);
  editor.history.undo();
  expect(visible()).toEqual(["art"]);
});
test("blend and mask transfer preserve separate undo steps and editable output", async () => {
  const editor = setup();
  editor.nodes.setBlend("multiply");
  await editor.appearance.masks.add("hide", "art");
  expect(editor.appearance.masks.transfer("art", "base", "mask", false)).toBe(
    true
  );
  expect(editor.appearance.masks.getLayerState("art")?.mask).toBeFalsy();
  expect(editor.appearance.masks.getLayerState("base")?.mask).toBeTruthy();
  editor.history.undo();
  expect(editor.appearance.masks.getLayerState("art")?.mask).toBeTruthy();
  expect(editor.appearance.masks.getLayerState("base")?.mask).toBeFalsy();
  const svg = await editor.document.saveSvgAsync();
  expect(svg).toContain("mix-blend-mode:multiply");
  const reopened = new Editor();
  await reopened.document.loadSvg(svg);
  expect(reopened.nodes.get("art")).toMatchObject({
    blendMode: "multiply",
    mask: { outside: 0 },
  });
});
