import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import type { ExportDocument } from "@punchpress/engine";
import {
  getSnapshotNodes,
  isPunchPackageBytes,
  loadPunchPackageContents,
  type NodeDocument,
  parsePunchFile,
} from "@punchpress/punch-schema";

// Package bytes or JSON text → paint-ordered nodes with image `src` joined
// from their assets, the shape the engine export reads.
export const readDocument = async (
  document: Uint8Array | string
): Promise<ExportDocument> => {
  const contents = readContents(document);

  const nodes = await Promise.all(
    getSnapshotNodes(parsePunchFile(contents)).map(inlineImageSource)
  );

  return { contents, nodes };
};

const readContents = (document: Uint8Array | string) => {
  if (typeof document === "string") {
    return document;
  }

  return isPunchPackageBytes(document)
    ? loadPunchPackageContents(document)
    : new TextDecoder().decode(document);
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
