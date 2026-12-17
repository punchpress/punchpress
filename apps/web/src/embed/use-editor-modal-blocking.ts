import { useLayoutEffect } from "react";
import { useContainer } from "./container-context";

const LIVE_LAYER_SELECTOR =
  '[data-pp-portal-host], [data-slot="toast-viewport"]';

const blockers = new WeakMap<
  HTMLElement,
  { count: number; restore: () => void }
>();

export const isEditorModalBlocking = (container: HTMLElement) =>
  blockers.has(container);

export const useEditorModalBlocking = (open: boolean) => {
  const container = useContainer();

  useLayoutEffect(() => {
    if (!open) return;

    const block = blockers.get(container) ?? blockEditor(container);
    block.count++;
    blockers.set(container, block);
    return () => {
      block.count--;
      if (block.count === 0) {
        blockers.delete(container);
        block.restore();
      }
    };
  }, [container, open]);
};

const blockEditor = (container: HTMLElement) => {
  const previous = [...container.children]
    .filter(
      (element): element is HTMLElement =>
        element instanceof HTMLElement && !element.matches(LIVE_LAYER_SELECTOR)
    )
    .map((element) => ({
      element,
      inert: element.inert,
      pointerEvents: element.style.pointerEvents,
    }));

  for (const { element } of previous) {
    element.inert = true;
    element.style.pointerEvents = "none";
  }

  return {
    count: 0,
    restore: () => {
      for (const { element, inert, pointerEvents } of previous) {
        element.inert = inert;
        element.style.pointerEvents = pointerEvents;
      }
    },
  };
};
