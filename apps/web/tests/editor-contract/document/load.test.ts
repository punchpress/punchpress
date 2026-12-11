import { describe, expect, test } from "bun:test";
import {
  createDefaultGroupNode,
  createDefaultShapeNode,
  Editor,
} from "@punchpress/engine";
import {
  DocumentParseError,
  DocumentValidationError,
  LEGACY_DOCUMENT_VERSION,
  parseDesignDocument,
  UnsupportedDocumentVersionError,
} from "@punchpress/punch-schema";

const VALID_DOCUMENT = {
  version: LEGACY_DOCUMENT_VERSION,
  nodes: [
    {
      id: "node_1",
      parentId: "root",
      type: "text",
      text: "TEST",
      font: {
        family: "Test Sans",
        fullName: "Test Sans Regular",
        postscriptName: "TestSans-Regular",
        style: "Regular",
      },
      transform: {
        x: 100,
        y: 200,
        rotation: 0,
        scaleX: 1,
        scaleY: 1,
      },
      fontSize: 120,
      tracking: 0,
      appearance: {
        fills: [
          {
            enabled: true,
            id: "fill-1",
            opacity: 1,
            paint: { color: "#000000", kind: "solid" },
          },
        ],
        strokes: [],
      },
      visible: true,
      warp: {
        kind: "none",
      },
    },
  ],
} as const;

describe("parseDesignDocument", () => {
  test("accepts the valid fixture document", () => {
    expect(() =>
      parseDesignDocument(JSON.stringify(VALID_DOCUMENT))
    ).not.toThrow();
  });

  test("rejects invalid JSON", () => {
    expect(() => parseDesignDocument("{")).toThrow(DocumentParseError);
  });

  test("rejects unsupported versions", () => {
    expect(() =>
      parseDesignDocument(
        JSON.stringify({
          ...VALID_DOCUMENT,
          version: "2.0",
        })
      )
    ).toThrow(UnsupportedDocumentVersionError);
  });

  test("rejects duplicate node ids", () => {
    expect(() =>
      parseDesignDocument(
        JSON.stringify({
          ...VALID_DOCUMENT,
          nodes: [...VALID_DOCUMENT.nodes, { ...VALID_DOCUMENT.nodes[0] }],
        })
      )
    ).toThrow(DocumentValidationError);
  });

  test("rejects previous document versions", () => {
    expect(() =>
      parseDesignDocument(
        JSON.stringify({
          ...VALID_DOCUMENT,
          version: "1.7",
        })
      )
    ).toThrow(UnsupportedDocumentVersionError);
  });
});

describe("record integrity on open", () => {
  test("a file whose nodes form a parent cycle is refused, not silently pruned", () => {
    const editor = new Editor();
    editor.insertNodes([
      { ...createDefaultGroupNode(), id: "a" },
      { ...createDefaultGroupNode(), id: "b", parentId: "a" },
      { ...createDefaultShapeNode(), id: "leaf", parentId: "b" },
    ]);
    const file = JSON.parse(editor.serializeDocument());
    file.records.find((record) => record.id === "a").parentId = "b";

    expect(() => new Editor().loadDocument(JSON.stringify(file))).toThrow();
  });
});
