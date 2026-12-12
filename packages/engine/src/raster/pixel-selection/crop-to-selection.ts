import type {
  ArtboardNodeDocument,
  ImageNodeDocument,
} from "@punchpress/punch-schema";
import { shiftMask } from "../../appearance/masks/mask-rebase";
import type { Editor } from "../../editor";
import { getImageNodeBounds } from "../../nodes/image/image-capabilities";
import { getNodeTransformForPinnedWorldPoint } from "../../nodes/primitives/rotation";
import type { RasterRect } from "../contracts";
import { getCroppedImageNode } from "../crop";
import { translateMask } from "./mask";
import { planeToWorldPoint, type SelectionPlane } from "./plane";

export const cropToSelection = (editor: Editor) => {
  const plane = editor.pixelSelection.getPlane();
  const mask = editor.pixelSelection.getMask();
  const node = plane ? editor.getNode(plane.id) : null;

  if (!(plane && mask && node) || editor.pixelSelection.isQuickMask) {
    return false;
  }

  let cropped: ArtboardNodeDocument | ImageNodeDocument;

  if (plane.kind === "frame" && node.type === "artboard") {
    cropped = getCroppedFrame(editor, plane, node, mask.rect);
  } else if (node.type === "image") {
    cropped = getCroppedRaster(editor, node, mask.rect);
  } else {
    return false;
  }

  const mark = editor.markHistoryStep("crop");
  const { height, width, x, y } = mask.rect;
  const reselect = translateMask(mask, -x, -y, { height, width });

  editor.getState().updateNodeById(node.id, () => cropped);
  editor.commitHistoryStep(
    mark,
    editor.pixelSelection.deselectInStep(reselect)
  );
  return true;
};

const getCroppedRaster = (
  editor: Editor,
  raster: ImageNodeDocument,
  rect: Readonly<RasterRect>
): ImageNodeDocument => ({
  ...getCroppedImageNode(raster, rect),
  ...shiftMask(editor, raster, -rect.x, -rect.y),
});

const getCroppedFrame = (
  editor: Editor,
  plane: SelectionPlane,
  frame: ArtboardNodeDocument,
  rect: Readonly<RasterRect>
): ArtboardNodeDocument => {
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
