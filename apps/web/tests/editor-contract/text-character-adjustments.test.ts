import { describe, expect, test } from "bun:test";
import { createSolidAppearance, Editor } from "@punchpress/engine";
import {
  getLocalFontId,
  getSnapshotNodes,
  parsePunchFile,
} from "@punchpress/punch-schema";

const FONT = {
  family: "Arial",
  fullName: "Arial",
  postscriptName: "ArialMT",
  style: "Regular",
} as const;
const NODE_ID = "kern-text";
const TRANSLATE_PATTERN = /^translate\(([-\d.]+) ([-\d.]+)\)/;

// Every glyph advances 500/1000 em and draws a 40px-wide box.
const createFixedWidthFont = () => ({
  charToGlyph: (char: string) => ({
    advanceWidth: char === "\u0300" ? 0 : 500,
    getPath: (_x: number, _y: number, fontSize: number) => ({
      commands: [
        { type: "M", x: char === "\u0300" ? -140 : 0, y: -0.8 * fontSize },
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

const createEditingEditor = (text = "ABCD") => {
  const editor = new Editor();
  editor.nodes.fonts.applyLocalCatalog({
    error: "",
    fonts: [{ ...FONT, id: "arialmt" }],
    state: "ready",
  });
  editor.fonts.cache.set(getLocalFontId(FONT), {
    descriptor: FONT,
    font: createFixedWidthFont(),
    status: "ready",
  });
  editor.getState().loadNodes([
    {
      appearance: createSolidAppearance({ fill: "#000000" }),
      font: FONT,
      fontSize: 100,
      id: NODE_ID,
      parentId: "root",
      text,
      tracking: 0,
      transform: { rotation: 0, scaleX: 1, scaleY: 1, x: 0, y: 0 },
      type: "text",
      visible: true,
      warp: { kind: "none" },
    },
  ]);
  editor.tools.textEditing.start(editor.nodes.get(NODE_ID));

  return editor;
};

const getGlyphOffsets = (editor: Editor) => {
  return (
    editor.nodes.getGeometry(NODE_ID)?.paths.map((path) => {
      const match = path.transform?.match(TRANSLATE_PATTERN);
      return { x: Number(match?.[1]), y: Number(match?.[2]) };
    }) ?? []
  );
};

const getGaps = (editor: Editor) => {
  const offsets = getGlyphOffsets(editor);
  return offsets.slice(1).map((offset, index) => {
    return Math.round((offset.x - (offsets[index]?.x ?? 0)) * 100) / 100;
  });
};

const press = (
  editor: Editor,
  key: string,
  modifiers: { metaKey?: boolean; shiftKey?: boolean } = {}
) => {
  return editor.tools.textEditing.handleKeyDown({
    altKey: true,
    ctrlKey: false,
    key,
    metaKey: modifiers.metaKey ?? false,
    preventDefault: () => undefined,
    shiftKey: modifiers.shiftKey ?? false,
  });
};

describe("Text character adjustments", () => {
  test("zero-advance accents stay with the base letter and add no extra tracking", () => {
    const plain = createEditingEditor("iZ");
    const accented = createEditingEditor("i\u0300\u0300Z");
    for (const tracking of [0, 100, -50]) {
      plain.nodes.update(NODE_ID, { tracking });
      accented.nodes.update(NODE_ID, { tracking });
      const base = getGlyphOffsets(plain);
      const marked = getGlyphOffsets(accented);
      expect([marked[0], marked[3]]).toEqual(base);
      expect(marked[1].x - marked[0].x).toBeCloseTo(50);
      expect(marked[2].x).toBe(marked[1].x);
    }
  });

  test("kerning a selected letter leaves its combining marks attached", () => {
    const editor = createEditingEditor("i\u0300Z");
    editor.tools.textEditing.setSelection({ end: 2, start: 0 });
    const before = getGaps(editor);
    press(editor, "ArrowRight", { metaKey: true });
    expect(getGaps(editor)).toEqual([before[0], before[1] + 10]);
  });

  test("Option+Right at the caret widens only the gap at the caret", () => {
    const editor = createEditingEditor();
    editor.tools.textEditing.setSelection({ end: 2, start: 2 });
    expect(getGaps(editor)).toEqual([50, 50, 50]);

    expect(press(editor, "ArrowRight")).toBe(true);
    press(editor, "ArrowRight", { metaKey: true });

    // 20 + 100 thousandths of a 100px em = 12px wider than the natural 50px.
    expect(getGaps(editor)).toEqual([50, 62, 50]);
  });

  test("Option+Left on a selection tightens the space after each selected glyph", () => {
    const editor = createEditingEditor();
    editor.tools.textEditing.setSelection({ end: 3, start: 0 });

    press(editor, "ArrowLeft");

    expect(getGaps(editor)).toEqual([48, 48, 48]);
  });

  test("Option+Shift+Down lowers only the selected glyph", () => {
    const editor = createEditingEditor();
    editor.tools.textEditing.setSelection({ end: 2, start: 1 });

    press(editor, "ArrowDown", { shiftKey: true });

    expect(getGlyphOffsets(editor).map((offset) => offset.y)).toEqual([
      0, 2, 0, 0,
    ]);
  });

  test("typing keeps adjustments on the characters they were made on", () => {
    const editor = createEditingEditor();
    editor.tools.textEditing.setSelection({ end: 2, start: 2 });
    press(editor, "ArrowRight");

    editor.tools.textEditing.setText("XABCD");

    expect(getGaps(editor)).toEqual([50, 50, 52, 50]);
  });

  test("adjustments save with the document and undo with the edit", () => {
    const editor = createEditingEditor();
    editor.tools.textEditing.setSelection({ end: 1, start: 0 });
    press(editor, "ArrowUp", { shiftKey: true });
    editor.tools.textEditing.finalize();

    const savedNode = getSnapshotNodes(
      parsePunchFile(editor.document.serialize())
    ).find((node) => node.id === NODE_ID);
    expect(savedNode.characterStyles).toEqual([{ baselineShift: 20 }]);

    editor.history.undo();
    expect(editor.nodes.get(NODE_ID)?.characterStyles).toBeUndefined();
  });

  test("plain arrows and Option without arrows are left to the text field", () => {
    const editor = createEditingEditor();

    expect(press(editor, "a")).toBe(false);
    expect(
      editor.tools.textEditing.handleKeyDown({
        altKey: false,
        key: "ArrowLeft",
        preventDefault: () => undefined,
      })
    ).toBe(false);
  });

  test("caret stops follow kerned glyphs, measured from the edit frame", () => {
    const editor = createEditingEditor();
    // Glyphs are 40px boxes on a 50px advance: gaps sit between them.
    expect(editor.tools.textEditing.caretStops).toEqual([0, 45, 95, 145, 190]);

    editor.tools.textEditing.setSelection({ end: 3, start: 3 });
    press(editor, "ArrowLeft", { metaKey: true });

    // The C|D gap closes by 10px; the caret moves into the tightened gap.
    expect(editor.tools.textEditing.caretStops).toEqual([0, 45, 95, 140, 180]);
  });

  test("panel values read and set the caret gap or the selected glyphs", () => {
    const editor = createEditingEditor();
    editor.tools.textEditing.setSelection({ end: 2, start: 2 });

    expect(editor.tools.textEditing.getCharacterStyle("kerning")).toEqual({
      enabled: true,
      value: 0,
    });
    editor.tools.textEditing.setCharacterStyle("kerning", -75);
    expect(editor.tools.textEditing.getCharacterStyle("kerning").value).toBe(
      -75
    );
    expect(getGaps(editor)).toEqual([50, 42.5, 50]);

    // A collapsed caret has no glyphs to shift.
    expect(
      editor.tools.textEditing.getCharacterStyle("baselineShift").enabled
    ).toBe(false);
    editor.tools.textEditing.setSelection({ end: 4, start: 2 });
    editor.tools.textEditing.setCharacterStyle("baselineShift", 100);
    expect(getGlyphOffsets(editor).map((offset) => offset.y)).toEqual([
      0, 0, -10, -10,
    ]);
    expect(editor.tools.textEditing.nodeId).toBe(NODE_ID);
  });

  test("outside edit mode baseline shift applies to the whole layer", () => {
    const editor = createEditingEditor();
    editor.tools.textEditing.finalize();
    editor.selection.select(NODE_ID);

    expect(editor.tools.textEditing.getCharacterStyle("kerning").enabled).toBe(
      false
    );
    editor.tools.textEditing.setCharacterStyle("baselineShift", -50);

    expect(getGlyphOffsets(editor).map((offset) => offset.y)).toEqual([
      5, 5, 5, 5,
    ]);
    editor.history.undo();
    expect(editor.nodes.get(NODE_ID)?.characterStyles).toBeUndefined();
  });
});
