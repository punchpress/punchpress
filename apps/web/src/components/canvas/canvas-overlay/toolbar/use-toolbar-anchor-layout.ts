import type { Editor } from "@punchpress/engine";
import { useCallback, useState } from "react";
import { useCanvasSession } from "@/editor-react/use-canvas-session";
import { useResizeObserver } from "../../../../platform/use-resize-observer";

export interface SelectionToolbarAnchorStyle {
  left: string;
  top: string;
  transform: string;
}

const measureSelectionToolbarStyle = (
  editor: Editor
): SelectionToolbarAnchorStyle | null => {
  const host = editor.hostRef;
  const bottomToolbar = host
    ?.closest("[data-designer-content]")
    ?.querySelector(".canvas-bottom-toolbar");

  if (!host) {
    return null;
  }

  const hostRect = host.getBoundingClientRect();
  const anchorRect =
    bottomToolbar instanceof HTMLElement
      ? bottomToolbar.getBoundingClientRect()
      : null;

  if (!anchorRect) {
    return null;
  }

  return {
    left: `${anchorRect.left - hostRect.left + anchorRect.width / 2}px`,
    top: `${Math.max(16, anchorRect.top - hostRect.top - 12)}px`,
    transform: "translate(-50%, -100%)",
  };
};

export const useToolbarAnchorLayout = (editor: Editor, active = true) => {
  const [style, setStyle] = useState<SelectionToolbarAnchorStyle | null>(null);

  const update = useCallback(() => {
    const next = measureSelectionToolbarStyle(editor);
    setStyle((current) => {
      if (
        current?.left === next?.left &&
        current?.top === next?.top &&
        current?.transform === next?.transform
      ) {
        return current;
      }

      return next;
    });
  }, [editor]);

  useCanvasSession(
    useCallback(() => {
      if (active) {
        update();
      }
    }, [active, update])
  );

  useResizeObserver(editor.hostRef, update, (host) => [
    host
      .closest("[data-designer-content]")
      ?.querySelector(".canvas-bottom-toolbar"),
  ]);

  return style;
};
