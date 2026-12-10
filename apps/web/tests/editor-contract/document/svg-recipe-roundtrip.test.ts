import { describe, expect, test } from "bun:test";
import { createSolidAppearance, Editor } from "@punchpress/engine";
import {
  DocumentParseError,
  extractEmbeddedDocumentJson,
  getSnapshotNodes,
  LEGACY_DOCUMENT_VERSION,
  parseEmbeddedPunchFile,
  UnsupportedDocumentVersionError,
} from "@punchpress/punch-schema";

// Mirrors escapeMetadata from packages/engine/src/document/export.ts
const escapeMetadata = (value: string) =>
  value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");

const wrapInSvgMetadata = (documentJson: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg"><metadata><punchpress-document version="${LEGACY_DOCUMENT_VERSION}">${escapeMetadata(documentJson)}</punchpress-document></metadata></svg>`;

describe("extractEmbeddedDocumentJson", () => {
  test("returns null when no punchpress-document tag is present", () => {
    expect(extractEmbeddedDocumentJson("<svg></svg>")).toBeNull();
    expect(extractEmbeddedDocumentJson("")).toBeNull();
  });

  test("returns null when opening tag present but closing tag missing", () => {
    const malformed =
      '<svg><metadata><punchpress-document version="1.9">oops</svg>';
    expect(extractEmbeddedDocumentJson(malformed)).toBeNull();
  });

  test("extracts and unescapes JSON from a well-formed SVG", () => {
    const doc = JSON.stringify({ version: LEGACY_DOCUMENT_VERSION, nodes: [] });
    const svg = wrapInSvgMetadata(doc);
    const result = extractEmbeddedDocumentJson(svg);
    expect(result).toBe(doc);
  });

  test("correctly unescapes special characters (amp last, inverts escapeMetadata)", () => {
    const special = `A & <B> "C"`;
    const escaped = escapeMetadata(special);
    const svg = `<svg><metadata><punchpress-document version="${LEGACY_DOCUMENT_VERSION}">${escaped}</punchpress-document></metadata></svg>`;
    expect(extractEmbeddedDocumentJson(svg)).toBe(special);
  });
});

describe("parseEmbeddedPunchFile", () => {
  test("returns null when no metadata is present", () => {
    expect(parseEmbeddedPunchFile("<svg></svg>")).toBeNull();
  });

  test("throws DocumentParseError for corrupt inner JSON", () => {
    const svg =
      `<svg><metadata><punchpress-document version="${LEGACY_DOCUMENT_VERSION}">` +
      escapeMetadata("{not: valid json}") +
      "</punchpress-document></metadata></svg>";
    expect(() => parseEmbeddedPunchFile(svg)).toThrow(DocumentParseError);
  });

  test("throws UnsupportedDocumentVersionError for unsupported embedded version", () => {
    const badVersionDoc = JSON.stringify({
      version: "2.0",
      nodes: [],
    });
    const svg = wrapInSvgMetadata(badVersionDoc);
    expect(() => parseEmbeddedPunchFile(svg)).toThrow(
      UnsupportedDocumentVersionError
    );
  });

  test("end-to-end: exportDocument embeds recipe that round-trips back to the original document", async () => {
    const editor = new Editor();
    editor.setNextShapeKind("star");
    editor.addShapeNode({ x: 480, y: 360 });

    const originalSnapshot = editor.getSnapshot();
    const svg = await editor.exportDocument();

    const recovered = parseEmbeddedPunchFile(svg);

    expect(recovered).not.toBeNull();
    expect(recovered).toEqual(originalSnapshot);
  });

  test("text node with special characters round-trips without corruption", () => {
    const VALID_DOCUMENT = {
      version: LEGACY_DOCUMENT_VERSION,
      nodes: [
        {
          id: "node_1",
          parentId: "root",
          type: "text",
          text: `A & <B> "C"`,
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
          appearance: createSolidAppearance({ fill: "#000000" }),
          visible: true,
          warp: { kind: "none" },
        },
      ],
    };

    const svg = wrapInSvgMetadata(JSON.stringify(VALID_DOCUMENT));
    const recovered = parseEmbeddedPunchFile(svg);

    expect(recovered).not.toBeNull();
    const [node] = recovered ? getSnapshotNodes(recovered) : [];
    expect(node?.type === "text" ? node.text : null).toBe(`A & <B> "C"`);
  });
});
