import { describe, expect, test } from "bun:test";
import { Editor } from "@punchpress/engine";

const readOptions = (editor: Editor, toolId: string) =>
  Object.fromEntries(
    (editor.document.options.getTool(toolId)?.options ?? []).map((option) => [
      option.spec.id,
      option.value.type === "shared" ? option.value.value : "mixed",
    ])
  );

describe("selection tool options", () => {
  test("magic wand options read and write its selection settings", () => {
    const editor = new Editor();

    editor.tools.setActive("magicWand");
    expect(readOptions(editor, "magicWand")).toEqual({
      antiAlias: true,
      contiguous: true,
      mode: "replace",
      sampleAllLayers: false,
      tolerance: 32,
    });

    editor.document.options.set("tool", "tolerance", 300);
    editor.document.options.set("tool", "contiguous", false);
    editor.document.options.set("tool", "mode", "intersect");

    expect(editor.tools.selectionToolSettings).toMatchObject({
      contiguous: false,
      mode: "intersect",
      tolerance: 255,
    });
  });

  test("quick selection's mode offers New, Add, Subtract and writes its own mode", () => {
    const editor = new Editor();

    editor.tools.setActive("quickSelection");
    const mode = editor.document.options
      .getTool()
      ?.options.find((option) => option.spec.id === "mode");

    expect(mode?.spec).toMatchObject({
      values: [
        { label: "New", value: "replace" },
        { label: "Add", value: "add" },
        { label: "Subtract", value: "subtract" },
      ],
    });

    editor.document.options.set("tool", "mode", "intersect");
    editor.document.options.set("tool", "mode", "subtract");
    editor.document.options.set("tool", "size", 80);

    expect(editor.tools.selectionToolSettings).toMatchObject({
      mode: "replace",
      quickSelectionMode: "subtract",
      quickSelectionSize: 80,
    });
  });

  test("magnetic lasso options appear and apply only for the magnetic kind", () => {
    const editor = new Editor();

    editor.tools.setActive("lasso");
    editor.document.options.set("tool", "magneticWidth", 40);
    expect(Object.keys(readOptions(editor, "lasso"))).toEqual([
      "mode",
      "kind",
      "feather",
      "antiAlias",
    ]);

    editor.document.options.set("tool", "kind", "magnetic");
    editor.document.options.set("tool", "magneticWidth", 40);
    editor.document.options.set("tool", "magneticContrast", 0.5);

    expect(readOptions(editor, "lasso")).toEqual({
      antiAlias: true,
      feather: 0,
      kind: "magnetic",
      magneticContrast: 0.5,
      magneticFrequency: 57,
      magneticWidth: 40,
      mode: "replace",
    });
  });
});
