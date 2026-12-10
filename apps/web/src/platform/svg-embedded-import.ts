import type { NodeDocument } from "@punchpress/punch-schema";
import {
  getSnapshotNodes,
  parseEmbeddedPunchFile,
  serializePunchFile,
} from "@punchpress/punch-schema";

export type SvgEmbeddedImportResult =
  | {
      kind: "document";
      document: { nodes: NodeDocument[] };
      documentJson: string;
    }
  | { kind: "error"; error: unknown }
  | { kind: "none" };

/**
 * Attempts to extract and parse a punchpress design recipe embedded in an SVG.
 *
 * Returns:
 *   {kind: "document"} — valid embedded document found; open as new tab
 *   {kind: "error"}    — metadata present but corrupt/unsupported; surface error
 *   {kind: "none"}     — no metadata; fall back to geometry import
 */
export const tryParseEmbeddedDocument = (
  svgText: string
): SvgEmbeddedImportResult => {
  try {
    const snapshot = parseEmbeddedPunchFile(svgText);

    if (snapshot === null) {
      return { kind: "none" };
    }

    return {
      document: { nodes: getSnapshotNodes(snapshot) },
      documentJson: serializePunchFile(snapshot),
      kind: "document",
    };
  } catch (error) {
    return { kind: "error", error };
  }
};
