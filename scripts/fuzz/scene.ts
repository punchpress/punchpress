import { Editor } from "../../packages/engine/src/index";
import { FuzzError } from "./errors";

const ARIAL = {
  family: "Arial",
  fullName: "Arial",
  postscriptName: "ArialMT",
  style: "Regular",
} as const;

export const createEditor = () => {
  const editor = new Editor();
  editor.nodes.fonts.applyLocalCatalog({
    error: "",
    fonts: [{ ...ARIAL, id: "arialmt" }],
    state: "ready",
  });
  return editor;
};

export const seedEditor = (editor: Editor, seed: number) => {
  editor.nodes.addArtboard({ x: 0, y: 0 });
  editor.nodes.addShape({ x: 400, y: 350 }, "polygon");
  editor.nodes.addShape({ x: 1_100, y: 700 }, "ellipse");
  editor.nodes.addVector({ x: 1_700, y: 900 });
  editor.nodes.addText({ x: 2_300, y: 1_100 });
  editor.tools.textEditing.setText(seed % 2 === 0 ? "Fuzz" : "Press");
  editor.tools.textEditing.finalize();

  editor.nodes.addShape({ x: 6_000, y: 400 }, "star");
  editor.nodes.addVector({ x: 6_500, y: 900 });

  const looseNodes = editor.nodes.all.filter(
    (node) => node.parentId === "root" && node.type !== "artboard"
  );
  if (looseNodes.length >= 2) {
    editor.selection.set(looseNodes.slice(-2).map((node) => node.id));
    editor.nodes.group();
  }

  if (seed % 3 === 0) {
    editor.nodes.addArtboard({ x: 7_000, y: 0 });
    editor.nodes.addShape({ x: 7_400, y: 400 }, "polygon");
  }

  editor.tools.pathEditing.stop();
  editor.selection.clear();
  editor.history.reset();
};

export const createSeededEditor = (
  seed: number,
  scene?: "varied" | "cross-parent"
) => {
  const editor = createEditor();
  const variant = scene === "cross-parent" ? 3 : seed % 4;
  if (!scene || variant === 0) seedEditor(editor, seed);
  else {
    if (variant === 2) seedEditor(editor, seed);
    const x = -2000 - (seed % 1000);
    for (const dx of [0, 0, 540, 1100])
      editor.nodes.addShape({ x: x + dx, y: -3000 }, "ellipse");
    const ids = editor.nodes.getChildIds().slice(-4);
    if (variant === 3) {
      editor.selection.set(ids.slice(-2));
      editor.nodes.group();
      editor.selection.set([ids[1], ...editor.selection.ids]);
      editor.nodes.group();
    } else editor.selection.set(ids.slice(0, 2));
    editor.history.reset();
  }
  return editor;
};

export const nodeIndexes = (
  editor: Editor,
  predicate: (node: (typeof editor.nodes.all)[number]) => boolean
) => {
  return editor.nodes.all.reduce<number[]>((indexes, node, index) => {
    if (predicate(node)) {
      indexes.push(index);
    }
    return indexes;
  }, []);
};

export const resolveNodeIndex = (editor: Editor, value: unknown) => {
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 0 ||
    value >= editor.nodes.all.length
  ) {
    throw new FuzzError(
      "harness-error",
      "action",
      `Invalid node index: ${String(value)}`
    );
  }

  const node = editor.nodes.all[value];
  if (!node) {
    throw new FuzzError(
      "harness-error",
      "action",
      `Missing node at index: ${value}`
    );
  }
  return node;
};
