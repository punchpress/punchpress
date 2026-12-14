import type {
  ImageNodeDocument,
  TransformDocument,
} from "@punchpress/punch-schema";
import { scaleMask } from "../appearance/masks/mask-rebase";
import type { Editor } from "../editor";
import { getScaledImageNodeUpdate } from "../nodes/primitives/group-resize";
import { setResizePreview } from "./resize-box";
import {
  areTransformsEqual,
  constrainRasterTargetSize,
  getTargetRasterSize,
  type RequestedRasterSize,
} from "./resize-math";

export { getRasterBoxResizeUpdate } from "./resize-box";

export interface RasterResizeSession {
  baseNode: ImageNodeDocument;
  nodeId: string;
  previewNode: ImageNodeDocument;
}

const getSourceBounds = (node: ImageNodeDocument) => ({
  height: node.baseHeight ?? node.height,
  width: node.baseWidth ?? node.width,
  x: node.baseX ?? 0,
  y: node.baseY ?? 0,
});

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
  const requested: RequestedRasterSize = { height, width };
  const requestedTargetSize = getTargetRasterSize(editor, node, requested);
  if (!requestedTargetSize) {
    return false;
  }

  const currentSource = getSourceBounds(node);
  const currentPixelSize = editor.rasterSurface.getSurfaceGeometry?.(
    nodeId,
    currentSource
  )?.pixelSize ?? {
    height: node.pixelHeight ?? currentSource.height,
    width: node.pixelWidth ?? currentSource.width,
  };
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
  const sourceBounds = getSourceBounds(nextNode);
  const bounds =
    editor.rasterSurface.getSurfaceGeometry?.(nodeId, sourceBounds)?.bounds ??
    sourceBounds;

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
