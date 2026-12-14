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
  return withResizePreview(
    editor,
    nodeIds,
    getSelectionBounds(editor, nodeIds)
  );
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

  const bounds = nodeIds
    .map((nodeId) => editor.nodes.getWorldBounds(nodeId))
    .filter((bbox): bbox is Bounds => Boolean(bbox));

  if (bounds.length === 0) {
    return null;
  }

  const minX = Math.min(...bounds.map((bbox) => bbox.minX));
  const minY = Math.min(...bounds.map((bbox) => bbox.minY));
  const maxX = Math.max(...bounds.map((bbox) => bbox.maxX));
  const maxY = Math.max(...bounds.map((bbox) => bbox.maxY));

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

const withResizePreview = (
  editor: Editor,
  nodeIds: readonly string[],
  bounds: Bounds | null
): Bounds | null => {
  const preview = editor.selection.preview.drag;
  const resize = preview?.resize;
  const previewNodeIds = preview?.nodeIds;
  const scale = resize?.scale;

  if (!(
    bounds &&
    resize?.anchorCanvas &&
    typeof scale === "number" &&
    Number.isFinite(scale) &&
    previewNodeIds &&
    previewNodeIds.length === nodeIds.length &&
    nodeIds.every((nodeId) => previewNodeIds.includes(nodeId))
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
