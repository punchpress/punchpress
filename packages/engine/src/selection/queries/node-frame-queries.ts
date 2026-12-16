import type { NodeDocument } from "@punchpress/punch-schema";
import type { Editor } from "../../editor";
import {
  type Bounds,
  getLocalBoundsCenter,
  getNodeRotation,
  getNodeSurfaceFrame,
  getNodeSurfaceLocalBounds,
  getNodeWorldPoint,
  getNodeWorldTransform,
  getNodeX,
  getNodeY,
  getWorldPointFromTransformFrame,
  type HasTransform,
  isGroupNode,
  isVectorNode,
  type NodeFrame,
  type Point,
} from "../../nodes";
import { getOverlayWorldFrame } from "./overlay-frame";
import {
  getOrientedSelectionFrame,
  getSelectionFrameAtRotation,
  normalizeSelectionFrameRotation,
} from "./selection-frame-math";

export const hasNodeTransform = (
  node: NodeDocument | null | undefined
): node is Exclude<NodeDocument, { type: "empty" }> => {
  return Boolean(node && "transform" in node && node.transform);
};

const getVectorChildPathWorldPoints = (
  editor: Editor,
  nodeId: string
): Point[] => {
  const node = editor.nodes.get(nodeId);
  const parentNode = node?.parentId ? editor.nodes.get(node.parentId) : null;

  if (!(node?.type === "path" && parentNode?.type === "vector")) {
    return [];
  }

  const bounds = getNodeSurfaceLocalBounds(editor, nodeId, "transform", {
    useSelectionBounds: Boolean(editor.nodes.getTransformElement(nodeId)),
  });
  const parentGeometry = editor.nodes.getRenderGeometry(parentNode.id);

  if (!(bounds && parentGeometry?.bbox)) {
    return [];
  }

  const childFrame = getNodeWorldTransform(node, bounds);
  const parentFrame = getNodeWorldTransform(parentNode, parentGeometry.bbox);

  return [
    { x: bounds.minX, y: bounds.minY },
    { x: bounds.maxX, y: bounds.minY },
    { x: bounds.maxX, y: bounds.maxY },
    { x: bounds.minX, y: bounds.maxY },
  ].map((point) => {
    return getWorldPointFromTransformFrame(
      parentFrame,
      getWorldPointFromTransformFrame(childFrame, point)
    );
  });
};

const getVectorChildPathWorldFrame = (
  editor: Editor,
  nodeId: string
): NodeFrame | null => {
  const node = editor.nodes.get(nodeId);
  const parentNode = node?.parentId ? editor.nodes.get(node.parentId) : null;
  const worldPoints = getVectorChildPathWorldPoints(editor, nodeId);

  if (worldPoints.length === 0) {
    return null;
  }

  const preferredRotation =
    hasNodeTransform(node) && hasNodeTransform(parentNode)
      ? normalizeSelectionFrameRotation(
          (getNodeRotation(parentNode) || 0) + (getNodeRotation(node) || 0)
        )
      : 0;
  const frame =
    getSelectionFrameAtRotation(worldPoints, preferredRotation) ||
    getOrientedSelectionFrame(worldPoints);

  if (!frame) {
    return null;
  }

  return {
    bounds: frame.bounds,
    transform:
      Math.abs(frame.rotation) > 0.1
        ? `rotate(${frame.rotation}deg)`
        : undefined,
  };
};

export const getNodeRenderFrame = (
  editor: Editor,
  nodeId: string | null | undefined
) => {
  if (!nodeId) {
    return null;
  }

  const node = editor.nodes.get(nodeId);
  if (!node) {
    return null;
  }

  return getNodeSurfaceFrame(editor, nodeId, "render");
};

export const getNodeSelectionFrame = (
  editor: Editor,
  nodeId: string | null | undefined
): NodeFrame | null => {
  if (!nodeId) {
    return null;
  }

  const node = editor.nodes.get(nodeId);
  if (!node) {
    return null;
  }

  const vectorChildFrame = getVectorChildPathWorldFrame(editor, nodeId);

  if (vectorChildFrame) {
    return vectorChildFrame;
  }

  if (editor.tools.pathEditing.isActive(nodeId)) {
    return getNodeSurfaceFrame(editor, nodeId, "selection", {
      useSelectionBounds: Boolean(editor.nodes.getTransformElement(nodeId)),
    });
  }

  const frame = getNodeSurfaceFrame(editor, nodeId, "selection", {
    useSelectionBounds: Boolean(editor.nodes.getTransformElement(nodeId)),
  });

  if (frame) {
    return frame;
  }

  const bounds = getNodeSurfaceLocalBounds(editor, nodeId, "selection", {
    useSelectionBounds: Boolean(editor.nodes.getTransformElement(nodeId)),
  });

  return bounds && hasNodeTransform(node)
    ? getOverlayWorldFrame(node, bounds)
    : null;
};

