import { useEffect, useState } from "react";
import { useEditor } from "../../../editor-react/use-editor";
import { useEditorValue } from "../../../editor-react/use-editor-value";
import {
  type LayerThumbnail,
  type LayerThumbnailPart,
  renderLayerThumbnail,
} from "./layer-thumbnail-render";

const IDLE_TIMEOUT_MS = 400;

// Rendered thumbnails by the record they were drawn from, so rows that
// scroll back into view reuse them. Containers key on the whole node list,
// since a child edit leaves the container record untouched.
const cache = new WeakMap<object, Map<string, LayerThumbnail | null>>();

// A layer thumbnail (SVG data URL or pixel canvas), redrawn when idle after the layer's
// record, fonts, mask pixels, or raster pixels change.
export const useLayerThumbnail = (nodeId: string, part: LayerThumbnailPart) => {
  const editor = useEditor();
  const { fontRevision, source } = useEditorValue((nextEditor, state) => {
    const node = nextEditor.getNode(nodeId);

    return {
      fontRevision: state.fontRevision,
      source:
        part === "content" && nextEditor.getChildNodeIds(nodeId).length > 0
          ? state.nodes
          : node,
    };
  });
  const cacheKey = `${part}:${fontRevision}`;
  const [src, setSrc] = useState<LayerThumbnail | null>(
    () => (source && cache.get(source)?.get(cacheKey)) ?? null
  );

  useEffect(() => {
    if (!source) {
      setSrc(null);
      return;
    }

    let handle: number | null = null;
    const render = () => {
      handle = null;
      const next = renderLayerThumbnail(editor, nodeId, part);
      const entries = cache.get(source) ?? new Map();

      entries.set(cacheKey, next);
      cache.set(source, entries);
      setSrc(next);
    };
    const schedule = () => {
      if (handle === null) {
        handle = whenIdle(render);
      }
    };
    const cached = cache.get(source);

    if (cached?.has(cacheKey)) {
      setSrc(cached.get(cacheKey) ?? null);
    } else {
      schedule();
    }

    const unsubscribe = subscribePixels(editor, nodeId, part, () => {
      cache.get(source)?.delete(cacheKey);
      schedule();
    });

    return () => {
      unsubscribe?.();

      if (handle !== null) {
        cancelIdle(handle);
      }
    };
  }, [cacheKey, editor, nodeId, part, source]);

  return src;
};

// Safari has no idle callbacks; a timeout still keeps renders off the
// gesture's frame.
const whenIdle = (callback: () => void) =>
  typeof requestIdleCallback === "function"
    ? requestIdleCallback(callback, { timeout: IDLE_TIMEOUT_MS })
    : window.setTimeout(callback, IDLE_TIMEOUT_MS / 4);

const cancelIdle = (handle: number) => {
  if (typeof cancelIdleCallback === "function") {
    cancelIdleCallback(handle);
  } else {
    window.clearTimeout(handle);
  }
};

// Pixel edits that never touch the record: mask strokes and raster strokes.
const subscribePixels = (
  editor,
  nodeId: string,
  part,
  onChange: () => void
) => {
  if (part === "mask") {
    return editor.subscribeMaskPixels((changedId: string) => {
      if (changedId === nodeId) {
        onChange();
      }
    });
  }

  if (part === "content" && editor.getNode(nodeId)?.type === "image") {
    return editor.rasterSurface?.subscribePresentation?.(nodeId, onChange);
  }

  return null;
};
