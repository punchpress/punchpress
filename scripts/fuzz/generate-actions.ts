import type { Editor } from "../../packages/engine/src/index";
import type { NodeDocument } from "../../packages/punch-schema/src/index";
import { RandomSource } from "./random";
import { nodeIndexes } from "./scene";
import type { FuzzAction } from "./types";

export const makePathEditAction = (
  editor: Editor,
  random: RandomSource,
  index: number
): FuzzAction => {
  const node = editor.nodes.all[index];
  const contours = node ? editor.nodes.getEditableContours(node.id) : [];
  const contour = random.pick(contours);
  const segmentIndex = random.int(0, Math.max(0, contour.segments.length - 1));
  const operation = random.pick(["move", "type", "radius"] as const);
  return {
    op: "edit-path",
    index,
    point: { contourIndex: contours.indexOf(contour), segmentIndex },
    operation,
    delta: { x: random.signed(1, 80), y: random.signed(1, 80) },
    pointType: random.pick(["corner", "smooth"]),
    radius: random.int(0, 40),
  };
};

export const makeResizeAction = (
  random: RandomSource,
  index: number
): FuzzAction => ({
  op: "resize",
  pointer: true,
  index,
  scale: random.pick([0.5, 0.75, 1.25, 1.5, 2]),
  fromCenter: random.bool(0.35),
  preserveAspectRatio: random.bool(0.35),
});

export const makeArtboardDragAction = (
  editor: Editor,
  random: RandomSource
) => {
  const leaving = editor.nodes.all.findIndex(
    (node) =>
      node.parentId !== "root" &&
      editor.nodes.get(node.parentId)?.type === "artboard" &&
      node.type !== "artboard"
  );
  if (leaving >= 0) {
    return { index: leaving, delta: { x: 6_000, y: random.signed(0, 100) } };
  }
  const rootNode = editor.nodes.all.findIndex(
    (node) => node.parentId === "root" && node.type !== "artboard"
  );
  const artboard = editor.nodes.all.find((node) => node.type === "artboard");
  const node = rootNode >= 0 ? editor.nodes.all[rootNode] : null;
  const nodeBounds = node ? editor.nodes.getWorldBounds(node.id) : null;
  const artboardBounds = artboard
    ? editor.nodes.getWorldBounds(artboard.id)
    : null;
  if (node && nodeBounds && artboardBounds) {
    return {
      index: rootNode,
      delta: {
        x:
          artboardBounds.minX +
          artboardBounds.width / 2 -
          (nodeBounds.minX + nodeBounds.width / 2),
        y:
          artboardBounds.minY +
          artboardBounds.height / 2 -
          (nodeBounds.minY + nodeBounds.height / 2),
      },
    };
  }
  return { index: Math.max(0, rootNode), delta: { x: 1, y: 1 } };
};

export const validReparents = (editor: Editor) => {
  const choices: Array<{ index: number; parentIndex: number }> = [];
  for (let index = 0; index < editor.nodes.all.length; index += 1) {
    const node = editor.nodes.all[index];
    if (!node || node.type === "artboard") continue;
    const parentIndexes = [
      -1,
      ...nodeIndexes(
        editor,
        (candidate) =>
          canParent(node, candidate) &&
          candidate.id !== node.id &&
          !editor.nodes.isDescendantOf(candidate.id, node.id)
      ),
    ];
    for (const parentIndex of parentIndexes) {
      const parentId =
        parentIndex < 0 ? "root" : editor.nodes.all[parentIndex]?.id;
      if (parentId && parentId !== node.parentId)
        choices.push({ index, parentIndex });
    }
  }
  return choices;
};

const canParent = (node: NodeDocument, parent: NodeDocument) => {
  if (
    parent.type !== "group" &&
    parent.type !== "artboard" &&
    parent.type !== "vector"
  )
    return false;
  if (parent.type === "vector") return node.type === "path";
  if (node.type === "path") return true;
  return node.type !== "artboard";
};
