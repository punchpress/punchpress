import { useLayoutEffect, useRef } from "react";
import { useEditor } from "../../editor-react/use-editor";
import { createHaloStrip, paintBadge } from "./pixel-halo";
import { useReducedMotion } from "./use-reduced-motion";

export const usePixelHalo = (
  x: number,
  y: number,
  width: number,
  height: number,
  zoom: number
) => {
  const editor = useEditor();
  const edges = useRef<HTMLDivElement>(null);
  const badge = useRef<HTMLCanvasElement>(null);
  const reduced = useReducedMotion();
  useLayoutEffect(() => {
    const canvases = edges.current?.querySelectorAll("canvas");
    const icon = badge.current?.getContext("2d");
    if (!(canvases && icon)) return;
    let frame = 0;
    const layout = () => {
      cancelAnimationFrame(frame);
      const bounds = editor.viewport.getWorldBounds();
      if (!bounds) return;
      const left = (bounds.minX - x) * zoom;
      const top = (bounds.minY - y) * zoom;
      const right = (bounds.maxX - x) * zoom;
      const bottom = (bounds.maxY - y) * zoom;
      const view = { width, height, left, top, right, bottom };
      const strips = (["top", "bottom", "left", "right"] as const).map(
        (edge, i) => createHaloStrip(canvases[i], edge, view)
      );
      const showBadge =
        top < 0 && bottom > -74 && right > width - 200 && left < width;
      if (!showBadge && !strips.some(Boolean)) return;
      let last = Number.NEGATIVE_INFINITY;
      const tick = (now: number) => {
        if (now - last >= 32) {
          const time = reduced ? 0 : now / 1000;
          for (const paint of strips) paint?.(time);
          if (showBadge) paintBadge(icon, time);
          last = now;
        }
        if (!reduced) frame = requestAnimationFrame(tick);
      };
      tick(performance.now());
    };
    layout();
    const unsubscribe = editor.viewport.subscribePresentation(layout);
    const observer = new ResizeObserver(layout);
    if (editor.hostRef) observer.observe(editor.hostRef);
    return () => {
      unsubscribe();
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [editor, x, y, width, height, zoom, reduced]);
  return { edges, badge };
};
