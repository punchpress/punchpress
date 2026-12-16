import type { Editor } from "../../editor";
import { expandFrameRasterToBounds } from "../raster-stroke-expansion";
import type { SelectionMask } from "./mask";
import type { PixelBuffer } from "./pixel-buffer";
import { getMappedBounds } from "./pixel-operations";
import { combinePatches } from "./plane-raster-layer";

export const commitPixels = (
  editor: Editor,
  source: PixelBuffer,
  data: Uint8ClampedArray,
  { mode, mask }: { mode: string; mask?: SelectionMask | null }
) => {
  const { node, plane } = source;
  const transformed = mask !== undefined;

  if (samePixels(source.data, data)) {
    if (transformed && source.mask)
      editor.pixelSelection.set(mask, {
        planeId: plane.id,
        historyName: mode,
      });
    return;
  }
  const mark = editor.history.mark(mode);
  const extension = source.extension
    ? editor.rasterSurface?.extendSurface?.(source.extension)
    : null;
  const pixels = editor.rasterSurface?.writeSurfacePixels?.(
    node.id,
    data,
    transformed && mask
      ? { matrix: source.toPixels, rect: mask.rect }
      : undefined
  );
  if (!pixels) {
    extension?.undo();
    editor.history.revertToMark(mark);
    return;
  }
  const grow =
    transformed && mask && plane.kind === "frame"
      ? expandFrameRasterToBounds(
          editor,
          node,
          getMappedBounds(source.layer.planeToSurface, mask.rect)
        )
      : null;
  const selection = transformed
    ? editor.pixelSelection.replaceInStep(plane.id, mask)
    : null;
  editor.history.commit(
    mark,
    combinePatches(extension, pixels, grow, selection)
  );
};

const samePixels = (a: Uint8ClampedArray, b: Uint8ClampedArray) => {
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
};
