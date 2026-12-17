import type { ImageNodeDocument } from "@punchpress/punch-schema";
import { shiftMask } from "../appearance";
import type { Editor } from "../editor";
import {
  type BoundsEdges,
  getImageNodeBounds,
  getNodeTransformForPinnedWorldPoint,
  getNodeWorldPoint,
} from "../nodes";
import { hasRasterCrop } from "./brush-target-bounds";
import type {
  RasterDirtyRegion,
  RasterHistoryPatch,
  RasterTarget,
} from "./contracts";

export const composeRasterHistoryPatches = (
  candidates: readonly (RasterHistoryPatch | null | undefined)[]
): RasterHistoryPatch | null => {
  const patches = candidates.filter(
    (patch): patch is RasterHistoryPatch =>
      patch !== null && patch !== undefined
  );

  if (patches.length === 0) {
    return null;
  }

  return {
    redo: () => {
      for (const patch of patches) {
        patch.redo();
      }
    },
    undo: () => {
      for (const patch of [...patches].reverse()) {
        patch.undo();
      }
    },
  };
};

export const expandFrameRasterToDirtyRegion = (
  editor: Editor,
  node: ImageNodeDocument,
  target: RasterTarget,
  dirtyRegion: RasterDirtyRegion | null | undefined
): RasterHistoryPatch | null => {
  if (!dirtyRegion || hasRasterCrop(node)) {
    return null;
  }

  const scaleX = target.pixelSize.width / target.bounds.width;
  const scaleY = target.pixelSize.height / target.bounds.height;

  return expandFrameRasterToBounds(editor, node, {
    maxX: target.bounds.x + (dirtyRegion.x + dirtyRegion.width) / scaleX,
    maxY: target.bounds.y + (dirtyRegion.y + dirtyRegion.height) / scaleY,
    minX: target.bounds.x + dirtyRegion.x / scaleX,
    minY: target.bounds.y + dirtyRegion.y / scaleY,
  });
};

export const expandFrameRasterToBounds = (
  editor: Editor,
  node: ImageNodeDocument,
  dirty: BoundsEdges
): RasterHistoryPatch | null => {
  if (node.parentId === "root") {
    return null;
  }

  const minX = Math.min(0, Math.floor(dirty.minX));
  const minY = Math.min(0, Math.floor(dirty.minY));
  const maxX = Math.max(node.width, Math.ceil(dirty.maxX));
  const maxY = Math.max(node.height, Math.ceil(dirty.maxY));

  if (minX === 0 && minY === 0 && maxX === node.width && maxY === node.height) {
    return null;
  }

  const beforeNode = editor.nodes.get(node.id);

  if (beforeNode?.type !== "image") {
    return null;
  }

  const nextNode: ImageNodeDocument = {
    ...beforeNode,
    baseHeight: beforeNode.baseHeight ?? beforeNode.height,
    baseWidth: beforeNode.baseWidth ?? beforeNode.width,
    height: maxY - minY,
    width: maxX - minX,
  };
  const pinnedWorldPoint = getNodeWorldPoint(node, getImageNodeBounds(node), {
    x: 0,
    y: 0,
  });
  const transform = getNodeTransformForPinnedWorldPoint(
    nextNode,
    getImageNodeBounds(nextNode),
    { x: -minX, y: -minY },
    pinnedWorldPoint
  );
  const shiftX = -minX;
  const shiftY = -minY;
  const afterNode: ImageNodeDocument = {
    ...nextNode,
    ...shiftMask(editor, beforeNode, shiftX, shiftY),
    transform: { ...nextNode.transform, ...transform },
  };
  const apply = (next: ImageNodeDocument, x: number, y: number) => {
    editor.getState().updateNodeById(node.id, next);
    editor.rasterSurface?.shiftSurfaceBounds?.(node.id, x, y);
  };

  apply(afterNode, shiftX, shiftY);
  return {
    redo: () => apply(afterNode, shiftX, shiftY),
    undo: () => apply(beforeNode, -shiftX, -shiftY),
  };
};
