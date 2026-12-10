import type { ExportDocument } from "@punchpress/engine";
import {
  getSnapshotNodes,
  isPunchPackageBytes,
  loadPunchPackageContents,
  parsePunchFile,
} from "@punchpress/punch-schema";

// Package bytes or JSON text → paint-ordered nodes with image `src` joined
// from their assets, the shape the engine export reads.
export const readDocument = (document: Uint8Array | string): ExportDocument => {
  const contents = readContents(document);

  return { contents, nodes: getSnapshotNodes(parsePunchFile(contents)) };
};

const readContents = (document: Uint8Array | string) => {
  if (typeof document === "string") {
    return document;
  }

  return isPunchPackageBytes(document)
    ? loadPunchPackageContents(document)
    : new TextDecoder().decode(document);
};
