import type { Editor } from "@punchpress/engine";
import { useLayoutEffect, useRef } from "react";
import { subscribeEditorSession } from "../../../editor-react/subscribe-editor-session";
import { useEditor } from "../../../editor-react/use-editor";
import { useEditorValue } from "../../../editor-react/use-editor-value";
import { selectArtboardIds } from "../canvas-artboard-selectors";
import { getArtboardBitmapCache } from "./artboard-bitmap-cache";
import {
  getCanvasSurfaceModeController,
  SURFACE_ARTBOARD_THRESHOLD,
  SURFACE_NODE_THRESHOLD,
  useCanvasSurfaceMode,
} from "./canvas-surface-mode";

const FRAME_RASTER_BUDGET_MS = 10;
const LABEL_FONT =
  '500 12px "Source Sans 3", system-ui, -apple-system, sans-serif';
const LABEL_GAP_PX = 10;
const MIN_LABEL_WIDTH_PX = 42;

const drawPlaceholderArtboard = (
  ctx: CanvasRenderingContext2D,
  editor: Editor,
  artboardId: string,
  sx: number,
  sy: number,
  sw: number,
  sh: number
) => {
  const node = editor.nodes.get(artboardId);
  const isTransparent =
    node?.type === "artboard" &&
    editor.nodes.isTransparentArtboardBackground(node.background);
  ctx.fillStyle =
    node?.type === "artboard" && !isTransparent
      ? (node.background ?? "#ffffff")
      : "#ffffff";
  ctx.fillRect(sx, sy, sw, sh);
};

export const CanvasOverviewSurface = ({
  hostElement,
}: {
  hostElement: HTMLElement | null;
}) => {
  const editor = useEditor();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const artboardCount = useEditorValue(
    (activeEditor) => selectArtboardIds(activeEditor).length
  );
  const placedCount = useEditorValue(
    (activeEditor) => activeEditor.nodes.getRenderTree().placedNodeIds.length
  );
  const enabled =
    artboardCount > SURFACE_ARTBOARD_THRESHOLD ||
    (artboardCount > 0 && placedCount > SURFACE_NODE_THRESHOLD);
  const mode = useCanvasSurfaceMode(enabled);
  const active = enabled && mode !== "dom";

  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    if (!(canvas && hostElement && active)) {
      if (canvas) {
        const ctx = canvas.getContext("2d");
        ctx?.clearRect(0, 0, canvas.width, canvas.height);
      }
      return;
    }

    const controller = getCanvasSurfaceModeController(editor);
    const cache = getArtboardBitmapCache(editor);
    let hostWidth =
      hostElement.clientWidth || hostElement.getBoundingClientRect().width;
    let hostHeight =
      hostElement.clientHeight || hostElement.getBoundingClientRect().height;
    let pendingFrameId = 0;
    let disposed = false;

    const syncCanvasSize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetWidth = Math.max(1, Math.round(hostWidth * dpr));
      const targetHeight = Math.max(1, Math.round(hostHeight * dpr));

      if (canvas.width !== targetWidth || canvas.height !== targetHeight) {
        canvas.width = targetWidth;
        canvas.height = targetHeight;
      }

      return dpr;
    };

    const scheduleFrame = () => {
      if (disposed || pendingFrameId) {
        return;
      }
      pendingFrameId = window.requestAnimationFrame(() => {
        pendingFrameId = 0;
        paint();
      });
    };

    const paint = () => {
      if (disposed) {
        return;
      }

      const viewer = editor.viewerRef;
      const zoom = editor.viewport.zoom;
      if (!(viewer && zoom > 0 && hostWidth > 0 && hostHeight > 0)) {
        return;
      }

      const dpr = syncCanvasSize();
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        return;
      }

      const scrollLeft = viewer.getScrollLeft();
      const scrollTop = viewer.getScrollTop();
      const worldWidth = hostWidth / zoom;
      const worldHeight = hostHeight / zoom;
      const visibleArtboardIds = editor.nodes
        .getSpatialIndex()
        .queryArtboardIds({
          height: worldHeight,
          maxX: scrollLeft + worldWidth,
          maxY: scrollTop + worldHeight,
          minX: scrollLeft,
          minY: scrollTop,
          width: worldWidth,
        });

      const domMounted = controller.getDomMountedArtboardIds();
      const startedAt = performance.now();
      let hasDeferred = false;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, hostWidth, hostHeight);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "low";
      ctx.font = LABEL_FONT;
      ctx.textBaseline = "bottom";

      for (const artboardId of visibleArtboardIds) {
        if (domMounted.has(artboardId)) {
          continue;
        }

        const bounds = editor.nodes.getWorldBounds(artboardId);
        if (!bounds) {
          continue;
        }

        const sx = (bounds.minX - scrollLeft) * zoom;
        const sy = (bounds.minY - scrollTop) * zoom;
        const sw = bounds.width * zoom;
        const sh = bounds.height * zoom;

        if (sx + sw < 0 || sy + sh < 0 || sx > hostWidth || sy > hostHeight) {
          continue;
        }

        const allowPaint =
          performance.now() - startedAt < FRAME_RASTER_BUDGET_MS;
        const cached = cache.getOrPaint(
          editor,
          artboardId,
          scheduleFrame,
          allowPaint
        );

        if (cached) {
          ctx.drawImage(cached.canvas, sx, sy, sw, sh);
        } else {
          drawPlaceholderArtboard(ctx, editor, artboardId, sx, sy, sw, sh);
          hasDeferred = true;
        }

        ctx.strokeStyle = "rgba(15, 23, 42, 0.14)";
        ctx.lineWidth = 1;
        ctx.strokeRect(
          sx + 0.5,
          sy + 0.5,
          Math.max(0, sw - 1),
          Math.max(0, sh - 1)
        );

        if (sw >= MIN_LABEL_WIDTH_PX) {
          const node = editor.nodes.get(artboardId);
          if (node?.type === "artboard" && node.name) {
            ctx.fillStyle = "rgba(15, 23, 42, 0.62)";
            ctx.fillText(
              node.name,
              sx + 2,
              sy - LABEL_GAP_PX,
              Math.max(24, sw - 4)
            );
          }
        }
      }

      if (hasDeferred) {
        scheduleFrame();
      }
    };

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      resizeObserver = new ResizeObserver((entries) => {
        const entry = entries[0];
        if (!entry) {
          return;
        }
        hostWidth = entry.contentRect.width;
        hostHeight = entry.contentRect.height;
        paint();
      });
      resizeObserver.observe(hostElement);
    }

    paint();
    const unsubscribeViewport = editor.viewport.subscribePresentation(paint);
    const unsubscribeSession = subscribeEditorSession(editor, scheduleFrame);
    const unsubscribePlacement =
      editor.nodes.subscribePlacementSurface(scheduleFrame);

    return () => {
      disposed = true;
      window.cancelAnimationFrame(pendingFrameId);
      resizeObserver?.disconnect();
      unsubscribeViewport();
      unsubscribeSession();
      unsubscribePlacement();
    };
  }, [active, editor, hostElement]);

  return (
    <canvas
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-[2] h-full w-full"
      data-canvas-overview-surface={active ? mode : undefined}
      ref={canvasRef}
      style={{ display: active ? "block" : "none" }}
    />
  );
};
