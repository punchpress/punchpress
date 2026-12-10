import { getImageNodeBounds } from "../nodes/image/image-capabilities";
import { getNodeTransformForPinnedWorldPoint } from "../primitives/rotation";
import type { RasterRect } from "../raster/contracts";
import { shiftMask } from "../masks/mask-rebase";
import { getCroppedImageNode } from "../raster/crop";
import { translateMask } from "./mask";
import { planeToWorldPoint, type SelectionPlane } from "./plane";

/**
 * Image > Crop: trims the selection's plane to the selection bounds and
 * deselects, as one history step. A Frame keeps its children where they
 * are in the world; a standalone Raster crops its pixels.
 */
export const cropToSelection = (editor) => {
  const plane = editor.pixelSelection.getPlane();
  const mask = editor.pixelSelection.getMask();
  const node = plane ? editor.getNode(plane.id) : null;

  if (!(plane && mask && node) || editor.pixelSelection.isQuickMask) {
    return false;
  }

  if (plane.kind === "raster") {
    snapshotResidentPixels(editor, node);
  }

  const cropped =
    plane.kind === "frame"
      ? getCroppedFrame(editor, plane, node, mask.rect)
      : getCroppedRaster(editor, editor.getNode(node.id), mask.rect);
  const mark = editor.markHistoryStep("crop");
  // Photoshop's Reselect brings the selection back where the crop moved it.
  const { height, width, x, y } = mask.rect;
  const reselect = translateMask(mask, -x, -y, { height, width });

  editor.getState().updateNodeById(node.id, () => cropped);
  editor.commitHistoryStep(mark, editor.pixelSelection.deselectInStep(reselect));
  return true;
};

const getCroppedRaster = (editor, raster, rect: Readonly<RasterRect>) => ({
  ...getCroppedImageNode(raster, rect),
  ...shiftMask(editor, raster, -rect.x, -rect.y),
});

const getCroppedFrame = (
  editor,
  plane: SelectionPlane,
  frame,
  rect: Readonly<RasterRect>
) => {
  const origin = planeToWorldPoint(editor, plane, { x: rect.x, y: rect.y });
  const next = { ...frame, height: rect.height, width: rect.width };

  return origin
    ? {
        ...next,
        transform: {
          ...next.transform,
          ...getNodeTransformForPinnedWorldPoint(
            next,
            getImageNodeBounds(next),
            { x: 0, y: 0 },
            origin
          ),
        },
      }
    : next;
};

// Raster crop re-reads node.src, so it must hold the painted pixels first.
const snapshotResidentPixels = (editor, node) => {
  const snapshot = editor.rasterSurface?.snapshotSurface?.(node.id, {
    height: node.baseHeight ?? node.height,
    width: node.baseWidth ?? node.width,
    x: node.baseX ?? 0,
    y: node.baseY ?? 0,
  });

  if (snapshot) {
    editor.getState().updateNodeById(node.id, (current) => ({
      ...current,
      src: snapshot.src,
    }));
  }
};
