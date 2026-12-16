import type { Editor } from "../../editor";
import { getNextLayerName } from "../../nodes";
import { translateMask, type SelectionMask } from "./mask";
import type { PixelBuffer } from "./pixel-buffer";
import { createPlaneImageNode, insertLayerAbove } from "./plane-raster-layer";

export const duplicatePixels = async (
  editor: Editor,
  source: PixelBuffer,
  delta: { x: number; y: number },
  current: () => boolean
) => {
  const { mask, plane, node, layer } = source;
  if (!mask) return;
  const pixels = await editor.rasterSurface?.extractPlanePixels?.({
    ...layer,
    mask,
  });
  if (!pixels || !current()) return;
  const copy = createPlaneImageNode(
    editor,
    plane,
    {
      ...pixels,
      rect: {
        ...pixels.rect,
        x: pixels.rect.x + delta.x,
        y: pixels.rect.y + delta.y,
      },
    },
    getNextLayerName(editor.nodes.all)
  );
  const mark = editor.history.mark("duplicate pixels");
  insertLayerAbove(
    editor,
    { ...copy, opacity: node.opacity },
    { anchorId: node.id, parentId: node.parentId }
  );
  const standalone = plane.kind === "raster";
  const selected: SelectionMask | null = standalone
    ? {
        ...mask,
        rect: { ...mask.rect, x: 0, y: 0 },
        planeWidth: copy.width,
        planeHeight: copy.height,
      }
    : translateMask(mask, delta.x, delta.y);
  editor.history.commit(
    mark,
    editor.pixelSelection.replaceInStep(
      standalone ? copy.id : plane.id,
      selected
    )
  );
};
