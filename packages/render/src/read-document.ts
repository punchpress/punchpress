import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import {
  type ExportDocument,
  parseSvgDocument,
} from "@punchpress/engine";
import {
  getSnapshotNodes,
  type NodeDocument,
  parsePunchFile,
  serializePunchFile,
} from "@punchpress/punch-schema";

// Editable SVG text/bytes or snapshot JSON → paint-ordered nodes with image
// `src` joined from their assets, the shape the engine export reads.
export const readDocument = async (
  document: Uint8Array | string
): Promise<ExportDocument> => {
  const text =
    typeof document === "string"
      ? document
      : new TextDecoder().decode(document);

  const trimmed = text.trimStart();
  if (trimmed.startsWith("<")) {
    const parsed = await parseSvgDocument(text);
    const nodes = await Promise.all(parsed.nodes.map(inlineImageSource));
    return {
      commentRecords: parsed.commentRecords,
      contents: serializePunchFile(parsed.snapshot),
      nodes,
    };
  }

  const nodes = await Promise.all(
    getSnapshotNodes(parsePunchFile(text)).map(inlineImageSource)
  );

  return { contents: text, nodes };
};

// SVG drawn through an <img> cannot fetch, so a host-stored asset URL becomes
// a data URL here or the render fails; it never draws as an empty layer.
const inlineImageSource = async (node: NodeDocument) => {
  if (node.type !== "image" || !node.src || node.src.startsWith("data:")) {
    return node;
  }

  const bytes = await readAssetBytes(node.src).catch((error: Error) => {
    throw new Error(
      `Could not read image ${node.id} from ${node.src}: ${error.message}`
    );
  });

  return {
    ...node,
    src: `data:${node.mimeType};base64,${Buffer.from(bytes).toString("base64")}`,
  };
};

const readAssetBytes = async (url: string) => {
  if (url.startsWith("file:")) {
    return readFile(fileURLToPath(url));
  }

  const response = await fetch(url);

  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }

  return new Uint8Array(await response.arrayBuffer());
};
