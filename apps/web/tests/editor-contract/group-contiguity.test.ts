import { describe, expect, test } from "bun:test";
import {
  createDefaultArtboardNode,
  createDefaultGroupNode,
  createDefaultShapeNode,
  Editor,
} from "@punchpress/engine";
import {
  createSnapshotFromNodes,
  getSnapshotNodes,
} from "@punchpress/punch-schema";

const shape = (id: string, parentId = "root") => ({
  ...createDefaultShapeNode("polygon"),
  id,
  parentId,
});

const group = (id: string, parentId = "root") => ({
  ...createDefaultGroupNode(),
  id,
  name: id,
  parentId,
});

const artboard = (id: string) => ({ ...createDefaultArtboardNode(id), id });

// Parents precede children and every subtree occupies one contiguous interval.
// Returns each violation so tests can assert an empty list.
const getContiguityViolations = (nodes: { id: string; parentId: string }[]) => {
  const violations: string[] = [];
  const indexById = new Map(nodes.map((node, index) => [node.id, index]));
  const subtreeEnd = nodes.map((_node, index) => index);

  for (let index = nodes.length - 1; index >= 0; index -= 1) {
    const parentIndex = indexById.get(nodes[index].parentId);

    if (parentIndex === undefined) {
      continue;
    }

    if (parentIndex > index) {
      violations.push(`${nodes[index].id} precedes its parent`);
    }

    subtreeEnd[parentIndex] = Math.max(
      subtreeEnd[parentIndex],
      subtreeEnd[index]
    );
  }

  for (let index = 0; index < nodes.length; index += 1) {
    for (let inner = index + 1; inner <= subtreeEnd[index]; inner += 1) {
      let ancestor = nodes[inner].parentId;

      while (ancestor !== nodes[index].id && indexById.has(ancestor)) {
        ancestor = nodes[indexById.get(ancestor) as number].parentId;
      }

      if (ancestor !== nodes[index].id) {
        violations.push(`${nodes[inner].id} interrupts ${nodes[index].id}`);
      }
    }
  }

  return violations;
};

const ids = (editor: Editor) => editor.nodes.all.map((node) => node.id);

