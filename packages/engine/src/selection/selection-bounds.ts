import type { Editor } from "../editor";
import type { Bounds } from "../nodes";
import { measurePerf } from "../perf-hooks";
import { PERF_SPANS } from "../perf-labels";

const getSelectionBoundsCache = (editor: Editor): Map<string, Bounds> => {
  if (
    editor.selectionBoundsCache?.nodes === editor.nodes.all &&
    editor.selectionBoundsCache?.fontRevision === editor.nodes.fonts.revision
  ) {
    return editor.selectionBoundsCache.entries;
  }

  const entries = new Map<string, Bounds>();

  editor.selectionBoundsCache = {
    entries,
    fontRevision: editor.nodes.fonts.revision,
    nodes: editor.nodes.all,
  };

  return entries;
};

export const getSelectionBounds = (
  editor: Editor,
  nodeIds: readonly string[]
): Bounds | null => {
  return measurePerf(PERF_SPANS.selectionBoundsCompute, () =>
    getMovedSelectionBounds(editor, nodeIds)
  );
};

export const getSelectionPreviewBounds = (
  editor: Editor,
  nodeIds: readonly string[]
): Bounds | null => {
  const moved = getSelectionBounds(editor, nodeIds);
  const resized = withResizePreview(editor, nodeIds, moved);

  return withRotatePreview(editor, nodeIds, resized);
};

const getMovedSelectionBounds = (
  editor: Editor,
  nodeIds: readonly string[]
): Bounds | null => {
  const previewDelta = editor.nodes.getSelectionPreviewDelta(nodeIds);
  const cacheKey = nodeIds.join("\0");
  const cache = cacheKey ? getSelectionBoundsCache(editor) : null;
  const cachedBounds = cacheKey ? cache?.get(cacheKey) : null;

  if (cachedBounds) {
    if (previewDelta) {
      return {
        ...cachedBounds,
        maxX: cachedBounds.maxX + previewDelta.x,
        maxY: cachedBounds.maxY + previewDelta.y,
        minX: cachedBounds.minX + previewDelta.x,
        minY: cachedBounds.minY + previewDelta.y,
      };
    }

    return cachedBounds;
  }

  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  let found = false;

  for (const nodeId of nodeIds) {
    const bbox = editor.nodes.getWorldBounds(nodeId);

    if (!bbox) {
      continue;
    }

    found = true;

    if (bbox.minX < minX) {
      minX = bbox.minX;
    }
    if (bbox.minY < minY) {
      minY = bbox.minY;
    }
    if (bbox.maxX > maxX) {
      maxX = bbox.maxX;
    }
    if (bbox.maxY > maxY) {
      maxY = bbox.maxY;
    }
  }

  if (!found) {
    return null;
  }

  const selectionBounds: Bounds = {
    height: maxY - minY,
    maxX,
    maxY,
    minX,
    minY,
    width: maxX - minX,
  };

  cache?.set(cacheKey, selectionBounds);

  if (!previewDelta) {
    return selectionBounds;
  }

  return {
    ...selectionBounds,
    maxX: selectionBounds.maxX + previewDelta.x,
    maxY: selectionBounds.maxY + previewDelta.y,
    minX: selectionBounds.minX + previewDelta.x,
    minY: selectionBounds.minY + previewDelta.y,
  };
};

const matchesPreviewNodeIds = (
  previewNodeIds: readonly string[] | undefined,
  nodeIds: readonly string[]
) => {
  if (!previewNodeIds || previewNodeIds.length !== nodeIds.length) {
    return false;
  }

  if (previewNodeIds === nodeIds) {
    return true;
  }

  if (nodeIds.length <= 4) {
    return nodeIds.every((nodeId) => previewNodeIds.includes(nodeId));
  }

  const previewNodeIdSet = new Set(previewNodeIds);

  return nodeIds.every((nodeId) => previewNodeIdSet.has(nodeId));
};

const withResizePreview = (
  editor: Editor,
  nodeIds: readonly string[],
  bounds: Bounds | null
): Bounds | null => {
  const preview = editor.selection.preview.drag;
  const resize = preview?.resize;
  const scale = resize?.scale;

  if (!(
    bounds &&
    resize?.anchorCanvas &&
    typeof scale === "number" &&
    Number.isFinite(scale) &&
    matchesPreviewNodeIds(preview?.nodeIds, nodeIds)
  )) {
    return bounds;
  }

  const { anchorCanvas: anchor } = resize;
  const minX = anchor.x + (bounds.minX - anchor.x) * scale;
  const minY = anchor.y + (bounds.minY - anchor.y) * scale;
  const width = bounds.width * scale;
  const height = bounds.height * scale;

  return {
    height,
    maxX: minX + width,
    maxY: minY + height,
    minX,
    minY,
    width,
  };
};

const withRotatePreview = (
  editor: Editor,
  nodeIds: readonly string[],
  bounds: Bounds | null
): Bounds | null => {
  const preview = editor.selection.preview.drag;
  const rotate = preview?.rotate;
  const center = rotate?.centerCanvas ?? rotate?.center;
  const deltaRotation = rotate?.deltaRotation;

  if (!(
    bounds &&
    center &&
    typeof deltaRotation === "number" &&
    Number.isFinite(deltaRotation) &&
    deltaRotation !== 0 &&
    matchesPreviewNodeIds(preview?.nodeIds, nodeIds)
  )) {
    return bounds;
  }

  const radians = (deltaRotation * Math.PI) / 180;
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);
  const corners = [
    { x: bounds.minX, y: bounds.minY },
    { x: bounds.maxX, y: bounds.minY },
    { x: bounds.maxX, y: bounds.maxY },
    { x: bounds.minX, y: bounds.maxY },
  ];
  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;

  for (const corner of corners) {
    const dx = corner.x - center.x;
    const dy = corner.y - center.y;
    const rx = center.x + dx * cos - dy * sin;
    const ry = center.y + dx * sin + dy * cos;

    if (rx < minX) {
      minX = rx;
    }
    if (ry < minY) {
      minY = ry;
    }
    if (rx > maxX) {
      maxX = rx;
    }
    if (ry > maxY) {
      maxY = ry;
    }
  }

  return {
    height: maxY - minY,
    maxX,
    maxY,
    minX,
    minY,
    width: maxX - minX,
  };
};
