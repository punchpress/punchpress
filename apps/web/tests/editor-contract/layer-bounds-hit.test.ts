import { describe, expect, test } from "bun:test";
import { createSolidAppearance, Editor } from "@punchpress/engine";
import { getLocalFontId } from "@punchpress/punch-schema";

const FONT = {
  family: "Arial",
  fullName: "Arial",
  postscriptName: "ArialMT",
  style: "Regular",
} as const;
const TRANSLATE_X_REGEX = /^translate\(([-\d.]+)/;

// Every glyph is a 40-wide bar; a space advances with no ink, so "A A"
// leaves an ink-free gap inside the text's box.
const createLoadedFont = () => ({
  charToGlyph: (char: string) => ({
    advanceWidth: char === " " ? 900 : 500,
    getPath: (_x: number, _y: number, fontSize: number) => ({
      commands:
        char === " "
          ? []
          : [
              { type: "M", x: 0, y: -0.8 * fontSize },
              { type: "L", x: 40, y: -0.8 * fontSize },
              { type: "L", x: 40, y: 0.2 * fontSize },
              { type: "L", x: 0, y: 0.2 * fontSize },
              { type: "Z" },
            ],
      toPathData: () => "",
    }),
  }),
  unitsPerEm: 1000,
});

const createTextNode = () => ({
  appearance: createSolidAppearance({ fill: "#111111" }),
  font: FONT,
  fontSize: 100,
  id: "text",
  parentId: "root",
  text: "A A",
  tracking: 200,
  transform: { rotation: 0, scaleX: 1, scaleY: 1, x: 500, y: 360 },
  type: "text" as const,
  visible: true,
  warp: { kind: "none" as const },
});

// A big square behind the text, filled or stroke-only.
const createSquareBehind = ({ filled }: { filled: boolean }) => ({
  appearance: filled
    ? createSolidAppearance({ fill: "#0000ff" })
    : createSolidAppearance({ fill: null, stroke: "#0000ff", strokeWidth: 2 }),
  closed: true,
  fillRule: "nonzero" as const,
  id: "square",
  parentId: "root",
  segments: [
    { x: -400, y: -400 },
    { x: 400, y: -400 },
    { x: 400, y: 400 },
    { x: -400, y: 400 },
  ].map((point) => ({
    handleIn: { x: 0, y: 0 },
    handleOut: { x: 0, y: 0 },
    point,
    pointType: "corner" as const,
  })),
  transform: { rotation: 0, scaleX: 1, scaleY: 1, x: 500, y: 360 },
  type: "path" as const,
  visible: true,
});

const loadScene = (nodes: unknown[]) => {
  const editor = new Editor();

  editor.nodes.fonts.applyLocalCatalog({
    error: "",
    fonts: [{ ...FONT, id: "arialmt" }],
    state: "ready",
  });
  editor.fonts.cache.set(getLocalFontId(FONT), {
    descriptor: FONT,
    font: createLoadedFont(),
    status: "ready",
  });
  editor.getState().loadNodes(nodes);

  return editor;
};

// The middle of the space between the two letters.
const getWordGapPoint = (editor: Editor) => {
  const transform = editor.nodes.getGeometry("text")?.paths[1]?.transform;
  const spaceX = Number.parseFloat(transform?.match(TRANSLATE_X_REGEX)?.[1]);

  if (Number.isNaN(spaceX)) {
    throw new Error("Expected loaded text geometry with a space glyph");
  }

  return { x: 500 + spaceX + 45, y: 330 };
};

describe("layer bounds hits", () => {
  test("a gap between letters hits the text's bounds but not its ink", () => {
    const editor = loadScene([createTextNode()]);
    const gap = getWordGapPoint(editor);

    expect(editor.nodes.hitTestPoint("text", gap)).toBe(false);
    expect(editor.selection.getBoundsNodeIdAtPoint(gap)).toBe("text");
    expect(editor.selection.getBoundsNodeIdAtPoint({ x: 0, y: 0 })).toBeNull();
  });

  test("inside an unfilled shape hits its bounds when nothing is in front", () => {
    const editor = loadScene([
      createSquareBehind({ filled: false }),
      createTextNode(),
    ]);
    const insideSquare = { x: 500, y: 600 };

    expect(editor.nodes.hitTestPoint("square", insideSquare)).toBe(false);
    expect(editor.selection.getBoundsNodeIdAtPoint(insideSquare)).toBe(
      "square"
    );
  });

  test("a click in a letter gap selects the text over unpainted space", () => {
    const editor = loadScene([
      createSquareBehind({ filled: false }),
      createTextNode(),
    ]);
    const gap = getWordGapPoint(editor);

    editor.selection.select("square");

    expect(editor.selection.clickInside(gap)).toBe(true);
    expect(editor.selection.ids).toEqual(["text"]);
  });

  test("a click in a letter gap goes to painted artwork behind the text", () => {
    const editor = loadScene([
      createSquareBehind({ filled: true }),
      createTextNode(),
    ]);
    const gap = getWordGapPoint(editor);

    editor.selection.select("text");

    expect(editor.selection.clickInside(gap)).toBe(true);
    expect(editor.selection.ids).toEqual(["square"]);
  });
});
