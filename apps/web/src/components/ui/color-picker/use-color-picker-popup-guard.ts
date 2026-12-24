"use client";

import type { RefObject } from "react";
import { useRef } from "react";
import type { Editor } from "@punchpress/engine";
import { expireClickGuard } from "../select";

const isInOverlayLayer = (target: EventTarget | null) =>
  target instanceof Element &&
  target.closest("[data-pp-portal-host]") !== null;

const isInSelectList = (target: EventTarget | null) =>
  target instanceof Element &&
  target.closest('[data-slot="select-popup"]') !== null;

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
    selectionBeforePopupInteractionRef.current = [...editor.selection.ids];

    const handleSuppressedPointerUp = (pointerEvent: PointerEvent) => {
      if (isInOverlayLayer(pointerEvent.target)) {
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
        if (isInOverlayLayer(clickEvent.target)) {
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
          editor.selection.ids.length === 0 &&
          selectionBeforePopupInteractionRef.current.length > 0
        ) {
          editor.selection.set(selectionBeforePopupInteractionRef.current);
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
    isInsidePicker: (target: Node) =>
      popupRef.current?.contains(target) || isInSelectList(target),
    isPopupDismissSuppressedRef,
  };
}
