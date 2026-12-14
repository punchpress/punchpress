import { describe, expect, test } from "bun:test";
import { createSolidAppearance, Editor } from "@punchpress/engine";
import { createPunchFileFromNodes } from "@punchpress/punch-schema";

// A 1000×40 bar turned upright around (1000, 1000). Its outline spans
// x 980–1020 and y 500–1500; its unrotated box spans x 500–1500, y 980–1020.
const BAR = {
  appearance: createSolidAppearance({ fill: "#000000" }),
  cornerRadius: 0,
  height: 40,
  id: "bar",
  opacity: 1,
  parentId: "root",
  shape: "polygon",
  transform: { rotation: 90, scaleX: 1, scaleY: 1, x: 1000, y: 1000 },
  type: "shape",
  visible: true,
  width: 1000,
};

const loadBar = (nodes: object[] = [BAR]) => {
  const editor = new Editor();
  editor.document.load(createPunchFileFromNodes(nodes as never));
  return editor;
};

const marquee = (minX: number, minY: number, maxX: number, maxY: number) => ({
  height: maxY - minY,
  maxX,
  maxY,
  minX,
  minY,
  width: maxX - minX,
});

describe("marquee selection of rotated layers", () => {
  test("a marquee around the rotated outline selects the layer", () => {
    const editor = loadBar();

    expect(
      editor.selection.getNodeIdsInMarquee(marquee(900, 400, 1100, 1600))
    ).toEqual(["bar"]);
  });

  test("a marquee around only the unrotated box does not select it", () => {
    const editor = loadBar();

    expect(
      editor.selection.getNodeIdsInMarquee(marquee(400, 900, 1600, 1100))
    ).toEqual([]);
  });

  test("the Node tool marquee touches only the rotated outline", () => {
    const editor = loadBar();

    // Crosses the unrotated box but misses the upright bar.
    expect(
      editor.selection.getCurveNodeIdsTouchingMarquee(
        marquee(1200, 990, 1400, 1010)
      )
    ).toEqual([]);
    // Crosses the bar itself.
    expect(
      editor.selection.getCurveNodeIdsTouchingMarquee(
        marquee(900, 1200, 1100, 1300)
      )
    ).toEqual(["bar"]);
  });

  test("a group's selection bounds cover its rotated layers", () => {
    const editor = loadBar([
      {
        id: "group",
        name: "Group",
        parentId: "root",
        transform: { rotation: 0, scaleX: 1, scaleY: 1, x: 0, y: 0 },
        type: "group",
        visible: true,
      },
      { ...BAR, parentId: "group" },
    ]);

    expect(editor.selection.getBounds(["group"])).toMatchObject({
      maxY: 1500,
      minY: 500,
    });
  });
});
