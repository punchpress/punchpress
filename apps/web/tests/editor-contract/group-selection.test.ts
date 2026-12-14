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
    editor.groupSelected();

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
    editor.groupSelected();

    const groupNodeId = editor.selection.id;

    expect(editor.getSelectionTargetNodeId(firstNodeId)).toBe(groupNodeId);

    editor.selection.setFocusedGroup(groupNodeId);

    expect(editor.getSelectionTargetNodeId(firstNodeId)).toBe(firstNodeId);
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
    editor.groupSelected();
    const innerGroupNodeId = editor.selection.id;
    const thirdNodeId = createTextNode(editor, {
      text: "Third",
      x: 1000,
      y: 640,
    });

    editor.selection.set([innerGroupNodeId, thirdNodeId]);
    editor.groupSelected();
    const outerGroupNodeId = editor.selection.id;

    expect(editor.getSelectionTargetNodeId(firstNodeId)).toBe(outerGroupNodeId);

    editor.selection.setFocusedGroup(outerGroupNodeId);

    expect(editor.getSelectionTargetNodeId(firstNodeId)).toBe(firstNodeId);
    expect(editor.getSelectionTargetNodeId(innerGroupNodeId)).toBe(
      innerGroupNodeId
    );
    expect(editor.getSelectionTargetNodeId(thirdNodeId)).toBe(thirdNodeId);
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
    editor.groupSelected();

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
    editor.groupSelected();

    const groupNodeId = editor.selection.id;
    editor.selection.setFocusedGroup(groupNodeId);
    editor.selection.select(firstNodeId);
    editor.deleteSelected();
    editor.selection.select(secondNodeId);
    editor.deleteSelected();

    expect(editor.getNode(groupNodeId)).toBeNull();
  });
});

const createEditor = () => {
  const editor = new Editor();

  editor.applyLocalFontCatalog({
    error: "",
    fonts: [{ ...ARIAL_FONT, id: "arialmt" }],
    state: "ready",
  });

  return editor;
};

const createTextNode = (editor, { text, x, y }) => {
  editor.addTextNode({ x, y });
  editor.setEditingText(text);
  editor.finalizeEditing();

  if (!editor.selection.id) {
    throw new Error("Expected a selected node after creating text");
  }

  return editor.selection.id;
};
