import type { ImageNodeDocument } from "@punchpress/punch-schema";
import type { Editor } from "../../editor";
import { createDefaultImageNode } from "../../nodes";
import {
  getReplaceableImage,
  type ImageReplacement,
  layerName,
} from "./replacement";

export interface CutoutImage {
  height: number;
  src: string;
  width: number;
}

const suffix = " · Cutout";

export const planCutout = (
  editor: Editor,
  id: string,
  cutout: CutoutImage
): ImageReplacement | null => {
  const image = getReplaceableImage(editor, id);
  if (!(image && cutout.src && cutout.width > 0 && cutout.height > 0))
    return null;
  const {
    alphaLocked,
    blendMode,
    height,
    opacity,
    parentId,
    transform,
    width,
  } = image;
  const node: ImageNodeDocument = {
    ...createDefaultImageNode({
      height,
      name: layerName(image) + suffix,
      src: cutout.src,
      width,
    }),
    ...(alphaLocked === undefined ? {} : { alphaLocked }),
    ...(blendMode === undefined ? {} : { blendMode }),
    opacity,
    parentId,
    pixelHeight: cutout.height,
    pixelWidth: cutout.width,
    transform: { ...transform },
  };
  return { imageId: id, nodes: [node], parentId, rootId: node.id };
};

export const getCutoutOriginal = (editor: Editor, id: string) => {
  const cutout = editor.nodes.get(id);
  if (!(cutout?.type === "image" && cutout.name.endsWith(suffix))) return null;
  const siblings = editor.nodes.getChildIds(cutout.parentId);
  return (
    siblings
      .slice(0, siblings.indexOf(id))
      .reverse()
      .map((siblingId) => editor.nodes.get(siblingId))
      .find(
        (node): node is ImageNodeDocument =>
          node?.type === "image" &&
          !node.visible &&
          layerName(node) + suffix === cutout.name &&
          node.width === cutout.width &&
          node.height === cutout.height
      ) ?? null
  );
};
