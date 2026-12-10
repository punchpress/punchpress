import { describe, expect, test } from "bun:test";
import { Editor } from "@punchpress/engine";

const readOptions = (editor: Editor, toolId: string) =>
  Object.fromEntries(
    (editor.getToolOptions(toolId)?.options ?? []).map((option) => [
      option.spec.id,
      option.value.type === "shared" ? option.value.value : "mixed",
    ])
  );

describe("selection tool options", () => {
  test("magic wand options read and write its selection settings", () => {
    const editor = new Editor();

    editor.setActiveTool("magicWand");
    expect(readOptions(editor, "magicWand")).toEqual({
      antiAlias: true,
      contiguous: true,
      mode: "replace",
      sampleAllLayers: false,
      tolerance: 32,
    });

    editor.setOption("tool", "tolerance", 300);
    editor.setOption("tool", "contiguous", false);
    editor.setOption("tool", "mode", "intersect");

    expect(editor.selectionToolSettings).toMatchObject({
      contiguous: false,
      mode: "intersect",
      tolerance: 255,
    });
  });

  test("quick selection's mode offers New, Add, Subtract and writes its own mode", () => {
    const editor = new Editor();

    editor.setActiveTool("quickSelection");
    const mode = editor
      .getToolOptions()
      ?.options.find((option) => option.spec.id === "mode");

    expect(mode?.spec).toMatchObject({
      values: [
        { label: "New", value: "replace" },
        { label: "Add", value: "add" },
        { label: "Subtract", value: "subtract" },
      ],
    });

    editor.setOption("tool", "mode", "intersect");
    editor.setOption("tool", "mode", "subtract");
    editor.setOption("tool", "size", 80);

    expect(editor.selectionToolSettings).toMatchObject({
      mode: "replace",
      quickSelectionMode: "subtract",
      quickSelectionSize: 80,
    });
  });

  test("magnetic lasso options appear and apply only for the magnetic kind", () => {
    const editor = new Editor();

    editor.setActiveTool("lasso");
    editor.setOption("tool", "magneticWidth", 40);
    expect(Object.keys(readOptions(editor, "lasso"))).toEqual([
      "mode",
      "kind",
      "feather",
      "antiAlias",
    ]);

    editor.setOption("tool", "kind", "magnetic");
    editor.setOption("tool", "magneticWidth", 40);
    editor.setOption("tool", "magneticContrast", 0.5);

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
