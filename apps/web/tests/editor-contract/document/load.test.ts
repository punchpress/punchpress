import { describe, expect, test } from "bun:test";
import {
  createDefaultGroupNode,
  createDefaultShapeNode,
  Editor,
} from "@punchpress/engine";
import {
  createPunchFileFromNodes,
  DocumentParseError,
  DocumentValidationError,
  parsePunchFile,
  UnsupportedDocumentVersionError,
} from "@punchpress/punch-schema";

const VALID_TEXT_NODE = {
  appearance: {
    fills: [
      {
        enabled: true,
        id: "fill-1",
        opacity: 1,
        paint: { color: "#000000", kind: "solid" as const },
      },
    ],
    strokes: [],
  },
  font: {
    family: "Test Sans",
    fullName: "Test Sans Regular",
    postscriptName: "TestSans-Regular",
    style: "Regular",
  },
  fontSize: 120,
  id: "node_1",
  opacity: 1,
  parentId: "root",
  text: "TEST",
  tracking: 0,
  transform: {
    rotation: 0,
    scaleX: 1,
    scaleY: 1,
    x: 100,
    y: 200,
  },
  type: "text" as const,
  visible: true,
  warp: {
    kind: "none" as const,
  },
};

const VALID_SNAPSHOT_JSON = createPunchFileFromNodes([VALID_TEXT_NODE]);

describe("parsePunchFile", () => {
  test("accepts a valid canonical snapshot", () => {
    expect(() => parsePunchFile(VALID_SNAPSHOT_JSON)).not.toThrow();
  });

  test("rejects invalid JSON", () => {
    expect(() => parsePunchFile("{")).toThrow(DocumentParseError);
  });

  test("rejects legacy versioned document payloads", () => {
    expect(() =>
      parsePunchFile(
        JSON.stringify({
          nodes: [VALID_TEXT_NODE],
          version: "1.12",
        })
      )
    ).toThrow(UnsupportedDocumentVersionError);
  });

  test("rejects unsupported snapshot format versions", () => {
    const snapshot = JSON.parse(VALID_SNAPSHOT_JSON);
    expect(() =>
      parsePunchFile(
        JSON.stringify({
          ...snapshot,
          punchFileFormatVersion: 99,
        })
      )
    ).toThrow(UnsupportedDocumentVersionError);
  });

  test("rejects duplicate record ids", () => {
    const snapshot = JSON.parse(VALID_SNAPSHOT_JSON);
    const nodeRecord = snapshot.records.find(
      (record) => record.typeName === "node"
    );
    expect(() =>
      parsePunchFile(
        JSON.stringify({
          ...snapshot,
          records: [...snapshot.records, nodeRecord],
        })
      )
    ).toThrow(DocumentValidationError);
  });
});

describe("record integrity on open", () => {
  test("a snapshot whose nodes form a parent cycle is refused, not silently pruned", () => {
    const editor = new Editor();
    editor.nodes.insert([
      { ...createDefaultGroupNode(), id: "a" },
      { ...createDefaultGroupNode(), id: "b", parentId: "a" },
      { ...createDefaultShapeNode(), id: "leaf", parentId: "b" },
    ]);
    const file = JSON.parse(editor.document.serialize());
    file.records.find((record) => record.id === "a").parentId = "b";

    expect(() => new Editor().document.load(JSON.stringify(file))).toThrow();
  });
});
