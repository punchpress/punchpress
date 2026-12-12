import type { RefObject } from "react";
import { useEditor } from "../../../editor-react/use-editor";
import { useWindowEvent } from "../../../platform/use-window-event";

// tldraw `thread-pin.tsx` and `pending-composer.tsx`: an open thread or
// composer closes on Escape or a press outside it, whatever the tool. Pins
// open their own thread, and the comment tool's canvas press already closes
// it (and places nothing), so neither counts as outside.
export const useCommentDismissal = (ref: RefObject<HTMLElement | null>) => {
  const editor = useEditor();

  useWindowEvent(
    "pointerdown",
    (event) => {
      const target = event.target;

      if (
        !(target instanceof Element) ||
        ref.current?.contains(target) ||
        target.closest("[data-comment-pin]") ||
        (editor.activeTool === "comment" && target.closest(".canvas-surface"))
      ) {
        return;
      }

      editor.closeComments();
    },
    true
  );

  useWindowEvent(
    "keydown",
    (event) => {
      if (event.key !== "Escape") {
        return;
      }

      event.preventDefault();
      event.stopPropagation();
      editor.closeComments();
    },
    true
  );
};
