import type { Editor } from "@punchpress/engine";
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

// A layer thumbnail (SVG data URL or pixel canvas), redrawn when idle after
// the layer's record, fonts, mask pixels, or raster pixels change.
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
  // Pixel edits leave the record alone, and a row scrolled out of view hears
  // none of them, so a cached pixel thumbnail only fills the slot until a
  // fresh draw.
  const drawsPixels =
    part === "mask" || (part === "content" && source?.type === "image");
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
    let latest = 0;
    let pendingAfterStroke = false;
    const isStrokeActive = () =>
      Boolean(editor.rasterStrokeRuntime?.hasActiveSession?.());
    const render = () => {
      handle = null;
      if (isStrokeActive()) {
        pendingAfterStroke = true;
        return;
      }
      latest += 1;
      const request = latest;

      void Promise.resolve(renderLayerThumbnail(editor, nodeId, part)).then(
        (next) => {
          if (request !== latest) {
            return;
          }

          const entries = cache.get(source) ?? new Map();

          entries.set(cacheKey, next);
          cache.set(source, entries);
          setSrc(next);
        }
      );
    };
    const schedule = () => {
      if (isStrokeActive()) {
        pendingAfterStroke = true;
        return;
      }

      if (handle === null) {
        handle = whenIdle(render);
      }
    };
    const cached = cache.get(source);

    if (cached?.has(cacheKey)) {
      setSrc(cached.get(cacheKey) ?? null);
    }

    if (drawsPixels || !cached?.has(cacheKey)) {
      schedule();
    }

    const unsubscribe = drawsPixels
      ? subscribePixels(editor, nodeId, part, schedule)
      : null;
    const unsubscribeStrokeEnd = drawsPixels
      ? editor.subscribeInteractionPreview(() => {
          if (pendingAfterStroke && !isStrokeActive()) {
            pendingAfterStroke = false;
            schedule();
          }
        })
      : null;

    return () => {
      latest += 1;
      unsubscribe?.();
      unsubscribeStrokeEnd?.();

      if (handle !== null) {
        cancelIdle(handle);
      }
    };
  }, [cacheKey, drawsPixels, editor, nodeId, part, source]);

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

// Pixel changes that never touch the record: mask strokes, raster strokes,
// and an image's resident surface arriving or being swapped by undo.
const subscribePixels = (
  editor: Editor,
  nodeId: string,
  part: LayerThumbnailPart,
  onChange: () => void
) => {
  if (part === "mask") {
    return editor.subscribeMaskPixels((changedId: string) => {
      if (changedId === nodeId) {
        onChange();
      }
    });
  }

  const raster = editor.rasterSurface;
  let presentation = raster?.getPresentation?.(nodeId) ?? null;
  const unsubscribeSurfaces = raster?.subscribe?.(() => {
    const next = raster.getPresentation?.(nodeId) ?? null;

    if (next !== presentation) {
      presentation = next;
      onChange();
    }
  });
  const unsubscribeStrokes = raster?.subscribePresentation?.(nodeId, onChange);

  return () => {
    unsubscribeSurfaces?.();
    unsubscribeStrokes?.();
  };
};
