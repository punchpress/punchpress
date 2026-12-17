import type { Editor } from "@punchpress/engine";
import { useEffect } from "react";
import { isEditorModalBlocking } from "./use-editor-modal-blocking";

export const useContainerEvents = (
  editor: Editor,
  container: HTMLElement,
  enabled: boolean
) => {
  useEffect(() => {
    if (!enabled) return;
    const ownerDocument = container.ownerDocument;
    const view = ownerDocument.defaultView;
    const keyDownHandlers = [
      editor.tools.handleKeyDown,
      editor.tools.handlePenDirectSelectionModifierDown,
      editor.tools.handlePenPointTypeToggleModifierDown,
      editor.tools.handleSpaceDown,
    ];
    const keyUpHandlers = [
      editor.tools.handlePenDirectSelectionModifierUp,
      editor.tools.handlePenPointTypeToggleModifierUp,
      editor.tools.handleSpaceUp,
    ];
    const handleKeyDown = (event: KeyboardEvent) => {
      if (!editor.getIsFocused() || isEditorModalBlocking(container)) {
        return;
      }

      for (const handler of keyDownHandlers) {
        handler(event);
      }
    };
    const handleKeyUp = (event: KeyboardEvent) => {
      if (event.key === "Alt") editor.pixelSelection.paint.setSampling(false);
      for (const handler of keyUpHandlers) {
        handler(event);
      }
    };
    const preventBrowserPinchZoom = (event: WheelEvent) => {
      if (event.ctrlKey) {
        event.preventDefault();
      }
    };

    ownerDocument.addEventListener("keydown", handleKeyDown);
    ownerDocument.addEventListener("keyup", handleKeyUp);
    container.addEventListener("wheel", preventBrowserPinchZoom, {
      capture: true,
      passive: false,
    });
    view?.addEventListener("blur", editor.tools.handleBlur);

    return () => {
      ownerDocument.removeEventListener("keydown", handleKeyDown);
      ownerDocument.removeEventListener("keyup", handleKeyUp);
      container.removeEventListener("wheel", preventBrowserPinchZoom, true);
      view?.removeEventListener("blur", editor.tools.handleBlur);
    };
  }, [container, editor, enabled]);
};
