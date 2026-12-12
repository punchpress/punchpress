import type { NodeDocument } from "@punchpress/punch-schema";
import type { Editor } from "../editor";
import { createId } from "../nodes/text/model";
import type { RasterPlanePixels } from "../raster/contracts";
import {
  createMask,
  invertMask,
  type SelectionMask,
  type SelectionMode,
  trimMask,
} from "./mask";
import type { SelectionPlane } from "./plane";
import { blobToDataUrl } from "./plane-raster-layer";

/** A saved selection (Photoshop alpha channel), persisted on its plane node. */
export type SelectionChannel = {
  id: string;
  name: string;
  /** Plane-sized grayscale PNG data URL, white = selected. */
  src: string;
};

export type LoadSelectionOptions = {
  invert?: boolean;
  mode?: SelectionMode;
};

export const getSelectionChannels = (editor: Editor): SelectionChannel[] => {
  const plane = editor.pixelSelection.getPlane();
  const node = plane ? editor.getNode(plane.id) : null;

  return (node && "selectionChannels" in node && node.selectionChannels) || [];
};

/** Photoshop's default: the first unused "Alpha N". */
export const getNextChannelName = (channels: readonly SelectionChannel[]) => {
  const names = new Set(channels.map((channel) => channel.name));
  let index = 1;

  while (names.has(`Alpha ${index}`)) {
    index += 1;
  }

  return `Alpha ${index}`;
};

/** Select > Save Selection: one document history step on the plane node. */
export const saveSelection = async (editor: Editor, name?: string) => {
  const plane = editor.pixelSelection.getPlane();
  const mask = editor.pixelSelection.getMask();
  const png = mask ? await editor.rasterSurface?.encodeMaskPng?.(mask) : null;
  const src = png ? await blobToDataUrl(png) : null;

  // The selection or plane may have changed while the PNG encoded.
  if (
    !(plane && src && editor.getNode(plane.id)) ||
    editor.pixelSelection.getMask() !== mask
  ) {
    return null;
  }

  const channel: SelectionChannel = {
    id: createId(),
    name: name?.trim() || getNextChannelName(getSelectionChannels(editor)),
    src,
  };

  editor.run(() => {
    editor.getState().updateNodeById(plane.id, (node: NodeDocument) => {
      const existing =
        "selectionChannels" in node && node.selectionChannels
          ? node.selectionChannels
          : [];
      return {
        ...node,
        selectionChannels: [...existing, channel],
      };
    });
  });
  return channel;
};

/** Select > Load Selection: combines a saved channel into the selection. */
export const loadSelection = async (
  editor: Editor,
  channelId: string,
  { invert = false, mode = "replace" }: LoadSelectionOptions = {}
) => {
  const plane = editor.pixelSelection.getPlane();
  const channel = getSelectionChannels(editor).find(
    (entry) => entry.id === channelId
  );
  const pixels = channel
    ? await editor.rasterSurface?.decodePng?.(channel.src)
    : null;

  if (!(plane && pixels && editor.pixelSelection.getPlane()?.id === plane.id)) {
    return false;
  }

  const mask = toCoverageMask(pixels, plane);

  return editor.pixelSelection.set(
    invert ? invertMask(mask, plane.width, plane.height) : mask,
    { historyName: "load selection", mode, planeId: plane.id }
  );
};

export const deleteSelectionChannel = (editor: Editor, channelId: string) => {
  const plane = editor.pixelSelection.getPlane();

  if (
    !plane ||
    !getSelectionChannels(editor).some((entry) => entry.id === channelId)
  ) {
    return false;
  }

  editor.run(() => {
    editor.getState().updateNodeById(plane.id, (node: NodeDocument) => {
      const existing =
        "selectionChannels" in node && node.selectionChannels
          ? node.selectionChannels
          : [];
      const remaining = existing.filter((entry) => entry.id !== channelId);

      return {
        ...node,
        selectionChannels: remaining.length > 0 ? remaining : undefined,
      };
    });
  });
  return true;
};

// Red carries coverage; a channel saved at another plane size anchors at
// the plane origin and clips.
const toCoverageMask = (
  pixels: RasterPlanePixels,
  plane: SelectionPlane
): SelectionMask | null => {
  const width = Math.min(pixels.width, plane.width);
  const height = Math.min(pixels.height, plane.height);
  const mask = createMask(plane.width, plane.height, {
    height,
    width,
    x: 0,
    y: 0,
  });

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      mask.data[y * width + x] = pixels.data[(y * pixels.width + x) * 4];
    }
  }

  return trimMask(mask);
};
