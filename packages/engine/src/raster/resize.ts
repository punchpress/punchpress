import type {
  ImageNodeDocument,
  TransformDocument,
} from "@punchpress/punch-schema";
import { scaleMask } from "../appearance/masks/mask-rebase";
import type { Editor } from "../editor";
import { getImageNodeBounds } from "../nodes/image/image-capabilities";
import {
  buildNodeCapabilityGeometry,
  getNodeFrameFromGeometry,
} from "../nodes/node-capabilities";
import type {
  Bounds,
  Point,
  ResizeHandle,
} from "../nodes/primitives/geometry-types";
import { getScaledImageNodeUpdate } from "../nodes/primitives/group-resize";
import {
  getFromCenterPointer,
  getNodeWorldCenter,
} from "../nodes/primitives/resize-from-center";
import {
  getLocalBoundsCenter,
  getNodeLocalPoint,
  getNodeTransformForPinnedWorldPoint,
} from "../nodes/primitives/rotation";
import {
  getRasterSurfaceBounds,
  getRasterSurfacePixelSize,
} from "../tools/brush-target";
import {
  areTransformsEqual,
  constrainRasterTargetSize,
  getOppositeHandlePoint,
  getTargetRasterSize,
  type RequestedRasterSize,
} from "./resize-math";

export interface RasterResizeSession {
  baseNode: ImageNodeDocument;
  nodeId: string;
  previewNode: ImageNodeDocument;
}

export const resizeRaster = async (
  editor: Editor,
  nodeId: string,
  {
    height = undefined,
    transform = undefined,
    width = undefined,
  }: {
    height?: number;
    transform?: Partial<TransformDocument>;
    width?: number;
  } = {}
) => {
  const node = editor.getNode(nodeId);
  if (!(node?.type === "image" && editor.rasterSurface?.resampleSurface)) {
    return false;
  }
  if (editor.rasterResizeOperations.has(nodeId)) {
    cancelRasterResize(editor, nodeId);
  }
  const currentPixelSize = getRasterSurfacePixelSize(editor, node);
  const requested: RequestedRasterSize = { height, width };
  const requestedTargetSize = getTargetRasterSize(editor, node, requested);
  if (!(currentPixelSize && requestedTargetSize)) {
    return false;
  }

  const targetSize = constrainRasterTargetSize(
    editor,
    node,
    requested,
    requestedTargetSize,
    currentPixelSize
  );
  const nextTransform: TransformDocument = transform
    ? { ...node.transform, ...transform }
    : node.transform;

  if (
    targetSize.height === node.height &&
    targetSize.width === node.width &&
    areTransformsEqual(nextTransform, node.transform)
  ) {
    editor.setSelectionDragPreview(null);
    return false;
  }

  const scaleX = targetSize.width / node.width;
  const scaleY = targetSize.height / node.height;
  const scaledNode: ImageNodeDocument = {
    ...node,
    ...getScaledImageNodeUpdate(node, scaleX, scaleY),
    height: targetSize.height,
    transform: nextTransform,
    width: targetSize.width,
  };

  const pixelSize = {
    height: Math.max(1, Math.round(currentPixelSize.height * scaleY)),
    width: Math.max(1, Math.round(currentPixelSize.width * scaleX)),
  };
  const nextNode: ImageNodeDocument = {
    ...scaledNode,
    pixelHeight: pixelSize.height,
    pixelWidth: pixelSize.width,
  };
  const sourceBounds = {
    height: nextNode.baseHeight ?? nextNode.height,
    width: nextNode.baseWidth ?? nextNode.width,
    x: nextNode.baseX ?? 0,
    y: nextNode.baseY ?? 0,
  };
  const bounds = getRasterSurfaceBounds(editor, nextNode);

  if (!bounds) {
    return false;
  }

  const historyMark = editor.markHistoryStep("resize raster");
  const operationId = Symbol(nodeId);

  editor.rasterResizeOperations.set(nodeId, operationId);
  editor.rasterResizeStates.set(nodeId, {
    phase: "resampling",
    targetHeight: targetSize.height,
    targetWidth: targetSize.width,
  });
  setResizePreview(editor, nextNode);
  editor.notifyInteractionPreviewChanged();

  try {
    const effect = await editor.rasterSurface.resampleSurface({
      bounds,
      pixelSize,
      sourceBounds,
      targetId: nodeId,
    });

    if (
      editor.rasterResizeOperations.get(nodeId) !== operationId ||
      editor.getNode(nodeId) !== node
    ) {
      editor.commitHistoryStep(historyMark);
      return false;
    }

    effect?.redo();
    editor.getState().updateNodeById(nodeId, {
      ...nextNode,
      ...scaleMask(editor, node, scaleX, scaleY),
    });
    editor.commitHistoryStep(
      historyMark,
      effect && editor.rasterCheckpoints.track(nodeId, effect)
    );
    editor.rasterCheckpoints.markChanged(nodeId);
    return true;
  } catch {
    editor.commitHistoryStep(historyMark);
    return false;
  } finally {
    if (editor.rasterResizeOperations.get(nodeId) === operationId) {
      editor.rasterResizeOperations.delete(nodeId);
      editor.rasterResizeStates.delete(nodeId);
      editor.setSelectionDragPreview(null);
      editor.notifyInteractionPreviewChanged();
    }
  }
};

