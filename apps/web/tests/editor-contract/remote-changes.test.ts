import { describe, expect, test } from "bun:test";
import { createDefaultShapeNode, Editor } from "@punchpress/engine";

const createEditor = () => {
  const editor = new Editor();
  editor.nodes.insert([{ ...createDefaultShapeNode(), id: "shape" }]);
  editor.selection.select("shape");
  return editor;
};

const getShapeRecord = (editor: Editor) => editor.store.get("shape") as any;

describe("remote changes", () => {
  test("a remote edit updates the canvas without entering undo", () => {
    const editor = createEditor();
    const sources: string[] = [];
    editor.store.listen(({ source }) => sources.push(source), {
      source: "remote",
    });

    editor.store.mergeRemoteChanges(() => {
      editor.store.put([{ ...getShapeRecord(editor), opacity: 0.4 }]);
    });

    expect(editor.nodes.get("shape")?.opacity).toBe(0.4);
    expect(sources).toEqual(["remote"]);

    editor.history.undo();

    expect(editor.nodes.get("shape")).toBeNull();
    expect(editor.history.canUndo).toBe(false);
  });

  test("a remote delete drops the node from the selection", () => {
    const editor = createEditor();

    editor.store.mergeRemoteChanges(() => {
      editor.store.remove(["shape"]);
    });

    expect(editor.nodes.get("shape")).toBeNull();
    expect(editor.selection.ids).toEqual([]);
  });
});

describe("editor.run history modes", () => {
  test("one run is one undo step", () => {
    const editor = createEditor();

    editor.run(() => {
      editor.store.put([{ ...getShapeRecord(editor), opacity: 0.5 }]);
      editor.store.put([{ ...getShapeRecord(editor), visible: false }]);
    });
    editor.history.undo();

    expect(getShapeRecord(editor)).toMatchObject({ opacity: 1, visible: true });
  });

  test("an ignored run changes the document but not undo", () => {
    const editor = createEditor();
    editor.nodes.insert([{ ...createDefaultShapeNode(), id: "other" }]);
    const other = editor.store.get("other") as any;

    editor.run(() =>
      editor.store.put([{ ...getShapeRecord(editor), visible: false }])
    );
    editor.run(() => editor.store.put([{ ...other, opacity: 0.25 }]), {
      history: "ignore",
    });
    editor.history.undo();

    expect(editor.nodes.get("shape")?.visible).toBe(true);
    expect(editor.nodes.get("other")?.opacity).toBe(0.25);
  });
});

describe("rolled-back runs", () => {
  test("a run that throws leaves the document and undo stack as they were", () => {
    const editor = createEditor();
    const before = getShapeRecord(editor);

    expect(() =>
      editor.run(() => {
        editor.store.put([{ ...before, opacity: 0.1 }]);
        throw new Error("boom");
      })
    ).toThrow("boom");
    editor.history.undo();

    expect(editor.nodes.get("shape")).toBeNull();
    expect(editor.history.canUndo).toBe(false);
  });
});
