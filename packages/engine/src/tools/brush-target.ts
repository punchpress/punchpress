import type {
  ArtboardNodeDocument,
  ImageNodeDocument,
  NodeDocument,
} from "@punchpress/punch-schema";
import type { Editor } from "../editor";
import { getNodeSourceKind } from "../nodes/node-capabilities";
import type { Point } from "../nodes/primitives/geometry-types";
import { getOwningFrame } from "./brush-target-bounds";
import { createBrushImageNode } from "./brush-target-materialize";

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
export { materializeBrushTarget } from "./brush-target-materialize";

export type RasterTargetState =
  | { enabled: false; kind: "invalid" }
  | { enabled: true; frameId: string; kind: "create" }
  | { enabled: true; frameId: string; kind: "materialize"; nodeId: string }
  | { enabled: true; kind: "existing"; nodeId: string }
  | { enabled: true; kind: "mask"; nodeId: string };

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
