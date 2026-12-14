import type { Editor } from "../../editor";
import {
  type Bounds,
  getNodeRotation,
  isArtboardNode,
  isContainerNode,
  isVectorNode,
  type NodeFrame,
  type Point,
  rotatePointAround,
} from "../../nodes";
import {
  getNodeSelectionFrame,
  getNodeWorldCorners,
  hasNodeTransform,
} from "./node-frame-queries";
import {
  applyPreviewDeltaToBounds,
  getOrientedSelectionFrame,
  normalizeRotationDelta,
} from "./selection-frame-math";

export const getSelectionPreviewDelta = (
  editor: Editor,
  nodeIds: readonly string[] = editor.selection.ids
): Point | null => {
  const preview = editor.selection.preview.drag;

  if (!preview?.delta) {
    return null;
  }

  const previewNodeIdSet = preview.nodeIdSet || new Set(preview.nodeIds);
  if (!nodeIds.every((nodeId) => previewNodeIdSet.has(nodeId))) {
    return null;
  }

  return preview.delta;
};

export const getSelectionFrameKey = (
  editor: Editor,
  nodeIds: readonly string[] = editor.selection.ids
) => {
  const previewDelta = getSelectionPreviewDelta(editor, nodeIds);

  return [
    ...nodeIds.map((nodeId) => {
      const frame = getNodeSelectionFrame(editor, nodeId);

      if (!frame) {
        return nodeId;
      }

      return JSON.stringify({
        bounds: frame.bounds,
        nodeId,
        transform: frame.transform || "",
      });
    }),
    JSON.stringify(previewDelta),
  ].join("|");
};

const getSharedSelectionRotation = (
  editor: Editor,
  nodeIds: readonly string[]
) => {
  const rotations = nodeIds
    .map((nodeId) => editor.nodes.get(nodeId))
    .filter(hasNodeTransform)
    .map((node) => getNodeRotation(node) || 0);

  if (rotations.length === 0) {
    return 0;
  }

  const firstRotation = rotations[0];
  const hasSharedRotation = rotations.every((rotation) => {
    return Math.abs(normalizeRotationDelta(rotation - firstRotation)) <= 0.1;
  });

  return hasSharedRotation ? firstRotation : 0;
};

const hasMeaningfulSelectionRotation = (
  editor: Editor,
  nodeIds: readonly string[]
) => {
  return nodeIds.some((nodeId) => {
    const node = editor.nodes.get(nodeId);

    return (
      hasNodeTransform(node) &&
      Math.abs(normalizeRotationDelta(getNodeRotation(node) || 0)) > 0.1
    );
  });
};

const getSelectionFrameBounds = (
  editor: Editor,
  nodeIds: readonly string[]
): Bounds | null => {
  const bounds = nodeIds
    .map((nodeId) => editor.nodes.getSelectionFrame(nodeId)?.bounds)
    .filter((bbox): bbox is Bounds => Boolean(bbox));

  if (bounds.length === 0) {
    return null;
  }

  const minX = Math.min(...bounds.map((bbox) => bbox.minX));
  const minY = Math.min(...bounds.map((bbox) => bbox.minY));
  const maxX = Math.max(...bounds.map((bbox) => bbox.maxX));
  const maxY = Math.max(...bounds.map((bbox) => bbox.maxY));

  return {
    height: maxY - minY,
    maxX,
    maxY,
    minX,
    minY,
    width: maxX - minX,
  };
};

const getSelectionFrameNodeIds = (
  editor: Editor,
  requestedNodeIds: readonly string[]
) => {
  const selectionFrameNodeIds: string[] = [];

  for (const nodeId of requestedNodeIds) {
    const node = editor.nodes.get(nodeId);

    if (!node) {
      continue;
    }

    if (!isContainerNode(node) || isArtboardNode(node)) {
      selectionFrameNodeIds.push(nodeId);
      continue;
    }

    if (
      isVectorNode(node) &&
      editor.nodes.getRenderGeometry(nodeId)?.selectionPoints?.length
    ) {
      selectionFrameNodeIds.push(nodeId);
      continue;
    }

    selectionFrameNodeIds.push(...editor.nodes.getDescendantLeafIds(nodeId));
  }

  return [...new Set(selectionFrameNodeIds)];
};

