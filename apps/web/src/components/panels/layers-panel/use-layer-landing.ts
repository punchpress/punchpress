import { useCallback, useRef, type RefObject } from "react";
import { useBeforeEveryPaint } from "@/editor-react/use-before-every-paint";

const positions = (viewport: HTMLElement) => {
  const rows = new Map<string, { element: HTMLElement; rect: DOMRect }>();
  for (const element of viewport.querySelectorAll<HTMLElement>(
    "[data-layer-row-id]"
  )) {
    const id = element.dataset.layerRowId;
    if (id) rows.set(id, { element, rect: element.getBoundingClientRect() });
  }
  return rows;
};

export const useLayerLanding = (
  viewport: RefObject<HTMLDivElement | null>,
  active: boolean
) => {
  const ghost = useRef<HTMLDivElement>(null);
  const previous = useRef<ReturnType<typeof positions> | null>(null);
  const capture = useCallback(
    (phase: "expand" | "release") => {
      const root = viewport.current;
      const lifted = ghost.current;
      const id = lifted?.dataset.layerDrag;
      if (
        !root ||
        !lifted ||
        !id ||
        window.matchMedia("(prefers-reduced-motion: reduce)").matches
      )
        return;
      const rows = positions(root);
      if (phase === "release")
        rows.set(id, { element: lifted, rect: lifted.getBoundingClientRect() });
      previous.current = rows;
    },
    [viewport]
  );
  useBeforeEveryPaint(() => {
    if (!previous.current || !viewport.current) return;
    const from = previous.current;
    previous.current = null;
    const current = positions(viewport.current);
    for (const [id, { element, rect }] of current) {
      const origin = from.get(id);
      if (!origin) {
        if (active)
          element.animate([{ opacity: 0 }, { opacity: 1 }], {
            duration: 100,
            delay: 45,
            fill: "backwards",
          });
        continue;
      }
      const x = origin.rect.x - rect.x;
      const y = origin.rect.y - rect.y;
      if (Math.abs(x) + Math.abs(y) < 1) continue;
      const picked = origin.element.hasAttribute("data-layer-drag");
      element.animate(
        [
          {
            transform: `translate(${x}px,${y}px)`,
            zIndex: picked ? 2 : 1,
            boxShadow: picked ? "var(--pane-shadow)" : "none",
          },
          {
            transform: "translate(0,0)",
            zIndex: picked ? 2 : 1,
            boxShadow: "none",
          },
        ],
        { duration: picked ? 165 : 140, easing: "cubic-bezier(.2,.8,.2,1)" }
      );
    }
  });
  return { ghost, capture };
};