export const cancelRasterResize = (
  editor: Editor,
  nodeId: string | undefined = undefined
) => {
  const targetIds = nodeId
    ? [nodeId]
    : [...editor.rasterResizeOperations.keys()];

  for (const targetId of targetIds) {
    editor.rasterSurface?.cancelResample?.(targetId);
    editor.rasterResizeOperations.delete(targetId);
    editor.rasterResizeStates.delete(targetId);
  }

  if (targetIds.length > 0) {
    editor.setSelectionDragPreview(null);
    editor.notifyInteractionPreviewChanged();
  }
};

export const beginRasterResize = (
  editor: Editor,
  nodeId: string
): RasterResizeSession | null => {
  const node = editor.getNode(nodeId);

  if (!(node?.type === "image" && !editor.getRasterResizeState(nodeId))) {
    return null;
  }

  return { baseNode: node, nodeId, previewNode: node };
};

export const updateRasterResize = (
  editor: Editor,
  session: RasterResizeSession | null | undefined,
  size: RequestedRasterSize
) => {
  if (!session) {
    return null;
  }

  const node = editor.getNode(session.nodeId);

  if (!(node?.type === "image" && node === session.baseNode)) {
    return null;
  }

  const targetSize = getTargetRasterSize(editor, session.baseNode, size);

  if (!targetSize) {
    return null;
  }

  const scaleX = targetSize.width / session.baseNode.width;
  const scaleY = targetSize.height / session.baseNode.height;
  session.previewNode = {
    ...session.baseNode,
    ...getScaledImageNodeUpdate(session.baseNode, scaleX, scaleY),
    height: targetSize.height,
    width: targetSize.width,
  };
  setResizePreview(editor, session.previewNode);
  return targetSize;
};

export const commitRasterResize = (
  editor: Editor,
  session: RasterResizeSession | null | undefined
) => {
  const node = session ? editor.getNode(session.nodeId) : null;
  const previewNode = session?.previewNode;

  if (!(node?.type === "image" && previewNode?.type === "image")) {
    editor.setSelectionDragPreview(null);
    return Promise.resolve(false);
  }

  return resizeRaster(editor, node.id, {
    height: previewNode.height,
    transform: previewNode.transform,
    width: previewNode.width,
  });
};

export const getRasterBoxResizeUpdate = (
  editor: Editor,
  node: ImageNodeDocument | null | undefined,
  bounds: Bounds,
  anchorCanvas: Point | null | undefined,
  pointCanvas: Point | null | undefined,
  handle: ResizeHandle | null | undefined,
  {
    fromCenter = false,
    preserveAspectRatio = false,
  }: { fromCenter?: boolean; preserveAspectRatio?: boolean } = {}
): ImageNodeDocument | null => {
  if (!(node?.type === "image" && anchorCanvas && pointCanvas && handle)) {
    return null;
  }

  const rawPointer = getNodeLocalPoint(node, bounds, pointCanvas);
  const pointer = fromCenter
    ? getFromCenterPointer(bounds, rawPointer, handle)
    : rawPointer;
  let width = node.width;
  let height = node.height;

  if (handle.endsWith("w")) {
    width = Math.max(1, node.width - pointer.x);
  } else if (handle.endsWith("e")) {
    width = Math.max(1, pointer.x);
  }

  if (handle.startsWith("n")) {
    height = Math.max(1, node.height - pointer.y);
  } else if (handle.startsWith("s")) {
    height = Math.max(1, pointer.y);
  }

  if (preserveAspectRatio || editor.isRasterAspectRatioLocked(node.id)) {
    const horizontalScale = width / node.width;
    const verticalScale = height / node.height;
    const scale =
      handle.length === 1
        ? handle === "e" || handle === "w"
          ? horizontalScale
          : verticalScale
        : Math.max(horizontalScale, verticalScale);

    width = node.width * scale;
    height = node.height * scale;
  }

  width = Math.max(1, Math.round(width));
  height = Math.max(1, Math.round(height));
  const scaleX = width / node.width;
  const scaleY = height / node.height;
  const nextNode: ImageNodeDocument = {
    ...node,
    ...getScaledImageNodeUpdate(node, scaleX, scaleY),
    height,
    width,
  };
  const nextBounds = getImageNodeBounds(nextNode);
  const anchorLocal = fromCenter
    ? getLocalBoundsCenter(nextBounds)
    : getOppositeHandlePoint(nextBounds, handle);

  return {
    ...nextNode,
    transform: {
      ...node.transform,
      ...getNodeTransformForPinnedWorldPoint(
        nextNode,
        nextBounds,
        anchorLocal,
        fromCenter ? getNodeWorldCenter(node, bounds) : anchorCanvas
      ),
    },
  };
};

const setResizePreview = (editor: Editor, node: ImageNodeDocument) => {
  const geometry = buildNodeCapabilityGeometry(node);
  const renderFrame = getNodeFrameFromGeometry(node, geometry, "render");
  const transformFrame = getNodeFrameFromGeometry(node, geometry, "transform");

  if (!(renderFrame && transformFrame)) {
    return;
  }

  editor.setSelectionDragPreview({
    effectiveNodeIdSet: new Set([node.id]),
    nodeIdSet: new Set([node.id]),
    nodeIds: [node.id],
    resize: {
      frame: renderFrame,
      nodeUpdate: nextNodeUpdate(node),
      transformFrame,
    },
  });
};

const nextNodeUpdate = (node: ImageNodeDocument) => ({
  baseHeight: node.baseHeight,
  baseWidth: node.baseWidth,
  baseX: node.baseX,
  baseY: node.baseY,
  height: node.height,
  transform: node.transform,
  width: node.width,
});
