import { describe, expect, test } from "bun:test";
import { Editor } from "@punchpress/engine";
import { parsePunchFile } from "@punchpress/punch-schema";

const createKeyEvent = (patch = {}) => {
  let prevented = false;

  return {
    event: {
      altKey: false,
      code: "",
      ctrlKey: false,
      metaKey: false,
      preventDefault: () => {
        prevented = true;
      },
      shiftKey: false,
      ...patch,
    },
    wasPrevented: () => prevented,
  };
};

describe("empty layers", () => {
  test("nudging an empty layer or its group keeps the document saveable", () => {
    const editor = new Editor();
    editor.nodes.addShape({ x: 100, y: 100 }, "star");
    const shape = editor.selection.id;
    const empty = editor.nodes.addEmptyLayer();
    const original = editor.document.serialize();
    editor.selection.transform.moveBy({ x: 1 });
    expect(editor.document.serialize()).toEqual(original);

    editor.selection.set([shape, empty]);
    editor.nodes.group();
    const grouped = editor.document.serialize();
    editor.selection.transform.moveBy({ x: 10 });
    expect(editor.nodes.get(shape)).toMatchObject({ transform: { x: 110 } });
    parsePunchFile(editor.document.serialize());
    editor.history.undo();
    expect(editor.document.serialize()).toEqual(grouped);
  });

  test("new layer starts empty and persists in the document", () => {
    const editor = new Editor();
    const nodeId = editor.nodes.addEmptyLayer();

    expect(nodeId).toBeTruthy();
    expect(editor.selection.ids).toEqual([nodeId]);

    const node = editor.nodes.get(nodeId);

    expect(node).toMatchObject({
      name: "Layer 1",
      parentId: "root",
      type: "empty",
      visible: true,
    });
    expect(editor.nodes.getFrame(nodeId)).toBeNull();
    expect(editor.nodes.getLayerRow(nodeId)).toMatchObject({
      isEmpty: true,
      label: "Layer 1",
    });
    expect(editor.nodes.getLayerRow(nodeId)?.node.type).toBe("empty");
    expect(() => editor.getDebugDump()).not.toThrow();
    expect(editor.getDebugDump().nodes[0]).toMatchObject({
      id: nodeId,
      rotation: 0,
      transform: null,
      type: "empty",
    });

    const serializedDocument = editor.document.serialize();
    expect(() => parsePunchFile(serializedDocument)).not.toThrow();

    const loadedEditor = new Editor();
    loadedEditor.document.load(serializedDocument);

    expect(loadedEditor.nodes.get(nodeId)).toMatchObject({
      name: "Layer 1",
      type: "empty",
    });
  });

  test("cmd shift n creates an empty layer", () => {
    const editor = new Editor();
    const { event, wasPrevented } = createKeyEvent({
      code: "KeyN",
      metaKey: true,
      shiftKey: true,
    });

    expect(editor.tools.handleCanvasShortcutKeyDown(event, "n")).toBe(true);
    expect(wasPrevented()).toBe(true);
    expect(editor.nodes.all).toHaveLength(1);
    expect(editor.nodes.all[0]).toMatchObject({
      name: "Layer 1",
      type: "empty",
    });
  });

  test("brush and eraser shortcuts select raster tools", () => {
    const editor = new Editor();
    const brushKey = createKeyEvent({ code: "KeyB", key: "b" });
    const eraserKey = createKeyEvent({ code: "KeyE", key: "e" });

    expect(
      editor.tools.current.onKeyDown({ event: brushKey.event, key: "b" })
    ).toBe(true);

    expect(editor.tools.active).toBe("brush");

    expect(
      editor.tools.current.onKeyDown({ event: eraserKey.event, key: "e" })
    ).toBe(true);

    expect(editor.tools.active).toBe("eraser");
  });
});
