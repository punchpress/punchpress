import type { Editor } from "@punchpress/engine";
import { useEffect, useState } from "react";
import { useEditor } from "./use-editor";
import { useEditorValue } from "./use-editor-value";

export type LayerThumbnailPart = "content" | "mask" | "vectorMask";
export type LayerThumbnail = string | HTMLCanvasElement;
export type RenderLayerThumbnail = (
  editor: Editor,
  nodeId: string,
  part: LayerThumbnailPart
) => LayerThumbnail | null | Promise<LayerThumbnail | null>;

const IDLE_TIMEOUT_MS = 400;

const cache = new WeakMap<object, Map<string, LayerThumbnail | null>>();

export const useLayerThumbnail = (
  nodeId: string,
  part: LayerThumbnailPart,
  renderThumbnail: RenderLayerThumbnail
) => {
  const editor = useEditor();
  const { fontRevision, source } = useEditorValue((nextEditor, state) => {
    const node = nextEditor.nodes.get(nodeId);

    return {
      fontRevision: state.fontRevision,
      source:
        part === "content" && nextEditor.nodes.getChildIds(nodeId).length > 0
          ? state.nodes
          : node,
    };
  });
  const drawsPixels =
    part === "mask" ||
    (part === "content" &&
      source !== null &&
      !Array.isArray(source) &&
      source.type === "image");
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

      void Promise.resolve(renderThumbnail(editor, nodeId, part)).then(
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
      ? editor.selection.preview.subscribeInteraction(() => {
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
  }, [cacheKey, drawsPixels, editor, nodeId, part, renderThumbnail, source]);

  return src;
};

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

const subscribePixels = (
  editor: Editor,
  nodeId: string,
  part: LayerThumbnailPart,
  onChange: () => void
) => {
  if (part === "mask") {
    return editor.appearance.masks.subscribePixels((changedId: string) => {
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
