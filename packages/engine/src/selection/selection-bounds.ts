import { measurePerf } from "../perf/perf-hooks";
import { PERF_SPANS } from "../perf/perf-labels";

const getSelectionBoundsCache = (editor) => {
  if (
    editor.selectionBoundsCache?.nodes === editor.nodes &&
    editor.selectionBoundsCache?.fontRevision === editor.fontRevision
  ) {
    return editor.selectionBoundsCache.entries;
  }

  const entries = new Map();

  editor.selectionBoundsCache = {
    entries,
    fontRevision: editor.fontRevision,
    nodes: editor.nodes,
  };

  return entries;
};

export const getSelectionBounds = (editor, nodeIds) => {
  return measurePerf(PERF_SPANS.selectionBoundsCompute, () =>
    getMovedSelectionBounds(editor, nodeIds)
  );
};

// What the selection overlay draws: the move preview, plus a multi-selection
// resize previewed as a scale about its anchor until the gesture commits.
export const getSelectionPreviewBounds = (editor, nodeIds) => {
  return withResizePreview(
    editor,
    nodeIds,
    getSelectionBounds(editor, nodeIds)
  );
};

const getMovedSelectionBounds = (editor, nodeIds) => {
  const previewDelta = editor.getSelectionPreviewDelta(nodeIds);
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

  // What the layers cover, rotation included.
  const bounds = nodeIds
    .map((nodeId) => editor.getNodeWorldBounds(nodeId))
    .filter(Boolean);

  if (bounds.length === 0) {
    return null;
  }

  const minX = Math.min(...bounds.map((bbox) => bbox.minX));
  const minY = Math.min(...bounds.map((bbox) => bbox.minY));
  const maxX = Math.max(...bounds.map((bbox) => bbox.maxX));
  const maxY = Math.max(...bounds.map((bbox) => bbox.maxY));

  const selectionBounds = {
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

const withResizePreview = (editor, nodeIds, bounds) => {
  const preview = editor.selectionDragPreview;
  const resize = preview?.resize;

  if (
    !(
      bounds &&
      resize?.anchorCanvas &&
      Number.isFinite(resize.scale) &&
      preview.nodeIds?.length === nodeIds.length &&
      nodeIds.every((nodeId) => preview.nodeIds.includes(nodeId))
    )
  ) {
    return bounds;
  }

  const { anchorCanvas: anchor, scale } = resize;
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
