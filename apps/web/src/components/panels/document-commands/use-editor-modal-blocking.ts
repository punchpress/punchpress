import { useLayoutEffect } from "react";
import { useContainer } from "@/embed/container-context";

// Blocks the editor UI behind a blocking dialog. The portal host (where the
// dialog renders) and toasts stay live.
const LIVE_LAYER_SELECTOR =
  '[data-pp-portal-host], [data-slot="toast-viewport"]';

export const useEditorModalBlocking = (isBlockingDialogOpen: boolean) => {
  const container = useContainer();

  useLayoutEffect(() => {
    if (!isBlockingDialogOpen) {
      return;
    }

    const blockedElements = [...container.children].filter(
      (element): element is HTMLElement =>
        element instanceof HTMLElement && !element.matches(LIVE_LAYER_SELECTOR)
    );
    const previousPointerEvents = blockedElements.map(
      (element) => element.style.pointerEvents
    );

    for (const element of blockedElements) {
      element.inert = true;
      element.style.pointerEvents = "none";
    }

    return () => {
      blockedElements.forEach((element, index) => {
        element.inert = false;
        element.style.pointerEvents = previousPointerEvents[index];
      });
    };
  }, [container, isBlockingDialogOpen]);
};
