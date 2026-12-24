import { describe, expect, test } from "bun:test";
import { createSolidAppearance, Editor, importSvg } from "@punchpress/engine";
import paper from "paper/dist/paper-core.js";

const corner = (x: number, y: number) => ({
  handleIn: { x: 0, y: 0 },
  handleOut: { x: 0, y: 0 },
  point: { x, y },
  pointType: "corner" as const,
});

const square = (id: string, x: number) => ({
  appearance: createSolidAppearance({ fill: "#ff0000" }),
  closed: true,
  fillRule: "nonzero" as const,
  id,
  parentId: "vector",
  segments: [corner(0, 0), corner(100, 0), corner(100, 100), corner(0, 100)],
  transform: { rotation: 0, scaleX: 1, scaleY: 1, x, y: 0 },
  type: "path" as const,
  visible: true,
});

const openDrawingScope = () => {
  const scope = new paper.PaperScope();
  scope.setup(new paper.Size(10, 10));
  scope.activate();
  return scope;
};

const drawsIntoItsOwnProject = (scope: paper.PaperScope) =>
  new scope.Path().project === scope.project;

describe("an open path edit keeps drawing on its own canvas", () => {
  test("after an SVG import", async () => {
    const scope = openDrawingScope();

    await importSvg(
      '<svg width="10" height="10"><path d="M0 0L9 9L0 9Z"/></svg>'
    );

    expect(drawsIntoItsOwnProject(scope)).toBe(true);
  });

  test("after an SVG import that finds nothing to import", async () => {
    const scope = openDrawingScope();

    await importSvg('<svg width="10" height="10"/>');

    expect(drawsIntoItsOwnProject(scope)).toBe(true);
  });

  test("after a combined shape is computed", () => {
    const editor = new Editor();
    editor.getState().loadNodes([
      {
        id: "vector",
        name: "Vector",
        parentId: "root",
        pathComposition: "unite",
        transform: { rotation: 0, scaleX: 1, scaleY: 1, x: 0, y: 0 },
        type: "vector",
        visible: true,
      },
      square("left", 0),
      square("right", 50),
    ]);
    const scope = openDrawingScope();

    expect(editor.nodes.getRenderGeometry("vector")).toBeDefined();

    expect(drawsIntoItsOwnProject(scope)).toBe(true);
  });
});
