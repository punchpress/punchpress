import {
  createRasterAssetId,
  type ImageNodeDocument,
  PUNCH_CLIPBOARD_MIME_TYPE,
} from "@punchpress/punch-schema";
import type { Editor } from "../../editor";
import { getNextLayerName } from "../../nodes/empty/model";
import { getImageNodeBounds } from "../../nodes/image/image-capabilities";
import { getNodeTransformForPinnedWorldPoint } from "../../nodes/primitives/rotation";
import { createId } from "../../nodes/text/model";
import type { RasterPlaneLayer } from "../contracts";
import {
  isPixelTargetCurrent,
  type PixelTarget,
  resolvePixelTarget,
} from "./pixel-target";
import {
  planeToWorldPoint,
  resolveSelectionPlane,
  type SelectionPlane,
} from "./plane";
import { preparePlaneLayer } from "./plane-layer";
import {
  combinePatches,
  createPlaneImageNode,
  getPlaneInsertion,
  insertLayerAbove,
} from "./plane-raster-layer";

/** A clipboard payload whose one image node came from a Pixel Selection. */
export type PixelClipboardContent = {
  nodes: any[];
  pixelPlaneId: string;
  rootNodeIds: string[];
  type: string;
  version: 1;
};

/** ⌘C: the selected pixels of the active Raster as a one-layer payload. */
export const copyPixels = async (
  editor: Editor
): Promise<PixelClipboardContent | null> => {
  const extracted = await extractSelection(editor);

  return extracted ? toClipboardContent(extracted) : null;
};

/** A Cut's payload; `commit` clears the pixels once the clipboard has them. */
export type PixelCut = {
  commit: () => boolean;
  content: PixelClipboardContent;
};

/** ⌘X: the payload now, the clear (one history step) on `commit`. */
export const cutPixels = async (editor: Editor): Promise<PixelCut | null> => {
  const extracted = await extractSelection(editor);

  return extracted
    ? {
        commit: () =>
          isPixelTargetCurrent(editor, extracted.target) &&
          commitLayerEdit(editor, extracted, {
            clear: true,
            historyName: "cut",
          }),
        content: toClipboardContent(extracted),
      }
    : null;
};

/** ⌘J / ⌘⇧J: the selected pixels as a new Raster above, in place. */
export const createLayerFromSelection = async (
  editor: Editor,
  { cut }: { cut: boolean }
) => {
  const extracted = await extractSelection(editor);

  return extracted
    ? commitLayerEdit(editor, extracted, {
        clear: cut,
        deselect: true,
        historyName: cut ? "layer via cut" : "layer via copy",
        insert: true,
      })
    : false;
};

/**
 * Pastes a pixel payload as a new Raster above the active layer: in place
 * on the plane it came from, centered on another Frame. False means "use
 * the ordinary paste".
 */
export const pastePixels = (editor: Editor, content: PixelClipboardContent) => {
  const plane = resolveSelectionPlane(editor);
  const [source] = content.nodes;

  if (!(plane && source?.type === "image")) {
    return false;
  }

  if (plane.id !== content.pixelPlaneId && plane.kind !== "frame") {
    return false;
  }

  const id = createId();
  const node: ImageNodeDocument = {
    ...source,
    assetId: createRasterAssetId(id),
    id,
  };
  const placed =
    plane.id === content.pixelPlaneId
      ? node
      : centerOnPlane(editor, node, plane);

  editor.run(() => {
    insertLayerAbove(editor, placed, getPlaneInsertion(editor, plane));
  });
  return true;
};

type ExtractedSelection = {
  layer: RasterPlaneLayer;
  node: ImageNodeDocument;
  target: PixelTarget;
};

const extractSelection = async (
  editor: Editor
): Promise<ExtractedSelection | null> => {
  const target = resolvePixelTarget(editor);
  const layer = target
    ? await preparePlaneLayer(editor, target.plane, target.node.id)
    : null;
  const pixels =
    target && layer
      ? await editor.rasterSurface?.extractPlanePixels?.({
          ...layer,
          mask: target.mask,
        })
      : null;

  if (!(target && layer && pixels && isPixelTargetCurrent(editor, target))) {
    return null;
  }

  return {
    layer,
    node: createPlaneImageNode(
      editor,
      target.plane,
      pixels,
      getNextLayerName(editor.nodes)
    ),
    target,
  };
};

const commitLayerEdit = (
  editor: Editor,
  { layer, node, target }: ExtractedSelection,
  {
    clear,
    deselect = false,
    historyName,
    insert = false,
  }: {
    clear: boolean;
    deselect?: boolean;
    historyName: string;
    insert?: boolean;
  }
) => {
  const mark = editor.markHistoryStep(historyName);
  const clearPatch = clear
    ? editor.rasterSurface?.applyPlaneMask?.({
        ...layer,
        mask: target.mask,
        operation: "clear",
      })
    : null;

  if (clear && !clearPatch) {
    editor.revertToMark(mark);
    return false;
  }

  if (insert) {
    insertLayerAbove(
      editor,
      { ...node, opacity: target.node.opacity ?? 1 },
      { anchorId: target.node.id, parentId: target.node.parentId }
    );
  }

  const selectionPatch = deselect
    ? editor.pixelSelection.deselectInStep()
    : null;

  editor.commitHistoryStep(mark, combinePatches(clearPatch, selectionPatch));
  return true;
};

const toClipboardContent = ({
  node,
  target,
}: ExtractedSelection): PixelClipboardContent => ({
  nodes: [node],
  pixelPlaneId: target.plane.id,
  rootNodeIds: [node.id],
  type: PUNCH_CLIPBOARD_MIME_TYPE,
  version: 1,
});

const centerOnPlane = (
  editor: Editor,
  node: ImageNodeDocument,
  plane: SelectionPlane
): ImageNodeDocument => {
  const planeNode = editor.getNode(plane.id);
  const center = planeToWorldPoint(editor, plane, {
    x: plane.width / 2,
    y: plane.height / 2,
  });
  const oriented: ImageNodeDocument = {
    ...node,
    transform: {
      ...node.transform,
      rotation:
        planeNode && "transform" in planeNode
          ? (planeNode.transform?.rotation ?? 0)
          : 0,
    },
  };

  return center
    ? {
        ...oriented,
        transform: {
          ...oriented.transform,
          ...getNodeTransformForPinnedWorldPoint(
            oriented,
            getImageNodeBounds(oriented),
            { x: node.width / 2, y: node.height / 2 },
            center
          ),
        },
      }
    : oriented;
};
