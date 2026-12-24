import type { Editor } from "../../editor";
import { createDefaultGroupNode } from "../../nodes";
import {
  getReplaceableImage,
  type ImageReplacement,
  layerName,
} from "../replace-image/replacement";
import { editableArtwork } from "./artwork";
import type { TraceArtwork } from "./contour";

export const planVectorization = (
  editor: Editor,
  id: string,
  art: TraceArtwork
): ImageReplacement | null => {
  const image = getReplaceableImage(editor, id);
  if (!image) return null;
  const { parentId, opacity, blendMode } = image;
  const group = {
    ...createDefaultGroupNode(`${layerName(image)} · Vector`),
    parentId,
    opacity,
    blendMode,
  };
  const paths = editableArtwork(image, art, group.id);
  return paths
    ? { imageId: id, nodes: [group, ...paths], parentId, rootId: group.id }
    : null;
};
