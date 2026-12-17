import type {
  ArtboardNodeDocument,
  ImageNodeDocument,
} from "@punchpress/punch-schema";
import type { Editor } from "../editor";
import { round } from "../math";
import { createDefaultImageNode, type Point } from "../nodes";

export const TRANSPARENT_1PX_PNG_DATA_URL =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";

const BRUSH_LAYER_PADDING_MULTIPLIER = 2;

const getInitialBrushLayerMargin = (settings: { size: number }) => {
  return Math.max(2, Math.ceil(settings.size * BRUSH_LAYER_PADDING_MULTIPLIER));
};

export const createBrushImageNode = ({
  artboard = null,
  id,
  name,
  opacity,
  parentId,
  point,
  settings,
  visible,
}: {
  artboard?: ArtboardNodeDocument | null;
  id?: string;
  name?: string;
  opacity?: number;
  parentId: string;
  point: Point;
  settings: { size: number };
  visible?: boolean;
}): ImageNodeDocument => {
  const margin = getInitialBrushLayerMargin(settings);
  const minX = artboard
    ? Math.max(point.x - margin, artboard.transform.x)
    : point.x - margin;
  const minY = artboard
    ? Math.max(point.y - margin, artboard.transform.y)
    : point.y - margin;
  const maxX = artboard
    ? Math.min(point.x + margin, artboard.transform.x + artboard.width)
    : point.x + margin;
  const maxY = artboard
    ? Math.min(point.y + margin, artboard.transform.y + artboard.height)
    : point.y + margin;
  const width = Math.max(1, Math.ceil(maxX - minX));
  const height = Math.max(1, Math.ceil(maxY - minY));
  const node = createDefaultImageNode({
    height,
    mimeType: "image/png",
    name: name || "Layer",
    src: TRANSPARENT_1PX_PNG_DATA_URL,
    width,
  });

  return {
    ...node,
    id: id || node.id,
    name: name || node.name,
    opacity: opacity ?? node.opacity,
    parentId: parentId || node.parentId,
    visible: visible ?? node.visible,
    transform: {
      ...node.transform,
      x: round(minX, 2),
      y: round(minY, 2),
    },
  };
};

export const materializeBrushTarget = (
  editor: Editor,
  targetNode: ImageNodeDocument
) => {
  const existingNode = editor.nodes.get(targetNode.id);
  if (existingNode?.type === "image") return;

  const activeTool = editor.tools.active;
  const activeLayer = editor.nodes.activeLayerId;
  const selected = editor.selection.ids;
  if (existingNode?.type === "empty") {
    editor.getState().replaceNodeBlocks([existingNode.id], [targetNode]);
  } else {
    editor.getState().insertNodes([targetNode]);
    editor.getState().setActiveTool(activeTool);
  }

  return {
    layerChange:
      !existingNode && activeLayer === targetNode.parentId
        ? frameLayerChange(editor, activeLayer, targetNode.id)
        : null,
    restoreSelection: () => {
      if (activeLayer && selected.length === 0)
        editor.getState().selectNode(activeLayer);
      editor.getState().selectNodes(selected);
    },
  };
};

const frameLayerChange = (
  editor: Editor,
  frameId: string,
  layerId: string
) => ({
  undo: () => {
    if (editor.nodes.activeLayerId === layerId) {
      editor.getState().selectNode(frameId);
    }
  },
  redo: () => {
    if (
      editor.nodes.activeLayerId === frameId &&
      !editor.selection.ids.length
    ) {
      editor.getState().selectNode(layerId);
    }
  },
});
