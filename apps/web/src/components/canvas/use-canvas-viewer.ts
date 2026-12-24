import { type RefObject, useCallback, useRef } from "react";
import type InfiniteViewer from "react-infinite-viewer";
import { useCanvasSession } from "@/editor-react/use-canvas-session";
import { useEditor } from "../../editor-react/use-editor";

const GESTURE_IDLE_MS = 120;
// WARNING: Wheel events have no gesture end. With fewer quiet frames, 60 Hz input on a 120 Hz display splits one zoom into many (2026-10).
const ZOOM_QUIET_FRAMES = 2;

export const useCanvasViewer = (hostRef: RefObject<HTMLDivElement | null>) => {
  const editor = useEditor();
  const viewerRef = useRef<InfiniteViewer | null>(null);
  const idleTimeoutRef = useRef<number | null>(null);
  const wheelGestureModeRef = useRef<"pan" | "zoom" | null>(null);
  const zoomQuietRef = useRef({ frameId: 0, quietFrames: 0 });

  const markZoomUpdate = useCallback(() => {
    const quiet = zoomQuietRef.current;
    quiet.quietFrames = 0;

    if (quiet.frameId || editor.viewport.continuousZoom?.owner !== "wheel") {
      return;
    }

    const tick = () => {
      quiet.quietFrames += 1;

      if (quiet.quietFrames > ZOOM_QUIET_FRAMES) {
        quiet.frameId = 0;

        const session = editor.viewport.continuousZoom;

        if (session?.owner === "wheel") {
          editor.viewport.endContinuousZoom(session, "idle");
        }
        return;
      }

      quiet.frameId = window.requestAnimationFrame(tick);
    };

    quiet.frameId = window.requestAnimationFrame(tick);
  }, [editor]);

  const markGesture = useCallback(() => {
    editor.viewport.setGestureActive(true);

    if (idleTimeoutRef.current !== null) {
      window.clearTimeout(idleTimeoutRef.current);
    }

    idleTimeoutRef.current = window.setTimeout(() => {
      idleTimeoutRef.current = null;
      wheelGestureModeRef.current = null;
      editor.viewport.setGestureActive(false);
    }, GESTURE_IDLE_MS);
  }, [editor]);

  useCanvasSession(
    useCallback(() => {
      const hostElement = hostRef.current;
      const viewer = viewerRef.current;

      if (!(viewer && hostElement)) {
        return;
      }

      editor.viewport.attach({
        getFitArea: () => getCanvasFitArea(hostElement),
        host: hostElement,
        viewer,
      });

      return () => {
        if (idleTimeoutRef.current !== null) {
          window.clearTimeout(idleTimeoutRef.current);
          idleTimeoutRef.current = null;
        }

        wheelGestureModeRef.current = null;
        window.cancelAnimationFrame(zoomQuietRef.current.frameId);
        zoomQuietRef.current.frameId = 0;
        editor.viewport.detach(viewer);
      };
    }, [editor, hostRef])
  );

  const handleScroll = useCallback(() => {
    if (editor.viewport.syncFromViewer()) {
      markGesture();
    }
  }, [editor, markGesture]);

  const handlePanEnd = useCallback(() => {
    queueMicrotask(() => {
      // WARNING: This stops InfiniteViewer's fling. The fling ignores zoom, so without this a pan flies off when zoomed in (2026-07).
      viewerRef.current?.scrollBy?.(0, 0);
    });
  }, []);

  const handleWheel = useCallback(
    (event: WheelEvent) => {
      const viewer = viewerRef.current;

      if (!viewer) {
        return;
      }

      if (editor.viewport.continuousZoom?.owner === "pinch") {
        event.preventDefault();
        event.stopPropagation();
        return;
      }
      editor.viewport.stopFlight();
      const isPinchZoom = event.ctrlKey && !event.altKey && !event.metaKey;
      const isZoomWheel = isPinchZoom || wheelGestureModeRef.current === "zoom";

      wheelGestureModeRef.current = isZoomWheel ? "zoom" : "pan";
      markGesture();

      if (!isZoomWheel) {
        if (!isTransformOverlayWheelTarget(event)) {
          return;
        }

        event.preventDefault();
        event.stopPropagation();

        const delta = getWheelScrollDelta(
          event,
          editor.viewport.zoom,
          editor.viewport.minZoom
        );
        viewer.scrollBy?.(delta.x, delta.y);
        return;
      }

      event.preventDefault();
      event.stopPropagation();

      if (!isPinchZoom) {
        return;
      }

      if (
        editor.viewport.zoomFromWheel({
          clientX: event.clientX,
          clientY: event.clientY,
          deltaY: event.deltaY,
        })
      ) {
        markZoomUpdate();
      }
    },
    [editor, markGesture, markZoomUpdate]
  );

  return { handlePanEnd, handleScroll, handleWheel, viewerRef };
};

const isTransformOverlayWheelTarget = ({
  deltaY,
  target,
}: {
  deltaY: number;
  target: EventTarget | null;
}) => {
  if (!(target instanceof Element)) {
    return false;
  }

  if (target.closest(".canvas-moveable")) {
    return true;
  }

  return Boolean(
    target.closest("[data-comment-overlay]") &&
    !canScrollBy(target.closest("[data-comment-scroll]"), deltaY)
  );
};

const canScrollBy = (element: Element | null, deltaY: number) => {
  if (!element || deltaY === 0) {
    return false;
  }

  return deltaY > 0
    ? element.scrollTop + element.clientHeight < element.scrollHeight - 1
    : element.scrollTop > 0;
};

const getWheelScrollDelta = (
  event: { deltaX: number; deltaY: number; shiftKey: boolean },
  zoom: number,
  minZoom: number
) => {
  const normalizedZoom = Math.max(zoom || 1, minZoom);
  const deltaX = event.shiftKey && !event.deltaX ? event.deltaY : event.deltaX;
  const deltaY = event.shiftKey && !event.deltaX ? 0 : event.deltaY;

  return {
    x: deltaX / normalizedZoom,
    y: deltaY / normalizedZoom,
  };
};

const PANEL_GAP = 12;
const ARTBOARD_LABEL_SPACE = 28;

const getCanvasFitArea = (host: HTMLElement) => {
  const content = host.closest("[data-designer-content]");
  const rect = host.getBoundingClientRect();
  const measure = (selector: string) =>
    content?.querySelector(selector)?.getBoundingClientRect();
  const layers = measure('aside[data-side="left"]:not([hidden])');
  const inspector = measure('aside[data-side="right"]:not([hidden])');
  const title = measure("[data-titlebar]");
  const dock = measure(".studio-dock");
  const left = layers ? layers.right - rect.left + PANEL_GAP : 0;
  const rightPanel = inspector ?? measure(".navigator-map");
  const right = rightPanel ? rect.right - rightPanel.left + PANEL_GAP : 0;
  const top = title ? title.bottom - rect.top + ARTBOARD_LABEL_SPACE : 0;
  const bottom = dock ? rect.bottom - dock.top + PANEL_GAP : 0;
  const width = rect.width - left - right;
  const height = rect.height - top - bottom;

  return {
    height: height > 0 ? height : rect.height,
    width: width > 0 ? width : rect.width,
    x: width > 0 ? left : 0,
    y: height > 0 ? top : 0,
  };
};
