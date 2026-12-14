import { describe, expect, test } from "bun:test";
import {
  createDefaultArtboardNode,
  createDefaultShapeNode,
  Editor,
} from "@punchpress/engine";
import { createConfiguredEditor } from "../../src/editor-react/create-configured-editor";

const shape = (id: string, extra = {}) => ({
  ...createDefaultShapeNode("polygon"),
  height: 100,
  id,
  width: 100,
  ...extra,
});

const solidFill = (color: string) => ({
  fills: [
    {
      enabled: true,
      id: "fill-1",
      opacity: 1,
      paint: { color, kind: "solid" },
    },
  ],
  strokes: [],
});

const gradientFill = {
  fills: [
    {
      enabled: true,
      id: "fill-1",
      opacity: 1,
      paint: {
        end: { x: 1, y: 0.5 },
        kind: "linear-gradient",
        start: { x: 0, y: 0.5 },
        stops: [
          { color: "#000000", id: "s1", offset: 0, opacity: 1 },
          { color: "#ffffff", id: "s2", offset: 1, opacity: 1 },
        ],
      },
    },
  ],
  strokes: [],
};

const editorWithShapes = (nodes: object[]) => {
  const editor = new Editor();

  editor.getState().loadNodes(nodes as never);
  editor.selection.set(nodes.map((node) => (node as { id: string }).id));
  return editor;
};

const readSelectionOption = (editor: Editor, id: string) => {
  return editor.document.options
    .getSelection()
    .flatMap((group) => group.options)
    .find((option) => option.spec.id === id)?.value;
};

const readToolOption = (editor: Editor, id: string) => {
  return editor.document.options
    .getTool()
    ?.options.find((option) => option.spec.id === id)?.value;
};

