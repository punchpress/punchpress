import type {
  ArtboardNodeDocument,
  ImageNodeDocument,
  NodeDocument,
} from "@punchpress/punch-schema";
import type { Editor } from "../editor";
import { createDefaultImageNode } from "../nodes/image/model";
import { getNodeSourceKind } from "../nodes/node-capabilities";
import type { Point } from "../nodes/primitives/geometry-types";
import { round } from "../nodes/primitives/math";
import { TRANSPARENT_1PX_PNG_DATA_URL } from "./brush-runtime";
import { getOwningFrame } from "./brush-target-bounds";

export {
  getArtboardClipSourceRect,
  getImageLocalClipBounds,
  getImageLocalClipPolygon,
  getImageLocalPoint,
  getImageNodeCroppedToSourceRect,
  getNodeArtboardClipBounds,
  getRasterSurfaceBounds,
  getRasterSurfacePixelSize,
  getRasterWritableBounds,
  getRasterWritablePolygon,
} from "./brush-target-bounds";

export type RasterTargetState =
  | { enabled: false; kind: "invalid" }
  | { enabled: true; frameId: string; kind: "create" }
  | { enabled: true; frameId: string; kind: "materialize"; nodeId: string }
  | { enabled: true; kind: "existing"; nodeId: string }
  | { enabled: true; kind: "mask"; nodeId: string };

const BRUSH_LAYER_PADDING_MULTIPLIER = 2;

const getInitialBrushLayerMargin = (settings: { size: number }) => {
  return Math.max(2, Math.ceil(settings.size * BRUSH_LAYER_PADDING_MULTIPLIER));
};

const createBrushImageNode = ({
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

const isFrameWritable = (
  editor: Editor,
  frame: NodeDocument | null | undefined
): frame is ArtboardNodeDocument => {
  return Boolean(
    frame?.type === "artboard" &&
    !frame.locked &&
    editor.isNodeEffectivelyVisible(frame.id)
  );
};

const isNodeTreeUnlocked = (
  editor: Editor,
  node: NodeDocument | null | undefined
) => {
  let current: NodeDocument | null | undefined = node;

  while (current) {
    if ("locked" in current && current.locked === true) {
      return false;
    }

    current =
      current.parentId && current.parentId !== "root"
        ? editor.getNode(current.parentId)
        : null;
  }

  return true;
};

const isRasterWritable = (
  editor: Editor,
  node: NodeDocument | null | undefined
): node is ImageNodeDocument => {
  if (!(
    node &&
    getNodeSourceKind(node) === "raster" &&
    editor.isNodeEffectivelyVisible(node.id) &&
    isNodeTreeUnlocked(editor, node) &&
    !editor.getRasterResizeState?.(node.id)
  )) {
    return false;
  }

  const frame = getOwningFrame(editor, node);

  return !frame || isFrameWritable(editor, frame);
};

// Brush and Eraser paint the active layer's mask while it is the edit
// target, and its pixels (or a new layer) otherwise.
export const getRasterTargetState = (
  editor: Editor,
  { tool = editor.activeTool }: { point?: Point | null; tool?: string } = {}
): RasterTargetState => {
  const maskTarget = editor.getMaskTarget();

  if (
    (tool === "brush" || tool === "eraser") &&
    maskTarget &&
    maskTarget.part !== "content"
  ) {
    const node = editor.getNode(maskTarget.nodeId);

    return maskTarget.part === "mask" && node && isMaskWritable(editor, node)
      ? { enabled: true, kind: "mask", nodeId: node.id }
      : { enabled: false, kind: "invalid" };
  }

  return getContentRasterTargetState(editor, { tool });
};

const isMaskWritable = (
  editor: Editor,
  node: NodeDocument | null | undefined
) =>
  Boolean(
    node &&
    "mask" in node &&
    node.mask &&
    editor.isNodeEffectivelyVisible(node.id) &&
    isNodeTreeUnlocked(editor, node) &&
    !editor.getRasterResizeState?.(node.id)
  );

export const getContentRasterTargetState = (
  editor: Editor,
  { tool = editor.activeTool }: { tool?: string } = {}
): RasterTargetState => {
  if (!(tool === "brush" || tool === "eraser")) {
    return { enabled: false, kind: "invalid" };
  }

  const activeNode = editor.activeLayer;

  if (isRasterWritable(editor, activeNode)) {
    return {
      enabled: true,
      kind: "existing",
      nodeId: activeNode.id,
    };
  }

  if (tool === "eraser") {
    return { enabled: false, kind: "invalid" };
  }

  if (activeNode && getNodeSourceKind(activeNode) === "empty") {
    const frame = getOwningFrame(editor, activeNode);

    return isFrameWritable(editor, frame) &&
      editor.isNodeEffectivelyVisible(activeNode.id) &&
      isNodeTreeUnlocked(editor, activeNode)
      ? {
          enabled: true,
          frameId: frame.id,
          kind: "materialize",
          nodeId: activeNode.id,
        }
      : { enabled: false, kind: "invalid" };
  }

  if (activeNode?.type === "artboard") {
    return isFrameWritable(editor, activeNode)
      ? {
          enabled: true,
          frameId: activeNode.id,
          kind: "create",
        }
      : { enabled: false, kind: "invalid" };
  }

  return { enabled: false, kind: "invalid" };
};

export const resolveBrushTarget = (
  editor: Editor,
  point: Point,
  settings: { size: number },
  tool = editor.activeTool
) => {
  const state = getRasterTargetState(editor, { point, tool });

  return resolveBrushTargetState(editor, state, point, settings);
};

export const resolveBrushTargetState = (
  editor: Editor,
  state: RasterTargetState,
  point: Point,
  settings: { size: number }
): ImageNodeDocument | null => {
  if (!state.enabled || state.kind === "mask") {
    return null;
  }

  if (state.kind === "existing") {
    const existingNode = editor.getNode(state.nodeId);

    return existingNode?.type === "image" ? existingNode : null;
  }

  const frame = editor.getNode(state.frameId);

  if (state.kind === "materialize") {
    const selectedNode = editor.getNode(state.nodeId);

    if (!(selectedNode?.type === "empty" && isFrameWritable(editor, frame))) {
      return null;
    }

    return createBrushImageNode({
      artboard: frame,
      id: selectedNode.id,
      name: selectedNode.name,
      opacity: selectedNode.opacity,
      parentId: selectedNode.parentId,
      point,
      settings,
      visible: selectedNode.visible,
    });
  }

  if (!isFrameWritable(editor, frame)) {
    return null;
  }

  return createBrushImageNode({
    artboard: frame,
    parentId: frame.id,
    point,
    settings,
  });
};

export const materializeBrushTarget = (
  editor: Editor,
  targetNode: ImageNodeDocument
) => {
  const existingNode = editor.getNode(targetNode.id);
  const activeTool = editor.activeTool;

  if (existingNode?.type === "image") {
    return targetNode;
  }

  if (existingNode?.type === "empty") {
    editor.getState().replaceNodeBlocks([existingNode.id], [targetNode]);
    return targetNode;
  }

  editor.getState().insertNodes([targetNode]);
  editor.getState().setActiveTool(activeTool);
  return targetNode;
};
