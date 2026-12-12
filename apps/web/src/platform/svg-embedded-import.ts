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
