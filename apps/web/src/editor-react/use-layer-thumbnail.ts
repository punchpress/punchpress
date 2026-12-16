import type { Editor } from "@punchpress/engine";
import { useEffect, useState } from "react";
import {
  enqueueThumbnailJob,
  type LayerThumbnail,
  readCachedThumbnail,
  type ThumbnailJob,
  writeCachedThumbnail,
} from "./layer-thumbnail-queue";
import { useEditor } from "./use-editor";
import { useEditorValue } from "./use-editor-value";

export type LayerThumbnailPart = "content" | "mask" | "vectorMask";
export type { LayerThumbnail };
export type RenderLayerThumbnail = (
  editor: Editor,
  nodeId: string,
  part: LayerThumbnailPart
) => LayerThumbnail | null | Promise<LayerThumbnail | null>;

const getThumbnailRevisionKey = (
  editor: Editor,
  nodeId: string,
  part: LayerThumbnailPart,
  fontRevision: number
): {
  drawsPixels: boolean;
  hasLivePresentation: boolean;
  key: string;
} | null => {
  const node = editor.nodes.get(nodeId);

  if (!node) {
    return null;
  }

  if (part === "mask") {
    const mask = "mask" in node ? node.mask : null;
    const plane = editor.appearance.masks.getPixels(nodeId);
    const editCount = plane ? editor.maskSurfaces.getEditCount(plane) : 0;

    return {
      drawsPixels: true,
      hasLivePresentation: false,
      key: `mask:${mask?.assetId ?? ""}:${mask?.outside ?? 0}:${mask?.enabled !== false ? 1 : 0}:${mask?.bounds.x ?? 0}:${mask?.bounds.y ?? 0}:${mask?.bounds.width ?? 0}:${mask?.bounds.height ?? 0}:${editCount}`,
    };
  }

  if (part === "vectorMask") {
    const vectorMask = "vectorMask" in node ? node.vectorMask : null;

    return {
      drawsPixels: false,
      hasLivePresentation: false,
      key: `vectorMask:${vectorMask ? JSON.stringify(vectorMask) : ""}`,
    };
  }

  const artRevision = editor.nodes.getArtRevision(nodeId);
  const hasChildren = editor.nodes.getChildIds(nodeId).length > 0;
  const drawsPixels = !hasChildren && node.type === "image";
  const hasLivePresentation =
    drawsPixels && Boolean(editor.rasterSurface?.getPresentation?.(nodeId));
  const scopedFontRevision = hasChildren
    ? fontRevision
    : node.type === "text"
      ? editor.nodes.fonts.getFontRevision(node.font)
      : 0;

  return {
    drawsPixels,
    hasLivePresentation,
    key: `content:${scopedFontRevision}:${artRevision}`,
  };
};

export const useLayerThumbnail = (
  nodeId: string,
  part: LayerThumbnailPart,
  renderThumbnail: RenderLayerThumbnail
) => {
  const editor = useEditor();
  const { drawsPixels, hasLivePresentation, isTransforming, revisionKey } =
    useEditorValue((nextEditor, state) => {
      const info = getThumbnailRevisionKey(
        nextEditor,
        nodeId,
        part,
        state.fontRevision
      );

      return {
        drawsPixels: info?.drawsPixels ?? false,
        hasLivePresentation: info?.hasLivePresentation ?? false,
        isTransforming: state.isSelectionDragging || state.isSelectionRotating,
        revisionKey: info?.key ?? null,
      };
    });
  const slotKey = `${nodeId}:${part}`;
  const [src, setSrc] = useState<LayerThumbnail | null>(() => {
    if (!revisionKey) {
      return null;
    }

    const cached = readCachedThumbnail(editor, slotKey, revisionKey);
    return cached.hit ? cached.value : null;
  });

  useEffect(() => {
    if (!revisionKey) {
      setSrc(null);
      return;
    }

    if (isTransforming) {
      return;
    }

    let activeJob: ThumbnailJob | null = null;
    let latest = 0;
    let pendingAfterStroke = false;
    const isStrokeActive = () =>
      Boolean(editor.rasterStrokeRuntime?.hasActiveSession?.());
    const render = () => {
      activeJob = null;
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

          writeCachedThumbnail(editor, slotKey, revisionKey, next);
          setSrc(next);
        }
      );
    };
    const schedule = () => {
      if (isStrokeActive()) {
        pendingAfterStroke = true;
        return;
      }

      if (!activeJob) {
        activeJob = enqueueThumbnailJob(render);
      }
    };
    const cached = readCachedThumbnail(editor, slotKey, revisionKey);

    if (cached.hit) {
      setSrc(cached.value);
    }

    if (hasLivePresentation || !cached.hit) {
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

      if (activeJob) {
        activeJob.canceled = true;
        activeJob = null;
      }
    };
  }, [
    drawsPixels,
    editor,
    hasLivePresentation,
    isTransforming,
    nodeId,
    part,
    renderThumbnail,
    revisionKey,
    slotKey,
  ]);

  return src;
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
