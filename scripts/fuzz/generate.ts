import type { Editor } from "../../packages/engine/src/index";
import {
  makeArtboardDragAction,
  makePathEditAction,
  makeResizeAction,
  validReparents,
} from "./generate-actions";
import { makeSelectionAction } from "./generate-selection";
import { RandomSource } from "./random";
import { nodeIndexes } from "./scene";
import type { FuzzAction } from "./types";

const TOOL_IDS = [
  "pointer",
  "node",
  "marquee",
  "lasso",
  "quickSelection",
  "magicWand",
  "pen",
  "shape",
  "text",
  "bucket",
  "brush",
  "eraser",
  "comment",
  "hand",
] as const;

const SHAPES = ["polygon", "ellipse", "star"] as const;

export const generateAction = (
  editor: Editor,
  random: RandomSource
): FuzzAction => {
  const factories: Array<() => FuzzAction> = [
    () => ({ op: "set-tool", tool: random.pick(TOOL_IDS) }),
    () => ({
      op: "select-one",
      index: random.int(0, editor.nodes.all.length - 1),
    }),
    () => ({
      op: "toggle-selection",
      index: random.int(0, editor.nodes.all.length - 1),
    }),
    () => ({
      op: "pointer-press",
      ...pickAnyNode(editor, random),
      shift: random.bool(0.25),
    }),
    () => ({
      op: "viewport",
      x: random.signed(0, 2_000),
      y: random.signed(0, 2_000),
      zoom: random.pick([0.25, 0.5, 1, 2, 4]),
    }),
    () => ({ op: "undo" }),
    () => ({ op: "redo" }),
    () => ({ op: "hit-test", point: random.point() }),
  ];

  if (!editor.nodes.all.length)
    return { op: "add-artboard", point: random.point() };
  if (random.bool(0.38)) {
    const action = makeSelectionAction(editor, random);
    if (action) return action;
  }
  const pairs = sameParentLeafPairs(editor);
  const curves = nodeIndexes(
    editor,
    (node) =>
      (node.type === "shape" || node.type === "path") &&
      editor.nodes.isEditableCurve(node.id) &&
      editor.nodes.getEditableContours(node.id).length > 0
  );
  const texts = nodeIndexes(editor, (node) => node.type === "text");
  const groups = nodeIndexes(editor, (node) => node.type === "group");
  const shapes = nodeIndexes(editor, (node) => node.type === "shape");
  const rotatable = nodeIndexes(
    editor,
    (node) => editor.nodes.getRotateMode(node.id) !== "none"
  );
  const nonArtboards = nodeIndexes(editor, (node) => node.type !== "artboard");

  if (editor.nodes.all.length < 24) {
    factories.push(
      () => ({
        op: "add-shape",
        point: random.point(),
        shape: random.pick(SHAPES),
      }),
      () => ({ op: "add-vector", point: random.point() }),
      () => ({
        op: "add-text",
        point: random.point(),
        text: random.pick(["A", "Fuzz", "Round trip", "xy"]),
      }),
      () => ({ op: "add-empty" })
    );
  }

  factories.push(
    () => ({ op: "add-artboard", point: random.point() }),
    () => ({ op: "delete", index: random.pick(leafIndexes(editor)) }),
    () => ({
      op: "toggle-visibility",
      index: random.int(0, editor.nodes.all.length - 1),
    }),
    () => ({
      op: "reorder",
      index: random.int(0, editor.nodes.all.length - 1),
      edge: random.pick(["front", "back"]),
    }),
    () => ({ op: "save-reopen" }),
    () => ({
      op: "placement",
      start: random.point(),
      end: random.point(-500, 8_000),
      shape: random.pick(SHAPES),
      cancel: random.bool(0.25),
      preserveAspectRatio: random.bool(0.25),
    })
  );

  if (nonArtboards.length > 0) {
    factories.push(
      () => ({ op: "duplicate", index: random.pick(nonArtboards) }),
      () => ({
        op: "move",
        index: random.pick(nonArtboards),
        offset: random.point(-500, 500),
        lockAxis: random.bool(0.25),
        snap: random.bool(0.25),
      }),
      () => ({
        op: "cancel-drag",
        index: random.pick(nonArtboards),
        delta: random.point(-500, 500),
        duplicate: random.bool(0.4),
      })
    );
  }
  if (rotatable.length > 0) {
    factories.push(() => ({
      op: "rotate",
      index: random.pick(rotatable),
      deltaRotation: random.signed(5, 75),
      snapAngle: random.bool(0.35),
    }));
  }

  if (pairs.length > 0) {
    factories.push(() => ({ op: "select-many", indexes: random.pick(pairs) }));
    factories.push(() => ({ op: "group", indexes: random.pick(pairs) }));
  }
  if (groups.length > 0) {
    factories.push(() => ({ op: "ungroup", index: random.pick(groups) }));
  }
  if (curves.length > 0) {
    factories.push(() =>
      makePathEditAction(editor, random, random.pick(curves))
    );
    factories.push(() => ({
      op: "node-press",
      tool: "node",
      index: random.pick(curves),
    }));
  }
  if (texts.length > 0) {
    factories.push(() => ({
      op: "edit-text",
      index: random.pick(texts),
      text: random.pick(["A", "Fuzz", "Round trip", "xy"]),
      cancel: random.bool(0.25),
    }));
  }
  if (shapes.length > 0) {
    factories.push(() => makeResizeAction(random, random.pick(shapes)));
    factories.push(() => ({
      op: "history-roundtrip",
      index: random.int(0, editor.nodes.all.length - 1),
      delta: random.point(-300, 300),
    }));
  }
  if (rotatable.length > 0) {
    factories.push(() => ({
      op: "artboard-drag",
      ...makeArtboardDragAction(editor, random),
    }));
  }
  if (validReparents(editor).length > 0) {
    factories.push(() => ({
      op: "reparent",
      ...random.pick(validReparents(editor)),
    }));
  }

  const factory = random.pick(factories);
  return factory();
};

const pickAnyNode = (editor: Editor, random: RandomSource) => ({
  index: random.int(0, editor.nodes.all.length - 1),
});

const leafIndexes = (editor: Editor) => {
  const indexes = nodeIndexes(
    editor,
    (node) =>
      node.type !== "artboard" &&
      node.type !== "group" &&
      node.type !== "vector"
  );
  return indexes.length > 0 ? indexes : [0];
};

const sameParentLeafPairs = (editor: Editor) => {
  const pairs: number[][] = [];
  for (let first = 0; first < editor.nodes.all.length; first += 1) {
    const firstNode = editor.nodes.all[first];
    if (
      !firstNode ||
      firstNode.type === "artboard" ||
      firstNode.type === "group" ||
      firstNode.type === "vector"
    )
      continue;
    for (
      let second = first + 1;
      second < editor.nodes.all.length;
      second += 1
    ) {
      const secondNode = editor.nodes.all[second];
      if (
        secondNode &&
        secondNode.parentId === firstNode.parentId &&
        secondNode.type !== "artboard" &&
        secondNode.type !== "group" &&
        secondNode.type !== "vector"
      )
        pairs.push([first, second]);
    }
  }
  return pairs;
};
