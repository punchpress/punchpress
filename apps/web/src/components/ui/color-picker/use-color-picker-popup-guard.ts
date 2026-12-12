"use client";

import type { RefObject } from "react";
import { useRef } from "react";
import type { Editor } from "@punchpress/engine";
import { expireClickGuard } from "../select";

export function useColorPickerPopupGuard(
  editor: Editor,
  popupRef: RefObject<HTMLDivElement | null>
) {
  const isPopupDismissSuppressedRef = useRef(false);
  const popupDismissSuppressionTimeoutRef = useRef<number | null>(null);
  const selectionBeforePopupInteractionRef = useRef<string[]>([]);

  const handlePopupPointerDownCapture = () => {
    if (typeof window === "undefined") {
      return;
    }

    if (popupDismissSuppressionTimeoutRef.current !== null) {
      window.clearTimeout(popupDismissSuppressionTimeoutRef.current);
    }

    isPopupDismissSuppressedRef.current = true;
    selectionBeforePopupInteractionRef.current = [...editor.selectedNodeIds];

    const handleSuppressedPointerUp = (pointerEvent: PointerEvent) => {
      if (
        pointerEvent.target instanceof Node &&
        popupRef.current?.contains(pointerEvent.target)
      ) {
        document.removeEventListener(
          "pointerup",
          handleSuppressedPointerUp,
          true
        );
        return;
      }

      pointerEvent.preventDefault();
      pointerEvent.stopPropagation();
      pointerEvent.stopImmediatePropagation();
      document.removeEventListener(
        "pointerup",
        handleSuppressedPointerUp,
        true
      );
    };

    document.addEventListener("pointerup", handleSuppressedPointerUp, true);

    const handlePointerInteractionEnd = () => {
      const handleSuppressedClick = (clickEvent: MouseEvent) => {
        if (
          clickEvent.target instanceof Node &&
          popupRef.current?.contains(clickEvent.target)
        ) {
          document.removeEventListener("click", handleSuppressedClick, true);
          return;
        }

        clickEvent.preventDefault();
        clickEvent.stopPropagation();
        clickEvent.stopImmediatePropagation();
        document.removeEventListener("click", handleSuppressedClick, true);
      };

      document.addEventListener("click", handleSuppressedClick, true);
      window.setTimeout(() => {
        if (
          editor.selectedNodeIds.length === 0 &&
          selectionBeforePopupInteractionRef.current.length > 0
        ) {
          editor.setSelectedNodes(selectionBeforePopupInteractionRef.current);
        }
      }, 0);
      popupDismissSuppressionTimeoutRef.current = window.setTimeout(() => {
        isPopupDismissSuppressedRef.current = false;
        popupDismissSuppressionTimeoutRef.current = null;
      }, 120);
      expireClickGuard(handleSuppressedClick);
      window.removeEventListener(
        "pointercancel",
        handlePointerInteractionEnd,
        true
      );
      window.removeEventListener(
        "pointerup",
        handlePointerInteractionEnd,
        true
      );
    };

    window.addEventListener("pointercancel", handlePointerInteractionEnd, true);
    window.addEventListener("pointerup", handlePointerInteractionEnd, true);
  };

  return {
    handlePopupPointerDownCapture,
    isPopupDismissSuppressedRef,
  };
}