describe("group contiguity", () => {
  test("loading interleaved nodes canonicalizes subtree order and keeps sibling order", () => {
    const editor = new Editor();

    editor
      .getState()
      .loadNodes([
        group("g"),
        shape("a", "g"),
        shape("x"),
        shape("b", "g"),
      ] as never);

    expect(ids(editor)).toEqual(["g", "a", "b", "x"]);
    expect(getContiguityViolations(editor.nodes.all)).toEqual([]);
  });

  test("creating a snapshot canonicalizes node order", () => {
    const snapshot = createSnapshotFromNodes([
      group("g"),
      shape("a", "g"),
      shape("x"),
      shape("b", "g"),
    ] as never);

    expect(getSnapshotNodes(snapshot).map((node) => node.id)).toEqual([
      "g",
      "a",
      "b",
      "x",
    ]);
  });

  test("inserting a child under an earlier parent keeps the subtree contiguous", () => {
    const editor = new Editor();

    editor
      .getState()
      .loadNodes([artboard("art"), shape("a", "art"), shape("x")] as never);
    editor.nodes.insert([shape("b", "art")] as never);

    expect(ids(editor)).toEqual(["art", "a", "b", "x"]);
    expect(getContiguityViolations(editor.nodes.all)).toEqual([]);
  });

  test("reparenting, grouping, ungrouping, and undo keep subtrees contiguous", () => {
    const editor = new Editor();

    editor
      .getState()
      .loadNodes([
        artboard("art"),
        shape("a", "art"),
        shape("b", "art"),
        shape("x"),
        shape("y"),
      ] as never);

    editor.nodes.moveToParent("y", "art");
    expect(getContiguityViolations(editor.nodes.all)).toEqual([]);

    editor.selection.set(["a", "y"]);
    editor.nodes.group();
    expect(getContiguityViolations(editor.nodes.all)).toEqual([]);

    const groupId = editor.selection.ids[0];

    editor.nodes.ungroup(groupId);
    expect(getContiguityViolations(editor.nodes.all)).toEqual([]);

    const afterUngroup = ids(editor);

    editor.history.undo();
    editor.history.undo();
    editor.history.undo();
    expect(ids(editor)).toEqual(["art", "a", "b", "x", "y"]);

    editor.history.redo();
    editor.history.redo();
    editor.history.redo();
    expect(ids(editor)).toEqual(afterUngroup);
  });

  test("seeded random structural edits keep every subtree contiguous", () => {
    let seed = 20_261_007;
    const random = () => {
      seed = (seed * 1_103_515_245 + 12_345) % 2_147_483_648;

      return seed / 2_147_483_648;
    };
    const pick = <T>(values: T[]) =>
      values[Math.floor(random() * values.length)];
    const editor = new Editor();

    editor
      .getState()
      .loadNodes([
        artboard("art"),
        shape("a", "art"),
        group("g", "art"),
        shape("b", "g"),
        shape("c", "g"),
        shape("x"),
        shape("y"),
      ] as never);

    let created = 0;
    let undoRoundTripsVerified = 0;
    const undoRoundTripMismatches: {
      actual: string[];
      expected: string[];
      phase: "redo" | "undo";
      step: number;
    }[] = [];

    for (let step = 0; step < 300; step += 1) {
      const nodes = editor.nodes.all;
      const leafIds = nodes
        .filter((node) => node.type === "shape")
        .map((node) => node.id);
      const containerIds = [
        "root",
        ...nodes
          .filter((node) => node.type === "group" || node.type === "artboard")
          .map((node) => node.id),
      ];

      const before = ids(editor);

      switch (Math.floor(random() * 11)) {
        case 0:
          created += 1;
          editor.nodes.insert([
            shape(`n${created}`, pick(containerIds)),
          ] as never);
          break;
        case 1:
          if (leafIds.length > 0) {
            editor.nodes.moveToParent(pick(leafIds), pick(containerIds));
          }
          break;
        case 2:
          if (leafIds.length > 1) {
            editor.selection.set([pick(leafIds), pick(leafIds)]);
            editor.nodes.group();
          }
          break;
        case 3: {
          const groups = nodes.filter((node) => node.type === "group");

          if (groups.length > 0) {
            editor.nodes.ungroup(pick(groups).id);
          }
          break;
        }
        case 4:
          if (leafIds.length > 0) {
            editor.nodes.bringToFront(pick(leafIds));
          }
          break;
        case 5:
          if (leafIds.length > 0) {
            editor.nodes.sendToBack(pick(leafIds));
          }
          break;
        case 6:
          if (leafIds.length > 0) {
            editor.nodes.duplicate(pick(leafIds));
          }
          break;
        case 7:
          if (leafIds.length > 0) {
            editor.selection.set([pick(leafIds)]);
            editor.document.clipboard.paste(editor.document.clipboard.copy());
          }
          break;
        case 8:
          if (leafIds.length > 2) {
            editor.selection.set([pick(leafIds)]);
            editor.nodes.deleteSelected();
          }
          break;
        case 9: {
          const afterEdit = ids(editor);

          if (editor.history.undo()) {
            const undone = ids(editor);

            editor.history.redo();
            const redone = ids(editor);
            if (redone.join(",") !== afterEdit.join(",")) {
              undoRoundTripMismatches.push({
                actual: redone,
                expected: afterEdit,
                phase: "redo",
                step,
              });
            }
            editor.history.undo();
            const reundone = ids(editor);
            if (reundone.join(",") !== undone.join(",")) {
              undoRoundTripMismatches.push({
                actual: reundone,
                expected: undone,
                phase: "undo",
                step,
              });
            }
            undoRoundTripsVerified += 1;
          }
          break;
        }
        default:
          editor.history.redo();
      }

      expect(getContiguityViolations(editor.nodes.all)).toEqual([]);
      expect(before.length).toBeGreaterThan(0);
      expect(new Set(ids(editor)).size).toBe(editor.nodes.all.length);
    }

    expect(undoRoundTripsVerified).toBeGreaterThan(0);
    expect(undoRoundTripMismatches).toEqual([]);
  });

  test("an already canonical document keeps its nodes array identity", () => {
    const editor = new Editor();

    editor
      .getState()
      .loadNodes([group("g"), shape("a", "g"), shape("x")] as never);

    const before = editor.nodes.all;

    editor.nodes.update("x", { opacity: 0.5 });
    expect(editor.nodes.all).not.toBe(before);

    const after = editor.nodes.all;

    editor.getState().setFocusedGroupId("g");
    expect(editor.nodes.all).toBe(after);
  });
});
