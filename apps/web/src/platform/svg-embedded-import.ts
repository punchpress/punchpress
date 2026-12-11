import { isPunchPressSvg, parseSvgDocument } from "@punchpress/engine";
import {
  type NodeDocument,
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
 * Attempts to parse an SVG containing inline PunchPress `punch:*` attributes.
 *
 * Returns:
 *   {kind: "document"} — PunchPress editable SVG found
 *   {kind: "error"}    — `punch:*` metadata present but corrupt/invalid
 *   {kind: "none"}     — plain SVG without `punch:*`; fall back to SVG import
 */
export const tryParseEmbeddedDocument = async (
  svgText: string
): Promise<SvgEmbeddedImportResult> => {
  if (!isPunchPressSvg(svgText)) {
    return { kind: "none" };
  }

  try {
    const parsed = await parseSvgDocument(svgText);

    if (!parsed.isPunchPressSvg) {
      return { kind: "none" };
    }

    return {
      document: { nodes: parsed.nodes },
      documentJson: serializePunchFile(parsed.snapshot),
      kind: "document",
    };
  } catch (error) {
    return { kind: "error", error };
  }
};
