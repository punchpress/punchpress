import { describe, expect, test } from "bun:test";
import {
  createDefaultPathNode,
  Editor,
  getCompositePlan,
  withPathNodeContours,
} from "@punchpress/engine";

const IDENTITY = { rotation: 0, scaleX: 1, scaleY: 1, x: 0, y: 0 };

const image = (id: string, extra = {}) => ({
  height: 10,
  id,
  name: id,
  opacity: 1,
  parentId: "root",
  src: `data:image/png;base64,${id}`,
  transform: IDENTITY,
  type: "image",
  visible: true,
  width: 10,
  ...extra,
});

const square = {
  closed: true,
  segments: [
    [0, 0],
    [100, 0],
    [100, 100],
    [0, 100],
  ].map(([x, y]) => ({
    handleIn: { x: 0, y: 0 },
    handleOut: { x: 0, y: 0 },
    point: { x, y },
    pointType: "corner" as const,
  })),
};

const createEditor = (nodes: unknown[]) => {
  const editor = new Editor();
  editor.getState().loadNodes(nodes as never);
  return editor;
};

const hideAll = (editor: Editor, nodeId: string) => {
  editor.selection.select(nodeId);
  editor.appearance.masks.add("hide");
};

describe("composite plan invalidation", () => {
  test("an edit to another layer keeps a composite's plan; its own edit replaces it", () => {
    const editor = createEditor([image("masked"), image("other")]);
    hideAll(editor, "masked");
    const plan = getCompositePlan(editor, "masked");

    editor.nodes.update("other", { opacity: 0.5 });

    expect(getCompositePlan(editor, "masked")).toBe(plan);

    editor.nodes.update("masked", { opacity: 0.5 });

    const edited = getCompositePlan(editor, "masked");

    expect(edited).not.toBe(plan);
    expect(edited?.unit.kind === "node" && edited.unit.node.opacity).toBe(0.5);
  });

  test("mask view drops the ink bound only on the viewed composite", () => {
    const editor = createEditor([image("viewed"), image("masked")]);
    hideAll(editor, "masked");
    hideAll(editor, "viewed");
    const plan = getCompositePlan(editor, "masked");

    editor.appearance.masks.view("viewed");

    expect(getCompositePlan(editor, "viewed")?.ink).toBeNull();
    expect(getCompositePlan(editor, "masked")).toBe(plan);
    expect(plan?.ink).toEqual({
      height: 10,
      maxX: 10,
      maxY: 10,
      minX: 0,
      minY: 0,
      width: 10,
    });
  });

  test("a child path's color edit repaints a masked vector", () => {
    const vector = {
      id: "vector",
      name: "Vector",
      opacity: 1,
      parentId: "root",
      transform: IDENTITY,
      type: "vector",
      visible: true,
    };
    const child = {
      ...withPathNodeContours(
        { ...createDefaultPathNode("vector"), id: "child" },
        [square]
      ),
      appearance: {
        fills: [
          {
            enabled: true,
            id: "fill",
            opacity: 1,
            paint: { color: "#ff0000", kind: "solid" },
          },
        ],
        strokes: [],
      },
    };
    const editor = createEditor([vector, child]);
    hideAll(editor, "vector");
    const markup = () => {
      const unit = getCompositePlan(editor, "vector")?.unit;
      const content = unit?.kind === "node" ? unit.node.content : null;
      return content?.kind === "svg" ? content.markup : "";
    };

    expect(markup()).toContain("#ff0000");

    editor.nodes.update("child", {
      appearance: {
        ...child.appearance,
        fills: [
          {
            ...child.appearance.fills[0],
            paint: { color: "#0000ff", kind: "solid" },
          },
        ],
      },
    });

    expect(markup()).toContain("#0000ff");
  });
});
