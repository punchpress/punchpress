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

const cacheByEditor = new WeakMap<
  object,
  Map<string, { key: string; value: LayerThumbnail | null }>
>();

const getEditorThumbnailCache = (editor: object) => {
  let entries = cacheByEditor.get(editor);

  if (!entries) {
    entries = new Map();
    cacheByEditor.set(editor, entries);
  }

  return entries;
};

const getThumbnailRevisionKey = (
  editor: Editor,
  nodeId: string,
  part: LayerThumbnailPart,
  fontRevision: number
): { drawsPixels: boolean; key: string } | null => {
  const node = editor.nodes.get(nodeId);

  if (!node) {
    return null;
  }

  if (part === "mask") {
    const mask = "mask" in node ? node.mask : null;

    return {
      drawsPixels: true,
      key: `mask:${mask?.assetId ?? ""}:${mask?.outside ?? 0}:${mask?.enabled !== false ? 1 : 0}:${mask?.bounds.x ?? 0}:${mask?.bounds.y ?? 0}:${mask?.bounds.width ?? 0}:${mask?.bounds.height ?? 0}`,
    };
  }

  if (part === "vectorMask") {
    const vectorMask = "vectorMask" in node ? node.vectorMask : null;

    return {
      drawsPixels: false,
      key: `vectorMask:${vectorMask ? JSON.stringify(vectorMask) : ""}`,
    };
  }

  const artRevision = editor.nodes.getArtRevision(nodeId);
  const hasChildren = editor.nodes.getChildIds(nodeId).length > 0;
  const drawsPixels = !hasChildren && node.type === "image";
  const scopedFontRevision = hasChildren
    ? fontRevision
    : node.type === "text"
      ? editor.nodes.fonts.getFontRevision(node.font)
      : 0;

  return {
    drawsPixels,
    key: `content:${scopedFontRevision}:${artRevision}`,
  };
};

export const useLayerThumbnail = (
  nodeId: string,
  part: LayerThumbnailPart,
  renderThumbnail: RenderLayerThumbnail
) => {
  const editor = useEditor();
  const { drawsPixels, isTransforming, revisionKey } = useEditorValue(
    (nextEditor, state) => {
      const info = getThumbnailRevisionKey(
        nextEditor,
        nodeId,
        part,
        state.fontRevision
      );

      return {
        drawsPixels: info?.drawsPixels ?? false,
        isTransforming: state.isSelectionDragging || state.isSelectionRotating,
        revisionKey: info?.key ?? null,
      };
    }
  );
  const slotKey = `${nodeId}:${part}`;
  const [src, setSrc] = useState<LayerThumbnail | null>(() => {
    if (!revisionKey) {
      return null;
    }

    const cached = getEditorThumbnailCache(editor).get(slotKey);

    return cached?.key === revisionKey ? cached.value : null;
  });

  useEffect(() => {
    if (!revisionKey) {
      setSrc(null);
      return;
    }

    if (isTransforming) {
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

          getEditorThumbnailCache(editor).set(slotKey, {
            key: revisionKey,
            value: next,
          });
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
    const cached = getEditorThumbnailCache(editor).get(slotKey);
    const hasFreshCache = cached?.key === revisionKey;

    if (hasFreshCache) {
      setSrc(cached.value);
    }

    if (drawsPixels || !hasFreshCache) {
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
  }, [
    drawsPixels,
    editor,
    isTransforming,
    nodeId,
    part,
    renderThumbnail,
    revisionKey,
    slotKey,
  ]);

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
