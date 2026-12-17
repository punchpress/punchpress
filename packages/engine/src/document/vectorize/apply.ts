import type { Editor } from "../../editor";
import { createDefaultGroupNode } from "../../nodes";
import { editableArtwork } from "./artwork";
import type { TraceArtwork } from "./contour";

const eligibleImage = (editor: Editor, id: string) => {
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

export const canVectorize = (editor: Editor, id: string) =>
  Boolean(eligibleImage(editor, id));

export const applyVectorization = (
  editor: Editor,
  id: string,
  art: TraceArtwork
) => {
  const image = eligibleImage(editor, id);
  if (!image) return false;
  const { parentId, opacity, blendMode } = image;
  const group = {
    ...createDefaultGroupNode(
      `${image.name.replace(/\.(?:png|jpe?g|webp|avif)$/iu, "")} · Vector`
    ),
    parentId,
    opacity,
    blendMode,
  };
  const paths = editableArtwork(image, art, group.id);
  if (!paths) return false;
  const siblings = [...editor.nodes.getChildIds(parentId)];
  siblings.splice(siblings.indexOf(id) + 1, 0, group.id);
  editor.run(() => {
    const state = editor.getState();
    editor.nodes.updateMany([id], (node) => ({ ...node, visible: false }));
    state.insertNodes([group, ...paths]);
    editor.getState().setNodeOrder(siblings, parentId);
    editor.selection.select(group.id);
  });
  return true;
};
