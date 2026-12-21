import { MIN_ZOOM } from "../constants";
import type { EditorViewport } from "../document";
import type { Editor } from "../editor";
import type { Point, Size } from "../nodes";
import { applyViewport } from "./viewport-move";

export const flyTo = (
  editor: Editor,
  target: EditorViewport,
  area: Point & Size,
  onArrival: () => void
) => {
  const camera = editor.viewport;
  const path = flightPath(camera.getState(), target, area);
  if (
    !path ||
    typeof window === "undefined" ||
    !window.matchMedia ||
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  ) {
    applyViewport(editor, target);
    onArrival();
    return;
  }

  const session = camera.beginContinuousZoom("flight");
  camera.setInteracting(true);
  let frame = 0;
  const unsubscribe = camera.subscribeContinuousZoom(() => {
    if (camera.continuousZoom === session) return;
    unsubscribe();
    window.cancelAnimationFrame(frame);
    camera.setInteracting(false);
  });
  const start = performance.now();
  const tick = (now: number) => {
    if (camera.continuousZoom !== session) return;
    const t = Math.max(0, (now - start) / path.duration);
    if (t >= 1) {
      applyViewport(editor, target);
      camera.endContinuousZoom(session);
      onArrival();
      return;
    }
    applyViewport(editor, path.at(t * t * (3 - 2 * t)));
    frame = window.requestAnimationFrame(tick);
  };
  frame = window.requestAnimationFrame(tick);
};

const flightPath = (
  from: EditorViewport,
  to: EditorViewport,
  area: Point & Size
) => {
  const cx = area.x + area.width / 2;
  const cy = area.y + area.height / 2;
  const x = from.x + cx / from.zoom;
  const y = from.y + cy / from.zoom;
  const dx = to.x + cx / to.zoom - x;
  const dy = to.y + cy / to.zoom - y;
  const distance = Math.hypot(dx, dy);
  const span = Math.max(area.width, area.height);
  const w0 = span / from.zoom;
  const w1 = span / to.zoom;
  if (distance * from.zoom < 1 && Math.abs(w1 / w0 - 1) < 0.001) return null;

  const rho = Math.SQRT2;
  const diff = w1 ** 2 - w0 ** 2;
  const travel = 4 * distance ** 2;
  const centered = distance < 1e-6;
  const r0 = centered ? 0 : -Math.asinh((diff + travel) / (4 * w0 * distance));
  const r1 = centered
    ? Math.log(w1 / w0)
    : -Math.asinh((diff - travel) / (4 * w1 * distance));
  return {
    duration: Math.min(720, 240 + (105 * Math.abs(r1 - r0)) / rho),
    at: (t: number) => {
      const r = r0 + (r1 - r0) * t;
      const zoom = Math.max(
        MIN_ZOOM,
        centered
          ? from.zoom * Math.exp(-r)
          : (from.zoom * Math.cosh(r)) / Math.cosh(r0)
      );
      const progress = centered
        ? t
        : (w0 * Math.sinh(r - r0)) / (2 * distance * Math.cosh(r));
      return {
        x: x + dx * progress - cx / zoom,
        y: y + dy * progress - cy / zoom,
        zoom,
      };
    },
  };
};
