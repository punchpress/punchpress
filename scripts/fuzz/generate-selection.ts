import type { Editor } from "../../packages/engine/src/index";
import { predictHit } from "./layer-checks";
import type { RandomSource } from "./random";
import type { FuzzAction } from "./types";

export const makeSelectionAction = (
  editor: Editor,
  random: RandomSource
): FuzzAction | undefined => {
  const nodes = editor.nodes.all;
  const shapes = nodes.flatMap((node, i) =>
    node.type === "shape" && node.visible && !editor.nodes.isLocked(node.id)
      ? [i]
      : []
  );
  if (!shapes.length) return;
  const first = random.pick(shapes);
  const parent = nodes[first].parentId;
  const siblings = shapes.filter(
    (i) => nodes[i].parentId === parent && i !== first
  );
  const current = shapes.filter((i) =>
    editor.selection.ids.includes(nodes[i].id)
  );
  const useSelection =
    current.length > 0 &&
    current.length === editor.selection.ids.length &&
    current.every((i) => nodes[i].parentId === nodes[current[0]].parentId);
  const others = shapes.filter((i) => i !== first);
  const candidates = siblings.length && random.bool(0.75) ? siblings : others;
  const indexes = useSelection
    ? current
    : candidates.length && random.bool(0.8)
      ? [first, random.pick(candidates)]
      : [first];
  const roll = random.next();
  if (roll < 0.2) {
    return { op: "probe-hit", index: pickHitTarget(editor, shapes, first) };
  }
  if (roll < 0.45 && siblings.length) {
    const over = random.pick(siblings);
    const moving = [
      first,
      ...siblings.filter((i) => i !== over && random.bool(0.45)),
    ];
    return {
      op: "layer-drop",
      focusParent: true,
      indexes: moving,
      over,
      fraction: random.pick([0.1, 0.9]),
    };
  }
  const additive = indexes.some(
    (i) => nodes[i].parentId !== nodes[indexes[0]].parentId
  );
  const kind =
    indexes.length > 1 && !additive
      ? random.pick(["drag", "drag", "resize", "rotate"])
      : "drag";
  return {
    op: "gesture",
    focusParent: true,
    kind,
    additive,
    ...(useSelection &&
    (editor.selection.focusedGroupId ?? "root") === nodes[indexes[0]].parentId
      ? {}
      : { indexes }),
    ...(kind === "drag"
      ? {
          duplicate: random.bool(0.4),
          cancel: random.bool(0.25),
          moves: Array.from({ length: random.int(2, 5) }, () => {
            const limit = random.bool(0.15) ? 4 : 250;
            return {
              x: random.signed(1, limit),
              y: random.signed(1, limit),
              lockAxis: random.bool(0.4),
              snap: random.bool(0.2),
            };
          }),
        }
      : {
          scale: random.pick([0.5, 0.75, 1.25, 1.5]),
          angle: random.pick([90, -90, 45]),
        }),
  };
};

const pickHitTarget = (editor: Editor, shapes: number[], first: number) => {
  const start = shapes.indexOf(first);
  let center: number | undefined;
  for (let offset = 0; offset < shapes.length; offset++) {
    const index = shapes[(start + offset) % shapes.length];
    const prediction = predictHit(editor, index);
    if ("skipped" in prediction) continue;
    if (index === first || prediction.hits.length > 1) return index;
    center ??= index;
  }
  return center ?? first;
};
