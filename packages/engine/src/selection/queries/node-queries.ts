import type { NodeDocument } from "@punchpress/punch-schema";
import type { Editor } from "../../editor";
import {
  getNodeEditablePathSession as getNodeSurfaceEditablePathSession,
  getNodeEditCapabilities as getNodeSurfaceEditCapabilities,
  getNodeHitBounds as getNodeSurfaceHitBounds,
  getNodeLocalPoint,
  getNodeResizeMode as getNodeSurfaceResizeMode,
  getNodeRotateMode as getNodeSurfaceRotateMode,
  getNodeSurfaceGeometry,
  getNodeSurfaceLocalBounds,
  type HitTestOptions,
  isArtboardNode,
  isContainerNode,
  isEmptyNode,
  isGroupNode,
  isImageNode,
  isNodeVisible,
  isPathNode,
  isShapeNode,
  isTextNode,
  isVectorNode,
  type Point,
} from "../../nodes";
import { hasNodeTransform } from "./node-frame-queries";

export {
  getNodeFrame,
  getNodeRenderFrame,
  getNodeSelectionFrame,
  getNodeTransformFrame,
  getNodeWorldBounds,
  getNodeWorldCorners,
} from "./node-frame-queries";
export {
  getSelectionFrameKey,
  getSelectionPreviewDelta,
  getSelectionTransformFrame,
} from "./selection-frame-queries";

export const getNode = (
  editor: Editor,
  nodeId: string | null | undefined
): NodeDocument | null => {
  if (!nodeId) {
    return null;
  }

  return (
    editor.nodeTree?.getNode(editor.nodes.all, nodeId) ||
    editor.nodes.all.find((node: NodeDocument) => node.id === nodeId) ||
    null
  );
};

const isNodeEffectivelyVisible = (
  editor: Editor,
  node: NodeDocument | null | undefined
): boolean => {
  if (!(node && isNodeVisible(node))) {
    return false;
  }

  if (!node.parentId || node.parentId === "root") {
    return true;
  }

  return isNodeEffectivelyVisible(editor, editor.nodes.get(node.parentId));
};

const getGeneratedLayerLabelIndex = (editor: Editor, node: NodeDocument) => {
  return (
    editor.nodeTree?.getGeneratedLayerLabelIndex(editor.nodes.all, node.id) || 1
  );
};

export const getLayerRow = (editor: Editor, nodeId: string) => {
  const node = editor.nodes.get(nodeId);
  const layerMeta =
    editor.nodeTree?.getLayerMeta(editor.nodes.all, nodeId) || null;

  if (!(node && layerMeta)) {
    return null;
  }

  const isVisible = isNodeEffectivelyVisible(editor, node);
  let label =
    ("name" in node && node.name) ||
    `Group ${getGeneratedLayerLabelIndex(editor, node)}`;

  if (isArtboardNode(node)) {
    label =
      node.name || `Artboard ${getGeneratedLayerLabelIndex(editor, node)}`;
  } else if (isEmptyNode(node)) {
    label = node.name || `Layer ${getGeneratedLayerLabelIndex(editor, node)}`;
  } else if (isTextNode(node)) {
    label =
      node.text.trim().length > 0
        ? node.text
        : `Text ${getGeneratedLayerLabelIndex(editor, node)}`;
  } else if (isShapeNode(node)) {
    label = `${node.shape[0].toUpperCase()}${node.shape.slice(1)} ${getGeneratedLayerLabelIndex(editor, node)}`;
  } else if (isImageNode(node)) {
    label = node.name || `Image ${getGeneratedLayerLabelIndex(editor, node)}`;
  } else if (isVectorNode(node)) {
    label = node.name || `Vector ${getGeneratedLayerLabelIndex(editor, node)}`;
  } else if (isPathNode(node)) {
    label = `Path ${getGeneratedLayerLabelIndex(editor, node)}`;
  }

  return {
    isBackmost: layerMeta.isBackmost,
    isContainer: isContainerNode(node),
    isArtboard: isArtboardNode(node),
    isFrontmost: layerMeta.isFrontmost,
    isEmpty: isEmptyNode(node),
    isGroup: isGroupNode(node),
    isActive: editor.nodes.activeLayerId === node.id,
    isSelected: editor.selection.isSelected(node.id),
    isVector: isVectorNode(node),
    isVisible,
    label: node.name || label,
    node,
    visibilityLabel: isVisible ? "Hide layer" : "Show layer",
  };
};

export const getNodeGeometry = (
  editor: Editor,
  nodeId: string | null | undefined
) => {
  if (!nodeId) {
    return null;
  }

  return editor.geometry.getById(
    editor.nodes.all,
    editor.nodes.fonts.revision,
    nodeId
  );
};

export const getNodeRenderGeometry = (editor: Editor, nodeId: string) => {
  return getNodeSurfaceGeometry(editor, nodeId);
};

export const hitTestNodePoint = (
  editor: Editor,
  nodeId: string,
  point: Point,
  options: HitTestOptions = {}
) => {
  const node = editor.nodes.get(nodeId);
  const geometry = editor.nodes.getRenderGeometry(nodeId);

  if (!(hasNodeTransform(node) && geometry?.bbox && geometry.hitTestPoint)) {
    return false;
  }

  return geometry.hitTestPoint(
    getNodeLocalPoint(node, geometry.bbox, point),
    options
  );
};

export const getNodeRenderBounds = (editor: Editor, nodeId: string) => {
  return getNodeSurfaceLocalBounds(editor, nodeId, "render");
};

export const getNodeTransformBounds = (editor: Editor, nodeId: string) => {
  const isPathEditing = editor.tools.pathEditing.isActive(nodeId);

  return getNodeSurfaceLocalBounds(editor, nodeId, "transform", {
    useGuideBounds: isPathEditing,
    useSelectionBounds:
      !isPathEditing && Boolean(editor.nodes.getTransformElement(nodeId)),
  });
};

export const getNodeHitBounds = (editor: Editor, nodeId: string) => {
  return getNodeSurfaceHitBounds(editor, nodeId);
};

export const getNodeEditCapabilities = (editor: Editor, nodeId: string) => {
  return getNodeSurfaceEditCapabilities(editor, nodeId);
};

export const getNodeResizeMode = (editor: Editor, nodeId: string) => {
  return getNodeSurfaceResizeMode(editor, nodeId);
};

export const getNodeRotateMode = (editor: Editor, nodeId: string) => {
  return getNodeSurfaceRotateMode(editor, nodeId);
};

export const getEditablePathSession = (editor: Editor, nodeId: string) => {
  return getNodeSurfaceEditablePathSession(editor, nodeId);
};
