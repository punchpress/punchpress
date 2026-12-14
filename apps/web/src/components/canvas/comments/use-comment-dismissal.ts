import type { RefObject } from "react";
import { useEditor } from "../../../editor-react/use-editor";
import { useWindowEvent } from "../../../platform/use-window-event";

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
        (editor.tools.active === "comment" && target.closest(".canvas-surface"))
      ) {
        return;
      }

      editor.collaboration.closeComments();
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
      editor.collaboration.closeComments();
    },
    true
  );
};
