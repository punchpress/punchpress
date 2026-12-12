import type { Editor } from "@punchpress/engine";
import { useEffect } from "react";

export const useContainerEvents = (editor: Editor, container: HTMLElement) => {
  useEffect(() => {
    const ownerDocument = container.ownerDocument;
    const view = ownerDocument.defaultView;
    const keyDownHandlers = [
      editor.handleKeyDown,
      editor.handlePenDirectSelectionModifierDown,
      editor.handlePenPointTypeToggleModifierDown,
      editor.handleSpaceDown,
    ];
    const keyUpHandlers = [
      editor.handlePenDirectSelectionModifierUp,
      editor.handlePenPointTypeToggleModifierUp,
      editor.handleSpaceUp,
    ];
    const handleKeyDown = (event: KeyboardEvent) => {
      if (!editor.getIsFocused()) {
        return;
      }

      for (const handler of keyDownHandlers) {
        handler(event);
      }
    };
    const handleKeyUp = (event: KeyboardEvent) => {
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
    view?.addEventListener("blur", editor.handleBlur);

    return () => {
      ownerDocument.removeEventListener("keydown", handleKeyDown);
      ownerDocument.removeEventListener("keyup", handleKeyUp);
      container.removeEventListener("wheel", preventBrowserPinchZoom, true);
      view?.removeEventListener("blur", editor.handleBlur);
    };
  }, [container, editor]);
};
