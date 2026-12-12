import type { Editor } from "@punchpress/engine";
import { useEffect } from "react";

const FOCUSED_CLASS = "pp-container__focused";

// Mounted editors per owner document. Whichever path focuses an editor
// (pointer, Tab, autoFocus, `editor.focus()`), the others on the page blur.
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

// Exactly one editor on a page is focused: pressing inside an editor focuses
// it, pressing or focusing anything outside blurs it. Focus falling to `body`
// (an input unmounts, a popup closes) keeps the editor focused. Host chrome
// marked `data-pp-chrome=<editor id>`, anywhere in the document (portaled
// menus included), counts as inside without taking DOM focus from its own
// controls.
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
    // Listen on the document in capture phase: canvas handlers stop
    // propagation at the host's React root, before a container listener runs.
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
    ownerDocument.addEventListener("pointerdown", handlePointerDown, true);
    ownerDocument.addEventListener("keyup", handleEscapeToBody);

    return () => {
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
