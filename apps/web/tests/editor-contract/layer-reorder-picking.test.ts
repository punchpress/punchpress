import { expect, test } from "bun:test";
import { createDefaultShapeNode, Editor } from "@punchpress/engine";

const radii: Record<string, number> = { a: 100, b: 100, c: 75, d: 100 };
const stack = Object.keys(radii);
const probe = { x: 60, y: 60 };
const disjointPairs = [
  ["a", "c"],
  ["a", "d"],
  ["b", "d"],
];

for (const pair of disjointPairs) {
  const remaining = stack.filter((id) => !pair.includes(id));
  for (const overId of remaining) {
    test.each(["above", "below"])(
      `moving ${pair.join(" and ")} %s ${overId} keeps picking in sync through Undo and Redo`,
      (side) => {
        const editor = overlappingLayers();
        try {
          checkStack(editor, stack);
          editor.nodes.selectLayerRows(pair.toReversed());
          editor.nodes.moveLayers({
            activeId: pair[1],
            fraction: side === "above" ? 0.1 : 0.9,
            overId,
          });
          const index = remaining.indexOf(overId) + (side === "above" ? 1 : 0);
          const moved = remaining.toSpliced(index, 0, ...pair);
          checkStack(editor, moved);
          editor.history.undo();
          checkStack(editor, stack);
          editor.history.redo();
          checkStack(editor, moved);
        } finally {
          editor.dispose();
        }
      }
    );
  }
}

test("locking layers blocks dragging and lets clicks through until Undo", () => {
  const editor = overlappingLayers();
  try {
    editor.nodes.selectLayerRows(["c", "d"]);
    editor.nodes.lockLayers(editor.selection.ids);
    expect(editor.selection.ids).toEqual([]);
    expect(editor.nodes.isLocked("c")).toBe(true);
    expect(editor.nodes.isLocked("d")).toBe(true);
    expect(editor.selection.getNodeIdAtPoint(probe)).toBe("b");
    const drop = { activeId: "d", overId: "a", fraction: 0.2 };
    expect(editor.nodes.getLayerDrop(drop)).toBeNull();
    editor.history.undo();
    expect(editor.nodes.isLocked("c")).toBe(false);
    expect(editor.nodes.isLocked("d")).toBe(false);
    expect(editor.nodes.getLayerDrop(drop)).not.toBeNull();
    expect(editor.selection.getNodeIdAtPoint(probe)).toBe("d");
  } finally {
    editor.dispose();
  }
});

const overlappingLayers = () => {
  const editor = new Editor();
  const circle = createDefaultShapeNode("ellipse");
  const transform = { ...circle.transform, x: 0, y: 0 };
  editor.getState().loadNodes(
    stack.map((id) => {
      const diameter = 2 * radii[id];
      return { ...circle, id, height: diameter, width: diameter, transform };
    })
  );
  return editor;
};

const checkStack = (editor: Editor, order: string[]) => {
  expect(editor.nodes.getChildIds()).toEqual(order);
  const distance = Math.hypot(probe.x, probe.y);
  const topAtProbe = order.findLast((id) => radii[id] > distance);
  expect(editor.selection.getNodeIdAtPoint(probe)).toBe(topAtProbe);
};
