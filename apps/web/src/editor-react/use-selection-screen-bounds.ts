import type { Editor } from "@punchpress/engine";
import { useCallback } from "react";
import { useEditor } from "./use-editor";
import { useEditorSignalValue } from "./use-value";

export interface ScreenBounds {
  height: number;
  left: number;
  top: number;
  width: number;
}

export const useSelectionScreenBounds = (): ScreenBounds | null => {
  const editor = useEditor();
  const subscribe = useCallback(
    (listener: () => void) => {
      const unsubscribeChange = editor.subscribe(listener);
      const unsubscribeDrag = editor.selection.preview.subscribeDrag(listener);

      return () => {
        unsubscribeChange();
        unsubscribeDrag();
      };
    },
    [editor]
  );

  return useEditorSignalValue(
    editor,
    subscribe,
    () => readSelectionScreenBounds(editor),
    isSameBounds
  );
};

const readSelectionScreenBounds = (editor: Editor): ScreenBounds | null => {
  const bounds =
    editor.selection.ids.length > 0
      ? editor.selection.getPreviewBounds()
      : null;
  const host = editor.hostRef;
  const container = editor.getContainer();
  const viewer = editor.viewerRef;

  if (!(bounds && host && container && viewer && editor.viewport.zoom > 0)) {
    return null;
  }

  const scrollLeft = viewer.getScrollLeft?.();
  const scrollTop = viewer.getScrollTop?.();

  if (!(Number.isFinite(scrollLeft) && Number.isFinite(scrollTop))) {
    return null;
  }

  const hostRect = host.getBoundingClientRect();
  const containerRect = container.getBoundingClientRect();

  return {
    height: bounds.height * editor.viewport.zoom,
    left:
      hostRect.left -
      containerRect.left +
      (bounds.minX - scrollLeft) * editor.viewport.zoom,
    top:
      hostRect.top -
      containerRect.top +
      (bounds.minY - scrollTop) * editor.viewport.zoom,
    width: bounds.width * editor.viewport.zoom,
  };
};

const isSameBounds = (
  left: ScreenBounds | null,
  right: ScreenBounds | null
) => {
  return (
    left === right ||
    Boolean(
      left &&
      right &&
      left.left === right.left &&
      left.top === right.top &&
      left.width === right.width &&
      left.height === right.height
    )
  );
};
