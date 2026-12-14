import { describe, expect, test } from "bun:test";
import { Editor } from "@punchpress/engine";

const ARIAL_FONT = {
  family: "Arial",
  fullName: "Arial",
  postscriptName: "ArialMT",
  style: "Regular",
} as const;

describe("Editor layer actions", () => {
  test("bringToFront keeps grouped layer order stable", () => {
    const editor = createEditor();
    const backNodeId = createTextNode(editor, {
      text: "Shift back",
      x: 360,
      y: 260,
    });
    const middleNodeId = createTextNode(editor, {
      text: "Shift middle",
      x: 520,
      y: 340,
    });
    const frontNodeId = createTextNode(editor, {
      text: "Shift front",
      x: 680,
      y: 420,
    });

    editor.selection.set([backNodeId, middleNodeId]);
    editor.nodes.bringToFront();

    expect(editor.getDebugDump().nodes.map((node) => node.id)).toEqual([
      frontNodeId,
      backNodeId,
      middleNodeId,
    ]);
    expect(editor.getDebugDump().selection).toMatchObject({
      ids: [backNodeId, middleNodeId],
      primaryId: middleNodeId,
    });
  });

  test("duplicate duplicates a grouped selection and selects the duplicates", () => {
    const editor = createEditor();
    const backNodeId = createTextNode(editor, {
      text: "Shift back",
      x: 360,
      y: 260,
    });
    const middleNodeId = createTextNode(editor, {
      text: "Shift middle",
      x: 520,
      y: 340,
    });
    const frontNodeId = createTextNode(editor, {
      text: "Shift front",
      x: 680,
      y: 420,
    });

    editor.selection.set([backNodeId, middleNodeId]);
    editor.nodes.bringToFront();

    const beforeDump = editor.getDebugDump();
    const beforeBack = getDebugNode(beforeDump, backNodeId);
    const beforeMiddle = getDebugNode(beforeDump, middleNodeId);

    editor.nodes.duplicate();

    const afterDump = editor.getDebugDump();
    const duplicateIds = afterDump.selection.ids;

    expect(afterDump.nodes).toHaveLength(5);
    expect(duplicateIds).toHaveLength(2);
    expect(afterDump.nodes.map((node) => node.id)).toEqual([
      frontNodeId,
      backNodeId,
      duplicateIds[0],
      middleNodeId,
      duplicateIds[1],
    ]);

    const backDuplicate = getDebugNode(afterDump, duplicateIds[0]);
    const middleDuplicate = getDebugNode(afterDump, duplicateIds[1]);

    expect(backDuplicate.text).toBe("Shift back");
    expect(backDuplicate.transform.x).toBeCloseTo(
      beforeBack.transform.x + 120,
      6
    );
    expect(backDuplicate.transform.y).toBeCloseTo(
      beforeBack.transform.y + 120,
      6
    );
    expect(middleDuplicate.text).toBe("Shift middle");
    expect(middleDuplicate.transform.x).toBeCloseTo(
      beforeMiddle.transform.x + 120,
      6
    );
    expect(middleDuplicate.transform.y).toBeCloseTo(
      beforeMiddle.transform.y + 120,
      6
    );
  });

  test("duplicate keeps a focused group child inside its group", () => {
    const editor = createEditor();
    const firstChildId = createTextNode(editor, {
      text: "Child one",
      x: 220,
      y: 180,
    });
    const secondChildId = createTextNode(editor, {
      text: "Child two",
      x: 380,
      y: 260,
    });

    editor.selection.set([firstChildId, secondChildId]);
    editor.nodes.group();

    const groupId = editor.selection.id;
    if (!groupId) {
      throw new Error("Expected a selected group after grouping");
    }

    editor.selection.setFocusedGroup(groupId);
    editor.selection.select(firstChildId);

    const originalChild = editor.nodes.get(firstChildId);
    if (!originalChild) {
      throw new Error("Expected grouped child to exist");
    }

    editor.nodes.duplicate();

    const duplicateId = editor.selection.id;
    if (!duplicateId) {
      throw new Error("Expected a selected duplicate");
    }

    const duplicate = editor.nodes.get(duplicateId);
    if (!duplicate) {
      throw new Error("Expected duplicate node to exist");
    }

    expect(duplicate.parentId).toBe(groupId);
    expect(duplicate.transform.x).toBeCloseTo(
      originalChild.transform.x + 120,
      6
    );
    expect(duplicate.transform.y).toBeCloseTo(
      originalChild.transform.y + 120,
      6
    );
    expect(editor.nodes.getChildIds(groupId)).toHaveLength(3);
  });

  test("beginSelectionDrag duplicates a multiselection without offset before move", () => {
    const editor = createEditor();
    const backNodeId = createTextNode(editor, {
      text: "Shift back",
      x: 360,
      y: 260,
    });
    const middleNodeId = createTextNode(editor, {
      text: "Shift middle",
      x: 520,
      y: 340,
    });
    createTextNode(editor, {
      text: "Shift front",
      x: 680,
      y: 420,
    });

    editor.selection.set([backNodeId, middleNodeId]);

    const beforeBack = editor.nodes.get(backNodeId);
    const beforeMiddle = editor.nodes.get(middleNodeId);
    if (!(beforeBack && beforeMiddle)) {
      throw new Error("Expected selected nodes to exist");
    }

    const dragSession = editor.selection.transform.beginDrag({
      duplicate: true,
    });

    if (!dragSession) {
      throw new Error("Expected a drag session for multiselection duplicate");
    }

    editor.selection.transform.updateDrag(dragSession, {
      delta: { x: 110, y: 70 },
    });
    editor.selection.transform.endDrag(dragSession);

    const duplicateIds = editor.selection.ids;
    const backDuplicate = editor.nodes.get(duplicateIds[0]);
    const middleDuplicate = editor.nodes.get(duplicateIds[1]);
    const backAfter = editor.nodes.get(backNodeId);
    const middleAfter = editor.nodes.get(middleNodeId);

    expect(editor.getDebugDump().nodes).toHaveLength(5);
    expect(duplicateIds).toHaveLength(2);
    expect(backAfter?.transform.x).toBeCloseTo(beforeBack.transform.x, 6);
    expect(backAfter?.transform.y).toBeCloseTo(beforeBack.transform.y, 6);
    expect(middleAfter?.transform.x).toBeCloseTo(beforeMiddle.transform.x, 6);
    expect(middleAfter?.transform.y).toBeCloseTo(beforeMiddle.transform.y, 6);
    expect(backDuplicate?.transform.x).toBeCloseTo(
      beforeBack.transform.x + 110,
      6
    );
    expect(backDuplicate?.transform.y).toBeCloseTo(
      beforeBack.transform.y + 70,
      6
    );
    expect(middleDuplicate?.transform.x).toBeCloseTo(
      beforeMiddle.transform.x + 110,
      6
    );
    expect(middleDuplicate?.transform.y).toBeCloseTo(
      beforeMiddle.transform.y + 70,
      6
    );
  });

  test("beginSelectionDrag keeps a focused group child inside its group", () => {
    const editor = createEditor();
    const firstChildId = createTextNode(editor, {
      text: "Child one",
      x: 220,
      y: 180,
    });
    const secondChildId = createTextNode(editor, {
      text: "Child two",
      x: 380,
      y: 260,
    });

    editor.selection.set([firstChildId, secondChildId]);
    editor.nodes.group();

    const groupId = editor.selection.id;
    if (!groupId) {
      throw new Error("Expected a selected group after grouping");
    }

    editor.selection.setFocusedGroup(groupId);
    editor.selection.select(firstChildId);

    const originalChild = editor.nodes.get(firstChildId);
    if (!originalChild) {
      throw new Error("Expected grouped child to exist");
    }

    const dragSession = editor.selection.transform.beginDrag({
      duplicate: true,
    });

    if (!dragSession) {
      throw new Error("Expected a drag session for focused child duplicate");
    }

    editor.selection.transform.updateDrag(dragSession, {
      delta: { x: 80, y: 50 },
    });
    editor.selection.transform.endDrag(dragSession);

    const duplicateId = editor.selection.id;
    const duplicate = duplicateId ? editor.nodes.get(duplicateId) : null;
    const originalAfter = editor.nodes.get(firstChildId);

    expect(editor.selection.focusedGroupId).toBe(groupId);
    expect(duplicate?.parentId).toBe(groupId);
    expect(originalAfter?.transform.x).toBeCloseTo(
      originalChild.transform.x,
      6
    );
    expect(originalAfter?.transform.y).toBeCloseTo(
      originalChild.transform.y,
      6
    );
    expect(duplicate?.transform.x).toBeCloseTo(
      originalChild.transform.x + 80,
      6
    );
    expect(duplicate?.transform.y).toBeCloseTo(
      originalChild.transform.y + 50,
      6
    );
  });

  test("toggleVisibility hides a selected layer without clearing selection", () => {
    const editor = createEditor();
    const nodeId = createTextNode(editor, {
      text: "Hide me",
      x: 520,
      y: 340,
    });

    editor.nodes.toggleVisibility(nodeId);

    const dump = editor.getDebugDump();
    const node = getDebugNode(dump, nodeId);

    expect(node.visible).toBe(false);
    expect(dump.selection).toMatchObject({
      ids: [nodeId],
      primaryId: nodeId,
    });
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

const getDebugNode = (dump, nodeId) => {
  const node = dump.nodes.find((item) => item.id === nodeId);

  if (!node) {
    throw new Error(`Missing node ${nodeId} in debug dump`);
  }

  return node;
};
