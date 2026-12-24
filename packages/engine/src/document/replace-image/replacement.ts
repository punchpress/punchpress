import type { ImageNodeDocument, NodeDocument } from "@punchpress/punch-schema";
import type { Editor } from "../../editor";

export interface ImageReplacement {
  imageId: string;
  nodes: NodeDocument[];
  parentId: string;
  rootId: string;
}

const extension = /\.(?:png|jpe?g|webp|avif)$/iu;

export const layerName = ({ name }: Pick<ImageNodeDocument, "name">) =>
  name.replace(extension, "");

export const getReplaceableImage = (editor: Editor, id: string) => {
  const image = editor.nodes.get(id);
  if (
    image?.type !== "image" ||
    !editor.nodes.isEffectivelyVisible(id) ||
    editor.nodes.isLocked(id) ||
    image.mask ||
    image.vectorMask ||
    image.clipped ||
    editor.nodes.get(image.parentId)?.type === "vector" ||
    editor.raster.cropSession ||
    editor.pixelSelection.isModal ||
    editor.pixelSelection.isQuickMask
  )
    return null;
  const ids = editor.nodes.getChildIds(image.parentId);
  const next = editor.nodes.get(ids[ids.indexOf(id) + 1]);
  return next && "clipped" in next && next.clipped ? null : image;
};

export const applyReplacement = (
  editor: Editor,
  replacement: ImageReplacement | null
) => {
  if (!replacement) return false;
  const { imageId, nodes, parentId, rootId } = replacement;
  const siblings = [...editor.nodes.getChildIds(parentId)];
  siblings.splice(siblings.indexOf(imageId) + 1, 0, rootId);
  editor.run(() => {
    editor.nodes.updateMany([imageId], (node) => ({ ...node, visible: false }));
    editor.getState().insertNodes(nodes);
    editor.getState().setNodeOrder(siblings, parentId);
    editor.selection.select(rootId);
  });
  return true;
};
