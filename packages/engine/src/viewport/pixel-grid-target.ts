import type {
  ArtboardNodeDocument,
  ImageNodeDocument,
  NodeDocument,
} from "@punchpress/punch-schema";
import type { Editor } from "../editor";

export interface PixelGridTarget {
  kind: "frame" | "raster";
  node: ArtboardNodeDocument | ImageNodeDocument;
  sourceNodeId: string;
}

export const getPixelGridTarget = (editor: Editor): PixelGridTarget | null => {
  const activeNode = editor.nodes.activeLayer;

  if (
    !activeNode ||
    !editor.nodes.isEffectivelyVisible(activeNode.id) ||
    editor.raster?.getResizeState?.(activeNode.id) ||
    (editor.selection.preview.drag?.resize &&
      editor.selection.preview.drag.nodeIds?.includes(activeNode.id))
  ) {
    return null;
  }

  const frame = getOwningFrame(editor, activeNode);

  if (frame) {
    return {
      kind: "frame",
      node: frame,
      sourceNodeId: activeNode.id,
    };
  }

  if (activeNode.type !== "image") {
    return null;
  }

  const cropPreview = editor.raster?.getCropPreviewNode?.();

  return {
    kind: "raster",
    node: cropPreview?.id === activeNode.id ? cropPreview : activeNode,
    sourceNodeId: activeNode.id,
  };
};

const getOwningFrame = (
  editor: Editor,
  node: NodeDocument
): ArtboardNodeDocument | null => {
  let currentNode: NodeDocument | null | undefined = node;

  while (currentNode) {
    if (currentNode.type === "artboard") {
      return currentNode;
    }

    if (!(currentNode.parentId && currentNode.parentId !== "root")) {
      return null;
    }

    currentNode = editor.nodes.get(currentNode.parentId);
  }

  return null;
};
