import { describe, expect, test } from "bun:test";
import { createSolidAppearance, Editor } from "@punchpress/engine";
import {
  PUNCH_CLIPBOARD_MIME_TYPE,
  parseClipboardContent,
} from "@punchpress/punch-schema";

const ARIAL_FONT = {
  family: "Arial",
  fullName: "Arial",
  postscriptName: "ArialMT",
  style: "Regular",
} as const;

describe("Editor clipboard", () => {
  test("copySelection and pasteClipboardContent duplicate the selected nodes", () => {
    const editor = createEditor();
    const firstNodeId = createTextNode(editor, {
      text: "Copy me",
      x: 360,
      y: 260,
    });
    const secondNodeId = createTextNode(editor, {
      text: "Me too",
      x: 520,
      y: 340,
    });

    editor.selection.set([firstNodeId, secondNodeId]);

    const content = editor.document.clipboard.copy();
    editor.document.clipboard.paste(content);

    const dump = editor.getDebugDump();
    const pastedNodeIds = dump.selection.ids;
    const firstPasted = getDebugNode(dump, pastedNodeIds[0]);
    const secondPasted = getDebugNode(dump, pastedNodeIds[1]);

    expect(pastedNodeIds).toHaveLength(2);
    expect(dump.nodes).toHaveLength(4);
    expect(firstPasted.id).not.toBe(firstNodeId);
    expect(secondPasted.id).not.toBe(secondNodeId);
    expect(firstPasted.text).toBe("Copy me");
    expect(secondPasted.text).toBe("Me too");
    expect(firstPasted.transform.x).toBeCloseTo(480, 6);
    expect(firstPasted.transform.y).toBeCloseTo(420, 6);
    expect(secondPasted.transform.x).toBeCloseTo(640, 6);
    expect(secondPasted.transform.y).toBeCloseTo(500, 6);
  });

  test("pasteText creates a selected text node from external plain text", () => {
    const editor = createEditor();

    editor.document.clipboard.pasteText("  hello\nworld  ");

    const dump = editor.getDebugDump();
    const pastedNodeId = dump.selection.primaryId;
    const pastedNode = getDebugNode(dump, pastedNodeId);

    expect(dump.nodes).toHaveLength(1);
    expect(pastedNode.text).toBe("hello world");
    expect(pastedNode.warp).toEqual({
      kind: "none",
    });
  });

  test("repeated paste steps the same clipboard payload forward", () => {
    const editor = createEditor();
    const originalNodeId = createTextNode(editor, {
      text: "Step me",
      x: 360,
      y: 260,
    });

    editor.selection.set([originalNodeId]);

    const content = editor.document.clipboard.copy();
    editor.document.clipboard.paste(content);

    const firstPasteNode = getDebugNode(
      editor.getDebugDump(),
      editor.getDebugDump().selection.primaryId
    );

    editor.document.clipboard.paste(content);

    const secondPasteNode = getDebugNode(
      editor.getDebugDump(),
      editor.getDebugDump().selection.primaryId
    );

    expect(firstPasteNode.transform.x).toBeCloseTo(480, 6);
    expect(firstPasteNode.transform.y).toBeCloseTo(420, 6);
    expect(secondPasteNode.transform.x).toBeCloseTo(600, 6);
    expect(secondPasteNode.transform.y).toBeCloseTo(540, 6);
  });

  test("pasteClipboardContent recenters a shape-only payload into the viewport", () => {
    const editor = createEditor();

    attachViewport(editor);
    editor.nodes.addShape({ x: 5000, y: 5000 }, "polygon");

    const originalNodeId = editor.selection.id;

    if (!originalNodeId) {
      throw new Error("Expected a selected shape node");
    }

    const content = editor.document.clipboard.copy();
    editor.document.clipboard.paste(content);

    const dump = editor.getDebugDump();
    const pastedNode = getDebugNode(dump, dump.selection.primaryId);

    expect(pastedNode.id).not.toBe(originalNodeId);
    expect(pastedNode.type).toBe("shape");
    expect(pastedNode.shape).toBe("polygon");
    expect(pastedNode.transform.x).toBeCloseTo(500, 6);
    expect(pastedNode.transform.y).toBeCloseTo(400, 6);
  });

  test("pasteClipboardContent recenters mixed text and shape payloads using both node bounds", () => {
    const editor = createEditor();

    attachViewport(editor);
    const textNodeId = createTextNode(editor, {
      text: "A",
      x: 5000,
      y: 5000,
    });
    editor.nodes.addShape({ x: 5300, y: 5000 }, "polygon");

    const shapeNodeId = editor.selection.id;

    if (!shapeNodeId) {
      throw new Error("Expected a selected shape node");
    }

    editor.selection.set([textNodeId, shapeNodeId]);

    const content = editor.document.clipboard.copy();
    editor.document.clipboard.paste(content);

    const dump = editor.getDebugDump();
    const pastedNodes = dump.selection.ids.map((nodeId) =>
      getDebugNode(dump, nodeId)
    );
    const pastedTextNode = pastedNodes.find((node) => node.type === "text");
    const pastedShapeNode = pastedNodes.find((node) => node.type === "shape");

    expect(pastedTextNode?.id).not.toBe(textNodeId);
    expect(pastedShapeNode?.id).not.toBe(shapeNodeId);
    expect(pastedTextNode?.transform.x).toBeCloseTo(360, 6);
    expect(pastedTextNode?.transform.y).toBeCloseTo(432, 6);
    expect(pastedShapeNode?.transform.x).toBeCloseTo(660, 6);
    expect(pastedShapeNode?.transform.y).toBeCloseTo(400, 6);
  });

  test("a fresh copy of the same selection resets the paste step", () => {
    const editor = createEditor();
    const originalNodeId = createTextNode(editor, {
      text: "Reset me",
      x: 360,
      y: 260,
    });

    editor.selection.set([originalNodeId]);

    const firstContent = editor.document.clipboard.copy();
    editor.document.clipboard.paste(firstContent);

    const firstPasteNode = getDebugNode(
      editor.getDebugDump(),
      editor.getDebugDump().selection.primaryId
    );

    editor.selection.set([originalNodeId]);

    const secondContent = editor.document.clipboard.copy();
    editor.document.clipboard.paste(secondContent);

    const secondPasteNode = getDebugNode(
      editor.getDebugDump(),
      editor.getDebugDump().selection.primaryId
    );

    expect(firstPasteNode.transform.x).toBeCloseTo(480, 6);
    expect(firstPasteNode.transform.y).toBeCloseTo(420, 6);
    expect(secondPasteNode.transform.x).toBeCloseTo(480, 6);
    expect(secondPasteNode.transform.y).toBeCloseTo(420, 6);
  });

  test("clipboard parsing accepts nodes missing opacity", () => {
    const content = parseClipboardContent(
      JSON.stringify({
        nodes: [
          {
            appearance: createSolidAppearance({ fill: "#000000" }),
            height: 10,
            id: "shape-node",
            parentId: "root",
            shape: "polygon",
            transform: {
              rotation: 0,
              scaleX: 1,
              scaleY: 1,
              x: 0,
              y: 0,
            },
            type: "shape",
            visible: true,
            width: 10,
          },
        ],
        rootNodeIds: ["shape-node"],
        type: PUNCH_CLIPBOARD_MIME_TYPE,
        version: 1,
      })
    );

    expect(content.nodes[0].opacity).toBe(1);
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

const attachViewport = (editor) => {
  editor.hostRef = {
    getBoundingClientRect: () => ({
      height: 800,
      width: 1000,
    }),
    querySelector: () => null,
  };
  editor.viewerRef = {
    getScrollLeft: () => 0,
    getScrollTop: () => 0,
  };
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
