import { useLayoutEffect } from "react";
import { useEditor } from "./use-editor";

export const useCanvasNavigation = (
  host: HTMLElement | null,
  handleWheel: (event: WheelEvent) => void
) => {
  const editor = useEditor();
  useLayoutEffect(() => {
    if (!host) return;
    const camera = editor.viewport;
    let pan: {
      id: number;
      x: number;
      y: number;
      left: number;
      top: number;
    } | null = null;
    let pinch: { zoom: number; x: number; y: number } | null = null;

    const startPan = (event: PointerEvent) => {
      if (event.button !== 1 || pan || pinch) return;
      event.preventDefault();
      event.stopPropagation();
      host.setPointerCapture(event.pointerId);
      host.dataset.middlePan = "";
      pan = {
        id: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        left: camera.x,
        top: camera.y,
      };
      camera.setInteracting(true);
    };
    const move = (event: PointerEvent) => {
      if (!pan || event.pointerId !== pan.id) return;
      event.stopPropagation();
      camera.moveTo({
        x: pan.left - (event.clientX - pan.x) / camera.zoom,
        y: pan.top - (event.clientY - pan.y) / camera.zoom,
      });
    };
    const stopPan = () => {
      if (!pan) return;
      delete host.dataset.middlePan;
      if (host.hasPointerCapture(pan.id)) host.releasePointerCapture(pan.id);
      pan = null;
      camera.setInteracting(false);
    };
    const release = (event: PointerEvent) => {
      if (pan?.id === event.pointerId) stopPan();
    };
    const startPinch = (event: Event) => {
      event.preventDefault();
      if (pan) return;
      const { clientX, clientY } = event as MouseEvent;
      camera.cancelPendingFocus();
      pinch = { zoom: camera.zoom, x: clientX, y: clientY };
      camera.beginContinuousZoom("pinch");
      camera.setInteracting(true);
    };
    const changePinch = (event: Event) => {
      event.preventDefault();
      if (!pinch || camera.continuousZoom?.owner !== "pinch") return;
      const { scale } = event as Event & { scale: number };
      if (Number.isFinite(scale) && scale > 0)
        camera.zoomAt(pinch.x, pinch.y, pinch.zoom * scale);
    };
    const stopPinch = (event?: Event) => {
      event?.preventDefault();
      if (!pinch) return;
      pinch = null;
      if (camera.continuousZoom?.owner === "pinch")
        camera.endContinuousZoom(camera.continuousZoom);
      camera.setInteracting(false);
    };
    const interrupt = () => {
      stopPan();
      stopPinch();
    };
    const unsubscribe = camera.subscribeContinuousZoom(() => {
      if (pinch && camera.continuousZoom?.owner !== "pinch") stopPinch();
    });
    const abort = new AbortController();
    const options = { capture: true, passive: false, signal: abort.signal };
    host.addEventListener("wheel", handleWheel, options);
    host.addEventListener("pointerdown", startPan, options);
    host.addEventListener("pointermove", move, options);
    host.addEventListener("lostpointercapture", release, options);
    host.addEventListener("pointerup", release, options);
    host.addEventListener("pointercancel", release, options);
    host.addEventListener("gesturestart", startPinch, options);
    host.addEventListener("gesturechange", changePinch, options);
    host.addEventListener("gestureend", stopPinch, options);
    window.addEventListener("blur", interrupt, options);
    return () => {
      unsubscribe();
      abort.abort();
      interrupt();
    };
  }, [editor, host, handleWheel]);
};