export const getNodeTransformFrame = (
  editor: Editor,
  nodeId: string | null | undefined
): NodeFrame | null => {
  if (!nodeId) {
    return null;
  }

  const node = editor.nodes.get(nodeId);
  const vectorChildFrame = getVectorChildPathWorldFrame(editor, nodeId);

  if (vectorChildFrame) {
    return vectorChildFrame;
  }

  const bounds = editor.nodes.getTransformBounds(nodeId);
  const isPathEditing = editor.tools.pathEditing.isActive(nodeId);
  const geometry = isPathEditing ? editor.nodes.getGeometry(nodeId) : null;

  if (!(hasNodeTransform(node) && bounds)) {
    return getNodeSurfaceFrame(editor, nodeId, "transform", {
      useSelectionBounds: Boolean(editor.nodes.getTransformElement(nodeId)),
    });
  }

  if (isPathEditing && geometry?.bbox) {
    const renderCenter = getLocalBoundsCenter(geometry.bbox);
    const worldCenter = {
      x: getNodeX(node) + renderCenter.x,
      y: getNodeY(node) + renderCenter.y,
    };
    const transformFrame = {
      localCenter: renderCenter,
      rotation: getNodeRotation(node) || 0,
      scaleX: node.transform.scaleX ?? 1,
      scaleY: node.transform.scaleY ?? 1,
      worldCenter,
    };
    const corners = [
      { x: bounds.minX, y: bounds.minY },
      { x: bounds.maxX, y: bounds.minY },
      { x: bounds.maxX, y: bounds.maxY },
      { x: bounds.minX, y: bounds.maxY },
    ].map((point) => getWorldPointFromTransformFrame(transformFrame, point));
    const xs = corners.map((point) => point.x);
    const ys = corners.map((point) => point.y);

    return {
      bounds: {
        height: Math.max(...ys) - Math.min(...ys),
        maxX: Math.max(...xs),
        maxY: Math.max(...ys),
        minX: Math.min(...xs),
        minY: Math.min(...ys),
        width: Math.max(...xs) - Math.min(...xs),
      },
      transform: undefined,
    };
  }

  return (
    getNodeSurfaceFrame(editor, nodeId, "transform", {
      useSelectionBounds: Boolean(editor.nodes.getTransformElement(nodeId)),
    }) || getOverlayWorldFrame(node, bounds)
  );
};

export const getNodeFrame = getNodeSelectionFrame;

export const getFrameLeafIds = (editor: Editor, nodeId: string) => {
  const leaves = editor.nodes.getDescendantLeafIds(nodeId);
  if (!editor.nodes.isGroup(nodeId)) return leaves;
  const visible = leaves.filter(editor.nodes.isEffectivelyVisible);
  return visible.length ? visible : leaves;
};

export const getNodeWorldCorners = (
  editor: Editor,
  nodeId: string
): Point[] => {
  const node = editor.nodes.get(nodeId);

  if (!node) {
    return [];
  }

  const vectorChildPoints = getVectorChildPathWorldPoints(editor, nodeId);

  if (vectorChildPoints.length > 0) {
    return vectorChildPoints;
  }

  if (isVectorNode(node)) {
    return [...(editor.nodes.getRenderGeometry(nodeId)?.selectionPoints || [])];
  }

  if (isGroupNode(node)) {
    return getFrameLeafIds(editor, nodeId).flatMap((leafId) =>
      getNodeWorldCorners(editor, leafId)
    );
  }

  const bounds = editor.nodes.getTransformBounds(nodeId);

  if (!(bounds && hasNodeTransform(node))) {
    return [];
  }

  return [
    { x: bounds.minX, y: bounds.minY },
    { x: bounds.maxX, y: bounds.minY },
    { x: bounds.maxX, y: bounds.maxY },
    { x: bounds.minX, y: bounds.maxY },
  ].map((point) => getNodeWorldPoint(node as HasTransform, bounds, point));
};

export const getNodeWorldBounds = (
  editor: Editor,
  nodeId: string
): Bounds | null => {
  const corners = getNodeWorldCorners(editor, nodeId);

  if (corners.length === 0) {
    return null;
  }

  const xs = corners.map((point) => point.x);
  const ys = corners.map((point) => point.y);
  const minX = Math.min(...xs);
  const minY = Math.min(...ys);
  const maxX = Math.max(...xs);
  const maxY = Math.max(...ys);

  return { height: maxY - minY, maxX, maxY, minX, minY, width: maxX - minX };
};
