import type { Editor } from "../editor";
import { getTopmostArtboardAtPoint } from "../nodes/artboard/artboard-hit-test";
import type { Point } from "../primitives/geometry-types";

export const getArtboardParentPatch = (
  editor: Editor,
  point: Point | null | undefined
) => {
  const artboard = point ? getTopmostArtboardAtPoint(editor, point) : null;

  return artboard
    ? {
        parentId: artboard.id,
      }
    : null;
};