describe("option schemas", () => {
  test("brush size set past the range clamps to 5000", () => {
    const editor = new Editor();

    editor.tools.setActive("brush");
    editor.document.options.set("tool", "size", 9999);

    expect(readToolOption(editor, "size")).toEqual({
      type: "shared",
      value: 5000,
    });
    expect(editor.tools.getBrushSettings("brush")?.size).toBe(5000);
  });

  test("an unknown brush preset is ignored and a listed one applies", () => {
    const editor = new Editor();

    editor.tools.setActive("brush");
    editor.document.options.set("tool", "preset", "not-a-preset");
    expect(readToolOption(editor, "preset")).toEqual({
      type: "shared",
      value: "hard-round",
    });

    editor.document.options.set("tool", "preset", "chalk");
    expect(readToolOption(editor, "preset")).toEqual({
      type: "shared",
      value: "chalk",
    });
  });

  test("a CSS color name sets the brush color as hex", () => {
    const editor = new Editor();

    editor.tools.setActive("brush");
    editor.document.options.set("tool", "color", "red");

    expect(editor.tools.getBrushSettings("brush")?.color).toBe("#FF0000");
  });

  test("an artboard background normalizes colors and accepts none", () => {
    const editor = editorWithShapes([
      { ...createDefaultArtboardNode(), id: "board" },
    ]);

    editor.document.options.set("selection", "background", "rgb(0, 128, 255)");
    expect(editor.nodes.get("board").background).toBe("#0080ff");

    editor.document.options.set("selection", "background", null);
    expect(editor.nodes.get("board").background).toBeNull();
  });

  test("a font set by family and CSS weight resolves to the host's font face", () => {
    const editor = createConfiguredEditor({
      fontFaces: [
        { family: "Inter", src: { url: "/inter.woff2" } },
        { family: "Inter", src: { url: "/inter-bold.woff2" }, weight: "bold" },
      ],
      localFonts: false,
    });

    editor.tools.setActive("text");
    editor.document.options.set("tool", "font", {
      family: "Inter",
      weight: "700",
    });
    expect(editor.nodes.fonts.getDefault().postscriptName).toBe("Inter-Bold");
    expect(
      editor.nodes.fonts.getAvailability(editor.nodes.fonts.getDefault())
    ).toBe("available");

    editor.document.options.set("tool", "font", {
      family: "Inter",
      weight: "normal",
    });
    expect(editor.nodes.fonts.getDefault().postscriptName).toBe(
      "Inter-Regular"
    );
    expect(
      editor.nodes.fonts.getAvailability(editor.nodes.fonts.getDefault())
    ).toBe("available");
  });

  test("remembering a last-used font signals hosts with the new text font", () => {
    const editor = new Editor();
    const seen: unknown[] = [];
    const arial = {
      family: "Arial",
      fullName: "Arial",
      postscriptName: "ArialMT",
      style: "Regular",
    };

    editor.tools.setActive("text");
    editor.subscribe(() => seen.push(readToolOption(editor, "font")));
    editor.nodes.fonts.setLastUsed(arial);

    expect(seen.at(-1)).toEqual({ type: "shared", value: arial });
  });

  test("differing opacities read mixed until set, then both match", () => {
    const editor = editorWithShapes([
      shape("a", { opacity: 0.2 }),
      shape("b", { opacity: 0.8 }),
    ]);

    expect(readSelectionOption(editor, "opacity")).toEqual({ type: "mixed" });

    editor.document.options.set("selection", "opacity", 0.5);

    expect(editor.nodes.get("a").opacity).toBe(0.5);
    expect(editor.nodes.get("b").opacity).toBe(0.5);
    expect(readSelectionOption(editor, "opacity")).toEqual({
      type: "shared",
      value: 0.5,
    });
  });

  test("a committed scrub of ten writes is one undo step", () => {
    const editor = editorWithShapes([shape("a", { opacity: 1 })]);
    const scrub = editor.document.options.beginScrub();

    for (let step = 1; step <= 10; step += 1) {
      editor.document.options.set("selection", "opacity", 1 - step / 20);
    }
    scrub.commit();

    expect(editor.nodes.get("a").opacity).toBe(0.5);
    editor.history.undo();
    expect(editor.nodes.get("a").opacity).toBe(1);
    expect(editor.history.canUndo).toBe(false);
  });

  test("an abandoned scrub commits before the next command", () => {
    const editor = editorWithShapes([shape("a", { opacity: 1 })]);

    editor.document.options.beginScrub("selection", "opacity");
    editor.document.options.set("selection", "opacity", 0.5);
    editor.selection.transform.flip("horizontal");

    expect(editor.history.canUndo).toBe(true);
    editor.history.undo();
    expect(editor.nodes.get("a").opacity).toBe(0.5);
    editor.history.undo();
    expect(editor.nodes.get("a").opacity).toBe(1);
  });

  test("setting another option commits an open scrub first", () => {
    const editor = editorWithShapes([shape("a", { opacity: 1 })]);

    editor.document.options.beginScrub("selection", "opacity");
    editor.document.options.set("selection", "opacity", 0.5);
    editor.document.options.set("selection", "width", 40);

    editor.history.undo();
    expect(editor.nodes.get("a")).toMatchObject({ opacity: 0.5, width: 100 });
    editor.history.undo();
    expect(editor.nodes.get("a")).toMatchObject({ opacity: 1, width: 100 });
  });

  test("a cancelled scrub restores the original value", () => {
    const editor = editorWithShapes([shape("a", { opacity: 0.4 })]);
    const scrub = editor.document.options.beginScrub();

    editor.document.options.set("selection", "opacity", 0.9);
    expect(editor.nodes.get("a").opacity).toBe(0.9);
    scrub.cancel();

    expect(editor.nodes.get("a").opacity).toBe(0.4);
    expect(editor.history.canUndo).toBe(false);
  });

  test("selection options are empty while the brush is active", () => {
    const editor = editorWithShapes([shape("a")]);

    expect(
      editor.document.options.getSelection().map((group) => group.id)
    ).toEqual(["layout", "shape", "appearance"]);

    editor.tools.setActive("brush");
    expect(editor.document.options.getSelection()).toEqual([]);
  });

  test("fillColor is absent when a first fill is a gradient", () => {
    const solid = editorWithShapes([
      shape("a", { appearance: solidFill("#ff0000") }),
      shape("b", { appearance: solidFill("#ff0000") }),
    ]);
    const mixed = editorWithShapes([
      shape("a", { appearance: solidFill("#ff0000") }),
      shape("b", { appearance: gradientFill }),
    ]);

    expect(readSelectionOption(solid, "fillColor")).toEqual({
      type: "shared",
      value: "#ff0000",
    });
    expect(readSelectionOption(mixed, "fillColor")).toBeUndefined();
  });

  test("identical state returns the same option objects", () => {
    const editor = editorWithShapes([shape("a")]);
    const groups = editor.document.options.getSelection();

    editor.selection.setHoveredNode("a");
    expect(editor.document.options.getSelection()).toBe(groups);

    editor.document.options.set("selection", "opacity", 0.3);
    expect(editor.document.options.getSelection()).not.toBe(groups);
  });
});
