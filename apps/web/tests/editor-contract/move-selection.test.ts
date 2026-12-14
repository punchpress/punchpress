import { describe, expect, test } from "bun:test";
import { Editor } from "@punchpress/engine";

const ARIAL_FONT = {
  family: "Arial",
  fullName: "Arial",
  postscriptName: "ArialMT",
  style: "Regular",
} as const;

describe("Editor.moveSelectionBy", () => {
  test("moves a selected text node and its frame by the requested delta", () => {
    const editor = new Editor();
    editor.nodes.fonts.applyLocalCatalog({
      error: "",
      fonts: [{ ...ARIAL_FONT, id: "arialmt" }],
      state: "ready",
    });

    editor.nodes.addText({ x: 600, y: 450 });
    editor.tools.textEditing.setText("Move me");
    editor.tools.textEditing.finalize();

    const nodeId = editor.selection.id;
    if (!nodeId) {
      throw new Error("Expected a selected node after creating text");
    }

    const beforeDump = editor.getDebugDump();
    const beforeNode = getDebugNode(beforeDump, nodeId);

    const movedNodeIds = editor.selection.transform.moveBy({ x: 140, y: 80 });

    const afterDump = editor.getDebugDump();
    const afterNode = getDebugNode(afterDump, nodeId);

    expect(movedNodeIds).toEqual([nodeId]);
    expect(afterDump.selection.primaryId).toBe(nodeId);
    expect(afterNode.transform.x - beforeNode.transform.x).toBeCloseTo(140, 6);
    expect(afterNode.transform.y - beforeNode.transform.y).toBeCloseTo(80, 6);
    expect(afterNode.frame?.bounds.minX).toBeCloseTo(
      (beforeNode.frame?.bounds.minX ?? 0) + 140,
      6
    );
    expect(afterNode.frame?.bounds.minY).toBeCloseTo(
      (beforeNode.frame?.bounds.minY ?? 0) + 80,
      6
    );
    expect(afterNode.frame?.bounds.maxX).toBeCloseTo(
      (beforeNode.frame?.bounds.maxX ?? 0) + 140,
      6
    );
    expect(afterNode.frame?.bounds.maxY).toBeCloseTo(
      (beforeNode.frame?.bounds.maxY ?? 0) + 80,
      6
    );
  });
});

const getDebugNode = (dump, nodeId) => {
  const node = dump.nodes.find((item) => item.id === nodeId);

  if (!node) {
    throw new Error(`Missing node ${nodeId} in debug dump`);
  }

  return node;
};