export const getSelectionTransformFrame = (
  editor: Editor,
  nodeIds: readonly string[] = editor.selection.ids,
  { includePreview = true } = {}
): NodeFrame | null => {
  const requestedNodeIds = nodeIds.filter((nodeId) =>
    Boolean(editor.nodes.get(nodeId))
  );

  if (requestedNodeIds.length === 0) {
    return null;
  }

  const previewNodeIds =
    editor.nodes.getEffectiveSelectionIds(requestedNodeIds);
  const selectionFrameNodeIds = getSelectionFrameNodeIds(
    editor,
    requestedNodeIds
  );
  const previewDelta = includePreview
    ? getSelectionPreviewDelta(editor, previewNodeIds)
    : null;

  if (
    requestedNodeIds.length === 1 &&
    !isContainerNode(editor.nodes.get(requestedNodeIds[0]))
  ) {
    const selectedNode = editor.nodes.get(requestedNodeIds[0]);
    const frame = editor.nodes.getTransformFrame(requestedNodeIds[0]);

    if (!(selectedNode && frame)) {
      return null;
    }

    return {
      bounds: applyPreviewDeltaToBounds(frame.bounds, previewDelta),
      transform: frame.transform,
    };
  }

  const selectionBounds = getSelectionFrameBounds(
    editor,
    selectionFrameNodeIds
  );
  const worldCorners = selectionFrameNodeIds.flatMap((nodeId) => {
    return getNodeWorldCorners(editor, nodeId);
  });

  if (!selectionBounds) {
    return null;
  }

  const sharedRotation = getSharedSelectionRotation(editor, previewNodeIds);

  if (sharedRotation === 0) {
    if (!hasMeaningfulSelectionRotation(editor, previewNodeIds)) {
      return {
        bounds: applyPreviewDeltaToBounds(selectionBounds, previewDelta),
        transform: undefined,
      };
    }

    const orientedFrame = getOrientedSelectionFrame(worldCorners);

    if (!(orientedFrame && Math.abs(orientedFrame.rotation) > 0.1)) {
      return {
        bounds: applyPreviewDeltaToBounds(selectionBounds, previewDelta),
        transform: undefined,
      };
    }

    return {
      bounds: applyPreviewDeltaToBounds(orientedFrame.bounds, previewDelta),
      transform: `rotate(${orientedFrame.rotation}deg)`,
    };
  }

  if (worldCorners.length === 0) {
    return {
      bounds: applyPreviewDeltaToBounds(selectionBounds, previewDelta),
      transform: undefined,
    };
  }

  const unrotatedCorners = worldCorners.map((point) => {
    return rotatePointAround(point, { x: 0, y: 0 }, -sharedRotation);
  });
  const minX = Math.min(...unrotatedCorners.map((point) => point.x));
  const minY = Math.min(...unrotatedCorners.map((point) => point.y));
  const maxX = Math.max(...unrotatedCorners.map((point) => point.x));
  const maxY = Math.max(...unrotatedCorners.map((point) => point.y));
  const width = maxX - minX;
  const height = maxY - minY;
  const worldCenter = rotatePointAround(
    {
      x: minX + width / 2,
      y: minY + height / 2,
    },
    { x: 0, y: 0 },
    sharedRotation
  );

  return {
    bounds: applyPreviewDeltaToBounds(
      {
        height,
        maxX: worldCenter.x + width / 2,
        maxY: worldCenter.y + height / 2,
        minX: worldCenter.x - width / 2,
        minY: worldCenter.y - height / 2,
        width,
      },
      previewDelta
    ),
    transform: `rotate(${sharedRotation}deg)`,
  };
};
