import type { ImageNodeDocument } from "@punchpress/punch-schema";
import type { Editor } from "../../editor";
import { planVectorization } from "../vectorize/apply";
import type { TraceArtwork } from "../vectorize/contour";
import { type CutoutImage, getCutoutOriginal, planCutout } from "./cutout";
import {
  applyReplacement,
  getReplaceableImage,
  type ImageReplacement,
} from "./replacement";

export interface EditorDocumentImagesApi {
  canReplace(id: string): boolean;
  applyCutout(id: string, cutout: CutoutImage): boolean;
  applyVectorization(id: string, art: TraceArtwork): boolean;
  getCutoutOriginal(id: string): ImageNodeDocument | null;
  planCutout(id: string, cutout: CutoutImage): ImageReplacement | null;
  planVectorization(id: string, art: TraceArtwork): ImageReplacement | null;
}

export const createEditorDocumentImagesApi = (
  editor: Editor
): EditorDocumentImagesApi => ({
  canReplace: (id) => Boolean(getReplaceableImage(editor, id)),
  applyCutout: (id, cutout) =>
    applyReplacement(editor, planCutout(editor, id, cutout)),
  applyVectorization: (id, art) =>
    applyReplacement(editor, planVectorization(editor, id, art)),
  getCutoutOriginal: (id) => getCutoutOriginal(editor, id),
  planCutout: (id, cutout) => planCutout(editor, id, cutout),
  planVectorization: (id, art) => planVectorization(editor, id, art),
});
