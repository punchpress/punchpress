import type { Editor } from "@punchpress/engine";
import { useEffect } from "react";

const FOCUSED_CLASS = "pp-container__focused";

const FOCUSABLE_SELECTOR = [
  "input",
  "textarea",
  "select",
  "button",
  "a[href]",
  "[contenteditable]",
  "[tabindex]",
].join(",");

// Exactly one editor on a page is focused: pressing inside an editor focuses
// it, pressing or focusing anything outside blurs it. Focus falling to `body`
// (an input unmounts, a popup closes) keeps the editor focused.
export const useFocusManager = (
  editor: Editor,
  container: HTMLElement,
  autoFocus: boolean
) => {
  useEffect(() => {
    const ownerDocument = container.ownerDocument;
    const isInside = (event: Event) => event.composedPath().includes(container);
    const syncFocusedClass = () => {
      container.classList.toggle(FOCUSED_CLASS, editor.getIsFocused());
    };
    const handlePointerDownInside = (event: PointerEvent) => {
      const target = event.target as Element | null;
      const focusable = target?.closest?.(FOCUSABLE_SELECTOR);

      editor.focus({
        focusContainer: !focusable || focusable === container,
      });
    };
    const handlePointerDownOutside = (event: PointerEvent) => {
      if (!isInside(event)) {
        editor.blur();
      }
    };
    const handleFocusIn = () => {
      editor.focus({ focusContainer: false });
    };
    const handleFocusOut = (event: FocusEvent) => {
      const next = event.relatedTarget;

      if (next instanceof Node && !container.contains(next)) {
        editor.blur();
      }
    };
    const handleEscapeToBody = (event: KeyboardEvent) => {
      if (
        event.key === "Escape" &&
        editor.getIsFocused() &&
        ownerDocument.activeElement === ownerDocument.body
      ) {
        editor.focus();
      }
    };
    const unsubscribe = editor.store.subscribe((state, previousState) => {
      if (state.isFocused !== previousState.isFocused) {
        syncFocusedClass();
      }
    });

    if (autoFocus) {
      editor.focus();
    }

    syncFocusedClass();
    container.addEventListener("pointerdown", handlePointerDownInside, true);
    container.addEventListener("focusin", handleFocusIn);
    container.addEventListener("focusout", handleFocusOut);
    ownerDocument.addEventListener(
      "pointerdown",
      handlePointerDownOutside,
      true
    );
    ownerDocument.addEventListener("keyup", handleEscapeToBody);

    return () => {
      unsubscribe();
      container.removeEventListener(
        "pointerdown",
        handlePointerDownInside,
        true
      );
      container.removeEventListener("focusin", handleFocusIn);
      container.removeEventListener("focusout", handleFocusOut);
      ownerDocument.removeEventListener(
        "pointerdown",
        handlePointerDownOutside,
        true
      );
      ownerDocument.removeEventListener("keyup", handleEscapeToBody);
      container.classList.remove(FOCUSED_CLASS);
    };
  }, [autoFocus, container, editor]);
};
