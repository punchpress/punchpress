import {
  useCallback,
  useLayoutEffect,
  useRef,
  type WheelEvent as ReactWheelEvent,
} from "react";
import type InfiniteViewer from "react-infinite-viewer";
import { useEditor } from "../../editor-react/use-editor";

const GESTURE_IDLE_MS = 120;
const ZOOM_QUIET_FRAMES = 2;

export const useCanvasViewer = (hostElement: HTMLDivElement | null) => {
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

  useLayoutEffect(() => {
    const viewer = viewerRef.current;

    if (!(viewer && hostElement)) {
      return;
    }

    editor.viewport.attach({ host: hostElement, viewer });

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
  }, [editor, hostElement]);

  const handleScroll = useCallback(() => {
    if (editor.viewport.syncFromViewer()) {
      markGesture();
    }
  }, [editor, markGesture]);

  const handlePanEnd = useCallback(() => {
    queueMicrotask(() => {
      viewerRef.current?.scrollBy?.(0, 0);
    });
  }, []);

  const handleWheel = useCallback(
    (event: ReactWheelEvent<HTMLDivElement>) => {
      const viewer = viewerRef.current;

      if (!viewer) {
        return;
      }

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
