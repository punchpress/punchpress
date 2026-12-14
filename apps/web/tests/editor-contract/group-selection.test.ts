import { describe, expect, test } from "bun:test";
import { Editor } from "@punchpress/engine";

const ARIAL_FONT = {
  family: "Arial",
  fullName: "Arial",
  postscriptName: "ArialMT",
  style: "Regular",
} as const;

describe("Editor groups", () => {
  test("groupSelected wraps sibling layers in a group and selects the new group", () => {
    const editor = createEditor();
    const firstNodeId = createTextNode(editor, {
      text: "First",
      x: 520,
      y: 320,
    });
    const secondNodeId = createTextNode(editor, {
      text: "Second",
      x: 760,
      y: 520,
    });

    editor.selection.set([firstNodeId, secondNodeId]);
    editor.nodes.group();

    const dump = editor.getDebugDump();
    const groupNode = dump.nodes.find((node) => node.type === "group");

    expect(groupNode).toBeDefined();
    expect(dump.selection.ids).toEqual([groupNode?.id]);
    expect(dump.nodes.find((node) => node.id === firstNodeId)?.parentId).toBe(
      groupNode?.id
    );
    expect(dump.nodes.find((node) => node.id === secondNodeId)?.parentId).toBe(
      groupNode?.id
    );
    expect(groupNode?.frame).not.toBeNull();
  });

  test("selection target resolves to the group until the group is focused", () => {
    const editor = createEditor();
    const firstNodeId = createTextNode(editor, {
      text: "First",
      x: 520,
      y: 320,
    });
    const secondNodeId = createTextNode(editor, {
      text: "Second",
      x: 760,
      y: 520,
    });

    editor.selection.set([firstNodeId, secondNodeId]);
    editor.nodes.group();

    const groupNodeId = editor.selection.id;

    expect(editor.nodes.getSelectionTargetId(firstNodeId)).toBe(groupNodeId);

    editor.selection.setFocusedGroup(groupNodeId);

    expect(editor.nodes.getSelectionTargetId(firstNodeId)).toBe(firstNodeId);
  });

  test("focused groups allow direct selection of deeply nested descendants", () => {
    const editor = createEditor();
    const firstNodeId = createTextNode(editor, {
      text: "First",
      x: 520,
      y: 320,
    });
    const secondNodeId = createTextNode(editor, {
      text: "Second",
      x: 760,
      y: 520,
    });

    editor.selection.set([firstNodeId, secondNodeId]);
    editor.nodes.group();
    const innerGroupNodeId = editor.selection.id;
    const thirdNodeId = createTextNode(editor, {
      text: "Third",
      x: 1000,
      y: 640,
    });

    editor.selection.set([innerGroupNodeId, thirdNodeId]);
    editor.nodes.group();
    const outerGroupNodeId = editor.selection.id;

    expect(editor.nodes.getSelectionTargetId(firstNodeId)).toBe(
      outerGroupNodeId
    );

    editor.selection.setFocusedGroup(outerGroupNodeId);

    expect(editor.nodes.getSelectionTargetId(firstNodeId)).toBe(firstNodeId);
    expect(editor.nodes.getSelectionTargetId(innerGroupNodeId)).toBe(
      innerGroupNodeId
    );
    expect(editor.nodes.getSelectionTargetId(thirdNodeId)).toBe(thirdNodeId);
  });

  test("exiting focused group selects the group and clears child selection", () => {
    const editor = createEditor();
    const firstNodeId = createTextNode(editor, {
      text: "First",
      x: 520,
      y: 320,
    });
    const secondNodeId = createTextNode(editor, {
      text: "Second",
      x: 760,
      y: 520,
    });

    editor.selection.set([firstNodeId, secondNodeId]);
    editor.nodes.group();

    const groupNodeId = editor.selection.id;
    editor.selection.setFocusedGroup(groupNodeId);
    editor.selection.select(firstNodeId);

    editor.selection.exitGroupFocus();

    expect(editor.selection.focusedGroupId).toBeNull();
    expect(editor.selection.ids).toEqual([groupNodeId]);
  });

  test("deleting the last child removes the now-empty group", () => {
    const editor = createEditor();
    const firstNodeId = createTextNode(editor, {
      text: "First child",
      x: 520,
      y: 320,
    });
    const secondNodeId = createTextNode(editor, {
      text: "Second child",
      x: 760,
      y: 520,
    });

    editor.selection.set([firstNodeId, secondNodeId]);
    editor.nodes.group();

    const groupNodeId = editor.selection.id;
    editor.selection.setFocusedGroup(groupNodeId);
    editor.selection.select(firstNodeId);
    editor.nodes.deleteSelected();
    editor.selection.select(secondNodeId);
    editor.nodes.deleteSelected();

    expect(editor.nodes.get(groupNodeId)).toBeNull();
  });
});

const createEditor = () => {
  const editor = new Editor();

  editor.nodes.fonts.applyLocalCatalog({
    error: "",
    fonts: [{ ...ARIAL_FONT, id: "arialmt" }],
    state: "ready",
  });

  return editor;
};

const createTextNode = (editor, { text, x, y }) => {
  editor.nodes.addText({ x, y });
  editor.tools.textEditing.setText(text);
  editor.tools.textEditing.finalize();

  if (!editor.selection.id) {
    throw new Error("Expected a selected node after creating text");
  }

  return editor.selection.id;
};
