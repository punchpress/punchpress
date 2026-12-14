import { describe, expect, test } from "bun:test";
import {
  createDefaultArtboardNode,
  createDefaultShapeNode,
  Editor,
} from "@punchpress/engine";

const ARIAL_FONT = {
  family: "Arial",
  fullName: "Arial",
  postscriptName: "ArialMT",
  style: "Regular",
} as const;

describe("Editor selection commands", () => {
  test("keeps exactly one active layer for every non-empty document", () => {
    const editor = new Editor();
    const firstNode = {
      ...createDefaultShapeNode(),
      id: "first-shape",
    };
    const secondNode = {
      ...createDefaultShapeNode(),
      id: "second-shape",
    };

    expect(editor.nodes.activeLayerId).toBeNull();

    editor.nodes.insert([firstNode, secondNode]);

    expect(editor.nodes.activeLayerId).toBe(secondNode.id);

    editor.getState().loadNodes([firstNode]);

    expect(editor.nodes.activeLayerId).toBe(firstNode.id);

    editor.getState().loadNodes([]);

    expect(editor.nodes.activeLayerId).toBeNull();
  });

  test("clears canvas transform selection without clearing the active layer", () => {
    const editor = new Editor();
    const firstNode = {
      ...createDefaultShapeNode(),
      id: "first-shape",
    };
    const secondNode = {
      ...createDefaultShapeNode(),
      id: "second-shape",
    };

    editor.nodes.insert([firstNode, secondNode]);
    editor.selection.select(firstNode.id);
    editor.selection.clear();

    expect(editor.selection.ids).toEqual([]);
    expect(editor.nodes.activeLayerId).toBe(firstNode.id);
    expect(editor.selection.getBounds()).toBeNull();
    expect(editor.nodes.getLayerRow(firstNode.id)).toMatchObject({
      isActive: true,
      isSelected: false,
    });
    expect(editor.getDebugDump()).toMatchObject({
      activeLayerId: firstNode.id,
      selection: {
        ids: [],
        primaryId: null,
      },
    });
  });

  test("activates the nearest surviving sibling or parent Frame after deletion", () => {
    const editor = new Editor();
    const frame = {
      ...createDefaultArtboardNode(),
      id: "frame",
    };
    const firstNode = {
      ...createDefaultShapeNode(),
      id: "first-shape",
      parentId: frame.id,
    };
    const activeNode = {
      ...createDefaultShapeNode(),
      id: "active-shape",
      parentId: frame.id,
    };
    const nextNode = {
      ...createDefaultShapeNode(),
      id: "next-shape",
      parentId: frame.id,
    };
    const unrelatedNode = {
      ...createDefaultShapeNode(),
      id: "unrelated-shape",
    };

    editor.nodes.insert([
      frame,
      firstNode,
      activeNode,
      nextNode,
      unrelatedNode,
    ]);
    editor.selection.select(activeNode.id);
    editor.nodes.deleteSelected();

    expect(editor.nodes.activeLayerId).toBe(nextNode.id);

    editor.selection.select(nextNode.id);
    editor.nodes.deleteSelected();

    expect(editor.nodes.activeLayerId).toBe(firstNode.id);

    editor.selection.select(firstNode.id);
    editor.nodes.deleteSelected();

    expect(editor.nodes.activeLayerId).toBe(frame.id);

    editor.selection.select(frame.id);
    editor.nodes.deleteSelected();

    expect(editor.nodes.activeLayerId).toBe(unrelatedNode.id);

    editor.selection.select(unrelatedNode.id);
    editor.nodes.deleteSelected();

    expect(editor.nodes.activeLayerId).toBeNull();
  });

  test("activates the remaining primary when toggling the active layer off", () => {
    const editor = new Editor();
    const firstNode = {
      ...createDefaultShapeNode(),
      id: "first-shape",
    };
    const secondNode = {
      ...createDefaultShapeNode(),
      id: "second-shape",
    };

    editor.nodes.insert([firstNode, secondNode]);
    editor.selection.set([firstNode.id, secondNode.id]);

    expect(editor.selection.id).toBe(secondNode.id);
    expect(editor.nodes.activeLayerId).toBe(secondNode.id);

    editor.selection.toggle(secondNode.id);

    expect(editor.selection.ids).toEqual([firstNode.id]);
    expect(editor.selection.id).toBe(firstNode.id);
    expect(editor.nodes.activeLayerId).toBe(firstNode.id);

    editor.selection.toggle(firstNode.id);

    expect(editor.selection.ids).toEqual([]);
    expect(editor.nodes.activeLayerId).toBe(firstNode.id);
  });

  test("selects, toggles, deselects, and clears selection through the debug dump", () => {
    const editor = createEditor();
    const firstNodeId = createTextNode(editor, {
      text: "First node",
      x: 520,
      y: 320,
    });
    const secondNodeId = createTextNode(editor, {
      text: "Second node",
      x: 760,
      y: 520,
    });

    editor.selection.select(firstNodeId);
    expect(editor.getDebugDump().selection).toMatchObject({
      ids: [firstNodeId],
      primaryId: firstNodeId,
    });

    editor.selection.toggle(secondNodeId);
    expect(editor.getDebugDump().selection).toMatchObject({
      ids: [firstNodeId, secondNodeId],
      primaryId: secondNodeId,
    });

    editor.selection.deselect(firstNodeId);
    expect(editor.getDebugDump().selection).toMatchObject({
      ids: [secondNodeId],
      primaryId: secondNodeId,
    });

    editor.selection.clear();
    expect(editor.getDebugDump().selection).toMatchObject({
      ids: [],
      primaryId: null,
    });
  });

  test("selecting another node finalizes the current text edit", () => {
    const editor = createEditor();
    const editingNodeId = createTextNode(editor, {
      text: "Original text",
      x: 520,
      y: 320,
    });
    const otherNodeId = createTextNode(editor, {
      text: "Other node",
      x: 760,
      y: 520,
    });

    editor.tools.textEditing.start(editor.nodes.get(editingNodeId));
    editor.tools.textEditing.setText("Edited text");
    editor.selection.select(otherNodeId);

    const dump = editor.getDebugDump();
    const editingNode = dump.nodes.find((node) => node.id === editingNodeId);

    expect(editor.tools.textEditing.nodeId).toBeNull();
    expect(dump.selection).toMatchObject({
      ids: [otherNodeId],
      primaryId: otherNodeId,
    });
    expect(editingNode?.text).toBe("Edited text");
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
