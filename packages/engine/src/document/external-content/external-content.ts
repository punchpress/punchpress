import type { Editor } from "../../editor";
import type { SvgImportResult } from "../import/svg/svg-import-types";
import { putSvgText } from "./put-svg-text";

export interface ExternalContent {
  name?: string;
  point?: { x: number; y: number } | null;
  text: string;
  type: "svg-text";
}

interface ExternalContentResults {
  "svg-text": SvgImportResult;
}

export type ExternalContentType = ExternalContent["type"];

export type ExternalContentHandler<Type extends ExternalContentType> = (
  editor: Editor,
  content: Extract<ExternalContent, { type: Type }>
) => Promise<ExternalContentResults[Type]>;

type ExternalContentHandlers = {
  [Type in ExternalContentType]: ExternalContentHandler<Type> | null;
};

export const createDefaultExternalContentHandlers =
  (): ExternalContentHandlers => ({
    "svg-text": putSvgText,
  });
