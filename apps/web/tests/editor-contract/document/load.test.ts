import { describe, expect, test } from "bun:test";
import {
  createDefaultGroupNode,
  createDefaultShapeNode,
  Editor,
} from "@punchpress/engine";
import {
  createPunchPackage,
  DocumentParseError,
  DocumentValidationError,
  getSnapshotNodes,
  LEGACY_DOCUMENT_VERSION,
  loadPunchPackageContents,
  parseDesignDocument,
  parsePunchFile,
  UnsupportedDocumentVersionError,
} from "@punchpress/punch-schema";
import { readZipArchive } from "../../../../../packages/punch-schema/src/zip";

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

describe("Punch package", () => {
  test("stores image payloads as package assets and hydrates them on load", () => {
    const src =
      "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADElEQVR42mP8z8BQDwAFgwJ/lhL1WQAAAABJRU5ErkJggg==";
    const contents = JSON.stringify({
      assets: {},
      version: LEGACY_DOCUMENT_VERSION,
      nodes: [
        {
          assetId: "asset_image_node",
          height: 1,
          id: "image-node",
          mimeType: "image/png",
          name: "Pixel",
          opacity: 1,
          parentId: "root",
          src,
          transform: {
            rotation: 0,
            scaleX: 1,
            scaleY: 1,
            x: 0,
            y: 0,
          },
          type: "image",
          visible: true,
          width: 1,
        },
      ],
    });

    const packageBytes = createPunchPackage(contents);
    const hydrated = parsePunchFile(loadPunchPackageContents(packageBytes));
    const imageNode = getSnapshotNodes(hydrated)[0];

    expect(imageNode.type).toBe("image");
    expect(imageNode.type === "image" ? imageNode.src : null).toBe(src);
    expect(hydrated.store["asset:asset_image_node"]).toMatchObject({
      props: { mimeType: "image/png", src },
      typeName: "asset",
    });
    expect([...readZipArchive(packageBytes).keys()]).toContain(
      "assets/raster/asset_image_node.png"
    );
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
