import type { Editor } from "@punchpress/engine";
import { useEffect } from "react";

const FOCUSED_CLASS = "pp-container__focused";

const mountedEditors = new WeakMap<Document, Set<Editor>>();

const FOCUSABLE_SELECTOR = [
  "input",
  "textarea",
  "select",
  "button",
  "a[href]",
  "[contenteditable]",
  "[tabindex]",
].join(",");

export const useFocusManager = (
  editor: Editor,
  container: HTMLElement,
  autoFocus: boolean
) => {
  useEffect(() => {
    const ownerDocument = container.ownerDocument;
    const isOwnChrome = (target: EventTarget | null) => {
      return (
        target instanceof Element &&
        target.closest("[data-pp-chrome]")?.getAttribute("data-pp-chrome") ===
          editor.id
      );
    };
    const syncFocusedClass = () => {
      container.classList.toggle(FOCUSED_CLASS, editor.getIsFocused());
    };
    const handlePointerDown = (event: PointerEvent) => {
      if (isOwnChrome(event.target)) {
        editor.focus({ focusContainer: false });
        return;
      }

      if (!event.composedPath().includes(container)) {
        editor.blur();
        return;
      }

      const target = event.target as Element | null;
      const focusable = target?.closest?.(FOCUSABLE_SELECTOR);

      editor.focus({
        focusContainer: !focusable || focusable === container,
      });
    };
    const handleFocusIn = () => {
      editor.focus({ focusContainer: false });
    };
    const handleFocusOut = (event: FocusEvent) => {
      const next = event.relatedTarget;

      if (
        next instanceof Node &&
        !container.contains(next) &&
        !isOwnChrome(next)
      ) {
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
    const editors = mountedEditors.get(ownerDocument) ?? new Set<Editor>();
    mountedEditors.set(ownerDocument, editors);
    editors.add(editor);

    const unsubscribe = editor.sessionStore.subscribe(
      (
        state: { isFocused: boolean },
        previousState: { isFocused: boolean }
      ) => {
        if (state.isFocused === previousState.isFocused) {
          return;
        }

        syncFocusedClass();

        if (state.isFocused) {
          for (const other of editors) {
            if (other !== editor && other.getIsFocused()) {
              other.blur();
            }
          }
        }
      }
    );

    if (autoFocus) {
      editor.focus();
    }

    syncFocusedClass();
    container.addEventListener("focusin", handleFocusIn);
    container.addEventListener("focusout", handleFocusOut);
    // WARNING: Listen on the document in capture. Canvas handlers stop pointerdown, so otherwise a drag in a blurred editor never focuses it (2026-12).
    ownerDocument.addEventListener("pointerdown", handlePointerDown, true);
    ownerDocument.addEventListener("keyup", handleEscapeToBody);

    return () => {
      editor.blur();
      editors.delete(editor);
      unsubscribe();
      container.removeEventListener("focusin", handleFocusIn);
      container.removeEventListener("focusout", handleFocusOut);
      ownerDocument.removeEventListener("pointerdown", handlePointerDown, true);
      ownerDocument.removeEventListener("keyup", handleEscapeToBody);
      container.classList.remove(FOCUSED_CLASS);
    };
  }, [autoFocus, container, editor]);
};
