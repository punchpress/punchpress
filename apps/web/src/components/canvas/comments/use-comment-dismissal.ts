import { type RefObject, useEffect } from "react";
import { useEditor } from "../../../editor-react/use-editor";

// tldraw `thread-pin.tsx` and `pending-composer.tsx`: an open thread or
// composer closes on Escape or a press outside it, whatever the tool. Pins
// open their own thread, and the comment tool's canvas press already closes
// it (and places nothing), so neither counts as outside.
export const useCommentDismissal = (ref: RefObject<HTMLElement | null>) => {
  const editor = useEditor();

  useEffect(() => {
    const handlePointerDown = (event: PointerEvent) => {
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
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") {
        return;
      }

      event.preventDefault();
      event.stopPropagation();
      editor.closeComments();
    };

    window.addEventListener("pointerdown", handlePointerDown, true);
    window.addEventListener("keydown", handleKeyDown, true);

    return () => {
      window.removeEventListener("pointerdown", handlePointerDown, true);
      window.removeEventListener("keydown", handleKeyDown, true);
    };
  }, [editor, ref]);
};
